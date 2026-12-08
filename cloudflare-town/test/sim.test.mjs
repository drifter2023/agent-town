import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { DEFAULT_PLAN } from '../src/default-plan.ts';
import { TownGrid } from '../src/map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, buildSnapshot, createInitialState, ideaAllowed, residentState, reviveState, stepSimulation, viewResidents } from '../src/sim.ts';
import { POSTS, eventsOf, isOpenAt, pairKey, placeOf, seedOf, weatherAt } from '../src/life.ts';
import { AI_DAILY_CALLS, AI_GAP_MS, applyAnswer, buildAsk, cleanLine, freshBudget, mayCall, nextJob, noteFailure, readAnswer } from '../src/llm.ts';
import { TownDurableObject, planId } from '../src/town-do.ts';
import worker from '../src/index.ts';

const STEPS = 11;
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
let wet = 0, dry = 0, shut = 0, talkLines = 0;
for (let m = 0; m < 14 * 1440; m++) {
  const added = stepSimulation(life, DEFAULT_PLAN, grid), w = weatherAt(life.tick, seed).kind; sky[w] = (sky[w] || 0) + 1;
  for (const e of added) if (e.lines) { talkLines++; assert.ok(e.lines.length >= 3 && e.lines[0].id !== e.lines[1].id && e.lines.every(l => e.ids.includes(l.id) && l.text)); }
  for (const v of viewResidents(life, DEFAULT_PLAN)) {
    const r = life.residents.find(q => q.id === v.id), z = zoneById.get(r.targetZoneId); if (v.state !== 'asleep') moods.add(v.mood);
    if (v.state === 'work') (worked[v.id] ??= new Set()).add(z.label);
    if (v.state === 'out') { if (w === 'rain') placeOf(z).indoor ? dry++ : wet++; if (added.some(e => e.ids[0] === v.id && /is visiting|bite to eat/.test(e.text)) && !isOpenAt(placeOf(z), life.tick)) shut++; }
    if (v.state === 'talk') assert.equal(life.residents.find(q => q.id === v.withId).talk.withId, v.id, 'both sides of a talk agree');
  }
}
assert.ok(worked.biscuit.size >= 8 && worked.walt.has('Zaimokuza Harbor') && worked.walt.has('Harbor Fish Market') && worked.hana.has('Jomyoji Tea Garden'), 'rounds are walked');
assert.deepEqual([...moods].sort(), ['Cheerful', 'Content', 'Focused', 'Hungry', 'Inspired', 'Lonely', 'Tired']);
assert.ok(dry > 20 * wet, `in the rain people are under a roof (${dry} in, ${wet} out)`); assert.equal(shut, 0, 'nobody visits a place that is closed');
assert.equal(Object.keys(sky).length, 5, 'all five kinds of weather'); assert.ok(talkLines > 200);
assert.ok(Object.values(life.bonds).every(v => v >= 0 && v <= 100) && Object.keys(bonds0).filter(k => life.bonds[k] > bonds0[k] + 5).length >= 5 && Object.values(life.bonds).some(v => v < 35), 'friendships grow, but not all of them');
assert.ok(life.residents.every(r => r.diary.length === 7 && r.diary.every((d, i) => d.text.length > 20 && d.day === 8 + i) && r.facts.length <= 24), 'a diary page every night');
for (let d = 1; d < 60; d++) { const ev = eventsOf(d, DEFAULT_PLAN, seed); assert.equal(ev.length, 2); assert.ok(ev[0].from !== ev[1].from); }
assert.ok(JSON.stringify(life).length < 400_000 && JSON.stringify(viewResidents(life, DEFAULT_PLAN)).length < 12_000, 'the saved town and the update per second stay small');
console.log(`[5/${STEPS}] 14 days: everybody works where they should, ${talkLines} conversations, ${Object.keys(sky).length} kinds of weather, all 7 moods, friendships grow and differ`);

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
const chatting = () => { const s = reviveState(JSON.parse(JSON.stringify(life)), DEFAULT_PLAN, grid); while (!s.talks.some(t => t.start === s.tick)) stepSimulation(s, DEFAULT_PLAN, grid); return s; };
{
  const s = chatting(), job = nextJob(s, AI_GAP_MS); assert.equal(job.kind, 'talk');
  const ask = buildAsk(job, s, DEFAULT_PLAN); assert.ok(ask.user.length + ask.system.length < 1800 && ask.maxTokens <= 200);
  assert.equal(applyAnswer(job, readAnswer({ choices: [{ message: { content: '```json\n{"lines":["B: Fresh bread? Yes please!","Take two, they are small.","You are too kind."]}\n```' } }] }), s, DEFAULT_PLAN), true);
  const t = s.talks.find(q => q.id === job.talkId); assert.deepEqual(t.lines.slice(1).map(l => [l.id, l.text]), [[t.b, 'Fresh bread? Yes please!'], [t.a, 'Take two, they are small.'], [t.b, 'You are too kind.']]);
  while (s.talks.some(q => q.id === t.id)) stepSimulation(s, DEFAULT_PLAN, grid);
  assert.ok(s.journal.some(e => e.src === 'ai' && e.lines?.[1].text === 'Fresh bread? Yes please!'), 'the words said are the words written down');
  const late = chatting(), lj = nextJob(late, 0); for (let i = 0; i < 5; i++) stepSimulation(late, DEFAULT_PLAN, grid);
  const was = JSON.stringify(late); assert.equal(applyAnswer(lj, { lines: ['Too', 'late', 'now'] }, late, DEFAULT_PLAN), false); assert.equal(JSON.stringify(late), was, 'an answer that comes too late changes nothing');
}
for (const bad of [null, {}, { response: 'not json' }, { response: '{"lines":' }, { response: '[1,2]' }, { choices: [] }]) { const s = chatting(), was = JSON.stringify(s); assert.equal(applyAnswer(nextJob(s, 0), readAnswer(bad), s, DEFAULT_PLAN), false); assert.equal(JSON.stringify(s), was); }
assert.equal(cleanLine('<b>Hi</b>', 50), 'bHi/b'); assert.equal(cleanLine('Visit https://x.example now', 90), null); assert.equal(cleanLine('As an AI language model', 90), null); assert.equal(cleanLine('So happy 🎉', 90), null); assert.equal(cleanLine(42, 90), null); assert.ok(cleanLine('word '.repeat(60), 90).length <= 91);
{
  const free = JSON.parse(JSON.stringify(life)); while (free.tick % 1440 !== 1020) stepSimulation(free, DEFAULT_PLAN, grid);
  const r = free.residents.find(q => q.id === 'hoot'); Object.assign(r.needs, { hunger: 80, energy: 80 }); r.talk = null;
  const beach = byLabel.get('Yuigahama Beach'), ids = new Set([beach.id]), job = { kind: 'mind', id: 'hoot' }, w = weatherAt(free.tick, seed).kind;
  assert.ok(applyAnswer(job, { thought: 'The sea would clear my head.', go: beach.id }, free, DEFAULT_PLAN, ids)); assert.equal(r.plan?.zoneId ?? null, w === 'rain' ? null : beach.id);
  r.plan = null; assert.ok(applyAnswer(job, { thought: 'Off I go.', go: 'z999' }, free, DEFAULT_PLAN, ids)); assert.equal(r.plan, null, 'only a place that was offered');
  for (const [k, v] of [['hunger', 20], ['energy', 20]]) { const keep = r.needs[k]; r.needs[k] = v; assert.equal(ideaAllowed(r, beach, free.tick, 'sunny'), false); r.needs[k] = keep; }
  assert.equal(ideaAllowed(r, beach, 1440 + 180, 'sunny'), false, 'asleep'); assert.equal(ideaAllowed(r, beach, 1440 + 600, 'sunny'), false, 'at work'); assert.equal(ideaAllowed(r, beach, free.tick, 'rain'), false); assert.equal(ideaAllowed(r, byLabel.get('Riverside Lot'), free.tick, 'sunny'), false);
}
{
  const b = freshBudget(); let t = Date.UTC(2026, 11, 8), n = 0; for (let i = 0; i < 86_400; i++, t += 1000) if (mayCall(b, t, AI_DAILY_CALLS)) { b.calls++; b.lastAt = t; n++; }
  assert.equal(n, AI_DAILY_CALLS, 'never more than the daily cap'); assert.ok(mayCall(b, t, AI_DAILY_CALLS), 'and again the next day');
  for (let i = 0; i < 3; i++) noteFailure(b, new Error('timeout'), t); assert.equal(mayCall(b, t + 60_000, 1000), false); assert.ok(mayCall(b, t + 11 * 60_000, 1000));
  noteFailure(b, new Error('5028: model was deprecated'), t); assert.equal(mayCall(b, t + 12 * 3600_000, 1000), false, 'a retired model is not tried again today');
}
console.log(`[7/${STEPS}] AI mind: valid answers are used, all others change nothing; budget and safety rules hold`);

