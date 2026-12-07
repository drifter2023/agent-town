'use strict';
/**
 * Kamakura design, part 1: the land.
 * Heights, water, forests, streets and rail on the 240x168 tile grid. Streets sit on the 3-tile lot grid so every
 * block between them is a clean rectangle that zones can fill edge to edge.
 */
const S = 3, LW = 80, LH = 56, COLS = LW * S, ROWS = LH * S, N = COLS * ROWS, VC = COLS + 1, VR = ROWS + 1;
const KN = require('../../scripts/tile-names.js');
const K = {}; KN.forEach((k, i) => { K[k] = i; });
const R = { MEADOW: 0, MOUNT: 1, LAKE: 2, RIVER: 3, SEA: 4, BEACH: 5, DESERT: 6, WOODS: 7, FARM: 8, PARK: 9, ROAD: 10, RAIL: 11, TRACK: 12 };
const I = (x, y) => y * COLS + x, V = (x, y) => y * VC + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
function noise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi); return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v); }
const fbm = (x, y, s) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 1) * .3 + noise(x * 4.3, y * 4.3, s + 2) * .15;
/** piecewise-linear profile: pts = [[pos, value], ...] */
const prof = (pts, p) => { if (p <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (p <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (p - a) / (b - a)); } return pts[pts.length - 1][1]; };

// ---------- street grid (in lots) ----------
const STREET_ROWS = [17, 23, 29, 35, 43], STREET_COLS = [14, 22, 30, 48, 63, 70], AVENUE = [39, 41], RIVER_COL = 55, TOWN = { x0: 8, x1: 70, y0: 17, y1: 43 };
const RX0 = 165, RX1 = 170; // river corridor: path, wall, water, water, wall, path
// The town climbs gently from the beach to the shrine, one step per street.
const HY = y => prof([[51, 56], [54, 44], [69, 44], [72, 32], [87, 32], [90, 20], [105, 20], [108, 8], [168, 8]], y);
const HXN = x => prof([[42, 36], [45, 12], [66, 12], [69, 0], [189, 0], [192, 12]], x), HXS = x => prof([[42, 12], [45, 0]], x);
const townH = (x, y) => HY(y) + lerp(HXN(x), HXS(x), clamp((y - 105) / 3, 0, 1));
const waterH = y => prof([[46, 56], [48, 52], [51, 34], [54, 32], [69, 32], [72, 20], [87, 20], [90, 8], [105, 8], [108, 0]], y);
// Crescent bay between two capes
const coastY = x => 143.5 + 9 * Math.pow(Math.abs(x - 122) / 96, 2.1) + (noise(x / 9, 3, 40) - .5) * 1.6 + 5 * smooth((34 - x) / 22) + 5 * smooth((x - 210) / 16);
const ISLE = { x: 62, y: 158, rx: 13, ry: 6.2 }, isleD = (x, y) => Math.hypot((x - ISLE.x) / ISLE.rx, (y - ISLE.y) / ISLE.ry) - (fbm(x / 6, y / 6, 60) - .5) * .35;
const LAKE = { x: 180, y: 29, rx: 25, ry: 11, z: 56 };
const lakeD = (x, y) => { const a = Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry), b = Math.hypot((x - 168) / 11, (y - 35) / 8); return Math.min(a, b) - (fbm(x / 9, y / 9, 50) - .5) * .42; };
const lakeIsle = (x, y) => Math.hypot((x - 186) / 4.2, (y - 27) / 2.6) < 1;

