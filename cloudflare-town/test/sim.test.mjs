import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { DEFAULT_PLAN } from '../src/default-plan.ts';
import { TownGrid } from '../src/map-grid.ts';
import { createInitialState, stepSimulation } from '../src/sim.ts';
import { decryptApiKey, encryptApiKey, validateLlmDecision } from '../src/llm.ts';
import { TownDurableObject } from '../src/town-do.ts';

// 1. Grid decode & memory budget check
const grid = new TownGrid(DEFAULT_PLAN);
const kb = (grid.memoryBytes() / 1024).toFixed(1);
console.log(`[1/5] Grid decoded: ${grid.cols}x${grid.rows} tiles, ${grid.zones.length} zones, RAM = ${kb} KB`);
assert.equal(grid.cols, 240);
assert.equal(grid.rows, 168);
assert.ok(grid.memoryBytes() < 350 * 1024, `Expected grid RAM < 350 KB, got ${kb} KB`);

// 2. 2-level hierarchical A* benchmark across Kamakura
const zA = DEFAULT_PLAN.zones[0];
const zB = DEFAULT_PLAN.zones[DEFAULT_PLAN.zones.length - 1];
const [sx, sy] = grid.zoneWalkableSpot(zA);
const [gx, gy] = grid.zoneWalkableSpot(zB);
const t0 = performance.now();
const path = grid.findPath(sx, sy, gx, gy);
const elapsed = performance.now() - t0;
console.log(`[2/5] 2-level A* (${zA.label} -> ${zB.label}): ${path.length} steps in ${elapsed.toFixed(2)} ms`);
assert.ok(path.length > 0, 'Expected non-empty cross-town path');
for (const [px, py] of path) assert.ok(grid.isWalkable(px, py), `Non-walkable step (${px},${py})`);
assert.ok(elapsed < 50, `Expected fast pathfinding, took ${elapsed} ms`);

// 2b. Every zone is reachable from every other one, on connected steps that never cross a building
let routes = 0;
for (const a of DEFAULT_PLAN.zones) for (const b of DEFAULT_PLAN.zones) {
  if (a === b) continue;
  const from = grid.zoneWalkableSpot(a), to = grid.zoneWalkableSpot(b), steps = grid.findPath(...from, ...to, 1000);
  let [x, y] = from;
  for (const [nx, ny] of steps) {
    assert.ok(grid.isWalkable(nx, ny) && Math.max(Math.abs(nx - x), Math.abs(ny - y)) === 1, `Broken step on ${a.label} -> ${b.label} at ${nx},${ny}`);
    [x, y] = [nx, ny];
  }
  assert.deepEqual([x, y], to, `${a.label} -> ${b.label} stops at ${x},${y}`);
  routes++;
}
console.log(`[2b/5] ${routes} zone-to-zone routes connected`);

// 3. Routine brain 60-minute simulation + senses check
const sim = createInitialState(DEFAULT_PLAN, grid);
assert.equal(sim.residents.length, 10);
const startPositions = sim.residents.map(r => `${r.x},${r.y}`);
const tSim0 = performance.now();
for (let m = 0; m < 60; m++) stepSimulation(sim, DEFAULT_PLAN, grid);
const simMs = performance.now() - tSim0;
const moved = sim.residents.filter((r, i) => `${r.x},${r.y}` !== startPositions[i]).length;
console.log(`[3/5] 60 ticks simulated in ${simMs.toFixed(2)} ms — ${moved}/10 residents moved, ${sim.journal.length} journal entries`);
assert.ok(moved >= 5, `Expected residents to commute, only ${moved} moved`);

// 4. Web Crypto AES-256-GCM BYO-key round-trip & strict LLM validator
const enc = await encryptApiKey('sk-ant-test-12345', 'super-secret-master');
const dec = await decryptApiKey(enc, 'super-secret-master');
assert.equal(dec, 'sk-ant-test-12345');
assert.notEqual(enc, dec);
const validIds = new Set(DEFAULT_PLAN.zones.map(z => z.id));
assert.deepEqual(validateLlmDecision('{"action":"go","zoneId":"z0"}', validIds), { action: 'go', zoneId: 'z0' });
assert.equal(validateLlmDecision('{"action":"go","zoneId":"nonexistent"}', validIds), null);
assert.equal(validateLlmDecision('not json at all', validIds), null);
console.log('[4/5] Web Crypto AES-GCM BYO-key & LLM JSON validator passed');

// 5. Full TownDurableObject lifecycle test (mock SQLite + Alarm + Hibernatable WebSocket)
const kv = new Map();
let alarmAt = null;
const sentFrames = [];
const mockWs = { send: msg => sentFrames.push(JSON.parse(msg)), close: () => {} };
const mockCtx = {
  storage: {
    sql: {
      exec(sql, ...params) {
        if (/SELECT v FROM town_kv/.test(sql)) {
          const val = kv.get(params[0]);
          return val !== undefined ? [{ v: val }] : [];
        }
        if (/INSERT INTO town_kv/.test(sql)) {
          kv.set(params[0], params[1]);
        }
        return [];
      },
    },
    async getAlarm() { return alarmAt; },
    async setAlarm(ts) { alarmAt = ts; },
  },
  getWebSockets() { return [mockWs]; },
  acceptWebSocket() {},
};

const townDo = new TownDurableObject(mockCtx, { TICK_MS: '12500', KEY_ENCRYPTION_SECRET: 'test-secret' });

const stateRes = await townDo.fetch(new Request('https://local/api/town/kamakura/state'));
assert.equal(stateRes.status, 200);
const stateJson = await stateRes.json();
assert.equal(stateJson.snapshot.slug, 'kamakura');
assert.equal(stateJson.snapshot.residents.length, 10);
assert.ok(alarmAt !== null, 'DO alarm should be scheduled on first request');

const wishRes = await townDo.fetch(new Request('https://local/api/town/kamakura/wish', {
  method: 'POST',
  body: JSON.stringify({ residentId: 'mei', text: 'Open a cozy bakery on Komachi-dori' }),
}));
assert.equal(wishRes.status, 200);

const whisperRes = await townDo.fetch(new Request('https://local/api/town/kamakura/whisper', {
  method: 'POST',
  body: JSON.stringify({ residentId: 'mei', text: 'Visit Yuigahama Beach Park' }),
}));
assert.equal(whisperRes.status, 200);

const talkRes = await townDo.fetch(new Request('https://local/api/town/kamakura/talk', {
  method: 'POST',
  body: JSON.stringify({ residentId: 'mei', text: 'How is Kamakura today?' }),
}));
assert.equal(talkRes.status, 200);

const keyRes = await townDo.fetch(new Request('https://local/api/town/kamakura/key', {
  method: 'POST',
  body: JSON.stringify({ apiKey: 'sk-test-byo' }),
}));
assert.equal(keyRes.status, 200);
assert.equal(await decryptApiKey(kv.get('byo_key_enc'), 'test-secret'), 'sk-test-byo');

const framesBefore = sentFrames.length;
await townDo.alarm();
assert.ok(sentFrames.length > framesBefore, 'alarm() should broadcast TickDiff to connected WebSockets');
assert.equal(sentFrames[sentFrames.length - 1].type, 'diff');
console.log(`[5/5] TownDurableObject REST + SQLite + Alarm + WebSocket diff broadcast passed (${sentFrames.length} frames)`);
console.log('ALL CLOUDFLARE-TOWN TESTS PASSED');