// 8. The Durable Object can only be watched (mock SQLite + alarm + WebSocket, and a clock the test moves)
const realNow = Date.now;
let now = 1_800_000_000_000;
Date.now = () => now;
const kv = new Map(), frames = [];
let alarmAt = null, viewers = [];
const viewer = { send: m => frames.push(JSON.parse(m)), close() {} };
const ctx = {
  storage: {
    sql: { exec(sql, ...p) { if (/SELECT v/.test(sql)) return kv.has(p[0]) ? [{ v: kv.get(p[0]) }] : []; if (/INSERT/.test(sql)) kv.set(p[0], p[1]); return []; } },
    async getAlarm() { return alarmAt; },
    async setAlarm(ts) { alarmAt = ts; },
  },
  getWebSockets: () => viewers,
  acceptWebSocket() {},
};
let town = new TownDurableObject(ctx, { TICK_MS: '10' }); // a leftover TICK_MS has no effect
const env = { TOWN: { idFromName: s => s, get: () => town } };
const call = (p, method = 'GET', body) => worker.fetch(new Request('https://local/api/town/kamakura' + p, { method, body }), env);
const tick = async () => (await (await call('/state')).json()).snapshot.tick;
const start = await tick();
assert.equal(start, 420);
for (const p of ['/tick', '/wish', '/whisper', '/talk', '/key', '/plan', '/state', '/speed', '/pause']) {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal((await call(p, method, '{"steps":60,"residentId":"mei","text":"Go to the beach"}')).status, 405, method + ' ' + p);
}
for (const p of ['/tick', '/tick?steps=60', '/whisper']) assert.equal((await call(p)).status, 404);
const before = kv.get('sim');
for (const m of ['{"type":"tick","steps":60}', '{"type":"pause"}', 'nonsense', new ArrayBuffer(4)]) await town.webSocketMessage(viewer, m);
assert.equal(frames.length, 0, 'the town ignores whatever a viewer sends');
await town.webSocketMessage(viewer, '{"type":"ping"}');
assert.deepEqual(frames.pop(), { type: 'pong', tick: 420 });
assert.equal(await tick(), 420);
assert.equal(kv.get('sim'), before);
assert.ok(!('wishes' in (await (await call('/state')).json()).snapshot));
console.log(`[8/${STEPS}] Observer only: every write method is refused (405), WebSocket commands are ignored, no state changed`);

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
now += 7_000; town = new TownDurableObject(ctx, {}); // evicted and started again from storage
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
assert.notEqual(planId(otherMap), planId(DEFAULT_PLAN));
assert.equal(planId(JSON.parse(JSON.stringify(DEFAULT_PLAN))), planId(DEFAULT_PLAN));
town = new TownDurableObject(ctx, {}); assert.ok(await tick() >= held + 10, 'same map: goes on');
kv.delete('map'); kv.set('plan', JSON.stringify(otherMap)); // as the first deployed version stored it
town = new TownDurableObject(ctx, {}); assert.equal(await tick(), 420, 'another map: a new town');
town = new TownDurableObject(ctx, {}); now += 5_000; assert.equal(await tick(), 425, 'and that one goes on');
Date.now = realNow;
console.log(`[9/${STEPS}] Clock: ${Math.round((nightMs - t0) / 1000)} real seconds = ${night - 420} game minutes; same at night, unwatched, with late alarms and after a restart`);