// ---------- mountains ----------
const FUJI = { x: 25, y: 20, r: 37, h: 1330 };
const RIDGES = [ // polylines of [x, y, height, half-width]
  [[52, 4, 150, 15], [72, 8, 205, 15], [92, 5, 190, 14], [108, 7, 225, 15], [124, 6, 270, 16], [142, 6, 240, 14], [160, 4, 290, 13], [178, 4, 345, 15], [197, 4, 320, 15], [216, 9, 285, 18], [232, 20, 220, 20]],
  [[232, 20, 220, 20], [230, 44, 165, 17], [232, 68, 130, 15], [229, 92, 150, 16], [231, 116, 120, 16], [226, 138, 105, 14], [221, 152, 72, 11]],
  [[4, 46, 150, 15], [6, 58, 175, 17], [8, 80, 150, 15], [5, 102, 160, 16], [10, 124, 130, 15], [17, 141, 96, 13], [25, 151, 64, 9]],
  [[84, 6, 170, 10], [86, 20, 120, 8]], [[149, 8, 190, 11], [150, 26, 130, 9], [152, 40, 64, 7]], [[205, 8, 220, 14], [213, 30, 140, 11]],
];
const KNOLLS = [[55, 41, 92, 12]]; // Genjiyama
function natural(x, y) {
  let m = 0; const wob = (fbm(x / 11, y / 11, 70) - .5);
  for (const rd of RIDGES) for (let i = 1; i < rd.length; i++) {
    const [ax, ay, ah, aw] = rd[i - 1], [bx, by, bh, bw] = rd[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy), w = lerp(aw, bw, t) * (1 + wob * .7), h = 1.45 * lerp(ah, bh, t) * (1 + (noise((ax + t * dx) / 6, (ay + t * dy) / 6, 71) - .5) * .8), q = 1 - d / w;
    if (q > 0) m = Math.max(m, h * (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) * (.8 + .4 * noise(x / 4, y / 4, 72)));
  }
  for (const [kx, ky, kh, kr] of KNOLLS) { const q = 1 - Math.hypot(x - kx, (y - ky) * 1.25) / kr; if (q > 0) m = Math.max(m, kh * smooth(q * 1.15)); }
  const fd = Math.hypot(x - FUJI.x, y - FUJI.y) / FUJI.r; if (fd < 1) { const ang = Math.atan2(y - FUJI.y, x - FUJI.x), gully = 1 + (.035 * Math.sin(ang * 9 + fd * 3) + .02 * Math.sin(ang * 17)) * smooth(fd * 3); let f = Math.pow(Math.max(0, 1 - fd * gully), 1.6) * FUJI.h * 1.16; if (fd < .1) f = Math.min(f, FUJI.h - 26 * smooth((.075 - fd) * 30) + 16 * Math.sin(ang * 5)); m = Math.max(m, f); }
  return m;
}

