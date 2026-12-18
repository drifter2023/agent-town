import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { performance } from 'node:perf_hooks';
import { DEFAULT_PLAN } from '../src/default-plan.ts';
import { TownGrid } from '../src/map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, buildSnapshot, createInitialState, ideaAllowed, residentState, reviveState, stepSimulation, viewResidents } from '../src/sim.ts';
import { POSTS, VOICES, eventFact, eventsOf, helloOf, isOpenAt, pairKey, placeOf, seedOf, weatherAt } from '../src/life.ts';
import { AI_DAILY_CALLS, AI_DAILY_NEURONS, AI_GAP_MS, applyAnswer, buildAsk, canAfford, charge, cleanLine, freshBudget, loadBudget, mayCall, nextJob, noteFailure, readAnswer, settle, worstCost, wrongTalk } from '../src/llm.ts';
import { CHRONICLE_RETENTION_DAYS, extractChronicleForTick, freshDayTracker } from '../src/chronicle.ts';
import { TownDurableObject, planId } from '../src/town-do.ts';
import worker from '../src/index.ts';

const STEPS = 12;
const zoneById = new Map(DEFAULT_PLAN.zones.map(z => [z.id, z]));

// 1. Grid decode & memory budget check
const grid = new TownGrid(DEFAULT_PLAN);
const kb = (grid.memoryBytes() / 1024).toFixed(1);
assert.equal(grid.cols, 240);
assert.equal(grid.rows, 168);
assert.ok(grid.memoryBytes() < 350 * 1024, `Expected grid RAM < 350 KB, got ${kb} KB`);
console.log(`[1/${STEPS}] Grid decoded: ${grid.cols}x${grid.rows} tiles, ${grid.zones.length} zones, RAM = ${kb} KB`);

// 2. Every zone is reachable from every other one, on connected steps that never cross a building, water or a wall
let worst = 0, routes = 0;
for (const a of DEFAULT_PLAN.zones) for (const b of DEFAULT_PLAN.zones) {
  if (a === b) continue;
  const from = grid.zoneWalkableSpot(a), to = grid.zoneWalkableSpot(b), t0 = performance.now(), path = grid.findPath(...from, ...to);
  worst = Math.max(worst, performance.now() - t0);
  let [x, y] = from;
  for (const [nx, ny] of path) {
    assert.ok(grid.isWalkable(nx, ny) && Math.max(Math.abs(nx - x), Math.abs(ny - y)) === 1, `Broken step on ${a.label} -> ${b.label} at ${nx},${ny}`);
    [x, y] = [nx, ny];
  }
  assert.deepEqual([x, y], to, `${a.label} -> ${b.label} stops at ${x},${y}`);
  routes++;
}
assert.ok(worst < 200, `Expected fast pathfinding, took ${worst} ms`);
console.log(`[2/${STEPS}] 2-level A*: all ${routes} walks between zones arrive (slowest ${worst.toFixed(1)} ms)`);

// 3. Two days on their own: the residents live, and a history remains
const sim = createInitialState(DEFAULT_PLAN, grid), asleepAt = {}, workAt = {};
assert.equal(sim.residents.length, 10);
for (let m = 0; m < 2880; m++) {
  const before = new Map(sim.residents.map(r => [r.id, [r.x, r.y]]));
  stepSimulation(sim, DEFAULT_PLAN, grid);
  const hour = Math.floor((sim.tick % 1440) / 60);
  for (const r of sim.residents) {
    const st = residentState(r, sim.tick);
    if (st === 'asleep') asleepAt[hour] = (asleepAt[hour] || 0) + 1;
    if (st === 'work') workAt[hour] = (workAt[hour] || 0) + 1;
    for (const k in r.needs) assert.ok(r.needs[k] >= 0 && r.needs[k] <= 100);
    const end = r.trail.at(-1) ?? before.get(r.id);
    assert.deepEqual([r.x, r.y], [...end], 'the trail leads to where the resident is');
    if (!r.path.length && r.targetZoneId) {
      const z = zoneById.get(r.targetZoneId), L = DEFAULT_PLAN.lotScale;
      assert.ok(r.x >= z.x * L - 2 && r.y >= z.y * L - 2 && r.x <= (z.x + z.w) * L + 2 && r.y <= (z.y + z.h) * L + 2, `${r.name} claims "${r.activity}" but stands at ${r.x},${r.y}`);
    }
  }
}
assert.equal(asleepAt[3], 1200, 'everyone sleeps at 3 AM');
assert.ok(!asleepAt[13] && workAt[11] > 600, 'nobody sleeps at 1 PM and most work at 11 AM');
for (const r of sim.residents) assert.ok(sim.journal.filter(e => e.ids.includes(r.id)).length >= 10, `${r.name} has a past to read`);
const kinds = Object.groupBy(sim.journal, e => e.kind);
assert.ok(kinds.activity.length && kinds.gossip.length && kinds.event.length && !sim.journal.some(e => /wish|whisper/i.test(e.kind + e.text)));
console.log(`[3/${STEPS}] 2 days simulated: ${sim.journal.length} history entries (${Object.entries(kinds).map(([k, v]) => v.length + ' ' + k).join(', ')}), everybody really is where they say`);

// 4. Deterministic, and a save from the version with wishes and whispers still opens
const twin = createInitialState(DEFAULT_PLAN, grid);
for (let m = 0; m < 2880; m++) stepSimulation(twin, DEFAULT_PLAN, grid);
assert.equal(JSON.stringify(twin), JSON.stringify(sim));
const old = JSON.parse(JSON.stringify(sim));
old.wishes = [{ id: 'w1', residentId: 'mei', text: 'x', status: 'new', progress: 0, createdTick: 1 }];
old.journal = [{ tick: 500, kind: 'gossip', who: 'Mei & Tom', text: 'Mei told Tom' }, { tick: 501, kind: 'wish', who: 'mei', text: 'Accepted wish' }, { tick: 502, kind: 'whisper', who: 'Mei', text: 'considered your whisper' }];
delete old.chats;
for (const r of old.residents) { r.pendingWhisper = 'Go to the beach'; delete r.trail; delete r.talk; }
const revived = reviveState(old, DEFAULT_PLAN);
assert.ok(!('wishes' in revived) && revived.residents.every(r => !('pendingWhisper' in r) && Array.isArray(r.trail)));
assert.deepEqual(revived.journal, [{ tick: 500, kind: 'gossip', text: 'Mei told Tom', ids: ['mei', 'tom'] }]);
stepSimulation(revived, DEFAULT_PLAN, grid);
assert.equal(reviveState({ tick: 1, residents: [{ homeZoneId: 'nowhere' }] }, DEFAULT_PLAN), null);
console.log(`[4/${STEPS}] Deterministic; a state saved by the old playable version opens without its wishes and whispers`);

// 5. The right jobs in the right places, on the real map
const byLabel = new Map(DEFAULT_PLAN.zones.map(z => [z.label, z]));
const posts = Object.fromEntries(sim.residents.map(r => [r.id, [zoneById.get(r.homeZoneId).label, zoneById.get(r.workZoneId).label]]));
for (const [id, p] of Object.entries(POSTS)) {
  for (const l of [p.home, p.work, ...(p.stops ?? []), ...(p.wet ?? [])]) assert.ok(byLabel.has(l), `${id}: no zone called ${l}`);
  assert.deepEqual(posts[id], [p.home, p.work]); assert.equal(byLabel.get(p.home).t, 'res');
}
assert.equal(new Set(Object.values(POSTS).map(p => p.home)).size, 10, 'everybody has a neighbourhood of their own');
assert.equal(posts.walt[1], 'Zaimokuza Harbor'); assert.equal(posts.biscuit[1], 'Post Office');
const seed = seedOf(DEFAULT_PLAN.slug), life = createInitialState(DEFAULT_PLAN, grid), worked = {}, moods = new Set(), sky = {}, bonds0 = { ...life.bonds };
let wet = 0, dry = 0, shut = 0, talkLines = 0, standing = 0, stacked = 0, settled = 0, idle = 0, up = 0, alone = 0; const chats = [];
for (let m = 0; m < 14 * 1440; m++) {
  const added = stepSimulation(life, DEFAULT_PLAN, grid), w = weatherAt(life.tick, seed).kind; sky[w] = (sky[w] || 0) + 1;
  for (const e of added) if (e.lines) { talkLines++; assert.ok(e.lines.length >= 3 && e.lines[0].id !== e.lines[1].id && e.lines.every(l => e.ids.includes(l.id) && l.text)); }
  for (const e of added) if (e.lines) {
    const h = Math.floor(e.tick % 1440 / 60), day = Math.floor(e.tick / 1440) + 1; if (e.kind === 'chat') chats.push(/the weather/.test(e.text));
    if (day > 3) assert.ok(!/ (is|works as) (a|the) .* at /.test(e.text) || e.kind === 'chat', `after Day 3 everybody knows who works where: ${e.text}`);
    if (/morning/i.test(e.lines[0].text)) assert.ok(h < 12, `"${e.lines[0].text}" at ${h}:00`); if (/evening/i.test(e.lines[0].text)) assert.ok(h >= 17, `"${e.lines[0].text}" at ${h}:00`);
  }
  const spot = new Set(), shown = viewResidents(life, DEFAULT_PLAN, grid);
  for (const t of life.talks) { // they come together, and look at each other
    const [a, b] = [t.a, t.b].map(id => life.residents.find(r => r.id === id)), [va, vb] = [t.a, t.b].map(id => shown.find(r => r.id === id)); if (va.state === 'talk') assert.ok(va.face === -vb.face && va.face !== 0);
    if (a.talk?.way || b.talk?.way) { assert.ok(life.tick - t.start <= 4, 'nobody needs more than a greeting to come over'); continue; }
    settled++; assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 2 && (a.x !== b.x || a.y !== b.y), `${a.name} ${a.x},${a.y} and ${b.name} ${b.x},${b.y}`);
    if (a.x - a.y !== b.x - b.y) assert.equal(va.face, Math.sign(b.x - b.y - a.x + a.y));
  }
  for (const r of life.residents) if (!r.path.length && !r.activity.startsWith('Sleeping')) { standing++; const k = r.x + ',' + r.y; if (spot.has(k)) stacked++; spot.add(k); }
  for (const v of shown) {
    if (v.state !== 'asleep') { up++; if (v.mood === 'Lonely') alone++; }
    const r = life.residents.find(q => q.id === v.id), z = zoneById.get(r.targetZoneId); if (v.state !== 'asleep') moods.add(v.mood);
    if (v.state === 'work') { (worked[v.id] ??= new Set()).add(z.label); if (/^Visiting/.test(v.activity)) idle++; }
    if (v.state === 'asleep') assert.equal(v.thought + v.mind, 'routine');
    if (v.state === 'out') { if (w === 'rain') placeOf(z).indoor ? dry++ : wet++; if (added.some(e => e.ids[0] === v.id && /is visiting|bite to eat/.test(e.text)) && !isOpenAt(placeOf(z), life.tick)) shut++; }
    if (v.state === 'talk') assert.equal(life.residents.find(q => q.id === v.withId).talk.withId, v.id, 'both sides of a talk agree');
  }
}
assert.ok(worked.biscuit.size >= 8 && worked.walt.has('Zaimokuza Harbor') && worked.walt.has('Harbor Fish Market') && worked.hana.has('Jomyoji Tea Garden'), 'rounds are walked');
assert.deepEqual([...moods].sort(), ['Cheerful', 'Content', 'Focused', 'Hungry', 'Inspired', 'Lonely', 'Tired']);
assert.ok(dry > 20 * wet, `in the rain people are under a roof (${dry} in, ${wet} out)`); assert.equal(shut, 0, 'nobody visits a place that is closed');
assert.ok(alone < up * 0.15, `${(100 * alone / up).toFixed(0)}% lonely: people who stand apart still find each other`); assert.equal(idle, 0, 'nobody is "visiting" the place they work at'); assert.ok(settled > 1000 && stacked < standing / 200, `${stacked} of ${standing} stand on somebody else's feet`);
for (let i = 5; i <= chats.length; i++) assert.ok(chats.slice(i - 5, i).filter(Boolean).length <= 1, 'the weather at most once in five chats');
assert.equal(Object.keys(sky).length, 5, 'all five kinds of weather'); assert.ok(talkLines > 200);
assert.ok(Object.values(life.bonds).every(v => v >= 0 && v <= 100) && Object.keys(bonds0).filter(k => life.bonds[k] > bonds0[k] + 5).length >= 5 && Object.values(life.bonds).some(v => v < 35), 'friendships grow, but not all of them');
assert.ok(life.residents.every(r => r.diary.length === 7 && r.diary.every((d, i) => d.text.length > 20 && d.day === 8 + i) && r.facts.length <= 24), 'a diary page every night');
for (let d = 1; d < 60; d++) { const ev = eventsOf(d, DEFAULT_PLAN, seed); assert.equal(ev.length, 2); assert.ok(ev[0].from !== ev[1].from); }
assert.ok(JSON.stringify(life).length < 400_000 && JSON.stringify(viewResidents(life, DEFAULT_PLAN)).length < 12_000, 'the saved town and the update per second stay small');
console.log(`[5/${STEPS}] 14 days: everybody works where they should, ${talkLines} conversations, ${Object.keys(sky).length} kinds of weather, all 7 moods, friendships grow and differ`);

