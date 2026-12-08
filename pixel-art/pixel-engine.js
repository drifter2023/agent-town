// Agent Town 8-bit Pixel-Art Rendering Engine (PixelCtx + Solution D Citizens)
// Implements the Canvas 2D subset used by kitcore.js & zone-elements.js directly onto an
// integer pixel buffer with zero anti-aliasing, authentic NES 54-color 2C02 palette,
// 2x2 Bayer dithering, pixel-perfect 1px outlines, 3x5 isometric bitmap font, and the
// locked Solution D (Smart Hybrid + Tinted Sel-Out) 8-bit citizen figurine pipeline.
// Zero DOM dependencies outside blitTo() / toDataURL() — runs identically in browser and Node vm.
(function (global) {
'use strict';

// ---------- Curated 8-bit Palettes ----------
const PALETTES = {
  nes: {
    id: 'nes',
    name: 'NES / Famicom',
    nameZh: 'NES / 红白机 (54色)',
    desc: 'Authentic 2C02 PPU 8-bit hardware palette',
    descZh: '经典红白机 2C02 硬件 54 色调色板',
    ink: '#0F0F0F',
    colors: [
      '#0F0F0F', '#545454', '#989698', '#ECEEEC',
      '#001E74', '#081090', '#300088', '#440064', '#5C0030', '#540400', '#3C1800', '#202A00', '#083A00', '#004000', '#003C00', '#00323C',
      '#0044AB', '#1D2CE0', '#5812D4', '#8800B0', '#A80064', '#A81010', '#882C00', '#5C4800', '#286200', '#006E00', '#006A14', '#005A5C',
      '#3C8CFF', '#5C70FF', '#985CFF', '#D44CFF', '#F84CB0', '#FC5854', '#E87414', '#B89000', '#74AC00', '#38B818', '#1CB45C', '#1CA4A8',
      '#A8CCFF', '#B8B8FF', '#D8B8FF', '#F4B4FF', '#FCB4DC', '#FCB8B4', '#FCC898', '#E8D888', '#C4E488', '#A4EC98', '#98ECA8', '#98E4DC',
      '#787878', '#BCBCBC',
    ],
    mono: ['#0F0F0F', '#545454', '#989698', '#ECEEEC'],
  },
  cozy36: {
    id: 'cozy36',
    name: 'Cozy 8-bit',
    nameZh: '温暖 8-bit (36色)',
    desc: 'Preserves Agent Town pastel warmth in 36 cohesive retro colors',
    descZh: '保留小镇粉彩气质的 36 色温暖复古色板',
    ink: '#281E33',
    colors: [
      // Ink & Neutrals (6)
      '#281E33', '#4A4259', '#78738A', '#B3AEC0', '#E6DFD1', '#FFFBF2',
      // Greens (5)
      '#2F5E3F', '#4E8A54', '#72B85B', '#A3DA7E', '#D3ED9E',
      // Blues & Water (5)
      '#2E467A', '#4876B8', '#6EB5E5', '#9CDCF0', '#D6F3FA',
      // Reds, Corals & Pinks (6)
      '#8F2D33', '#CF4B46', '#EE7261', '#F28FB0', '#FAC2D4', '#F5D8CC',
      // Wood, Earth & Skin (7)
      '#593626', '#8A5636', '#BA7D4B', '#D9A26A', '#F2C699', '#FBE2C6', '#F5E5B8',
      // Yellows & Golds (4)
      '#C48629', '#F2BD42', '#FCE37E', '#FFF4C4',
      // Purples & Lilacs (3)
      '#5A4485', '#8F70C2', '#D9C7F2',
    ],
    mono: ['#281E33', '#665E73', '#AEA8B8', '#F0EDF5'],
  },
  pico8: {
    id: 'pico8',
    name: 'PICO-8',
    nameZh: 'PICO-8 (16色)',
    desc: 'Bold, high-contrast 16-color fantasy console palette',
    descZh: '高对比、块感十足的 16 色复古幻想主机色板',
    ink: '#1D2B53',
    chromaBoost: 1.55,
    colors: [
      '#000000', '#1D2B53', '#7E2553', '#008751',
      '#AB5236', '#5F574F', '#C2C3C7', '#FFF1E8',
      '#FF004D', '#FFA300', '#FFEC27', '#00E436',
      '#29ADFF', '#83769C', '#FF77A8', '#FFCCAA',
    ],
    mono: ['#000000', '#5F574F', '#C2C3C7', '#FFF1E8'],
  },
  gb: {
    id: 'gb',
    name: 'Game Boy DMG',
    nameZh: 'Game Boy (4色)',
    desc: 'Iconic 4-shade olive handheld palette with dithering',
    descZh: '经典 4 阶豆绿掌机色板 + 点阵抖动',
    ink: '#0F380F',
    colors: ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'],
    mono: ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'],
    forceLuma: true,
  },
};

const DENSITIES = [
  { id: '32x16', scale: 0.5,   tileW: 32, tileH: 16, name: '32×16 px/tile', nameZh: '32×16 像素/格 (精细 8-bit)' },
  { id: '24x12', scale: 0.375, tileW: 24, tileH: 12, name: '24×12 px/tile', nameZh: '24×12 像素/格 (经典 8-bit)' },
  { id: '16x8',  scale: 0.25,  tileW: 16, tileH: 8,  name: '16×8 px/tile',  nameZh: '16×8 像素/格 (粗颗粒复古)' },
];

// Locked NES human skin calibration (prevents SKIN.Light #FBE0CB from mapping to pale gray #ECEEEC)
const NES_SKIN = {
  Light: { base: '#FCB8B4', hi: '#FCC898', shd: '#E87414' },
  Warm:  { base: '#FCC898', hi: '#E8D888', shd: '#E87414' },
  Tan:   { base: '#E87414', hi: '#FCC898', shd: '#882C00' },
  Deep:  { base: '#882C00', hi: '#E87414', shd: '#540400' },
};

const NES_SKIN_OVERRIDE = {
  '#FBE0CB': '#FCB8B4',
  '#F2C9A5': '#FCC898',
  '#D9A177': '#E87414',
  '#A8714E': '#882C00',
};

// Warm NES fur calibration so Bear/Deer/Capybara/Owl stay rich brown & Sheep/Cream stay warm cream
const NES_FUR_OVERRIDE = {
  '#A9744B': '#882C00',
  '#7A5238': '#5C4800',
  '#F6E3C5': '#FCC898',
};

// Fallback tables when a standalone page (e.g. block-close-up) omits AGE / OFT / SPECIES
const FALLBACK_AGE = { Adult: { s: 1, h: 1 }, Kid: { s: 0.76, h: 1.18 }, Elder: { s: 0.93, h: 1 } };
const FALLBACK_SKIN = { Light: '#FBE0CB', Warm: '#F2C9A5', Tan: '#D9A177', Deep: '#A8714E' };
const FALLBACK_HAIRCOL = { Black: '#2E2633', Brown: '#7A4A2E', Chestnut: '#A0522D', Blonde: '#E8C46A', Pink: '#F28BB0', 'Blue-gray': '#6F86A8', White: '#ECE8F2' };
const FALLBACK_OUTCOL = { Coral: '#F2836B', Mint: '#6CC9A0', Sky: '#6FB3E8', Lilac: '#B59AE6', Sun: '#F7CF5A', Navy: '#3D4F7A', Rose: '#F28BB0', Forest: '#4E8A5C' };

// ---------- Color parsing & perceptual palette mapping ----------
const hexToRgb = h => {
  let s = (h || '#000000').trim();
  if (s[0] === '#') s = s.slice(1);
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const _colorCache = new Map();
function parseColor(str) {
  if (!str || typeof str !== 'string') return [0, 0, 0, 1];
  const cached = _colorCache.get(str);
  if (cached) return cached;
  let res = [0, 0, 0, 1];
  const s = str.trim();
  if (s[0] === '#') {
    const [r, g, b] = hexToRgb(s);
    res = [r, g, b, 1];
  } else if (s.startsWith('rgba(')) {
    const p = s.slice(5, -1).split(',').map(Number);
    res = [p[0] | 0, p[1] | 0, p[2] | 0, isFinite(p[3]) ? p[3] : 1];
  } else if (s.startsWith('rgb(')) {
    const p = s.slice(4, -1).split(',').map(Number);
    res = [p[0] | 0, p[1] | 0, p[2] | 0, 1];
  } else if (s === 'transparent') {
    res = [0, 0, 0, 0];
  }
  _colorCache.set(str, res);
  return res;
}

// Redmean perceptual color distance + optional chroma/hue fidelity for small vivid palettes
function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const rmean = (r1 + r2) >> 1;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return (((512 + rmean) * dr * dr) >> 8) + 4 * dg * dg + (((767 - rmean) * db * db) >> 8);
}

function boostChroma(r, g, b, factor) {
  if (!factor || factor === 1) return [r, g, b];
  const avg = (r + g + b) / 3;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  if (sat < 18) return [r, g, b];
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  return [clamp(avg + (r - avg) * factor), clamp(avg + (g - avg) * factor), clamp(avg + (b - avg) * factor)];
}

function darkenRgb(rgb, f) {
  return [
    Math.max(0, Math.round(rgb[0] * f)),
    Math.max(0, Math.round(rgb[1] * f)),
    Math.max(0, Math.round(rgb[2] * f)),
  ];
}

function lightenRgb(rgb, t) {
  return [
    Math.min(255, Math.round(rgb[0] + (255 - rgb[0]) * t)),
    Math.min(255, Math.round(rgb[1] + (255 - rgb[1]) * t)),
    Math.min(255, Math.round(rgb[2] + (255 - rgb[2]) * t)),
  ];
}

function rgbLuma(rgb) {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function rgbEq(a, b) {
  return !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

// Precompute RGB tables for every palette
Object.values(PALETTES).forEach(p => {
  p.rgb = p.colors.map(hexToRgb);
  p.monoRgb = p.mono.map(hexToRgb);
  p.inkRgb = hexToRgb(p.ink);
  p._cache = new Map();
  p._monoCache = new Map();
});

// 2x2 Bayer matrix thresholds (0..3)
const BAYER2 = [
  [0, 2],
  [3, 1],
];

// 4x4 Bayer matrix normalized (0..15) for 4-tone Game Boy / mono ramps
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function quantizePair(r, g, b, pal, monoMode) {
  const key = (r << 16) | (g << 8) | b;
  const cache = monoMode ? pal._monoCache : pal._cache;
  const hit = cache.get(key);
  if (hit) return hit;

  let res;
  if (monoMode || pal.forceLuma) {
    const ramp = monoMode ? pal.monoRgb : pal.rgb;
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Slight contrast lift so cozy pastels span all 4 tones cleanly
    const t = Math.max(0, Math.min(1, (luma - 0.12) / 0.82)) * (ramp.length - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(ramp.length - 1, i0 + 1);
    const frac = t - i0;
    res = { c1: ramp[i0], c2: ramp[i1], ratio: frac, isRamp: true };
  } else {
    const rgb = pal.rgb;
    const [mr, mg, mb] = pal.chromaBoost ? boostChroma(r, g, b, pal.chromaBoost) : [r, g, b];
    const srcSat = Math.max(r, g, b) - Math.min(r, g, b);
    let b1 = 0, d1 = Infinity, b2 = 0, d2 = Infinity;
    for (let i = 0; i < rgb.length; i++) {
      const [pr, pg, pb] = rgb[i];
      let d = colorDistSq(mr, mg, mb, pr, pg, pb);
      if (pal.chromaBoost && srcSat > 32) {
        const palSat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
        if (palSat < 22) d += 120000;
        if (g > r + 18 && g > b + 18 && !(pg > pr + 15 && pg > pb + 15)) d += 160000;
      } else if (pal.id === 'nes' && srcSat > 42) {
        // Prevent warm/earthy pastels (wood, forest green, navy, cream, brown) from collapsing to NES grays
        const palSat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
        if (palSat < 18) d += 32000;
      }
      if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = i; }
      else if (d < d2) { d2 = d; b2 = i; }
    }
    const c1 = rgb[b1], c2 = rgb[b2];
    const pairD = Math.sqrt(colorDistSq(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2]));
    const sqrtD1 = Math.sqrt(d1), sqrtD2 = Math.sqrt(d2);
    let ratio = 0;
    const maxPairD = pal.colors.length <= 16 ? 78 : 96;
    if (sqrtD1 > 18 && pairD > 1 && pairD < maxPairD && sqrtD2 < sqrtD1 * 1.5) {
      ratio = sqrtD1 / (sqrtD1 + sqrtD2);
      if (ratio < 0.24) ratio = 0;
      else if (ratio > 0.5) ratio = 0.5;
    }
    res = { c1, c2, ratio, isRamp: false };
  }
  cache.set(key, res);
  return res;
}

function snapRgb(rgb, pal, monoMode) {
  if (monoMode || pal.forceLuma) {
    const ramp = monoMode ? pal.monoRgb : pal.rgb;
    const luma = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    const t = Math.max(0, Math.min(1, (luma - 0.12) / 0.82)) * (ramp.length - 1);
    return ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(t)))];
  }
  const q = quantizePair(rgb[0], rgb[1], rgb[2], pal, false);
  return q.c1;
}