// 10. The AI mind in the Durable Object: the clock never waits for it, and nothing is spent unless somebody watches the real town
{
  const store = new Map(), out = []; let at = null, eyes = [], calls = [], answer = () => new Promise(() => {});
  now = 1_800_000_000_000; Date.now = () => now;
  const c2 = { ...ctx, storage: { ...ctx.storage, sql: { exec(q, ...p) { if (/SELECT v/.test(q)) return store.has(p[0]) ? [{ v: store.get(p[0]) }] : []; if (/INSERT/.test(q)) store.set(p[0], p[1]); return []; } }, async getAlarm() { return at; }, async setAlarm(ts) { at = ts; } }, getWebSockets: () => eyes };
  const e2 = { DEFAULT_TOWN: 'kamakura', AI: { run: (model, input, options) => { calls.push({ model, input, at: now }); return answer(input, options); } } };
  const open = async (slug = 'kamakura') => { const d = new TownDurableObject(c2, e2); await d.fetch(new Request(`https://local/api/town/${slug}/state`)); return d; };
  const watch = async (d, s) => { for (let i = 0; i < s; i++) { now += 1000; await d.alarm(); await Promise.resolve(); await Promise.resolve(); } }, tickOf = async d => (await (await d.fetch(new Request('https://local/api/town/kamakura/state'))).json()).snapshot.tick;
  let d = await open(); await watch(d, 300); assert.equal(calls.length, 0, 'nobody watches: no calls');
  eyes = [{ send: m => out.push(JSON.parse(m)), close() {} }];
  const t1 = await tickOf(d); await watch(d, 120); assert.equal(await tickOf(d) - t1, 120, 'a call that never answers does not hold up the clock'); assert.equal(calls.length, 1, 'one call at a time');
  assert.equal(calls[0].model, '@cf/google/gemma-4-26b-a4b-it'); assert.equal(calls[0].input.chat_template_kwargs.enable_thinking, false);
  d = await open(); calls = []; answer = async input => ({ choices: [{ message: { content: /"lines"/.test(input.messages[1].content) ? '{"lines":["Is that so?","It is!","Well then."]}' : /"diary"/.test(input.messages[1].content) ? '{"diary":"The sea was quiet and so was I."}' : '{"thought":"The sea is calm today.","go":"stay"}' } }] });
  await watch(d, 1500); assert.ok(calls.length > 20 && calls.every((c, i) => !i || c.at - calls[i - 1].at >= AI_GAP_MS), `${calls.length} calls, never closer than the gap`);
  assert.ok(out.some(f => f.residents.some(r => r.mind === 'ai' && r.thought === 'The sea is calm today.')) && out.some(f => f.diaries && JSON.stringify(f.diaries).includes('The sea was quiet')) && out.some(f => f.newJournal.some(e => e.src === 'ai' && e.lines[1].text === 'Is that so?')), 'thoughts, diaries and conversations reach the viewers');
  assert.equal(JSON.parse(store.get('ai')).calls, calls.length + 1, 'every call is counted, across restarts');
  calls = []; answer = async () => { throw new Error('3036: daily free allocation'); }; await watch(d, 600); assert.equal(calls.length, 1, 'out of free neurons: no more calls today'); assert.ok(out.at(-1).residents.length === 10);
  store.delete('ai'); calls = []; d = await open('some-other-town'); await watch(d, 120); assert.equal(calls.length, 0, 'other slugs never spend');
  Date.now = realNow;
}
console.log(`[10/${STEPS}] AI mind in the Durable Object: never blocks, never overspends, only for viewers of the real town`);

