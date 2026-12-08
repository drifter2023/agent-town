#!/usr/bin/env node
/** Node render & performance check for Kamakura 3D (Stack Town).
 * Renders multiple landmarks and camera angles using the exact browser renderer core,
 * writes PNGs to stack-town/checks/renders/, and reports timings & hit-test checks.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const outDir = path.join(repoRoot, 'stack-town', 'checks', 'renders');
fs.mkdirSync(outDir, { recursive: true });

// Minimal PNG writer (RGBA Uint8Array -> PNG Buffer)
function writePng(filePath, w, h, rgba) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = buf => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 4, 'ascii');
    data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// Boot engine + stack renderer in a clean VM sandbox (no DOM)
const sandbox = { console, performance, Buffer, Math, Uint8Array, Uint32Array, Int16Array, Int32Array, Float32Array, Map, Set };
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;
sandbox.document = { createElement: () => ({ getContext: () => ({}) }) };
vm.createContext(sandbox);

const pub = f => fs.readFileSync(path.join(repoRoot, 'cloudflare-town', 'public', f), 'utf8');
vm.runInContext(pub('engine.js'), sandbox);
vm.runInContext(pub('observer.js') + '\nwindow.TownLens = TownLens;', sandbox);
vm.runInContext(pub('stack-models-data.js'), sandbox);
vm.runInContext(pub('stack-engine.js'), sandbox);

const plan = JSON.parse(fs.readFileSync(path.join(repoRoot, 'maps', 'kamakura', 'plan.json'), 'utf8'));
sandbox.PLAN = plan;

const tBoot = performance.now();
const W = vm.runInContext('AgentTownEngine.createWorld(PLAN, { noStaticResidents: true })', sandbox);
const ST = sandbox.StackTown;
const Lens = sandbox.TownLens;
const bank = new ST.ModelBank(ST.MODELS || {});
const kinds = new ST.Kinds();
const renderer = new ST.Renderer({ W, bank, kinds, keyOf: o => Lens.keyOf(o) });
console.log(`Booted Kamakura 3D: ${renderer.inst.length} instances in ${(performance.now() - tBoot).toFixed(1)} ms (${Object.keys(ST.MODELS || {}).length} carved models loaded)`);

// Register Mei and a few test residents
const testRes = [
  ['mei', 'Mei', 'Human'],
  ['biscuit', 'Biscuit', 'Shiba dog'],
  ['mochi', 'Mochi', 'Cat'],
].map(([id, name, sp], i) => {
  kinds.registerResident(id, sandbox.AgentTownEngine.findPreset(name, sp, i));
  return { id, key: id, mid: 'r:' + id };
});

// Find interesting Kamakura landmarks by zone or object kit
const findObj = pred => renderer.inst.find(s => pred(s.o));
const buddha = findObj(o => o.kit === 'buddha');
const station = findObj(o => o.kit === 'station');
const pagoda = findObj(o => o.kit === 'pagoda');
const torii = findObj(o => o.kit === 'torii');
const beach = findObj(o => o.kit === 'beachhouse');
const lighthouse = findObj(o => o.kit === 'lighthouse');

assert.ok(buddha && station && pagoda && beach, 'Expected core Kamakura landmarks');

const shots = [
  { name: 'station_town_45', cx: station.cx, cy: station.cy + 4, yaw: Math.PI / 4, zoom: 2.2, pitch: 'town', w: 960, h: 600 },
  { name: 'station_rot_135', cx: station.cx, cy: station.cy + 4, yaw: 3 * Math.PI / 4, zoom: 2.2, pitch: 'town', w: 960, h: 600 },
  { name: 'station_steep_45', cx: station.cx, cy: station.cy + 4, yaw: Math.PI / 4, zoom: 2.2, pitch: 'steep', w: 960, h: 600 },
  { name: 'buddha_45', cx: buddha.cx, cy: buddha.cy, yaw: Math.PI / 4, zoom: 2.4, pitch: 'town', w: 800, h: 520 },
  { name: 'pagoda_45', cx: pagoda.cx, cy: pagoda.cy, yaw: Math.PI / 4, zoom: 2.2, pitch: 'town', w: 800, h: 520 },
  { name: 'beach_45', cx: beach.cx, cy: beach.cy, yaw: Math.PI / 4, zoom: 2.0, pitch: 'town', w: 800, h: 520 },
  { name: 'overview_45', cx: W.COLS / 2, cy: W.ROWS / 2, yaw: Math.PI / 4, zoom: 0.35, pitch: 'town', w: 960, h: 600 },
];

for (const sh of shots) {
  const cz = W.elev(sh.cx, sh.cy) * ST.HK;
  const dyn = testRes.map((r, i) => {
    const x = sh.cx + (i - 1) * 2.2, y = sh.cy + 2.5;
    return { ...r, x, y, z: W.elev(Math.max(0, Math.min(W.COLS - 1, x)), Math.max(0, Math.min(W.ROWS - 1, y))) * ST.HK, phi: i * 1.1, frame: i & 3 };
  });
  const t0 = performance.now();
  const b = renderer.setCamera({ cx: sh.cx, cy: sh.cy, cz, yaw: sh.yaw, zoom: sh.zoom, pitch: sh.pitch }, sh.w, sh.h);
  const fb = renderer.frame(dyn, null);
  const coldMs = performance.now() - t0;

  // Measure warm resident-only frame
  const t1 = performance.now();
  renderer.frame(dyn.map(d => ({ ...d, frame: (d.frame + 1) & 3 })), null);
  const warmMs = performance.now() - t1;

  // Measure pan by 2 tiles
  const t2 = performance.now();
  renderer.setCamera({ cx: sh.cx + 2, cy: sh.cy, cz, yaw: sh.yaw, zoom: sh.zoom, pitch: sh.pitch }, sh.w, sh.h);
  renderer.frame(dyn, null);
  const panMs = performance.now() - t2;

  // Restore exact shot for PNG output
  renderer.setCamera({ cx: sh.cx, cy: sh.cy, cz, yaw: sh.yaw, zoom: sh.zoom, pitch: sh.pitch }, sh.w, sh.h);
  const outFb = renderer.frame(dyn, null);
  const rgba = new Uint8Array(outFb.buffer, outFb.byteOffset, outFb.byteLength);
  writePng(path.join(outDir, sh.name + '.png'), b.BW, b.BH, rgba);

  // Verify picking hits something near centre
  let hits = 0;
  for (let dy = -60; dy <= 60; dy += 20) for (let dx = -60; dx <= 60; dx += 20) {
    const p = renderer.pick(sh.w / 2 + dx, sh.h / 2 + dy);
    if (p && (p.inst || p.dyn != null)) hits++;
  }
  assert.ok(hits > 0 || sh.name === 'overview_45', `Expected object pick hits in ${sh.name}`);
  console.log(`  ${sh.name.padEnd(18)} buf=${b.BW}x${b.BH} objs=${String(renderer.stats.objects).padStart(4)} cold=${coldMs.toFixed(1)}ms pan=${panMs.toFixed(1)}ms warm=${warmMs.toFixed(1)}ms hits=${hits}`);
}

console.log(`Bank stats: realHits=${bank.stats.realHits}, fallbackHits=${bank.stats.fallbackHits}, spriteCache=${(renderer.sprites.bytes / 1048576).toFixed(2)} MiB`);
console.log('ALL KAMAKURA 3D RENDER CHECKS PASSED');