// ---------- Compact 3x5 Pixel Bitmap Font (for crisp isometric signs) ----------
const FONT3X5 = {
  A: ['010','101','111','101','101'],
  B: ['110','101','110','101','110'],
  C: ['011','100','100','100','011'],
  D: ['110','101','101','101','110'],
  E: ['111','100','110','100','111'],
  É: ['010','111','110','100','111'],
  F: ['111','100','110','100','100'],
  G: ['011','100','101','101','011'],
  H: ['101','101','111','101','101'],
  I: ['111','010','010','010','111'],
  J: ['001','001','001','101','010'],
  K: ['101','101','110','101','101'],
  L: ['100','100','100','100','111'],
  M: ['101','111','111','101','101'],
  N: ['110','101','101','101','101'],
  O: ['010','101','101','101','010'],
  P: ['110','101','110','100','100'],
  Q: ['010','101','101','011','001'],
  R: ['110','101','110','101','101'],
  S: ['011','100','010','001','110'],
  T: ['111','010','010','010','010'],
  U: ['101','101','101','101','111'],
  V: ['101','101','101','101','010'],
  W: ['101','101','111','111','101'],
  X: ['101','101','010','101','101'],
  Y: ['101','101','010','010','010'],
  Z: ['111','001','010','100','111'],
  '0': ['111','101','101','101','111'],
  '1': ['010','110','010','010','111'],
  '2': ['110','001','010','100','111'],
  '3': ['110','001','010','001','110'],
  '4': ['101','101','111','001','001'],
  '5': ['111','100','110','001','110'],
  '6': ['011','100','111','101','111'],
  '7': ['111','001','010','010','010'],
  '8': ['111','101','111','101','111'],
  '9': ['111','101','111','001','110'],
  '-': ['000','000','111','000','000'],
  '·': ['000','000','010','000','000'],
  '.': ['000','000','000','000','010'],
  ' ': ['000','000','000','000','000'],
};

