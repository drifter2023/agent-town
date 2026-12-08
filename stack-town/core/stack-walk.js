/* Stack Town on foot: walking through the voxel town at cat height. No DOM, so Node tests run the same code.
 *
 *   VoxelSpace  what is solid where. It reads the same voxel volumes the renderer draws, so a cat can pass under a
 *               torii or a pier, and stand on a wall, a car or a roof.
 *   CatBody     one small walker: walk, run, jump, step up, slide along walls. It only lives in the viewer's page;
 *               the town does not know about it.
 *
 * Units here are voxels on all three axes (V per tile): x east, y south, z up.
 * A heading of 0 looks east and grows clockwise on the map; pitch is positive looking up.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});
const { V } = ST;

const CAT = {
  radius: 3, height: 9, eye: 7.5,         // voxels
  walk: 3.4 * V, run: 7.5 * V,            // voxels per second
  jump: 88, gravity: 160,                 // a jump clears about 24 voxels: a car, a wall, a shop awning
  step: 4.5,                              // climbs this much without jumping
  grade: 1.5,                             // steepest ground it can walk up (rise / run)
};
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(p => [p[0] * CAT.radius, p[1] * CAT.radius]);

// ================================================================= what is solid
function VoxelSpace(renderer) {
  const W = this.W = renderer.W;
  this.ground = renderer.ground; this.bank = renderer.bank; this.kinds = renderer.kinds; this.inst = renderer.inst;
  this.X = W.COLS * V; this.Y = W.ROWS * V;
  this.vols = new Map();
  // the objects that can reach into each tile
  this.cells = new Array(W.COLS * W.ROWS).fill(null);
  for (const s of this.inst) {
    const r = s.rad / V, x1 = Math.min(W.COLS - 1, Math.floor(s.cx + r)), y1 = Math.min(W.ROWS - 1, Math.floor(s.cy + r));
    for (let y = Math.max(0, Math.floor(s.cy - r)); y <= y1; y++) for (let x = Math.max(0, Math.floor(s.cx - r)); x <= x1; x++) {
      const i = y * W.COLS + x; (this.cells[i] || (this.cells[i] = [])).push(s);
    }
  }
}
VoxelSpace.prototype.vol = function (mid) {
  let v = this.vols.get(mid);
  if (v === undefined) {
    const raw = this.bank.volume(mid, 0, this.kinds);
    v = null;
    if (raw) { const occ = new Uint8Array(raw.col.length); for (let i = 0; i < occ.length; i++) if (raw.col[i]) occ[i] = 1; v = { w: raw.w, l: raw.l, n: raw.n, wl: raw.w * raw.l, k: V / (raw.vpt || V), occ }; }
    this.vols.set(mid, v);
  }
  return v;
};
/** Calls fn(volume, index of the column's lowest voxel, instance) for every object column over (x, y). A true result stops it. */
VoxelSpace.prototype.columns = function (x, y, leaves, fn) {
  const tx = Math.floor(x / V), ty = Math.floor(y / V), W = this.W;
  if (tx < 0 || ty < 0 || tx >= W.COLS || ty >= W.ROWS) return false;
  const list = this.cells[ty * W.COLS + tx]; if (!list) return false;
  for (const s of list) {
    const dx = x - s.cx * V, dy = y - s.cy * V;
    if (Math.abs(dx) > s.rad + 1 || Math.abs(dy) > s.rad + 1) continue;
    const v = this.vol(s.mid); if (!v) continue;
    const c = Math.cos(s.phi), n = Math.sin(s.phi), lx = (dx * c + dy * n) / v.k, ly = (-dx * n + dy * c) / v.k;
    if (!leaves && /^k:(tree|great)/.test(s.key) && Math.max(Math.abs(lx), Math.abs(ly)) > 2) continue; // a cat slips through leaves; only the trunk stops it
    const ix = Math.floor(lx + v.w / 2), iy = Math.floor(ly + v.l / 2);
    if (ix < 0 || iy < 0 || ix >= v.w || iy >= v.l) continue;
    if (fn(v, iy * v.w + ix, s)) return true;
  }
  return false;
};
VoxelSpace.prototype.groundAt = function (x, y) { return this.ground.heightAt(x / V, y / V); };
/** The surface people walk on: the ground, or the deck of a bridge or pier. */
VoxelSpace.prototype.surfaceAt = function (x, y) { return this.W.elev(x / V, y / V) * ST.HK; };
VoxelSpace.prototype.wetAt = function (x, y) { const W = this.W, tx = Math.floor(x / V), ty = Math.floor(y / V); return tx >= 0 && ty >= 0 && tx < W.COLS && ty < W.ROWS && W.WATERK.has(W.G[ty * W.COLS + tx]); };
/** The highest object surface at (x, y) that is not above `z`, or -Infinity. */
VoxelSpace.prototype.topBelow = function (x, y, z) {
  let best = -Infinity;
  this.columns(x, y, false, (v, o, s) => {
    for (let k = Math.min(v.n - 1, Math.floor((z - s.z0) / v.k + 1e-6) - 1); k >= 0; k--) if (v.occ[k * v.wl + o]) { best = Math.max(best, s.z0 + (k + 1) * v.k); break; }
    return false;
  });
  return best;
};
/** Is any object voxel between za and zb at (x, y)? */
VoxelSpace.prototype.solid = function (x, y, za, zb, leaves) {
  return this.columns(x, y, leaves, (v, o, s) => {
    const a = Math.max(0, Math.floor((za - s.z0) / v.k + 1e-6)), b = Math.min(v.n, Math.ceil((zb - s.z0) / v.k - 1e-6));
    for (let k = a; k < b; k++) if (v.occ[k * v.wl + o]) return true;
    return false;
  });
};
/** First thing along a ray: { inst, d }, { ground: true, d } or null. (dx, dy, dz) has length 1. */
VoxelSpace.prototype.ray = function (x, y, z, dx, dy, dz, far, leaves) {
  for (let d = 2; d < far; d += 1) {
    const px = x + dx * d, py = y + dy * d, pz = z + dz * d;
    if (px < 0 || py < 0 || px >= this.X || py >= this.Y) return null;
    if (pz < this.groundAt(px, py)) return { ground: true, d };
    let inst = null;
    this.columns(px, py, leaves, (v, o, s) => { const k = Math.floor((pz - s.z0) / v.k); if (k >= 0 && k < v.n && v.occ[k * v.wl + o]) { inst = s; return true; } return false; });
    if (inst) return { inst, d };
  }
  return null;
};

