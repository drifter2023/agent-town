/* Stack Town renderer core. No DOM: the viewer page and the Node tools (tools/*.mjs) run the same code.
 *
 * The whole town is drawn in the sprite-stacked "fake 3D" style into one art-pixel buffer with a depth
 * buffer and an id buffer, then one ink outline is traced over it (as in stacked-demo/src/stack-core.js).
 *
 *   ground    a height field (the map's vertex heights) with a painted texture, ray-marched front to back
 *             one buffer column at a time (orthographic "voxel space"), so hills hide what is behind them.
 *             Textures are made per 16x16-tile chunk and per zoom level, on demand, and kept in an LRU.
 *   objects   every placed object is a voxel stack (a real model from models/ or a generic one from
 *             stack-kinds.js). A stack is baked into a sprite per (model, heading, camera yaw, zoom level,
 *             pitch, frame): colour + depth per pixel. Sprites are cached (LRU) and composited with a depth
 *             test, so draw order never matters and a resident behind a house is hidden pixel by pixel.
 *   static    ground + objects are rendered once per camera. A pan shifts the buffers and renders only the
 *             strips that came into view. Residents are composited over the static layer every frame.
 *
 * Units: tiles for x (east) and y (south); voxels for heights (V voxels per tile). The camera turns by `yaw`;
 * yaw = 45 degrees is the 2D map's own isometric corner. Depth = RY * sp + Z * sq (bigger is nearer).
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});

const V = 16;                                         // world voxels per tile
const ISO_EDGE = 32 * Math.SQRT2;                     // a tile edge in the 2D map's world pixels
const HK = V / (ISO_EDGE * Math.sqrt(3) / 2);          // 2D map height pixels -> voxels (same proportions as the 2D map)
const PITCHES = { town: { sq: 0.5, sp: Math.sqrt(3) / 2 }, steep: { sq: 0.7, sp: Math.sqrt(1 - 0.49) } };
const LEVELS = [1, 1 / 2, 1 / 4, 1 / 8, 1 / 16];       // art pixels per world voxel
const SUN = { x: -0.6, y: 0.8 };                       // toward the sun, on the ground: south-west, as in the 2D map
const BASE_Z = -18;                                    // bottom of the map slab, in voxels
const YAW_STEPS = 256;                                 // the camera yaw is kept on 1/256 of a turn
const CHUNK = 16;                                      // tiles per ground chunk side
const OBJ_BIAS = 0.35;                                 // an object's foot wins over the ground it stands on
const INK = 0xFF452F3B;                                // #3B2F45 as little-endian ABGR

// ---------------------------------------------------------------- colour helpers (ABGR, as ImageData's Uint32 view)
function abgr(hex) {
  const n = parseInt(String(hex).slice(1, 7), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xFF00) | ((n >> 16) & 255)) >>> 0;
}
function rgbOf(c) { return [c & 255, (c >>> 8) & 255, (c >>> 16) & 255]; }
function pack(r, g, b) { return ((255 << 24) | (clamp8(b) << 16) | (clamp8(g) << 8) | clamp8(r)) >>> 0; }
function clamp8(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }
function shade(c, k) { return pack((c & 255) * k, ((c >>> 8) & 255) * k, ((c >>> 16) & 255) * k); }
function mix(a, b, t) {
  const u = 1 - t;
  return pack((a & 255) * u + (b & 255) * t, ((a >>> 8) & 255) * u + ((b >>> 8) & 255) * t, ((a >>> 16) & 255) * u + ((b >>> 16) & 255) * t);
}
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };

// ---------------------------------------------------------------- LRU by bytes
function Lru(budget) { this.map = new Map(); this.bytes = 0; this.budget = budget; }
Lru.prototype.get = function (k) { const v = this.map.get(k); if (v !== undefined) { this.map.delete(k); this.map.set(k, v); } return v; };
Lru.prototype.set = function (k, v, bytes) {
  const old = this.map.get(k); if (old !== undefined) { this.bytes -= old.bytes || 0; this.map.delete(k); }
  v.bytes = bytes; this.map.set(k, v); this.bytes += bytes;
  while (this.bytes > this.budget && this.map.size > 1) { const [ok, ov] = this.map.entries().next().value; this.map.delete(ok); this.bytes -= ov.bytes || 0; }
  return v;
};
Lru.prototype.clear = function () { this.map.clear(); this.bytes = 0; };

// ================================================================= ground
// Materials decide the colour of the cut faces (cliffs, terraces, the slab's edge).
const MAT = { soil: 0, sand: 1, rock: 2, water: 3, paved: 4, wall: 5, snow: 6, forest: 7 };
const MAT_SIDE = ['#B98D62', '#E2CC98', '#9C93A6', '#E2CC98', '#BEB6A8', '#A79F94', '#C9D3E6', '#A27A58'].map(abgr);
const MAT_RIM = ['#7FBF62', 0, 0, '#5DB3D8', 0, 0, '#F4F7FC', '#5E9E50'].map(c => (c ? abgr(c) : 0)); // 0: darkened top
function matOf(k) {
  if (/^(water|lake|shallow|deep|boardwalk|bridge|bridge-y|paddy)$/.test(k)) return MAT.water;
  if (/^(sand|sandp|desert|dune)$/.test(k)) return MAT.sand;
  if (/^(rock|rockp|alpine)$/.test(k)) return MAT.rock;
  if (k === 'snow') return MAT.snow;
  if (k === 'wall') return MAT.wall;
  if (/^(forest|forestp|f-)/.test(k)) return MAT.forest;
  if (/^(grass|meadow|lawn|moss|path|path-x|walk|farmland|wheat|pitch|dirt|track|track-x)$/.test(k)) return MAT.soil;
  return MAT.paved;
}

function Ground(W) {
  const C = W.COLS, R = W.ROWS, N = C * R, VC = C + 1;
  this.W = W; this.C = C; this.R = R;
  this.kn = W.KN; this.g = W.G;
  this.base = new Uint32Array(N); this.mat = new Uint8Array(N); this.face = new Uint8Array(N); this.landMask = new Uint8Array(N);
  this.hv = new Float32Array(VC * (R + 1));
  for (let i = 0; i < this.hv.length; i++) this.hv[i] = W.H[i] * HK;
  let lo = 1e9, hi = -1e9; for (const h of this.hv) { if (h < lo) lo = h; if (h > hi) hi = h; }
  this.hmin = lo; this.hmax = hi;
  const water = W.WATERK, G = W.G;
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const i = y * C + x, k = W.KN[G[i]];
    this.base[i] = abgr(W.tint(x, y));
    this.mat[i] = matOf(k);
    // the cut face shows where the ground falls away: its light comes from the downhill direction
    const o = y * VC + x, a = this.hv[o], b = this.hv[o + 1], d = this.hv[o + VC], e = this.hv[o + VC + 1];
    const gx = (b + e - a - d) / 2, gy = (d + e - a - b) / 2, gl = Math.hypot(gx, gy);
    const dn = gl > 0.05 ? -(gx * SUN.x + gy * SUN.y) / gl : 0;
    this.face[i] = Math.max(0, Math.min(15, Math.round((dn + 1) * 7.5)));
    if (water.has(G[i])) {
      let m = 0;
      const land = (p, q) => p >= 0 && q >= 0 && p < C && q < R && !water.has(G[q * C + p]) && W.KN[G[q * C + p]] !== 'wall';
      if (land(x, y - 1)) m |= 1; if (land(x + 1, y)) m |= 2; if (land(x, y + 1)) m |= 4; if (land(x - 1, y)) m |= 8;
      this.landMask[i] = m;
    }
  }
  // side colours: material x 16 light steps
  this.side = new Uint32Array(8 * 16); this.rim = new Uint32Array(8 * 16);
  for (let m = 0; m < 8; m++) for (let f = 0; f < 16; f++) {
    const k = 0.72 + 0.2 * (f / 15);
    this.side[m * 16 + f] = shade(MAT_SIDE[m], k);
    this.rim[m * 16 + f] = MAT_RIM[m] ? shade(MAT_RIM[m], 0.86 + 0.14 * (f / 15)) : 0;
  }
  // max height per 8x8-tile block, for starting each ground ray near what can be seen
  this.BS = 8; this.BW = Math.ceil(C / 8); this.BH = Math.ceil(R / 8); this.bmax = new Float32Array(this.BW * this.BH).fill(-1e9);
  for (let y = 0; y <= R; y++) for (let x = 0; x <= C; x++) {
    const h = this.hv[y * VC + x];
    for (const by of [Math.min(this.BH - 1, y >> 3), Math.max(0, (y - 1) >> 3)]) for (const bx of [Math.min(this.BW - 1, x >> 3), Math.max(0, (x - 1) >> 3)]) { const j = by * this.BW + bx; if (h > this.bmax[j]) this.bmax[j] = h; }
  }
  this.levels = LEVELS.map(vs => ({ vs, T: V * vs, CT: CHUNK * V * vs, shift: Math.round(Math.log2(CHUNK * V * vs)), CWc: Math.ceil(C / CHUNK), CRc: Math.ceil(R / CHUNK), chunks: new Array(Math.ceil(C / CHUNK) * Math.ceil(R / CHUNK)).fill(null) }));
  this.lru = new Lru(48 << 20);
  this.shadow = null; // optional (x, y) -> 0..1 shade, set by the renderer once objects are known
}
Ground.prototype.heightAt = function (x, y) { // bilinear, in voxels (no decks)
  const C = this.C, R = this.R, VC = C + 1, xi = Math.max(0, Math.min(C - 1, Math.floor(x))), yi = Math.max(0, Math.min(R - 1, Math.floor(y)));
  const u = Math.max(0, Math.min(1, x - xi)), v = Math.max(0, Math.min(1, y - yi)), o = yi * VC + xi, H = this.hv;
  return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + VC] * (1 - u) + H[o + VC + 1] * u) * v;
};
Ground.prototype.chunk = function (L, cx, cy) {
  const key = L.vs + ':' + cx + ':' + cy, j = cy * L.CWc + cx;
  let ch = L.chunks[j];
  if (ch && this.lru.map.has(key)) { this.lru.get(key); return ch; }
  ch = this.makeChunk(L, cx, cy); L.chunks[j] = ch;
  this.lru.set(key, ch, ch.top.byteLength + ch.hgt.byteLength + ch.mf.byteLength);
  // drop references of evicted chunks so they can be collected
  if (this.lru.map.size < this._lastSize) for (const lv of this.levels) for (let q = 0; q < lv.chunks.length; q++) { const c = lv.chunks[q]; if (c && !this.lru.map.has(lv.vs + ':' + (q % lv.CWc) + ':' + ((q / lv.CWc) | 0))) lv.chunks[q] = null; }
  this._lastSize = this.lru.map.size;
  return ch;
};
const NO_GROUND = -32768;
Ground.prototype.makeChunk = function (L, cx, cy) {
  const T = L.T, CT = L.CT, n = CT * CT, top = new Uint32Array(n), hgt = new Int16Array(n).fill(NO_GROUND), mf = new Uint8Array(n);
  const C = this.C, R = this.R, VC = C + 1, H = this.hv, paint = ST.paintGround;
  const shadow = this.shadow;
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const x = cx * CHUNK + tx, y = cy * CHUNK + ty; if (x >= C || y >= R) continue;
    const i = y * C + x, o = y * VC + x, a = H[o], b = H[o + 1], d = H[o + VC], e = H[o + VC + 1], kname = this.kn[this.g[i]], base = this.base[i];
    const m = this.mat[i] * 16 + this.face[i];
    for (let v = 0; v < T; v++) {
      const fv = (v + 0.5) / T, row = (ty * T + v) * CT + tx * T;
      for (let u = 0; u < T; u++) {
        const fu = (u + 0.5) / T, p = row + u;
        hgt[p] = Math.round((a * (1 - fu) + b * fu) * (1 - fv) + (d * (1 - fu) + e * fu) * fv);
        let c = paint(this, kname, i, x, y, fu, fv, T, base);
        if (shadow) { const s = shadow(x + fu, y + fv); if (s) c = shadeDark(c, s); }
        top[p] = c; mf[p] = m;
      }
    }
  }
  return { top, hgt, mf };
};
const SH_RGB = [40, 30, 60];
function shadeDark(c, t) { const u = 1 - t; return pack((c & 255) * u + SH_RGB[0] * t, ((c >>> 8) & 255) * u + SH_RGB[1] * t, ((c >>> 16) & 255) * u + SH_RGB[2] * t); }

// ================================================================= sprites
// Bake one stack (lit colours, w x l x n voxels, vpt voxels per tile) turned by `alpha`, at `vs` art px per
// world voxel. Returns colour and depth per pixel; the depth is relative to the stack's ground centre.
function bakeSprite(vol, alpha, vs, pitch) {
  const { w, l, n } = vol, lit = vol.lit, vpt = vol.vpt || V, sq = pitch.sq, sp = pitch.sp;
  const k = vs * V / vpt, zw = V / vpt;                  // art px per model voxel; world voxels per model voxel
  const hw = (w - 1) / 2, hl = (l - 1) / 2, r = Math.hypot(w, l) / 2 * k + 1.5;
  const lift = k * sp, thick = Math.max(1, Math.ceil(lift - 1e-6));
  const zStep = lift < 0.45 ? Math.max(1, Math.floor(0.55 / lift)) : 1;
  const top = Math.ceil(n * lift) + 2, Wd = 2 * Math.ceil(r) + 1, Hd = Math.ceil(2 * r * sq) + top + 3;
  const ax = Math.ceil(r), ay = top + Math.ceil(r * sq) + 1;
  const col = new Uint32Array(Wd * Hd), dep = new Float32Array(Wd * Hd).fill(-Infinity);
  const c = Math.cos(alpha), s = Math.sin(alpha);
  // local = R(-alpha) * (dRX, dRY) / k + centre
  const lxRX = c / k, lyRX = -s / k, lxRY = s / k, lyRY = c / k;
  let x0 = Wd, y0 = Hd, x1 = -1, y1 = -1;
  for (let z = 0; z < n; z += zStep) {
    const zo = z * l * w;
    for (let t = 0; t < thick; t++) {
      const zz = z + t / thick, sy0 = ay - zz * lift, Zw = zz * zw;
      const ya = Math.max(0, Math.floor(sy0 - r * sq)), yb = Math.min(Hd - 1, Math.ceil(sy0 + r * sq));
      for (let py = ya; py <= yb; py++) {
        const dRY = (py + 0.5 - sy0) / sq, d = dRY / vs * sp + Zw * sq, row = py * Wd;
        let dRX = 0.5 - ax;
        let lx = dRX * lxRX + dRY * lxRY + hw, ly = dRX * lyRX + dRY * lyRY + hl;
        for (let px = 0; px < Wd; px++, lx += lxRX, ly += lyRX) {
          const ix = Math.floor(lx + 0.5), iy = Math.floor(ly + 0.5);
          if (ix < 0 || iy < 0 || ix >= w || iy >= l) continue;
          const val = lit[zo + iy * w + ix];
          if (!val) continue;
          const p = row + px;
          if (d <= dep[p]) continue;
          dep[p] = d; col[p] = val;
          if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        }
      }
    }
  }
  if (x1 < 0) return { W: 0, H: 0, ax: 0, ay: 0, col: new Uint32Array(0), dep: new Float32Array(0) };
  // crop to what was drawn
  const cw = x1 - x0 + 1, chh = y1 - y0 + 1, cc = new Uint32Array(cw * chh), cd = new Float32Array(cw * chh);
  for (let y = 0; y < chh; y++) { const so = (y + y0) * Wd + x0; cc.set(col.subarray(so, so + cw), y * cw); cd.set(dep.subarray(so, so + cw), y * cw); }
  return { W: cw, H: chh, ax: ax - x0, ay: ay - y0, col: cc, dep: cd };
}

// ================================================================= the renderer
function Renderer(opts) {
  this.W = opts.W; this.bank = opts.bank; this.kinds = opts.kinds; this.keyOf = opts.keyOf;
  this.ground = new Ground(opts.W);
  this.sprites = new Lru(opts.spriteBudget || (64 << 20));
  this.skyCol = abgr(opts.sky || '#BFD9E6');
  this.pmin = opts.pmin || 2;                                  // smallest art pixel, in device pixels
  this.stats = { frames: 0 };
  this.buildInstances();
  if (opts.shadows !== false) this.ground.shadow = this.makeShadowFn();
  this.sig = ''; this.b = null;
}
ST.Renderer = Renderer;

// ---------------------------------------------------------------- instances
Renderer.prototype.buildInstances = function () {
  const W = this.W, list = [], kinds = this.kinds;
  for (const o of W.OBJ) {
    if (o.t === 'r') continue;
    const key = this.keyOf(o), spec = kinds.resolve(o, key, this);
    if (!spec) continue;
    spec.o = o; spec.key = key; spec.id = list.length + 2; spec.z0 = spec.z0 != null ? spec.z0 : (o.z || 0) * HK;
    list.push(spec);
  }
  this.inst = list;
  // 16x16-tile buckets with their height range, for culling
  const CWc = Math.ceil(W.COLS / CHUNK), CRc = Math.ceil(W.ROWS / CHUNK), buckets = [];
  for (let i = 0; i < CWc * CRc; i++) buckets.push({ items: [], x0: (i % CWc) * CHUNK, y0: Math.floor(i / CWc) * CHUNK, zlo: 1e9, zhi: -1e9, rmax: 0 });
  for (const s of list) {
    const b = buckets[Math.min(CRc - 1, Math.max(0, Math.floor(s.cy / CHUNK))) * CWc + Math.min(CWc - 1, Math.max(0, Math.floor(s.cx / CHUNK)))];
    b.items.push(s); b.zlo = Math.min(b.zlo, s.z0); b.zhi = Math.max(b.zhi, s.z0 + s.top); b.rmax = Math.max(b.rmax, s.rad);
  }
  this.buckets = buckets.filter(b => b.items.length);
  this.byObj = new Map(list.map(s => [s.o, s]));
};

// Object shadows on the ground: each stack's top-view outline, pushed away from the sun by its height.
// Shadows are fixed to the world (the sun does not turn with the camera), so they live in the ground texture.
Renderer.prototype.makeShadowFn = function () {
  const R = 4, C = this.W.COLS, Rw = this.W.ROWS, Wm = C * R, Hm = Rw * R, mask = new Uint8Array(Wm * Hm);
  for (const s of this.inst) {
    if (!s.shadow) continue;
    const { rx, ry, h } = s.shadow, len = h / V * 0.5;
    if (len <= 0.02) continue;
    // ellipse (rx, ry tiles) swept from the foot along -SUN by len tiles
    const steps = Math.max(1, Math.ceil(len * R * 1.5));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, sx = s.cx - SUN.x * len * t, sy = s.cy - SUN.y * len * t, frac = 1 - t * 0.35;
      const ex = rx * frac, ey = ry * frac;
      const x0 = Math.max(0, Math.floor((sx - ex) * R)), x1 = Math.min(Wm - 1, Math.ceil((sx + ex) * R));
      const y0 = Math.max(0, Math.floor((sy - ey) * R)), y1 = Math.min(Hm - 1, Math.ceil((sy + ey) * R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = ((x + 0.5) / R - sx) / ex, dy = ((y + 0.5) / R - sy) / ey;
        if (s.shadow.box ? (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) : dx * dx + dy * dy <= 1) mask[y * Wm + x] = 1;
      }
    }
  }
  return (x, y) => { const X = (x * R) | 0, Y = (y * R) | 0; return X >= 0 && Y >= 0 && X < Wm && Y < Hm && mask[Y * Wm + X] ? 0.22 : 0; };
};

// ---------------------------------------------------------------- camera -> buffers
function levelFor(zoom, pmin) { // zoom: device px per voxel
  for (let i = 0; i < LEVELS.length; i++) if (zoom / LEVELS[i] >= pmin - 1e-9) return i;
  return LEVELS.length - 1;
}
ST.levelFor = levelFor;
const quantYaw = yaw => { const q = Math.round(yaw / (2 * Math.PI) * YAW_STEPS); return ((q % YAW_STEPS) + YAW_STEPS) % YAW_STEPS; };

/** cam = { cx, cy, cz (voxels), yaw, zoom (device px per voxel), pitch: 'town'|'steep' }, CW x CH device px. */
Renderer.prototype.setCamera = function (cam, CW, CH, opt) {
  const pitchName = PITCHES[cam.pitch] ? cam.pitch : 'town', pitch = PITCHES[pitchName];
  const lv = opt && opt.level != null ? opt.level : levelFor(cam.zoom, this.pmin), vs = LEVELS[lv], P = cam.zoom / vs;
  const BW = Math.ceil(CW / P) + 4, BH = Math.ceil(CH / P) + 4, yq = quantYaw(cam.yaw), yaw = yq / YAW_STEPS * 2 * Math.PI;
  const sig = [lv, BW, BH, yq, pitchName].join('|');
  let b = this.b;
  if (sig !== this.sig || !b) {
    const N = BW * BH;
    if (!b || b.BW !== BW || b.BH !== BH) b = this.b = { BW, BH, col: new Uint32Array(N), dep: new Float32Array(N), id: new Int32Array(N), out: new Uint32Array(N), fb: new Uint32Array(N), rid: new Int32Array(N), rdep: new Float32Array(N).fill(-Infinity), ridBoxes: [] };
    Object.assign(b, { lv, vs, P, yq, yaw, c: Math.cos(yaw), s: Math.sin(yaw), pitch, pitchName, sq: pitch.sq, sp: pitch.sp, Ax: cam.cx, Ay: cam.cy, Az: cam.cz, OX: BW >> 1, OY: BH >> 1, dirty: [[0, 0, BW, BH]] });
    this.sig = sig;
  }
  b.CW = CW; b.CH = CH; b.P = P;
  // where the camera centre falls in the buffer; keep it near the middle by shifting whole pixels
  let a = this.toArt(cam.cx, cam.cy, cam.cz);
  const dx = Math.round(a[0] - BW / 2), dy = Math.round(a[1] - BH / 2);
  if (dx || dy) {
    if (Math.abs(dx) >= BW / 2 || Math.abs(dy) >= BH / 2) { b.OX -= dx; b.OY -= dy; b.dirty = [[0, 0, BW, BH]]; }
    else this.shift(dx, dy);
    a = this.toArt(cam.cx, cam.cy, cam.cz);
  }
  b.camX = a[0]; b.camY = a[1];
  return b;
};