// ---------- PixelCtx: Software 8-bit Pixel Rasterizer ----------
function createPixelCtx(width, height, options) {
  const W = Math.max(1, Math.round(width));
  const H = Math.max(1, Math.round(height));
  const buf = new Uint8ClampedArray(W * H * 4);
  const opts = Object.assign({
    palette: 'nes',
    dither: true,
    outline: true,
    cleanCorners: true,
    skipSubtleTileGrid: true,
    skipShadows: false,
    skinOverride: null,
  }, options || {});

  let pal = PALETTES[opts.palette] || PALETTES.nes;
  let monoMode = false;

  // Normalized uppercase hex lookup for skinOverride (e.g. '#FBE0CB' -> '#FCB8B4')
  let skinMap = null;
  if (opts.skinOverride && typeof opts.skinOverride === 'object') {
    skinMap = new Map();
    const keys = Object.keys(opts.skinOverride);
    for (let i = 0; i < keys.length; i++) {
      skinMap.set(keys[i].trim().toUpperCase(), opts.skinOverride[keys[i]]);
    }
  }

  function resolveStyleColor(str) {
    if (skinMap && !monoMode && typeof str === 'string' && str[0] === '#') {
      const ov = skinMap.get(str.trim().toUpperCase());
      if (ov) return parseColor(ov);
    }
    return parseColor(str);
  }

  // 2D affine matrix [a, b, c, d, e, f]
  let M = [1, 0, 0, 1, 0, 0];
  const stack = [];
  let subpaths = [];
  let curSub = null;
  let dash = [];

  const mul = (a, b, c2, d2, e, f) => {
    M = [
      M[0] * a + M[2] * b,
      M[1] * a + M[3] * b,
      M[0] * c2 + M[2] * d2,
      M[1] * c2 + M[3] * d2,
      M[0] * e + M[2] * f + M[4],
      M[1] * e + M[3] * f + M[5],
    ];
  };
  const xform = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const matScale = () => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]));

  // Pixel write with quantization + ordered dithering + shadow blending
  function plot(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= W || y >= H || a <= 0.01) return;
    const idx = (y * W + x) << 2;

    if (a < 0.92) {
      // Translucent shadows & highlights: classic 8-bit dithered blend onto existing pixel
      const isDarkShadow = (r + g + b) < 220 && a <= 0.45;
      if (isDarkShadow && opts.skipShadows) return;
      const dstA = buf[idx + 3];
      if (dstA === 0) {
        if (opts.dither) {
          const thr = (BAYER2[y & 1][x & 1] + 0.5) / 4;
          if (a < thr) return;
        }
        const q = quantizePair(r, g, b, pal, monoMode);
        const col = (!opts.dither && q.isRamp && q.ratio >= 0.5) ? q.c2 : q.c1;
        buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = 255;
        return;
      }
      if (isDarkShadow) {
        if (opts.dither) {
          // Iconic 50% checkerboard pixel shadow (or 25% for very faint)
          const pattern = a < 0.16 ? ((x & 1) === 0 && (y & 1) === 0) : (((x + y) & 1) === 0);
          if (!pattern) return;
          const dr = Math.round(buf[idx] * 0.68);
          const dg = Math.round(buf[idx + 1] * 0.65);
          const db = Math.round(buf[idx + 2] * 0.74);
          const q = quantizePair(dr, dg, db, pal, monoMode);
          buf[idx] = q.c1[0]; buf[idx + 1] = q.c1[1]; buf[idx + 2] = q.c1[2]; buf[idx + 3] = 255;
          return;
        } else {
          const f = 1 - a * 0.85;
          const q = quantizePair(Math.round(buf[idx] * f), Math.round(buf[idx + 1] * f), Math.round(buf[idx + 2] * f), pal, monoMode);
          const col = (q.isRamp && q.ratio >= 0.5) ? q.c2 : q.c1;
          buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = 255;
          return;
        }
      }
      // Translucent highlight / tinted overlay (window sheen, blush, water foam)
      if (opts.dither) {
        const thr = (BAYER2[y & 1][x & 1] + 0.5) / 4;
        if (a < thr) return;
      }
      const br = Math.round(buf[idx] * (1 - a) + r * a);
      const bg = Math.round(buf[idx + 1] * (1 - a) + g * a);
      const bb = Math.round(buf[idx + 2] * (1 - a) + b * a);
      const q = quantizePair(br, bg, bb, pal, monoMode);
      const col = (!opts.dither && q.isRamp && q.ratio >= 0.5) ? q.c2 : q.c1;
      buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = 255;
      return;
    }

    // Opaque pixel -> palette quantization (+ optional subtle ordered dither)
    const q = quantizePair(r, g, b, pal, monoMode);
    let col = q.c1;
    if (opts.dither && q.ratio > 0) {
      if (q.isRamp) {
        const thr = (BAYER4[y & 3][x & 3] + 0.5) / 16;
        if (q.ratio > thr) col = q.c2;
      } else {
        const thr = (BAYER2[y & 1][x & 1] + 0.5) / 4;
        if (q.ratio > thr) col = q.c2;
      }
    } else if (!opts.dither && q.isRamp && q.ratio >= 0.5) {
      // Round cleanly to nearest mono/luma ramp shade when dithering is disabled
      col = q.c2;
    }
    buf[idx] = col[0];
    buf[idx + 1] = col[1];
    buf[idx + 2] = col[2];
    buf[idx + 3] = 255;
  }

  // Bresenham pixel line with optional pixel-perfect L-corner cleanup
  function bresenhamPoints(x0, y0, x1, y1) {
    const pts = [];
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      pts.push([ix0, iy0]);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err << 1;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
    return pts;
  }

  function cleanPixelPerfect(pts) {
    if (!opts.cleanCorners || pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1], b = pts[i], c2 = pts[i + 1];
      const isL = ((a[0] === b[0] && b[1] === c2[1]) || (a[1] === b[1] && b[0] === c2[0])) &&
                  Math.abs(a[0] - c2[0]) === 1 && Math.abs(a[1] - c2[1]) === 1;
      if (!isL) out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function stampDisk(cx, cy, rad, r, g, b, a) {
    if (rad <= 0.65) { plot(cx, cy, r, g, b, a); return; }
    const ir = Math.floor(rad);
    const r2 = rad * rad + 0.25;
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        if (dx * dx + dy * dy <= r2) plot(cx + dx, cy + dy, r, g, b, a);
      }
    }
  }

  // Scanline polygon fill (exact half-pixel sampling -> zero seams between tiles/faces)
  function fillSubpaths(subs, r, g, b, a, evenodd) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const edges = [];
    for (let s = 0; s < subs.length; s++) {
      const pts = subs[s].pts;
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        if (p0[0] < minX) minX = p0[0];
        if (p0[0] > maxX) maxX = p0[0];
        if (p0[1] < minY) minY = p0[1];
        if (p0[1] > maxY) maxY = p0[1];
        if (p0[1] === p1[1]) continue;
        const dir = p1[1] > p0[1] ? 1 : -1;
        const top = dir > 0 ? p0 : p1;
        const bot = dir > 0 ? p1 : p0;
        edges.push({ y0: top[1], y1: bot[1], x0: top[0], dx: (bot[0] - top[0]) / (bot[1] - top[1]), dir });
      }
    }
    const bw = maxX - minX, bh = maxY - minY;
    if (!isFinite(minY)) return;

    const yStart = Math.max(0, Math.floor(minY));
    const yEnd = Math.min(H - 1, Math.ceil(maxY));
    let drawn = 0;

    for (let y = yStart; y <= yEnd; y++) {
      const sy = y + 0.5;
      const xs = [];
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (sy >= e.y0 && sy < e.y1) {
          xs.push([e.x0 + (sy - e.y0) * e.dx, e.dir]);
        }
      }
      if (xs.length < 2) continue;
      xs.sort((u, v) => u[0] - v[0]);

      if (evenodd) {
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const x0 = Math.max(0, Math.ceil(xs[i][0] - 0.5));
          const x1 = Math.min(W - 1, Math.floor(xs[i + 1][0] - 0.5));
          for (let x = x0; x <= x1; x++) { plot(x, y, r, g, b, a); drawn++; }
        }
      } else {
        let wind = 0, segStart = 0;
        for (let i = 0; i < xs.length; i++) {
          const prev = wind;
          wind += xs[i][1];
          if (prev === 0 && wind !== 0) segStart = xs[i][0];
          else if (prev !== 0 && wind === 0) {
            const x0 = Math.max(0, Math.ceil(segStart - 0.5));
            const x1 = Math.min(W - 1, Math.floor(xs[i][0] - 0.5));
            for (let x = x0; x <= x1; x++) { plot(x, y, r, g, b, a); drawn++; }
          }
        }
      }
    }

    // Preserve small readable features (like pupils/flowers >= 0.72px), skip sub-pixel speculars
    if (drawn === 0 && Math.max(bw, bh) >= 0.72 && a >= 0.65) {
      plot(Math.floor((minX + maxX) * 0.5), Math.floor((minY + maxY) * 0.5), r, g, b, a);
    }
  }

  function ensureSub(x, y) {
    if (!curSub) {
      curSub = { pts: [[x, y]], closed: false };
      subpaths.push(curSub);
    }
  }

  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    _isPixelCtx: true,
    width: W,
    height: H,

    setMonochrome(flag) { monoMode = !!flag; },
    getPalette() { return pal; },
    getBuffer() { return buf; },

    save() {
      stack.push([M.slice(), ctx.globalAlpha, ctx.fillStyle, ctx.strokeStyle, ctx.lineWidth, dash.slice(), monoMode]);
    },
    restore() {
      const s = stack.pop();
      if (!s) return;
      M = s[0]; ctx.globalAlpha = s[1]; ctx.fillStyle = s[2]; ctx.strokeStyle = s[3];
      ctx.lineWidth = s[4]; dash = s[5]; monoMode = s[6];
    },
    setTransform(a, b, c2, d2, e, f) { M = [a, b, c2, d2, e, f]; },
    getTransform() { return { a: M[0], b: M[1], c: M[2], d: M[3], e: M[4], f: M[5] }; },
    translate(x, y) { mul(1, 0, 0, 1, x, y); },
    scale(x, y) { mul(x, 0, 0, y, 0, 0); },
    rotate(a) { const cs = Math.cos(a), sn = Math.sin(a); mul(cs, sn, -sn, cs, 0, 0); },
    transform(a, b, c2, d2, e, f) { mul(a, b, c2, d2, e, f); },
    setLineDash(a) { dash = Array.isArray(a) ? a.slice() : []; },

    clearRect(x, y, w, h) {
      if (x === 0 && y === 0 && w >= W && h >= H && M[0] === 1 && M[3] === 1 && M[4] === 0 && M[5] === 0) {
        buf.fill(0); return;
      }
      const p0 = xform(x, y), p1 = xform(x + w, y + h);
      const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0])));
      const x1 = Math.min(W, Math.ceil(Math.max(p0[0], p1[0])));
      const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1])));
      const y1 = Math.min(H, Math.ceil(Math.max(p0[1], p1[1])));
      for (let py = y0; py < y1; py++) {
        for (let px = x0; px < x1; px++) {
          const i = (py * W + px) << 2;
          buf[i] = buf[i + 1] = buf[i + 2] = buf[i + 3] = 0;
        }
      }
    },

    beginPath() { subpaths = []; curSub = null; },
    closePath() { if (curSub) curSub.closed = true; },

    moveTo(x, y) {
      const p = xform(x, y);
      curSub = { pts: [p], closed: false };
      subpaths.push(curSub);
    },
    lineTo(x, y) {
      const p = xform(x, y);
      if (!curSub) { curSub = { pts: [p], closed: false }; subpaths.push(curSub); }
      else curSub.pts.push(p);
    },
    rect(x, y, w, h) {
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    },
    quadraticCurveTo(qx, qy, x, y) {
      const q = xform(qx, qy), p2 = xform(x, y);
      if (!curSub) { curSub = { pts: [q], closed: false }; subpaths.push(curSub); }
      const p0 = curSub.pts[curSub.pts.length - 1];
      const len = Math.hypot(q[0] - p0[0], q[1] - p0[1]) + Math.hypot(p2[0] - q[0], p2[1] - q[1]);
      const steps = Math.max(4, Math.min(24, Math.ceil(len * 0.8)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, mt = 1 - t;
        curSub.pts.push([
          mt * mt * p0[0] + 2 * mt * t * q[0] + t * t * p2[0],
          mt * mt * p0[1] + 2 * mt * t * q[1] + t * t * p2[1],
        ]);
      }
    },
    bezierCurveTo(a, b, e, f, x, y) {
      const p1 = xform(a, b), p2 = xform(e, f), p3 = xform(x, y);
      if (!curSub) { curSub = { pts: [p1], closed: false }; subpaths.push(curSub); }
      const p0 = curSub.pts[curSub.pts.length - 1];
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, mt = 1 - t;
        curSub.pts.push([
          mt*mt*mt*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t*t*t*p3[0],
          mt*mt*mt*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t*t*t*p3[1],
        ]);
      }
    },
    arcTo(x1, y1, x2, y2, rad) {
      const p1 = xform(x1, y1), p2 = xform(x2, y2);
      ensureSub(p1[0], p1[1]);
      const p0 = curSub.pts[curSub.pts.length - 1];
      const sr = rad * matScale();
      const d1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) || 1;
      const d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
      const k = Math.min(sr, d1 * 0.5, d2 * 0.5);
      const t1 = [p1[0] + (p0[0] - p1[0]) / d1 * k, p1[1] + (p0[1] - p1[1]) / d1 * k];
      const t2 = [p1[0] + (p2[0] - p1[0]) / d2 * k, p1[1] + (p2[1] - p1[1]) / d2 * k];
      curSub.pts.push(t1);
      for (let i = 1; i <= 3; i++) {
        const t = i / 3, mt = 1 - t;
        curSub.pts.push([
          mt * mt * t1[0] + 2 * mt * t * p1[0] + t * t * t2[0],
          mt * mt * t1[1] + 2 * mt * t * p1[1] + t * t * t2[1],
        ]);
      }
    },
    ellipse(x, y, rx, ry, rot, a0, a1, ccw) {
      let span = a1 - a0;
      if (ccw) {
        if (span > 0) span -= Math.PI * 2;
      } else {
        if (span < 0) span += Math.PI * 2;
        if (span > Math.PI * 2) span = Math.PI * 2;
      }
      const sr = Math.max(rx, ry) * matScale();
      const steps = Math.max(10, Math.min(36, Math.ceil(sr * Math.abs(span) * 1.4)));
      const cr = Math.cos(rot), srn = Math.sin(rot);
      for (let i = 0; i <= steps; i++) {
        const ang = a0 + span * i / steps;
        const ex = Math.cos(ang) * rx, ey = Math.sin(ang) * ry;
        const wx = x + ex * cr - ey * srn;
        const wy = y + ex * srn + ey * cr;
        const p = xform(wx, wy);
        if (i === 0 && !curSub) { curSub = { pts: [p], closed: false }; subpaths.push(curSub); }
        else curSub.pts.push(p);
      }
    },
    arc(x, y, rad, a0, a1, ccw) {
      ctx.ellipse(x, y, rad, rad, 0, a0, a1, ccw);
    },

    fill(rule) {
      if (!subpaths.length) return;
      const [r, g, b, a] = resolveStyleColor(ctx.fillStyle);
      fillSubpaths(subpaths, r, g, b, a * ctx.globalAlpha, rule === 'evenodd');
    },

    stroke() {
      if (!subpaths.length) return;
      const [r, g, b, a0] = resolveStyleColor(ctx.strokeStyle);
      const a = a0 * ctx.globalAlpha;
      if (a <= 0.01) return;

      const sc = matScale();
      const pw = ctx.lineWidth * sc;

      // Skip faint tile-border grid lines (rgba(59,47,69,.22), w=0.8) so pixel ground tiles merge cleanly
      if (opts.skipSubtleTileGrid && a < 0.26 && ctx.lineWidth <= 0.9 && subpaths.length === 1 && subpaths[0].closed && subpaths[0].pts.length === 4) {
        return;
      }

      // Compute subpath bounds to prevent tiny closed features (flowers/dots) from being swallowed by outlines
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const s of subpaths) for (const p of s.pts) {
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      }
      const isInk = (r < 85 && g < 75 && b < 95 && a > 0.7);
      if (isInk && !opts.outline && subpaths.every(s => s.closed)) return;
      const bw = maxX - minX, bh = maxY - minY;
      if (isInk && subpaths.every(s => s.closed) && ctx.lineWidth <= 1.05 && (Math.max(bw, bh) < 2.8 || Math.min(bw, bh) < 3.1)) {
        return;
      }

      let sr = r, sg = g, sb = b;
      if (isInk && !monoMode) {
        sr = pal.inkRgb[0]; sg = pal.inkRgb[1]; sb = pal.inkRgb[2];
      }

      const rad = pw <= 1.45 ? 0.5 : pw * 0.45;
      const useDash = dash.length >= 2;
      const dOn = useDash ? Math.max(1, Math.round(dash[0] * sc)) : 0;
      const dOff = useDash ? Math.max(1, Math.round(dash[1] * sc)) : 0;
      const dCycle = dOn + dOff;

      for (const s of subpaths) {
        const pts = s.pts;
        if (pts.length < 2) continue;
        const count = s.closed ? pts.length : pts.length - 1;
        let allPts = [];
        for (let i = 0; i < count; i++) {
          const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
          const seg = bresenhamPoints(p0[0], p0[1], p1[0], p1[1]);
          if (allPts.length && seg.length && allPts[allPts.length - 1][0] === seg[0][0] && allPts[allPts.length - 1][1] === seg[0][1]) {
            seg.shift();
          }
          allPts = allPts.concat(seg);
        }
        if (rad <= 0.65 && !useDash) allPts = cleanPixelPerfect(allPts);

        for (let i = 0; i < allPts.length; i++) {
          if (useDash && (i % dCycle) >= dOn) continue;
          stampDisk(allPts[i][0], allPts[i][1], rad, sr, sg, sb, a);
        }
      }
    },

    fillRect(x, y, w, h) {
      const [r, g, b, a] = resolveStyleColor(ctx.fillStyle);
      const pts = [xform(x, y), xform(x + w, y), xform(x + w, y + h), xform(x, y + h)];
      fillSubpaths([{ pts, closed: true }], r, g, b, a * ctx.globalAlpha, false);
    },

    strokeRect(x, y, w, h) {
      const prev = subpaths, prevCur = curSub;
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke();
      subpaths = prev; curSub = prevCur;
    },

    fillText(text, x, y) {
      const str = String(text).toUpperCase();
      const [r, g, b, a] = resolveStyleColor(ctx.fillStyle);
      const sc = matScale();
      const shear = M[0] !== 0 ? (M[1] / M[0]) : 0;
      const origin = xform(x, y);
      const mFont = /(\d+(\.\d+)?)px/.exec(ctx.font);
      const pxSize = parseFloat(mFont ? mFont[1] : '8') * sc;

      if (pxSize < 2.3) {
        const len = Math.max(3, Math.min(10, Math.round(str.length * 1.4)));
        const sx0 = Math.round(origin[0] - len / 2);
        const sy0 = Math.round(origin[1]);
        for (let i = 0; i < len; i++) {
          if (i % 3 === 2 && len > 4) continue;
          const px = sx0 + i;
          const py = Math.round(sy0 + (px - origin[0]) * shear);
          plot(px, py, r, g, b, a * ctx.globalAlpha);
        }
        return;
      }

      const glyphW = 3, glyphH = 5, gap = 1;
      const totalW = str.length * (glyphW + gap) - gap;
      let startX = origin[0];
      if (ctx.textAlign === 'center') startX -= totalW / 2;
      else if (ctx.textAlign === 'right') startX -= totalW;
      let startY = origin[1];
      if (ctx.textBaseline === 'middle') startY -= glyphH / 2;
      else if (ctx.textBaseline === 'bottom') startY -= glyphH;

      const ox0 = Math.round(startX), oy0 = Math.round(startY);
      for (let ci = 0; ci < str.length; ci++) {
        const glyph = FONT3X5[str[ci]] || FONT3X5[' '];
        const gx = ox0 + ci * (glyphW + gap);
        for (let row = 0; row < glyphH; row++) {
          for (let col = 0; col < glyphW; col++) {
            if (glyph[row][col] === '1') {
              const px = gx + col;
              const py = Math.round(oy0 + row + (px - origin[0]) * shear);
              plot(px, py, r, g, b, a * ctx.globalAlpha);
            }
          }
        }
      }
    },

    measureText(t) { return { width: String(t).length * 4 }; },

    drawImage(src, dx, dy, dw, dh) {
      if (!src || !src.getContext) return;
      const sw = src.width, sh = src.height;
      if (!sw || !sh) return;
      let im;
      try { im = src.getContext('2d').getImageData(0, 0, sw, sh); } catch (e) { return; }
      const d = im.data;
      const p0 = xform(dx, dy), p1 = xform(dx + (dw || sw), dy + (dh || sh));
      const x0 = Math.max(0, Math.floor(p0[0])), y0 = Math.max(0, Math.floor(p0[1]));
      const x1 = Math.min(W, Math.ceil(p1[0])), y1 = Math.min(H, Math.ceil(p1[1]));
      const tw = p1[0] - p0[0] || 1, th = p1[1] - p0[1] || 1;
      for (let py = y0; py < y1; py++) {
        const sy = Math.min(sh - 1, Math.max(0, Math.floor((py - p0[1]) / th * sh)));
        for (let px = x0; px < x1; px++) {
          const sx = Math.min(sw - 1, Math.max(0, Math.floor((px - p0[0]) / tw * sw)));
          const si = (sy * sw + sx) << 2;
          if (d[si + 3] < 128) continue;
          plot(px, py, d[si], d[si + 1], d[si + 2], 1);
        }
      }
    },

    // Blit pixel buffer onto a target HTML5 canvas (1:1 or integer-scaled nearest-neighbor)
    blitTo(canvas, scale) {
      const s = scale || 1;
      const outW = Math.round(W * s), outH = Math.round(H * s);
      if (canvas.width !== outW || canvas.height !== outH) {
        canvas.width = outW;
        canvas.height = outH;
      }
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      if (s === 1) {
        const img = g.createImageData(W, H);
        img.data.set(buf);
        g.putImageData(img, 0, 0);
      } else {
        const tmp = document.createElement('canvas');
        tmp.width = W; tmp.height = H;
        const tg = tmp.getContext('2d');
        const img = tg.createImageData(W, H);
        img.data.set(buf);
        tg.putImageData(img, 0, 0);
        g.clearRect(0, 0, outW, outH);
        g.drawImage(tmp, 0, 0, W, H, 0, 0, outW, outH);
      }
    },

    // Export 1x or Nx PNG Data URL
    toDataURL(scale) {
      const c = document.createElement('canvas');
      ctx.blitTo(c, scale || 1);
      return c.toDataURL('image/png');
    },
  };

  return ctx;
}

