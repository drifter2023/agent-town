#!/usr/bin/env node
/* Render the block with the page's own renderer (src/stack-core.js) and the data inlined in the built
 * page, at several angles and both pitches, and save PNGs. No browser needed.
 *
 *   node stacked-demo/test/render.js [outdir]        (default: stacked-demo/test/out)
 *
 * Also checks: the strips decode to the sizes stacks.json gives, every angle draws every piece, the
 * resident is hidden when the café stands between her and the camera, and frame time.
 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const DEMO = path.resolve(__dirname, '..');
const Core = require(path.join(DEMO, 'src', 'stack-core.js'));
const OUT = path.resolve(process.argv[2] || path.join(DEMO, 'test', 'out'));

// ---------------------------------------------------------------- tiny PNG codec (8-bit RGBA / RGB)
function decodePNG(buf) {
  let p = 8, w = 0, h = 0, type = 0, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), t = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12] !== 0) throw new Error('unsupported PNG'); }
    if (t === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!bpp) throw new Error('PNG colour type ' + type);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0, b = y ? px[o - stride + x] : 0, c = x >= bpp && y ? px[o - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v & 255;
    }
  }
  if (bpp === 4) return { w, h, data: new Uint8Array(px) };
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba[i * 4] = px[i * 3]; rgba[i * 4 + 1] = px[i * 3 + 1]; rgba[i * 4 + 2] = px[i * 3 + 2]; rgba[i * 4 + 3] = 255; }
  return { w, h, data: rgba };
}
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(t, d) { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'ascii'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// 32-bit ABGR buffer -> scaled RGBA PNG with a background
function savePNG(file, out, W, H, k, bg) {
  const img = new Uint8Array(W * k * H * k * 4), src = new Uint8Array(out.buffer);
  for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) {
    const s = ((y / k | 0) * W + (x / k | 0)) * 4, d = (y * W * k + x) * 4;
    if (src[s + 3]) { img[d] = src[s]; img[d + 1] = src[s + 1]; img[d + 2] = src[s + 2]; }
    else { img[d] = bg[0]; img[d + 1] = bg[1]; img[d + 2] = bg[2]; }
    img[d + 3] = 255;
  }
  fs.writeFileSync(file, encodePNG(W * k, H * k, img));
}

// ---------------------------------------------------------------- load the data the page carries
function loadData() {
  const page = path.join(DEMO, 'agent-town-stacked-block.html');
  const html = fs.readFileSync(page, 'utf8');
  const m = html.match(/window\.STACK_DATA = (\{[\s\S]*?\});\n/);
  if (!m) throw new Error('STACK_DATA not found in the built page');
  return JSON.parse(m[1]);
}
function fromDataURI(u) { return decodePNG(Buffer.from(u.split(',')[1], 'base64')); }

const data = loadData();
const strips = {};
for (const [name, meta] of Object.entries(data.meta)) {
  const c = fromDataURI(data.images[name].col), n = fromDataURI(data.images[name].nrm);
  if (c.w !== meta.w * meta.n * meta.frames || c.h !== meta.l) throw new Error(name + ': strip is ' + c.w + 'x' + c.h);
  strips[name] = Core.unpack(meta, c.data, n.data);
}
const scene = Core.buildScene(data.layout, strips);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

// which pieces are visible (by id) in a frame
function visibleIds(v) { const seen = new Set(); for (let i = 0; i < v.id.length; i++) if (v.id[i]) seen.add(v.id[i]); return seen; }

const BG = [191, 217, 230];
const angles = [0, 45, 90, 135, 180, 225, 270, 315, 20, 200];
const timings = [];
for (const [pname, P] of Object.entries(Core.PITCHES)) {
  for (const deg of angles) {
    const v = Core.makeView(scene, { theta: deg * Math.PI / 180, squash: P.squash, spacing: P.spacing });
    Core.placeResident(scene, 40 + deg);            // somewhere on the front path
    const t0 = process.hrtime.bigint();
    const out = Core.renderFrame(scene, v);
    timings.push(Number(process.hrtime.bigint() - t0) / 1e6);
    const ids = visibleIds(v);
    const all = [1, ...scene.statics.map(o => o.id)].every(i => ids.has(i));
    ok(all, `${pname} ${deg}deg: ground and all ${scene.statics.length} static pieces draw`);
    savePNG(path.join(OUT, `block_${pname}_${String(deg).padStart(3, '0')}.png`), out, v.W, v.H, 3, BG);
  }
}

// Occlusion: put the resident on the back path, right behind the café, and look from the front.
{
  const P = Core.PITCHES.town;
  const lp = data.layout.loop, path_ = Core.loopPath(lp);
  // distance along the loop to the middle of the back straight
  const Lx = lp.x1 - lp.x0 - 2 * lp.r, Ly = lp.y1 - lp.y0 - 2 * lp.r, A = Math.PI / 2 * lp.r;
  const back = Lx + A + Ly + A + Lx / 2;
  const p = path_.at(back);
  ok(Math.abs(p.y - lp.y0) < 1e-6 && Math.abs(p.x - (lp.x0 + lp.x1) / 2) < 1e-6, 'loop distance maps to the back path middle');
  const count = deg => {
    const v = Core.makeView(scene, { theta: deg * Math.PI / 180, squash: P.squash, spacing: P.spacing });
    Core.placeResident(scene, back);
    Core.renderFrame(scene, v);
    let n = 0; for (let i = 0; i < v.id.length; i++) if (v.id[i] === scene.resident.id) n++;
    savePNG(path.join(OUT, `occlusion_${String(deg).padStart(3, '0')}.png`), v.out, v.W, v.H, 3, BG);
    return n;
  };
  const front = count(0), rear = count(180);
  ok(rear > 80, `resident on the back path is in full view from behind (${rear} px)`);
  ok(front < rear * 0.1, `from the front the café hides her but for a hair or two (${front} px)`);
}

// Walk a full loop at the town angle and check heading follows the path.
{
  const P = Core.PITCHES.town, v = Core.makeView(scene, { theta: Math.PI / 4, squash: P.squash, spacing: P.spacing });
  const total = scene.path.total;
  let worst = 0;
  for (let d = 0; d < total; d += 1.7) {
    Core.placeResident(scene, d);
    const a = scene.path.at(d), R = scene.resident;
    const fx = -Math.sin(R.phi), fy = Math.cos(R.phi);  // strip front (+y) in world
    worst = Math.max(worst, Math.hypot(fx - a.tx, fy - a.ty));
  }
  ok(worst < 1e-6, `resident faces along the path all the way round (worst error ${worst.toExponential(1)})`);
  // a strip of walk frames for eyeballing
  const frames = [];
  for (let i = 0; i < 8; i++) { Core.placeResident(scene, i * data.layout.resident.stride + 5); Core.renderFrame(scene, v); frames.push(v.out.slice()); }
  // crop around the resident
  const sx = Math.round(v.OX + ((scene.resident.cx - v.Cx) * v.c - (scene.resident.cy - v.Cy) * v.s)), sy = Math.round(v.OY + ((scene.resident.cx - v.Cx) * v.s + (scene.resident.cy - v.Cy) * v.c) * v.sq);
  const cw = 40, ch = 44, strip = new Uint32Array(cw * 8 * ch);
  frames.forEach((f, i) => { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = sx - cw / 2 + x, Y = sy - ch + 8 + y; strip[y * cw * 8 + i * cw + x] = X >= 0 && Y >= 0 && X < v.W && Y < v.H ? f[Y * v.W + X] : 0; } });
  savePNG(path.join(OUT, 'walk_frames.png'), strip, cw * 8, ch, 5, BG);
}

timings.sort((a, b) => a - b);
console.log(`frame time with a static redraw (node): median ${timings[timings.length >> 1].toFixed(1)} ms, max ${timings[timings.length - 1].toFixed(1)} ms`);
console.log(`images -> ${OUT}`);
process.exit(fails ? 1 : 0);