// art-buffer coordinates of a world point (tiles, voxels)
Renderer.prototype.toArt = function (x, y, z) {
  const b = this.b, dx = (x - b.Ax) * V, dy = (y - b.Ay) * V, RX = dx * b.c - dy * b.s, RY = dx * b.s + dy * b.c;
  return [b.OX + RX * b.vs, b.OY + (RY * b.sq - (z - b.Az) * b.sp) * b.vs, RY * b.sp + (z - b.Az) * b.sq];
};
// device pixels (canvas) of a world point
Renderer.prototype.project = function (x, y, z) {
  const b = this.b, a = this.toArt(x, y, z);
  return [(a[0] - b.camX) * b.P + b.CW / 2, (a[1] - b.camY) * b.P + b.CH / 2, a[2]];
};
// the ground point (tiles) under a device pixel, on the plane z
Renderer.prototype.unproject = function (px, py, z) {
  const b = this.b, ax = (px - b.CW / 2) / b.P + b.camX, ay = (py - b.CH / 2) / b.P + b.camY;
  const RX = (ax - b.OX) / b.vs, RY = ((ay - b.OY) / b.vs + (z - b.Az) * b.sp) / b.sq;
  return [b.Ax + (RX * b.c + RY * b.s) / V, b.Ay + (-RX * b.s + RY * b.c) / V];
};