// ---------- Solution D (Smart Hybrid) + Tinted Sel-Out Citizen Pipeline ----------
function createSpriteGrid(w, h) {
  const cells = new Array(w * h).fill(null);
  return {
    w, h, cells,
    set(x, y, rgb) {
      if (!rgb || x < 0 || y < 0 || x >= w || y >= h) return;
      cells[y * w + x] = rgb;
    },
    clear(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      cells[y * w + x] = null;
    },
    get(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      return cells[y * w + x];
    },
    // Single 1px 4-connected outer silhouette outline (tinted Sel-Out or dark ink)
    applyOutline(mode, pal, mono) {
      const toOutline = [];
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (cells[y * w + x]) continue;
          let darkest = null, minL = Infinity;
          for (let d = 0; d < 4; d++) {
            const nb = this.get(x + dirs[d][0], y + dirs[d][1]);
            if (nb) {
              const l = rgbLuma(nb);
              if (l < minL) { minL = l; darkest = nb; }
            }
          }
          if (!darkest) continue;
          let outCol;
          if (mode === 'selout' && !mono && !pal.forceLuma) {
            outCol = snapRgb(darkenRgb(darkest, 0.38), pal, false);
            // Guardrail: pure white (#ECEEEC * 0.38 -> #545454); never allow bright outlines (> 120 luma)
            if (rgbLuma(outCol) > 120) {
              outCol = pal.id === 'nes' ? [84, 84, 84] : snapRgb([68, 64, 82], pal, false);
            }
          } else {
            outCol = mono ? pal.monoRgb[0] : pal.inkRgb;
          }
          toOutline.push([x, y, outCol]);
        }
      }
      for (let i = 0; i < toOutline.length; i++) {
        const it = toOutline[i];
        cells[it[1] * w + it[0]] = it[2];
      }
    },
  };
}

