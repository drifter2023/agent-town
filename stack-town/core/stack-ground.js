/* Stack Town ground texel painter. No DOM.
 *
 * Paints every Kamakura ground tile kind at fractional coordinates (fu, fv) in [0, 1),
 * matching maps/scripts/diorama-runtime.js colours and markings across all zoom levels.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});
const { abgr, shade, mix, hash } = ST;

const C_ROAD_DASH = abgr('#FFF1BE');
const C_ROAD_EDGE = abgr('#F4F0E6');
const C_CROSS = abgr('#F8F6EE');
const C_WHITE = abgr('#FFFFFF');
const C_FOAM = abgr('#EAF9FC');
const C_WF_LIGHT = abgr('#BDE8F4');
const C_TIE = abgr('#9A6E4C');
const C_RAIL_DK = abgr('#4E5361');
const C_RAIL_HI = abgr('#D5DBE4');
const C_XING = abgr('#A6917C');
const C_STEP = abgr('#D9D2C4');
const C_STEP_RIM = abgr('#B4AC9E');
const C_STAIR_SH = abgr('#B7B0A4');
const C_STAIR_HI = abgr('#F7F3EA');
const C_FURROW = abgr('#96693F');
const C_CROP_A = abgr('#6CC05F');
const C_CROP_B = abgr('#8FCB5E');
const C_PADDY_A = abgr('#6DB457');
const C_PADDY_B = abgr('#86C768');
const C_GRASS_TUFT = abgr('#7DBE5C');
const C_MOSS_TUFT = abgr('#6F9F4C');
const C_FOREST_TUFT = abgr('#5A9A50');
const C_SAND_DOT = abgr('#DCC489');
const C_SHELL_A = abgr('#F7B5CB');
const C_GRAVEL_DOT = abgr('#CDBF9F');
const C_DIRT_DOT = abgr('#A9804F');
const C_TRACK_DOT = abgr('#BE9A6C');
const C_WALL_A = abgr('#A79F94');
const C_WALL_B = abgr('#C4BCAE');
const C_WALL_TOP = abgr('#E8E2D6');
const C_WALL_MOSS = abgr('#6EA050');
const C_SAKURA_A = abgr('#FBD3E0');
const C_SAKURA_B = abgr('#F6B7CC');
const C_MAPLE_A = abgr('#EE9A48');
const C_MAPLE_B = abgr('#D9583F');
const C_FLOWER_W = abgr('#FFFFFF');
const C_FLOWER_Y = abgr('#FBE38E');
const C_FLOWER_P = abgr('#F7A8C4');
const C_FLOWER_L = abgr('#B79BE8');
const C_PROM_DOT = abgr('#E2785A');

const CN_DY = [0, -1, -1, 1, 1];

function paintRail(base, kind, fu, fv, T) {
  let c = base;
  const eps = Math.max(0.055, 0.7 / T);
  const drawTrack = (t, v, ties) => {
    if (ties && v > 0.18 && v < 0.82) {
      const f = (t * 5) % 1;
      if (f > 0.35 && f < 0.65) c = C_TIE;
    }
    const d1 = Math.abs(v - 0.34), d2 = Math.abs(v - 0.66);
    if (d1 < eps * 0.65 || d2 < eps * 0.65) c = C_RAIL_HI;
    else if (d1 < eps * 1.4 || d2 < eps * 1.4) c = C_RAIL_DK;
  };
  if (kind === 'rail-x') drawTrack(fu, fv, true);
  else if (kind === 'rail-y') drawTrack(fv, fu, true);
  else if (kind === 'rail-z') { drawTrack(fu, fv, true); drawTrack(fv, fu, false); }
  else if (kind === 'xing') {
    if (fv > 0.12 && fv < 0.88) c = C_XING;
    drawTrack(fu, fv, false);
  } else if (kind === 'xing-y') {
    if (fu > 0.12 && fu < 0.88) c = C_XING;
    drawTrack(fv, fu, false);
  } else {
    // quarter-circle arcs: rail-ne centres at (1, 0), rail-nw centres at (0, 0)
    const cx = kind === 'rail-ne' ? 1 - fu : fu;
    const cy = fv;
    const r = Math.hypot(cx, cy);
    const v = 1 - r;
    const ang = Math.atan2(cy, cx) / (Math.PI / 2);
    if (v > 0.18 && v < 0.82) {
      const f = (ang * 7) % 1;
      if (f > 0.35 && f < 0.65) c = C_TIE;
    }
    const d1 = Math.abs(v - 0.34), d2 = Math.abs(v - 0.66);
    if (d1 < eps * 0.65 || d2 < eps * 0.65) c = C_RAIL_HI;
    else if (d1 < eps * 1.4 || d2 < eps * 1.4) c = C_RAIL_DK;
  }
  return c;
}

function paintWater(G, i, x, y, fu, fv, T, base) {
  const W = G.W, VC = G.C + 1, o = y * VC + x;
  const a = W.H[o], b = W.H[o + 1], d = W.H[o + VC], e = W.H[o + VC + 1];
  const drop = a + b - d - e;
  if (drop > 12) {
    const lane = ((fu * 7) | 0);
    const f = (fu * 7) % 1;
    if (f > 0.25 && f < 0.72) return lane % 2 ? C_WHITE : C_WF_LIGHT;
    if (fv > 0.84) return C_FOAM;
    return base;
  }
  const m = G.landMask[i], edge = Math.max(0.08, 1.1 / T);
  if (((m & 1) && fv < edge) || ((m & 2) && fu > 1 - edge) || ((m & 4) && fv > 1 - edge) || ((m & 8) && fu < edge)) {
    return mix(base, C_WHITE, 0.78);
  }
  if (T < 4) return base;
  const reg = W.REG[i], R = W.RG;
  const wd = W.WD ? W.WD[i] : 5;
  if (R && reg === R.SEA) {
    const band = wd + Math.sin(x * 0.21) * 0.6 + (hash(x >> 2, y >> 2, 12) - 0.5) * 0.8;
    for (const [q, al] of [[2.1, 0.8], [4.4, 0.55], [7.2, 0.35]]) {
      if (Math.abs(band - q) < 0.45 && hash(x >> 2, q * 10 | 0, 13) > 0.32) {
        const arcY = 0.5 - Math.sin(fu * Math.PI) * 0.16;
        if (Math.abs(fv - arcY) < Math.max(0.06, 0.8 / T)) return mix(base, C_WHITE, al);
      }
    }
    const h = hash(x, y, 41), g = hash(x, y, 42);
    if (h < 0.16) {
      const cx = 0.2 + g * 0.6;
      if (Math.abs(fu - cx) < 0.16 && Math.abs(fv - 0.5 - Math.sin((fu - cx) * 20) * 0.04) < Math.max(0.05, 0.7 / T)) {
        return mix(base, C_WHITE, 0.65);
      }
    }
  } else {
    const h = hash(x, y, 41), g = hash(x, y, 42);
    const thr = R && reg === R.LAKE ? 0.22 : 0.48;
    if (h < thr) {
      const cx = 0.25 + g * 0.5;
      if (Math.abs(fu - cx) < 0.15 && Math.abs(fv - 0.5) < Math.max(0.05, 0.65 / T)) {
        return mix(base, C_WHITE, 0.65);
      }
    }
  }
  return base;
}

ST.paintGround = function paintGround(G, kind, i, x, y, fu, fv, T, base) {
  // Rounded natural borders (CUT): soft tile yields a diagonal corner to its neighbour
  const W = G.W;
  const cut = W.CUT ? W.CUT[i] : 0;
  if (cut) {
    let inside = false, diag = 1;
    if (cut === 1) { inside = fu + fv < 1; diag = Math.abs(fu + fv - 1); }
    else if (cut === 2) { inside = (1 - fu) + fv < 1; diag = Math.abs((1 - fu) + fv - 1); }
    else if (cut === 3) { inside = (1 - fu) + (1 - fv) < 1; diag = Math.abs((1 - fu) + (1 - fv) - 1); }
    else if (cut === 4) { inside = fu + (1 - fv) < 1; diag = Math.abs(fu + (1 - fv) - 1); }
    const nb = i + CN_DY[cut] * G.C;
    if (nb >= 0 && nb < G.base.length) {
      const nbWater = W.WATERK.has(W.G[nb]);
      if (nbWater && diag < Math.max(0.09, 1.1 / T)) return mix(G.base[nb], C_WHITE, 0.85);
      if (inside) return G.base[nb];
    }
  }

  // Water surfaces
  if (W.WATERK.has(W.G[i])) return paintWater(G, i, x, y, fu, fv, T, base);

  // At coarse zoom (T <= 2), skip fine sub-tile decorations except major road/rail/stairs/pitch markings
  const edge = Math.max(0.06, 0.9 / T);
  switch (kind) {
    case 'road-x':
      if (fv < edge || fv > 1 - edge) return C_ROAD_EDGE;
      if (fu > 0.18 && fu < 0.72 && Math.abs(fv - 0.5) < Math.max(0.055, 0.7 / T)) return C_ROAD_DASH;
      return base;
    case 'road-y':
      if (fu < edge || fu > 1 - edge) return C_ROAD_EDGE;
      if (fv > 0.18 && fv < 0.72 && Math.abs(fu - 0.5) < Math.max(0.055, 0.7 / T)) return C_ROAD_DASH;
      return base;
    case 'crosswalk':
      if (fv > 0.12 && fv < 0.88 && ((fu - 0.07) % 0.18 + 0.18) % 0.18 < 0.10 && fu > 0.05 && fu < 0.95) return C_CROSS;
      return base;
    case 'crosswalk-y':
      if (fu > 0.12 && fu < 0.88 && ((fv - 0.07) % 0.18 + 0.18) % 0.18 < 0.10 && fv > 0.05 && fv < 0.95) return C_CROSS;
      return base;
    case 'rail-x': case 'rail-y': case 'rail-ne': case 'rail-nw': case 'rail-z': case 'xing': case 'xing-y':
      return paintRail(base, kind, fu, fv, T);
    case 'stairs': {
      const f = (fv * 4) % 1;
      if (f < 0.18) return C_STAIR_SH;
      if (f < 0.34) return C_STAIR_HI;
      return base;
    }
    case 'stairs-x': {
      const f = (fu * 4) % 1;
      if (f < 0.18) return C_STAIR_SH;
      if (f < 0.34) return C_STAIR_HI;
      return base;
    }
    case 'pitch':
      return ((x >> 1) & 1) ? mix(base, C_WHITE, 0.12) : base;
    case 'wall': {
      const VC = G.C + 1, o = y * VC + x, H = W.H;
      const a = H[o], b = H[o + 1], d = H[o + VC], e = H[o + VC + 1];
      const ew = Math.abs(a + d - b - e) > Math.abs(a + b - d - e);
      let c = ew ? C_WALL_A : C_WALL_B;
      if (T >= 4) {
        const u = ew ? fu : fv, v = ew ? fv : fu;
        const r = (u * 4) | 0;
        const seam = Math.abs((u * 4) % 1) < 0.12 || Math.abs(((v + (r & 1 ? 0.25 : 0)) * 2) % 1) < 0.08;
        if (seam) c = shade(c, 0.8);
        const topEdge = ew ? (a + d > b + e ? fu < 0.14 : fu > 0.86) : (a + b > d + e ? fv < 0.14 : fv > 0.86);
        if (topEdge) c = C_WALL_TOP;
        else if (hash(x, y, 41) < 0.45 && Math.hypot(fu - 0.42, fv - 0.45) < 0.15) c = mix(c, C_WALL_MOSS, 0.55);
      }
      return c;
    }
  }

  if (T < 4) return base;
  const lineW = Math.max(0.05, 0.8 / T);
  const h = hash(x, y, 41), g = hash(x, y, 42);

  switch (kind) {
    case 'sidewalk':
      if (fu < lineW || fv < lineW || Math.abs(fu - 0.5) < lineW * 0.7 || Math.abs(fv - 0.5) < lineW * 0.7) return shade(base, 0.91);
      return base;
    case 'plaza': {
      const r = (fv * 4) | 0, off = (r & 1) ? 0.25 : 0.5;
      if ((fv * 4) % 1 < lineW * 2.5 || Math.abs(fu - off) < lineW) return shade(base, 0.9);
      return base;
    }
    case 'lane': case 'promenade':
      if (fv < lineW || Math.abs(fv - 0.5) < lineW || (fv < 0.5 ? Math.abs(fu - 0.25) < lineW : Math.abs(fu - 0.75) < lineW)) return shade(base, 0.9);
      if (kind === 'promenade' && (x + y) % 3 === 0 && Math.hypot(fu - 0.5, fv - 0.25) < 0.13) return mix(base, C_PROM_DOT, 0.35);
      return base;
    case 'stone':
      if (fv < lineW || Math.abs(fv - 0.5) < lineW || (fv < 0.5 ? Math.abs(fu - 0.5) < lineW : fu < lineW)) return shade(base, 0.88);
      return base;
    case 'zen':
      if (((fv * 5 + 0.5) % 1) < 0.18) return shade(base, 0.89);
      return base;
    case 'path': case 'walk':
      for (let k = 0; k < 3; k++) {
        const cx = 0.5 + (k & 1 ? 0.05 : -0.05), cy = 0.18 + k * 0.32;
        const d = Math.hypot((fu - cx) / 0.28, (fv - cy) / 0.13);
        if (d < 1) return d > 0.8 ? C_STEP_RIM : C_STEP;
      }
      return base;
    case 'path-x':
      for (let k = 0; k < 3; k++) {
        const cx = 0.18 + k * 0.32, cy = 0.5 + (k & 1 ? 0.05 : -0.05);
        const d = Math.hypot((fu - cx) / 0.13, (fv - cy) / 0.28);
        if (d < 1) return d > 0.8 ? C_STEP_RIM : C_STEP;
      }
      return base;
    case 'farmland': {
      const f = ((fv - 0.02) * 4) % 1;
      if (f > 0.35 && f < 0.62) {
        if (Math.abs(fu - 0.2) < 0.07 || Math.abs(fu - 0.5) < 0.07 || Math.abs(fu - 0.8) < 0.07) return ((y >> 1) & 1) ? C_CROP_A : C_CROP_B;
        return C_FURROW;
      }
      return base;
    }
    case 'paddy': {
      const gx = ((fu - 0.02) * 4) % 1, gy = ((fv - 0.02) * 4) % 1;
      if (Math.abs(gx - 0.5) < 0.16 && Math.abs(gy - 0.5) < 0.16) return gx < 0.5 ? C_PADDY_A : C_PADDY_B;
      return base;
    }
    case 'grass': case 'lawn': case 'moss':
      if (h < 0.32 && Math.hypot(fu - (0.2 + g * 0.6), fv - (0.25 + h)) < 0.11) return kind === 'moss' ? C_MOSS_TUFT : C_GRASS_TUFT;
      if (h > 0.94 && kind !== 'moss' && Math.hypot(fu - g, fv - 0.5) < 0.09) return g < 0.5 ? C_FLOWER_W : C_FLOWER_Y;
      return base;
    case 'meadow': {
      const n = hash(x >> 2, y >> 2, 43);
      const cA = n < 0.4 ? C_FLOWER_W : n < 0.62 ? C_FLOWER_P : C_FLOWER_L;
      const cB = n < 0.4 ? C_FLOWER_Y : n < 0.62 ? C_FLOWER_W : C_FLOWER_Y;
      for (let k = 0; k < 4; k++) {
        if (Math.hypot(fu - hash(x, y, 50 + k), fv - hash(x, y, 60 + k)) < 0.085) return (k & 1) ? cB : cA;
      }
      return base;
    }
    case 'f-sakura': case 'f-maple': {
      const cA = kind === 'f-sakura' ? C_SAKURA_A : C_MAPLE_A;
      const cB = kind === 'f-sakura' ? C_SAKURA_B : C_MAPLE_B;
      for (let k = 0; k < 4; k++) {
        if (Math.hypot(fu - hash(x, y, 50 + k), fv - hash(x, y, 60 + k)) < 0.085) return (k & 1) ? cA : cB;
      }
      return base;
    }
    case 'forest': case 'forestp': case 'f-cedar': case 'f-bamboo':
      if (h < 0.45 && Math.hypot(fu - (0.2 + g * 0.6), fv - (0.3 + h * 0.6)) < 0.11) return C_FOREST_TUFT;
      return base;
    case 'sand': case 'sandp':
      if (Math.hypot(fu - ((0.25 + g) % 1), fv - ((0.3 + h) % 1)) < 0.07 || Math.hypot(fu - ((0.7 + g) % 1), fv - ((0.55 + h) % 1)) < 0.07) return C_SAND_DOT;
      if (kind === 'sand' && Math.hypot(fu - 0.6, fv - 0.5) < 0.09) return g < 0.5 ? C_SHELL_A : C_WHITE;
      return base;
    case 'gravel':
      if (Math.hypot(fu - ((0.2 + g) % 1), fv - 0.3) < 0.07 || Math.hypot(fu - ((0.7 + g) % 1), fv - 0.7) < 0.07 || Math.hypot(fu - 0.5, fv - 0.6) < 0.07) return C_GRAVEL_DOT;
      return base;
    case 'dirt':
      if (Math.hypot(fu - 0.3, fv - 0.4) < 0.08 || Math.hypot(fu - 0.65, fv - 0.3) < 0.08 || Math.hypot(fu - 0.55, fv - 0.7) < 0.08) return C_DIRT_DOT;
      return base;
    case 'track': case 'track-x':
      if (Math.hypot(fu - 0.3, fv - 0.4) < 0.09 || Math.hypot(fu - 0.65, fv - 0.7) < 0.09) return C_TRACK_DOT;
      return base;
    case 'rock': case 'rockp': case 'alpine':
      if (h < 0.5 && Math.abs(fu - (0.3 + fv * 0.3)) < 0.05 && fv > 0.2 && fv < 0.85) return shade(base, 0.84);
      return base;
  }
  return base;
};

if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