// ================================================================= the cat
function CatBody(space) {
  this.space = space;
  this.x = this.y = this.z = 0; this.vx = this.vy = this.vz = 0;
  this.heading = 0; this.pitch = 0;
  this.onGround = true; this.stride = 0;  // voxels walked, for the paws and the head
  this.eyeZ = CAT.eye; this.splash = 0;   // how often it fell into the water
  this.safe = [0, 0, 0];
}
/** The surface under the cat's paws at (x, y), no higher than z. */
CatBody.prototype.floor = function (x, y, z) {
  let f = this.space.groundAt(x, y), wet = this.space.wetAt(x, y);
  for (const [a, b] of RING) { const t = this.space.topBelow(x + a, y + b, z); if (t > f - (wet ? 1 : 0)) { f = t; wet = false; } }
  return { z: f, wet };
};
CatBody.prototype.blocked = function (x, y, za, zb) {
  for (const [a, b] of RING) if (this.space.solid(x + a, y + b, za, zb, false)) return true;
  return false;
};
CatBody.prototype.canStand = function (x, y) {
  const S = this.space; if (x < V / 2 || y < V / 2 || x > S.X - V / 2 || y > S.Y - V / 2) return false;
  const f = this.floor(x, y, S.surfaceAt(x, y) + CAT.step);
  return !f.wet && !this.blocked(x, y, f.z + 0.5, f.z + CAT.height + 2);
};
/** Put the cat on the nearest free spot to tile position (tx, ty). */
CatBody.prototype.place = function (tx, ty) {
  const ok = (x, y) => this.canStand(x, y) && [0, 1, 2, 3].filter(k => this.canStand(x + [12, -12, 0, 0][k], y + [0, 0, 12, -12][k])).length >= 2;
  for (let r = 0; r < this.space.W.COLS * 2; r++) for (let k = 0, n = Math.max(1, r * 6); k < n; k++) {
    const a = k / n * 2 * Math.PI, x = (tx + Math.cos(a) * r * 0.5) * V, y = (ty + Math.sin(a) * r * 0.5) * V;
    if (!ok(x, y)) continue;
    this.x = x; this.y = y; this.z = this.floor(x, y, this.space.surfaceAt(x, y) + CAT.step).z;
    this.vx = this.vy = this.vz = 0; this.onGround = true; this.eyeZ = this.z + CAT.eye; this.safe = [x, y, this.z];
    return true;
  }
  return false;
};
CatBody.prototype.tryMove = function (x, y) {
  const S = this.space;
  if (x < V / 2 || y < V / 2 || x > S.X - V / 2 || y > S.Y - V / 2) return false;
  const g = S.groundAt(x, y), up = g - this.z;
  if (up > CAT.step) return false;
  if (this.onGround && up > 0.3) { const g0 = S.groundAt(this.x, this.y), d = Math.hypot(x - this.x, y - this.y); if (this.z - g0 < 0.5 && g - g0 > CAT.grade * d) return false; }
  const f = this.floor(x, y, this.z + CAT.step), stuck = this.blocked(this.x, this.y, this.z + CAT.step, this.z + CAT.height);
  if (!stuck && this.blocked(x, y, Math.max(f.z, this.z + (this.onGround ? CAT.step : 0)) + 0.01, Math.max(f.z, this.z) + CAT.height)) return false;
  if (this.onGround && f.wet && f.z > this.z - CAT.step) return false; // no cat walks into water
  this.x = x; this.y = y;
  if (f.z > this.z) this.z = f.z;
  return true;
};
/** input: { fwd, side: -1..1, run, jump: booleans } */
CatBody.prototype.update = function (dt, input) {
  dt = Math.min(dt, 0.1);
  const n = Math.hypot(input.fwd, input.side), k = (input.run ? CAT.run : CAT.walk) / Math.max(1, n), c = Math.cos(this.heading), s = Math.sin(this.heading);
  const wx = (c * input.fwd - s * input.side) * k, wy = (s * input.fwd + c * input.side) * k, ease = 1 - Math.exp(-dt * (this.onGround ? 14 : 9));
  this.vx += (wx - this.vx) * ease; this.vy += (wy - this.vy) * ease;
  if (input.jump && this.onGround) { this.vz = CAT.jump; this.onGround = false; }
  const steps = Math.max(1, Math.ceil(Math.max(Math.hypot(this.vx, this.vy), Math.abs(this.vz) + CAT.gravity * dt) * dt / 2)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const dx = this.vx * h, dy = this.vy * h, x0 = this.x, y0 = this.y;
    if (Math.abs(dx) + Math.abs(dy) > 1e-4 && !this.tryMove(this.x + dx, this.y + dy)) {
      if (!this.tryMove(this.x + dx, this.y)) this.vx = 0;
      if (!this.tryMove(this.x, this.y + dy)) this.vy = 0;
    }
    const moved = Math.hypot(this.x - x0, this.y - y0);
    if (this.onGround) {
      this.stride += moved;
      const f = this.floor(this.x, this.y, this.z + CAT.step);
      if (f.z >= this.z - CAT.step && !f.wet) this.z = f.z; else { this.onGround = false; this.vz = 0; }
    } else {
      this.vz -= CAT.gravity * h;
      const to = this.z + this.vz * h;
      if (this.vz > 0) { if (this.blocked(this.x, this.y, this.z + CAT.height, to + CAT.height)) this.vz = 0; else this.z = to; }
      else {
        const f = this.floor(this.x, this.y, this.z + 0.5);
        if (to > f.z) this.z = to;
        else if (f.wet) { [this.x, this.y, this.z] = this.safe; this.vx = this.vy = this.vz = 0; this.onGround = true; this.eyeZ = this.z + CAT.eye; this.splash++; break; }
        else { this.z = f.z; this.vz = 0; this.onGround = true; }
      }
    }
  }
  if (this.onGround && !this.space.wetAt(this.x, this.y)) this.safe = [this.x, this.y, this.z];
  const e = this.z + CAT.eye; this.eyeZ += (e - this.eyeZ) * (this.onGround ? 1 - Math.exp(-dt * 16) : 1 - Math.exp(-dt * 40));
};
/** Turn by mouse or finger movement, in radians. */
CatBody.prototype.look = function (dh, dp) {
  this.heading = (this.heading + dh) % (2 * Math.PI);
  this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dp));
};

