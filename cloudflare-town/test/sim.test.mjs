import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import { DEFAULT_PLAN } from '../src/default-plan.ts';
import { TownGrid } from '../src/map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, createInitialState, residentState, reviveState, stepSimulation, viewResidents } from '../src/sim.ts';
import { decryptApiKey, encryptApiKey, validateLlmDecision } from '../src/llm.ts';
import { TownDurableObject, planId } from '../src/town-do.ts';
import worker from '../src/index.ts';

const STEPS = 8;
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

// 5. Web Crypto AES-256-GCM round-trip & strict LLM validator
const enc = await encryptApiKey('sk-ant-test-12345', 'super-secret-master');
assert.equal(await decryptApiKey(enc, 'super-secret-master'), 'sk-ant-test-12345');
const validIds = new Set(DEFAULT_PLAN.zones.map(z => z.id));
assert.deepEqual(validateLlmDecision('{"action":"go","zoneId":"z0"}', validIds), { action: 'go', zoneId: 'z0' });
assert.equal(validateLlmDecision('{"action":"go","zoneId":"nonexistent"}', validIds), null);
assert.equal(validateLlmDecision('not json at all', validIds), null);
console.log(`[5/${STEPS}] Web Crypto AES-GCM & LLM JSON validator passed`);

// 6. The Durable Object can only be watched (mock SQLite + alarm + WebSocket, and a clock the test moves)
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
console.log(`[6/${STEPS}] Observer only: every write method is refused (405), WebSocket commands are ignored, no state changed`);

// 7. 1 real second = 10 game seconds (6000 ms per game minute), with or without viewers, with late alarms, across a restart, and never faster
assert.equal(REAL_MS_PER_GAME_MINUTE, 6000);
const t0 = now, live = async ms => { const end = now + ms; while (alarmAt <= end) { now = alarmAt + [0, 3, 40, 250][now % 4]; alarmAt = null; await town.alarm(); } now = end; };
viewers = [viewer]; await call('/state'); // a viewer is connected: the next alarm moves to the next full game minute
assert.ok(alarmAt - now <= REAL_MS_PER_GAME_MINUTE);
await live(120 * REAL_MS_PER_GAME_MINUTE);
assert.equal(await tick(), 420 + 120);
const diffs = frames.splice(0);
assert.ok(diffs.length >= 115 && diffs.every((f, i) => f.type === 'diff' && (!i || f.tick - diffs[i - 1].tick === 1)), `one update per game minute: ${diffs.length}`);
viewers = []; await live(600 * REAL_MS_PER_GAME_MINUTE);
assert.equal(await tick(), 420 + 720, 'nobody watching: same pace');
assert.equal(frames.length, 0);
now += 7 * REAL_MS_PER_GAME_MINUTE; town = new TownDurableObject(ctx, {}); // evicted and started again from storage
assert.equal(await tick(), 420 + 727);
while ((await tick()) % 1440 !== 180) await live(REAL_MS_PER_GAME_MINUTE);
const night = await tick(), nightMs = now; await live(90 * REAL_MS_PER_GAME_MINUTE);
assert.ok(JSON.parse(kv.get('sim')).residents.every(r => r.activity.startsWith('Sleeping')));
assert.equal(await tick() - night, 90, 'at 3 AM, with everyone asleep, the pace is the same');
assert.equal(await tick() - 420, Math.floor((now - t0) / REAL_MS_PER_GAME_MINUTE));
now += 5 * 3600_000; alarmAt = null; const held = await tick();
assert.equal(held - night, 90, 'after a five-hour outage the town goes on from where it was instead of racing ahead');
await live(10 * REAL_MS_PER_GAME_MINUTE); assert.equal(await tick(), held + 10);
// a new map under the same name: the town saved on the old one (zone ids and all) starts again, and only then
const otherMap = { ...DEFAULT_PLAN, zones: DEFAULT_PLAN.zones.map((z, i) => (i ? z : { ...z, x: z.x + 1 })) };
assert.notEqual(planId(otherMap), planId(DEFAULT_PLAN));
assert.equal(planId(JSON.parse(JSON.stringify(DEFAULT_PLAN))), planId(DEFAULT_PLAN));
town = new TownDurableObject(ctx, {}); assert.ok(await tick() >= held + 10, 'same map: goes on');
kv.delete('map'); kv.set('plan', JSON.stringify(otherMap)); // as the first deployed version stored it
town = new TownDurableObject(ctx, {}); assert.equal(await tick(), 420, 'another map: a new town');
town = new TownDurableObject(ctx, {}); now += 5 * REAL_MS_PER_GAME_MINUTE; assert.equal(await tick(), 425, 'and that one goes on');
Date.now = realNow;
console.log(`[7/${STEPS}] Clock: ${Math.round((nightMs - t0) / 1000)} real seconds = ${night - 420} game minutes (1 real s = 10 game s); same at night, unwatched, with late alarms and after a restart`);

// 8. The page: view controls only, and a tooltip for everything on the Kamakura map
const pub = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), page = pub('index.html'), app = pub('app.js');
const controls = [...page.matchAll(/<(button|input|select|textarea|form)\b([^>]*)>/g)].map(m => [m[1], (m[2].match(/id="([^"]+)"/) || m[2].match(/data-style="([^"]+)"/) || [])[1]]);
const allowed = ['freeCam', 'tabTown', 'tabWho', 'more', 'chaseStop', 'openRoster', 'openBook', 'zoomOut', 'zoomIn', 'zoomFit', 'labelsBtn', 'gridBtn', 'rotLeft', 'rotRight', 'pitchBtn', 'resetYaw', 'catBtn', 'catJump', 'catLeave', 'stack', 'cartoon', 'clean', 'pixel', 'hidePanels'];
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
console.log(`[8/${STEPS}] Page: ${controls.length} view buttons and nothing else; all ${W.OBJ.length} buildings and objects have a tooltip, ${changed} read differently at noon and at 3 AM`);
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
assert.ok(viewResidents(sim).every(r => r.activity && r.state));
console.log('ALL CLOUDFLARE-TOWN TESTS PASSED');
