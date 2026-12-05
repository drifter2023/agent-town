// Agent Town zone elements. Plain script: expects the kit core globals (TW, TH, OUT, INK, P, shade, mix, path, ink, poly, circ, ell, ellR,
// half, rr, shadow, line, curve, label, box, quad, faceText, windowOn, icon, gableRoof, building, tile, nature, prop) to be in scope.
(function () {
'use strict';
const LIST = [], FN = {}, ZONES = {};
const WHT = '#FFFFFF', GLASS = '#BFE3F5', WOOD = '#B07A4E', WOODL = '#D2A56E', WOODD = '#8A5A3A', STEEL = '#7A8796', STEELD = '#5F6B7A', STONE = '#C9C5D3', ROCK = '#B4AEC2',
  RED = '#E2564B', YEL = '#F2C14E', BLUE = '#4D8BD6', GRN = '#5DAE52', GRNL = '#6CC05F', WATER = '#86CDEA', SAND = '#F3E2B3', DARK = '#3B3446', DIM = 'rgba(59,47,69,.28)', SHD = 'rgba(40,30,60,.12)';
// E(zone, id, name, w, h, H, ground hint, draw(c, x, y, cx, cy, r))
const E = (zone, id, name, w, h, H, g, fn) => { LIST.push({ id, zone, name, w, h, H, g }); (ZONES[zone] = ZONES[zone] || []).push(id); FN[id] = { fn, w, h }; };
const G = (x, y, h) => { const p = P(x, y); return [p[0], p[1] - (h || 0)]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pk = (r, a) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const fc = (x0, y0, x1, y1, H, b) => (u, v) => G(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, (b || 0) + v * H);
const dia = (c, x, y, w, h, col, lw, m) => { m = m || 0; poly(c, [G(x + m, y + m), G(x + w - m, y + m), G(x + w - m, y + h - m), G(x + m, y + h - m)], col, lw); };
function bar(c, a, b, col, w) { if (OUT) line(c, a, b, INK, w + 1.5); line(c, a, b, col, w); }
function strokePts(c, pts, col, w) { const go = (s, lw) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = s; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }; if (OUT) go(INK, w + 1.5); go(col, w); }
function ring(c, x, y, rx, ry, col, w) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
function arcS(c, x, y, r, a0, a1, col, w) { c.beginPath(); c.arc(x, y, r, a0, a1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
function cyl(c, cx, cy, r, h, col, top, lw) {
  c.beginPath(); c.moveTo(cx + r, cy - h); c.lineTo(cx + r, cy); c.ellipse(cx, cy, r, r / 2, 0, 0, Math.PI); c.lineTo(cx - r, cy - h); c.closePath(); c.fillStyle = col; c.fill(); ink(c, lw || 1.2);
  c.beginPath(); c.moveTo(cx + r, cy - h); c.lineTo(cx + r, cy); c.ellipse(cx, cy, r, r / 2, 0, 0, Math.PI * .42); c.lineTo(cx + r * .25, cy - h); c.closePath(); c.fillStyle = SHD; c.fill();
  if (top) ell(c, cx, cy - h, r, r / 2, top, lw || 1.2);
}
function cone(c, cx, cy, r, ry, h, col, lw) {
  c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx, cy - h); c.lineTo(cx + r, cy); c.ellipse(cx, cy, r, ry, 0, 0, Math.PI); c.closePath(); c.fillStyle = col; c.fill(); ink(c, lw || 1.2);
  c.beginPath(); c.moveTo(cx, cy - h); c.lineTo(cx + r, cy); c.ellipse(cx, cy, r, ry, 0, 0, Math.PI * .4); c.closePath(); c.fillStyle = SHD; c.fill();
}
function mound(c, cx, cy, rx, ry, h, col, lw) { c.beginPath(); c.moveTo(cx + rx, cy); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); c.ellipse(cx, cy, rx, h, 0, Math.PI, Math.PI * 2); c.closePath(); c.fillStyle = col; c.fill(); ink(c, lw || 1.2); }
function pyr(c, x0, y0, w, d, base, h, col, lw, o) { o = o == null ? .06 : o; const A = G(x0 - o, y0 + d + o, base), B = G(x0 + w + o, y0 + d + o, base), C = G(x0 + w + o, y0 - o, base), T = G(x0 + w / 2, y0 + d / 2, base + h); poly(c, [B, C, T], shade(col, .82), lw || 1.2); poly(c, [A, B, T], col, lw || 1.2); return T; }
function arch(c, f, u0, u1, v0, v1, vh, col, lw) { const pts = [f(u0, v0), f(u1, v0)], m = (u0 + u1) / 2, hw = (u1 - u0) / 2; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push(f(m + Math.cos(a) * hw, v1 + Math.sin(a) * vh)); } poly(c, pts, col, lw); }
function scl(c, px, py, s, fn, h) { c.save(); const p = G(px, py, h); c.translate(p[0], p[1]); c.scale(s, s); fn(); c.restore(); }
const nat = (c, kind, px, py, s, h) => scl(c, px, py, s || 1, () => nature(c, kind, -.5, -.5), h);
const prp = (c, kind, px, py, s) => scl(c, px, py, s || 1, () => prop(c, kind, -.5, -.5));
// draw a flat side view standing in the plane along x (or along y when onR)
function side(c, px, py, fn, onR) { c.save(); const p = G(px, py); c.translate(p[0], p[1]); c.transform(1, onR ? -.5 : .5, 0, 1, 0, 0); fn(); c.restore(); }
function hut(c, x, y, w, h, H, wall, roof, R, drop) { shadow(c, ...P(x + w / 2 + .08, y + h / 2 + .08), (w + h) * 13, (w + h) * 6.5); const f = box(c, x, y, w, h, H, wall, null); gableRoof(c, x, y, w, h, H, R, drop || 0, roof, wall); return f; }
function bld(c, x, y, spec, fn, s) { scl(c, x + spec.w / 2, y + spec.h / 2, s || .9, () => { building(c, spec, -spec.w / 2, -spec.h / 2); if (fn) fn(-spec.w / 2, -spec.h / 2); }); }
function wheel(c, p, r, hub) { circ(c, p[0], p[1], r, DARK, 1); circ(c, p[0], p[1], r * .42, hub || STONE, 0); }
function flag(c, p, h, col, lw) { bar(c, p, [p[0], p[1] - h], STEELD, lw || 1.4); poly(c, [[p[0] + .5, p[1] - h], [p[0] + 12, p[1] - h + 3.5], [p[0] + .5, p[1] - h + 7.5]], col, 1); }
function flower(c, px, py, col) { circ(c, px, py, 2.2, col, .7); circ(c, px, py, .8, '#FFF3B0', 0); }
function tuft(c, px, py, col) { line(c, [px - 2, py], [px - 3.5, py - 5], col, 1.3); line(c, [px, py], [px, py - 6], col, 1.3); line(c, [px + 2, py], [px + 3.5, py - 5], col, 1.3); }
function smoke(c, px, py, s) { [[0, 0, 4], [3, -6, 5], [-1, -13, 6]].forEach(([dx, dy, r]) => circ(c, px + dx * s, py + dy * s, r * s, '#F4F6FA', 1)); }
// vehicle along x, nose toward +x, sitting in row y of a len x 1 footprint
function veh(c, x, y, len, o) {
  const x0 = x + .12, y0 = y + .29, w = len - .24, d = .42, b = 3.5, H = o.H || 15;
  shadow(c, ...P(x + len / 2 + .04, y + .58), len * 19, 7.5);
  const f = box(c, x0, y0, w, d, H, o.col, o.top || mix(o.col, '#FFFFFF', .3), b); let cab = null;
  if (o.cab) { const [u0, u1, ch, cc] = o.cab; cab = box(c, x0 + u0 * w, y0, (u1 - u0) * w, d, ch, cc || o.col, mix(cc || o.col, '#FFFFFF', .3), b + H); }
  if (o.stripe) { quad(c, f.L, 0, 1, o.sv || .4, (o.sv || .4) + .16, o.stripe, 0); quad(c, f.R, 0, 1, o.sv || .4, (o.sv || .4) + .16, shade(o.stripe, .84), 0); }
  (o.wheels || [.2, .8]).forEach(u => wheel(c, f.L(u, .04), 4.3));
  [.25, .75].forEach(u => { const s = f.R(u, .28); circ(c, s[0], s[1], 1.5, '#FFE7A3', .7); });
  return { f, cab, x0, y0, w, d, b, H };
}
// small boat hull along x
function hull(c, x, y, col, inner, wd) {
  const h = 6, A = G(x + .1, y + .5, h + 2), B = G(x + .9, y + .5, h + 2), k1 = G(x + .5, y + .5 - wd * 2, h), k2 = G(x + .5, y + .5 + wd * 2, h), kb = G(x + .5, y + .5 + wd * 1.7, -h - 9), m = P(x + .5, y + .55);
  ell(c, m[0], m[1] + 2, 23, 7.5, 'rgba(255,255,255,.4)', 0);
  c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(kb[0], kb[1], B[0], B[1]); c.quadraticCurveTo(k2[0], k2[1], A[0], A[1]); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.2);
  c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(k1[0], k1[1], B[0], B[1]); c.quadraticCurveTo(k2[0], k2[1], A[0], A[1]); c.closePath(); c.fillStyle = inner; c.fill(); ink(c, 1.2);
  [.36, .64].forEach(u => line(c, G(x + u, y + .5 - wd * .8, h), G(x + u, y + .5 + wd * .8, h), WOODD, 2));
  return h;
}
// wooden jetty along y
function jetty(c, x, y, len, x0, x1, rail) {
  const ys = []; for (let v = .15; v < len - .1; v += .55) ys.push(v); ys.push(len - .2);
  ys.forEach(v => [x0, x1].forEach(u => { const p = G(x + u, y + v); rr(c, p[0] - 2.2, p[1] - 7, 4.4, 9, 2, WOODD, 1); }));
  box(c, x + x0, y + .04, x1 - x0, len - .16, 3, WOOD, WOODL, 5);
  for (let v = .25; v < len - .2; v += .22) line(c, G(x + x0, y + v, 8), G(x + x1, y + v, 8), DIM, 1);
  ys.forEach(v => [x0, x1].forEach(u => { const p = G(x + u, y + v, 8); rr(c, p[0] - 2, p[1] - (rail || 5), 4, (rail || 5) + 1, 2, WOODD, 1); }));
  if (rail) [x0, x1].forEach(u => strokePts(c, ys.map(v => G(x + u, y + v, 8 + rail - 1.5)), '#F4EAD8', 1.2));
}
// humped bridge along x across row y
function bridge(c, x, y, len, o) {
  const y0 = y + .14, y1 = y + .86, base = o.base || 3, hh = u => o.rise * Math.sin(Math.PI * u) + base, n = 12, rail = o.rail || 6;
  const Fp = (yy, add) => { const a = []; for (let i = 0; i <= n; i++) a.push(G(x + len * i / n, yy, hh(i / n) + add)); return a; };
  const pu = len > 1 ? [0, .25, .5, .75, 1] : [0, .5, 1];
  if (o.posts) { strokePts(c, Fp(y0, rail + 3), o.col, 1.6); pu.forEach(u => bar(c, G(x + len * u, y0, hh(u)), G(x + len * u, y0, hh(u) + rail + 4), o.col, 1.8)); }
  else poly(c, Fp(y0, rail).concat(Fp(y0, 0).reverse()), shade(o.col, .86), 1.1);
  poly(c, Fp(y0, 0).concat(Fp(y1, 0).reverse()), o.deck, 1.1);
  if (o.arch) {
    const [a0, a1, ah] = o.arch, ap = []; for (let i = 0; i <= 10; i++) ap.push(G(x + len * (a0 + (a1 - a0) * i / 10), y1, ah * Math.sin(Math.PI * i / 10)));
    poly(c, ap, 'rgba(40,30,60,.45)', 0);
    poly(c, [G(x, y1, 0)].concat(ap, [G(x + len, y1, 0)], Fp(y1, rail).reverse()), o.col, 1.3);
    const k = G(x + len * (a0 + a1) / 2, y1, ah); rr(c, k[0] - 2.5, k[1] - 5.5, 5, 6, 1, shade(o.col, 1.08), .9);
    [[.1, .35], [.86, .3], [.2, .1], [.93, .6]].forEach(([u, v]) => { const p = G(x + len * u, y1, hh(u) * v + 1); line(c, [p[0] - 3, p[1] - 1.5], [p[0] + 3, p[1] + 1.5], DIM, 1); });
  } else {
    [.12, .88].forEach(u => { const p = G(x + len * u, y1, 0); rr(c, p[0] - 2, p[1] - hh(u), 4, hh(u) + 1, 1.5, shade(o.col, .8), 1); });
    poly(c, Fp(y1, 0).concat(Fp(y1, -3).reverse()), shade(o.col, .88), 1.1);
  }
  if (o.posts) { pu.forEach(u => bar(c, G(x + len * u, y1, hh(u)), G(x + len * u, y1, hh(u) + rail + 4), o.col, 1.8)); strokePts(c, Fp(y1, rail + 3), o.col, 1.6); strokePts(c, Fp(y1, rail * .5 + 1), o.col, 1.2); }
}
// round open pavilion (gazebo, bandstand)
function pavilion(c, cx, cy, R, ph, rh, roof, floor, n, trim, inner) {
  shadow(c, cx + 3, cy + 2, R + 1, R / 2 + 1); cyl(c, cx, cy, R, 5, '#CFC8BB', floor, 1.2);
  const ps = []; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * (i + .5) / n + .2; ps.push([cx + Math.cos(a) * R * .84, cy - 5 + Math.sin(a) * R * .42]); } ps.sort((a, b) => a[1] - b[1]);
  ps.forEach((p, i) => { if (i === Math.floor(n / 2)) { if (inner) inner(); c.beginPath(); c.ellipse(cx, cy - 5 - ph * .34, R * .84, R * .42, 0, Math.PI * .08, Math.PI * .92); c.strokeStyle = trim; c.lineWidth = 2; c.stroke(); } rr(c, p[0] - 1.7, p[1] - ph, 3.4, ph, 1.5, trim, 1); });
  cone(c, cx, cy - 5 - ph + 2, R + 3, (R + 3) * .42, rh, roof, 1.3);
  for (let i = -3; i <= 3; i++) { const a = Math.PI / 2 + i * .36, p = [cx + Math.cos(a) * (R + 3), cy - 3 - ph + Math.sin(a) * (R + 3) * .42]; circ(c, p[0], p[1] + 1, 2, trim, .8); }
  circ(c, cx, cy - 5 - ph + 2 - rh - 2, 2.4, YEL, 1);
}
// two posts with a board between, standing across the tile along x
function gate(c, x, y, text, post, board, tc, hgt) {
  hgt = hgt || 34; const a = G(x + .1, y + .5), b = G(x + .9, y + .5), F = fc(x + .1, y + .5, x + .9, y + .5, 11, hgt - 13);
  shadow(c, ...P(x + .5, y + .55), 26, 6);
  [a, b].forEach(p => { rr(c, p[0] - 3.2, p[1] - hgt, 6.4, hgt, 1.5, post, 1.2); circ(c, p[0], p[1] - hgt - 2, 3, YEL, 1); });
  quad(c, F, 0, 1, 0, 1, board, 1.2); faceText(c, F, .5, .5, text, text.length > 6 ? 5.6 : 6.6, tc);
}
function fence(c, x0, y0, x1, y1, n, col, h, picket, base) {
  const F = fc(x0, y0, x1, y1, h, base);
  if (picket) { [.4, .75].forEach(v => bar(c, F(0, v), F(1, v), col, 1.4)); for (let i = 0; i <= n * 4; i++) { const p = F(i / (n * 4), 0); poly(c, [[p[0] - 1.7, p[1]], [p[0] - 1.7, p[1] - h + 2], [p[0], p[1] - h], [p[0] + 1.7, p[1] - h + 2], [p[0] + 1.7, p[1]]], col, .9); } }
  else { [.45, .85].forEach(v => bar(c, F(0, v), F(1, v), col, 1.7)); for (let i = 0; i <= n; i++) { const p = F(i / n, 0); rr(c, p[0] - 1.8, p[1] - h - 1, 3.6, h + 1, 1.2, col, 1); } }
}
function puff(c, x, y, r, col, hi) { circ(c, x, y, r, col); if (hi) circ(c, x - r * .35, y - r * .35, r * .28, 'rgba(255,255,255,.35)', 0); }
function wave(c, p, col, w) { c.beginPath(); c.moveTo(p[0] - 7, p[1]); c.quadraticCurveTo(p[0] - 3.5, p[1] - 2.5, p[0], p[1]); c.quadraticCurveTo(p[0] + 3.5, p[1] + 2.5, p[0] + 7, p[1]); c.strokeStyle = col; c.lineWidth = w || 1.3; c.lineCap = 'round'; c.stroke(); }
function faceCirc(c, p, r, col, onR, lw) { c.save(); c.translate(p[0], p[1]); c.transform(1, onR ? -.5 : .5, 0, 1, 0, 0); circ(c, 0, 0, r, col, lw); c.restore(); }
function clockFace(c, p, r, onR) { faceCirc(c, p, r + 1.6, '#8C7A5E', onR, 1); faceCirc(c, p, r, '#FFFDF5', onR, .8); c.save(); c.translate(p[0], p[1]); c.transform(1, onR ? -.5 : .5, 0, 1, 0, 0); line(c, [0, 0], [0, -r * .7], INK, 1.2); line(c, [0, 0], [r * .5, 0], INK, 1.2); c.restore(); }
function crate(c, x0, y0, s, h, base, col) { const f = box(c, x0, y0, s, s, h, col || '#C7864F', mix(col || '#C7864F', '#FFFFFF', .25), base || 0); for (const g of [f.L, f.R]) { line(c, g(.1, .12), g(.9, .88), 'rgba(90,55,30,.5)', 1.2); line(c, g(.1, .88), g(.9, .12), 'rgba(90,55,30,.5)', 1.2); } return f; }
function outline(c, pts, w) { if (!OUT) return; path(c, pts); ink(c, w || 1.4); }
function dune(c, px, py, rx, h, col) {
  c.beginPath(); c.moveTo(px - rx, py); c.quadraticCurveTo(px - rx * .3, py - h * 1.7, px + rx * .2, py - h); c.quadraticCurveTo(px + rx * .7, py - h * .35, px + rx, py); c.quadraticCurveTo(px, py + rx * .32, px - rx, py); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.2);
  c.beginPath(); c.moveTo(px + rx * .2, py - h); c.quadraticCurveTo(px + rx * .7, py - h * .35, px + rx, py); c.quadraticCurveTo(px + rx * .5, py + rx * .2, px + rx * .1, py + rx * .12); c.quadraticCurveTo(px + rx * .35, py - h * .4, px + rx * .2, py - h); c.closePath(); c.fillStyle = 'rgba(190,140,70,.35)'; c.fill();
}
// log lying between two ground points
function logAt(c, a, b, col, w) { const A = [a[0], a[1] - w / 2], B = [b[0], b[1] - w / 2]; bar(c, A, B, col, w); ell(c, B[0], B[1], w * .32, w * .5, '#E9C89A', 1); ell(c, B[0], B[1], w * .12, w * .2, '#C99562', 0); line(c, lerp(A, B, .25), lerp(A, B, .5), DIM, 1); }
// rocky peak on an n x n footprint
function mount(c, x, y, n, Hh, col, snow) {
  const m = .1, L = G(x + m, y + n - m), B = G(x + n - m, y + n - m), R = G(x + n - m, y + m), [cx, cy] = P(x + n / 2, y + n / 2);
  const A = [cx - n * 3, cy - Hh], S = [cx + n * 11, cy - Hh * .68], s1 = [R[0] - n * 2, R[1] - Hh * .3], s2 = [cx + n * 5.5, cy - Hh * .6], k = [L[0] + n * 9, L[1] - Hh * .42];
  poly(c, [B, R, s1, S, s2, A], shade(col, .78)); poly(c, [L, B, A, k], col);
  line(c, lerp(A, L, .38), lerp(A, B, .58), 'rgba(59,47,69,.18)', 1.2); line(c, lerp(A, L, .72), lerp(L, B, .5), 'rgba(59,47,69,.14)', 1.2); line(c, S, lerp(B, R, .5), 'rgba(59,47,69,.2)', 1.2); line(c, lerp(A, B, .45), lerp(B, R, .2), 'rgba(59,47,69,.14)', 1.2);
  if (snow) {
    const a = lerp(A, k, .5), b = lerp(A, B, .2), e = lerp(A, s2, .75), z = (t, d) => { const p = lerp(a, b, t); return [p[0], p[1] + d]; };
    poly(c, [A, b, [b[0] + n * 2.5, b[1] - n * 3], e], '#DCE5F2', 1.1); poly(c, [A, a, z(.25, n * 2.5), z(.45, -n), z(.7, n * 3), b], WHT, 1.1);
    poly(c, [S, lerp(S, s2, .55), [S[0] + n, S[1] + n * 3], lerp(S, s1, .25)], '#F1F5FB', 1);
  }
}