// The places to stand: enough of them everywhere, all of them on the ground and within reach, and the right ones for the job
{
  const all = new Set(), L = DEFAULT_PLAN.lotScale, at = label => grid.spots[DEFAULT_PLAN.zones.findIndex(z => z.label === label)];
  DEFAULT_PLAN.zones.forEach((z, i) => {
    const list = grid.spots[i], gate = grid.zoneWalkableSpot(z); assert.ok(list.length >= 8 && list.length <= 16, `${z.label}: ${list.length} spots`);
    for (const p of list) { assert.ok(grid.isWalkable(p.x, p.y) && p.x >= z.x * L && p.y >= z.y * L && p.x < (z.x + z.w) * L && p.y < (z.y + z.h) * L, `${z.label} ${p.x},${p.y}`); assert.ok(!all.has(p.x + ',' + p.y)); all.add(p.x + ',' + p.y); if (p.x !== gate[0] || p.y !== gate[1]) assert.deepEqual(grid.findPath(...gate, p.x, p.y).at(-1), [p.x, p.y], `${z.label}: no way to ${p.x},${p.y}`); }
  });
  assert.ok(at('Zaimokuza Harbor').length >= 12 && at('Zaimokuza Harbor').filter(p => p.tags.includes('pier')).length >= 4);
  for (const [id, p] of Object.entries(POSTS)) assert.ok(!p.spots || at(p.work).some(q => q.tags.includes(p.spots[0])), `${id} has no place to work at ${p.work}`);
}
for (const id in POSTS) for (let h = 0; h < 24; h++) { const t = helloOf({ id }, h * 60); assert.ok(Object.values(VOICES[id]).flat(2).includes(t) && !(h >= 12 && /morning/i.test(t))); }
{ // A thought from the AI mind stays for two hours, and it is called one only as long as it is shown
  const s = JSON.parse(JSON.stringify(life)); while (s.tick % 1440 !== 840) stepSimulation(s, DEFAULT_PLAN, grid);
  for (const r of s.residents) r.thought = { text: 'From the AI mind.', tick: s.tick, src: 'ai' };
  const from = s.tick; let kept = 0; for (let i = 0; i < 1440; i++) { stepSimulation(s, DEFAULT_PLAN, grid); for (const v of viewResidents(s, DEFAULT_PLAN)) { assert.equal(v.mind === 'ai', v.thought === 'From the AI mind.', 'the badge tells the truth'); if (v.mind === 'ai') kept++; if (s.tick - from < 120) assert.equal(v.mind === 'ai', v.state !== 'asleep'); if (s.tick - from > 300) assert.equal(v.mind, 'routine'); } }
  assert.ok(kept >= 1190);
}

// 6. States saved by the version that is live today move over without a jump or a crash
const v1 = JSON.parse(fs.readFileSync(new URL('./state-v1.json', import.meta.url)));
for (const [name, raw] of Object.entries(v1)) {
  const copy = JSON.stringify(raw), s2 = reviveState(raw, DEFAULT_PLAN, grid); assert.equal(JSON.stringify(raw), copy, 'the saved state itself is not touched');
  assert.equal(s2.tick, raw.tick); assert.equal(s2.v, 2); assert.equal(Object.keys(s2.bonds).length, 45);
  for (const r of s2.residents) { assert.equal(zoneById.get(r.workZoneId).label, POSTS[r.id].work); assert.ok(r.thought.text && Array.isArray(r.diary) && !('aiOnline' in r) && grid.isWalkable(r.x, r.y)); assert.equal(r.coins, raw.residents.find(q => q.id === r.id).coins); }
  assert.ok(!JSON.stringify(s2.residents.map(r => r.facts)).includes('fisher at Great Buddha'), 'old hearsay about the old jobs is corrected');
  buildSnapshot(s2, DEFAULT_PLAN);
  if (name === 'night') assert.ok(viewResidents(s2, DEFAULT_PLAN).every(r => r.state === 'asleep'), 'nobody is woken up by the move');
  for (let i = 0; i < 1440; i++) stepSimulation(s2, DEFAULT_PLAN, grid);
  assert.deepEqual(reviveState(JSON.parse(JSON.stringify(s2)), DEFAULT_PLAN, grid).residents.map(r => r.homeZoneId), s2.residents.map(r => r.homeZoneId));
}
{ const a = reviveState(JSON.parse(JSON.stringify(life)), DEFAULT_PLAN, grid), b = JSON.parse(JSON.stringify(life)); for (let i = 0; i < 600; i++) { stepSimulation(a, DEFAULT_PLAN, grid); stepSimulation(b, DEFAULT_PLAN, grid); } assert.deepEqual(a, b, 'a restart does not change what happens next'); }
console.log(`[6/${STEPS}] ${Object.keys(v1).length} states saved by version 1 (at work, in the evening, asleep) go on as version 2`);