Renderer.prototype.shift = function (dx, dy) { // the view moved by (dx, dy) art px: move the content the other way
  const b = this.b, BW = b.BW, BH = b.BH;
  for (const arr of [b.col, b.dep, b.id, b.out]) {
    if (dy > 0) arr.copyWithin(0, dy * BW); else if (dy < 0) arr.copyWithin(-dy * BW, 0, (BH + dy) * BW);
    if (dx) for (let y = 0; y < BH; y++) { const o = y * BW; if (dx > 0) arr.copyWithin(o, o + dx, o + BW); else arr.copyWithin(o - dx, o, o + BW + dx); }
  }
  b.OX -= dx; b.OY -= dy;
  const moved = (b.dirty || []).map(r => [r[0] - dx, r[1] - dy, r[2] - dx, r[3] - dy]);
  if (dx > 0) moved.push([BW - dx - 1, 0, BW, BH]); else if (dx < 0) moved.push([0, 0, -dx + 1, BH]);
  if (dy > 0) moved.push([0, BH - dy - 1, BW, BH]); else if (dy < 0) moved.push([0, 0, BW, -dy + 1]);
  b.dirty = moved.map(r => [Math.max(0, r[0]), Math.max(0, r[1]), Math.min(BW, r[2]), Math.min(BH, r[3])]).filter(r => r[2] > r[0] && r[3] > r[1]);
};