function resolveCitizenTokens(o, pal) {
  const mono = o.online === false;
  const spTable = typeof SPECIES !== 'undefined' ? SPECIES : null;
  const sp = (o.species && o.species !== 'human' && spTable) ? (spTable[o.species] || spTable.cat) : null;
  const skinTable = typeof SKIN !== 'undefined' ? SKIN : FALLBACK_SKIN;
  const hairTable = typeof HAIRCOL !== 'undefined' ? HAIRCOL : FALLBACK_HAIRCOL;
  const outcolTable = typeof OUTCOL !== 'undefined' ? OUTCOL : FALLBACK_OUTCOL;
  const oftTable = typeof OFT !== 'undefined' ? OFT : null;
  const T = (oftTable && oftTable[o.outfit]) || { top: 'C' };

  const snap = h => snapRgb(typeof h === 'string' ? hexToRgb(h) : h, pal, mono);
  const shd = (rgb, f) => {
    const s = snap(darkenRgb(rgb, f || 0.72));
    if (!mono && rgbEq(s, rgb)) return snap(darkenRgb(rgb, 0.52));
    return s;
  };

  let F = null;
  let baseRgb, ltRgb, dkRgb, faceRgb;
  if (sp) {
    F = typeof furSet === 'function'
      ? furSet(o, sp)
      : { base: '#F2A049', lt: '#FAE0B8', dk: '#8A5636', pat: o.pattern || sp.pattern || 'Plain' };
    const furSnap = hex => {
      if (!mono && pal.id === 'nes' && typeof hex === 'string') {
        const ov = NES_FUR_OVERRIDE[hex.trim().toUpperCase()];
        if (ov) return hexToRgb(ov);
      }
      return snap(hex);
    };
    baseRgb = furSnap(F.base);
    ltRgb = furSnap(F.lt);
    dkRgb = furSnap(F.dk);
    // Ensure capybara snout / dark fur accents stay distinctly darker than rich brown base
    if (!mono && rgbEq(dkRgb, baseRgb)) dkRgb = shd(baseRgb, 0.55);
    // Sheep with white wool gets warm cream face (#F6E3C5 -> #FCC898 on NES) just like kitcore.js
    faceRgb = sp.wool ? furSnap(F.lt === F.base ? '#F6E3C5' : F.lt) : baseRgb;
  } else {
    const skinHex = skinTable[o.skin] || skinTable.Warm;
    if (!mono && pal.id === 'nes') {
      const ns = NES_SKIN[o.skin || 'Warm'] || NES_SKIN.Warm;
      baseRgb = hexToRgb(ns.base);
      ltRgb = hexToRgb(ns.hi);
      dkRgb = hexToRgb(ns.shd);
    } else {
      baseRgb = snap(skinHex);
      ltRgb = snap(lightenRgb(hexToRgb(skinHex), 0.35));
      dkRgb = shd(baseRgb, 0.78);
    }
    faceRgb = baseRgb;
  }

  const hairHex = hairTable[o.hairColor] || hairTable.Brown;
  const hairRgb = snap(hairHex);
  const ocHex = outcolTable[o.color] || outcolTable.Coral;
  const ocRgb = snap(ocHex);

  const whiteRgb = mono ? pal.monoRgb[pal.monoRgb.length - 1] : snap('#ECEEEC');
  const inkRgb = mono ? pal.monoRgb[0] : pal.inkRgb;
  const patchRgb = mono ? pal.monoRgb[1] : snap('#3B3446'); // panda dark eye-patch charcoal (#545454 on NES)
  const pinkNoseRgb = mono ? pal.monoRgb[1] : snap('#F84CB0');
  const beakRgb = mono ? pal.monoRgb[1] : snap('#E87414');
  // Blush: soft NES pink in color; subtle mid-gray in mono (avoid bruising on mid/dark mono skin)
  let blushRgb;
  if (mono) {
    blushRgb = rgbEq(baseRgb, pal.monoRgb[3]) ? pal.monoRgb[2] : null;
  } else {
    blushRgb = snap('#FCB4DC');
  }
  // Glasses rim: crisp dark slate so rims remain visually distinct from #0F0F0F pupils
  const frameRgb = mono ? pal.monoRgb[1] : (pal.id === 'nes' ? hexToRgb('#545454') : shd(inkRgb, 1.0));

  // Ensure dark mask/patch contrasts cleanly in mono mode
  const rawDkRgb = F ? snap(F.dk) : dkRgb;
  const maskDkRgb = mono ? pal.monoRgb[1] : (rgbLuma(dkRgb) > 135 ? patchRgb : dkRgb);
  // Ensure light muzzle contrasts in mono mode
  const muzzleRgb = mono ? pal.monoRgb[3] : ltRgb;
  // Match kitcore.js darkEye rule: only very dark furs (lum < 110, e.g. Charcoal/Cocoa) need white sclera glint
  const isDarkFur = !!(F && rgbLuma(hexToRgb(F.base)) < 110);

  return {
    S: baseRgb,
    L: muzzleRgb,
    D: maskDkRgb,
    P: patchRgb,
    H: hairRgb,
    C: ocRgb,
    E: inkRgb,
    W: whiteRgb,
    K: blushRgb,
    NP: pinkNoseRgb,
    NB: beakRgb,
    F: frameRgb,
    face: faceRgb,
    _rawDk: rawDkRgb,
    _isDarkFur: isDarkFur,
    _mono: mono,
    _sp: sp,
    _F: F,
    _T: T,
  };
}

// Scrub stray Pass-1 vector mouth/chin dark pixels at dy = +3..+4 without touching collars/scarves/clothes
function scrubStrayChinPixels(g, ax, eyeY, tok, chinBg) {
  const isStrayInk = col => col && (rgbEq(col, tok.E) || (!tok._mono && rgbEq(col, tok.P) && !rgbEq(chinBg, tok.P)));
  // Row dy = +3 (dx = -2..+1): main vector smile bottom
  for (let dx = -2; dx <= 1; dx++) {
    const cur = g.get(ax + dx, eyeY + 3);
    if (!isStrayInk(cur)) continue;
    const above = g.get(ax + dx, eyeY + 2);
    const left = g.get(ax + dx - 1, eyeY + 3);
    const right = g.get(ax + dx + 1, eyeY + 3);
    // Replace if touching chin/face color above or on either side
    const nearFace = rgbEq(above, chinBg) || rgbEq(above, tok.S) || rgbEq(above, tok.L) || rgbEq(above, tok.W) ||
                     rgbEq(left, chinBg) || rgbEq(right, chinBg) || rgbEq(left, tok.S) || rgbEq(right, tok.S);
    if (nearFace) {
      const fill = (rgbEq(left, tok.L) || rgbEq(right, tok.L)) ? tok.L : chinBg;
      g.set(ax + dx, eyeY + 3, fill);
    }
  }
  // Row dy = +4 (dx = -1..0): occasional vector mouth-bottom drop leaking into chin/neck
  for (let dx = -1; dx <= 0; dx++) {
    const cur = g.get(ax + dx, eyeY + 4);
    if (!rgbEq(cur, tok.E)) continue;
    const above = g.get(ax + dx, eyeY + 3);
    const farL = g.get(ax - 2, eyeY + 4);
    const farR = g.get(ax + 1, eyeY + 4);
    // Only scrub if it's an isolated dark dot under chin/face (not a solid dark shirt/collar row)
    if ((rgbEq(above, chinBg) || rgbEq(above, tok.S) || rgbEq(above, tok.L) || rgbEq(above, tok.W)) &&
        !(rgbEq(farL, tok.E) && rgbEq(farR, tok.E))) {
      g.set(ax + dx, eyeY + 4, above);
    }
  }
}

