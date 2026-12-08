// Light and weather over the finished map. Nothing here touches the raster cache: the town is drawn once, by day, and these passes go on top.
//   Atmosphere.collect(W, TownLens) -> { windows: [{ o, q: [[x, y] x 4] }], lamps: [{ o, x, y, gx, gy, r, tint }] }   in world pixels, hidden ones left out
//   Atmosphere.night(ctx, view, lights, isLit)  after the night tint: pools of lamp light, lit windows, bulbs
//   Atmosphere.dayTint(minute, kind) -> [[color, alpha, blend], ...]         sunrise, sunset and night: the colour of the light at this minute
//   Atmosphere.weather(ctx, view, kind, now)    rain, petals and coastal sun, in screen space but moving with the map
// view = { z, vw, vh, x0, y0, x1, y1 (world pixels in sight), sx(wx), sy(wy), style: 'cartoon' | 'clean' | 'pixel', glow: 0..1, night: 0..1, still: no motion }
const Atmosphere = (() => {
'use strict';
// ---------- where the light comes from ----------
// The art kit paints every pane in one of these colours, so the windows are found by drawing each building once into a recorder.
const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
const GLASS = new Set(); for (const c of ['#BFE3F2', '#BFE3F5', '#FFF6E0', '#FFE9B8', '#FFE3A0', '#4A382F']) { GLASS.add(c.toLowerCase()); GLASS.add(shade(c, 0.83)); }
function recorder() {
  let m = [1, 0, 0, 1, 0, 0], path = [], poly = true; const stack = [], fills = [];
  const at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], mul = (a, b, c, d, e, f) => { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; };
  const own = {
    fills, save() { stack.push(m); }, restore() { m = stack.pop() || m; }, translate(x, y) { mul(1, 0, 0, 1, x, y); }, scale(x, y) { mul(x, 0, 0, y, 0, 0); }, rotate(a) { mul(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0); }, transform: mul, setTransform(...a) { m = a.length === 6 ? a : m; },
    beginPath() { path = []; poly = true; }, moveTo(x, y) { if (path.length) poly = false; path.push(at(x, y)); }, lineTo(x, y) { path.push(at(x, y)); }, closePath() {},
    fill() { if (path.length > 2) fills.push({ p: path, poly, col: typeof own.fillStyle === 'string' ? own.fillStyle.toLowerCase() : '' }); }, measureText: () => ({ width: 0 }), fillStyle: '',
  };
  const round = (x, y, rx, ry) => { poly = false; for (let i = 0; i < 12; i++) path.push(at(x + Math.cos(i * Math.PI / 6) * rx, y + Math.sin(i * Math.PI / 6) * ry)); };
  Object.assign(own, { arc: (x, y, r) => round(x, y, r, r), ellipse: (x, y, rx, ry) => round(x, y, rx, ry), quadraticCurveTo(a, b, x, y) { poly = false; path.push(at(x, y)); }, bezierCurveTo(a, b, c, d, x, y) { poly = false; path.push(at(x, y)); }, arcTo(a, b) { poly = false; path.push(at(a, b)); }, rect(x, y, w, h) { path.push(at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)); } });
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
}
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const BULBS = { // pixels from the middle of the footprint: [dx, dy, size of the pool, tint]
  'k:lamp': [[0, -48, 1, 0]], 'k:lamp/jp': [[-9, -33, 0.7, 0], [9, -33, 0.7, 1]], 'k:toro': [[0, -22, 0.55, 0]], 'z:hospital-sign': [[0, -26, 0.8, 0]], 'k:lighthouse': [[0, -128, 2.4, 0]],
  'k:strings': [[-51, -44, 0.5, 1], [-17, -37, 0.5, 0], [17, -19, 0.5, 1], [51, 8, 0.5, 0]].map(([x, y, r, t]) => [x, x / 2 - 40, r, t]),
};
function collect(W, Lens) {
  const C = 256, grid = new Map(), windows = [], lamps = []; // whatever stands in front hides a light, found through a coarse grid of bounding boxes
  for (const o of W.OBJ) { if (o.kit === 'deck' || o.skip) continue; for (let j = Math.floor(o.bb[1] / C); j <= Math.floor(o.bb[3] / C); j++) for (let i = Math.floor(o.bb[0] / C); i <= Math.floor(o.bb[2] / C); i++) { const k = i * 100003 + j, a = grid.get(k); if (a) a.push(o); else grid.set(k, [o]); } }
  const drawn = new Map(), shapes = o => { let f = drawn.get(o); if (!f) { const r = recorder(); W.drawObj(r, o); f = r.fills; drawn.set(o, f); } return f; };
  const hidden = (o, x, y) => { // by a hill, or by anything solid that is painted later
    const t = W.pick ? W.pick(x, y) : null; if (t && t[0] + t[1] > o.nd) return true;
    for (const b of grid.get(Math.floor(x / C) * 100003 + Math.floor(y / C)) || []) if (b.s > o.s && x >= b.bb[0] && x <= b.bb[2] && y >= b.bb[1] && y <= b.bb[3] && shapes(b).some(f => f.col[0] === '#' && inside(f.p, x, y))) return true;
    return false;
  };
  const hiddenByHouse = (o, x, y) => (grid.get(Math.floor(x / C) * 100003 + Math.floor(y / C)) || []).some(b => b.s > o.s && Lens.isBuilding(b) && x >= b.bb[0] && x <= b.bb[2] && y >= b.bb[1] && y <= b.bb[3] && shapes(b).some(f => f.col[0] === '#' && inside(f.p, x, y)));
  for (const o of W.OBJ) {
    const e = Lens.entry(o);
    if (e && (e.beh === 'lamp' || e.beh === 'beacon')) {
      const gx = (o.x + o.w / 2 - o.y - o.h / 2) * 32, gy = (o.x + o.w / 2 + o.y + o.h / 2) * 16 - (o.z || 0);
      for (const [dx, dy, r, tint] of BULBS[Lens.keyOf(o)] || []) {
        const px = gx + dx, py = gy + (Lens.keyOf(o) === 'k:strings' ? dx / 2 : 0); let ground = 1; // how much of the pool reaches the eye: light on the street must not lie on the roof in front of it
        for (const k of [1, 0.72, 0.5, 0.34, 0]) { ground = k; if (k && ![[0, -2], [40, 0], [-40, 0], [0, 20], [28, 14], [-28, 14], [0, -20]].some(([a, b]) => hiddenByHouse(o, px + a * r * k, py + b * r * k))) break; }
        if (!hidden(o, px, gy + dy)) lamps.push({ o, x: px, y: gy + dy, gx: px, gy: py, r, tint, ground });
      }
    }
    if (!Lens.isBuilding(o)) continue;
    const fills = shapes(o);
    fills.forEach((f, i) => {
      if (!f.poly || f.p.length !== 4 || !GLASS.has(f.col)) return;
      const half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [a, b, c, d] = f.p;
      for (const q of [f.p, [a, b, half(b, c), half(a, d)]]) { // the whole pane, or the lower half of one that sits deep under its eaves
        const x = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, y = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
        if (fills.some((g, k) => k > i && g.col[0] === '#' && inside(g.p, x, y)) || hidden(o, x, y)) continue; // a roof, a curtain or a sign of its own, or something else, in front of it
        windows.push({ o, q, x, y, n: i }); break;
      }
    });
  }
  return { windows, lamps };
}