function buildTerrain() {
  const G = new Uint8Array(N), REG = new Uint8Array(N), H = new Float32Array(VC * VR), FIX = new Uint8Array(VC * VR), wet = new Uint8Array(N), decks = [];
  const set = (x, y, k, r) => { if (!inb(x, y)) return; if (K[k] == null) throw new Error('tile ' + k); G[I(x, y)] = K[k]; if (r != null) REG[I(x, y)] = r; };
  const fill = (k, x, y, w, h, r) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, k, r); };
  const pad = (x, y, w, h, z) => { for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) { H[V(i, j)] = typeof z === 'function' ? z(i, j) : z; FIX[V(i, j)] = 1; } };

  // --- water masks first, everything else avoids them
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = I(x, y), cx = x + .5, cy = y + .5;
    if (cy > coastY(cx) && isleD(cx, cy) > 1) wet[i] = R.SEA; else if (lakeD(cx, cy) < 1 && cy < 42 && !lakeIsle(cx, cy)) wet[i] = R.LAKE;
  }
  for (let y = 38; y < ROWS; y++) for (const x of [167, 168]) if (!wet[I(x, y)]) wet[I(x, y)] = R.RIVER;
  for (let y = 133; y < 150; y++) for (let x = 160; x < 177; x++) if (!wet[I(x, y)] && Math.abs(x + .5 - 168) < 1 + (y - 133) * .28) wet[I(x, y)] = R.RIVER; // the mouth fans out over the beach

  // --- fixed heights: town, precincts, lake, sea
  pad(24, 51, 189, 81, townH);
  for (const p of PRECINCTS) pad(p.x, p.y, p.w, p.h, p.z);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const w = wet[I(x, y)]; if (!w) continue; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = V(x + a, y + b); H[v] = w === R.SEA ? 0 : w === R.LAKE ? LAKE.z : y > 130 ? 0 : waterH(y + b); FIX[v] = 2; } }
  for (let y = 48; y <= 132; y++) for (const [x, z] of [[165, townH(165, y)], [166, townH(166, y)], [170, townH(170, y)], [171, townH(171, y)]]) if (y >= 51) { H[V(x, y)] = z; FIX[V(x, y)] = 1; }
  for (let y = 48; y <= 132; y++) for (const x of [167, 168, 169]) { H[V(x, y)] = y > 130 ? Math.min(waterH(y), 0) : waterH(y); FIX[V(x, y)] = 2; }
  // beach: slopes from the promenade down to the water
  for (let y = 132; y <= ROWS; y++) for (let x = 26; x <= 213; x++) { const v = V(x, y); if (FIX[v] === 2) continue; const yc = coastY(x); if (y <= yc + 1) { const edge = townH(x, 131); H[v] = Math.round(edge * clamp((yc - 1 - y) / (yc - 1 - 133), 0, 1) / 4) * 4; FIX[v] = 1; } }

  // --- distance to fixed ground, then let the hills rise away from it
  const D = new Float32Array(VC * VR).fill(1e6), Z = new Float32Array(VC * VR), q = [];
  for (let v = 0; v < D.length; v++) if (FIX[v]) { D[v] = 0; Z[v] = H[v]; }
  for (let pass = 0; pass < 3; pass++) {
    const rel = (v, o, c) => { if (D[o] + c < D[v]) { D[v] = D[o] + c; Z[v] = Z[o]; } };
    for (let y = 0; y < VR; y++) for (let x = 0; x < VC; x++) { const v = V(x, y); if (x) rel(v, v - 1, 1); if (y) { rel(v, v - VC, 1); if (x) rel(v, v - VC - 1, 1.414); if (x < COLS) rel(v, v - VC + 1, 1.414); } }
    for (let y = VR - 1; y >= 0; y--) for (let x = VC - 1; x >= 0; x--) { const v = V(x, y); if (x < COLS) rel(v, v + 1, 1); if (y < ROWS) { rel(v, v + VC, 1); if (x) rel(v, v + VC - 1, 1.414); if (x < COLS) rel(v, v + VC + 1, 1.414); } }
  }
  for (let it = 0; it < 80; it++) for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) { const v = V(x, y); if (!FIX[v]) Z[v] = (Z[v - 1] + Z[v + 1] + Z[v - VC] + Z[v + VC]) / 4; } // no jumps between neighbouring pads
  const raw = new Float32Array(H);
  for (let y = 0; y < VR; y++) for (let x = 0; x < VC; x++) { const v = V(x, y); if (FIX[v]) continue; const isl = isleD(x, y), cape = y > 131 && isl > 1.2, n = isl < 1.2 ? 62 * smooth((1.02 - isl) * 1.5) * (1 - .0 * x) : natural(x, y), base = lerp(Z[v], Math.max(Z[v], 10), smooth(D[v] / 6)); raw[v] = base * (1 - .5 * smooth(n / 400)) + (cape ? n * smooth(D[v] / 3.2) : Math.min(n * smooth(D[v] / 7), 9 * D[v] + 1.9 * D[v] * D[v])); }
  // relax free vertices near fixed ones so there are no seams, then quantize to 4 px
  for (let it = 0; it < 6; it++) for (let y = 0; y < VR; y++) for (let x = 0; x < VC; x++) { const v = V(x, y); if (FIX[v] || D[v] > 5) continue; let s = 0, n = 0; if (x) { s += raw[v - 1]; n++; } if (x < COLS) { s += raw[v + 1]; n++; } if (y) { s += raw[v - VC]; n++; } if (y < ROWS) { s += raw[v + VC]; n++; } raw[v] = raw[v] * .5 + s / n * .5; }
  for (let v = 0; v < H.length; v++) H[v] = Math.round((FIX[v] ? H[v] : raw[v]) / 4) * 4;
  const hAt = (x, y) => H[V(x, y)], mean = (x, y) => (hAt(x, y) + hAt(x + 1, y) + hAt(x, y + 1) + hAt(x + 1, y + 1)) / 4;
  const slope = (x, y) => Math.max(hAt(x, y), hAt(x + 1, y), hAt(x, y + 1), hAt(x + 1, y + 1)) - Math.min(hAt(x, y), hAt(x + 1, y), hAt(x, y + 1), hAt(x + 1, y + 1));

  // --- natural ground cover in large coherent drifts
  const near = (x, y, cx, cy, r, s) => Math.hypot(x - cx, y - cy) < r * (.78 + .5 * fbm(x / 7, y / 7, s));
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = I(x, y), w = wet[i], fixed = FIX[V(x, y)] && FIX[V(x + 1, y)] && FIX[V(x, y + 1)] && FIX[V(x + 1, y + 1)];
    if (w) { const dep = (y + .5) - coastY(x + .5); set(x, y, w === R.SEA ? (dep < 5.5 + noise(x / 6, y / 6, 9) * 3 ? 'shallow' : 'deep') : w === R.LAKE ? 'lake' : 'water', w); continue; }
    const z = mean(x, y), st = slope(x, y), d = D[V(x, y)], fj = Math.hypot(x - FUJI.x, y - FUJI.y);
    if (y >= 132 && x >= 24 && x <= 212 && y <= coastY(x + .5) + 1 && z <= 12 && isleD(x, y) > 1.1) { set(x, y, hash(x, y, 8) < .1 ? 'sand' : 'sandp', R.BEACH); continue; }
    if (fixed) { set(x, y, hash(x, y, 1) < .1 ? 'meadow' : 'grass', R.MEADOW); continue; }
    if (fj < FUJI.r * .86 && z > 150) {
      const ang = Math.atan2(y - FUJI.y, x - FUJI.x), streak = noise(ang * 5 + 40, z / 420, 80), line = 820 - 330 * streak * streak + (noise(x / 3, y / 3, 79) - .5) * 60, tl = 300 + (fbm(x / 5, y / 5, 81) - .5) * 130;
      if (z > line) set(x, y, 'snow', R.MOUNT); else if (z > tl) set(x, y, z > 430 ? 'rockp' : 'alpine', R.MOUNT); else set(x, y, 'f-cedar', R.WOODS); continue;
    }
    if (z > 330 + (fbm(x / 4, y / 4, 82) - .5) * 120 && y < 30) { set(x, y, st > 44 ? 'rock' : fbm(x / 5, y / 5, 83) > .52 ? 'rockp' : 'alpine', R.MOUNT); continue; }
    if (st > 56 || (y > 132 && st > 26)) { set(x, y, 'rockp', R.MOUNT); continue; }
    const edge = d + (fbm(x / 5, y / 5, 84) - .5) * 5;
    if (edge < 2.1) { set(x, y, hash(x, y, 2) < .3 ? 'meadow' : 'grass', R.MEADOW); continue; }
    let f = 'forest'; const patch = fbm(x / 15, y / 15, 85);
    if (patch > .56 || z > 230) f = 'f-cedar'; else if (patch < .37) f = 'forestp';
    if (near(x, y, 56, 41, 14, 86) || near(x, y, 157, 20, 10, 86) || near(x, y, 204, 22, 9, 87)) f = 'f-sakura';
    if (near(x, y, 219, 79, 15, 88) || near(x, y, 79, 27, 12, 88) || near(x, y, 183, 15, 12, 89) || near(x, y, 14, 98, 10, 87)) f = 'f-maple';
    if (near(x, y, 216, 58, 13, 90) || near(x, y, 17, 66, 10, 90)) f = 'f-bamboo';
    set(x, y, f, R.WOODS);
  }
  // natural shore meadow around the lake so the water reads clearly
  for (let y = 12; y < 50; y++) for (let x = 145; x < 215; x++) { const i = I(x, y); if (!wet[i] && REG[i] === R.WOODS) { let n = 9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (inb(x + a, y + b) && wet[I(x + a, y + b)] === R.LAKE) n = Math.min(n, Math.hypot(a, b)); if (n < 1.6 && mean(x, y) < 74) set(x, y, 'meadow', R.MEADOW); } }

  // rocky shore on the capes, and no stray single rocks inside the woods
  const nb = (x, y, f) => { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && inb(x + a, y + b) && f(I(x + a, y + b))) n++; return n; };
  for (let y = 131; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x < 30 || x > 211) && !wet[I(x, y)] && REG[I(x, y)] !== R.BEACH && nb(x, y, i => wet[i] === R.SEA)) set(x, y, 'rockp', R.MOUNT);
  for (let p = 0; p < 3; p++) for (let y = 30; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (REG[I(x, y)] === R.MOUNT && G[I(x, y)] === K.rockp && Math.hypot(x - FUJI.x, y - FUJI.y) > 36 && nb(x, y, i => REG[i] === R.MOUNT || wet[i]) < 4) set(x, y, 'f-cedar', R.WOODS);

  // --- streets: one lot wide, sidewalk / road / sidewalk
  const inTown = (x, y) => x >= 24 && x < 213 && y >= 51 && y < 132;
  const colRange = c => (c === 70 ? [17, 43] : c === 14 ? [17, 43] : [17, 43]);
  for (const r of STREET_ROWS) { const y = r * S; for (let x = 24; x < 213; x++) for (let j = 0; j < 3; j++) set(x, y + j, j === 1 ? 'road-x' : 'sidewalk', R.ROAD); }
  for (const c of STREET_COLS) { const x = c * S, [a, b] = colRange(c); for (let y = a * S; y < (b + 1) * S; y++) for (let j = 0; j < 3; j++) { const k = KN[G[I(x + j, y)]]; if (j === 1) set(x + 1, y, STREET_ROWS.includes(Math.floor(y / S)) && y % 3 === 1 ? 'junction' : 'road-y', R.ROAD); else if (k !== 'road-x') set(x + j, y, 'sidewalk', R.ROAD); } }
  // Wakamiya-oji: two lanes with the raised cherry walk (dankazura) between them
  for (let y = 51; y < 132; y++) { const row = STREET_ROWS.includes(Math.floor(y / S)), m = y % 3; const ks = ['sidewalk', 'road-y', 'lawn', 'gravel', 'stone', 'gravel', 'lawn', 'road-y', 'sidewalk']; for (let j = 0; j < 9; j++) { const x = 117 + j; if (row && m === 1) set(x, y, j === 1 || j === 7 ? 'junction' : 'road-x', R.ROAD); else if (row && j >= 2 && j <= 6) set(x, y, 'sidewalk', R.ROAD); else set(x, y, ks[j], R.ROAD); } }
  // crosswalks on the arms of every junction
  for (const r of STREET_ROWS) for (const x of STREET_COLS.map(c => c * S + 1).concat([118, 124])) { const y = r * S + 1; if (r !== 43) set(x, y + 1, 'crosswalk', R.ROAD); if (r !== 17) set(x, y - 1, 'crosswalk', R.ROAD); if (x > 25) set(x - 1, y, 'crosswalk-y', R.ROAD); if (x < 211) set(x + 1, y, 'crosswalk-y', R.ROAD); }

  // --- river banks, riverside paths and bridges
  for (let y = 54; y < 132; y++) { const row = STREET_ROWS.includes(Math.floor(y / S)), jr = y >= 90 && y < 93; if (!row && !jr) { set(165, y, 'promenade', R.TRACK); set(170, y, 'promenade', R.TRACK); } for (const x of [166, 169]) set(x, y, 'wall', R.RIVER); for (const x of [167, 168]) set(x, y, 'water', R.RIVER); }
  for (const x of [166, 169]) for (let y = 51; y < 54; y++) set(x, y, 'wall', R.RIVER);
  const span = (x0, y, n, kind, hump, ax) => { for (let i = 0; i < n; i++) { const z = ax === 'y' ? townH(x0, 0) : townH(x0 - 1, y + .5), f = t => z + hump * Math.sin(Math.PI * t), ax2 = ax || 'x'; decks.push({ x: ax2 === 'x' ? x0 + i : x0, y: ax2 === 'x' ? y : y + i, kind, ax: ax2, z0: f(i / n), z1: f((i + 1) / n) }); } };
  for (const r of STREET_ROWS) for (let j = 0; j < 3; j++) { const y = r * S + j; for (let x = 166; x < 170; x++) set(x, y, 'bridge', R.ROAD); for (let i = 0; i < 4; i++) { const z = t => townH(160, y) + (townH(160, y + 1) - townH(160, y)) / 2 + 5 * Math.sin(Math.PI * t); decks.push({ x: 166 + i, y, kind: j === 1 ? 'road' : 'walk', ax: 'x', z0: z(i / 4), z1: z((i + 1) / 4), ed: j === 0 ? 'n' : j === 2 ? 's' : '' }); } }

  // --- rail. JR: tunnel in the north hills, past the station, then east. Enoden: station, south, then west to the cape tunnel.
  const rail = (x, y, k) => { const c = KN[G[I(x, y)]]; const road = /^(road|junction|crosswalk|sidewalk|stone|gravel|lawn)/.test(c) && REG[I(x, y)] === R.ROAD; set(x, y, road ? (k === 'rail-y' ? 'xing-y' : k === 'rail-x' ? 'xing' : k) : k, R.RAIL); };
  const bed = (x, y) => { if (REG[I(x, y)] !== R.ROAD) set(x, y, 'gravel', R.RAIL); };
  for (let y = 27; y <= 108; y++) for (let x = 93; x <= 95; x++) bed(x, y);
  for (let x = 96; x < 213; x++) for (let y = 90; y <= 92; y++) if (x < 166 || x > 169) bed(x, y);
  for (let x = 24; x <= 95; x++) for (let y = 108; y <= 110; y++) bed(x, y);
  for (let y = 27; y < 92; y++) rail(93, y, 'rail-y'); for (let y = 27; y < 90; y++) rail(95, y, 'rail-y'); set(93, 92, 'rail-ne', R.RAIL); set(95, 90, 'rail-ne', R.RAIL);
  for (let x = 94; x < 213; x++) if (x < 166 || x > 169) rail(x, 92, 'rail-x'); for (let x = 96; x < 213; x++) if (x < 166 || x > 169) rail(x, 90, 'rail-x');
  for (let y = 60; y < 109; y++) rail(94, y, 'rail-y'); set(94, 92, 'rail-z', R.RAIL); set(94, 109, 'rail-nw', R.RAIL); for (let x = 24; x < 94; x++) rail(x, 109, 'rail-x');
  for (let j = 90; j <= 92; j++) for (let i = 0; i < 4; i++) { set(166 + i, j, 'bridge', R.RAIL); decks.push({ x: 166 + i, y: j, kind: j === 91 ? 'walk' : 'rail', ax: 'x', z0: 20, z1: 20, ed: j === 90 ? 'n' : j === 92 ? 's' : '' }); }

  return { S, LW, LH, COLS, ROWS, N, KN, K, R, I, V, inb, G, REG, H, FIX, D, wet, decks, set, fill, hAt, mean, slope, hash, noise, fbm, smooth, clamp, coastY, townH, isleD, lakeD, ISLE, LAKE, FUJI, STREET_ROWS, STREET_COLS };
}

// Level ground (or stepped terraces) outside the street grid: x, y, w, h in tiles, z = height or function
const PRECINCTS = [
  { id: 'hachimangu', x: 99, y: 22, w: 45, h: 29, z: (x, y) => y <= 30 ? 104 : y >= 34 ? 56 : x >= 118 && x <= 125 ? 104 - (y - 30) * 12 : 104 },
  { id: 'jufukuji', x: 72, y: 33, w: 18, h: 18, z: (x, y) => y <= 41 ? 80 : y >= 44 ? 56 : 80 - (y - 41) * 8 },
  { id: 'sasuke', x: 31, y: 38, w: 6, h: 13, z: (x, y) => 148 - Math.max(0, y - 44) * 8 },
  { id: 'lakepark', x: 171, y: 43, w: 21, h: 8, z: 56 },
  { id: 'camp', x: 198, y: 39, w: 12, h: 12, z: (x, y) => 64 - Math.max(0, y - 47) * 2 },
  { id: 'railcut', x: 92, y: 26, w: 5, h: 25, z: 56 },
];

module.exports = { buildTerrain, PRECINCTS, COLS, ROWS };