// 11. The page: view controls only, and a tooltip for everything on the Kamakura map
const pub = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), page = pub('index.html'), app = pub('app.js');
const controls = [...page.matchAll(/<(button|input|select|textarea|form)\b([^>]*)>/g)].map(m => [m[1], (m[2].match(/id="([^"]+)"/) || m[2].match(/data-style="([^"]+)"/) || [])[1]]);
const allowed = ['freeCam', 'tabTown', 'tabWho', 'more', 'chaseStop', 'openRoster', 'openBook', 'zoomOut', 'zoomIn', 'zoomFit', 'labelsBtn', 'gridBtn', 'cartoon', 'clean', 'pixel', 'hidePanels'];
assert.deepEqual(controls.map(c => c[1]).sort(), allowed.sort());
assert.ok(controls.every(c => c[0] === 'button'));
assert.ok(!/method:\s*['"](POST|PUT|PATCH|DELETE)/i.test(app) && !/whisper|wish|\/tick|\/talk/i.test(app + page));
assert.deepEqual([...app.matchAll(/ws\.send\(([^)]*)\)/g)].map(m => m[1]), ['\'{"type":"ping"}\'']);
const hoverClasses = ['drag', 'on-person', 'over'], css = pub('styles.css');
assert.deepEqual([...css.matchAll(/#map\.([\w-]+)\{/g)].map(m => m[1]).sort(), hoverClasses);
const panels = css.replace(/#map\.[\w-]+\{[^}]*\}/g, '');
for (const c of hoverClasses) assert.ok(!new RegExp(`\\.${c}(?![\\w-])`).test(panels), `.${c} only changes the cursor, so pointing at something never resizes the map`);
const sandbox = { console, document: { createElement: () => ({ getContext: () => ({}) }) } };
sandbox.window = sandbox; vm.createContext(sandbox);
vm.runInContext(pub('engine.js'), sandbox);
vm.runInContext(pub('observer.js') + '\nwindow.TownLens = TownLens;', sandbox);
sandbox.PLAN = DEFAULT_PLAN;
const W = vm.runInContext('AgentTownEngine.createWorld(PLAN, { noStaticResidents: true })', sandbox), Lens = sandbox.TownLens;
assert.deepEqual([...W.zones].map(z => z.label), DEFAULT_PLAN.zones.map(z => z.label), 'zones keep the order of the plan');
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
    if (o.kit === 'deck' || o.i % 5) continue;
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
assert.ok(viewResidents(sim, DEFAULT_PLAN).every(r => r.activity && r.state));
console.log('ALL CLOUDFLARE-TOWN TESTS PASSED');