// 7. The AI mind: prompts, checks and budget, without a network
const chatting = (want = () => true) => { const s = reviveState(JSON.parse(JSON.stringify(life)), DEFAULT_PLAN, grid); while (!s.talks.some(t => t.start === s.tick && want(t))) stepSimulation(s, DEFAULT_PLAN, grid); return s; };
const nameOf = id => life.residents.find(r => r.id === id).name, fill = (order, texts) => ({ lines: order.map((id, i) => ({ who: nameOf(id), text: texts[i] })) }), wrap = o => ({ choices: [{ message: { content: '```json\n' + JSON.stringify(o) + '\n```' } }] });
{
  const s = chatting(t => !t.fact && /wheel|tomatoes|kite|moss|snail|kanji|work/.test(t.topic)), job = nextJob(s, DEFAULT_PLAN, AI_GAP_MS); assert.equal(job.kind, 'talk');
  const ask = buildAsk(job, s, DEFAULT_PLAN), t = s.talks.find(q => q.id === job.talkId), words = ['It is getting late.', 'One more thing, then I go.', 'Off with you.'];
  assert.ok(ask.user.length + ask.system.length < 2200 && ask.maxTokens <= 220); assert.deepEqual(ask.talk.order, [t.b, t.a, t.b]);
  for (const id of [t.a, t.b]) assert.match(ask.user, new RegExp(`${nameOf(id)} \\([a-z ]+, [a-z ]+\\)`), 'species and job stand beside the name');
  assert.ok(ask.user.includes(`{"lines":[{"who":"${nameOf(t.b)}","text":"..."},{"who":"${nameOf(t.a)}","text":"..."}`) && /lovely, wonderful, quite or perfect/.test(ask.system));
  const was = JSON.stringify(s), no = (o, why) => { assert.equal(applyAnswer(job, o, s, DEFAULT_PLAN, ask), false, why); assert.equal(JSON.stringify(s), was, why); };
  no(fill([t.a, t.b, t.a], words), 'the wrong one begins'); no(fill([t.b, t.b, t.a], words), 'they do not take turns'); no({ lines: words }, 'no names'); no(fill(ask.talk.order, ['...', '...', '...']), 'the form comes back empty'); no(fill([t.b, t.a], words), 'too short');
  no(fill(ask.talk.order, [`Thank you, ${nameOf(t.b).split(' ').at(-1)}!`, words[1], words[2]]), 'thanks themselves');
  assert.equal(applyAnswer(job, readAnswer(wrap(fill(ask.talk.order, words))), s, DEFAULT_PLAN, ask), true);
  assert.deepEqual(t.lines.slice(1), ask.talk.order.map((id, i) => ({ id, text: words[i] })));
  while (s.talks.some(q => q.id === t.id)) stepSimulation(s, DEFAULT_PLAN, grid);
  assert.ok(s.journal.some(e => e.src === 'ai' && e.lines?.[1].text === words[0]), 'the words said are the words written down');
  const late = chatting(), lj = nextJob(late, DEFAULT_PLAN, 0), la = buildAsk(lj, late, DEFAULT_PLAN); stepSimulation(late, DEFAULT_PLAN, grid); assert.deepEqual(nextJob(late, DEFAULT_PLAN, 0), lj, 'a conversation can still be picked up a minute later'); stepSimulation(late, DEFAULT_PLAN, grid); assert.notDeepEqual(nextJob(late, DEFAULT_PLAN, 0), lj);
  for (let i = 0; i < 3; i++) stepSimulation(late, DEFAULT_PLAN, grid);
  const then = JSON.stringify(late); assert.equal(applyAnswer(lj, fill(la.talk.order, ['Too late.', 'Too late.', 'Too late.', 'Too late.']), late, DEFAULT_PLAN, la), false); assert.equal(JSON.stringify(late), then, 'an answer that comes too late changes nothing');
}
for (const bad of [null, {}, { response: 'not json' }, { response: '{"lines":' }, { response: '[1,2]' }, { choices: [] }]) { const s = chatting(), was = JSON.stringify(s), j = nextJob(s, DEFAULT_PLAN, 0); assert.equal(applyAnswer(j, readAnswer(bad), s, DEFAULT_PLAN, buildAsk(j, s, DEFAULT_PLAN)), false); assert.equal(JSON.stringify(s), was); }
{ // News: one tells it, the other one does not know it
  const s = chatting(t => t.fact && /^ev-/.test(t.fact.id)), ask = buildAsk(nextJob(s, DEFAULT_PLAN, 0), s, DEFAULT_PLAN), t = s.talks.find(q => q.start === s.tick && q.fact);
  assert.deepEqual(ask.talk.order, [t.b, t.a, t.b, t.a]); assert.ok(ask.user.includes(`${nameOf(t.a)} KNOWS this news`) && ask.user.includes(`${nameOf(t.b)} DOES NOT KNOW it yet`) && new RegExp(`${nameOf(t.a)} was (there|not there and only heard about it)\\.`).test(ask.user)); assert.match(ask.user, /(ended at|is on now|are on now)/);
}
{ // What the model really said on the live town on Days 45-48, and what is done with it now. [speakers, news, phase, lines, verdict]
  const G = 'The library ghost story still gives everyone shivers.', H = 'The first harvest at Jomyoji is sweet this year.';
  for (const [a, b, news, phase, lines, want] of [
    ['hana', 'nibbles', G, null, ['Oh, do not worry! I am just looking for snacks.', 'Hungry again? You should try the honey biscuits.', 'I will later. Did you hear the library ghost story?', 'Not yet! Does it still give everyone shivers?'], /does not know/],
    ['hana', 'mei', H, 'over', ['Good morning, Hana! You are up early!', 'The sun is out. Look at these leaves!', 'The first harvest at Jomyoji is sweet this year.', 'That is good news for our tea!'], /news is not told|does not know/],
    ['momo', 'biscuit', null, null, ['Hello! This little rain is refreshing.', 'It is, though my mail bag is getting a bit damp.', 'Stay under the awning.'], /wrong job/],
    ['momo', 'biscuit', null, null, ['Stay under the awning for a while to dry off.', 'Thank you, Momo! You are always so kind.', 'Bye!'], /themselves/],
    ['nibbles', 'hoot', null, 'before', ['What is it, Nibbles?', 'The tea tasting starts this afternoon!', 'I will buy everyone a cup, Professor!'], /themselves/],
    ['mei', 'biscuit', null, null, ['Good morning!', 'The sun feels good on my fur already.', 'A good morning for a walk.'], /wrong body/],
    ['mochi', 'walt', null, 'before', ['The tea tasting was nice, was it not?', 'Yes, the chamomile was very calming.', 'I might buy a small tin.'], /not happened/],
    ['momo', 'mochi', null, 'before', ['I would love to.', 'Did you try that new jasmine blend yet?', 'Bring some later.'], /not happened/],
    ['tom', 'ines', null, null, ['Good evening.', 'Sit down, Walt!', 'I will.'], /not there/],
    ['tom', 'momo', null, 'before', ['Are you coming to the tea tasting?', 'I might. I hope they have something herbal.', 'Did you hear? They start at three.'], null],
    ['walt', 'mochi', H, 'over', ['Good evening, Walt. You look happy.', 'The first harvest at Jomyoji is sweet this year.', 'I will tell the others.', 'Do that.'], null],
    ['nibbles', 'hoot', G, 'over', ['What is it, Nibbles?', 'The library ghost story gives everyone shivers!', 'At this hour? Good heavens.'], null],
  ]) { const order = lines.map((_, i) => (i % 2 ? a : b)), why = wrongTalk(order.map((id, i) => ({ id, text: lines[i] })), { order, names: { [a]: nameOf(a), [b]: nameOf(b) }, news, phase, event: null }, life); if (want) assert.match(String(why), want, lines.join(' / ')); else assert.equal(why, null, lines.join(' / ')); }
}
{ // The one sentence about an event is true before, during and after it
  const e = eventsOf(1, DEFAULT_PLAN, seed).find(q => !q.off) ?? { ...eventsOf(1, DEFAULT_PLAN, seed)[0], off: false };
  assert.match(eventFact(e, e.from - 1, 'X'), /starts at \d+(:\d\d)? [AP]M, not yet begun/); assert.match(eventFact(e, e.from, 'X'), /(is|are) on now, until/); assert.match(eventFact(e, e.to, 'X'), /ended at \d+(:\d\d)? [AP]M\.$/); assert.match(eventFact(e, e.to + 1440, 'X'), /yesterday\.$/);
  assert.match(eventFact({ ...e, name: 'Fireworks over the bay', off: true }, e.from, 'X'), /fireworks over the bay at X are called off/);
}
assert.equal(cleanLine('<b>Hi</b>', 50), 'bHi/b'); assert.equal(cleanLine('Visit https://x.example now', 90), null); assert.equal(cleanLine('As an AI language model', 90), null); assert.equal(cleanLine('So happy 🎉', 90), null); assert.equal(cleanLine(42, 90), null); assert.ok(cleanLine('word '.repeat(60), 90).length <= 91);
for (const [said, shown] of [
  ['The sea is calm today," Mochi whispered.', 'The sea is calm today.'], ['What is it, Nibbles?" asked Prof. Hoot with a smile.', 'What is it, Nibbles?'], ['Mochi whispered, "Not so loud."', 'Not so loud.'], ['"I am tired," she said, "so I go home."', 'I am tired, so I go home.'], ['"I am late!" Biscuit barked, wagging happily.', 'I am late!'], ["'Not yet,' said Walt.", 'Not yet.'],
  ['It sounds very spooky.", "It really does! Let us go.', 'It sounds very spooky.'], ['The children will be so happy.",', 'The children will be so happy.'], ['*wags tail* Hello there!', 'Hello there!'], ['(smiling) Two more days.', 'Two more days.'],
  ['He calls it "the big one" and nobody laughs.', 'He calls it "the big one" and nobody laughs.'], ['The sign says "closed".', 'The sign says "closed".'], ['Walt says the tide is late.', 'Walt says the tide is late.'], ['Tom asked, and I said no.', 'Tom asked, and I said no.'],
  ['It is quite a perfect day.', 'It is a good day.'], ['Lovely! A wonderful idea.', 'Nice! A good idea.'], ['That is not quite right.', 'That is not quite right.'], ['An absolutely perfect loaf.', 'A good loaf.'], ['...', null],
]) assert.equal(cleanLine(said, 140), shown);
assert.equal(cleanLine('"Is that so," Walt said. I kept the shell.', 280, false), '"Is that so," Walt said. I kept the shell.', 'a diary may quote');
{
  const free = JSON.parse(JSON.stringify(life)); while (free.tick % 1440 !== 1020) stepSimulation(free, DEFAULT_PLAN, grid);
  const r = free.residents.find(q => q.id === 'hoot'); Object.assign(r.needs, { hunger: 80, energy: 80 }); r.talk = null;
  const beach = byLabel.get('Yuigahama Beach'), ids = new Set([beach.id]), job = { kind: 'mind', id: 'hoot' }, w = weatherAt(free.tick, seed).kind;
  assert.ok(applyAnswer(job, { thought: 'The sea would clear my head.', go: beach.id }, free, DEFAULT_PLAN, { zones: ids })); assert.equal(r.plan?.zoneId ?? null, w === 'rain' ? null : beach.id);
  r.plan = null; assert.ok(applyAnswer(job, { thought: 'Off I go.', go: 'z999' }, free, DEFAULT_PLAN, { zones: ids })); assert.equal(r.plan, null, 'only a place that was offered');
  for (const [k, v] of [['hunger', 20], ['energy', 20]]) { const keep = r.needs[k]; r.needs[k] = v; assert.equal(ideaAllowed(r, beach, free.tick, 'sunny'), false); r.needs[k] = keep; }
  assert.equal(ideaAllowed(r, beach, 1440 + 180, 'sunny'), false, 'asleep'); assert.equal(ideaAllowed(r, beach, 1440 + 600, 'sunny'), false, 'at work'); assert.equal(ideaAllowed(r, beach, free.tick, 'rain'), false); assert.equal(ideaAllowed(r, byLabel.get('Riverside Lot'), free.tick, 'sunny'), false);
}
{
  const b = freshBudget(); let t = Date.UTC(2026, 11, 8), n = 0; for (let i = 0; i < 86_400; i++, t += 1000) if (mayCall(b, t, AI_DAILY_CALLS)) { b.calls++; b.lastAt = t; n++; }
  assert.equal(n, AI_DAILY_CALLS, 'never more than the daily cap'); assert.ok(mayCall(b, t, AI_DAILY_CALLS), 'and again the next day');
  for (let i = 0; i < 3; i++) noteFailure(b, new Error('timeout'), t); assert.equal(mayCall(b, t + 60_000, 1000), false); assert.ok(mayCall(b, t + 11 * 60_000, 1000));
  noteFailure(b, new Error('5028: model was deprecated'), t); assert.equal(mayCall(b, t + 12 * 3600_000, 1000), false, 'a retired model is not tried again today');
}
{ // Neurons: a whole day of questions at the highest price, around the clock, stays below what Cloudflare gives for free
  const ask = { system: 'x'.repeat(400), user: 'x'.repeat(1800), maxTokens: 220 }, jobs = [{ kind: 'talk' }, { kind: 'mind' }, { kind: 'diary' }], spent = { talk: 0, mind: 0, diary: 0 }, b = freshBudget(); let t = Date.UTC(2026, 11, 8), evening = 0;
  for (let i = 0; i < 86_400; i++, t += 1000) { if (!mayCall(b, t, 1e9)) continue; const job = jobs.find(j => canAfford(b, j, ask, t)); if (!job) continue; const paid = charge(b, ask, t); spent[job.kind]++; if (i > 64_800) evening++; if (i % 3 === 0) settle(b, paid, {}); }
  assert.ok(b.neurons <= AI_DAILY_NEURONS && AI_DAILY_NEURONS < 10_000 && b.neurons > AI_DAILY_NEURONS * 0.9, `${b.neurons} neurons`); assert.ok(evening > 100, 'and there are words left in the evening');
  assert.equal(canAfford({ ...b, neurons: AI_DAILY_NEURONS * 0.2 }, jobs[1], ask, Date.UTC(2026, 11, 9)), false, 'thoughts give way first'); assert.ok(canAfford({ ...b, neurons: AI_DAILY_NEURONS * 0.2 }, jobs[0], ask, Date.UTC(2026, 11, 9)));
  const c = freshBudget(), paid = charge(c, ask, t); assert.equal(paid, worstCost(ask)); settle(c, paid, { usage: { prompt_tokens: 500, completion_tokens: 60 } }); assert.ok(Math.abs(c.neurons - (500 * 0.0091 + 60 * 0.0273)) < 1e-9 && c.calls === 1, 'what it really took'); const d = { ...c }; settle(d, 1, { usage: { prompt_tokens: 'x' } }); assert.deepEqual(d, c);
  assert.equal(loadBudget({ day: '2026-12-08', calls: 900, fails: 0, restUntil: 0, lastAt: 5 }).neurons, 6300, 'a count saved by the version before goes on');
}
console.log(`[7/${STEPS}] AI mind: valid answers are used, all others change nothing; budget and safety rules hold`);