// ---------------------------------------------------------------- static layer
/** Render whatever the last camera change left undrawn. Returns the ms spent. budgetMs limits a progressive render. */
Renderer.prototype.renderStatic = function () {
  const b = this.b; if (!b || !b.dirty.length) return 0;
  const t0 = now();
  const rects = b.dirty; b.dirty = [];
  for (const r of rects) this.renderRect(r[0], r[1], r[2], r[3]);
  for (const r of rects) this.outline(Math.max(0, r[0] - 1), Math.max(0, r[1] - 1), Math.min(b.BW, r[2] + 1), Math.min(b.BH, r[3] + 1));
  b.static = (b.static || 0) + 1;
  const ms = now() - t0; this.stats.staticMs = ms; return ms;
};
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

Renderer.prototype.renderRect = function (x0, y0, x1, y1) {
  const b = this.b, BW = b.BW;
  for (let y = y0; y < y1; y++) { const o = y * BW; b.col.fill(0, o + x0, o + x1); b.dep.fill(-Infinity, o + x0, o + x1); b.id.fill(0, o + x0, o + x1); }
  this.drawGround(x0, y0, x1, y1);
  this.drawObjects(x0, y0, x1, y1);
};

// Front-to-back ground march, one buffer column at a time.
Renderer.prototype.drawGround = function (x0, y0, x1, y1) {
  const b = this.b, G = this.ground, L = G.levels[b.lv], T = L.T, shift = L.shift, cmask = L.CT - 1, CWc = L.CWc;
  const BW = b.BW, col = b.col, dep = b.dep, id = b.id, sq = b.sq, sp = b.sp, vs = b.vs, c = b.c, s = b.s, OY = b.OY, Az = b.Az;
  const maxX = G.C * T, maxY = G.R * T, lift = sp * vs, sideTab = G.side, rimTab = G.rim;
  const hiAll = G.hmax, BS = G.BS * T, BWb = G.BW, BHb = G.BH, bmax = G.bmax;
  let samples = 0;
  for (let px = x0; px < x1; px++) {
    const RX = (px + 0.5 - b.OX) / vs;                         // world voxels
    // ground texel coordinates along this column: t(RY) = A*T + R(-yaw)*(RX, RY)*vs
    const tx0 = b.Ax * T + RX * c * vs, ty0 = b.Ay * T - RX * s * vs;
    const dtx = s * vs, dty = c * vs;                           // per world voxel of RY
    // RY range (world voxels) where the column can show ground inside [y0, y1)
    let ryHi = ((y1 - OY) / vs + (hiAll - Az) * sp) / sq + 1, ryLo = ((y0 - OY) / vs + (BASE_Z - Az) * sp) / sq - 1;
    // clip to the map rectangle
    const clip = (t0, dt, max) => { if (Math.abs(dt) < 1e-9) return t0 >= 0 && t0 < max ? [-1e9, 1e9] : [1, -1]; const a = (0 - t0) / dt, bb = (max - t0) / dt; return a < bb ? [a, bb] : [bb, a]; };
    const cx_ = clip(tx0, dtx, maxX), cy_ = clip(ty0, dty, maxY);
    ryHi = Math.min(ryHi, cx_[1], cy_[1]); ryLo = Math.max(ryLo, cx_[0], cy_[0]);
    if (ryHi <= ryLo) continue;
    // skip quickly over ground that is too low to reach up into the rect (8x8-tile block maxima)
    const stepR = 1 / vs;                                        // one texel per step
    let RY = Math.floor(ryHi * vs) / vs;
    const coarse = BS / vs * 0.5;
    while (RY > ryLo) {
      const tx = tx0 + RY * dtx, ty = ty0 + RY * dty, bx = Math.floor(tx / BS), by = Math.floor(ty / BS);
      let hm = -1e9;
      for (let j = Math.max(0, by - 1); j <= Math.min(BHb - 1, by + 1); j++) for (let i = Math.max(0, bx - 1); i <= Math.min(BWb - 1, bx + 1); i++) if (bmax[j * BWb + i] > hm) hm = bmax[j * BWb + i];
      if (OY + (RY - coarse) * sq * vs - (hm - Az) * lift < y1) break;
      RY -= coarse;
    }
    RY = Math.min(ryHi, RY + coarse);
    RY = Math.floor(RY * vs) / vs;
    let ybuf = y1;
    for (; RY > ryLo; RY -= stepR) {
      samples++;
      const tx = tx0 + RY * dtx, ty = ty0 + RY * dty, ix = Math.floor(tx), iy = Math.floor(ty);
      if (ix < 0 || iy < 0 || ix >= maxX || iy >= maxY) continue;
      const ch = L.chunks[(iy >> shift) * CWc + (ix >> shift)] || G.chunk(L, ix >> shift, iy >> shift);
      const ti = ((iy & cmask) << shift) + (ix & cmask), h = ch.hgt[ti];
      if (h === NO_GROUND) continue;
      const pyf = OY + RY * sq * vs - (h - Az) * lift;
      const rTop = Math.ceil(pyf - 0.5);
      if (rTop >= ybuf) continue;
      const rBase = Math.ceil(OY + RY * sq * vs - (BASE_Z - Az) * lift - 0.5);
      const rEnd = Math.min(ybuf, rBase, y1);
      if (rTop >= rEnd) continue;
      const topC = ch.top[ti], mf = ch.mf[ti], dBase = RY * sp, rim = rimTab[mf] || shade(topC, 0.8), side = sideTab[mf];
      const r0 = Math.max(rTop, y0);
      for (let r = r0; r < rEnd; r++) {
        const p = r * BW + px, below = (r + 0.5 - pyf) / lift;   // voxels below the top
        col[p] = r === rTop ? topC : below < 2.2 ? rim : side;
        dep[p] = dBase + (h - below - Az) * sq; id[p] = 1;
      }
      ybuf = rTop;
      if (ybuf <= y0) break;
    }
  }
  this.stats.groundSamples = samples;
};

