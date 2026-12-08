/* Stack Town model bank. No DOM.
 *
 * Holds carved real models (packed into StackTown.MODELS by tools/build-models.py) and
 * procedural fallback volumes (built on demand by stack-kinds.js).
 *
 * Every volume stores { w, l, n, vpt, col: Uint32Array, nx, ny, nz: Float32Array }.
 * Normals are computed lazily with a 5-voxel separable box blur (matching stacked-demo),
 * so shaded walls stay smooth at 2:1 pitch without storing normal maps in the JS bundle.
 * Lit volumes are cached per (mid, heading step 0..15, frame) in an LRU.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});
const { V, SUN, abgr, Lru } = ST;

function decodeBase64(b64) {
  if (typeof Buffer !== 'undefined' && Buffer.from) return new Uint8Array(Buffer.from(b64, 'base64'));
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Decode compact RLE voxel data:
//   byte < 128 : single voxel (0 = air, 1..127 = palette index + 1)
//   byte >= 128: run of (nextByte + 1) voxels of (byte & 127)
function decodeRle(b64, palHex, total) {
  const bytes = decodeBase64(b64);
  const pal = new Uint32Array(palHex.length + 1);
  for (let i = 0; i < palHex.length; i++) pal[i + 1] = abgr(palHex[i]);
  const col = new Uint32Array(total);
  let p = 0, i = 0;
  while (i < bytes.length && p < total) {
    const b = bytes[i++];
    if (b & 128) {
      const v = pal[b & 127], cnt = (bytes[i++] || 0) + 1;
      if (v) col.fill(v, p, Math.min(total, p + cnt));
      p += cnt;
    } else {
      const v = pal[b];
      if (v) col[p] = v;
      p++;
    }
  }
  return col;
}

// Separable 5-voxel box blur of solid occupancy -> smooth 3D surface normals.
// Prevents the wall-speckle artefact that 3-voxel gradients cause at 2:1 pitch.
function computeNormals(vol) {
  if (vol.nx) return vol;
  const { w, l, n, col } = vol, N = w * l * n, wl = w * l;
  const a = new Float32Array(N), b = new Float32Array(N);
  for (let i = 0; i < N; i++) a[i] = col[i] ? 1 : 0;

  // blur X (radius 2)
  for (let z = 0; z < n; z++) for (let y = 0; y < l; y++) {
    const row = z * wl + y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -2; d <= 2; d++) { const q = x + d; if (q >= 0 && q < w) s += a[row + q]; }
      b[row + x] = s;
    }
  }
  // blur Y (radius 2)
  for (let z = 0; z < n; z++) for (let x = 0; x < w; x++) {
    const zo = z * wl + x;
    for (let y = 0; y < l; y++) {
      let s = 0;
      for (let d = -2; d <= 2; d++) { const q = y + d; if (q >= 0 && q < l) s += b[zo + q * w]; }
      a[zo + y * w] = s;
    }
  }
  // blur Z (radius 2)
  for (let y = 0; y < l; y++) for (let x = 0; x < w; x++) {
    const xy = y * w + x;
    for (let z = 0; z < n; z++) {
      let s = 0;
      for (let d = -2; d <= 2; d++) { const q = z + d; if (q >= 0 && q < n) s += a[q * wl + xy]; }
      b[z * wl + xy] = s;
    }
  }

  const nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
  for (let z = 0; z < n; z++) {
    const zm = Math.max(0, z - 1) * wl, zp = Math.min(n - 1, z + 1) * wl, zo = z * wl;
    for (let y = 0; y < l; y++) {
      const ym = Math.max(0, y - 1) * w, yp = Math.min(l - 1, y + 1) * w, yo = y * w;
      for (let x = 0; x < w; x++) {
        const i = zo + yo + x;
        if (!col[i]) continue;
        const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
        // Outward normal = -grad(blurred solid density)
        const gx = b[zo + yo + xm] - b[zo + yo + xp];
        const gy = b[zo + ym + x] - b[zo + yp + x];
        const gz = b[zm + yo + x] - b[zp + yo + x];
        const len = Math.hypot(gx, gy, gz);
        if (len > 1e-4) { nx[i] = gx / len; ny[i] = gy / len; nz[i] = gz / len; }
        else { nz[i] = 1; }
      }
    }
  }
  vol.nx = nx; vol.ny = ny; vol.nz = nz;
  return vol;
}

// World-locked directional sun lighting (matches stacked-demo/src/stack-core.js)
function lightVolume(vol, phi) {
  computeNormals(vol);
  const { w, l, n, vpt, col, nx, ny, nz } = vol, N = col.length;
  const lit = new Uint32Array(N), c = Math.cos(phi), s = Math.sin(phi);
  const sx = SUN.x, sy = SUN.y;
  for (let i = 0; i < N; i++) {
    const v = col[i];
    if (!v) continue;
    const wx = nx[i] * c - ny[i] * s, wy = nx[i] * s + ny[i] * c;
    let k = 0.88 + 0.12 * nz[i] + 0.13 * (wx * sx + wy * sy);
    if (k < 0.62) k = 0.62; else if (k > 1.06) k = 1.06;
    const r = Math.min(255, ((v & 255) * k) | 0);
    const g = Math.min(255, (((v >>> 8) & 255) * k) | 0);
    const b = Math.min(255, (((v >>> 16) & 255) * k) | 0);
    lit[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return { w, l, n, vpt: vpt || V, lit };
}

function ModelBank(packed) {
  this.packed = packed || ST.MODELS || {};
  this.raw = new Lru(40 << 20);        // decoded unlit volumes
  this.litCache = new Lru(48 << 20);   // lit volumes per (mid, heading, frame)
  this.stats = { realHits: 0, fallbackHits: 0 };
}

ModelBank.prototype.hasReal = function (mid) {
  return !!this.packed[mid];
};

ModelBank.prototype.meta = function (mid) {
  return this.packed[mid] || null;
};

ModelBank.prototype.decodeReal = function (mid, frame) {
  const m = this.packed[mid];
  if (!m) return null;
  const f = (frame || 0) % (m.frames || 1);
  const key = 'r:' + mid + ':' + f;
  let vol = this.raw.get(key);
  if (vol) return vol;
  const rle = Array.isArray(m.rle) ? m.rle[f] : m.rle;
  const col = decodeRle(rle, m.pal, m.w * m.l * m.n);
  vol = { w: m.w, l: m.l, n: m.n, vpt: m.vpt || V, col }; // lightVolume adds the normals when they are needed
  this.stats.realHits++;
  return this.raw.set(key, vol, col.byteLength * 4);
};

/** The unlit voxels of a model: a carved one if there is one, else the procedural stand-in. */
ModelBank.prototype.volume = function (mid, frame, kinds) {
  if (this.packed[mid]) return this.decodeReal(mid, frame);
  const rkey = 'p:' + mid + ':' + (frame || 0);
  let vol = this.raw.get(rkey);
  if (!vol && kinds && kinds.build) {
    vol = kinds.build(mid, frame || 0, this);
    if (vol) { this.stats.fallbackHits++; this.raw.set(rkey, vol, vol.col.byteLength * 4); }
  }
  return vol || null;
};

ModelBank.prototype.lit = function (mid, pq, frame, kinds) {
  const key = mid + '|' + pq + '|' + (frame || 0);
  let lv = this.litCache.get(key);
  if (lv) return lv;
  const vol = this.volume(mid, frame, kinds);
  if (!vol) return null;
  lv = lightVolume(vol, pq * Math.PI / 8);
  return this.litCache.set(key, lv, lv.lit.byteLength + 64);
};

ModelBank.prototype.clear = function () {
  this.raw.clear();
  this.litCache.clear();
};

ST.computeNormals = computeNormals;
ST.lightVolume = lightVolume;
ST.decodeRle = decodeRle;
ST.ModelBank = ModelBank;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