// ================================================================= voxels -> quads
// Every visible voxel side, with equal neighbours merged into larger rectangles. Positions are in 1/96 voxel, each
// rectangle a hair larger than it should be, which hides the pinholes between rectangles of different sizes.
const FIX = 96; // 16-bit positions: models up to 341 voxels (21 tiles) long
/** Returns { n, pos: Int16Array (x, y, z, side per vertex), col: Uint32Array (per vertex) }. side: 0 -x, 1 +x, 2 -y, 3 +y, 4 -z, 5 +z. */
function meshVolume(vol, glow) {
  const { w, l, n, col } = vol, dim = [w, l, n], mul = [1, w, w * l];
  let pos = new Int16Array(16 * 1024), cols = new Uint32Array(4 * 1024), q = 0;
  for (let side = 0; side < 6; side++) {
    const a = side >> 1, u = a === 0 ? 1 : 0, v = a === 2 ? 1 : 2, dir = side & 1 ? 1 : -1, U = dim[u], Vn = dim[v], mask = new Uint32Array(U * Vn);
    for (let d = 0; d < dim[a]; d++) {
      if (side === 4 && d === 0) continue; // nobody looks at a thing from under the ground
      const edge = d + dir < 0 || d + dir >= dim[a]; let any = false;
      for (let j = 0; j < Vn; j++) for (let i = 0; i < U; i++) {
        const p = d * mul[a] + i * mul[u] + j * mul[v], c = col[p], show = c && (edge || !col[p + dir * mul[a]]) ? c : 0;
        mask[j * U + i] = show; if (show) any = true;
      }
      if (!any) continue;
      for (let j = 0; j < Vn; j++) for (let i = 0; i < U;) {
        const c = mask[j * U + i]; if (!c) { i++; continue; }
        let iw = 1, jh = 1; while (i + iw < U && mask[j * U + i + iw] === c) iw++;
        grow: for (; j + jh < Vn; jh++) for (let k = 0; k < iw; k++) if (mask[(j + jh) * U + i + k] !== c) break grow;
        for (let y = 0; y < jh; y++) mask.fill(0, (j + y) * U + i, (j + y) * U + i + iw);
        if ((q + 1) * 16 > pos.length) { const p2 = new Int16Array(pos.length * 2), c2 = new Uint32Array(cols.length * 2); p2.set(pos); c2.set(cols); pos = p2; cols = c2; }
        const at = (d + (dir > 0 ? 1 : 0)) * FIX, u0 = i * FIX - 1, u1 = (i + iw) * FIX + 1, v0 = j * FIX - 1, v1 = (j + jh) * FIX + 1;
        const out = glow ? (c & 0xFFFFFF) | (glow(c) << 24) : (c & 0xFFFFFF);
        for (let k = 0; k < 4; k++) {
          const o = (q * 4 + k) * 4, e = [0, 0, 0]; e[a] = at; e[u] = k === 1 || k === 2 ? u1 : u0; e[v] = k >= 2 ? v1 : v0;
          pos[o] = e[0]; pos[o + 1] = e[1]; pos[o + 2] = e[2]; pos[o + 3] = side; cols[q * 4 + k] = out >>> 0;
        }
        q++; i += iw;
      }
    }
  }
  return { n: q, pos: pos.slice(0, q * 16), col: cols.slice(0, q * 4) };
}
/** The same model from 2x2x2 blocks of voxels, for seeing it from further away. Keeps its size: vpt is halved too. */
function halveVolume(vol) {
  const { w, l, n, col } = vol, W = Math.ceil(w / 2), L = Math.ceil(l / 2), N = Math.ceil(n / 2), out = new Uint32Array(W * L * N);
  for (let z = 0; z < N; z++) for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, k = 0;
    for (let c = 0; c < 8; c++) {
      const X = x * 2 + (c & 1), Y = y * 2 + ((c >> 1) & 1), Z = z * 2 + (c >> 2); if (X >= w || Y >= l || Z >= n) continue;
      const v = col[(Z * l + Y) * w + X]; if (v) { r += v & 255; g += (v >>> 8) & 255; b += (v >>> 16) & 255; k++; }
    }
    if (k >= 2) out[(z * L + y) * W + x] = ST.pack(r / k, g / k, b / k);
  }
  // an odd size is rounded up: ox and oy are where the old centre lies in the new volume
  return { w: W, l: L, n: N, vpt: (vol.vpt || V) / 2, col: out, ox: (vol.ox != null ? vol.ox : w / 2) / 2, oy: (vol.oy != null ? vol.oy : l / 2) / 2 };
}

ST.CAT = CAT; ST.VoxelSpace = VoxelSpace; ST.CatBody = CatBody; ST.meshVolume = meshVolume; ST.halveVolume = halveVolume; ST.MESH_FIX = FIX;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
