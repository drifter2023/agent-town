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

// 2. Load World directly in Node vm (using pixel-engine + kitcore + zone-elements + world-runtime)
const plan = JSON.parse(fs.readFileSync(path.join(mapDir, 'plan.json'), 'utf8'));
delete plan.svgVectors;
const pixelEngine = fs.readFileSync(path.join(REPO, 'pixel-art/pixel-engine.js'), 'utf8');
const kitcore = fs.readFileSync(path.join(REPO, 'world-map/build/kitcore.js'), 'utf8');
const zoneKit = fs.readFileSync(path.join(REPO, 'zone-kit/zone-elements.js'), 'utf8');
const worldRuntime = fs.readFileSync(path.join(REPO, 'maps/scripts/world-runtime.js'), 'utf8');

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

// 3a. Render full isometric NES 8-bit overview (600x360)
const WX0 = -World.ROWS * 32 - 40, WX1 = World.COLS * 32 + 40;
const WY0 = -180, WY1 = (World.COLS + World.ROWS) * 16 + 40;
const WW = WX1 - WX0, WH = WY1 - WY0;
{
  const pw = 600, ph = Math.round(pw * WH / WW);
  const sc = pw / WW;
  const pctx = PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: false });
  fillBg(pctx, '#A8CCFF');
  pctx.setTransform(sc, 0, 0, sc, -WX0 * sc, -WY0 * sc);
  const drawn = World.render(pctx, WX0, WY0, WX1, WY1, 1);
  const outPath = path.join(mapDir, `${slug}-overview-8bit.png`);
  fs.writeFileSync(outPath, encodeRGBAtoPNG(pctx.getBuffer(), pw, ph));
  console.log(`Rendered overview: ${outPath} (${pw}x${ph}, ${drawn} objs)`);
}

// 3b. Render zoomed NES 8-bit detail close-up centered on Komachi-dori / Kamakura Station!
{
  // Focus near Kamakura Station & Komachi-dori (lot x~50, y~16 -> tile 150, 48)
  const focusTx = 148, focusTy = 56;
  const cx = (focusTx - focusTy) * 32, cy = (focusTx + focusTy) * 16;
  const pw = 360, ph = 252; // native 0.5 scale -> 720x504 world px, then 2x upscale -> 720x504 crisp!
  const sc = 0.5;
  const pctx = PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
  fillBg(pctx, '#A8CCFF');
  pctx.setTransform(sc, 0, 0, sc, pw / 2 - cx * sc, ph / 2 - cy * sc);
  const x0 = cx - pw / (2 * sc), x1 = cx + pw / (2 * sc);
  const y0 = cy - ph / (2 * sc), y1 = cy + ph / (2 * sc);
  const drawn = World.render(pctx, x0, y0, x1, y1, 0);
  const up = upscaleNearest(pctx.getBuffer(), pw, ph, 2);
  const outPath = path.join(mapDir, `${slug}-closeup-8bit.png`);
  fs.writeFileSync(outPath, encodeRGBAtoPNG(up.data, up.w, up.h));
  console.log(`Rendered close-up: ${outPath} (${up.w}x${up.h}, ${drawn} objs)`);
}

// 3c. Render zoomed NES 8-bit detail close-up of Yuigahama Beach & Bay!
{
  const focusTx = 42, focusTy = 156;
  const cx = (focusTx - focusTy) * 32, cy = (focusTx + focusTy) * 16;
  const pw = 360, ph = 252, sc = 0.5;
  const pctx = PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
  fillBg(pctx, '#A8CCFF');
  pctx.setTransform(sc, 0, 0, sc, pw / 2 - cx * sc, ph / 2 - cy * sc);
  const x0 = cx - pw / (2 * sc), x1 = cx + pw / (2 * sc);
  const y0 = cy - ph / (2 * sc), y1 = cy + ph / (2 * sc);
  const drawn = World.render(pctx, x0, y0, x1, y1, 0);
  const up = upscaleNearest(pctx.getBuffer(), pw, ph, 2);
  const outPath = path.join(mapDir, `${slug}-beach-8bit.png`);
  fs.writeFileSync(outPath, encodeRGBAtoPNG(up.data, up.w, up.h));
  console.log(`Rendered beach close-up: ${outPath} (${up.w}x${up.h}, ${drawn} objs)`);
}
