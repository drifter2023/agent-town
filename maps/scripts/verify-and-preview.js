#!/usr/bin/env node
'use strict';
/**
 * Syntax-check, headless-verify, and render NES 8-bit PNG previews of a generated town map.
 * Usage: node maps/scripts/verify-and-preview.js <slug>
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const REPO = path.resolve(__dirname, '../..');
const slug = process.argv[2] || 'kamakura';
const mapDir = path.join(REPO, 'maps', slug);

function extractScript(htmlPath) {
  const s = fs.readFileSync(htmlPath, 'utf8');
  const m = s.match(/<script>\n?([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No <script> in ' + htmlPath);
  return m[1];
}

// 1. Syntax-check both HTML scripts
for (const f of [`${slug}-zone-map.html`, `${slug}-world-map.html`]) {
  const js = extractScript(path.join(mapDir, f));
  new vm.Script(js, { filename: f });
  console.log('SYNTAX_OK:', f, `(${js.length} chars)`);
}

// 2. Load World directly in Node vm (pixel-engine + kitcore + zone-elements + the world runtime; designed towns add the art kit and use the diorama runtime)
const plan = JSON.parse(fs.readFileSync(path.join(mapDir, 'plan.json'), 'utf8'));
delete plan.svgVectors;
const pixelEngine = fs.readFileSync(path.join(REPO, 'pixel-art/pixel-engine.js'), 'utf8');
const kitcore = fs.readFileSync(path.join(REPO, 'world-map/build/kitcore.js'), 'utf8');
const zoneKit = fs.readFileSync(path.join(REPO, 'zone-kit/zone-elements.js'), 'utf8');
const worldRuntime = (plan.hgt ? ['kamakura-kit.js', 'diorama-runtime.js'] : ['world-runtime.js']).map(f => fs.readFileSync(path.join(REPO, 'maps/scripts', f), 'utf8')).join('\n');

const sandbox = {
  console, Math, Array, Object, Set, Map, Uint8Array, Int16Array, Float32Array, JSON, parseInt, parseFloat, isFinite, String, Number,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const code = `
const MAP_PLAN = ${JSON.stringify(plan)};
${pixelEngine}
${kitcore}
${zoneKit}
${worldRuntime}
this.__EXPORT__ = { World, PixelArt: window.PixelArt, setOUT: v => { OUT = v; } };
`;
vm.runInNewContext(code, sandbox, { filename: `${slug}-world-eval.js` });
const { World, PixelArt } = sandbox.__EXPORT__;
console.log(`WORLD_OK: ${World.COLS}x${World.ROWS} tiles, ${World.zones.length} zones, ${World.OBJ.length} objects`, World.counts);

// Designed towns: nothing may overlap, and buildings need level ground
if (plan.hgt) {
  const seen = new Map(), bad = [], solid = /^(house|shop|block|hall|gate|pagoda|buddha|station|halt|market|kura|school|cityhall|library|b:)/;
  for (let p = 0; p < plan.objs.length; p += 7) {
    const [k, x, y, w, h] = plan.objs.slice(p, p + 5), id = plan.objKinds[k]; if (w < .5 || h < .5) continue; // fences sit on tile edges
    let lo = 1e9, hi = -1e9;
    for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) { const z = World.H[j * (World.COLS + 1) + i]; lo = Math.min(lo, z); hi = Math.max(hi, z); if (i < x + w && j < y + h) { const t = j * World.COLS + i; if (seen.has(t)) bad.push(`${id} at ${x},${y} overlaps ${seen.get(t)}`); seen.set(t, id); } }
    if (solid.test(id) && hi - lo > 2) bad.push(`${id} at ${x},${y} stands on a slope of ${hi - lo}px`);
  }
  if (bad.length) { console.error('LAYOUT_FAILED:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log(`LAYOUT_OK: ${plan.objs.length / 7} placed objects, no overlaps, all buildings on level ground, highest point ${World.MAXH}px`);
}

// Pure Node PNG encoder (RGBA -> PNG)
function encodeRGBAtoPNG(rgba, w, h) {
  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (1 + w * 4) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function upscaleNearest(rgba, w, h, z) {
  const ow = w * z, oh = h * z;
  const out = new Uint8ClampedArray(ow * oh * 4);
  for (let y = 0; y < oh; y++) {
    const sy = Math.floor(y / z);
    for (let x = 0; x < ow; x++) {
      const sx = Math.floor(x / z);
      const si = (sy * w + sx) * 4, di = (y * ow + x) * 4;
      out[di] = rgba[si]; out[di + 1] = rgba[si + 1]; out[di + 2] = rgba[si + 2]; out[di + 3] = rgba[si + 3];
    }
  }
  return { data: out, w: ow, h: oh };
}

function fillBg(pctx, hex) {
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.fillStyle = hex;
  pctx.fillRect(0, 0, pctx.width, pctx.height);
}

// 3a. Render the full isometric NES 8-bit overview
const [WX0, WY0, WX1, WY1] = World.BOUNDS || [-World.ROWS * 32 - 40, -180, World.COLS * 32 + 40, (World.COLS + World.ROWS) * 16 + 40];
const WW = WX1 - WX0, WH = WY1 - WY0;
{
  const pw = plan.hgt ? 1200 : 600, ph = Math.round(pw * WH / WW);
  const sc = pw / WW;
  const pctx = PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: false });
  fillBg(pctx, '#A8CCFF');
  pctx.setTransform(sc, 0, 0, sc, -WX0 * sc, -WY0 * sc);
  const drawn = World.render(pctx, WX0, WY0, WX1, WY1, 1);
  const outPath = path.join(mapDir, `${slug}-overview-8bit.png`);
  fs.writeFileSync(outPath, encodeRGBAtoPNG(pctx.getBuffer(), pw, ph));
  console.log(`Rendered overview: ${outPath} (${pw}x${ph}, ${drawn} objs)`);
}

// 3b. Render NES 8-bit close-ups at the native 0.5 scale, then upscale 2x so the pixels stay crisp
function closeup(name, tx, ty, pw, ph) {
  const cx = (tx - ty) * 32, cy = (tx + ty) * 16 - (World.elev ? World.elev(tx, ty) : 0), sc = 0.5;
  const pctx = PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
  fillBg(pctx, '#A8CCFF');
  pctx.setTransform(sc, 0, 0, sc, pw / 2 - cx * sc, ph / 2 - cy * sc);
  const drawn = World.render(pctx, cx - pw / (2 * sc), cy - ph / (2 * sc), cx + pw / (2 * sc), cy + ph / (2 * sc), 0);
  const up = upscaleNearest(pctx.getBuffer(), pw, ph, 2);
  const outPath = path.join(mapDir, `${slug}-${name}-8bit.png`);
  fs.writeFileSync(outPath, encodeRGBAtoPNG(up.data, up.w, up.h));
  console.log(`Rendered ${name}: ${outPath} (${up.w}x${up.h}, ${drawn} objs)`);
}
if (plan.hgt) {
  closeup('closeup', 112, 62, 600, 400); // station, Komachi-dori and the shrine gate
  closeup('beach', 70, 150, 700, 400); // Yuigahama beach and Benten Island
} else {
  closeup('closeup', 148, 56, 360, 252);
  closeup('beach', 42, 156, 360, 252);
}