// Stamp species-aware symmetrical pixel face + patterns + glasses onto Solution D Pass 1 grid
function stampCitizenFace(g, o, tok, ax, eyeY, isKid) {
  const sp = tok._sp;
  const F = tok._F;
  const pat = F ? F.pat : 'Plain';
  const sid = sp ? sp.id : 'human';
  const isHijab = !sp && o.hair === 'Hijab';

  const setIfOpaque = (dx, dy, col) => {
    if (!col) return;
    if (g.get(ax + dx, eyeY + dy)) g.set(ax + dx, eyeY + dy, col);
  };

  // --- Archetype 7: Frog (top-head bulge eyes + clean pixel smile) ---
  if (sid === 'frog') {
    // Clear main face & wide frog smile corners (dx = -4..+3, dy = -1..+3) so zero vector smile pixels remain
    for (let dy = -1; dy <= 3; dy++) {
      for (let dx = -4; dx <= 3; dx++) {
        const cur = g.get(ax + dx, eyeY + dy);
        if (!cur) continue;
        // On outer columns (-4, +3) or bottom chin row (dy === 3), only scrub stray dark mouth/nostril ink
        if (dx === -4 || dx === 3 || dy === 3) {
          if (rgbEq(cur, tok.E) || (!tok._mono && rgbEq(cur, tok.P))) g.set(ax + dx, eyeY + dy, tok.S);
          continue;
        }
        // Preserve hat/hood pixels on dy === -1 if covered
        if (dy === -1 && !rgbEq(cur, tok.S) && !rgbEq(cur, tok.E) && !rgbEq(cur, tok.W) && !rgbEq(cur, tok.P)) continue;
        g.set(ax + dx, eyeY + dy, tok.S);
      }
    }
    scrubStrayChinPixels(g, ax, eyeY, tok, tok.S);

    // Check whether top bulge eyes are exposed (hatless) or covered by a hat/hood (e.g. Lily's Raincoat)
    const leftBulge = g.get(ax - 2, eyeY - 4);
    const rightBulge = g.get(ax + 1, eyeY - 4);
    const isBulgeExposed = leftBulge && rightBulge &&
      (rgbEq(leftBulge, tok.S) || rgbEq(leftBulge, tok.W) || rgbEq(leftBulge, tok.E) || rgbEq(leftBulge, tok.P)) &&
      (rgbEq(rightBulge, tok.S) || rgbEq(rightBulge, tok.W) || rgbEq(rightBulge, tok.E) || rgbEq(rightBulge, tok.P));

    if (isBulgeExposed) {
      // Clear any stray vector eye pixels inside the bulge-eye domes (dy = -5..-3)
      for (let dy = -5; dy <= -3; dy++) {
        for (let dx = -4; dx <= 3; dx++) {
          const cur = g.get(ax + dx, eyeY + dy);
          if (cur && (rgbEq(cur, tok.E) || rgbEq(cur, tok.W) || rgbEq(cur, tok.P))) {
            g.set(ax + dx, eyeY + dy, tok.S);
          }
        }
      }
      // Iconic top-head bulge eyes: 2x2 white at (-3..-2, -5..-4) & (+1..+2, -5..-4), pupil at (-2, -4) & (+1, -4)
      for (let dy = -5; dy <= -4; dy++) {
        setIfOpaque(-3, dy, tok.W); setIfOpaque(-2, dy, tok.W);
        setIfOpaque(1, dy, tok.W);  setIfOpaque(2, dy, tok.W);
      }
      setIfOpaque(-2, -4, tok.E);
      setIfOpaque(1, -4, tok.E);
      // Clean 4px smile at (-2..+1, +1) + blush cheeks at (-3, 0) & (+2, 0)
      for (let dx = -2; dx <= 1; dx++) setIfOpaque(dx, 1, tok.E);
      if (tok.K) { setIfOpaque(-3, 0, tok.K); setIfOpaque(2, 0, tok.K); }
      if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY - 3, tok, true);
    } else {
      // Hatted/hooded frog (e.g. Lily's Raincoat): clean stray white edge peeks at dy = -5..-3
      for (let dy = -5; dy <= -3; dy++) {
        for (let dx = -4; dx <= 3; dx++) {
          const cur = g.get(ax + dx, eyeY + dy);
          if (cur && rgbEq(cur, tok.W)) g.set(ax + dx, eyeY + dy, tok.S);
        }
      }
      // Stamp adorable frog eyes cleanly under the hood brim at dy = -1..0
      setIfOpaque(-3, -1, tok.W); setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
      setIfOpaque(2, -1, tok.W);  setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);
      if (tok.K) { setIfOpaque(-3, 1, tok.K); setIfOpaque(2, 1, tok.K); }
      for (let dx = -2; dx <= 1; dx++) setIfOpaque(dx, 2, tok.E);
      if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    }
    return;
  }

  // --- Archetype 8: Capybara (chill sleepy eyes + wide dark boxy snout) ---
  if (sid === 'capybara') {
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -3; dx <= 2; dx++) setIfOpaque(dx, dy, tok.S);
    }
    scrubStrayChinPixels(g, ax, eyeY, tok, tok.S);
    // Sleepy 1x1 eyes at (-2, -1) & (+1, -1) with 1px brow above
    setIfOpaque(-2, -2, tok.D);
    setIfOpaque(1, -2, tok.D);
    setIfOpaque(-2, -1, tok.E);
    setIfOpaque(1, -1, tok.E);
    // Wide dark boxy snout (-2..+1, 0..+2) with nostrils (-1, +1) & (0, +1)
    for (let dy = 0; dy <= 2; dy++) {
      for (let dx = -2; dx <= 1; dx++) setIfOpaque(dx, dy, tok.D);
    }
    setIfOpaque(-1, 1, tok.E);
    setIfOpaque(0, 1, tok.E);
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  // --- Standard Face Clear Pass (Archetypes 1-6) ---
  for (let dy = -1; dy <= 2; dy++) {
    for (let dx = -3; dx <= 2; dx++) {
      const cur = g.get(ax + dx, eyeY + dy);
      if (!cur) continue;
      // Preserve Hijab inner-frame corners so face opening stays neatly rounded
      if (isHijab && (dx === -3 || dx === 2) && (dy === -1 || dy === 2) && rgbEq(cur, tok.H)) {
        continue;
      }
      let bgCol = tok.S;
      if (!sp) {
        bgCol = tok.S;
      } else if (sid === 'sheep') {
        if ((dx === -3 || dx === 2) && dy === -1 && rgbEq(cur, tok.S) && !rgbEq(tok.S, tok.face)) continue;
        bgCol = tok.face;
      } else if (sid === 'penguin' || sid === 'panda') {
        bgCol = tok.W;
      } else if (sid === 'owl') {
        bgCol = tok.L;
      } else if (sid === 'duck' || sid === 'koala') {
        bgCol = tok.S;
      } else if (sid === 'raccoon') {
        bgCol = dy <= 0 ? tok.D : (dx >= -2 && dx <= 1 ? tok.L : tok.S);
      } else if (dy >= 1) {
        const wideMuz = sp.muz === 2;
        bgCol = (wideMuz || (dx >= -2 && dx <= 1)) ? tok.L : tok.S;
      }
      g.set(ax + dx, eyeY + dy, bgCol);
    }
  }

  // Scrub stray vector mouth/chin dark pixels at dy = +3..+4 for all Archetypes 1-6
  const chinBg = !sp ? tok.S
    : sid === 'sheep' ? tok.face
    : (sid === 'penguin' || sid === 'panda') ? tok.W
    : sid === 'owl' ? tok.L
    : (sid === 'duck' || sid === 'koala') ? tok.S
    : tok.S;
  scrubStrayChinPixels(g, ax, eyeY, tok, chinBg);

  // Also clear any stray dark vector eye/brow pixels on Owl discs or Elder forehead
  if (sid === 'owl') {
    for (let dx = -3; dx <= 2; dx++) {
      const cur = g.get(ax + dx, eyeY - 2);
      if (cur && rgbEq(cur, tok.E)) g.set(ax + dx, eyeY - 2, tok.L);
    }
  }
  if (!sp && o.age === 'Elder') {
    for (let dx = -3; dx <= 2; dx++) {
      const cur = g.get(ax + dx, eyeY - 2);
      if (cur && !rgbEq(cur, tok.S) && !rgbEq(cur, tok.H)) {
        g.set(ax + dx, eyeY - 2, tok.S);
      }
    }
  }

  // --- Archetype 1: Human ---
  if (!sp) {
    setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
    setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);
    if (tok.K) {
      if (!isHijab || !rgbEq(g.get(ax - 3, eyeY + 1), tok.H)) setIfOpaque(-3, 1, tok.K);
      if (!isHijab || !rgbEq(g.get(ax + 2, eyeY + 1), tok.H)) setIfOpaque(2, 1, tok.K);
    }
    if (o.age === 'Elder') {
      const browCol = rgbEq(tok.H, tok.S) ? tok.D : tok.H;
      if (rgbEq(g.get(ax - 2, eyeY - 2), tok.S) && rgbEq(g.get(ax + 1, eyeY - 2), tok.S)) {
        g.set(ax - 2, eyeY - 2, browCol);
        g.set(ax + 1, eyeY - 2, browCol);
      }
    }
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  // --- Archetype 5: Mask / Eye-Patch (Raccoon, Panda) ---
  if (sid === 'raccoon') {
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = -3; dx <= 2; dx++) setIfOpaque(dx, dy, tok.D);
    }
    setIfOpaque(-3, -1, tok.W);
    setIfOpaque(2, -1, tok.W);
    setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
    setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);
    setIfOpaque(-1, 1, tok.E);  setIfOpaque(0, 1, tok.E);
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  if (sid === 'panda') {
    // Scrub Pass-1 diagonal vector eye-patch bleed across dx = -4..+3, dy = -2..+2
    // so dark ears (dy <= -3) stay cleanly separated from the face by a white forehead row (dy = -2)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -4; dx <= 3; dx++) {
        const cur = g.get(ax + dx, eyeY + dy);
        if (cur && (rgbEq(cur, tok.P) || rgbEq(cur, tok.D) || rgbEq(cur, tok.E))) {
          g.set(ax + dx, eyeY + dy, tok.W);
        }
      }
    }
    // Self-contained symmetrical 3x2 dark charcoal panda eye patches (-4..-2 & +1..+3, dy=-1..0)
    // with centered 1x2 black eyes inside and a clean white muzzle row (dy=+1) for the nose (no mustache bleed!)
    for (let dy = -1; dy <= 0; dy++) {
      setIfOpaque(-4, dy, tok.P); setIfOpaque(-3, dy, tok.E); setIfOpaque(-2, dy, tok.P);
      setIfOpaque(1, dy, tok.P);  setIfOpaque(2, dy, tok.E);  setIfOpaque(3, dy, tok.P);
    }
    // Crisp dark nose on pure white muzzle
    setIfOpaque(-1, 1, tok.E);  setIfOpaque(0, 1, tok.E);
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  // --- Archetype 6: Birds (Penguin, Duck, Owl) ---
  if (sid === 'owl') {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -3; dx <= 2; dx++) setIfOpaque(dx, dy, tok.W);
    }
    setIfOpaque(-1, -1, tok.L); setIfOpaque(0, -1, tok.L);
    setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
    setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);
    for (let dy = 1; dy <= 2; dy++) {
      setIfOpaque(-1, dy, tok.NB);
      setIfOpaque(0, dy, tok.NB);
    }
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  if (sid === 'penguin' || sid === 'duck') {
    setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
    setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);
    if (sid === 'penguin') {
      for (let dy = 1; dy <= 2; dy++) {
        setIfOpaque(-1, dy, tok.NB);
        setIfOpaque(0, dy, tok.NB);
      }
    } else {
      for (let dy = 1; dy <= 2; dy++) {
        for (let dx = -2; dx <= 1; dx++) setIfOpaque(dx, dy, tok.NB);
      }
    }
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  // --- Special Pattern: Mask / Patch / Dark Fur Contrast ---
  if (pat === 'Mask') {
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = -3; dx <= 2; dx++) setIfOpaque(dx, dy, tok.D);
    }
    setIfOpaque(-3, -1, tok.W);
    setIfOpaque(2, -1, tok.W);
  } else if (pat === 'Patch') {
    // Scrub Pass-1 vector patch halo (e.g. Biscuit's light-gray F.dk ellipse at dy=-2 / dx=+3) before stamping clean patch
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = 0; dx <= 3; dx++) {
        const cur = g.get(ax + dx, eyeY + dy);
        if (cur && (rgbEq(cur, tok._rawDk) || rgbEq(cur, tok.D))) {
          g.set(ax + dx, eyeY + dy, dy >= 1 && dx <= 1 && sp.muz ? tok.L : tok.S);
        }
      }
    }
    // Unified single-tone dark eye patch around right eye with crisp white glint
    for (let dy = -1; dy <= 1; dy++) {
      setIfOpaque(1, dy, tok.D);
      setIfOpaque(2, dy, tok.D);
    }
    setIfOpaque(2, -1, tok.W);
  } else if (!tok._mono && tok._isDarkFur && !sp.wool) {
    // Very dark fur contrast (e.g. Suki the Charcoal cat, Cocoa): crisp 1px outer white glint
    setIfOpaque(-3, -1, tok.W);
    setIfOpaque(2, -1, tok.W);
  }

  // --- Archetype 3 Special: Koala (wider-set eyes so 2x2 big nose never fuses into a U-blob!) ---
  if (sid === 'koala') {
    setIfOpaque(-3, -1, tok.E); setIfOpaque(-3, 0, tok.E);
    setIfOpaque(2, -1, tok.E);  setIfOpaque(2, 0, tok.E);
    setIfOpaque(-1, 0, tok.E);  setIfOpaque(0, 0, tok.E);
    setIfOpaque(-1, 1, tok.E);  setIfOpaque(0, 1, tok.E);
    if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
    return;
  }

  // --- Standard Symmetrical 1x2 Animal Eyes (Archetypes 2, 3, 4) ---
  setIfOpaque(-2, -1, tok.E); setIfOpaque(-2, 0, tok.E);
  setIfOpaque(1, -1, tok.E);  setIfOpaque(1, 0, tok.E);

  // --- Archetype 2: Cat / Hamster / Tiger ---
  if (sid === 'cat' || sid === 'hamster' || sid === 'tiger') {
    setIfOpaque(-1, 1, tok.NP);
    setIfOpaque(0, 1, tok.NP);
    if (sid === 'hamster') {
      setIfOpaque(-1, 2, tok.W);
      setIfOpaque(0, 2, tok.W);
    }
  }
  // --- Archetype 3: Rabbit / Deer / Sheep / Bear ---
  else if (sid === 'rabbit') {
    setIfOpaque(-1, 1, tok.NP);
    setIfOpaque(0, 1, tok.NP);
    if (tok.K) {
      setIfOpaque(-3, 1, tok.K);
      setIfOpaque(2, 1, tok.K);
    }
  } else if (sid === 'bear' || sid === 'deer' || sid === 'sheep') {
    setIfOpaque(-1, 1, tok.E);
    setIfOpaque(0, 1, tok.E);
  }
  // --- Archetype 4: Canine / Brows (Dog, Fox, Red Panda) ---
  else if (sid === 'dog' || sid === 'fox' || sid === 'redpanda') {
    setIfOpaque(-1, 1, tok.E);
    setIfOpaque(0, 1, tok.E);
    // Only stamp brows when BOTH sides have exposed fur (keeps symmetry under asymmetric caps like Taro)
    if ((sid === 'dog' || sid === 'redpanda') && pat !== 'Mask' && pat !== 'Patch') {
      const leftFur = rgbEq(g.get(ax - 2, eyeY - 2), tok.S) || rgbEq(g.get(ax - 2, eyeY - 2), tok.L);
      const rightFur = rgbEq(g.get(ax + 1, eyeY - 2), tok.S) || rgbEq(g.get(ax + 1, eyeY - 2), tok.L);
      // Clear any Pass-1 vector brow blobs at dy = -2 first
      for (let dx = -3; dx <= 2; dx++) {
        if (rgbEq(g.get(ax + dx, eyeY - 2), tok.L)) g.set(ax + dx, eyeY - 2, tok.S);
      }
      if (leftFur && rightFur) {
        g.set(ax - 2, eyeY - 2, tok.L);
        g.set(ax + 1, eyeY - 2, tok.L);
      }
    }
  } else {
    setIfOpaque(-1, 1, tok.E);
    setIfOpaque(0, 1, tok.E);
  }

  if (o.acc === 'Glasses') stampGlasses(g, ax, eyeY, tok, isKid);
}