Renderer.prototype.visibleInstances = function (x0, y0, x1, y1, fn) {
  const b = this.b, vs = b.vs;
  for (const bk of this.buckets) {
    // project the bucket's box
    let ax0 = 1e9, ay0 = 1e9, ax1 = -1e9, ay1 = -1e9;
    for (const [X, Y] of [[bk.x0, bk.y0], [bk.x0 + CHUNK, bk.y0], [bk.x0, bk.y0 + CHUNK], [bk.x0 + CHUNK, bk.y0 + CHUNK]]) for (const Z of [bk.zlo, bk.zhi]) {
      const a = this.toArt(X, Y, Z); if (a[0] < ax0) ax0 = a[0]; if (a[0] > ax1) ax1 = a[0]; if (a[1] < ay0) ay0 = a[1]; if (a[1] > ay1) ay1 = a[1];
    }
    const m = bk.rmax * vs + 2;
    if (ax1 + m < x0 || ax0 - m > x1 || ay1 + m < y0 || ay0 - m > y1) continue;
    for (const s of bk.items) {
      const a = this.toArt(s.cx, s.cy, s.z0), rr = s.rad * vs + 2, up = s.top * b.sp * vs + 2;
      if (a[0] + rr < x0 || a[0] - rr > x1 || a[1] + rr * b.sq < y0 || a[1] - up - rr * b.sq > y1) continue;
      fn(s, a);
    }
  }
};

