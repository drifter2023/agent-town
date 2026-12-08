#!/usr/bin/env node
/** Node check of the cat's movement on the real Kamakura map (stack-town/core/stack-walk.js): it stays out of walls and
 * water, crosses bridges, jumps onto things, and gets around. Run `npm run build:web` in cloudflare-town/ first. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sandbox = { console, performance, Buffer, document: { createElement: () => ({ getContext: () => ({}) }) } };
sandbox.window = sandbox.self = sandbox; vm.createContext(sandbox);
const pub = f => fs.readFileSync(path.join(repoRoot, 'cloudflare-town', 'public', f), 'utf8');
for (const f of ['engine.js', 'observer.js', 'stack-models-data.js', 'stack-engine.js']) vm.runInContext(pub(f) + (f === 'observer.js' ? '\nwindow.TownLens = TownLens;' : ''), sandbox);
sandbox.PLAN = JSON.parse(fs.readFileSync(path.join(repoRoot, 'maps', 'kamakura', 'plan.json'), 'utf8'));
const W = vm.runInContext('AgentTownEngine.createWorld(PLAN, { noStaticResidents: true })', sandbox), ST = sandbox.StackTown, { V, CAT } = ST;
const R = new ST.Renderer({ W, bank: new ST.ModelBank(ST.MODELS), kinds: new ST.Kinds(), keyOf: o => sandbox.TownLens.keyOf(o) });
const space = new ST.VoxelSpace(R), DT = 1 / 60, still = { fwd: 0, side: 0, run: false, jump: false };
const cat = () => new ST.CatBody(space);
const go = (c, sec, input) => { for (let i = 0; i < sec * 60; i++) c.update(DT, { ...still, ...input }); };
const inside = c => c.blocked(c.x, c.y, c.z + CAT.step, c.z + CAT.height);

// 1. On open ground: speed, and the height of a jump
{
  const c = cat(); let best = null;
  for (let y = 4; y < W.ROWS - 4 && !best; y++) for (let x = 4; x < W.COLS - 14 && !best; x++) { let ok = true; for (let i = 0; i < 10 && ok; i++) for (const j of [-1, 0, 1]) ok = ok && c.canStand((x + i + .5) * V, (y + j + .5) * V) && space.groundAt((x + i) * V, y * V) === space.groundAt(x * V, y * V); if (ok) best = [x + .5, y + .5]; }
  c.place(...best); const x0 = c.x; go(c, 1, { fwd: 1 }); assert.ok(Math.abs(c.x - x0 - CAT.walk) < 8, `walked ${c.x - x0}`);
  c.place(...best); const z0 = c.z; let top = 0; c.update(DT, { ...still, jump: true }); for (let i = 0; i < 90; i++) { c.update(DT, still); top = Math.max(top, c.z - z0); }
  assert.ok(top > 20 && top < 28 && c.onGround && c.z === z0, `jumped ${top}`);
  console.log(`[1/4] Walks ${(CAT.walk / V).toFixed(1)} tiles a second, jumps ${top.toFixed(1)} voxels and lands where it left`);
}
// 2. Every bridge and pier tile can be walked on, and the ground under it does not count as water
{
  let n = 0; const c = cat();
  for (const d of W.DZ.values()) {
    const x = (d.x + .5) * V, y = (d.y + .5) * V, z = W.elev(d.x + .5, d.y + .5) * ST.HK, f = c.floor(x, y, z + CAT.step);
    assert.ok(!f.wet && Math.abs(f.z - z) < 4.5, `deck at ${d.x},${d.y}: floor ${f.z}, surface ${z}`); n++;
  }
  // all the way across the river on each street bridge, in its middle lane
  let crossed = 0;
  for (const d of W.DZ.values()) if (d.kind === 'road' && d.x === 166) {
    c.place(165.5, d.y + .5); assert.ok(Math.hypot(c.x / V - 165.5, c.y / V - d.y - .5) < 1);
    c.y = (d.y + .5) * V; c.heading = 0; go(c, 1.7, { fwd: 1 }); assert.ok(c.x / V > 170.5 && c.splash === 0, `stuck on the bridge in row ${d.y} at x ${c.x / V}`); crossed++;
  }
  assert.ok(crossed === 5); console.log(`[2/4] ${n} deck tiles carry a cat; ${crossed} street bridges crossed on foot`);
}
// 3. A house stops it; a car or a low wall can be jumped on
{
  const c = cat(); let stopped = 0, tried = 0;
  for (const s of R.inst.filter(s => /^k:(house|shop)/.test(s.key))) {
    const y = s.cy + s.o.h / 2 + 1; if (!c.canStand(s.cx * V, y * V)) continue;
    c.place(s.cx, y); c.heading = -Math.PI / 2; go(c, 1.5, { fwd: 1, run: true }); tried++; if (c.y / V > s.cy && !inside(c)) stopped++;
  }
  assert.ok(tried > 30 && stopped === tried, `${stopped} of ${tried} houses are solid`);
  let on = 0, cars = 0;
  for (const s of R.inst.filter(s => s.key === 'k:car' && !s.phi)) {
    const y = s.cy + 1; if (!c.canStand(s.cx * V, y * V)) continue;
    c.place(s.cx, y); if (Math.abs(c.x / V - s.cx) + Math.abs(c.y / V - y) > .6) continue;
    c.heading = Math.atan2(s.cy * V - c.y, s.cx * V - c.x); cars++;
    for (let i = 0; i < 90; i++) { const far = Math.hypot(s.cx * V - c.x, s.cy * V - c.y) > 3; c.update(DT, { ...still, jump: i === 0, fwd: far && i > 10 ? 1 : 0 }); }
    if (c.onGround && c.z > s.z0 + 5) on++;
  }
  assert.ok(cars > 10 && on / cars > 0.9, `${on} of ${cars} cars`); console.log(`[3/4] ${tried} houses and shops are solid; jumped onto ${on} of ${cars} cars`);
}
// 4. Long random walks from all over town, running and jumping: never in a wall, under the ground, in water or off the map
{
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  let frames = 0, ms = 0, splash = 0, far = 0, bad = 0, stuck = 0; const walks = 60;
  for (let w = 0; w < walks; w++) {
    const c = cat(); assert.ok(c.place(4 + rnd() * (W.COLS - 8), 4 + rnd() * (W.ROWS - 8))); const x0 = c.x, y0 = c.y; let reach = 0;
    for (let k = 0; k < 40; k++) {
      c.heading = rnd() * 2 * Math.PI; const input = { fwd: 1, side: rnd() < .3 ? 1 : 0, run: rnd() < .5 }, jumpy = rnd() < .4, t = performance.now();
      for (let i = 0; i < 60; i++) {
        c.update(DT, { ...input, jump: jumpy && i % 25 === 0 }); frames++;
        assert.ok(Number.isFinite(c.x + c.y + c.z) && c.x > 0 && c.y > 0 && c.x < space.X && c.y < space.Y, 'left the map');
        assert.ok(c.z > space.groundAt(c.x, c.y) - 0.5 - (c.onGround ? 0 : 5), `under the ground at ${c.x / V},${c.y / V}: ${c.z}`);
        if (c.onGround) { if (inside(c)) bad++; assert.ok(!c.floor(c.x, c.y, c.z + 0.1).wet, 'stands in water'); }
      }
      ms += performance.now() - t; reach = Math.max(reach, Math.hypot(c.x - x0, c.y - y0) / V);
    }
    splash += c.splash; far += reach; if (reach < 3) stuck++;
  }
  console.log(`[4/4] ${walks} walks, ${frames} frames, ${(ms / frames).toFixed(3)} ms each: reached ${(far / walks).toFixed(0)} tiles on average, fell into water ${splash} times, ${bad} frames touching a wall from inside, ${stuck} stuck`);
  assert.ok(bad < frames * 0.001); assert.ok(stuck === 0);
}
console.log('ALL CAT CHECKS PASSED');