// Micro-accessory stamp: crisp pixel glasses (leaves eye pixels & center nose/beak untouched)
function stampGlasses(g, ax, eyeY, tok, isKid) {
  const F = tok.F;
  const set = (dx, dy) => {
    if (g.get(ax + dx, eyeY + dy)) g.set(ax + dx, eyeY + dy, F);
  };
  // Top rims above each lens (-3..-2 and +1..+2)
  set(-3, -2); set(-2, -2);
  set(1, -2);  set(2, -2);
  // Outer temples (-4, +3) and center bridge (-1..0) at eyeY - 1
  set(-4, -1); set(-1, -1); set(0, -1); set(3, -1);
  // Lower outer sides at eyeY
  set(-4, 0);  set(3, 0);
  // Bottom rims under each lens (open half-rim on Kid so small face isn't crowded;
  // also keeps (-1..0, +1) open for animal noses/beaks!)
  if (!isKid) {
    set(-3, 1); set(-2, 1);
    set(1, 1);  set(2, 1);
  }
}

// Leg/Shoe Separation Polish: prevent two feet/legs from fusing into a 4px mono-stump at 0.5x scale
// Applies to all outfits whose legs/shoes show below the hem (skips only full-length kimono 'robe')
function polishLegSeparation(g, T, ax, ay, isKid) {
  if (T && T.shape === 'robe') return;

  // Kid case: bottom shoe row (y=ay) often already has 1px feet at (ax-2, ay) & (ax+1, ay)
  // while leg rows above (ay-2..ay-1) fuse into a 4px block. Spread legs & widen shoes to crisp 2px boots!
  if (isKid && !g.get(ax - 1, ay) && !g.get(ax, ay) && g.get(ax - 2, ay) && g.get(ax + 1, ay)) {
    const lShoe = g.get(ax - 2, ay), rShoe = g.get(ax + 1, ay);
    if (!g.get(ax - 3, ay) && !g.get(ax + 2, ay)) {
      g.set(ax - 3, ay, lShoe);
      g.set(ax + 2, ay, rShoe);
    }
    for (let dy = 1; dy <= 3; dy++) {
      const y = ay - dy;
      if (y < 0 || g.get(ax - 3, y) || g.get(ax + 2, y)) break;
      const lOut = g.get(ax - 2, y), lIn = g.get(ax - 1, y);
      const rIn = g.get(ax, y), rOut = g.get(ax + 1, y);
      if (!lOut || !lIn || !rIn || !rOut) break;
      g.set(ax - 3, y, lOut); g.set(ax - 2, y, lIn);
      g.clear(ax - 1, y);     g.clear(ax, y);
      g.set(ax + 1, y, rIn);  g.set(ax + 2, y, rOut);
    }
    return;
  }

  if (!g.get(ax - 1, ay) || !g.get(ax, ay)) return;

  // Measure horizontal foot span at y = ay
  let minX = ax - 1, maxX = ax;
  while (minX > 0 && g.get(minX - 1, ay)) minX--;
  while (maxX < g.w - 1 && g.get(maxX + 1, ay)) maxX++;
  const span = maxX - minX + 1;

  if (span >= 5) {
    // Wide touching shoes/paws (>= 5px): carve crisp center gap so two boots/paws separate cleanly
    g.clear(ax - 1, ay);
    g.clear(ax, ay);
    if (g.get(ax - 2, ay - 1) && g.get(ax + 1, ay - 1)) {
      g.clear(ax - 1, ay - 1);
      g.clear(ax, ay - 1);
    }
    // Also align any 4px touching pants rows directly above separated paws
    for (let dy = 2; dy <= (isKid ? 3 : 4); dy++) {
      const y = ay - dy;
      if (y < 0 || g.get(ax - 3, y) || g.get(ax + 2, y)) break;
      const lOut = g.get(ax - 2, y), lIn = g.get(ax - 1, y);
      const rIn = g.get(ax, y), rOut = g.get(ax + 1, y);
      if (!lOut || !lIn || !rIn || !rOut) break;
      g.set(ax - 3, y, lOut); g.set(ax - 2, y, lIn);
      g.clear(ax - 1, y);     g.clear(ax, y);
      g.set(ax + 1, y, rIn);  g.set(ax + 2, y, rOut);
    }
    return;
  }

  // Standard 0.5x kitcore legs/shoes (including visible legs under dress & coat hems) rasterize
  // as a 4px touching block (ax-2..ax+1). Spread outward 1px until reaching the wider hem/torso!
  if (span === 4 && minX === ax - 2 && maxX === ax + 1) {
    const legRows = isKid ? 2 : 4;
    for (let dy = 0; dy <= legRows; dy++) {
      const y = ay - dy;
      if (y < 0) break;
      // Stop as soon as we reach the wider torso, coat, or dress hem
      if (g.get(ax - 3, y) || g.get(ax + 2, y)) break;
      const lOut = g.get(ax - 2, y), lIn = g.get(ax - 1, y);
      const rIn = g.get(ax, y), rOut = g.get(ax + 1, y);
      if (!lOut || !lIn || !rIn || !rOut) break;
      g.set(ax - 3, y, lOut);
      g.set(ax - 2, y, lIn);
      g.clear(ax - 1, y);
      g.clear(ax, y);
      g.set(ax + 1, y, rIn);
      g.set(ax + 2, y, rOut);
    }
  }
}