Renderer.prototype.spriteFor = function (mid, phi, frame) {
  const b = this.b, pq = Math.round(phi / (Math.PI / 8)) & 15, key = mid + '|' + pq + '|' + b.yq + '|' + b.lv + '|' + b.pitchName + '|' + (frame || 0);
  let sp = this.sprites.get(key);
  if (sp) return sp;
  const vol = this.bank.lit(mid, pq, frame || 0, this.kinds);
  if (!vol) return null;
  const t0 = now();
  sp = bakeSprite(vol, b.yaw + pq * Math.PI / 8, b.vs, b.pitch);
  this.stats.bakeMs = (this.stats.bakeMs || 0) + now() - t0; this.stats.bakes = (this.stats.bakes || 0) + 1;
  return this.sprites.set(key, sp, sp.col.byteLength * 2 + 64);
};

Renderer.prototype.drawObjects = function (x0, y0, x1, y1) {
  const b = this.b, BW = b.BW, col = b.col, dep = b.dep, id = b.id;
  let n = 0;
  this.visibleInstances(x0, y0, x1, y1, (s, a) => {
    const sp = this.spriteFor(s.mid, s.phi, 0);
    if (!sp || !sp.W) return;
    n++;
    const ox = Math.round(a[0]) - sp.ax, oy = Math.round(a[1]) - sp.ay, base = a[2] + OBJ_BIAS, me = s.id;
    const ya = Math.max(y0, oy), yb = Math.min(y1, oy + sp.H), xa = Math.max(x0, ox), xb = Math.min(x1, ox + sp.W);
    for (let y = ya; y < yb; y++) {
      const so = (y - oy) * sp.W - ox, row = y * BW;
      for (let x = xa; x < xb; x++) {
        const v = sp.col[so + x]; if (!v) continue;
        const d = base + sp.dep[so + x], p = row + x;
        if (d > dep[p]) { dep[p] = d; col[p] = v; id[p] = me; }
      }
    }
  });
  this.stats.objects = n;
};