// 8. The Durable Object can only be watched (mock SQLite + alarm + WebSocket, and a clock the test moves)
const realNow = Date.now;
let now = 1_800_000_000_000;
Date.now = () => now;
const kv = new Map(), frames = [];
let alarmAt = null, viewers = [];
const viewer = { send: m => frames.push(JSON.parse(m)), close() {} };
const nameId = name => ({ name, toString: () => 'id-of-' + name, equals: o => String(o) === 'id-of-' + name }); // ids as Cloudflare makes them: one name, one id
const ctx = {
  id: nameId('kamakura'),
  storage: {
    sql: { exec(sql, ...p) { if (/SELECT v/.test(sql)) return kv.has(p[0]) ? [{ v: kv.get(p[0]) }] : []; if (/INSERT INTO town_kv/.test(sql)) kv.set(p[0], p[1]); return []; } },
    async getAlarm() { return alarmAt; },
    async setAlarm(ts) { alarmAt = ts; },
  },
  getWebSockets: () => viewers,
  acceptWebSocket() {},
};
const asked = [], env = { TOWN: { idFromName: nameId, get: id => { asked.push(id.name); return town; } }, ASSETS: { fetch: () => new Response('page') } };
let town = new TownDurableObject(ctx, { ...env, TICK_MS: '10' }); // a leftover TICK_MS has no effect
const call = (p, method = 'GET', body) => worker.fetch(new Request('https://local/api/town/kamakura' + p, { method, body }), env);
const tick = async () => (await (await call('/state')).json()).snapshot.tick;
const start = await tick();
assert.equal(start, 420);
for (const p of ['/tick', '/wish', '/whisper', '/talk', '/key', '/plan', '/state', '/chronicle', '/speed', '/pause']) {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal((await call(p, method, '{"steps":60,"residentId":"mei","text":"Go to the beach"}')).status, 405, method + ' ' + p);
}
asked.length = 0;
for (const p of ['/tick', '/tick?steps=60', '/whisper', '/state/x', '/wsx']) assert.equal((await call(p)).status, 404);
for (const slug of ['nowhere', 'agent-town', 'kamakura2', 'kamakura%20', '%E0%A4%A', '..%2fkamakura', 'x'.repeat(5000), '__proto__', '']) for (const p of ['', '/', '/state', '/ws', '/plan', '/chronicle']) for (const method of ['GET', 'POST']) assert.equal((await worker.fetch(new Request(`https://local/api/town/${slug}${p}`, { method }), env)).status, 404, `${method} ${slug.slice(0, 20)}${p}`);
for (const p of ['/api/', '/api/towns', '/api/town']) assert.equal((await worker.fetch(new Request('https://local' + p), env)).status, 404);
assert.deepEqual(asked, [], 'no object is made for a town that does not exist');
assert.equal((await worker.fetch(new Request('https://local/api/town/Kamakura/state'), env)).status, 200); assert.equal((await worker.fetch(new Request('https://local/api/town/second/state'), { ...env, TOWNS: 'kamakura, second' })).status, 200); assert.deepEqual(asked.splice(0), ['kamakura', 'second'], 'TOWNS adds to the list');
const before = kv.get('sim');
for (const m of ['{"type":"tick","steps":60}', '{"type":"pause"}', 'nonsense', new ArrayBuffer(4)]) await town.webSocketMessage(viewer, m);
assert.equal(frames.length, 0, 'the town ignores whatever a viewer sends');
await town.webSocketMessage(viewer, '{"type":"ping"}');
assert.deepEqual(frames.pop(), { type: 'pong', tick: 420 });
assert.equal(await tick(), 420);
assert.equal(kv.get('sim'), before);
assert.ok(!('wishes' in (await (await call('/state')).json()).snapshot));
console.log(`[8/${STEPS}] Observer only: every write method is refused (405), WebSocket commands are ignored, no state changed`);
{ // Towns that earlier versions made for any name: they go for good, at their next alarm or visit. The real one never does
  const make = (name, more = {}) => {
    const box = { kv: new Map([['sim', '{}'], ['map', '"x"']]), alarm: now, closed: 0, log: [] }, c = { ...ctx, id: nameId(name), getWebSockets: () => [{ send() {}, close() { box.closed++; } }], storage: { sql: { exec(q, ...p) { box.log.push(q); if (/SELECT v/.test(q)) return box.kv.has(p[0]) ? [{ v: box.kv.get(p[0]) }] : []; if (/INSERT INTO town_kv/.test(q)) box.kv.set(p[0], p[1]); return []; } }, async getAlarm() { return box.alarm; }, async setAlarm(t) { box.alarm = t; }, async deleteAlarm() { box.alarm = null; }, async deleteAll() { box.kv.clear(); } } };
    return { box, town: new TownDurableObject(c, { ...env, ...more }) };
  }, gone = b => b.kv.size === 0 && b.alarm === null && b.closed === 1 && b.log.length === 0, warn = console.warn; console.warn = () => {};
  const one = make('agent-town'); await one.town.alarm(); assert.ok(gone(one.box), 'at its next alarm');
  const two = make('nowhere'); assert.equal((await two.town.fetch(new Request('https://local/api/town/kamakura/state'))).status, 404, 'by its id, whatever the address says'); assert.ok(gone(two.box));
  for (const [name, more] of [['kamakura', {}], ['kamakura', { DEFAULT_TOWN: 'kamakurra' }], ['kamakura', { TOWNS: 'other' }], ['second', { TOWNS: 'second' }], ['second', { DEFAULT_TOWN: 'second' }], ['anything', { TOWN: undefined }]]) { const k = make(name, more); k.box.alarm = null; await k.town.alarm(); assert.ok(k.box.kv.has('anchor') && k.box.alarm > now && !k.box.closed, `${name} ${JSON.stringify(more)} stays`); }
  console.warn = warn;
}

// 9. 1 game minute = 1 real second, with or without viewers, with late alarms, across a restart, and never faster
assert.equal(REAL_MS_PER_GAME_MINUTE, 1000);
const t0 = now, live = async ms => { const end = now + ms; while (alarmAt <= end) { now = alarmAt + [0, 3, 40, 250][now % 4]; alarmAt = null; await town.alarm(); } now = end; };
viewers = [viewer]; await call('/state'); // a viewer is connected: the next alarm moves to the next full second
assert.ok(alarmAt - now <= 1000);
await live(120_000);
assert.equal(await tick(), 420 + 120);
const diffs = frames.splice(0);
assert.ok(diffs.length >= 115 && diffs.every((f, i) => f.type === 'diff' && (!i || f.tick - diffs[i - 1].tick === 1)), `one update per second: ${diffs.length}`);
viewers = []; await live(600_000);
assert.equal(await tick(), 420 + 720, 'nobody watching: same pace');
assert.equal(frames.length, 0);
now += 7_000; town = new TownDurableObject(ctx, env); // evicted and started again from storage
assert.equal(await tick(), 420 + 727);
while ((await tick()) % 1440 !== 180) await live(1000);
const night = await tick(), nightMs = now; await live(90_000);
assert.ok(JSON.parse(kv.get('sim')).residents.every(r => r.activity.startsWith('Sleeping')));
assert.equal(await tick() - night, 90, 'at 3 AM, with everyone asleep, the pace is the same');
assert.equal(await tick() - 420, Math.floor((now - t0) / 1000));
now += 5 * 3600_000; alarmAt = null; const held = await tick();
assert.equal(held - night, 90, 'after a five-hour outage the town goes on from where it was instead of racing ahead');
await live(10_000); assert.equal(await tick(), held + 10);
// a new map under the same name: the town saved on the old one (zone ids and all) starts again, and only then
const otherMap = { ...DEFAULT_PLAN, zones: DEFAULT_PLAN.zones.map((z, i) => (i ? z : { ...z, x: z.x + 1 })) };
assert.equal(planId(DEFAULT_PLAN), '8b6de220-118c', 'the live town was saved on this map. Another value means that it starts again at day 1'); assert.notEqual(planId(otherMap), planId(DEFAULT_PLAN));
assert.equal(planId(JSON.parse(JSON.stringify(DEFAULT_PLAN))), planId(DEFAULT_PLAN));
town = new TownDurableObject(ctx, env); assert.ok(await tick() >= held + 10, 'same map: goes on');
kv.delete('map'); kv.set('plan', JSON.stringify(otherMap)); // as the first deployed version stored it
town = new TownDurableObject(ctx, env); assert.equal(await tick(), 420, 'another map: a new town');
town = new TownDurableObject(ctx, env); now += 5_000; assert.equal(await tick(), 425, 'and that one goes on');
{ // What is written to SQLite: one row per save, and the map and the anchor only when they change
  const rows = [], was = ctx.storage.sql.exec; ctx.storage.sql.exec = (q, ...p) => { if (/INSERT INTO town_kv/.test(q)) rows.push(p[0]); return was(q, ...p); };
  const t0 = now; for (let i = 1; i <= 600; i++) { now = t0 + i * 1000; await town.alarm(); }
  assert.deepEqual([...new Set(rows)], ['sim']); assert.equal(rows.length, 60, 'once in ten minutes of the town');
  rows.length = 0; const again = new TownDurableObject(ctx, env); await again.alarm(); assert.deepEqual(rows, [], 'and nothing at all for waking up'); ctx.storage.sql.exec = was; town = again;
}
Date.now = realNow;
console.log(`[9/${STEPS}] Clock: ${Math.round((nightMs - t0) / 1000)} real seconds = ${night - 420} game minutes; same at night, unwatched, with late alarms and after a restart`);