// ---------- night ----------
const WARM = ['255,214,140', '255,150,96'], sprites = new Map();
function pool(tint, pixel) { // one soft (or, in 8-bit, three hard steps of) light, drawn once and stamped for every lamp
  const key = tint + (pixel ? 'p' : ''); if (sprites.has(key)) return sprites.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = pixel ? 48 : 128; c.height = c.width / 2;
  if (pixel) {
    const im = g.createImageData(48, 24), [r, gg, b] = WARM[tint].split(',').map(Number);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot((x - 23.5) / 24, (y - 11.5) / 12), a = d < 0.38 ? 105 : d < 0.68 ? 62 : d < 1 && (x + y) % 2 ? 50 : 0, i = (y * 48 + x) * 4; im.data[i] = r; im.data[i + 1] = gg; im.data[i + 2] = b; im.data[i + 3] = a; }
    g.putImageData(im, 0, 0);
  } else {
    g.scale(1, 0.5); const f = g.createRadialGradient(64, 64, 2, 64, 64, 64); f.addColorStop(0, `rgba(${WARM[tint]},.62)`); f.addColorStop(0.35, `rgba(${WARM[tint]},.28)`); f.addColorStop(1, `rgba(${WARM[tint]},0)`); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  }
  sprites.set(key, c); return c;
}
function night(ctx, v, lights, isLit) {
  if (v.glow <= 0) return;
  const px = v.style === 'pixel', z = v.z, near = (x, y, m) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = !px;
  if (z >= 0.2) { // pools on the ground, then the light around the bulb
    ctx.globalAlpha = v.glow * (v.style === 'clean' ? 0.75 : 1);
    for (const l of lights.lamps) { if (!l.ground || !near(l.gx, l.gy, 160)) continue; const w = 116 * l.r * l.ground * z, x = v.sx(l.gx) - w / 2, y = v.sy(l.gy) - w / 4; ctx.drawImage(pool(l.tint, px), px ? Math.round(x) : x, px ? Math.round(y) : y, w, w / 2); }
    if (z >= 0.35) for (const l of lights.lamps) { if (!near(l.x, l.y, 60)) continue; const w = 34 * Math.max(0.7, l.r) * z; ctx.drawImage(pool(l.tint, px), v.sx(l.x) - w / 2, v.sy(l.y) - w / 2, w, w); }
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = v.glow;
  const paint = new Path2D(), halo = new Path2D(); let n = 0; // all lit panes in one fill
  for (const w of lights.windows) {
    if (!near(w.x, w.y, 30) || !isLit(w)) continue; n++;
    const a = w.q.map(p => [v.sx(p[0]), v.sy(p[1])]);
    if (z < 0.3) { const s = Math.max(1.2, 7 * z); paint.rect(Math.round(v.sx(w.x) - s / 2), Math.round(v.sy(w.y) - s / 2), s, s); continue; }
    paint.moveTo(a[0][0], a[0][1]); paint.lineTo(a[1][0], a[1][1]); paint.lineTo(a[2][0], a[2][1]); paint.lineTo(a[3][0], a[3][1]); paint.closePath();
    if (!px && z >= 0.45) { halo.moveTo(a[0][0], a[0][1]); halo.lineTo(a[1][0], a[1][1]); halo.lineTo(a[2][0], a[2][1]); halo.lineTo(a[3][0], a[3][1]); halo.closePath(); }
  }
  if (n) { if (!px) { ctx.strokeStyle = 'rgba(255,190,92,.3)'; ctx.lineWidth = 5 * z; ctx.lineJoin = 'round'; ctx.stroke(halo); } ctx.fillStyle = px ? '#FCE0A8' : '#FFD98A'; ctx.globalAlpha = v.glow * (px ? 0.95 : 0.86); ctx.fill(paint); }
  ctx.globalAlpha = v.glow; ctx.fillStyle = px ? '#FCFCFC' : '#FFF6D6'; ctx.beginPath();
  for (const l of lights.lamps) { if (!near(l.x, l.y, 20)) continue; const s = Math.max(1.4, 5 * Math.min(1.6, Math.max(0.7, l.r)) * z), x = v.sx(l.x), y = v.sy(l.y); if (px) ctx.rect(Math.round(x - s / 2), Math.round(y - s / 2), Math.ceil(s), Math.ceil(s)); else { ctx.moveTo(x + s / 2, y); ctx.arc(x, y, s / 2, 0, 6.2832); } }
  ctx.fill(); ctx.restore(); return n;
}

// ---------- the light of the hour ----------
// Two layers: one multiplied with the map (the colour of the light itself: shadows go violet, walls go gold) and one laid over it (the haze).
// [minute, light r g b, how much of it, haze r g b, how much of it, night]
const SUN = [
  [270, 150, 150, 205, 0.0, 120, 110, 170, 0.0, 1],       // 4:30 the night as it is
  [300, 176, 150, 206, 0.35, 120, 96, 150, 0.04, 0.92],    // 5:00 violet
  [325, 236, 160, 186, 0.55, 240, 128, 150, 0.10, 0.6],    // 5:25 rose
  [345, 255, 186, 150, 0.60, 255, 158, 118, 0.13, 0.3],    // 5:45 the sun comes up
  [365, 255, 216, 158, 0.50, 255, 202, 120, 0.10, 0.08],   // 6:05 gold
  [390, 255, 240, 210, 0.0, 255, 226, 160, 0.0, 0],        // 6:30 day
  [990, 255, 236, 196, 0.0, 255, 214, 130, 0.0, 0],        // 16:30 day
  [1020, 255, 220, 158, 0.50, 255, 204, 112, 0.08, 0],     // 17:00 golden hour
  [1050, 255, 194, 128, 0.62, 255, 164, 84, 0.12, 0.02],   // 17:30 orange
  [1074, 250, 160, 142, 0.64, 248, 122, 108, 0.14, 0.1],   // 17:54 rose
  [1094, 208, 140, 172, 0.58, 206, 98, 138, 0.11, 0.28],   // 18:14 dusk
  [1110, 170, 136, 192, 0.45, 140, 92, 156, 0.07, 0.46],   // 18:30 blue hour
  [1170, 150, 150, 205, 0.0, 120, 110, 170, 0.0, 1],       // 19:30 night
];
const CLEAR = { rain: 0.25, overcast: 0.45, breeze: 0.95, sunny: 1, sakura: 1 }; // how much of the sun comes through the clouds
function sunAt(minute) {
  const m = ((minute % 1440) + 1440) % 1440, n = SUN.length; if (m <= SUN[0][0] || m >= SUN[n - 1][0]) return SUN[0];
  let i = 1; while (SUN[i][0] < m) i++; const a = SUN[i - 1], b = SUN[i], f = (m - a[0]) / (b[0] - a[0]); return a.map((v, k) => v + (b[k] - v) * f);
}
/** 0 by day, 1 at night. */
const nightAt = minute => sunAt(minute)[9];
function dayTint(minute, kind) {
  const s = sunAt(minute), k = CLEAR[kind] ?? 1, rgb = i => `rgb(${Math.round(s[i])},${Math.round(s[i + 1])},${Math.round(s[i + 2])})`, out = [];
  if (s[4] * k > 0.004) out.push([rgb(1), +(s[4] * k).toFixed(3), 'multiply']);
  if (s[8] * k > 0.004) out.push([rgb(5), +(s[8] * k).toFixed(3), 'source-over']);
  if (s[9] > 0.004) out.push(['rgb(24,30,78)', +(0.5 * s[9]).toFixed(3), 'source-over']);
  return out;
}
function light(ctx, v, minute, kind) {
  ctx.save(); for (const [color, alpha, blend] of dayTint(minute, kind)) { ctx.globalCompositeOperation = blend; ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(0, 0, v.vw, v.vh); } ctx.restore();
}

// ---------- weather ----------
const h1 = (i, s) => { const n = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return n - Math.floor(n); }, mod = (a, n) => ((a % n) + n) % n;
const TINT = { rain: ['96,112,140', 0.2], overcast: ['122,132,150', 0.13], breeze: ['190,232,255', 0.05], sunny: ['255,214,130', 0.08], sakura: ['255,196,214', 0.07] };
function tint(ctx, v, kind) { const t = TINT[kind]; if (!t) return; ctx.fillStyle = `rgba(${t[0]},${(t[1] * (kind === 'rain' || kind === 'overcast' ? 1 - 0.5 * v.night : 1 - v.night)).toFixed(3)})`; ctx.fillRect(0, 0, v.vw, v.vh); }
function weather(ctx, v, kind, now) {
  tint(ctx, v, kind); if (v.still || kind === 'sunny' || kind === 'overcast') return; // no falling things for people who asked for less motion
  const px = v.style === 'pixel', s = now / 1000, W = v.vw + 80, H = v.vh + 80, ox = v.sx(0) * 0.9, oy = v.sy(0) * 0.9, area = v.vw * v.vh / 1e6;
  ctx.save();
  if (kind === 'rain') {
    const n = Math.round(clampN(area * 130, 40, 190)), len = px ? 8 : 15; ctx.beginPath();
    for (let i = 0; i < n; i++) { const sp = 620 + 260 * h1(i, 3), y = mod(h1(i, 2) * H + s * sp + oy, H) - 40, x = mod(h1(i, 1) * W - s * sp * 0.22 + ox, W) - 40; if (px) ctx.rect(Math.round(x / 2) * 2, Math.round(y / 4) * 4, 2, len); else { ctx.moveTo(x, y); ctx.lineTo(x - len * 0.22, y + len); } }
    if (px) { ctx.fillStyle = 'rgba(188,216,252,.7)'; ctx.fill(); } else { ctx.strokeStyle = v.style === 'clean' ? 'rgba(225,238,250,.42)' : 'rgba(225,238,250,.55)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.stroke(); }
  } else { // petals, or in a sea breeze a few streaks of wind
    const petals = kind === 'sakura', n = Math.round(clampN(area * (petals ? 70 : 7), petals ? 24 : 3, petals ? 100 : 12));
    for (let i = 0; i < n; i++) {
      const sp = petals ? 34 + 30 * h1(i, 3) : 150 + 90 * h1(i, 3), y = mod(h1(i, 2) * H + s * sp * (petals ? 1 : 0.12) + oy, H) - 40, x = mod(h1(i, 1) * W + s * sp * (petals ? 0.8 : 1) + ox + (petals ? Math.sin(s * 1.3 + i) * 14 : 0), W) - 40;
      if (petals) { ctx.fillStyle = i % 3 ? '#FBD0DE' : '#F6AFC8'; if (px) ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 4, i % 2 ? 2 : 4); else { ctx.beginPath(); ctx.ellipse(x, y, 4.2, 2.2 + Math.sin(s * 2 + i), s + i, 0, 6.2832); ctx.fill(); if (v.style === 'cartoon') { ctx.strokeStyle = 'rgba(160,80,110,.45)'; ctx.lineWidth = 0.8; ctx.stroke(); } } }
      else { const a = 0.5 * Math.sin(Math.PI * mod(s * 0.35 + h1(i, 5), 1)); ctx.fillStyle = ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; if (px) ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 28, 2); else { ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 18, y - 5, x + 38, y); ctx.stroke(); } }
    }
  }
  ctx.restore();
}
function clampN(v, a, b) { return Math.max(a, Math.min(b, v)); }
return { collect, night, weather, light, dayTint, nightAt };
})();
if (typeof window !== 'undefined') window.Atmosphere = Atmosphere;