// Ink where a nearer piece starts (silhouettes, contact lines); also along big jumps in the ground (ridges).
Renderer.prototype.outline = function (x0, y0, x1, y1) {
  const b = this.b, BW = b.BW, BH = b.BH, col = b.col, dep = b.dep, id = b.id, out = b.out, sky = this.skyCol;
  // Flat ground steps by sp/(sq*vs) depth units per vertical pixel; a true ridge must exceed that clearly.
  const flatStep = b.sp / (b.sq * b.vs);
  const ridge = Math.max(6, flatStep * 1.85 + 4);
  const objInk = b.vs >= 0.25; // at tiny whole-map overview zoom, drop per-object ink so forests/houses stay bright
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const p = y * BW + x, a = id[p], dp = dep[p];
    let ink = false;
    for (let k = 0; k < 4 && !ink; k++) {
      const qx = k === 0 ? x - 1 : k === 1 ? x + 1 : x, qy = k === 2 ? y - 1 : k === 3 ? y + 1 : y;
      if (qx < 0 || qy < 0 || qx >= BW || qy >= BH) continue;
      const q = qy * BW + qx, bq = id[q];
      if (!bq) continue;
      if (!a) ink = true;
      else if (bq !== a) { if (objInk && dep[q] > dp + 0.05) ink = true; }
      else if (a === 1 && dep[q] > dp + ridge) ink = true;
    }
    out[p] = ink ? INK : a ? col[p] : sky;
  }
};