// Build & cache one Solution D + Tinted Sel-Out resident sprite (34x42 grid, anchor 17,36)
const _residentCache = new Map();
const RESIDENT_CACHE_MAX = 512;

function residentCacheKey(o, palId, scale) {
  return [
    palId,
    scale,
    o.species || 'human',
    o.age || 'Adult',
    o.skin || '',
    o.hair || '',
    o.hairColor || '',
    o.fur || '',
    o.pattern || '',
    o.outfit || 'T-shirt',
    o.color || 'Coral',
    o.acc || 'None',
    o.online === false ? '0' : '1',
    o.look || 0,
  ].join('|');
}

function buildResidentSprite8Bit(o, pal, scale) {
  const sc = scale || 0.5;
  const p = pal || PALETTES.nes;
  const key = residentCacheKey(o, p.id, sc);
  const hit = _residentCache.get(key);
  if (hit) return hit;

  const tok = resolveCitizenTokens(o, p);
  const sp = tok._sp;
  const T = tok._T;
  const gw = 34, gh = 42, ax = 17, ay = 36;
  const ageTable = typeof AGE !== 'undefined' ? AGE : FALLBACK_AGE;
  const A = ageTable[o.age] || ageTable.Adult;
  const isKid = o.age === 'Kid';

  // Pass 1: Clean Auto-Body (no internal outlines, no dither, no ground shadow, NES skin & warm fur calibration)
  const tmp = createPixelCtx(gw, gh, {
    palette: p.id,
    dither: false,
    outline: false,
    skipSubtleTileGrid: true,
    skipShadows: true,
    skinOverride: (!tok._mono && p.id === 'nes') ? (sp ? NES_FUR_OVERRIDE : NES_SKIN_OVERRIDE) : null,
  });
  tmp.setTransform(sc, 0, 0, sc, ax, ay);

  const hasOut = typeof OUT !== 'undefined';
  const prevOut = hasOut ? OUT : true;
  try {
    if (hasOut) OUT = false;
    if (tok._mono) tmp.setMonochrome(true);
    // Strip vector Glasses in Pass 1 so Pass 2 can stamp clean pixel glasses without stray residue
    const drawObj = o.acc === 'Glasses' ? Object.assign({}, o, { acc: 'None' }) : o;
    if (!o.species || o.species === 'human') {
      person(tmp, drawObj, 0, 0);
    } else if (typeof critter === 'function') {
      critter(tmp, drawObj, 0, 0);
    } else {
      person(tmp, drawObj, 0, 0);
    }
  } finally {
    if (hasOut) OUT = prevOut;
  }

  // Copy opaque pixels (alpha >= 200) into integer sprite grid
  const g = createSpriteGrid(gw, gh);
  const buf = tmp.getBuffer();
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = (y * gw + x) << 2;
      if (buf[i + 3] < 200) continue;
      g.set(x, y, [buf[i], buf[i + 1], buf[i + 2]]);
    }
  }

  // Leg/Shoe Separation Polish
  polishLegSeparation(g, T, ax, ay, isKid);

  // Pass 2: Symmetrical Species-Aware Pixel Face & Glasses Stamp
  const headY = Math.round(ay + (-21 - 9 * A.h) * A.s * sc);
  stampCitizenFace(g, o, tok, ax + (o.look || 0), headY, isKid);

  // Pass 3: Single 1px Tinted Sel-Out Outer Silhouette (#0F0F0F for offline monochrome)
  g.applyOutline('selout', p, tok._mono);

  const entry = {
    grid: g,
    anchorX: ax,
    anchorY: ay,
    shadowRx: Math.max(3, Math.round(5 * A.s * (sc / 0.5))),
    shadowRy: Math.max(1, Math.round(2 * (sc / 0.5))),
  };

  if (_residentCache.size >= RESIDENT_CACHE_MAX) {
    const oldest = _residentCache.keys().next().value;
    _residentCache.delete(oldest);
  }
  _residentCache.set(key, entry);
  return entry;
}

function blitSpriteToPixelCtx(pctx, sprite, cx, cy, pal, mono) {
  const t = pctx.getTransform();
  const px = Math.round(t.a * cx + t.c * cy + t.e);
  const py = Math.round(t.b * cx + t.d * cy + t.f);
  const buf = pctx.getBuffer();
  const W = pctx.width, H = pctx.height;
  const grid = sprite.grid;

  // 1. 50% checkerboard dithered ground shadow under feet
  const srX = sprite.shadowRx, srY = sprite.shadowRy;
  for (let dy = -srY; dy <= srY; dy++) {
    for (let dx = -srX; dx <= srX; dx++) {
      if ((dx * dx) / (srX * srX + 0.3) + (dy * dy) / (srY * srY + 0.3) > 1) continue;
      const sx = px + dx, sy = py + dy;
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      if (((sx + sy) & 1) !== 0) continue;
      const idx = (sy * W + sx) << 2;
      if (buf[idx + 3] > 0) {
        const q = snapRgb([
          Math.round(buf[idx] * 0.65),
          Math.round(buf[idx + 1] * 0.65),
          Math.round(buf[idx + 2] * 0.72),
        ], pal, mono);
        buf[idx] = q[0]; buf[idx + 1] = q[1]; buf[idx + 2] = q[2]; buf[idx + 3] = 255;
      } else {
        const q = mono ? pal.monoRgb[0] : pal.inkRgb;
        buf[idx] = q[0]; buf[idx + 1] = q[1]; buf[idx + 2] = q[2]; buf[idx + 3] = 255;
      }
    }
  }

  // 2. Blit opaque sprite pixels 1:1
  const x0 = px - sprite.anchorX;
  const y0 = py - sprite.anchorY;
  for (let gy = 0; gy < grid.h; gy++) {
    const sy = y0 + gy;
    if (sy < 0 || sy >= H) continue;
    for (let gx = 0; gx < grid.w; gx++) {
      const col = grid.cells[gy * grid.w + gx];
      if (!col) continue;
      const sx = x0 + gx;
      if (sx < 0 || sx >= W) continue;
      const idx = (sy * W + sx) << 2;
      buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = 255;
    }
  }
}

// Primary 8-bit citizen entry point (Solution D + Tinted Sel-Out + sprite cache)
function drawResident8Bit(pctx, o, cx, cy, scale) {
  if (!pctx || !pctx._isPixelCtx) {
    if (typeof resident === 'function') resident(pctx, o, cx, cy);
    else if (typeof person === 'function') person(pctx, o, cx, cy);
    return;
  }
  const pal = pctx.getPalette ? pctx.getPalette() : PALETTES.nes;
  const sprite = buildResidentSprite8Bit(o, pal, scale || 0.5);
  blitSpriteToPixelCtx(pctx, sprite, cx, cy, pal, o.online === false);
}

function clearResidentCache() {
  _residentCache.clear();
}

// Legacy direct-rasterize helper (used for A/B comparison in citizen-lab)
function drawPixelResident(c, o, cx, cy) {
  if (c._isPixelCtx && o.online === false) {
    c.save();
    c.setMonochrome(true);
    if (!o.species || o.species === 'human') person(c, o, cx, cy);
    else if (typeof critter === 'function') critter(c, o, cx, cy);
    c.restore();
  } else if (typeof resident === 'function') {
    resident(c, o, cx, cy);
  } else if (typeof person === 'function') {
    person(c, o, cx, cy);
  }
}

global.PixelArt = {
  PALETTES,
  DENSITIES,
  NES_SKIN,
  NES_SKIN_OVERRIDE,
  FONT3X5,
  createPixelCtx,
  drawResident8Bit,
  buildResidentSprite8Bit,
  blitSpriteToPixelCtx,
  clearResidentCache,
  drawPixelResident,
};
})(typeof window !== 'undefined' ? window : globalThis);