// 10. The AI mind in the Durable Object: the clock never waits for it, and nothing is spent unless somebody watches the real town
{
  const store = new Map(), out = []; let at = null, eyes = [], calls = [], answer = () => new Promise(() => {});
  now = 1_800_000_000_000; Date.now = () => now;
  const c2 = { ...ctx, storage: { ...ctx.storage, sql: { exec(q, ...p) { if (/SELECT v/.test(q)) return store.has(p[0]) ? [{ v: store.get(p[0]) }] : []; if (/INSERT INTO town_kv/.test(q)) store.set(p[0], p[1]); return []; } }, async getAlarm() { return at; }, async setAlarm(ts) { at = ts; } }, getWebSockets: () => eyes };
  const e2 = { ...env, DEFAULT_TOWN: 'kamakura', AI: { run: (model, input, options) => { calls.push({ model, input, at: now }); return answer(input, options); } } };
  const open = async (slug = 'kamakura') => { const d = new TownDurableObject(c2, e2); await d.fetch(new Request(`https://local/api/town/${slug}/state`)); return d; };
  const watch = async (d, s) => { for (let i = 0; i < s; i++) { now += 1000; await d.alarm(); await Promise.resolve(); await Promise.resolve(); } }, tickOf = async d => (await (await d.fetch(new Request('https://local/api/town/kamakura/state'))).json()).snapshot.tick;
  let d = await open(); await watch(d, 300); assert.equal(calls.length, 0, 'nobody watches: no calls');
  eyes = [{ send: m => out.push(JSON.parse(m)), close() {} }];
  const t1 = await tickOf(d); await watch(d, 120); assert.equal(await tickOf(d) - t1, 120, 'a call that never answers does not hold up the clock'); assert.equal(calls.length, 1, 'one call at a time');
  assert.equal(calls[0].model, '@cf/google/gemma-4-26b-a4b-it'); assert.equal(calls[0].input.chat_template_kwargs.enable_thinking, false);
  d = await open(); calls = []; const reply = input => { const u = input.messages[1].content, who = [...u.matchAll(/\{"who":"([^"]+)"/g)].map(m => m[1]), news = u.match(/tells it: "(.+?)"( The |\n)/)?.[1]; return who.length ? { lines: who.map((w, i) => ({ who: w, text: news && i === 1 ? news : ['Is that so?', 'It is!', 'Well then.', 'Off I go.'][i] })) } : /"diary"/.test(u) ? { diary: 'The sea was quiet and so was I.' } : { thought: 'The sea is calm today.', go: 'stay' }; };
  answer = async input => ({ choices: [{ message: { content: JSON.stringify(reply(input)) } }], usage: { prompt_tokens: 480, completion_tokens: 70 } });
  await watch(d, 1500); assert.ok(calls.length > 20 && calls.every((c, i) => !i || c.at - calls[i - 1].at >= AI_GAP_MS), `${calls.length} calls, never closer than the gap`);
  assert.ok(out.some(f => f.diaries && JSON.stringify(f.diaries).includes('The sea was quiet')) && out.some(f => f.newJournal.some(e => e.src === 'ai' && e.lines.length > 3 && e.lines[1].text === 'Is that so?')), 'diaries and conversations reach the viewers');
  await watch(d, 1440); assert.ok(out.some(f => f.residents.some(r => r.mind === 'ai' && r.thought === 'The sea is calm today.')), 'and so do thoughts');
  for (const f of out) for (const r of f.residents ?? []) assert.equal(r.mind === 'ai', r.thought === 'The sea is calm today.', '"AI mind" stands only beside words that came from it');
  { const b = JSON.parse(store.get('ai')); assert.equal(b.calls, calls.length + 1, 'every call is counted, across restarts'); assert.ok(Math.abs(b.neurons - calls.length * (480 * 0.0091 + 70 * 0.0273)) < 12, `${b.neurons} neurons for ${calls.length} calls and one that never came back`); }
  calls = []; answer = async () => { throw new Error('3036: daily free allocation'); }; await watch(d, 600); assert.equal(calls.length, 1, 'out of free neurons: no more calls today'); assert.ok(out.at(-1).residents.length === 10);
  store.clear(); calls = []; c2.id = nameId('second'); e2.TOWNS = 'second'; d = await open('second'); await watch(d, 400); assert.equal(calls.length, 0, 'a second town never spends');
  Date.now = realNow;
}
console.log(`[10/${STEPS}] AI mind in the Durable Object: never blocks, never overspends, only for viewers of the real town`);

// 11. The page: view controls only, and a tooltip for everything on the Kamakura map
const pub = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), page = pub('index.html'), app = pub('app.js');
const controls = [...page.matchAll(/<(button|input|select|textarea|form)\b([^>]*)>/g)].map(m => [m[1], (m[2].match(/id="([^"]+)"/) || m[2].match(/data-style="([^"]+)"/) || [])[1]]);
const allowed = ['langEn', 'langJa', 'langZh', 'freeCam', 'tabTown', 'tabWho', 'more', 'chaseStop', 'openRoster', 'openBook', 'watchBtn', 'awayClose', 'zoomOut', 'zoomIn', 'zoomFit', 'labelsBtn', 'gridBtn', 'cartoon', 'clean', 'pixel', 'hidePanels'];
assert.deepEqual(controls.map(c => c[1]).sort(), allowed.sort());
assert.ok(controls.every(c => c[0] === 'button'));
assert.ok(!/method:\s*['"](POST|PUT|PATCH|DELETE)/i.test(app) && !/whisper|wish|\/tick|\/talk/i.test(app + page));
{ const line = pub('line.js'), extra = pub('i18n.js') + pub('stage.js') + pub('movers.js') + pub('director.js') + pub('away.js'), sends = [app, line, extra].flatMap(f => [...f.matchAll(/\.send\(([^)]*)\)/g)].map(m => m[1])); assert.deepEqual(sends, ['PING']); assert.match(line, /PING = '\{"type":"ping"\}'/); assert.ok(!/method:|fetch\(/.test(line + extra) && !/new [\w.]*WebSocket/.test(app + extra), 'one line to the town, and it only listens'); }
const hoverClasses = ['drag', 'on-person', 'over'], css = pub('styles.css');
assert.deepEqual([...css.matchAll(/#map\.([\w-]+)\{/g)].map(m => m[1]).sort(), hoverClasses);
const panels = css.replace(/#map\.[\w-]+\{[^}]*\}/g, '');
for (const c of hoverClasses) assert.ok(!new RegExp(`\\.${c}(?![\\w-])`).test(panels), `.${c} only changes the cursor, so pointing at something never resizes the map`);
const sandbox = { console, document: { createElement: () => ({ getContext: () => ({}) }) } };
sandbox.window = sandbox; vm.createContext(sandbox);
vm.runInContext(pub('engine.js'), sandbox);
vm.runInContext(pub('observer.js') + '\nwindow.TownLens = TownLens;', sandbox);
sandbox.PLAN = DEFAULT_PLAN;
const W = vm.runInContext('AgentTownEngine.createWorld(PLAN, { noStaticResidents: true, noStaticTrains: true })', sandbox), Lens = sandbox.TownLens;
assert.deepEqual([...W.zones].map(z => z.label), DEFAULT_PLAN.zones.map(z => z.label), 'zones keep the order of the plan');
assert.equal(W.OBJ.filter(o => o.skip).length, 5, 'the 5 static trains stay in W.OBJ for index stability but are skipped when drawing');
const unknown = new Set(W.OBJ.filter(o => !Lens.entry(o)).map(o => Lens.keyOf(o)));
assert.equal(unknown.size, 0, 'objects without a name: ' + [...unknown].join(', '));
const at = minute => W.OBJ.map(o => Lens.describe(o, { lang: 'en', minute, time: m => String(m), place: () => 'x' })), noon = at(720), late = at(180);
assert.ok(noon.every(d => d.name && d.type && d.category && d.status));
const changed = noon.filter((d, i) => d.status !== late[i].status).length;
assert.ok(changed > W.OBJ.length / 3);
console.log(`[11/${STEPS}] Page: ${controls.length} view buttons and nothing else; all ${W.OBJ.length} buildings and objects have a tooltip, ${changed} read differently at noon and at 3 AM`);
// On a map with height, what a viewer points at lies where it is drawn: on its hill, and not through one
if (W.elev) {
  for (const z of W.zones) assert.ok(Number.isFinite(W.elev(z.X + z.W / 2, z.Y + z.H / 2)));
  const high = W.OBJ.filter(o => o.kit !== 'deck' && o.z > 40);
  assert.ok(high.length > 1000);
  for (const o of high) assert.equal(Lens.footprint(o)[0][1], (o.x + o.y) * 16 - o.z);
  for (const o of W.OBJ.filter(o => o.kit === 'deck')) { const f = Lens.footprint(o), y = /\/y/.test(o.v); assert.ok(Math.abs(f[0][1] - ((o.x + o.y) * 16 - o.z0)) < 1e-6 && Math.abs(f[2][1] - ((o.x + o.y + 2) * 16 - o.z1)) < 1e-6, 'a bridge slopes along its axis ' + y); }
  let seen = 0, hid = 0;
  for (const o of W.OBJ) {
    if (o.kit === 'deck' || o.skip || o.i % 5) continue;
    const c = Lens.footprint(o), wx = (c[0][0] + c[2][0]) / 2, wy = (c[0][1] + c[2][1]) / 2, tile = W.pick(wx, wy), got = Lens.pick(W, wx, wy, 1);
    if (tile[0] + tile[1] > o.nd) { hid++; assert.notEqual(got, o, `${Lens.keyOf(o)} at ${o.x},${o.y} is behind a hill`); } else if (Lens.inPrism(o, wx, wy)) { seen++; assert.ok(got && got.s >= o.s, `${Lens.keyOf(o)} at ${o.x},${o.y} cannot be pointed at`); }
  }
  assert.ok(seen > 1000 && hid > 0);
  console.log(`      Terrain: outlines and hit-testing follow the ground (${seen} objects in view, ${hid} behind hills)`);
}
// The worker draws the same 8-bit pixels as the page would, and finds the lamps and windows that glow at night
{
  const sent = [], me = { console, postMessage: m => sent.push(m) }; me.self = me; vm.createContext(me); me.importScripts = (...f) => f.forEach(n => vm.runInContext(pub(n.slice(1)), me));
  vm.runInContext(pub('pixel-worker.js'), me); me.onmessage({ data: { plan: JSON.parse(JSON.stringify(DEFAULT_PLAN)) } });
  const { windows, lamps } = sent.find(m => m.lights).lights, on = { weather: 'rain' }; assert.ok(sent[0].ready && windows.length > 1000 && lamps.length > 500, `${windows.length} windows, ${lamps.length} lamps`);
  for (const w of windows) assert.ok(Lens.isBuilding(W.OBJ[w.o]) && w.q.length === 4 && w.q.flat().every(Number.isFinite));
  me.onmessage({ data: { id: 1, w: 256, h: 256, m: [0.5, 0.5, 128, -1000], box: [-256, 2000, 256, 2512], mode: 0, fine: true } });
  const c = sandbox.PixelArt.createPixelCtx(256, 256, { palette: 'nes', dither: true, outline: true }); sandbox.AgentTownEngine.setOutlines(true); c.setTransform(0.5, 0, 0, 0.5, 128, -1000); W.render(c, -256, 2000, 256, 2512, 0);
  assert.ok(Buffer.from(c.getBuffer()).equals(Buffer.from(sent.at(-1).buf)), 'same pixels');
  const say = (key, minute, more) => Lens.describe(W.OBJ.find(o => Lens.keyOf(o) === key), { lang: 'en', minute, time: m => String(m), ...more }).status;
  assert.equal(say('z:clothesline', 720, on), 'Laundry taken in, it is raining'); assert.equal(say('z:clothesline', 720), 'Laundry out to dry', 'an app without weather reads as before');
  assert.equal(say('k:lamp', 1200, on), 'Lit until 390'); assert.match(say('k:house/old', 1200, { timer: () => 1350 }), /timer until 1350/);
  assert.ok(!/method:|fetch\(|WebSocket/.test(pub('atmosphere.js') + pub('pixel-worker.js')), 'neither talks to the server');
  console.log(`      Night: ${lamps.length} lamps and ${windows.length} windows can be lit; the worker draws the same 8-bit pixels as the page`);
}
// The line to the town: pauses that grow, and a hidden page that hangs up. With a clock, sockets and a page the test moves
{
  const make = () => {
    const p = { t: 0, jobs: [], sockets: [], hidden: false, heard: [], live: [], on: {} }, at = (f, ms, every) => { const j = { f, at: p.t + ms, every: every ? ms : 0 }; p.jobs.push(j); return j; }, off = j => { const i = p.jobs.indexOf(j); if (i >= 0) p.jobs.splice(i, 1); };
    p.run = ms => { const end = p.t + ms; for (;;) { const j = p.jobs.filter(q => q.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; p.t = j.at; if (j.every) j.at += j.every; else off(j); j.f(); } p.t = end; };
    class WS { constructor(url) { this.url = url; this.readyState = 0; this.sent = []; this.at = p.t; p.sockets.push(this); } send(m) { this.sent.push(m); } close() { if (this.readyState === 3) return; this.readyState = 3; this.closed = p.t; this.onclose?.(); } up() { this.readyState = 1; this.onopen(); this.say({ type: 'snapshot', snapshot: {} }); } say(m) { this.onmessage({ data: typeof m === 'string' ? m : JSON.stringify(m) }); } }
    const win = { WebSocket: WS, performance: { now: () => p.t }, Math: { random: () => p.chance ?? 0.5 }, setTimeout: (f, ms) => at(f, ms), setInterval: (f, ms) => at(f, ms, true), clearTimeout: off, clearInterval: off, addEventListener: (n, f) => { p.on[n] = f; }, document: { get visibilityState() { return p.hidden ? 'hidden' : 'visible'; }, addEventListener: (n, f) => { p.on[n] = f; } } };
    p.hide = h => { p.hidden = h; p.on.visibilitychange(); }; p.line = () => Line.open({ url: 'ws://x', hear: m => p.heard.push(m), live: v => p.live.push(v), page: win }); return p;
  };
  const box = { console }; box.window = box; vm.createContext(box); vm.runInContext(pub('line.js') + '\nwindow.TownLine = TownLine;', box); const Line = box.TownLine;
  assert.deepEqual([0, 1, 2, 3, 4, 20].map(n => [Line.wait(n, 0), Line.wait(n, 1)]), [[3000, 6000], [6000, 12000], [12000, 24000], [24000, 48000], [30000, 60000], [30000, 60000]].map(a => [...a]));
  const p = make(); p.line(); p.sockets[0].up(); p.run(11_000); p.sockets[0].say('not json'); p.sockets[0].say({ type: 'pong' }); assert.equal(p.heard.length, 2); assert.deepEqual(p.live, [false, true]); assert.ok(p.sockets[0].sent.every(m => m === '{"type":"ping"}') && p.sockets[0].sent.length);
  p.sockets[0].close(); const gaps = []; for (let i = 1; i < 8; i++) { p.run(70_000); } // the town is away: nobody answers
  for (let i = 1; i < p.sockets.length; i++) gaps.push(p.sockets[i].at - p.sockets[i - 1].closed); assert.equal(gaps[0], 4500); assert.ok(gaps.every((g, i) => g <= 60_000 && (!i || g >= gaps[i - 1])) && p.sockets.length < 14, `${p.sockets.length} tries in eight minutes: ${gaps}`);
  while (p.sockets.at(-1).readyState === 3) p.run(1000); p.sockets.at(-1).up(); p.run(2000); p.sockets.at(-1).close(); const n = p.sockets.length; p.run(20_000); assert.equal(p.sockets.length, n, 'a line that breaks at once does not start the count again');
  while (p.sockets.at(-1).readyState === 3) p.run(1000); p.sockets.at(-1).up(); const keep = () => { for (let i = 0; i < 12; i++) { p.run(1000); p.sockets.at(-1).say({ type: 'diff' }); } }; keep(); p.sockets.at(-1).close(); const m = p.sockets.length; p.run(4500); assert.equal(p.sockets.length, m + 1, 'after a steady one it does');
  p.sockets.at(-1).up(); p.run(16_000 + 4000); assert.equal(p.sockets.at(-2).readyState === 3 || p.sockets.at(-1).readyState === 3, true, 'silence for 15 seconds is a dead line');
  // hidden
  const q = make(), line = q.line(), feed = s => { for (let i = 0; i < s; i++) { q.run(1000); if (q.sockets.at(-1).readyState === 1) q.sockets.at(-1).say({ type: 'diff' }); } }; q.sockets[0].up(); feed(20);
  q.hide(true); feed(290); assert.equal(q.sockets[0].readyState, 1, 'a short look at another tab changes nothing'); q.hide(false); feed(60); q.hide(true); feed(299); assert.equal(q.sockets[0].readyState, 1); feed(2); assert.equal(q.sockets[0].readyState, 3, 'five minutes'); assert.ok(line.sleeping); feed(3600); q.on.online(); assert.equal(q.sockets.length, 1, 'and it does not call again while nobody looks');
  q.hide(false); assert.equal(q.sockets.length, 2, 'somebody looks: at once'); q.sockets[1].up(); assert.equal(q.live.at(-1), true);
  q.sockets[1].close(); q.hide(true); feed(400); const tries = q.sockets.length; feed(1200); assert.equal(q.sockets.length, tries, 'not even after an outage'); q.hide(false); assert.equal(q.sockets.length, tries + 1);
  const r = make(); r.hidden = true; r.line(); r.sockets[0].up(); for (let i = 0; i < 301; i++) { r.run(1000); if (r.sockets[0].readyState === 1) r.sockets[0].say({ type: 'diff' }); } assert.equal(r.sockets[0].readyState, 3, 'also for a page that was opened in the background');
  console.log(`      Line: pauses of ${gaps.map(g => g / 1000).join(', ')} s; hangs up after 5 hidden minutes and is back at once`);
}
// Depth and words on the map
{
  vm.runInContext(pub('stage.js') + '\nwindow.Stage = Stage;', sandbox); const St = sandbox.Stage, S = St.create(W); let behindHouse = 0, all = 0;
  for (const p of grid.spots.flat()) { const { objects } = S.blockers(p.x + 0.5, p.y + 0.5); all++; if (objects.some(o => Lens.isBuilding(o) && o.x + o.y > p.x + p.y - 12)) behindHouse++; for (const o of objects) assert.ok(o.x + o.w > p.x + 0.65 || o.y + o.h > p.y + 0.65, `${Lens.keyOf(o)} lies behind ${p.x},${p.y}`); }
  assert.ok(behindHouse > 100 && behindHouse < all, `${behindHouse} of ${all}`);
  const obj = (x, y, w, h, kit) => ({ x, y, w, h, kit }), who = (x, y) => obj(x - 0.15, y - 0.15, 0.3, 0.3);
  assert.equal(St.inFront(obj(5, 5, 3, 3), who(4.5, 6)), true); assert.equal(St.inFront(obj(5, 5, 3, 3), who(8.5, 6)), false); assert.equal(St.inFront(obj(5, 5, 1, 1, 'deck'), who(5.2, 5.2)), false);
  assert.deepEqual([4.2, 4.8].map(y => St.inFront(obj(0, 4, 7, 1, 'torii'), who(0.5, y))), [true, false], 'through a gate: the beam is in front until its middle');
  // No two boxes overlap, none leaves the visible map, none lies on a panel or on somebody's head
  let drawn = 0, wanted = 0; const rand = (s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 8 & 0xffff) / 0x10000))(7), lap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (let round = 0; round < 400; round++) {
    const bounds = { l: 340, t: 6, r: 1090, b: 850 }, cx = 420 + rand() * 600, cy = 120 + rand() * 600, items = [], walls = [{ x: 380, y: 840, w: 650, h: 50 }], n = 2 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) { const x = Math.max(341, Math.min(1089, cx + (rand() - 0.5) * 220)), y = cy + (rand() - 0.5) * 160; walls.push({ x: x - 8, y, w: 16, h: 30, of: 'n' + i }); items.push({ id: 'n' + i, kind: 'name', x, y, w: 40 + rand() * 30, h: 18, body: 34, pri: i ? 4 : 0, must: !i }); if (i < 3) items.push({ id: 'b' + i, kind: 'bubble', x, y: y - 22, w: 90 + rand() * 110, h: 24 + 15 * Math.floor(rand() * 3), body: 56, pri: i ? 3 : 2, must: !i }); }
    const got = St.place(items, { bounds, walls }), boxes = [...got.values()]; wanted += items.filter(i => i.kind === 'bubble').length; drawn += [...got].filter(([id]) => id[0] === 'b').length;
    boxes.forEach((a, i) => { assert.ok(a.x >= bounds.l && a.y >= bounds.t && a.x + a.w <= bounds.r && a.y + a.h <= bounds.b, 'clear of the side panels'); for (const b of boxes.slice(i + 1)) assert.ok(!lap(a, b), 'words on words'); for (const q of walls) assert.ok(!lap(a, q) || [...got].some(([id, v]) => v === a && q.of === id), 'words on a face'); });
    const next = St.place(items.map(i => ({ ...i, x: i.x + 0.4 })), { bounds, walls: walls.map(q => q.of ? { ...q, x: q.x + 0.4 } : q), last: got }); for (const [id, b] of got) if (next.has(id) && b.i === 0) assert.ok(Math.abs(next.get(id).x - b.x) < 60, 'it stays where it is');
  }
  assert.ok(drawn > wanted * 0.97, `${drawn} of ${wanted} bubbles find room in a crowd`);
  console.log(`      Stage: ${behindHouse} of ${all} places to stand have a building in front; ${drawn} of ${wanted} speech bubbles in crowds find room, none on another`);
}
// 8-bit trees: a full dark line around every crown, and a colour that is not the ground's, on every ground there is
{
  const PA = sandbox.PixelArt, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), rows = [], grounds = new Map(); sandbox.AgentTownEngine.setOutlines(true);
  W.OBJ.filter(o => o.kit === 'tree' || o.kit === 'great').forEach(o => { const k = W.KN[W.G[Math.floor(o.y) * W.COLS + Math.floor(o.x)]]; const key = o.kit + '/' + o.v; if (!grounds.has(key)) grounds.set(key, { o, on: new Set() }); grounds.get(key).on.add(k); });
  for (const [key, { o }] of grounds) {
    const w = 130, h = 140, c = PA.createPixelCtx(w, h, { palette: 'nes', dither: true, outline: true, skipShadows: true }), x = (o.x + o.w / 2 - o.y - o.h / 2) * 32, y = (o.x + o.y + (o.w + o.h) / 2) * 16 - o.z; c.setTransform(0.5, 0, 0, 0.5, 65 - x / 2, 125 - y / 2); W.drawObj(c, o); const b = c.getBuffer(), on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && b[(j * w + i) * 4 + 3] > 0; let rim = 0, dark = 0;
    for (let j = 0; j < 125 - 14 * o.w; j++) for (let i = 0; i < w; i++) if (on(i, j) && !(on(i - 1, j) && on(i + 1, j) && on(i, j - 1) && on(i, j + 1))) { rim++; const p = (j * w + i) * 4; if (b[p] * 0.3 + b[p + 1] * 0.59 + b[p + 2] * 0.11 < 90) dark++; }
    rows.push([key, dark / rim]);
  }
  for (const [key, share] of rows) if (!/palm|bamboo|niwaki/.test(key)) assert.ok(share > 0.9, `${key}: ${(share * 100).toFixed(0)}% of the crown's edge is drawn`);
  assert.ok(rows.length >= 8); const round = rows.filter(r => /ginkgo/.test(r[0])); assert.ok(round.length);
  console.log(`      8-bit trees: ${rows.map(r => `${r[0]} ${(r[1] * 100).toFixed(0)}%`).join(', ')} of the edge is a dark line`);
}
// Sunrise and sunset: gold, then rose, then dusk; nothing at noon; and no jump from one minute to the next
{
  const At = vm.runInContext(pub('atmosphere.js') + '\nAtmosphere', vm.createContext({})), mix = (m, kind = 'sunny') => At.dayTint(m, kind).reduce((c, [rgb, a, how]) => { const t = rgb.match(/\d+/g).map(Number); return c.map((v, i) => (how === 'multiply' ? v * (1 - a + a * t[i] / 255) : v * (1 - a) + t[i] * a)); }, [230, 225, 215]);
  assert.deepEqual([600, 720, 900, 390, 990].map(m => At.dayTint(m, 'sunny').length), [0, 0, 0, 0, 0]); assert.deepEqual([0, 180, 1300].map(m => JSON.stringify(At.dayTint(m, 'sunny'))), Array(3).fill('[["rgb(24,30,78)",0.5,"source-over"]]'), 'the night is as it was');
  for (let m = 0; m < 1440; m++) { const a = mix(m), b = mix(m + 1); assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 4), `a jump at ${m}`); assert.ok(At.nightAt(m) >= 0 && At.nightAt(m) <= 1); }
  for (const [m, warm] of [[365, 40], [1035, 50], [1060, 60]]) { const [r, , b] = mix(m); assert.ok(r - b > warm, `${m}: ${mix(m)}`); } for (const m of [325, 1080]) { const [r, g, b] = mix(m); assert.ok(r > b && b > g - 16, `rose at ${m}: ${mix(m)}`); } { const [r, g, b] = mix(1115); assert.ok(b > r - 8 && b > g, `dusk: ${mix(1115)}`); }
  const strength = (m, k) => { const a = mix(m, k); return a[0] - a[2]; }; assert.ok(strength(1050, 'rain') < strength(1050, 'sunny') - 25, 'less of it in the rain');
  console.log('      Sky: rose, gold and clear from 5:00 to 6:30; gold, rose and dusk from 16:30 to 18:30; never a jump');
}
assert.ok(viewResidents(sim, DEFAULT_PLAN).every(r => r.activity && r.state));

// 12. Deploy 2: Running Enoden & JR trains (A3), Smart opening shot & Auto-Director (B1/B2), 400-day Chronicle & While-you-were-away (B3/B4)
{
  // A3: Movers deterministic timetable, station pauses, spacing, reduced-motion, and tooltip
  assert.ok(Array.isArray(DEFAULT_PLAN.railLines) && DEFAULT_PLAN.railLines.length === 2, 'railLines bundled in DEFAULT_PLAN');
  assert.equal(planId(DEFAULT_PLAN), '8b6de220-118c', 'adding railLines keeps planId identical');
  vm.runInContext(pub('movers.js') + '\nwindow.Movers = Movers;', sandbox);
  const M = sandbox.Movers.create(DEFAULT_PLAN);
  assert.equal(M.hasRails, true);
  let night = 0, dayMoving = 0, maxGap = 0, gap = 0, enodenOverlap = 0;
  const stops = new Set();
  for (let m = 0; m < 1440; m++) {
    const tr = M.trainsAt(m, 0.25);
    assert.deepEqual(tr, M.trainsAt(m, 0.25), 'pure deterministic function of tick + frac');
    if (m < 300) { night += tr.length; continue; }
    const enodens = tr.filter(t => t.kind === 'enoden');
    if (enodens.length > 1) enodenOverlap++;
    if (tr.some(t => t.state === 'moving' || t.state === 'arriving')) { dayMoving++; gap = 0; } else { gap++; if (gap > maxGap) maxGap = gap; }
    for (const t of tr) {
      if (t.state === 'stopped' && t.station) stops.add(`${t.kind}:${t.station}`);
      // Verify adjacent cars are cleanly spaced (~3 tiles)
      for (let i = 1; i < t.cars.length; i++) {
        const d = Math.hypot(t.cars[i].cx - t.cars[i - 1].cx, t.cars[i].cy - t.cars[i - 1].cy);
        assert.ok(d >= 2.1 && d <= 3.1, `${t.id} car spacing ${d.toFixed(2)} at m=${m}`);
      }
      const tip = M.tooltip(t, 'Railway');
      assert.ok(tip.name && tip.status && tip.category === 'Transport');
    }
  }
  assert.equal(night, 0, 'no trains run before 5:00 AM');
  assert.equal(enodenOverlap, 0, 'zero single-track Enoden collisions');
  { // no two trains are ever in the same place, also where the JR crosses the Enoden on the level, and none vanishes outside a tunnel at midnight
    const box = c => (c.ax === 'y' ? [c.cx - 0.33, c.cy - 1.43, c.cx + 0.33, c.cy + 1.43] : [c.cx - 1.43, c.cy - 0.33, c.cx + 1.43, c.cy + 0.33]);
    const hit = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
    for (let i = 300 * 20; i < 1440 * 20; i++) {
      const tr = M.trainsAt(Math.floor(i / 20), (i % 20) / 20);
      for (let a = 0; a < tr.length; a++) for (let b = a + 1; b < tr.length; b++) for (const p of tr[a].cars) for (const q of tr[b].cars) assert.ok(!hit(box(p), box(q)), `${tr[a].id} drives through ${tr[b].id} at minute ${i / 20}`);
    }
    assert.equal(M.trainsAt(1439, 0.99).length, 0, 'the last train is gone before midnight');
  }
  assert.ok(maxGap <= 20, `max gap without a moving train is ${maxGap}s (target <= 20s)`);
  assert.deepEqual([...stops].sort(), ['enoden:Hase Station', 'enoden:Kamakura Station', 'enoden:Yuigahama Station', 'jr:Kamakura Station']);
  // Verify Stage blockers accept train car footprint and skip static trains
  const S = sandbox.Stage.create(W);
  const bAtHase = S.blockers(49.5, 109.5, { w: 3, h: 1, box: M.CAR_BOX });
  assert.ok(bAtHase.objects.every(o => !o.skip), 'skipped static trains never occlude moving trains');
  assert.ok(bAtHase.objects.some(o => o.kit === 'platform'), 'Hase Station platform stands in front of the Enoden track');

  // B1 + B2: Smart opening shot & Auto-Director scoring, framing, hold, conversation lock, and anti-repeat
  vm.runInContext(pub('director.js') + '\nwindow.Director = Director;', sandbox);
  const Dir = sandbox.Director;
  const iso = (x, y) => [(x - y) * 32, (x + y) * 16];
  const makeSnap = (tick, residents, more = {}) => ({
    tick, residents, journal: more.journal || [], event: more.event || null, trains: more.trains || [],
    zones: DEFAULT_PLAN.zones, lotScale: 3, spotOf: r => [r.x + 0.5, r.y + 0.5], iso, isHidden: r => r.state === 'asleep', areaAt: () => 'Komachi-dori Shops',
  });
  const baseRes = [
    { id: 'mei', name: 'Mei', x: 100, y: 80, state: 'out', activity: 'Visiting Komachi-dori Shops', mood: 'Cheerful', withId: null },
    { id: 'tom', name: 'Tom', x: 102, y: 80, state: 'out', activity: 'Visiting Komachi-dori Shops', mood: 'Content', withId: null },
    { id: 'hana', name: 'Hana', x: 110, y: 82, state: 'out', activity: 'Visiting Komachi-dori Shops', mood: 'Content', withId: null },
  ];
  // Opening shot always frames an awake resident
  const open = Dir.pickOpening(makeSnap(600, baseRes));
  assert.ok(open && open.people.length >= 1, 'opening shot frames an awake resident');
  // Moment scoring priority: bond > event>=3 > ai-talk > routine-talk > train at station > scenic resident
  const evZone = DEFAULT_PLAN.zones[0], L = 3, ex = evZone.x * L + 2, ey = evZone.y * L + 2;
  const crowded = [
    { id: 'mei', name: 'Mei', x: ex, y: ey, state: 'talk', activity: 'Talking with Tom', mood: 'Cheerful', withId: 'tom', talkSrc: 'ai' },
    { id: 'tom', name: 'Tom', x: ex + 1, y: ey, state: 'talk', activity: 'Talking with Mei', mood: 'Content', withId: 'mei', talkSrc: 'ai' },
    { id: 'hana', name: 'Hana', x: ex, y: ey + 1, state: 'talk', activity: 'Talking with Walt', mood: 'Content', withId: 'walt', talkSrc: 'routine' },
    { id: 'walt', name: 'Walt', x: ex + 1, y: ey + 1, state: 'talk', activity: 'Talking with Hana', mood: 'Content', withId: 'hana', talkSrc: 'routine' },
  ];
  const scored = Dir.scoreMoments(makeSnap(600, crowded, {
    journal: [{ tick: 600, kind: 'event', ids: ['mei', 'tom'], text: 'Mei and Tom are now close friends.' }],
    event: { id: 'ev-1-0', name: 'Tea tasting', zoneId: evZone.id, from: 580, to: 650, off: false },
    trains: [{ id: 'enoden-out', runKey: 'enoden-out#1', name: 'Enoden train', state: 'stopped', station: 'Hase Station', cx: 49.5, cy: 109.5 }],
  }));
  const kindOrder = scored.map(s => s.kind);
  assert.ok(kindOrder.indexOf('bond') < kindOrder.indexOf('event'));
  assert.ok(kindOrder.indexOf('event') < kindOrder.indexOf('ai-talk'));
  assert.ok(kindOrder.indexOf('ai-talk') < kindOrder.indexOf('talk'));
  assert.ok(kindOrder.indexOf('talk') < kindOrder.indexOf('train'));
  assert.ok(kindOrder.indexOf('train') < kindOrder.indexOf('scenic'));
  // Framing both speakers inside viewport clear of left/right side panels
  const view = { vw: 1440, vh: 900, edge: { l: 328, r: 352, t: 0, b: 60 }, zmin: 0.15, zmax: 1.8 };
  const pts = [iso(100, 80), iso(103, 81)];
  const framed = Dir.framePoints(pts, view);
  for (const [wx, wy] of pts) {
    const sx = (wx - framed.x) * framed.z + view.vw / 2, sy = (wy - framed.y) * framed.z + view.vh / 2;
    assert.ok(sx > view.edge.l + 30 && sx < view.vw - view.edge.r - 30, `speaker sx=${sx.toFixed(0)} inside free area`);
    assert.ok(sy > view.edge.t + 30 && sy < view.vh - view.edge.b - 30, `speaker sy=${sy.toFixed(0)} inside free area`);
  }
  // Auto-start default, conversation lock, hold 12-25s, anti-repeat, and immediate stop
  const dir = Dir.create();
  assert.equal(dir.active, true, 'starts automatically on first visit');
  const talkSnap = makeSnap(600, crowded.slice(0, 2));
  const s0 = dir.step(1000, talkSnap, view, { opening: true });
  assert.equal(s0.switched, true); assert.equal(s0.shot.isTalk, true);
  assert.equal(dir.step(20_000, talkSnap, view).switched, false, 'stays on active conversation until it finishes');
  // Once conversation ends and min hold passed, switches to a different target without repeating same person
  const afterTalk = makeSnap(620, [
    { id: 'mei', name: 'Mei', x: 100, y: 80, state: 'out', activity: 'Visiting Komachi-dori Shops', mood: 'Content', withId: null },
    { id: 'hana', name: 'Hana', x: 120, y: 85, state: 'out', activity: 'Visiting Yuigahama Beach', mood: 'Content', withId: null },
  ]);
  const s1 = dir.step(21_000, afterTalk, view);
  assert.equal(s1.switched, true); assert.equal(s1.shot.people[0], 'hana', 'avoids repeating previous person');
  assert.equal(dir.stop(), true); assert.equal(dir.active, false, 'first-touch handoff stops Auto-Director immediately');

  // B3: Permanent 400-day Chronicle in real SQLite + read-only API + Deploy 1 lossless upgrade
  const db = new DatabaseSync(':memory:');
  const sqlExec = (q, ...p) => {
    if (/^\s*SELECT/i.test(q)) return db.prepare(q).all(...p);
    if (!p.length && q.includes(';')) { db.exec(q); return []; }
    db.prepare(q).run(...p);
    return [];
  };
  let cAlarm = null;
  let cNow = 1_900_000_000_000;
  Date.now = () => cNow;
  const cCtx = {
    id: nameId('kamakura'),
    storage: { sql: { exec: sqlExec }, async getAlarm() { return cAlarm; }, async setAlarm(t) { cAlarm = t; }, async deleteAlarm() { cAlarm = null; }, async deleteAll() {} },
    getWebSockets: () => [],
    acceptWebSocket() {},
  };
  // Seed a Deploy 1 database (town_kv ONLY, NO chronicle table!) at Day 50 to prove lossless upgrade!
  db.exec('CREATE TABLE town_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  const day50Sim = createInitialState(DEFAULT_PLAN, grid);
  for (let i = 0; i < 1440; i++) stepSimulation(day50Sim, DEFAULT_PLAN, grid);
  day50Sim.tick += 48 * 1440; // simulate Day 50 live town
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?)').run('sim', JSON.stringify(day50Sim));
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?)').run('anchor', JSON.stringify({ ms: cNow, tick: day50Sim.tick }));
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?)').run('map', JSON.stringify(planId(DEFAULT_PLAN)));
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?)').run('slug', JSON.stringify('kamakura'));

  const cEnv = { TOWN: { idFromName: nameId, get: () => cTown }, ASSETS: { fetch: () => new Response('ok') } };
  let cTown = new TownDurableObject(cCtx, cEnv);
  const stRes = await (await worker.fetch(new Request('https://local/api/town/kamakura/state'), cEnv)).json();
  assert.equal(stRes.snapshot.tick, day50Sim.tick, 'Deploy 2 resumes Deploy 1 Day 50+ town without reset');
  // Advance 3 full town days in 60-tick unwatched batches (just like production alarms)
  for (let m = 0; m < 72; m++) { cNow += 60_000; await cTown.alarm(); }
  const chrRes = await worker.fetch(new Request('https://local/api/town/kamakura/chronicle?limit=100'), cEnv);
  assert.equal(chrRes.status, 200);
  assert.equal(chrRes.headers.get('cache-control'), 'public, max-age=60');
  const chr = await chrRes.json();
  assert.equal(chr.retentionDays, CHRONICLE_RETENTION_DAYS);
  const byDay = Object.groupBy(chr.entries, e => e.day);
  const fullDays = Object.entries(byDay).filter(([d]) => Number(d) > 50 && Number(d) < chr.day);
  assert.ok(fullDays.length >= 2, 'recorded full simulated days');
  for (const [d, rows] of fullDays) {
    assert.ok(rows.length >= 6 && rows.length <= 20, `day ${d} has ${rows.length} rows (target ~10-15/day)`);
    assert.equal(rows.filter(r => r.kind === 'summary').length, 1, `day ${d} has exactly 1 summary`);
    assert.ok(rows.some(r => r.kind === 'event'), `day ${d} records town events`);
  }
  // Pagination via ?before=<tick>&limit=5
  const p1 = await (await worker.fetch(new Request('https://local/api/town/kamakura/chronicle?limit=5'), cEnv)).json();
  assert.equal(p1.entries.length, 5); assert.ok(p1.nextBefore != null);
  const p2 = await (await worker.fetch(new Request(`https://local/api/town/kamakura/chronicle?before=${p1.nextBefore}&limit=5`), cEnv)).json();
  assert.ok(p2.entries.length > 0 && p2.entries.every(e => e.tick < p1.nextBefore), 'before cursor returns strictly older entries');
  // A restart lives the minutes since the last save again: the chronicle must read as if it had never happened, and paging must not lose a row
  {
    const live = async (step, restart) => {
      const d2 = new DatabaseSync(':memory:'), exec = (q, ...p) => { if (/^\s*SELECT/i.test(q)) return d2.prepare(q).all(...p); if (!p.length && q.includes(';')) { d2.exec(q); return []; } d2.prepare(q).run(...p); return []; };
      const c = { ...cCtx, storage: { ...cCtx.storage, sql: { exec } } }, from = cNow; let d = new TownDurableObject(c, cEnv); await d.alarm();
      for (let i = step; i <= 2880; i += step) { cNow = from + i * 1000; await d.alarm(); if (restart && i % restart === 0) d = new TownDurableObject(c, cEnv); }
      const rows = d2.prepare('SELECT tick, kind, text, meta FROM chronicle ORDER BY tick, id').all().map(r => ({ ...r }));
      for (const limit of [1, 5]) {
        const ids = new Set(); let before = null;
        do { const r = await (await d.fetch(new Request(`https://local/api/town/kamakura/chronicle?limit=${limit}${before == null ? '' : '&before=' + before}`))).json(); for (const e of r.entries) ids.add(e.id); before = r.nextBefore; } while (before != null);
        assert.equal(ids.size, rows.length, `paging by ${limit} reaches every row`);
      }
      cNow = from; return rows;
    };
    const calm = await live(1, 0);
    assert.ok(calm.some(r => r.kind === 'summary' && JSON.parse(r.meta).conversations > 0));
    assert.deepEqual(await live(1, 7), calm, 'watched, restarted between two saves');
    assert.deepEqual(await live(60, 60), calm, 'unwatched, evicted after every alarm');
  }
  // 400-day retention & pruning check: insert old rows from Day 1..40 and advance to Day 450
  const ins = db.prepare('INSERT INTO chronicle (tick, day, kind, ids, zone_id, text, meta) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (let d = 1; d <= 10; d++) ins.run(d * 1440 - 1, d, 'summary', '[]', null, `Day ${d} old summary.`, null);
  const day450Sim = JSON.parse(db.prepare('SELECT v FROM town_kv WHERE k = ?').get('sim').v);
  day450Sim.tick = 450 * 1440 - 5; // 5 minutes before end of Day 450
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run('sim', JSON.stringify(day450Sim));
  db.prepare('INSERT INTO town_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run('anchor', JSON.stringify({ ms: cNow, tick: day450Sim.tick }));
  cTown = new TownDurableObject(cCtx, cEnv);
  cNow += 10_000; await cTown.alarm(); // crosses Day 450 23:59 -> writes summary & prunes day <= 50!
  const minKeptDay = db.prepare('SELECT MIN(day) AS m FROM chronicle').get().m;
  assert.ok(minKeptDay > 50, `pruned all rows older than 400 days (min kept day = ${minKeptDay})`);
  Date.now = realNow;

  // B4: While-you-were-away catch-up summary
  vm.runInContext(pub('away.js') + '\nwindow.Away = Away;', sandbox);
  const Aw = sandbox.Away;
  assert.equal(Aw.formatElapsed(120), '2 hours passed');
  assert.equal(Aw.formatElapsed(3 * 1440), '3 days passed');
  assert.equal(Aw.summarize(chr.entries, chr.tick - 30, chr.tick), null, 'below 60-min threshold shows nothing');
  const sampleEntries = [
    { id: 1, tick: 1000, day: 1, kind: 'bond', ids: ['mei', 'hana'], text: 'Mei and Hana are now close friends.', meta: { tier: 'Close friend', pair: 'hana|mei', names: ['Mei', 'Hana'] } },
    { id: 2, tick: 980, day: 1, kind: 'event', ids: ['mei', 'tom', 'hana'], zoneId: 'z1', text: 'Tea tasting at Jomyoji Tea Garden (3 attended: Mei, Tom, Hana).', meta: { count: 3 } },
    { id: 3, tick: 950, day: 1, kind: 'moment', ids: ['tom', 'walt'], zoneId: 'z2', text: 'Tom and Walt talked about the harbor.', meta: { src: 'ai' } },
    { id: 4, tick: 900, day: 1, kind: 'weather', ids: [], text: 'A sea breeze comes in from Yuigahama Bay.' },
    { id: 5, tick: 890, day: 1, kind: 'summary', ids: [], text: 'Day 1: sunny · 20 conversations.' },
  ];
  const card = Aw.summarize(sampleEntries, 500, 1020);
  assert.ok(card && card.elapsedLabel === '8 hours passed');
  assert.ok(card.highlights.length >= 3 && card.highlights.length <= 5);
  assert.equal(card.closer.length, 1); assert.equal(card.closer[0].names, 'Mei & Hana');

  // i18n: English / Chinese / Japanese parity across OBSERVER_STR, TownLens, TownI18n, Movers, Director, and Away
  vm.runInContext(pub('i18n.js') + '\nwindow.TownI18n = TownI18n; window.OBSERVER_STR = OBSERVER_STR;', sandbox);
  const I18n = sandbox.TownI18n, ObStr = sandbox.OBSERVER_STR;
  const holes = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  for (const tbl of [ObStr, Lens.STR, I18n.UI]) {
    const enKeys = Object.keys(tbl.en).sort();
    for (const lg of ['zh', 'ja']) {
      assert.deepEqual(Object.keys(tbl[lg]).sort(), enKeys, `matching keys for ${lg}`);
      for (const k of enKeys) assert.equal(holes(tbl[lg][k]), holes(tbl.en[k]), `matching placeholders for ${lg}.${k}`);
    }
  }
  assert.equal(I18n.next('en'), 'ja'); assert.equal(I18n.next('ja'), 'zh'); assert.equal(I18n.next('zh'), 'en');
  assert.match(page, /class="lang-switch" id="langSwitch"[\s\S]*id="langEn"[\s\S]*id="langJa"[\s\S]*id="langZh"/, 'EN / 日本語 / 中文 switcher lives inside the top-left panel');
  assert.ok(!page.includes('id="langBtn"'), 'no duplicate dock language button');
  assert.equal(I18n.detect({ getItem: () => null }, 'ja-JP', ''), 'ja');
  assert.equal(I18n.detect({ getItem: () => null }, 'zh-CN', ''), 'zh');
  assert.equal(I18n.detect({ getItem: () => 'ja' }, 'en-US', ''), 'ja');
  assert.equal(I18n.detect({ getItem: () => 'zh' }, 'en-US', '?lang=ja'), 'ja');
  for (const z of DEFAULT_PLAN.zones) {
    assert.ok(I18n.place('zh', z.label) !== z.label && I18n.place('ja', z.label) !== z.label, `zone "${z.label}" has zh and ja names`);
  }
  for (const [k, entry] of Object.entries(Lens.CAT)) {
    if (k !== 'p:atm') assert.notEqual(entry.ja, entry.en, `TownLens entry ${k} has a Japanese name`);
  }
  for (const lg of ['zh', 'ja']) {
    const descs = W.OBJ.filter(o => !o.skip).map(o => Lens.describe(o, { lang: lg, minute: 720, time: m => I18n.time(lg, m), place: () => I18n.place(lg, 'Kamakura') }));
    assert.ok(descs.every(d => d.name && d.type && d.category && d.status));
    const jpSample = Lens.describe(W.OBJ.find(o => Lens.keyOf(o) === 'k:buddha'), { lang: 'ja', minute: 720, time: m => I18n.time('ja', m), place: () => '鎌倉' });
    assert.equal(jpSample.name, '鎌倉大仏');
    assert.notEqual(I18n.weatherLabel(lg, 'Cloudy night'), 'Cloudy night');
    assert.notEqual(I18n.journal(lg, 'Mei and Tom talked about melon pan at Komachi-dori Shops.'), 'Mei and Tom talked about melon pan at Komachi-dori Shops.');
    assert.notEqual(I18n.journal(lg, 'Mei told Tom at Komachi-dori Shops: "The first harvest at Jomyoji is sweet this year."'), 'Mei told Tom at Komachi-dori Shops: "The first harvest at Jomyoji is sweet this year."');
    assert.notEqual(I18n.journal(lg, 'Tea tasting at Jomyoji Tea Garden (3 attended: Mei, Tom, Hana).'), 'Tea tasting at Jomyoji Tea Garden (3 attended: Mei, Tom, Hana).');
    assert.notEqual(I18n.journal(lg, 'Day 12: sunny, sea breeze · Tea tasting (3) · 14 conversations · Closer: Mei & Tom (friends).'), 'Day 12: sunny, sea breeze · Tea tasting (3) · 14 conversations · Closer: Mei & Tom (friends).');
    assert.notEqual(I18n.thought(lg, 'Steady hands, one thing after another.', 'routine'), 'Steady hands, one thing after another.');
    assert.equal(I18n.thought(lg, 'AI free-form thought stays untouched.', 'ai'), 'AI free-form thought stays untouched.');
    assert.notEqual(I18n.diary(lg, 'It was only work and home today. That was enough for one day.', 'routine'), 'It was only work and home today. That was enough for one day.');
    assert.equal(I18n.diary(lg, 'AI free-form diary stays untouched.', 'ai'), 'AI free-form diary stays untouched.');
    assert.notEqual(I18n.fact(lg, 'Mei works as a baker at Yukinoshita Cafés.'), 'Mei works as a baker at Yukinoshita Cafés.');
    for (const evTxt of Object.keys(I18n.EVENT_TEXT)) assert.notEqual(I18n.journal(lg, evTxt), evTxt);
  }
  assert.equal(Aw.formatElapsed(120, 'zh'), '已过去 2 小时');
  assert.equal(Aw.formatElapsed(120, 'ja'), '2時間が経過');
  assert.match(I18n.activity('zh', 'Walking to Kamakura Station'), /镰仓站/);
  assert.match(I18n.activity('ja', 'Walking to Kamakura Station'), /鎌倉駅/);
  console.log(`[12/${STEPS}] Deploy 2: Enoden & JR trains (${dayMoving}/1140 day min, max gap ${maxGap}s), Auto-Director scoring & framing, 400-day Chronicle (${fullDays.map(([d, r]) => `d${d}:${r.length}`).join(', ')}, pruned <= 50), While-you-were-away card, and EN/中文/日本語 i18n`);
}
console.log('ALL CLOUDFLARE-TOWN TESTS PASSED');