// ---------------------------------------------------------------- one frame: static layer + residents
/** dyn: [{ key, mid, x, y, z (voxels), phi, frame }]. hover: instance id or { dyn: index } to ring. Returns the frame buffer. */
Renderer.prototype.frame = function (dyn, hover) {
  const b = this.b, BW = b.BW, BH = b.BH, fb = b.fb, rid = b.rid, rdep = b.rdep, sDep = b.dep, sId = b.id;
  this.renderStatic();
  fb.set(b.out);
  for (const r of b.ridBoxes) for (let y = r[1]; y < r[3]; y++) { rid.fill(0, y * BW + r[0], y * BW + r[2]); rdep.fill(-Infinity, y * BW + r[0], y * BW + r[2]); }
  b.ridBoxes = [];
  this.dynBoxes = new Map();
  const drawn = [];
  (dyn || []).forEach((r, i) => {
    const sp = this.spriteFor(r.mid, r.phi, r.frame);
    if (!sp || !sp.W) return;
    const a = this.toArt(r.x, r.y, r.z), ox = Math.round(a[0]) - sp.ax, oy = Math.round(a[1]) - sp.ay, base = a[2] + OBJ_BIAS + 0.2, me = -(i + 1);
    const xa = Math.max(0, ox - 1), xb = Math.min(BW, ox + sp.W + 1), ya = Math.max(0, oy - 1), yb = Math.min(BH, oy + sp.H + 1);
    if (xa >= xb || ya >= yb) return;
    this.dynBoxes.set(r.key, [xa, ya, xb, yb, a[0], a[1]]);
    b.ridBoxes.push([xa, ya, xb, yb]);
    drawn.push([me, xa, ya, xb, yb]);
    // a soft dark spot under the feet
    for (let y = Math.max(ya, Math.round(a[1]) - 1); y <= Math.min(yb - 1, Math.round(a[1]) + 1); y++) for (let x = Math.max(xa, Math.round(a[0]) - 3); x <= Math.min(xb - 1, Math.round(a[0]) + 3); x++) {
      const p = y * BW + x; if (sId[p] === 1 && !rid[p] && Math.abs(sDep[p] - a[2]) < 3) fb[p] = shadeDark(fb[p], 0.25);
    }
    for (let y = Math.max(ya, oy); y < Math.min(yb, oy + sp.H); y++) {
      const so = (y - oy) * sp.W - ox, row = y * BW;
      for (let x = Math.max(xa, ox); x < Math.min(xb, ox + sp.W); x++) {
        const v = sp.col[so + x]; if (!v) continue;
        const d = base + sp.dep[so + x], p = row + x;
        if (d <= sDep[p] || d <= rdep[p]) continue;
        fb[p] = v; rid[p] = me; rdep[p] = d;
      }
    }
  });
  // ink: around each resident's visible pixels, and where a nearer static or resident cuts into it
  for (const [me, xa, ya, xb, yb] of drawn) {
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      const p = y * BW + x;
      if (rid[p] === me) {
        const dme = rdep[p];
        for (let k = 0; k < 4; k++) {
          const qx = k === 0 ? x - 1 : k === 1 ? x + 1 : x, qy = k === 2 ? y - 1 : k === 3 ? y + 1 : y;
          if (qx < 0 || qy < 0 || qx >= BW || qy >= BH) continue;
          const q = qy * BW + qx;
          if (rid[q] !== me && ((sId[q] > 1 && sDep[q] > dme + 0.05) || (rid[q] && rdep[q] > dme + 0.05))) { fb[p] = INK; break; }
        }
        continue;
      }
      if (rid[p]) continue;
      for (let k = 0; k < 4; k++) {
        const qx = k === 0 ? x - 1 : k === 1 ? x + 1 : x, qy = k === 2 ? y - 1 : k === 3 ? y + 1 : y;
        if (qx < 0 || qy < 0 || qx >= BW || qy >= BH) continue;
        const q = qy * BW + qx;
        if (rid[q] === me && !(sId[p] > 1 && sDep[p] > rdep[q] + 0.05)) { fb[p] = INK; break; }
      }
    }
  }
  if (hover != null) this.ring(hover);
  return fb;
};

// A light ring around one object or resident (hover): every pixel next to it, outside it, turns white.
Renderer.prototype.ring = function (target) {
  const b = this.b, BW = b.BW, BH = b.BH, id = b.id, fb = b.fb, rid = b.rid, WHITE = 0xFFFFFFFF;
  if (typeof target === 'object' && target && target.dyn != null) {
    const me = -(target.dyn + 1);
    const box = this.dynBoxes && this.dynBoxes.get(target.key);
    if (!box) return;
    const x0 = Math.max(1, box[0]), x1 = Math.min(BW - 1, box[2]), y0 = Math.max(1, box[1]), y1 = Math.min(BH - 1, box[3]);
    const mine = p => rid[p] === me;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const p = y * BW + x; if (mine(p)) continue;
      if (mine(p - 1) || mine(p + 1) || mine(p - BW) || mine(p + BW)) fb[p] = WHITE;
    }
    return;
  }
  const instId = target;
  const s = this.inst[instId - 2]; if (!s) return;
  const a = this.toArt(s.cx, s.cy, s.z0), r = s.rad * b.vs + 3, up = s.top * b.sp * b.vs + 3;
  const x0 = Math.max(1, Math.floor(a[0] - r)), x1 = Math.min(BW - 1, Math.ceil(a[0] + r)), y0 = Math.max(1, Math.floor(a[1] - up - r * b.sq)), y1 = Math.min(BH - 1, Math.ceil(a[1] + r * b.sq + 2));
  const mine = p => id[p] === instId && !rid[p];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const p = y * BW + x; if (mine(p)) continue;
    if (mine(p - 1) || mine(p + 1) || mine(p - BW) || mine(p + BW)) fb[p] = WHITE;
  }
};

Renderer.prototype.invalidate = function () {
  this.sprites.clear();
  if (this.b) this.b.dirty = [[0, 0, this.b.BW, this.b.BH]];
};

/** What is drawn at device pixel (px, py): { inst } for an object, { dyn: index } for a resident, or null. */
Renderer.prototype.pick = function (px, py, slack) {
  const b = this.b; if (!b) return null;
  const x = Math.floor((px - b.CW / 2) / b.P + b.camX), y = Math.floor((py - b.CH / 2) / b.P + b.camY);
  const R = slack == null ? 2 : slack;
  let best = null, bd = 1e9;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= b.BW || Y >= b.BH) continue;
    const r = b.rid[Y * b.BW + X], d = dx * dx + dy * dy;
    if (r && d < bd) { bd = d; best = { dyn: -r - 1 }; }
  }
  if (best) return best;
  if (x < 0 || y < 0 || x >= b.BW || y >= b.BH) return null;
  const i = b.id[y * b.BW + x];
  return i > 1 ? { inst: this.inst[i - 2] } : i === 1 ? { ground: true } : null;
};

ST.V = V; ST.HK = HK; ST.PITCHES = PITCHES; ST.LEVELS = LEVELS; ST.SUN = SUN; ST.YAW_STEPS = YAW_STEPS; ST.INK = INK;
ST.abgr = abgr; ST.shade = shade; ST.shadeDark = shadeDark; ST.mix = mix; ST.pack = pack; ST.rgbOf = rgbOf; ST.hash = hash; ST.Lru = Lru;
ST.bakeSprite = bakeSprite; ST.Ground = Ground; ST.MAT = MAT;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
