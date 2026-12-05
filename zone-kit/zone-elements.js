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
// ---------- mountains ----------
E('mountains', 'peak', 'Snowy peak', 3, 3, 146, 'rock', (c, x, y) => { mount(c, x, y, 3, 142, '#B4AEC2', true); nat(c, 'tree-pine', x + .8, y + 2.72, .42); nat(c, 'tree-pine', x + 1.25, y + 2.8, .34); nat(c, 'tree-pine', x + 2.78, y + 1.5, .4); });
E('mountains', 'peak-small', 'Rocky crag', 2, 2, 92, 'rock', (c, x, y) => { mount(c, x, y, 2, 88, '#BDB6C8', true); nat(c, 'rock', x + .55, y + 1.75, .7); nat(c, 'tree-pine', x + 1.8, y + 1.2, .36); });
E('mountains', 'pine-cluster', 'Pine cluster', 1, 1, 54, 'grass', (c, x, y, cx, cy, r) => { const k = () => r() < .25 ? 'tree-snowpine' : 'tree-pine'; nat(c, k(), x + .3, y + .32, .62); nat(c, k(), x + .76, y + .4, .7); nat(c, k(), x + .46, y + .72, .8); });
E('mountains', 'cable-lift', 'Cable lift', 1, 1, 78, 'snow', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 13, 5); ell(c, cx, cy + 2, 12, 5, STONE, 1);
  bar(c, [cx - 9, cy + 2], [cx - 2.5, cy - 62], STEEL, 2.4); bar(c, [cx + 9, cy + 2], [cx + 2.5, cy - 62], STEEL, 2.4);
  [0, .26, .52].forEach(t => { const w0 = 9 - 6.5 * t, w1 = 9 - 6.5 * (t + .24); line(c, [cx - w0, cy + 2 - 64 * t], [cx + w1, cy + 2 - 64 * (t + .24)], STEELD, 1.2); line(c, [cx + w0, cy + 2 - 64 * t], [cx - w1, cy + 2 - 64 * (t + .24)], STEELD, 1.2); });
  rr(c, cx - 14, cy - 67, 28, 5, 2, STEELD, 1.1); line(c, [cx - 30, cy - 74], [cx + 30, cy - 60], INK, 1.2); circ(c, cx - 12, cy - 69, 2.4, YEL, .9); circ(c, cx + 12, cy - 64, 2.4, YEL, .9);
  line(c, [cx + 19, cy - 62.5], [cx + 19, cy - 53], INK, 1.3); rr(c, cx + 11.5, cy - 54, 15, 14, 4, RED, 1.2); rr(c, cx + 13.5, cy - 51.5, 11, 5.5, 1.5, GLASS, .9); line(c, [cx + 12, cy - 43.5], [cx + 26, cy - 43.5], WHT, 1.4);
});
E('mountains', 'ranger-tower', 'Ranger tower', 1, 1, 96, 'grass', (c, x, y, cx, cy) => {
  const lg = (px, py) => bar(c, G(x + px, y + py), G(x + .5 + (px - .5) * .72, y + .5 + (py - .5) * .72, 46), WOODD, 2.2);
  shadow(c, cx + 3, cy + 2, 18, 8); lg(.2, .2); lg(.8, .2); lg(.2, .8);
  line(c, G(x + .2, y + .8, 2), G(x + .72, y + .72, 24), WOODD, 1.3); line(c, G(x + .8, y + .8, 2), G(x + .28, y + .72, 24), WOODD, 1.3); line(c, G(x + .8, y + .8, 2), G(x + .72, y + .28, 24), WOODD, 1.3);
  lg(.8, .8); for (let i = 1; i < 8; i++) { const p = G(x + .5, y + .86 - i * .012, i * 5.6); line(c, [p[0] - 3, p[1]], [p[0] + 3, p[1]], '#6B4A30', 1.2); }
  box(c, x + .18, y + .18, .64, .64, 4, WOOD, WOODL, 46); fence(c, x + .2, y + .8, x + .8, y + .8, 3, WOODD, 7, false, 50); 
  const f = box(c, x + .3, y + .3, .4, .4, 16, '#C99562', null, 50); quad(c, f.L, .18, .82, .35, .8, GLASS, 1); quad(c, f.R, .18, .82, .35, .8, GLASS, 1);
  const T = pyr(c, x + .3, y + .3, .4, .4, 66, 13, '#4E8A5C', 1.2, .1); flag(c, T, 13, RED);
});
E('mountains', 'waterfall', 'Waterfall', 2, 2, 102, 'rock', (c, x, y) => {
  const f = box(c, x + .12, y + .12, 1.76, 1.0, 50, '#A9A3B5', '#C4BED1');
  [[.03, .2, .3, .26], [.1, .52, .4, .5], [.64, .3, .97, .24], [.7, .62, .95, .66], [.2, .78, .36, .8]].forEach(([a, b, d, e]) => line(c, f.L(a, b), f.L(d, e), DIM, 1.1)); [[.08, .25, .6, .3], [.4, .6, .95, .56]].forEach(([a, b, d, e]) => line(c, f.R(a, b), f.R(d, e), DIM, 1.1));
  poly(c, [G(x + .88, y + .12, 50), G(x + 1.2, y + .12, 50), G(x + 1.2, y + 1.12, 50), G(x + .88, y + 1.12, 50)], '#9ADDEA', 1);
  pyr(c, x + .12, y + .12, .76, 1.0, 50, 34, '#B4AEC2', 1.2, 0); pyr(c, x + 1.2, y + .12, .68, 1.0, 50, 22, '#BDB6C8', 1.2, 0);
  const t = G(x + .5, y + .62, 84); poly(c, [t, [t[0] - 7, t[1] + 10], [t[0] - 2, t[1] + 8], [t[0] + 2, t[1] + 12], [t[0] + 7, t[1] + 9]], WHT, 1); nat(c, 'bush', x + 1.6, y + 1.0, .6);
  const pl = P(x + 1.05, y + 1.52); ell(c, pl[0], pl[1], 30, 10, WATER, 1.2); ring(c, pl[0] + 2, pl[1] + 1, 18, 5.5, 'rgba(255,255,255,.6)', 1.2);
  quad(c, f.L, .432, .614, 0, 1, '#BDEBF5', 1.1); [.47, .525, .575].forEach((u, i) => line(c, f.L(u, .08 + i * .05), f.L(u, .92 - i * .07), WHT, 1.5));
  const b = f.L(.52, 0); [[-9, 1, 4.5], [-2, 3, 5.5], [6, 2, 4.5], [1, -2, 4]].forEach(([dx, dy, r]) => circ(c, b[0] + dx, b[1] + dy, r, WHT, .8));
  const k = P(x + .55, y + 1.72); poly(c, [[k[0] - 9, k[1]], [k[0] - 5, k[1] - 8], [k[0] + 3, k[1] - 9], [k[0] + 8, k[1]]], '#9D99A8', 1.1); const k2 = P(x + 1.62, y + 1.6); ell(c, k2[0], k2[1], 6, 4, '#B4B0BE', 1.1); nat(c, 'tree-pine', x + .3, y + 1.45, .4);
});
E('mountains', 'snowman', 'Snowman', 1, 1, 40, 'snow', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 1, 12, 5); line(c, [cx - 6, cy - 19], [cx - 15, cy - 25], WOODD, 1.5); line(c, [cx + 6, cy - 19], [cx + 15, cy - 26], WOODD, 1.5);
  circ(c, cx, cy - 8, 9.5, WHT, 1.2); circ(c, cx, cy - 22, 6.8, WHT, 1.2); rr(c, cx - 7, cy - 18.5, 14, 3.6, 1.8, RED, 1); rr(c, cx + 3, cy - 17, 3.4, 8, 1.5, RED, 1);
  circ(c, cx - 2.4, cy - 23.5, 1, INK, 0); circ(c, cx + 2.4, cy - 23.5, 1, INK, 0); poly(c, [[cx, cy - 22], [cx + 6.5, cy - 20.5], [cx, cy - 20]], '#F08A3C', .8);
  [-10.5, -6.5].forEach(d => circ(c, cx, cy + d, 1.1, INK, 0)); rr(c, cx - 6.5, cy - 30, 13, 2.6, 1.2, DARK, .8); rr(c, cx - 4.2, cy - 36, 8.4, 7, 1.5, DARK, .8); c.fillStyle = RED; c.fillRect(cx - 4.2, cy - 32, 8.4, 1.6);
});
E('mountains', 'cave', 'Cave', 1, 1, 40, 'rock', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 22, 9); mound(c, cx, cy + 2, 22, 10, 36, '#A9A3B5', 1.3); c.beginPath(); c.ellipse(cx - 8, cy - 18, 5, 9, .5, 0, 7); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  half(c, cx + 1, cy + 8, 9.5, 20, DARK, 1.2); circ(c, cx - 1.5, cy - 2, 1, '#FFE27A', 0); circ(c, cx + 2.5, cy - 2, 1, '#FFE27A', 0);
  bar(c, [cx - 9.5, cy + 8], [cx - 8.5, cy - 9], WOODD, 2); bar(c, [cx + 11.5, cy + 8], [cx + 10.5, cy - 9], WOODD, 2); bar(c, [cx - 11, cy - 10], [cx + 13, cy - 10], WOOD, 2.4);
  line(c, [cx + 13, cy - 10], [cx + 13, cy - 5], INK, 1); circ(c, cx + 13, cy - 2.5, 5, 'rgba(255,231,140,.35)', 0); rr(c, cx + 11, cy - 5.5, 4, 6, 1.5, '#FFE27A', 1);
  puff(c, cx - 12, cy - 26, 5, GRNL); puff(c, cx - 6, cy - 31, 4.5, GRN); ell(c, cx - 16, cy + 5, 5, 3, '#9D99A8', 1);
});
// ---------- lake ----------
E('lake', 'dock', 'Lake dock', 1, 2, 34, 'shallow', (c, x, y) => { jetty(c, x, y, 2, .3, .72, 0); const p = G(x + .7, y + 1.78, 8); bar(c, p, [p[0], p[1] - 20], '#3F4A5A', 1.6); circ(c, p[0], p[1] - 22, 3.4, '#FFE7A3', 1); const q = G(x + .3, y + .9, 8); circ(c, q[0], q[1] - 6, 4.2, RED, 1); circ(c, q[0], q[1] - 6, 1.8, WHT, .8); });
E('lake', 'rowboat', 'Rowboat', 1, 1, 20, 'water', (c, x, y, cx, cy, r) => {
  const h = hull(c, x, y, pk(r, [RED, BLUE, '#F2B23E', '#4FAA7C']), '#F3E2C0', .2);
  [[.1, -1], [.9, 1]].forEach(([v, s]) => { const a = G(x + .5, y + .5 + s * .14, h + 2), b = G(x + .48, y + v, h + 1); bar(c, a, b, WOODL, 1.6); ellR(c, b[0], b[1], 4.5, 2, s * .5, WOOD, .9); });
});
E('lake', 'boathouse', 'Boathouse', 2, 2, 72, 'grass', (c, x, y) => {
  const f = hut(c, x + .1, y + .1, 1.8, 1.7, 30, '#F6EBD8', '#4F8FA8', 22);
  for (let i = 1; i < 5; i++) { line(c, f.L(0, i / 5), f.L(1, i / 5), 'rgba(59,47,69,.14)', 1); line(c, f.R(0, i / 5), f.R(1, i / 5), 'rgba(59,47,69,.14)', 1); }
  arch(c, f.L, .12, .58, 0, .5, .22, '#35506B', 1.2); quad(c, f.L, .12, .58, 0, .18, WATER, 0);
  const b = f.L(.35, .12); poly(c, [[b[0] - 9, b[1] - 3], [b[0] + 9, b[1] + 6], [b[0] + 6, b[1] + 11], [b[0] - 8, b[1] + 3]], RED, 1.1); line(c, [b[0] - 9, b[1] - 3], [b[0] + 9, b[1] + 6], WHT, 1.3);
  quad(c, f.L, .7, .88, 0, .62, '#3F7A91', 1.1); windowOn(c, f.R, .3, .7, .35, .72);
  const s = f.L(.79, .8); circ(c, s[0], s[1], 4.6, RED, 1); circ(c, s[0], s[1], 2, WHT, .8);
  const o = f.R(.5, .12); bar(c, [o[0] - 12, o[1] + 4], [o[0] + 10, o[1] - 14], WOODL, 1.6); bar(c, [o[0] - 7, o[1] + 6], [o[0] + 14, o[1] - 11], WOODL, 1.6);
});
E('lake', 'fishing-spot', 'Fishing spot', 1, 1, 36, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx - 4, cy + 2, 14, 5); [-12, -4].forEach(dx => line(c, [cx + dx, cy], [cx + dx + 1, cy - 8], WOODD, 1.8)); ell(c, cx - 8, cy - 9, 7, 3.4, '#C7864F', 1.1);
  bar(c, [cx - 3, cy - 4], [cx + 15, cy - 31], WOODL, 1.5); line(c, [cx + 15, cy - 31], [cx + 20, cy - 3], 'rgba(59,47,69,.6)', .8); circ(c, cx + 20, cy - 2, 2.4, RED, .9); c.fillStyle = WHT; c.fillRect(cx + 18.2, cy - 2.6, 3.6, 1.2);
  ring(c, cx + 20, cy, 5, 2, 'rgba(255,255,255,.7)', 1);
  cyl(c, cx + 4, cy + 7, 5, 8, '#6FB3E8', '#9ADDEA', 1.1); poly(c, [[cx + 3, cy - 2], [cx + 8, cy - 7], [cx + 8, cy - 1]], '#F08A3C', .9);
  rr(c, cx - 19, cy + 1, 9, 6, 1.5, '#4E8A5C', 1); line(c, [cx - 19, cy + 3], [cx - 10, cy + 3], WHT, 1);
});
E('lake', 'gazebo', 'Lakeside gazebo', 1, 1, 54, 'grass', (c, x, y, cx, cy) => pavilion(c, cx, cy + 1, 21, 26, 18, '#E27D5C', '#F4EAD8', 6, WHT));
E('lake', 'swan-boat', 'Swan pedal boat', 1, 1, 34, 'water', (c, x, y, cx, cy) => {
  ell(c, cx, cy + 3, 24, 7, 'rgba(255,255,255,.45)', 0); ell(c, cx - 1, cy - 5, 17, 8.5, WHT, 1.3); rr(c, cx - 9, cy - 13, 10, 8, 3, '#F58FAD', 1); ellR(c, cx - 5, cy - 6, 10, 5, -.2, '#EEF2F8', 1);
  curve(c, [cx + 11, cy - 7], [cx + 21, cy - 19], [cx + 11, cy - 26], WHT, 4.6); circ(c, cx + 10.5, cy - 27, 3.8, WHT, 1.1); poly(c, [[cx + 13.5, cy - 28.5], [cx + 19.5, cy - 26], [cx + 13.5, cy - 25]], '#F08A3C', .9); circ(c, cx + 11.5, cy - 28, .9, INK, 0);
  poly(c, [[cx - 17, cy - 8], [cx - 23, cy - 13], [cx - 16, cy - 3]], WHT, 1.1);
});
E('lake', 'heron', 'Heron in the reeds', 1, 1, 44, 'shallow', (c, x, y, cx, cy) => {
  [[-15, -20], [-10, -26], [16, -18]].forEach(([dx, h]) => { bar(c, [cx + dx, cy + 3], [cx + dx - 1, cy + h], '#5DAE52', 1.3); rr(c, cx + dx - 2.6, cy + h - 7, 3.6, 9, 1.8, '#8A5A3A', .9); });
  ring(c, cx + 1, cy + 2, 9, 3, 'rgba(255,255,255,.7)', 1.1); line(c, [cx - 1, cy + 2], [cx - 1, cy - 13], '#6B5A4A', 1.4); line(c, [cx + 3, cy + 2], [cx + 3, cy - 13], '#6B5A4A', 1.4);
  ellR(c, cx, cy - 17, 8.5, 5.5, -.35, '#A9B8CC', 1.2); poly(c, [[cx - 6, cy - 14], [cx - 12, cy - 9], [cx - 3, cy - 13]], '#8798B0', 1);
  curve(c, [cx + 5, cy - 20], [cx + 11, cy - 29], [cx + 5, cy - 35], '#DDE5F0', 2.8); circ(c, cx + 5.5, cy - 36, 3.3, '#DDE5F0', 1.1); poly(c, [[cx + 8, cy - 37.5], [cx + 17, cy - 35], [cx + 8, cy - 34.5]], YEL, .9);
  circ(c, cx + 6.3, cy - 36.6, .8, INK, 0); line(c, [cx + 3, cy - 38], [cx - 3, cy - 40], DARK, 1.2);
});
E('lake', 'islet', 'Tiny island', 1, 1, 42, 'water', (c, x, y, cx, cy) => {
  ring(c, cx, cy + 2, 25, 10.5, 'rgba(255,255,255,.6)', 1.4); ell(c, cx, cy + 1, 22, 9.5, SAND, 1.1); ell(c, cx - 1, cy - 1, 16, 6.5, '#A3DA7E', 1);
  nat(c, 'tree-round', x + .44, y + .44, .66); ell(c, cx + 11, cy + 2, 4.5, 3, '#B4B0BE', 1); flower(c, cx - 11, cy + 1, '#F58FAD'); flower(c, cx + 2, cy + 4, YEL);
});
// ---------- river ----------
E('river', 'stone-bridge', 'Stone bridge', 3, 1, 42, 'water', (c, x, y) => {
  bridge(c, x, y, 3, { rise: 12, base: 3, rail: 6, col: '#C9C5D3', deck: '#E4DFEA', arch: [.27, .73, 11] });
  [.04, .96].forEach(u => { const p = G(x + 3 * u, y + .86, 3 + 12 * Math.sin(Math.PI * u) + 6); rr(c, p[0] - 3, p[1] - 5, 6, 6, 1.5, '#DDD8E4', 1); circ(c, p[0], p[1] - 7.5, 2.6, '#FFE7A3', .9); });
});
E('river', 'footbridge', 'Wooden footbridge', 3, 1, 50, 'water', (c, x, y) => bridge(c, x, y, 3, { rise: 5, base: 5, rail: 7, col: WOOD, deck: WOODL, posts: true }));
E('river', 'watermill', 'Watermill', 2, 2, 78, 'grass', (c, x, y) => {
  poly(c, [G(x + .04, y + 1.5), G(x + 1.96, y + 1.5), G(x + 1.96, y + 1.82), G(x + .04, y + 1.82)], WATER, 1);
  const f = hut(c, x + .15, y + .1, 1.7, 1.3, 34, '#F5E9D3', '#B5563F', 20);
  quad(c, f.L, 0, 1, 0, .16, STONE, .9); quad(c, f.R, 0, 1, 0, .16, '#B0ACBB', .9); quad(c, f.L, .7, .88, 0, .6, WOODD, 1.1); windowOn(c, f.R, .32, .68, .36, .72); windowOn(c, f.L, .46, .6, .46, .78);
  const ch = G(x + 1.4, y + .5, 48); rr(c, ch[0] - 4.5, ch[1] - 16, 9, 18, 2, '#9A6450', 1.2);
  side(c, x + .64, y + 1.66, () => {
    const R = 17; c.translate(0, -R - 1); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); if (OUT) { c.strokeStyle = INK; c.lineWidth = 5.6; c.stroke(); } c.strokeStyle = WOODD; c.lineWidth = 4; c.stroke();
    c.beginPath(); c.arc(0, 0, R * .55, 0, Math.PI * 2); c.strokeStyle = '#6B4A30'; c.lineWidth = 1.4; c.stroke();
    for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * Math.PI / 4 + .2); line(c, [0, 0], [R, 0], '#6B4A30', 1.6); rr(c, R - 1.5, -3.2, 6, 6.4, 1, '#C7864F', .9); c.restore(); }
    circ(c, 0, 0, 3.2, '#6B4A30', 1);
  });
  const w = P(x + .64, y + 1.7); [[-14, 0], [-4, 3], [8, 6]].forEach(([dx, dy]) => circ(c, w[0] + dx, w[1] + dy + 2, 2.6, WHT, .7)); wave(c, P(x + 1.5, y + 1.66), WHT, 1.3);
});
E('river', 'rapids', 'River rapids', 1, 1, 18, 'shallow', (c, x, y, cx, cy) => {
  [[-16, -3], [2, 9], [14, -1]].forEach(([dx, dy]) => wave(c, [cx + dx, cy + dy], 'rgba(255,255,255,.85)', 1.4));
  [[-9, -2, 8, 5.5, '#A9A3B5'], [9, 4, 6.5, 4.4, '#B4B0BE'], [5, -8, 5, 3.4, '#9D99A8']].forEach(([dx, dy, rx, ry, col]) => { arcS(c, cx + dx, cy + dy + 2, rx + 2.5, Math.PI * .1, Math.PI * .9, WHT, 2); mound(c, cx + dx, cy + dy, rx, ry * .6, ry + 3, col, 1.1); });
  [[-18, 4], [-1, 3], [16, 8], [0, -12], [-4, 10]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.3, WHT, 0));
});
E('river', 'stepping-stones', 'Stepping stones', 1, 1, 14, 'shallow', (c, x, y) => {
  [[.14, .56], [.37, .44], [.62, .57], [.86, .45]].forEach(([u, v], i) => { const p = P(x + u, y + v); ring(c, p[0], p[1] + 1, 9, 4.4, 'rgba(255,255,255,.6)', 1.1); cyl(c, p[0], p[1], 6.6 - (i % 2), 2.4, '#A9A3B5', i % 2 ? '#DDD8E4' : '#D2CDDB', 1.1); });
});
E('river', 'willow', 'Weeping willow', 1, 1, 68, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 1, 19, 7); curve(c, [cx - 1, cy], [cx - 4, cy - 16], [cx + 1, cy - 32], WOODD, 6); puff(c, cx, cy - 42, 17, '#7FC466');
  for (let i = -4; i <= 4; i++) { const len = 20 + ((i * 7 + 30) % 3) * 5; rr(c, cx + i * 5.2 - 2.6, cy - 44, 5.2, len, 2.6, i % 2 ? '#8CCB6A' : '#9BD67A', 1); }
  puff(c, cx - 10, cy - 47, 10, '#8CCB6A'); puff(c, cx + 10, cy - 47, 10, '#8CCB6A'); puff(c, cx, cy - 53, 12, '#9BD67A', true);
});
E('river', 'canoe', 'Canoe', 1, 1, 18, 'shallow', (c, x, y, cx, cy, r) => { const h = hull(c, x, y, pk(r, ['#4FAA7C', '#F08A3C', '#58B7C4']), '#F3E2C0', .13); const a = G(x + .3, y + .68, h + 3), b = G(x + .72, y + .3, h + 5); bar(c, a, b, WOODL, 1.5); ellR(c, a[0], a[1], 4.4, 2.2, -.4, YEL, .9); });
// ---------- seaside ----------
E('seaside', 'fishing-boat', 'Fishing boat', 2, 1, 44, 'deep', (c, x, y) => {
  const m = P(x + 1, y + .62); ell(c, m[0] + 3, m[1] + 2, 42, 9, 'rgba(255,255,255,.4)', 0);
  const bow = G(x + 1.94, y + .5, 14), D = [G(x + .1, y + .26, 10), G(x + 1.58, y + .26, 10), bow, G(x + 1.58, y + .78, 10), G(x + .1, y + .78, 10)];
  poly(c, [G(x + .16, y + .76, 0), G(x + 1.56, y + .76, 0), G(x + 1.9, y + .5, 2), bow, D[3], D[4]], '#3D6FA8', 1.3);
  poly(c, [lerp(G(x + .16, y + .76, 0), D[4], .7), lerp(G(x + 1.56, y + .76, 0), D[3], .7), lerp(G(x + 1.9, y + .5, 2), bow, .7), bow, D[3], D[4]], WHT, 1);
  poly(c, D, '#E9D9B8', 1.2);
  const f = box(c, x + .4, y + .36, .5, .32, 15, WHT, null, 10); quad(c, f.L, .12, .88, .4, .82, GLASS, 1); quad(c, f.R, .15, .85, .4, .82, GLASS, 1); box(c, x + .36, y + .32, .58, .4, 3, RED, '#F0766B', 25);
  const s = f.L(.5, .2); circ(c, s[0], s[1], 3.2, RED, .9); circ(c, s[0], s[1], 1.3, WHT, 0);
  const mb = G(x + 1.25, y + .5, 10), mt = [mb[0], mb[1] - 34]; bar(c, mb, mt, WOODD, 1.8); bar(c, [mb[0], mb[1] - 22], G(x + .98, y + .5, 22), WOODD, 1.4); line(c, mt, bow, DIM, 1);
  poly(c, [[mt[0], mt[1] + 1], [mt[0] + 10, mt[1] + 4], [mt[0], mt[1] + 7]], YEL, 1);
  const n = G(x + 1.5, y + .55, 11); mound(c, n[0], n[1], 7, 3, 6, '#8FC9B8', 1); [[-3, -2], [2, -3], [0, 0]].forEach(([dx, dy]) => circ(c, n[0] + dx, n[1] + dy, 1.2, '#F08A3C', 0));
});
E('seaside', 'seafood-shack', 'Seafood shack', 2, 2, 70, 'sand', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 38, wall: '#FFF8EC', roofType: 'gable', roof: '#3F8F9A', R: 16, trim: '#3F8F9A', door: '#E2564B', awning: ['#E2564B', '#FFFFFF'], sign: 'SEAFOOD', big: true, winR: 1 }, (x, y) => {
  const s = G(x + 1, y + 1, 54); bar(c, [s[0] - 6, s[1] + 2], [s[0] - 6, s[1] - 6], '#3F4A5A', 1.4); bar(c, [s[0] + 6, s[1] + 4], [s[0] + 6, s[1] - 6], '#3F4A5A', 1.4);
  ellR(c, s[0], s[1] - 10, 11, 5.5, 0, '#F08A3C', 1.2); poly(c, [[s[0] + 9, s[1] - 10], [s[0] + 16, s[1] - 15], [s[0] + 16, s[1] - 5]], '#F08A3C', 1.1); circ(c, s[0] - 6, s[1] - 11, 1.1, INK, 0);
  const f = fc(x + 2, y, x + 2, y + 2, 38); [.14, .86].forEach((u, i) => { const p = f(u, .62); line(c, p, [p[0], p[1] + 6], INK, 1); circ(c, p[0], p[1] + 9, 3.2, i ? YEL : RED, 1); });
  prp(c, 'barrel', x + .3, y + 1.9, .62);
}));
E('seaside', 'rock-pool', 'Rock pool', 1, 1, 16, 'sand', (c, x, y, cx, cy) => {
  ell(c, cx, cy, 21, 9.5, '#9D99A8', 1.2); ell(c, cx, cy - 1, 16, 6.5, '#9ADDEA', 1); ring(c, cx - 2, cy - 1, 9, 3, 'rgba(255,255,255,.7)', 1);
  [[-19, 1, 6], [17, -2, 6.5], [-8, -8, 5], [8, 8, 5.5], [-12, 7, 4.5], [10, -8, 4]].forEach(([dx, dy, r], i) => mound(c, cx + dx, cy + dy, r, r * .45, r * .85, i % 2 ? '#B4B0BE' : '#A9A3B5', 1));
  icon(c, 'star', cx + 3, cy, '#F08A3C'); circ(c, cx - 7, cy + 1, 1.6, '#F58FAD', .7); ellR(c, cx + 22, cy + 6, 2.6, 1.7, .4, '#FFF5E6', .8);
});
E('seaside', 'sandcastle', 'Sandcastle', 1, 1, 42, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 20, 7); mound(c, cx, cy + 3, 21, 8, 8, '#EBD49A', 1.1);
  const tw = (dx, dy, h) => { cyl(c, cx + dx, cy + dy, 5.5, h, '#E9CF8E', '#F6E7B8', 1.1); [-3.6, 0, 3.6].forEach(k => rr(c, cx + dx + k - 1.3, cy + dy - h - 3.4, 2.6, 3, .6, '#F6E7B8', .8)); };
  tw(-11, -2, 11); tw(11, -3, 11); const f = box(c, x + .32, y + .32, .36, .36, 9, '#E9CF8E', '#F6E7B8', 2); half(c, f.L(.5, 0)[0], f.L(.5, 0)[1], 2.6, 5, '#B98F55', .8); tw(0, -7, 19); flag(c, [cx, cy - 29], 9, RED, 1.1);
  rr(c, cx + 15, cy + 2, 6, 6, 1.5, BLUE, 1); line(c, [cx - 19, cy + 7], [cx - 13, cy + 3], RED, 1.6); ellR(c, cx - 12, cy + 2.5, 2.6, 1.7, -.5, RED, .8);
});
E('seaside', 'surf-rack', 'Surfboard rack', 1, 1, 42, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 20, 6); bar(c, [cx - 18, cy + 1], [cx - 18, cy - 20], WOODD, 2); bar(c, [cx + 18, cy + 5], [cx + 18, cy - 16], WOODD, 2); bar(c, [cx - 18, cy - 17], [cx + 18, cy - 13], WOOD, 2);
  [[-11, '#F58FAD', WHT], [0, '#58B7C4', YEL], [11, '#F7CF5A', RED]].forEach(([dx, col, st], i) => { const by = cy + 3 + i * 1.2; ellR(c, cx + dx, by - 21, 5.2, 21, .08, col, 1.2); line(c, [cx + dx + 1.5, by - 38], [cx + dx - 1.5, by - 4], st, 1.5); });
});
E('seaside', 'harbor-crane', 'Harbor crane', 1, 1, 104, 'boardwalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 2, 20, 8); const Y = '#F2B23E', lg = (px, py) => bar(c, G(x + px, y + py), G(x + .5 + (px - .5) * .5, y + .5 + (py - .5) * .5, 40), Y, 2.6);
  lg(.2, .2); lg(.8, .2); lg(.2, .8); lg(.8, .8); line(c, G(x + .2, y + .8, 3), G(x + .68, y + .68, 26), STEELD, 1.2); line(c, G(x + .8, y + .8, 3), G(x + .32, y + .68, 26), STEELD, 1.2);
  box(c, x + .3, y + .3, .4, .4, 5, '#D99A2B', Y, 40); const f = box(c, x + .32, y + .36, .34, .3, 14, WHT, RED, 45); quad(c, f.L, .15, .85, .35, .82, GLASS, 1);
  const b = [cx - 2, cy - 60], t = [cx - 24, cy - 98]; bar(c, b, t, Y, 3); bar(c, [cx + 4, cy - 60], [cx + 10, cy - 80], Y, 2.2); line(c, [cx + 10, cy - 80], t, INK, 1.1); line(c, [cx + 10, cy - 80], [cx + 6, cy - 59], INK, 1.1);
  [.3, .55, .8].forEach(k => { const p = lerp(b, t, k); line(c, [p[0] - 2.5, p[1] - 1.5], [p[0] + 2.5, p[1] + 1.5], STEELD, 1.1); });
  line(c, t, [t[0], cy - 50], INK, 1.1); rr(c, t[0] - 6, cy - 50, 12, 9, 1.5, '#C7864F', 1.1); line(c, [t[0] - 6, cy - 45.5], [t[0] + 6, cy - 45.5], 'rgba(90,55,30,.6)', 1.1);
});
E('seaside', 'net-rack', 'Drying nets', 1, 1, 32, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 3, 22, 6); const a = [cx - 20, cy], b = [cx + 20, cy + 6]; bar(c, a, [a[0], a[1] - 28], WOODD, 2); bar(c, b, [b[0], b[1] - 28], WOODD, 2);
  c.beginPath(); c.moveTo(a[0], a[1] - 27); c.quadraticCurveTo(cx - 2, cy - 14, b[0], b[1] - 27); c.lineTo(b[0] - 3, b[1] - 8); c.quadraticCurveTo(cx, cy - 2, a[0] + 3, a[1] - 8); c.closePath(); c.fillStyle = 'rgba(143,201,184,.55)'; c.fill(); ink(c, 1);
  for (let i = 1; i < 8; i++) { const u = i / 8; line(c, [a[0] + 40 * u, cy - 27 + 6 * u + 20 * u * (1 - u)], [a[0] + 3 + 34 * u, cy - 8 + 6 * u + 9 * u * (1 - u)], 'rgba(59,47,69,.35)', .8); }
  [.2, .5, .8].forEach((u, i) => circ(c, a[0] + 40 * u, cy - 27 + 6 * u + 21 * u * (1 - u), 2.4, i % 2 ? YEL : RED, .9));
  const f = box(c, x + .3, y + .62, .3, .26, 8, '#C7864F', WOODL); [.25, .5, .75].forEach(u => line(c, f.L(u, 0), f.L(u, 1), 'rgba(90,55,30,.6)', 1));
});
E('seaside', 'pier', 'Long pier', 1, 3, 44, 'shallow', (c, x, y) => {
  jetty(c, x, y, 3, .2, .8, 7); const p = G(x + .5, y + 2.7, 8); bar(c, p, [p[0], p[1] - 24], '#3F4A5A', 1.8); circ(c, p[0], p[1] - 27, 4, '#FFE7A3', 1.1); rr(c, p[0] - 5, p[1] - 33, 10, 3.5, 1.5, '#3F4A5A', 1);
  const q = G(x + .22, y + 1.4, 12); circ(c, q[0], q[1], 4.4, RED, 1); circ(c, q[0], q[1], 1.9, WHT, .8); const b = G(x + .64, y + .8, 8); rr(c, b[0] - 7, b[1] - 6, 14, 3.4, 1.5, '#C7864F', 1); rr(c, b[0] - 7, b[1] - 11, 14, 3, 1.5, '#C7864F', 1);
});
E('seaside', 'tiki-bar', 'Beach bar', 1, 1, 48, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 23, 9); [[-15, -4], [15, -3]].forEach(([dx, dy]) => bar(c, [cx + dx, cy + dy], [cx + dx, cy + dy - 30], WOODD, 2.2));
  cyl(c, cx, cy + 3, 15, 13, '#C7864F', '#E9C89A', 1.2); [-9, -3, 3, 9].forEach(dx => line(c, [cx + dx, cy - 6 + Math.abs(dx) * -.2 + 6], [cx + dx, cy + 9 - Math.abs(dx) * .25], 'rgba(90,55,30,.5)', 1));
  [[-5, '#F58FAD'], [4, '#F7CF5A']].forEach(([dx, col]) => { rr(c, cx + dx - 2, cy - 15, 4, 5.5, 1, col, .9); line(c, [cx + dx + 1, cy - 15], [cx + dx + 3, cy - 19], RED, 1); });
  cone(c, cx, cy - 28, 27, 10, 17, '#D9B56A', 1.3); for (let i = -4; i <= 4; i++) { const a = Math.PI / 2 + i * .3, p = [cx + Math.cos(a) * 27, cy - 28 + Math.sin(a) * 10]; line(c, p, [p[0] + Math.cos(a) * 2, p[1] + 5], '#B98F45', 1.6); line(c, [cx, cy - 45], [cx + Math.cos(a) * 20, cy - 31 + Math.sin(a) * 6], 'rgba(120,85,40,.45)', 1); }
  [[-22, 5], [21, 8]].forEach(([dx, dy]) => { line(c, [cx + dx, cy + dy], [cx + dx, cy + dy - 8], WOODD, 1.6); ell(c, cx + dx, cy + dy - 9, 4.5, 2.2, RED, 1); });
});
// ---------- desert ----------
E('desert', 'mesa', 'Red mesa', 2, 2, 78, 'sand', (c, x, y) => {
  const L = G(x + .1, y + 1.9), B = G(x + 1.9, y + 1.9), R = G(x + 1.9, y + .1), tl = G(x + .42, y + 1.58, 56), tb = G(x + 1.58, y + 1.58, 56), tr = G(x + 1.58, y + .42, 56), tt = G(x + .42, y + .42, 56);
  poly(c, [B, R, tr, tb], '#C2764A', 0); poly(c, [L, B, tb, tl], '#D98A5A', 0);
  [[.26, .4, '#E8A871'], [.6, .7, '#C97848'], [.86, .93, '#E8A871']].forEach(([a, b, col]) => { poly(c, [lerp(L, tl, a), lerp(B, tb, a), lerp(B, tb, b), lerp(L, tl, b)], col, 0); poly(c, [lerp(B, tb, a), lerp(R, tr, a), lerp(R, tr, b), lerp(B, tb, b)], shade(col, .84), 0); });
  outline(c, [B, R, tr, tb]); outline(c, [L, B, tb, tl]); poly(c, [tl, tb, tr, tt], '#EDB17C');
  [[.3, .1, .34, .8], [.7, .2, .66, .95]].forEach(([a, v0, b, v1]) => line(c, lerp(lerp(L, B, a), lerp(tl, tb, a), v0), lerp(lerp(L, B, b), lerp(tl, tb, b), v1), DIM, 1.1));
  const k = P(x + .45, y + 1.86); mound(c, k[0], k[1], 7, 3, 6, '#C97848', 1.1); mound(c, k[0] + 60, k[1] - 4, 6, 2.6, 5, '#B86C42', 1.1); nat(c, 'cactus', x + 1.86, y + 1.55, .45);
});
E('desert', 'rock-arch', 'Rock arch', 2, 1, 62, 'sand', (c, x, y) => {
  const F = (u, v) => G(x + u * 2, y + .8, v), Fb = (u, v) => G(x + u * 2, y + .4, v), col = '#D98A5A';
  const pts = [[.06, 0], [.04, 30], [.14, 46], [.5, 52], [.86, 47], [.96, 28], [.94, 0], [.72, 0], [.73, 20], [.6, 31], [.42, 31], [.29, 20], [.3, 0]];
  shadow(c, ...P(x + 1.05, y + .66), 36, 8); poly(c, pts.map(p => Fb(p[0], p[1])), '#B86C42'); poly(c, [F(.3, 0), F(.29, 20), Fb(.29, 20), Fb(.3, 0)], '#C2764A', 1);
  poly(c, [F(.94, 0), F(.96, 28), F(.86, 47), Fb(.86, 47), Fb(.96, 28), Fb(.94, 0)], '#C2764A'); poly(c, [F(.14, 46), F(.5, 52), F(.86, 47), Fb(.86, 47), Fb(.5, 52), Fb(.14, 46)], '#EDB17C');
  poly(c, pts.map(p => F(p[0], p[1])), col); [[.05, 14, .29, 15], [.73, 12, .95, 13], [.1, 39, .9, 40], [.22, 26, .3, 26]].forEach(([a, b, d, e]) => line(c, F(a, b), F(d, e), DIM, 1.1));
  const t = P(x + 1.05, y + .92); tuft(c, t[0], t[1], '#B9A25A');
});
E('desert', 'dunes', 'Sand dunes', 2, 2, 30, 'sand', (c, x, y) => {
  let p = P(x + .78, y + .68); dune(c, p[0], p[1], 27, 14, '#F3DDA4'); p = P(x + 1.36, y + 1.02); dune(c, p[0], p[1], 29, 17, '#F6E4B2'); p = P(x + .86, y + 1.5); dune(c, p[0], p[1], 25, 12, '#F3DDA4');
  [[.4, 1.2], [1.5, 1.6], [1.2, .45]].forEach(([u, v]) => wave(c, P(x + u, y + v), 'rgba(190,140,70,.6)', 1.2)); nat(c, 'cactus', x + 1.7, y + 1.45, .4); const t = P(x + .35, y + 1.55); tuft(c, t[0], t[1], '#B9A25A');
});
E('desert', 'oasis-pool', 'Oasis pool', 2, 2, 74, 'sand', (c, x, y, cx, cy) => {
  nat(c, 'palm', x + .5, y + .55, .85); nat(c, 'palm', x + 1.2, y + .35, .7);
  ell(c, cx, cy + 3, 43, 20, '#F6E7B8', 1.1); ell(c, cx, cy + 3, 39, 17.5, '#A3DA7E', 1); ell(c, cx + 1, cy + 3, 32, 13.5, WATER, 1.2); ring(c, cx - 3, cy + 2, 18, 6, 'rgba(255,255,255,.65)', 1.3); wave(c, [cx + 12, cy + 8], WHT, 1.2);
  [[-37, 5, '#F58FAD'], [-30, 12, YEL], [33, -4, WHT], [22, 15, '#F58FAD']].forEach(([dx, dy, col]) => flower(c, cx + dx, cy + dy, col));
  [[-24, -8], [-20, -6], [-16, -9]].forEach(([dx, dy]) => { bar(c, [cx + dx, cy + dy + 6], [cx + dx - 1, cy + dy - 9], GRN, 1.3); rr(c, cx + dx - 2.4, cy + dy - 14, 3.2, 7, 1.6, WOODD, .8); });
  mound(c, cx + 30, cy + 10, 6, 2.6, 5, '#C9B48A', 1.1); nat(c, 'palm', x + 1.72, y + 1.1, .6);
  const j = [cx - 8, cy + 19]; rr(c, j[0] - 3.5, j[1] - 9, 7, 9, 3, '#C9784E', 1.1); ell(c, j[0], j[1] - 9, 2.6, 1.3, '#8A4E30', .8);
});
E('desert', 'market-tent', 'Bazaar tent', 2, 1, 60, 'sand', (c, x, y, cx, cy, r) => {
  const col = pk(r, [RED, '#3F8F9A', '#E8743B', '#9A7CCB']), e = (px, py, h) => G(x + px, y + py, h), pole = (px, py) => bar(c, e(px, py, 0), e(px, py, 27), WOODD, 2);
  shadow(c, ...P(x + 1.02, y + .55), 40, 9); poly(c, [e(.14, .14), e(1.86, .14), e(1.86, .88), e(.14, .88)], '#B5563F', 1); poly(c, [e(.26, .24), e(1.74, .24), e(1.74, .78), e(.26, .78)], '#E9C89A', 0); poly(c, [e(.4, .34), e(1.6, .34), e(1.6, .68), e(.4, .68)], '#B5563F', 0);
  pole(.08, .1); pole(1.92, .1); const f = box(c, x + .55, y + .32, .95, .36, 9, WOOD, WOODL); quad(c, f.L, .05, .95, .1, .8, '#3F8F9A', .8);
  [[.68, '#C9784E'], [.9, '#E9C89A'], [1.12, '#C9784E']].forEach(([u, pc], i) => { const p = e(u, .5, 9); mound(c, p[0], p[1], 4.4, 2, 7 + i % 2 * 2, pc, 1); ell(c, p[0], p[1] - 6.6 - i % 2 * 2, 2.2, 1, DARK, 0); });
  [['#F58FAD', 0], [YEL, 4], ['#6FB3E8', 8]].forEach(([rc, d]) => { const p = e(1.36 + d * .01, .46 + d * .012, 9); ellR(c, p[0], p[1] - 3, 7, 3, .46, rc, .9); });
  const j = e(.3, .7, 0); rr(c, j[0] - 4, j[1] - 11, 8, 11, 3.5, '#C9784E', 1.1); const l = e(1, .5, 26); line(c, l, [l[0], l[1] + 6], INK, 1); rr(c, l[0] - 2.5, l[1] + 6, 5, 6.5, 2, '#FFE27A', 1);
  pole(.08, .92); pole(1.92, .92); poly(c, [e(.04, .05, 26), e(1.96, .05, 26), e(1.96, .5, 41), e(.04, .5, 41)], shade(col, .78)); poly(c, [e(1.96, .05, 26), e(1.96, .97, 26), e(1.96, .5, 41)], shade(col, .66));
  for (let i = 0; i < 8; i++) { const u = .04 + i * .24, p = e(u + .12, .97, 26); ellR(c, p[0], p[1] + 1, 4, 3.4, .46, i % 2 ? col : '#FFF3DE', .9); }
  for (let i = 0; i < 8; i++) { const u = .04 + i * .24; poly(c, [e(u, .97, 26), e(u + .24, .97, 26), e(u + .24, .5, 41), e(u, .5, 41)], i % 2 ? '#FFF3DE' : col, 1); }
});
E('desert', 'windpump', 'Wind pump', 1, 1, 72, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 18, 7); cyl(c, cx + 13, cy + 7, 8, 5, '#9A6450', WATER, 1.1);
  bar(c, [cx - 12, cy + 2], [cx - 4, cy - 52], STEEL, 2.2); bar(c, [cx + 6, cy + 4], [cx - 1, cy - 52], STEEL, 2.2); [0, .3, .6].forEach(t => { line(c, [cx - 12 + 8 * t, cy + 2 - 54 * t], [cx + 6 - 7 * (t + .3), cy + 4 - 56 * (t + .3)], STEELD, 1.1); line(c, [cx + 6 - 7 * t, cy + 4 - 56 * t], [cx - 12 + 8 * (t + .3), cy + 2 - 54 * (t + .3)], STEELD, 1.1); });
  line(c, [cx - 2.5, cy - 20], [cx + 10, cy + 2], STEELD, 1.4); poly(c, [[cx - 6, cy - 55], [cx - 24, cy - 62], [cx - 24, cy - 49]], RED, 1.1);
  for (let k = 0; k < 12; k++) { c.save(); c.translate(cx + 1, cy - 55); c.rotate(k * Math.PI / 6 + .1); poly(c, [[3.5, -1], [14, -3], [14, 3], [3.5, 1]], k % 2 ? '#DDE3EA' : '#F4F6FA', .8); c.restore(); }
  ring(c, cx + 1, cy - 55, 9.5, 9.5, STEELD, 1.1); circ(c, cx + 1, cy - 55, 2.8, '#3F4A5A', 1);
});
E('desert', 'prickly-pear', 'Prickly pear', 1, 1, 32, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 2, 16, 6); ellR(c, cx - 5, cy - 7, 6, 8.5, -.2, GRN, 1.2); ellR(c, cx + 6, cy - 8, 5.5, 8, .3, GRNL, 1.2); ellR(c, cx - 9, cy - 19, 4.6, 6.2, -.4, GRNL, 1.1); ellR(c, cx + 1, cy - 20, 5, 6.6, .1, GRN, 1.1); ellR(c, cx + 11, cy - 18, 3.6, 4.8, .5, GRN, 1.1);
  [[-10, -25, '#F58FAD'], [2, -27, '#F58FAD'], [13, -22.5, YEL]].forEach(([dx, dy, col]) => flower(c, cx + dx, cy + dy, col)); [[-4, -15, 0], [8, -15.5, 0]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 2, '#D9486A', .8));
  [[-6, -8], [-3, -4], [5, -10], [7, -5], [1, -21], [-9, -18]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, .7, WHT, 0));
  [0, 1, 2].forEach(i => ring(c, cx + 18, cy + 4, 5 - i * 1.4, 4 - i * 1.2, '#B98F55', 1)); ell(c, cx - 17, cy + 4, 4, 2.4, '#C9B48A', 1);
});
E('desert', 'camel', 'Camel', 1, 1, 46, 'sand', (c, x, y, cx, cy) => {
  const T = '#E0B070', TD = '#C4935A'; shadow(c, cx, cy + 1, 17, 6); [[-9, TD], [6, TD], [-6, T], [9, T]].forEach(([dx, col], i) => rr(c, cx + dx - 1.7, cy - 13, 3.4, 14 + (i > 1 ? 1 : 0), 1.5, col, 1));
  curve(c, [cx - 12, cy - 18], [cx - 17, cy - 15], [cx - 16, cy - 9], TD, 1.6); ell(c, cx, cy - 17, 13, 7.5, T, 1.2); mound(c, cx - 1, cy - 21, 7.5, 2, 10, T, 1.2);
  rr(c, cx - 8, cy - 26, 14, 10, 2.5, RED, 1.1); c.fillStyle = YEL; c.fillRect(cx - 7.4, cy - 22.5, 12.8, 2.2); [-6, -1, 4].forEach(dx => line(c, [cx + dx, cy - 16], [cx + dx, cy - 13.5], YEL, 1.2));
  curve(c, [cx + 10, cy - 18], [cx + 18, cy - 23], [cx + 14, cy - 34], T, 5); ellR(c, cx + 17, cy - 36, 5.6, 3.8, .2, T, 1.2); ellR(c, cx + 12.5, cy - 39.5, 1.6, 2.6, -.5, TD, .8); circ(c, cx + 16.5, cy - 37, .9, INK, 0); circ(c, cx + 21.6, cy - 35.4, .7, INK, 0);
});
E('desert', 'desert-well', 'Desert well', 1, 1, 46, 'sand', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 18, 7); bar(c, [cx - 11, cy - 6], [cx - 11, cy - 32], WOODD, 2.2); cyl(c, cx, cy + 3, 13, 10, '#E2A46E', '#EDB17C', 1.2); ell(c, cx, cy - 7, 9.5, 4.6, '#5FA9C9', 1);
  [[-8, 0], [0, 2], [8, 0], [-4, -4], [5, -4]].forEach(([dx, dy]) => line(c, [cx + dx - 2, cy + dy], [cx + dx + 2, cy + dy], DIM, 1)); bar(c, [cx + 11, cy - 5], [cx + 11, cy - 32], WOODD, 2.2);
  bar(c, [cx - 11, cy - 28], [cx + 15, cy - 28], WOOD, 2); line(c, [cx + 15, cy - 28], [cx + 15, cy - 23], INK, 1.4); line(c, [cx, cy - 28], [cx, cy - 16], '#E9D9B8', 1); rr(c, cx - 3.2, cy - 16, 6.4, 6, 1.2, WOOD, 1);
  poly(c, [[cx - 17, cy - 31], [cx + 17, cy - 31], [cx + 11, cy - 42], [cx - 11, cy - 42]], '#B5563F', 1.2); line(c, [cx - 14, cy - 35], [cx + 14, cy - 35], 'rgba(59,47,69,.25)', 1);
  mound(c, cx - 18, cy + 5, 4.5, 2, 7, '#C9784E', 1);
});
// ---------- woods ----------
E('woods', 'thicket', 'Dense trees', 1, 1, 56, 'forest', (c, x, y, cx, cy, r) => { const k = () => pk(r, ['tree-round', 'tree-pine', 'tree-round', 'tree-maple']); nat(c, k(), x + .28, y + .3, .68); nat(c, 'tree-pine', x + .74, y + .36, .74); nat(c, k(), x + .44, y + .7, .84); nat(c, 'bush', x + .82, y + .8, .5); });
E('woods', 'old-oak', 'Old oak', 2, 2, 108, 'forest', (c, x, y, cx, cy) => {
  shadow(c, cx + 4, cy + 5, 42, 17); poly(c, [[cx - 17, cy + 7], [cx - 9, cy - 8], [cx + 9, cy - 8], [cx + 18, cy + 8], [cx + 7, cy + 4], [cx, cy + 10], [cx - 7, cy + 4]], WOODD, 1.3); rr(c, cx - 10, cy - 48, 20, 50, 5, WOODD, 1.3);
  [[-5, -40, -6, -14], [4, -44, 5, -30], [6, -12, 5, -2]].forEach(([a, b, d, e]) => line(c, [cx + a, cy + b], [cx + d, cy + e], 'rgba(59,47,69,.3)', 1.2));
  line(c, [cx + 28, cy - 46], [cx + 28, cy - 17], '#E9D9B8', 1.2); ring(c, cx + 28, cy - 12, 4.5, 5.5, DARK, 2.6);
  [[-31, -56, 19, '#4E9E4A'], [31, -58, 19, '#4E9E4A'], [-15, -74, 21, GRN], [17, -76, 21, GRN], [0, -56, 23, GRNL], [-36, -40, 11, GRN], [36, -42, 11, GRN]].forEach(([dx, dy, rad, col]) => puff(c, cx + dx, cy + dy, rad, col)); puff(c, cx, cy - 87, 18, GRNL, true);
  ell(c, cx, cy - 22, 5.2, 7, DARK, 1.1); circ(c, cx - 2, cy - 23, 1.5, '#FFE27A', 0); circ(c, cx + 2, cy - 23, 1.5, '#FFE27A', 0); [[-20, -62], [10, -50], [24, -70], [-4, -80]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.6, '#3E8E58', 0));
});
E('woods', 'treehouse', 'Treehouse', 1, 1, 84, 'forest', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 2, 18, 7); puff(c, cx - 14, cy - 52, 12, '#4E9E4A'); puff(c, cx + 14, cy - 54, 12, '#4E9E4A'); puff(c, cx, cy - 66, 15, GRN); rr(c, cx - 4.5, cy - 40, 9, 41, 3, WOODD, 1.3);
  [[9, 0], [14, 2]].forEach(([dx, dy]) => line(c, [cx + dx, cy - 30 + dy], [cx + dx, cy + 3 + dy], '#E9D9B8', 1.1)); for (let i = 0; i < 6; i++) line(c, [cx + 9, cy - 2 - i * 5.5], [cx + 14, cy - i * 5.5], WOOD, 1.6);
  box(c, x + .2, y + .2, .6, .6, 3.5, WOOD, WOODL, 34); const f = box(c, x + .27, y + .27, .46, .46, 15, '#E9B872', null, 37.5);
  quad(c, f.L, .3, .68, 0, .74, WOODD, 1); quad(c, f.R, .25, .75, .34, .78, GLASS, 1); gableRoof(c, x + .27, y + .27, .46, .46, 52.5, 9, 0, RED, '#E9B872');
  puff(c, cx - 19, cy - 41, 7, GRNL); puff(c, cx + 19, cy - 62, 7.5, GRNL, true); flag(c, G(x + .5, y + .5, 61), 11, YEL, 1.2);
});
E('woods', 'trail-sign', 'Trail sign', 1, 1, 48, 'forest', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 1, 9, 4); rr(c, cx - 2, cy - 37, 4, 38, 1.5, WOODD, 1.2);
  poly(c, [[cx - 13, cy - 35], [cx + 11, cy - 35], [cx + 16, cy - 30.5], [cx + 11, cy - 26], [cx - 13, cy - 26]], '#E9C89A', 1.2); label(c, 'LAKE', cx - 1, cy - 30.3, 5.6, '#6B4A30');
  poly(c, [[cx + 13, cy - 23], [cx - 11, cy - 23], [cx - 16, cy - 18.5], [cx - 11, cy - 14], [cx + 13, cy - 14]], '#F3DDB4', 1.2); label(c, 'PEAK', cx + 1, cy - 18.3, 5.6, '#6B4A30');
  ell(c, cx, cy - 40.5, 4, 3.4, '#6FB3E8', 1); poly(c, [[cx + 3.5, cy - 41.5], [cx + 7, cy - 40.5], [cx + 3.5, cy - 39.5]], YEL, .7); circ(c, cx + 1.5, cy - 41.5, .7, INK, 0); poly(c, [[cx - 3.5, cy - 41], [cx - 8, cy - 43], [cx - 4, cy - 39]], '#4D8BD6', .8);
  [[-10, 3, RED], [9, 5, '#E8743B']].forEach(([dx, dy, col]) => { rr(c, cx + dx - 1.2, cy + dy - 5, 2.4, 5, 1, '#FFF5E6', .8); half(c, cx + dx, cy + dy - 4.5, 4, 4, col, .9); }); ell(c, cx + 15, cy, 4, 2.4, '#B4B0BE', 1);
});
E('woods', 'fallen-log', 'Mossy log', 1, 1, 20, 'forest', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 24, 7); logAt(c, G(x + .16, y + .52), G(x + .84, y + .52), WOOD, 11);
  [[-14, -12, 3.4], [-8, -9.5, 3.8], [4, -3.5, 3]].forEach(([dx, dy, rad]) => puff(c, cx + dx, cy + dy, rad, GRNL)); bar(c, [cx - 2, cy - 3], [cx - 1, cy - 12], WOOD, 2.4);
  [[10, 9, RED], [16, 7, RED], [-18, 4, '#E8743B']].forEach(([dx, dy, col]) => { rr(c, cx + dx - 1.2, cy + dy - 6, 2.4, 6, 1, '#FFF5E6', .8); half(c, cx + dx, cy + dy - 5.5, 4, 4, col, .9); circ(c, cx + dx - 1, cy + dy - 7.5, .7, WHT, 0); });
  tuft(c, cx - 8, cy + 9, '#3E8E58'); tuft(c, cx + 22, cy + 2, '#3E8E58');
});
E('woods', 'berry-bush', 'Berry bush', 1, 1, 28, 'forest', (c, x, y, cx, cy, r) => {
  const b = pk(r, [RED, '#5B6FD6', '#B05BD6']); shadow(c, cx, cy + 2, 18, 7); puff(c, cx - 9, cy - 7, 10, GRN); puff(c, cx + 8, cy - 7, 10, GRN); puff(c, cx - 1, cy - 14, 11, GRNL, true);
  [[-12, -9], [-6, -3], [-3, -15], [3, -8], [8, -13], [11, -4], [0, -20]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.9, b, .7));
  arcS(c, cx + 16, cy + 3, 4.5, Math.PI, Math.PI * 2, WOODD, 1.3); rr(c, cx + 11, cy + 2, 10, 6.5, 2.5, WOODL, 1); [[13.5, 2], [16, 1.2], [18.5, 2]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.6, b, .6));
});
E('woods', 'deer', 'Deer', 1, 1, 46, 'forest', (c, x, y, cx, cy) => {
  const T = '#D9A066', TD = '#B5814F'; shadow(c, cx, cy + 1, 15, 5); [[-8, TD], [5, TD], [-5, T], [8, T]].forEach(([dx, col], i) => rr(c, cx + dx - 1.3, cy - 12, 2.6, 13 + (i > 1 ? 1 : 0), 1.2, col, 1));
  ell(c, cx - 1, cy - 15, 11.5, 6.5, T, 1.2); circ(c, cx - 12, cy - 18, 2.7, WHT, .9); [[-6, -17], [-1, -18.5], [3, -15]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.1, '#FFF5E6', 0));
  poly(c, [[cx + 5, cy - 18], [cx + 9, cy - 29], [cx + 14, cy - 27], [cx + 10, cy - 12]], T, 1.2);
  [[11, 10, 7, 41], [13.5, 15.5, 16.5, 41]].forEach(([a, b, d, e]) => { line(c, [cx + a, cy - 34], [cx + b, cy - e], WOODD, 1.4); line(c, [cx + (a + b) / 2, cy - 38], [cx + d, cy - 42], WOODD, 1.3); });
  ellR(c, cx + 8.5, cy - 34, 1.8, 3.6, -.6, TD, .9); ellR(c, cx + 13.5, cy - 30, 5.4, 4.2, .2, T, 1.2); circ(c, cx + 18.2, cy - 29, 1.2, INK, 0); circ(c, cx + 13.8, cy - 31, .9, INK, 0);
});
E('woods', 'camp-circle', 'Campfire circle', 2, 2, 30, 'forest', (c, x, y, cx, cy) => {
  ell(c, cx, cy + 1, 36, 16, '#CFA470', 1); logAt(c, G(x + .42, y + 1.38), G(x + .42, y + .6), WOOD, 9); const lp = G(x + 1.5, y + .42); bar(c, lp, [lp[0], lp[1] - 24], WOODD, 1.8); line(c, [lp[0], lp[1] - 23], [lp[0] + 6, lp[1] - 23], WOODD, 1.6); rr(c, lp[0] + 3.5, lp[1] - 22, 5, 7, 2, '#FFE27A', 1);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ell(c, cx + Math.cos(a) * 11, cy + Math.sin(a) * 5.5, 3, 2, i % 2 ? '#B4B0BE' : '#9D99A8', .9); } prp(c, 'campfire', x + 1, y + 1, 1);
  logAt(c, G(x + 1.6, y + .7), G(x + 1.6, y + 1.42), WOOD, 9); logAt(c, G(x + .62, y + 1.66), G(x + 1.36, y + 1.66), WOOD, 9);
  const k = G(x + 1.25, y + 1.3); line(c, k, [k[0] - 8, k[1] - 11], WOODD, 1.3); circ(c, k[0] - 8.5, k[1] - 12, 2, '#FFF5E6', .8);
});
// ---------- farmland ----------
E('farmland', 'silo', 'Grain silo', 1, 1, 78, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 17, 7); cyl(c, cx, cy + 2, 13, 60, '#DDE3EA', null, 1.3); [15, 30, 45].forEach(h => { c.beginPath(); c.ellipse(cx, cy + 2 - h, 13, 6.5, 0, 0, Math.PI); c.strokeStyle = DIM; c.lineWidth = 1.1; c.stroke(); });
  mound(c, cx, cy - 58, 13.8, 6.9, 14, RED, 1.3); circ(c, cx, cy - 73, 2, YEL, 1); line(c, [cx - 7, cy - 55], [cx - 7, cy + 6], STEELD, 1); line(c, [cx - 3.5, cy - 54], [cx - 3.5, cy + 7], STEELD, 1); for (let i = 0; i < 11; i++) line(c, [cx - 7, cy + 2 - i * 5.4], [cx - 3.5, cy + 3 - i * 5.4], STEELD, 1);
  rr(c, cx + 2, cy - 4, 6.5, 11, 1.5, '#B9C2CE', 1); bar(c, [cx + 12, cy - 34], [cx + 21, cy - 6], STEEL, 2.4);
});
E('farmland', 'tractor', 'Tractor', 1, 1, 46, 'dirt', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 4, 23, 8); side(c, x + .5, y + .66, () => {
    circ(c, -3, -17, 8, '#2E2633', 0); circ(c, 19, -12, 4.6, '#2E2633', 0);
    rr(c, -5, -21, 24, 11, 3, RED, 1.2); rr(c, 15.5, -19, 3.5, 7, 1, '#3F4A5A', .9); rr(c, 10, -31, 2.6, 10, 1.2, STEELD, .9);
    rr(c, -15, -34, 14, 18, 2.5, RED, 1.2); rr(c, -13, -32, 10, 8.5, 1.5, GLASS, 1); rr(c, -17, -37.5, 18, 4, 1.8, '#3F4A5A', 1); circ(c, 18.5, -17.5, 1.3, '#FFE7A3', .6);
    circ(c, -10, -9, 9, DARK, 1.2); circ(c, -10, -9, 4, YEL, 0); circ(c, 13, -5.4, 5.2, DARK, 1.1); circ(c, 13, -5.4, 2.2, YEL, 0);
  });
});
E('farmland', 'corn', 'Corn rows', 1, 1, 38, 'farmland', (c, x, y) => {
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const p = P(x + .22 + i * .28, y + .22 + j * .28); bar(c, p, [p[0], p[1] - 21], GRN, 1.5); curve(c, [p[0], p[1] - 9], [p[0] - 6, p[1] - 15], [p[0] - 8, p[1] - 9], GRNL, 1.8); curve(c, [p[0], p[1] - 13], [p[0] + 6, p[1] - 20], [p[0] + 8, p[1] - 13], GRNL, 1.8); ellR(c, p[0] + 2, p[1] - 15, 1.9, 4.2, .2, '#F7CF5A', .8); line(c, [p[0], p[1] - 21], [p[0] + 1, p[1] - 25], '#E9C766', 1.2); }
});
E('farmland', 'pumpkins', 'Pumpkin patch', 1, 1, 18, 'farmland', (c, x, y, cx, cy) => {
  curve(c, [cx - 20, cy + 1], [cx - 4, cy - 12], [cx + 18, cy - 3], GRN, 1.4); curve(c, [cx - 6, cy + 10], [cx + 4, cy - 2], [cx + 12, cy + 7], GRN, 1.4); [[-13, -6], [3, -9], [16, 1], [-3, 4]].forEach(([dx, dy]) => ellR(c, cx + dx, cy + dy, 4.2, 2.6, .4, GRNL, .9));
  [[-10, 2, 6.5], [8, -3, 5.5], [2, 9, 7], [17, 7, 4.5]].forEach(([dx, dy, rad]) => { const px = cx + dx, py = cy + dy - rad * .7; ell(c, px, py, rad, rad * .8, '#F08A3C', 1.2); ell(c, px, py, rad * .45, rad * .8, '#F5A04F', .7); rr(c, px - 1, py - rad * .8 - 3, 2.2, 3.6, 1, '#4E8A5C', .8); });
});
E('farmland', 'sunflowers', 'Sunflowers', 1, 1, 46, 'farmland', (c, x, y) => {
  [[.3, .28, 30], [.68, .3, 34], [.2, .62, 26], [.52, .58, 36], [.8, .66, 28], [.42, .86, 24]].forEach(([u, v, h]) => { const p = P(x + u, y + v), t = [p[0] + 1, p[1] - h]; bar(c, p, t, GRN, 1.6); ellR(c, p[0] - 4, p[1] - h * .45, 4.4, 2.2, -.5, GRNL, .9); ellR(c, p[0] + 4.5, p[1] - h * .62, 4.4, 2.2, .5, GRNL, .9);
    for (let k = 0; k < 8; k++) circ(c, t[0] + Math.cos(k * Math.PI / 4) * 4.6, t[1] + Math.sin(k * Math.PI / 4) * 4.6, 2.3, '#F7CF5A', .7); circ(c, t[0], t[1], 3.4, '#8A5A3A', .9); });
});
E('farmland', 'farm-fence', 'Farm fence', 1, 1, 28, 'grass', (c, x, y, cx, cy, r, o) => {
  if (o.dir === 'y') fence(c, x + .5, y + .02, x + .5, y + .98, 3, WOODL, 13); else fence(c, x + .02, y + .5, x + .98, y + .5, 3, WOODL, 13);
  const p = o.dir === 'y' ? G(x + .5, y + .34, 14) : G(x + .34, y + .5, 14); ell(c, p[0], p[1] - 3, 3.6, 3, '#8A5A3A', 1); circ(c, p[0] + 2.5, p[1] - 5.5, 2.2, '#8A5A3A', .9); poly(c, [[p[0] + 4.4, p[1] - 6], [p[0] + 7, p[1] - 5.2], [p[0] + 4.4, p[1] - 4.6]], YEL, .6);
  const q = o.dir === 'y' ? P(x + .64, y + .8) : P(x + .8, y + .66); tuft(c, q[0], q[1], '#5DAE52'); flower(c, q[0] + 5, q[1] - 1, WHT);
});
E('farmland', 'farm-stand', 'Farm stand', 1, 1, 58, 'grass', (c, x, y, cx, cy) => {
  const e = (px, py, h) => G(x + px, y + py, h), pole = (px, py, h) => bar(c, e(px, py, 0), e(px, py, h), WOODD, 2); shadow(c, cx + 2, cy + 3, 25, 10); pole(.1, .14, 40); pole(.9, .14, 40);
  const f = box(c, x + .16, y + .3, .68, .46, 12, WOOD, WOODL); quad(c, f.L, .12, .88, .16, .84, '#3E6B4F', 1); faceText(c, f.L, .5, .5, 'FARM', 5.4, WHT);
  let p = e(.3, .52, 12); ell(c, p[0], p[1] - 4, 5, 4, '#F08A3C', 1); p = e(.52, .5, 12); cyl(c, p[0], p[1], 3.4, 8, '#DDE3EA', '#F4F6FA', 1); p = e(.72, .52, 12); rr(c, p[0] - 4.5, p[1] - 4, 9, 4.5, 1.5, WOODL, .9); [-2.4, 0, 2.4].forEach(d => circ(c, p[0] + d, p[1] - 4.6, 1.5, '#FFF5E6', .6));
  pole(.1, .9, 31); pole(.9, .9, 31); poly(c, [e(.03, .08, 41), e(.97, .08, 41), e(.97, .97, 30), e(.03, .97, 30)], '#C7864F', 1.3); [.27, .5, .73].forEach(u => line(c, e(u, .08, 41), e(u, .97, 30), 'rgba(90,55,30,.5)', 1.1));
});
E('farmland', 'chicken-coop', 'Chicken coop', 1, 1, 46, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 21, 9); [[.24, .22], [.7, .22], [.24, .68], [.7, .68]].forEach(([u, v]) => bar(c, G(x + u, y + v), G(x + u, y + v, 8), WOODD, 2));
  const f = box(c, x + .2, y + .18, .54, .54, 17, '#C94F3F', null, 7); quad(c, f.L, .3, .7, 0, .62, '#5A2A22', 1); quad(c, f.R, .3, .7, .4, .78, '#FFF3E4', 1); line(c, f.R(.5, .4), f.R(.5, .78), '#C94F3F', 1.2);
  gableRoof(c, x + .2, y + .18, .54, .54, 24, 10, 0, '#6B4A3A', '#C94F3F'); poly(c, [f.L(.3, 0), f.L(.7, 0), G(x + .58, y + .97), G(x + .34, y + .97)], WOODL, 1); [.3, .6].forEach(t => line(c, lerp(f.L(.3, 0), G(x + .34, y + .97), t), lerp(f.L(.7, 0), G(x + .58, y + .97), t), WOODD, 1));
  [[.86, .8, 1], [.16, .9, -1]].forEach(([u, v, s]) => { const p = P(x + u, y + v); ell(c, p[0], p[1] - 4.5, 5, 4.2, WHT, 1.1); circ(c, p[0] + 3.6 * s, p[1] - 9, 2.6, WHT, 1); circ(c, p[0] + 3.4 * s, p[1] - 12, 1.3, RED, 0); poly(c, [[p[0] + 5.8 * s, p[1] - 9.6], [p[0] + 8.4 * s, p[1] - 8.6], [p[0] + 5.8 * s, p[1] - 7.8]], YEL, .6); circ(c, p[0] + 4.2 * s, p[1] - 9.6, .6, INK, 0); });
});
E('farmland', 'cow', 'Cow', 1, 1, 34, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 1, 17, 6); [[-10, '#E7DCCC'], [6, '#E7DCCC'], [-7, WHT], [9, WHT]].forEach(([dx, col], i) => { rr(c, cx + dx - 1.8, cy - 10, 3.6, 11 + (i > 1 ? 1 : 0), 1.4, col, 1); });
  curve(c, [cx - 13, cy - 17], [cx - 18, cy - 14], [cx - 17, cy - 7], WHT, 1.5); ell(c, cx - 1, cy - 14, 13.5, 7.5, WHT, 1.2); ellR(c, cx - 6, cy - 16, 4.6, 3.4, .3, DARK, 0); ellR(c, cx + 3, cy - 11.5, 3.2, 2.4, -.2, DARK, 0); ell(c, cx - 2, cy - 7, 3, 1.8, '#F7A8C4', .8);
  rr(c, cx + 8, cy - 27, 11, 11, 4, WHT, 1.2); ellR(c, cx + 7, cy - 25, 3, 1.7, -.4, DARK, .8); ellR(c, cx + 20, cy - 25, 3, 1.7, .4, WHT, .8); rr(c, cx + 9.5, cy - 20.5, 9, 5.5, 2.5, '#F7A8C4', 1); circ(c, cx + 11.5, cy - 23.5, .9, INK, 0); circ(c, cx + 16, cy - 23.5, .9, INK, 0);
  [[10, -1], [17, 1]].forEach(([dx, s]) => line(c, [cx + dx, cy - 27], [cx + dx + s, cy - 30], '#E9D9B8', 1.6)); circ(c, cx + 13.5, cy - 13.5, 2, YEL, .8);
});
E('farmland', 'greenhouse', 'Greenhouse', 2, 1, 50, 'grass', (c, x, y) => {
  const x0 = x + .1, y0 = y + .15, w = 1.8, d = .7, H = 17, e = (u, v, h) => G(x0 + u * w, y0 + v * d, h), gl = 'rgba(191,227,245,.5)';
  shadow(c, ...P(x + 1.03, y + .55), 42, 9); box(c, x0, y0, w, d, 4, '#ECE4D6', '#B98A5A');
  for (let i = 0; i < 7; i++) { const p = e(.1 + i * .135, .5, 4); puff(c, p[0], p[1] - 4, 4.6, i % 2 ? GRN : GRNL); if (i % 3 === 0) circ(c, p[0] + 1.5, p[1] - 4, 1.5, RED, .5); }
  poly(c, [e(0, 0, 4 + H), e(1, 0, 4 + H), e(1, .5, 4 + H + 12), e(0, .5, 4 + H + 12)], 'rgba(170,215,238,.55)', 1.2);
  poly(c, [e(0, 1, 4), e(1, 1, 4), e(1, 1, 4 + H), e(0, 1, 4 + H)], gl, 1.2); poly(c, [e(1, 1, 4), e(1, 0, 4), e(1, 0, 4 + H), e(1, .5, 4 + H + 12), e(1, 1, 4 + H)], 'rgba(170,215,238,.6)', 1.2);
  poly(c, [e(0, 1, 4 + H), e(1, 1, 4 + H), e(1, .5, 4 + H + 12), e(0, .5, 4 + H + 12)], 'rgba(214,240,250,.6)', 1.2);
  for (let i = 1; i < 6; i++) { line(c, e(i / 6, 1, 4), e(i / 6, 1, 4 + H), WHT, 1.2); line(c, e(i / 6, 1, 4 + H), e(i / 6, .5, 4 + H + 12), WHT, 1.2); } line(c, e(1, .5, 4), e(1, .5, 4 + H + 12), WHT, 1.2); line(c, e(0, 1, 4 + H * .5), e(1, 1, 4 + H * .5), WHT, 1);
});
// ---------- park ----------
E('park', 'bandstand', 'Bandstand', 2, 2, 68, 'grass', (c, x, y, cx, cy) => pavilion(c, cx, cy + 3, 40, 34, 26, '#6FA8A0', '#F4EAD8', 8, WHT, () => {
  cyl(c, cx - 8, cy - 2, 7, 7, RED, '#FFF5E6', 1.1); bar(c, [cx + 9, cy - 2], [cx + 9, cy - 20], '#3F4A5A', 1.4); rr(c, cx + 4, cy - 26, 10, 7, 1, WHT, 1); line(c, [cx + 6, cy - 23.5], [cx + 12, cy - 23.5], INK, .8); line(c, [cx + 6, cy - 21.5], [cx + 12, cy - 21.5], INK, .8);
}));
E('park', 'picnic-table', 'Picnic table', 1, 1, 26, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 24, 9); box(c, x + .2, y + .2, .6, .13, 6, WOOD, WOODL); [[.26, .5], [.74, .5]].forEach(([u, v]) => bar(c, G(x + u, y + v), G(x + u, y + v, 11), WOODD, 2.2));
  box(c, x + .18, y + .38, .64, .28, 3, WOOD, '#FFF5E6', 11); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) poly(c, [G(x + .18 + i * .16, y + .38 + j * .14, 14), G(x + .34 + i * .16, y + .38 + j * .14, 14), G(x + .34 + i * .16, y + .52 + j * .14, 14), G(x + .18 + i * .16, y + .52 + j * .14, 14)], RED, 0);
  const b = G(x + .62, y + .5, 14); rr(c, b[0] - 5, b[1] - 6, 10, 6.5, 2, WOODL, 1); arcS(c, b[0], b[1] - 6, 4, Math.PI, Math.PI * 2, WOODD, 1.2); const a = G(x + .34, y + .52, 14); circ(c, a[0], a[1] - 2, 2.4, RED, .8);
  box(c, x + .2, y + .72, .6, .13, 6, WOOD, WOODL);
});
E('park', 'flower-arch', 'Rose arch', 1, 1, 54, 'path', (c, x, y) => {
  const one = (v, back) => { const a = G(x + .14, y + v), b = G(x + .86, y + v), q = G(x + .5, y + v, 62), col = back ? '#3E6B4F' : '#4E8A5C';
    bar(c, a, [a[0], a[1] - 26], col, 2.2); bar(c, b, [b[0], b[1] - 26], col, 2.2); curve(c, [a[0], a[1] - 26], q, [b[0], b[1] - 26], col, 2.4);
    for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t, p = [u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * (a[1] - 26) + 2 * u * t * q[1] + t * t * (b[1] - 26)]; puff(c, p[0], p[1], 3.6, i % 2 ? GRN : GRNL); if (!back || i % 2) flower(c, p[0] + (i % 2 ? 1.5 : -1.5), p[1] - 1, [RED, '#F58FAD', WHT][i % 3]); }
    if (!back) [a, b].forEach(p => [8, 16].forEach((h, k) => { puff(c, p[0], p[1] - h, 3.2, GRN); flower(c, p[0] + (k ? 1.5 : -1.5), p[1] - h - 1, k ? '#F58FAD' : RED); })); };
  one(.32, true); one(.68, false);
});
E('park', 'pond-bridge', 'Garden bridge', 1, 1, 32, 'water', (c, x, y) => bridge(c, x, y, 1, { rise: 7, base: 3, rail: 6, col: RED, deck: '#F3C9A0', posts: true }));
E('park', 'statue', 'Town cat statue', 1, 1, 48, 'plaza', (c, x, y, cx, cy) => {
  const BR = '#6FA8A0'; shadow(c, cx + 3, cy + 3, 18, 8); [[-17, 3, '#F58FAD'], [-11, 8, YEL], [15, 5, '#F58FAD'], [8, 10, WHT]].forEach(([dx, dy, col]) => flower(c, cx + dx, cy + dy, col));
  box(c, x + .3, y + .3, .4, .4, 4, '#B0ACBB', STONE); const f = box(c, x + .34, y + .34, .32, .32, 13, STONE, '#E4DFEA', 4); quad(c, f.L, .2, .8, .3, .7, YEL, .9);
  curve(c, [cx + 5, cy - 19], [cx + 13, cy - 21], [cx + 10, cy - 30], BR, 2.6); ell(c, cx, cy - 24, 6.5, 7.5, BR, 1.2); circ(c, cx - 1, cy - 35, 5.6, BR, 1.2);
  poly(c, [[cx - 6, cy - 37], [cx - 5.2, cy - 43], [cx - 2, cy - 39.6]], BR, 1.1); poly(c, [[cx + 3.6, cy - 37.6], [cx + 3.2, cy - 43.5], [cx, cy - 40]], BR, 1.1); circ(c, cx - 3, cy - 35.5, .9, '#3E6F69', 0); circ(c, cx + 1, cy - 35.5, .9, '#3E6F69', 0);
  c.beginPath(); c.ellipse(cx - 3, cy - 27, 1.6, 3.4, .3, 0, 7); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
});
E('park', 'sandbox', 'Sandbox', 1, 1, 20, 'grass', (c, x, y, cx, cy) => {
  box(c, x + .14, y + .14, .72, .72, 4, WOOD, WOODL); poly(c, [G(x + .2, y + .2, 3.4), G(x + .8, y + .2, 3.4), G(x + .8, y + .8, 3.4), G(x + .2, y + .8, 3.4)], SAND, 1);
  mound(c, cx - 5, cy - 4, 8, 3.4, 6, '#EBD49A', 1); cyl(c, cx + 9, cy + 1, 3.6, 6, RED, '#F0766B', 1); line(c, [cx - 2, cy + 5], [cx + 4, cy + 9], BLUE, 1.6); ellR(c, cx - 3, cy + 4.4, 2.6, 1.7, .5, BLUE, .8);
  ell(c, cx + 2, cy - 10, 3.4, 2.6, YEL, .9); circ(c, cx + 4.4, cy - 12.6, 2, YEL, .9); poly(c, [[cx + 6, cy - 13], [cx + 8.4, cy - 12.2], [cx + 6, cy - 11.6]], '#F08A3C', .6);
});
E('park', 'seesaw', 'Seesaw', 1, 1, 22, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 3, 24, 7); const a = G(x + .1, y + .5, 4), b = G(x + .9, y + .5, 16); poly(c, [[cx - 5, cy + 3], [cx + 5, cy + 3], [cx, cy - 9]], STEELD, 1.2); bar(c, a, b, BLUE, 3.4);
  [[a, RED], [b, YEL]].forEach(([p, col]) => { ellR(c, p[0], p[1] - 2, 5, 2.6, .3, col, 1); const q = lerp(p, [cx, cy - 10], .22); bar(c, q, [q[0], q[1] - 7], STEELD, 1.4); line(c, [q[0] - 2.5, q[1] - 7], [q[0] + 2.5, q[1] - 7], STEELD, 1.8); });
});
E('park', 'grand-fountain', 'Grand fountain', 2, 2, 54, 'plaza', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 5, 44, 20); cyl(c, cx, cy + 4, 42, 7, STONE, '#E4DFEA', 1.3); ell(c, cx, cy - 3, 37, 18.5, WATER, 1.1); ring(c, cx, cy - 3, 24, 11, 'rgba(255,255,255,.6)', 1.3); ring(c, cx, cy - 3, 12, 5.4, 'rgba(255,255,255,.7)', 1.2);
  cyl(c, cx, cy - 3, 6, 17, STONE, null, 1.2); [[-13, 1], [13, 1], [-6, 3], [6, 3]].forEach(([dx, dy]) => line(c, [cx + dx, cy - 21 + dy], [cx + dx * 1.15, cy - 5 + dy * 2], '#D6F1F8', 1.8));
  mound(c, cx, cy - 22, 17, 5, 5, '#B0ACBB', 1.2); ell(c, cx, cy - 23, 17, 6, '#E4DFEA', 1.2); ell(c, cx, cy - 23.5, 13.5, 4.4, '#9ADDEA', .9); cyl(c, cx, cy - 23, 3, 11, STONE, '#E4DFEA', 1.1);
  [-1, 1].forEach(s => { c.beginPath(); c.moveTo(cx, cy - 36); c.quadraticCurveTo(cx + s * 13, cy - 48, cx + s * 11, cy - 25); c.strokeStyle = '#D6F1F8'; c.lineWidth = 2; c.lineCap = 'round'; c.stroke(); }); line(c, [cx, cy - 35], [cx, cy - 47], '#D6F1F8', 2.2); circ(c, cx, cy - 48, 2.2, WHT, 0);
  [[-28, -6], [26, -1], [4, 9]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.3, WHT, 0));
});
E('park', 'topiary', 'Topiary', 1, 1, 44, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 13, 5); rr(c, cx - 1.4, cy - 30, 2.8, 24, 1, WOODD, 1); cyl(c, cx, cy + 1, 6.5, 8, '#C9784E', '#8A5A3A', 1.1); puff(c, cx, cy - 18, 9.5, GRN); puff(c, cx, cy - 33, 7, GRNL, true);
  [[-5, -20], [4, -15], [2, -22]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.2, '#F58FAD', 0)); flower(c, cx - 13, cy + 5, YEL); flower(c, cx + 14, cy + 3, '#F58FAD');
});
// ---------- commercial ----------
E('commercial', 'market-hall', 'Market hall', 3, 2, 100, 'plaza', (c, x, y) => {
  const x0 = x + .08, y0 = y + .08, w = 2.84, d = 1.6, H = 34, f = hut(c, x0, y0, w, d, H, '#F4D9B8', '#8CCFD9', 24);
  for (let i = 1; i < 10; i++) line(c, G(x0 + i * w / 10, y0 + d + .1, H + 1), G(x0 + i * w / 10, y0 + d / 2, H + 24), WHT, 1.3); line(c, G(x0 - .1, y0 + d * .76, H + 12), G(x0 + w + .1, y0 + d * .76, H + 12), WHT, 1.2);
  quad(c, f.L, 0, 1, 0, .12, '#D9B48A', .9); [.06, .25, .64, .83].forEach(u => { arch(c, f.L, u, u + .12, .2, .5, .16, GLASS, 1.2); line(c, f.L(u + .06, .2), f.L(u + .06, .66), WHT, 1.1); });
  arch(c, f.L, .42, .58, 0, .46, .2, '#8C5E3C', 1.2); line(c, f.L(.5, 0), f.L(.5, .64), '#6B4A30', 1.1); quad(c, f.L, .3, .7, .77, .96, '#4FAA7C', 1.1); faceText(c, f.L, .5, .87, 'MARKET HALL', 5.6, WHT);
  arch(c, f.R, .3, .7, .22, .6, .2, GLASS, 1.2); line(c, f.R(.5, .22), f.R(.5, .8), WHT, 1.1); flag(c, G(x0 + w, y0 + d / 2, H + 24), 13, RED); flag(c, G(x0, y0 + d / 2, H + 24), 13, YEL);
  [['#F08A3C', .25], ['#6CC05F', .62], [RED, 2.05], ['#F7CF5A', 2.42]].forEach(([col, u]) => { box(c, x + u, y + 1.74, .3, .2, 6, WOOD, WOODL); [[.08, .06], [.2, .1], [.14, .14]].forEach(([a, b]) => { const p = G(x + u + a, y + 1.74 + b, 7.5); circ(c, p[0], p[1], 2.4, col, .7); }); });
});
E('commercial', 'cafe-terrace', 'Café terrace', 1, 1, 50, 'sidewalk', (c, x, y, cx, cy, r) => {
  const col = pk(r, [RED, '#4FAA7C', '#F08A3C', '#4D8BD6']); dia(c, x, y, 1, 1, '#E9D9B8', 1, .06); [.3, .5, .7].forEach(v => line(c, G(x + .08, y + v), G(x + .92, y + v), 'rgba(59,47,69,.14)', 1));
  const ch = (u, v) => { const p = P(x + u, y + v); rr(c, p[0] - 3.4, p[1] - 12, 6.8, 7, 1.5, '#4FAA7C', 1); rr(c, p[0] - 3.8, p[1] - 6.5, 7.6, 3, 1.2, '#6CC9A0', 1); line(c, [p[0] - 3, p[1] - 3.5], [p[0] - 3, p[1]], '#3F4A5A', 1.2); line(c, [p[0] + 3, p[1] - 3.5], [p[0] + 3, p[1]], '#3F4A5A', 1.2); };
  ch(.3, .3); nat(c, 'potted', x + .86, y + .2, .6); bar(c, [cx, cy + 2], [cx, cy - 34], '#3F4A5A', 1.6); line(c, [cx, cy], [cx, cy - 8], '#3F4A5A', 2); ell(c, cx, cy - 9, 10, 5, WHT, 1.1); rr(c, cx - 6, cy - 12.5, 3.4, 3, 1, '#FFF5E6', .8); rr(c, cx + 2, cy - 11.5, 3.4, 3, 1, '#FFF5E6', .8); ch(.72, .78);
  cone(c, cx, cy - 30, 23, 8.5, 13, col, 1.3); const ap = [cx, cy - 43], rim = i => [cx + Math.cos(Math.PI * i / 6) * 23, cy - 30 + Math.sin(Math.PI * i / 6) * 8.5]; for (let i = 1; i < 6; i += 2) poly(c, [ap, rim(i), rim(i + 1)], '#FFF5E6', .9); circ(c, cx, cy - 44, 1.8, YEL, .9);
});
E('commercial', 'street-arch', 'Shopping street arch', 1, 1, 54, 'sidewalk', (c, x, y) => {
  gate(c, x, y, 'SHOPS', '#3F4A5A', '#F58FAD', WHT, 40); const F = fc(x + .1, y + .5, x + .9, y + .5, 1, 26);
  [.14, .32, .5, .68, .86].forEach((u, i) => { const p = F(u, 0); line(c, p, [p[0], p[1] + 4], INK, 1); ell(c, p[0], p[1] + 7, 2.8, 3.6, i % 2 ? YEL : RED, .9); });
});
E('commercial', 'street-clock', 'Street clock', 1, 1, 64, 'sidewalk', (c, x, y, cx, cy) => {
  const D = '#2F5D50'; shadow(c, cx + 1, cy + 2, 10, 4); cyl(c, cx, cy + 2, 6, 4, D, '#3E7A68', 1.1); rr(c, cx - 1.8, cy - 40, 3.6, 40, 1.5, D, 1.1); bar(c, [cx - 12, cy - 26], [cx + 12, cy - 26], D, 1.6);
  [-12, 12].forEach(dx => { line(c, [cx + dx, cy - 26], [cx + dx, cy - 21], INK, 1); c.beginPath(); c.ellipse(cx + dx, cy - 20, 5, 6, 0, 0, Math.PI); c.closePath(); c.fillStyle = WOODL; c.fill(); ink(c, 1); puff(c, cx + dx - 2, cy - 20, 3.2, GRNL); puff(c, cx + dx + 2.4, cy - 20, 3, GRN); flower(c, cx + dx, cy - 22, '#F58FAD'); });
  circ(c, cx, cy - 48, 9.5, D, 1.2); circ(c, cx, cy - 48, 7, '#FFFDF5', 1); line(c, [cx, cy - 48], [cx, cy - 53], INK, 1.3); line(c, [cx, cy - 48], [cx + 3.5, cy - 46.5], INK, 1.3); [[0, -6], [6, 0], [0, 6], [-6, 0]].forEach(([dx, dy]) => circ(c, cx + dx, cy - 48 + dy, .6, INK, 0)); circ(c, cx, cy - 59, 2, YEL, .9);
});
E('commercial', 'mall-corner', 'Mall corner', 2, 2, 102, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 78, wall: '#E8F1F7', roofType: 'flat', roof: '#D5E2EC', trim: '#F2836B', door: '#F2836B', floors: 3, winL: 3, winR: 2, sign: 'MALL', big: true, board: 'cart', iconCol: '#F2836B' }, (x, y) => {
  const fR = fc(x + 2, y, x + 2, y + 2, 78); quad(c, fR, .06, .2, .36, .96, '#5A4B86', 1.1); ['S', 'A', 'L', 'E'].forEach((ch, i) => faceText(c, fR, .13, .87 - i * .14, ch, 7, '#FFE27A', true));
  const p = G(x + 1.9, y + 1.9); cyl(c, p[0], p[1] + 1, 9, 84, GLASS, '#F2836B', 1.3); [20, 40, 60].forEach(h => { c.beginPath(); c.ellipse(p[0], p[1] + 1 - h, 9, 4.5, 0, 0, Math.PI); c.strokeStyle = WHT; c.lineWidth = 1.4; c.stroke(); }); line(c, [p[0] - 3, p[1] - 4], [p[0] - 3, p[1] - 78], 'rgba(255,255,255,.7)', 1.6);
  rr(c, p[0] - 4, p[1] - 9, 8, 14, 2, '#F2836B', 1);
}));
E('commercial', 'neon-sign', 'Neon sign', 1, 1, 64, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 1, cy + 2, 9, 4); rr(c, cx - 2, cy - 58, 4, 59, 1.5, '#3F4A5A', 1.1);
  rr(c, cx - 19, cy - 62, 38, 17, 5, 'rgba(245,143,173,.32)', 0); rr(c, cx - 16, cy - 59.5, 32, 12, 3, DARK, 1.2); label(c, 'OPEN', cx, cy - 53.2, 7.6, '#FF9CC8');
  rr(c, cx - 3, cy - 44, 20, 12, 3, DARK, 1.2); poly(c, [[cx, cy - 39.5], [cx + 8, cy - 39.5], [cx + 8, cy - 42], [cx + 14, cy - 38], [cx + 8, cy - 34], [cx + 8, cy - 36.5], [cx, cy - 36.5]], '#FFE27A', 0);
  circ(c, cx - 8, cy - 22, 10.5, 'rgba(126,224,208,.3)', 0); circ(c, cx - 8, cy - 22, 8, DARK, 1.2); icon(c, 'cup', cx - 8.5, cy - 21.5, '#7EE0D0'); icon(c, 'star', cx + 11, cy - 24, '#FFE27A');
});
E('commercial', 'office-tower', 'Office tower', 2, 2, 154, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 132, wall: '#CFE1F5', roofType: 'flat', roof: '#BACCE2', trim: '#41629A', door: '#41629A', floors: 6, winL: 3, winR: 3, sign: 'OFFICE', big: true }, (x, y) => {
  box(c, x + .3, y + .35, .5, .4, 9, '#9EB3C2', '#B9CAD6', 137); const a = G(x + 1.35, y + .8, 137); bar(c, a, [a[0], a[1] - 22], STEELD, 1.6); line(c, [a[0] - 4, a[1] - 14], [a[0] + 4, a[1] - 14], STEELD, 1.2); circ(c, a[0], a[1] - 23, 2, RED, .9);
  const s = G(x + 1.3, y + 1.5, 137); ell(c, s[0], s[1] - 4, 6, 3, '#DDE3EA', 1); line(c, s, [s[0], s[1] - 3], STEELD, 1.4);
}));
E('commercial', 'kiosk', 'News kiosk', 1, 1, 46, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 22, 10); const f = box(c, x + .2, y + .2, .6, .6, 26, '#4FAA7C', null); quad(c, f.L, .1, .9, .44, .84, '#2F5D50', 1.1);
  ['#F58FAD', '#F7CF5A', '#7EC8E3', '#FFFFFF', '#F2836B'].forEach((col, i) => quad(c, f.L, .1 + i * .165, .1 + i * .165 + .13, .1, .38, col, .8)); quad(c, f.R, .2, .8, .2, .8, '#FFF5D6', 1); quad(c, f.R, .28, .72, .3, .7, '#F2836B', 0);
  const g = f.L(.5, .52); circ(c, g[0], g[1] - 3, 2.6, '#F2C9A5', .8); box(c, x + .12, y + .12, .76, .76, 4, '#3E8A62', '#F7CF5A', 26);
  const F = fc(x + .26, y + .88, x + .74, y + .88, 9, 31); quad(c, F, 0, 1, 0, 1, '#FFF5D6', 1.1); faceText(c, F, .5, .5, 'NEWS', 5.6, '#C93A2B');
});
E('commercial', 'arcade', 'Arcade', 2, 2, 78, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 50, wall: '#5A4B86', roofType: 'flat', roof: '#4A3D70', trim: '#F58FAD', door: '#7EC8E3', sign: 'ARCADE', big: true, marquee: true, winR: 1, board: 'star', boardCol: '#3B2F45', iconCol: '#FFE27A' }, (x, y) => {
  const fL = fc(x, y + 2, x + 2, y + 2, 50), fR = fc(x + 2, y, x + 2, y + 2, 50); line(c, fL(.03, .06), fL(.03, .7), '#7EE0D0', 1.6); line(c, fL(.97, .06), fL(.97, .7), '#7EE0D0', 1.6);
  [[.2, .82, '#FFE27A'], [.8, .8, '#7EE0D0'], [.5, .16, '#FF9CC8']].forEach(([u, v, col]) => { const p = fR(u, v); icon(c, 'star', p[0], p[1], col); });
  const j = G(x + 1.45, y + .8, 55); ell(c, j[0], j[1], 7, 3.5, DARK, 1); bar(c, j, [j[0] + 3, j[1] - 13], STEEL, 2); circ(c, j[0] + 3.5, j[1] - 15, 4.2, RED, 1.1);
}));
// ---------- residential ----------
E('residential', 'row-houses', 'Row houses', 3, 2, 84, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 3, h: 2, parts: [
  { dx: 0, w: 1, h: 2, H: 46, wall: '#FFD9C9', roofType: 'gable', roof: '#B5563F', R: 15, door: '#7A5236', floors: 2, winL: 1, winR: 0 },
  { dx: 1, w: 1, h: 2, H: 54, wall: '#D9ECF7', roofType: 'gable', roof: '#5B7B9A', R: 15, door: '#3D5A9A', floors: 2, winL: 1, winR: 0, chimney: true },
  { dx: 2, w: 1, h: 2, H: 46, wall: '#FFF0B5', roofType: 'gable', roof: '#6B8F5E', R: 15, door: '#4E8A5C', floors: 2, winL: 1, winR: 1 }] }, (x, y) => {
  [[.2, '#F58FAD'], [1.2, YEL], [2.2, RED]].forEach(([u, col]) => { const p = G(x + u, y + 2.04); rr(c, p[0] - 3, p[1] - 5, 6, 5, 1.5, '#C9784E', .9); circ(c, p[0] - 1.5, p[1] - 7, 2.2, col, .8); circ(c, p[0] + 1.8, p[1] - 8, 2.2, GRNL, .8); });
}));
E('residential', 'bungalow', 'Bungalow', 2, 2, 68, 'grass', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 34, wall: '#DDF0E0', roofType: 'gable', roof: '#6B8FB5', R: 20, door: '#F2C14E', winL: 2, winR: 1, chimney: true }, (x, y) => {
  const f = fc(x, y + 2, x + 2, y + 2, 34); [.1, .72].forEach(u => { quad(c, f, u - .01, u + .19, .2, .28, WOOD, .9); [.03, .09, .15].forEach((d, i) => { const p = f(u + d, .31); circ(c, p[0], p[1], 2, [RED, '#F58FAD', YEL][i], .7); }); });
  [.37, .63].forEach(u => bar(c, G(x + 2 * u, y + 2.12), G(x + 2 * u, y + 2.12, 23), WHT, 1.6)); poly(c, [f(.35, .7), f(.65, .7), G(x + 1.32, y + 2.14, 23), G(x + .72, y + 2.14, 23)], '#5B7B9A', 1.1);
}));
E('residential', 'villa', 'Seaside villa', 2, 2, 92, 'grass', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 56, wall: '#FFFFFF', roofType: 'flat', roof: '#EDF3F5', trim: '#58B7C4', door: '#58B7C4', floors: 2, winL: 2, winR: 1, balcony: true }, (x, y) => {
  const p = G(x + 1.3, y + .9, 61); bar(c, p, [p[0], p[1] - 16], '#3F4A5A', 1.4); cone(c, p[0], p[1] - 13, 13, 5, 8, '#F7CF5A', 1.1); const q = G(x + 1.0, y + 1.3, 61); rr(c, q[0] - 6, q[1] - 4, 12, 4, 1.5, '#F2836B', .9);
  nat(c, 'potted', x + .45, y + .6, .7, 61); nat(c, 'palm', x + .2, y + 2.02, .32);
}));
E('residential', 'garden', 'Kitchen garden', 1, 1, 20, 'grass', (c, x, y) => {
  dia(c, x, y, 1, 1, '#B98A5A', 1, .08); [.4, .64].forEach(v => line(c, G(x + .1, y + v), G(x + .9, y + v), 'rgba(59,47,69,.2)', 1.2));
  [.2, .4, .6, .8].forEach((u, i) => { const p = P(x + u, y + .26); puff(c, p[0], p[1] - 3, 4, i % 2 ? GRNL : '#8CCB6A'); });
  [.2, .36, .52, .68, .84].forEach(u => { const p = P(x + u, y + .52); tuft(c, p[0], p[1] - 2, GRN); poly(c, [[p[0] - 1.6, p[1] - 2], [p[0] + 1.6, p[1] - 2], [p[0], p[1] + 1.5]], '#F08A3C', .6); });
  [.24, .5, .76].forEach(u => { const p = P(x + u, y + .78); bar(c, p, [p[0], p[1] - 16], WOODL, 1.3); puff(c, p[0], p[1] - 7, 3.2, GRN); puff(c, p[0] + 1, p[1] - 12, 2.6, GRNL); circ(c, p[0] - 2.4, p[1] - 6, 1.6, RED, .6); circ(c, p[0] + 2.4, p[1] - 10, 1.6, RED, .6); });
  const w = P(x + .9, y + .42); rr(c, w[0] - 4, w[1] - 7, 7, 7, 1.5, '#6FB3E8', 1); line(c, [w[0] + 3, w[1] - 5], [w[0] + 8, w[1] - 8], '#6FB3E8', 1.6); arcS(c, w[0] - 0.5, w[1] - 7, 3, Math.PI, Math.PI * 2, '#4D8BD6', 1.2);
});
E('residential', 'mailbox', 'Mailbox', 1, 1, 36, 'grass', (c, x, y, cx, cy, r) => {
  const col = pk(r, [BLUE, RED, '#4FAA7C', '#F2B23E']); shadow(c, cx, cy + 1, 9, 4); rr(c, cx - 1.6, cy - 18, 3.2, 19, 1.2, WOODD, 1.1);
  rr(c, cx - 3, cy - 27, 18, 10, 5, shade(col, .8), 1.2); rr(c, cx - 9, cy - 27, 12, 10, 5, col, 1.2); circ(c, cx - 3, cy - 21.5, 1.1, WHT, 0); line(c, [cx + 9, cy - 24], [cx + 9, cy - 32], '#3F4A5A', 1.3); c.fillStyle = RED; c.fillRect(cx + 9, cy - 32.5, 5, 3.4);
  rr(c, cx - 15, cy + 1, 9, 3.6, 1.8, '#FFF5E6', .9); tuft(c, cx + 10, cy + 4, GRN); flower(c, cx + 14, cy + 2, '#F58FAD'); flower(c, cx + 7, cy + 5, YEL);
});
E('residential', 'corner-shop', 'Corner shop', 2, 2, 70, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 42, wall: '#FFE9A8', roofType: 'flat', roof: '#F0D98A', trim: '#D9534A', door: '#D9534A', awning: ['#D9534A', '#FFFFFF'], sign: 'MINI MART', big: true, winR: 1, board: 'cart', boardCol: '#FFFFFF', iconCol: '#D9534A' }, (x, y) => {
  [[.1, '#F08A3C'], [.42, '#6CC05F'], [.74, RED]].forEach(([u, col]) => { const f = box(c, x + u, y + 2.0, .26, .1, 7, WOOD, WOODL); [.06, .13, .2].forEach(a => { const p = G(x + u + a, y + 2.05, 8.6); circ(c, p[0], p[1], 2.2, col, .7); }); });
  const s = G(x + 1.84, y + 2.06); rr(c, s[0] - 1, s[1] - 12, 2, 12, 1, '#3F4A5A', .8); circ(c, s[0], s[1] - 15, 4.4, '#FFF5E6', 1); circ(c, s[0] - 1.2, s[1] - 14.5, 1.2, RED, 0); circ(c, s[0] + 1.4, s[1] - 16, 1.2, BLUE, 0); circ(c, s[0] + .6, s[1] - 13.4, 1.1, YEL, 0);
}));
E('residential', 'car', 'Parked car', 1, 1, 30, 'road-x', (c, x, y, cx, cy, r) => {
  const col = pk(r, ['#E2564B', '#4D8BD6', '#F2B23E', '#6CC9A0', '#F58FAD', '#F4F6FA']), v = veh(c, x, y, 1, { col, H: 9, cab: [.2, .76, 7.5, col], wheels: [.22, .78] });
  quad(c, v.cab.L, .08, .48, .12, .86, GLASS, .9); quad(c, v.cab.L, .54, .92, .12, .86, GLASS, .9); quad(c, v.cab.R, .1, .9, .12, .86, GLASS, .9); const h = v.f.L(.5, .55); line(c, [h[0] - 1.5, h[1]], [h[0] + 1.5, h[1] + .8], DIM, 1.2);
});
E('residential', 'picket-fence', 'Picket fence', 1, 1, 24, 'grass', (c, x, y, cx, cy, r, o) => {
  const yy = o.dir === 'y'; [.25, .6, .85].forEach((t, i) => { const p = yy ? P(x + .36, y + t) : P(x + t, y + .36); tuft(c, p[0], p[1], GRN); flower(c, p[0], p[1] - 6, [RED, YEL, '#F58FAD'][i]); });
  if (yy) fence(c, x + .5, y + .02, x + .5, y + .98, 3, WHT, 13, true); else fence(c, x + .02, y + .5, x + .98, y + .5, 3, WHT, 13, true);
});
E('residential', 'clothesline', 'Clothesline', 1, 1, 44, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 2, 22, 6); side(c, x + .5, y + .5, () => {
    [-13, 13].forEach(px => { bar(c, [px, 0], [px, -32], WOODD, 2); bar(c, [px - 4, -31], [px + 4, -31], WOODD, 1.8); }); line(c, [-13, -30], [13, -30], '#FFF5E6', 1);
    rr(c, -10.5, -30, 6.5, 10, 1, '#7EC8E3', 1); poly(c, [[-2.5, -30], [5.5, -30], [7.5, -27], [5.5, -25.5], [5.5, -19], [-2.5, -19], [-2.5, -25.5], [-4.5, -27]], '#F58FAD', 1); rr(c, 8, -30, 3.6, 7, 1.2, YEL, .9);
  });
  const b = [cx + 14, cy + 8]; cyl(c, b[0], b[1], 5.5, 5, WOODL, '#FFF5E6', 1); 
});
// ---------- school ----------
E('school', 'sports-field', 'Football pitch', 3, 2, 46, 'grass', (c, x, y) => {
  dia(c, x, y, 3, 2, '#7CC462', 1, .06); for (let i = 0; i < 6; i += 2) poly(c, [G(x + .2 + i * .433, y + .2), G(x + .2 + (i + 1) * .433, y + .2), G(x + .2 + (i + 1) * .433, y + 1.8), G(x + .2 + i * .433, y + 1.8)], '#8BD070', 0);
  const L = (a, b, d, e) => line(c, G(x + a, y + b), G(x + d, y + e), WHT, 1.4); L(.2, .2, 2.8, .2); L(2.8, .2, 2.8, 1.8); L(2.8, 1.8, .2, 1.8); L(.2, 1.8, .2, .2); L(1.5, .2, 1.5, 1.8); L(.2, .6, .55, .6); L(.55, .6, .55, 1.4); L(.55, 1.4, .2, 1.4); L(2.8, .6, 2.45, .6); L(2.45, .6, 2.45, 1.4); L(2.45, 1.4, 2.8, 1.4);
  const m = P(x + 1.5, y + 1); ring(c, m[0], m[1], 13, 6.5, WHT, 1.4);
  const goal = (gx, back) => { const a = G(gx, y + .76), b = G(gx, y + 1.24), n1 = G(gx + back, y + .76), n2 = G(gx + back, y + 1.24); poly(c, [[a[0], a[1] - 12], [b[0], b[1] - 12], n2, n1], 'rgba(255,255,255,.45)', 0); bar(c, a, [a[0], a[1] - 12], WHT, 1.6); bar(c, b, [b[0], b[1] - 12], WHT, 1.6); bar(c, [a[0], a[1] - 12], [b[0], b[1] - 12], WHT, 1.6); };
  goal(x + .2, -.1); goal(x + 2.8, .1); const bl = P(x + 1.72, y + 1.1); shadow(c, bl[0], bl[1], 4, 1.6); circ(c, bl[0], bl[1] - 3, 3, WHT, 1); circ(c, bl[0], bl[1] - 3, 1, INK, 0);
  [[.2, .2], [2.8, .2], [.2, 1.8], [2.8, 1.8]].forEach(([u, v]) => { const p = G(x + u, y + v); line(c, p, [p[0], p[1] - 9], '#3F4A5A', 1.1); poly(c, [[p[0], p[1] - 9], [p[0] + 5, p[1] - 7.5], [p[0], p[1] - 6]], YEL, .7); });
});
E('school', 'basketball-court', 'Basketball court', 2, 1, 32, 'sidewalk', (c, x, y) => {
  dia(c, x, y, 2, 1, '#E8A15C', 1, .05); const L = (a, b, d, e) => line(c, G(x + a, y + b), G(x + d, y + e), WHT, 1.3); L(.14, .14, 1.86, .14); L(1.86, .14, 1.86, .86); L(1.86, .86, .14, .86); L(.14, .86, .14, .14); L(1.3, .32, 1.86, .32); L(1.3, .32, 1.3, .68); L(1.3, .68, 1.86, .68);
  poly(c, [G(x + 1.3, y + .32), G(x + 1.86, y + .32), G(x + 1.86, y + .68), G(x + 1.3, y + .68)], 'rgba(77,139,214,.4)', 0); const m = P(x + .5, y + .5); ring(c, m[0], m[1], 9, 4.5, WHT, 1.3);
  const b = P(x + .8, y + .62); shadow(c, b[0], b[1], 4.5, 1.8); circ(c, b[0], b[1] - 3.6, 3.6, '#F08A3C', 1); line(c, [b[0] - 3.4, b[1] - 3.6], [b[0] + 3.4, b[1] - 3.6], INK, .7);
  const p = G(x + 1.9, y + .5); bar(c, p, [p[0], p[1] - 30], '#3F4A5A', 2); const F = fc(x + 1.84, y + .22, x + 1.84, y + .78, 15, 23); quad(c, F, 0, 1, 0, 1, WHT, 1.2); if (OUT || true) { path(c, [F(.34, .12), F(.66, .12), F(.66, .56), F(.34, .56)]); c.strokeStyle = RED; c.lineWidth = 1.2; c.stroke(); }
  const rm = G(x + 1.7, y + .5, 25); poly(c, [[rm[0] - 4.6, rm[1]], [rm[0] + 4.6, rm[1]], [rm[0] + 2.6, rm[1] + 7], [rm[0] - 2.6, rm[1] + 7]], 'rgba(255,255,255,.6)', 0); ring(c, rm[0], rm[1], 5, 2.5, '#F08A3C', 1.6);
});
E('school', 'school-bus', 'School bus', 2, 1, 42, 'road-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#F2B23E', H: 18, wheels: [.18, .8] }); quad(c, v.f.L, 0, 1, .34, .4, DARK, 0); for (let i = 0; i < 5; i++) quad(c, v.f.L, .06 + i * .155, .18 + i * .155, .52, .88, GLASS, .9);
  quad(c, v.f.L, .85, .95, .1, .88, '#D99A2B', .9); quad(c, v.f.R, .1, .9, .5, .9, GLASS, .9); faceText(c, v.f.L, .44, .2, 'SCHOOL', 4.6, DARK); const s = v.f.L(.02, .62); circ(c, s[0] - 2, s[1], 3, RED, .8);
  [.2, .8].forEach(u => { const p = v.f.R(u, 1); circ(c, p[0], p[1] - 1, 1.4, RED, .6); });
});
E('school', 'flagpole', 'Flagpole', 1, 1, 76, 'grass', (c, x, y, cx, cy, r) => {
  const col = pk(r, [BLUE, RED, '#4FAA7C', '#9A7CCB']); shadow(c, cx + 2, cy + 2, 11, 5); cyl(c, cx, cy + 2, 8, 4, STONE, '#E4DFEA', 1.1); [[-13, 3, YEL], [12, 5, '#F58FAD'], [0, 9, WHT]].forEach(([dx, dy, k]) => flower(c, cx + dx, cy + dy, k));
  bar(c, [cx, cy - 2], [cx, cy - 68], '#DDD8E4', 1.8); circ(c, cx, cy - 70, 2.2, YEL, .9);
  c.beginPath(); c.moveTo(cx + 1.4, cy - 67); c.quadraticCurveTo(cx + 8, cy - 70, cx + 13, cy - 66); c.quadraticCurveTo(cx + 18, cy - 62.5, cx + 23, cy - 65); c.lineTo(cx + 23, cy - 52); c.quadraticCurveTo(cx + 18, cy - 49.5, cx + 13, cy - 53); c.quadraticCurveTo(cx + 8, cy - 57, cx + 1.4, cy - 54); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.1);
  icon(c, 'star', cx + 12, cy - 59.5, '#FFE27A');
});
E('school', 'school-gate', 'School gate', 1, 1, 50, 'sidewalk', (c, x, y) => {
  gate(c, x, y, 'SCHOOL', '#D98E6B', '#3D5A9A', WHT, 36); [.1, .9].forEach(u => { const p = G(x + u, y + .5); [10, 20, 30].forEach(h => line(c, [p[0] - 3.2, p[1] - h], [p[0] + 3.2, p[1] - h], 'rgba(59,47,69,.25)', 1)); });
  const F = fc(x + .16, y + .5, x + .84, y + .5, 20); [.08, .22, .36, .64, .78, .92].forEach(u => line(c, F(u, 0), F(u, 1 - Math.abs(u - .5) * .5), '#3F4A5A', 1.2)); line(c, F(.02, .5), F(.42, .5), '#3F4A5A', 1.2); line(c, F(.58, .5), F(.98, .5), '#3F4A5A', 1.2);
});
E('school', 'climbing-frame', 'Climbing frame', 1, 1, 40, 'grass', (c, x, y, cx, cy) => {
  const e = (u, v, h) => G(x + u, y + v, h), H = 26, a = .2, b = .8; shadow(c, cx + 2, cy + 3, 24, 10);
  bar(c, e(a, a, 0), e(a, a, H), BLUE, 2); bar(c, e(a, a, H), e(b, a, H), RED, 2); bar(c, e(a, a, H), e(a, b, H), RED, 2); bar(c, e(b, a, 0), e(b, a, H), BLUE, 2); bar(c, e(a, b, 0), e(a, b, H), BLUE, 2);
  [.4, .6].forEach(t => line(c, e(a + (b - a) * t, a, H), e(a + (b - a) * t, b, H), YEL, 1.8)); bar(c, e(b, a, H), e(b, b, H), RED, 2); bar(c, e(a, b, H), e(b, b, H), RED, 2);
  [8, 17].forEach(h => { bar(c, e(a, b, h), e(b, b, h), '#4FAA7C', 1.6); }); line(c, e(b, a, 0), e(b, b, H), '#E9D9B8', 1.1); line(c, e(b, b, 0), e(b, a, H), '#E9D9B8', 1.1); line(c, e(b, a, 13), e(b, b, 13), '#E9D9B8', 1.1);
  bar(c, e(b, b, 0), e(b, b, H), BLUE, 2); const bl = P(x + .5, y + .95); circ(c, bl[0], bl[1] - 3, 3.2, '#F58FAD', 1);
});
E('school', 'bleachers', 'Bleachers', 2, 1, 56, 'grass', (c, x, y) => {
  shadow(c, ...P(x + 1.03, y + .55), 42, 9); [BLUE, RED, '#F2B23E'].forEach((col, k) => box(c, x + .08, y + .1 + k * .27, 1.84, .27, (3 - k) * 7, '#C9CED8', col));
  [.08, 1.92].forEach(u => { bar(c, G(x + u, y + .12, 21), G(x + u, y + .12, 31), STEELD, 1.5); bar(c, G(x + u, y + .12, 31), G(x + u, y + .88, 15), STEELD, 1.5); bar(c, G(x + u, y + .88, 7), G(x + u, y + .88, 15), STEELD, 1.5); });
  [.4, .8, 1.2, 1.6].forEach((u, i) => { const p = G(x + u, y + .12, 31); line(c, G(x + u - .4, y + .12, 31), p, INK, .8); poly(c, [[p[0] - 3, p[1]], [p[0] + 3, p[1] + 1.5], [p[0], p[1] + 7]], [RED, YEL, BLUE, '#4FAA7C'][i], .7); });
});
E('school', 'observatory', 'College observatory', 2, 2, 66, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 4, cy + 6, 34, 15); cyl(c, cx, cy + 5, 30, 24, '#F2EEE6', null, 1.3); c.beginPath(); c.ellipse(cx, cy - 7, 30, 15, 0, 0, Math.PI); c.strokeStyle = '#8C7A5E'; c.lineWidth = 1.6; c.stroke();
  half(c, cx - 4, cy + 18.5, 6, 15, '#6B4C34', 1.2); [[-20, -1], [13, 3]].forEach(([dx, dy]) => rr(c, cx + dx - 3, cy + dy - 9, 6, 9, 3, GLASS, 1));
  mound(c, cx, cy - 19, 30, 15, 29, '#C9D4E2', 1.3); [-.5, .35].forEach(k => { c.beginPath(); c.ellipse(cx + k * 14, cy - 19, 30 - Math.abs(k) * 22, 29, 0, Math.PI, Math.PI * 2); c.strokeStyle = 'rgba(59,47,69,.18)'; c.lineWidth = 1.1; c.stroke(); });
  poly(c, [[cx + 1, cy - 47], [cx + 9, cy - 46], [cx + 23, cy - 13], [cx + 13, cy - 8]], DARK, 1.2); bar(c, [cx + 12, cy - 28], [cx + 25, cy - 50], '#F4F6FA', 5); ellR(c, cx + 25.6, cy - 51, 3.6, 2.2, .5, GLASS, 1);
  c.beginPath(); c.ellipse(cx - 12, cy - 32, 4, 9, .5, 0, 7); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill(); icon(c, 'star', cx + 40, cy - 56, '#FFE27A'); circ(c, cx - 34, cy - 52, 1.6, '#FFE27A', .6);
});
// ---------- hospital ----------
E('hospital', 'ambulance', 'Ambulance', 2, 1, 42, 'road-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#FFFFFF', H: 18, stripe: RED, sv: .3, wheels: [.2, .8] }); quad(c, v.f.L, .76, .95, .54, .88, GLASS, .9); quad(c, v.f.R, .1, .9, .52, .9, GLASS, .9);
  const p = v.f.L(.4, .74); icon(c, 'cross', p[0], p[1]); quad(c, v.f.L, .04, .16, .54, .86, GLASS, .9); box(c, v.x0 + v.w * .72, v.y0 + .1, .1, .22, 3, BLUE, '#7EC8E3', v.b + v.H);
});
E('hospital', 'ambulance-bay', 'Ambulance bay', 2, 1, 72, 'sidewalk', (c, x, y) => {
  const e = (u, v, h) => G(x + u, y + v, h), post = (u, v) => { bar(c, e(u, v, 0), e(u, v, 30), WHT, 2.4); line(c, e(u, v, 8), e(u, v, 12), RED, 2.4); };
  dia(c, x, y, 2, 1, '#D7DCE3', 1, .04); for (let i = 0; i < 7; i++) line(c, e(.2 + i * .24, .2), e(.36 + i * .24, .8), 'rgba(242,193,78,.9)', 1.6); path(c, [e(.16, .16), e(1.84, .16), e(1.84, .84), e(.16, .84)]); c.strokeStyle = WHT; c.lineWidth = 1.6; c.stroke();
  post(.1, .1); post(1.9, .1); post(.1, .9); post(1.9, .9); const f = box(c, x + .03, y + .03, 1.94, .94, 8, '#FFFFFF', '#E2EEF1', 30); quad(c, f.L, 0, 1, 0, .22, RED, 0); quad(c, f.R, 0, 1, 0, .22, shade(RED, .84), 0); faceText(c, f.L, .5, .6, 'EMERGENCY', 5.2, '#C93A2B');
  const s = e(.5, .5, 38); [-6, 6].forEach(dx => line(c, [s[0] + dx, s[1]], [s[0] + dx, s[1] - 6], '#3F4A5A', 1.6)); rr(c, s[0] - 10, s[1] - 23, 20, 18, 4, WHT, 1.3); icon(c, 'cross', s[0], s[1] - 14);
});
E('hospital', 'helipad', 'Helipad', 2, 2, 34, 'sidewalk', (c, x, y, cx, cy) => {
  dia(c, x, y, 2, 2, '#8E96A6', 1.2, .08); ring(c, cx, cy, 39, 19.5, YEL, 2.6); ring(c, cx, cy, 28, 14, WHT, 1.8); const L = (a, b, d, e) => line(c, G(x + a, y + b), G(x + d, y + e), WHT, 4); L(.74, .72, .74, 1.28); L(1.26, .72, 1.26, 1.28); L(.74, 1, 1.26, 1);
  [[.14, .14, RED], [1.86, .14, '#6CC05F'], [.14, 1.86, '#6CC05F'], [1.86, 1.86, RED]].forEach(([u, v, col]) => { const p = P(x + u, y + v); circ(c, p[0], p[1] - 1.5, 2.4, col, .9); });
});
E('hospital', 'helicopter', 'Rescue helicopter', 2, 2, 48, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 6, 34, 11); [[-14, 5, 12, 9], [-10, 9, 16, 13]].forEach(([a, b, d, e]) => bar(c, [cx + a, cy + b], [cx + d, cy + e], STEELD, 1.8)); [[-6, 6], [8, 9]].forEach(([dx, dy]) => line(c, [cx + dx, cy + dy], [cx + dx, cy - 4], STEELD, 1.6));
  poly(c, [[cx - 18, cy - 22], [cx - 50, cy - 31], [cx - 50, cy - 26], [cx - 16, cy - 10]], WHT, 1.2); poly(c, [[cx - 50, cy - 31], [cx - 56, cy - 44], [cx - 49, cy - 44], [cx - 43, cy - 29]], RED, 1.2); circ(c, cx - 53, cy - 38, 5.5, 'rgba(120,130,150,.35)', 0); circ(c, cx - 53, cy - 38, 1.5, '#3F4A5A', 0);
  ell(c, cx - 2, cy - 15, 22, 13, WHT, 1.3); c.beginPath(); c.ellipse(cx - 2, cy - 15, 22, 13, 0, -.9, .95); c.closePath(); c.fillStyle = GLASS; c.fill(); ink(c, 1.2); line(c, [cx - 22, cy - 9], [cx + 12, cy - 5.4], RED, 2.6); icon(c, 'cross', cx - 9, cy - 17);
  rr(c, cx - 5, cy - 33, 6, 6, 2, '#DDE3EA', 1); line(c, [cx - 2, cy - 33], [cx - 2, cy - 38], '#3F4A5A', 1.6); ell(c, cx - 2, cy - 39, 46, 6, 'rgba(120,130,150,.32)', 0); bar(c, [cx - 46, cy - 37.5], [cx + 42, cy - 40.5], '#3F4A5A', 1.6); circ(c, cx - 2, cy - 39, 2.2, '#3F4A5A', 0);
});
E('hospital', 'pharmacy', 'Pharmacy', 2, 2, 72, 'sidewalk', (c, x, y) => bld(c, x, y, { w: 2, h: 2, H: 44, wall: '#F3FBF4', roofType: 'flat', roof: '#DDF0E6', trim: '#3FA66B', door: '#3FA66B', awning: ['#3FA66B', '#FFFFFF'], sign: 'PHARMACY', big: true, winR: 1, board: 'cross', iconCol: '#3FA66B' }, (x, y) => {
  const fR = fc(x + 2, y, x + 2, y + 2, 44), p = fR(.5, .86); c.save(); c.translate(p[0], p[1]); c.rotate(-.46); rr(c, -9, -3.6, 18, 7.2, 3.6, WHT, 1.1); rr(c, -9, -3.6, 9, 7.2, 3.6, RED, 1.1); c.restore();
  [.1, .3].forEach((u, i) => { const s = G(x + u * 2, y + 2.06); rr(c, s[0] - 3.6, s[1] - 6, 7.2, 6, 1.5, '#DDE3EA', .9); puff(c, s[0], s[1] - 9, 4, i ? GRN : GRNL); });
}));
E('hospital', 'hospital-sign', 'Hospital sign', 1, 1, 44, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx, cy + 2, 20, 5); [-12, 12].forEach(dx => rr(c, cx + dx - 1.5, cy - 30, 3, 31, 1.2, STEELD, 1)); rr(c, cx - 18, cy - 41, 36, 22, 3.5, '#3D6FA8', 1.3); label(c, 'H', cx - 8, cy - 29.5, 14, WHT);
  poly(c, [[cx + 1, cy - 31.5], [cx + 8, cy - 31.5], [cx + 8, cy - 35], [cx + 14, cy - 30], [cx + 8, cy - 25], [cx + 8, cy - 28.5], [cx + 1, cy - 28.5]], WHT, 0); rr(c, cx - 18, cy - 17, 36, 8.5, 2.5, RED, 1.2); label(c, 'EMERGENCY', cx, cy - 12.6, 5, WHT);
  [[-18, 4, '#F58FAD'], [-8, 6, WHT], [8, 6, YEL], [18, 4, '#F58FAD']].forEach(([dx, dy, col]) => { tuft(c, cx + dx, cy + dy, GRN); flower(c, cx + dx, cy + dy - 5, col); });
});
E('hospital', 'recovery-garden', 'Healing garden', 1, 1, 40, 'grass', (c, x, y, cx, cy) => {
  nat(c, 'tree-blossom', x + .2, y + .24, .5); prp(c, 'bench', x + .5, y + .22, .72);
  const w = [cx + 9, cy + 9]; shadow(c, w[0] + 2, w[1] + 2, 10, 4); rr(c, w[0] - 5, w[1] - 15, 2.6, 10, 1, BLUE, 1); rr(c, w[0] - 5, w[1] - 8, 11, 3.2, 1.2, BLUE, 1); line(c, [w[0] - 5, w[1] - 15], [w[0] - 9, w[1] - 17], '#3F4A5A', 1.4);
  ring(c, w[0] - 1, w[1] - 4, 5.6, 5.6, DARK, 1.8); circ(c, w[0] - 1, w[1] - 4, 1.2, STONE, 0); circ(c, w[0] + 8, w[1] - 1, 2, DARK, 0); line(c, [w[0] + 6, w[1] - 6], [w[0] + 8, w[1] - 1], '#3F4A5A', 1.3);
  [[-20, 4, '#B59AE6'], [-15, 8, '#B59AE6'], [18, -2, '#F58FAD'], [-10, 11, WHT]].forEach(([dx, dy, col]) => { tuft(c, cx + dx, cy + dy, GRN); flower(c, cx + dx, cy + dy - 6, col); });
});
// ---------- civic ----------
E('civic', 'police-box', 'Police box', 1, 1, 52, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 21, 9); const f = box(c, x + .22, y + .22, .56, .56, 30, '#DCE6F5', null); quad(c, f.L, .54, .84, 0, .62, '#3D5A9A', 1.1); windowOn(c, f.L, .12, .42, .28, .62); windowOn(c, f.R, .25, .75, .28, .62);
  quad(c, f.L, 0, 1, .76, .96, '#3D5A9A', 1); faceText(c, f.L, .5, .86, 'POLICE', 4.8, WHT); quad(c, f.R, 0, 1, .76, .96, '#34508A', 1); const s = f.R(.5, .86); icon(c, 'star', s[0], s[1], YEL);
  const T = pyr(c, x + .22, y + .22, .56, .56, 30, 10, '#3D5A9A', 1.2, .08); circ(c, T[0], T[1] - 3, 6, 'rgba(126,200,227,.35)', 0); rr(c, T[0] - 2.6, T[1] - 6, 5.2, 7, 2.4, '#7EC8E3', 1);
});
E('civic', 'fire-engine', 'Fire engine', 2, 1, 38, 'road-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: RED, H: 14, cab: [.7, 1, 6, RED], wheels: [.16, .34, .84] }), t = v.b + v.H; quad(c, v.f.L, .04, .64, .3, .8, '#DDE3EA', .9); [.2, .36, .5].forEach(u => line(c, v.f.L(u, .3), v.f.L(u, .8), DIM, 1));
  const h = v.f.L(.1, .55); faceCirc(c, h, 3, YEL, false, .8); quad(c, v.f.L, .74, .96, .62, 1.3, GLASS, .9); quad(c, v.f.R, .1, .9, .62, 1.3, GLASS, .9);
  [.12, .3].forEach(dv => bar(c, G(v.x0 + .04, v.y0 + dv, t + 2), G(v.x0 + v.w * .68, v.y0 + dv, t + 2), '#DDE3EA', 1.6)); for (let i = 0; i < 7; i++) line(c, G(v.x0 + .08 + i * .17, v.y0 + .12, t + 2), G(v.x0 + .08 + i * .17, v.y0 + .3, t + 2), '#B9C2CE', 1.2);
  box(c, v.x0 + v.w * .8, v.y0 + .1, .1, .22, 3, BLUE, '#7EC8E3', t + 6);
});
E('civic', 'clock-tower', 'Clock tower', 1, 1, 118, 'plaza', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 22, 10); box(c, x + .2, y + .2, .6, .6, 8, '#B0ACBB', '#E4DFEA'); const f = box(c, x + .26, y + .26, .48, .48, 62, '#F2DCC0', null, 8);
  arch(c, f.L, .32, .68, 0, .14, .05, '#6B4C34', 1.1); [.36, .56].forEach(v => { quad(c, f.L, .4, .6, v, v + .08, GLASS, .9); quad(c, f.R, .4, .6, v, v + .08, GLASS, .9); }); clockFace(c, f.L(.5, .84), 6, false); clockFace(c, f.R(.5, .84), 6, true);
  const b = box(c, x + .22, y + .22, .56, .56, 5, '#D9B48A', '#E9C89A', 70); const o = box(c, x + .28, y + .28, .44, .44, 10, '#F2DCC0', null, 75); arch(c, o.L, .25, .75, 0, .5, .35, DARK, 1); arch(c, o.R, .25, .75, 0, .5, .35, DARK, 1); const bl = o.L(.5, .45); circ(c, bl[0], bl[1], 2, YEL, .7);
  const T = pyr(c, x + .26, y + .26, .48, .48, 85, 26, '#5E8C6A', 1.2, .06); circ(c, T[0], T[1] - 2, 2.2, YEL, 1);
});
E('civic', 'museum', 'Museum', 3, 2, 88, 'plaza', (c, x, y) => {
  shadow(c, ...P(x + 1.55, y + 1.0), 78, 34); const f = box(c, x + .08, y + .08, 2.84, 1.6, 46, '#F4EFE4', '#E6DFD0'); quad(c, f.L, 0, 1, .84, 1, '#E6DFD0', 1); quad(c, f.R, 0, 1, .84, 1, '#CFC8B8', 1);
  quad(c, f.L, .42, .58, 0, .6, '#6B4C34', 1.1); [['#C93A2B', .2], ['#3F8F9A', .72]].forEach(([col, u]) => { quad(c, f.L, u, u + .08, .22, .78, col, .9); const p = f.L(u + .04, .6); icon(c, 'star', p[0], p[1], '#FFE27A'); });
  [.06, .16, .32, .64, .8, .9].forEach(u => { quad(c, f.L, u, u + .035, .04, .84, WHT, 1); quad(c, f.L, u - .008, u + .043, 0, .05, '#E6DFD0', .8); }); [.25, .65].forEach(u => windowOn(c, f.R, u, u + .16, .3, .7));
  poly(c, [f.L(.02, 1), f.L(.98, 1), [f.L(.5, 1)[0], f.L(.5, 1)[1] - 20]], '#F4EFE4', 1.3); const m = f.L(.5, 1.16); faceCirc(c, m, 4.5, '#D9B48A', false, .9); faceText(c, f.L, .5, .92, 'MUSEUM', 5.6, '#6B4C34');
  [0, 1, 2].forEach(k => box(c, x + .7, y + 1.68 + k * .09, 1.6, .09, 6 - k * 2, '#D9D2C2', '#F4EFE4'));
});
E('civic', 'flag-plaza', 'Flag plaza', 1, 1, 62, 'plaza', (c, x, y, cx, cy) => {
  ell(c, cx, cy, 24, 11, '#E4DFEA', 1); ell(c, cx, cy, 18, 8, '#F2D3A0', .8); [[-13, -3, 46, RED], [13, -3, 46, BLUE], [0, 3, 58, YEL]].forEach(([dx, dy, h, col]) => { shadow(c, cx + dx + 1, cy + dy + 1, 4, 2); bar(c, [cx + dx, cy + dy], [cx + dx, cy + dy - h], '#DDD8E4', 1.6); circ(c, cx + dx, cy + dy - h - 1.5, 1.8, YEL, .8); poly(c, [[cx + dx + 1, cy + dy - h], [cx + dx + 14, cy + dy - h + 2], [cx + dx + 14, cy + dy - h + 11], [cx + dx + 1, cy + dy - h + 9]], col, 1); });
  [[-20, 6], [20, 5], [-7, 11], [8, 11]].forEach(([dx, dy], i) => flower(c, cx + dx, cy + dy, i % 2 ? '#F58FAD' : WHT));
});
E('civic', 'chapel', 'Chapel', 2, 2, 126, 'grass', (c, x, y) => {
  const W = '#FFFDF5', f = hut(c, x + .15, y + .3, 1.6, 1.3, 34, W, '#6B7FA8', 22); arch(c, f.L, .42, .58, 0, .4, .14, WOODD, 1.1); [.12, .76].forEach(u => arch(c, f.L, u, u + .12, .3, .56, .12, '#F7CF5A', 1));
  faceCirc(c, f.R(.5, .72), 5, '#7EC8E3', true, 1); arch(c, f.R, .4, .6, .14, .4, .1, '#F7CF5A', 1);
  const t = box(c, x + .2, y + .7, .5, .5, 30, W, null, 48); arch(c, t.L, .3, .7, .3, .6, .2, DARK, 1); arch(c, t.R, .3, .7, .3, .6, .2, DARK, 1); const bl = t.L(.5, .5); circ(c, bl[0], bl[1], 2.2, YEL, .7);
  const T = pyr(c, x + .2, y + .7, .5, .5, 78, 26, '#6B7FA8', 1.2, .06); line(c, T, [T[0], T[1] - 6], INK, 1.3); circ(c, T[0], T[1] - 7, 2, YEL, .9);
  [[.25, 1.8, '#F58FAD'], [.5, 1.84, WHT], [1.3, 1.8, YEL], [1.6, 1.78, '#F58FAD']].forEach(([u, v, col]) => { const p = P(x + u, y + v); tuft(c, p[0], p[1], GRN); flower(c, p[0], p[1] - 5, col); });
});
E('civic', 'headstones', 'Old headstones', 1, 1, 24, 'grass', (c, x, y) => {
  [[.3, .34, 14, STONE], [.7, .44, 11, '#B4B0BE'], [.42, .76, 13, '#D2CDDB']].forEach(([u, v, h, col], i) => { const p = P(x + u, y + v); shadow(c, p[0] + 2, p[1] + 1, 8, 3); rr(c, p[0] - 5.5, p[1] - h, 11, h + 1, 5, col, 1.2); line(c, [p[0] - 2.5, p[1] - h + 6], [p[0] + 2.5, p[1] - h + 6], DIM, 1); line(c, [p[0] - 1.5, p[1] - h + 8.5], [p[0] + 1.5, p[1] - h + 8.5], DIM, 1);
    tuft(c, p[0] - 7, p[1] + 1, GRN); flower(c, p[0] + 6, p[1], [WHT, '#F58FAD', YEL][i]); if (i === 2) puff(c, p[0] - 4, p[1] - h + 2, 2.6, GRNL); });
});
// ---------- infrastructure ----------
E('infrastructure', 'solar-array', 'Solar panels', 1, 1, 32, 'grass', (c, x, y) => {
  [.3, .72].forEach(v => { const e = (u, dv, h) => G(x + u, y + v + dv, h); [.16, .84].forEach(u => { bar(c, e(u, -.12, 0), e(u, -.12, 15), STEELD, 1.4); bar(c, e(u, .12, 0), e(u, .12, 5), STEELD, 1.4); });
    poly(c, [e(.08, .14, 4), e(.92, .14, 4), e(.92, -.14, 16), e(.08, -.14, 16)], '#3D5A9A', 1.2); [.29, .5, .71].forEach(u => line(c, e(u, .14, 4), e(u, -.14, 16), '#9EC3F0', 1)); line(c, e(.08, 0, 10), e(.92, 0, 10), '#9EC3F0', 1); poly(c, [e(.12, .1, 5.7), e(.24, .1, 5.7), e(.24, -.1, 14.3), e(.12, -.1, 14.3)], 'rgba(255,255,255,.28)', 0); });
});
E('infrastructure', 'locomotive', 'Locomotive', 2, 1, 50, 'rail-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#3F8F9A', H: 13, cab: [0, .34, 10, '#3F8F9A'], stripe: RED, sv: .04, wheels: [.12, .34, .6, .84] }), t = v.b + v.H; quad(c, v.cab.L, .2, .8, .2, .85, GLASS, .9); quad(c, v.cab.R, .2, .8, .2, .85, GLASS, .9); quad(c, v.f.R, .06, .94, .04, .26, YEL, .9);
  box(c, v.x0 - .02, v.y0 - .02, v.w * .34 + .04, v.d + .04, 2.5, '#2F6F78', '#58B7C4', t + 10); const d = G(v.x0 + v.w * .56, v.y0 + .21, t); mound(c, d[0], d[1], 5, 2.5, 6, YEL, 1);
  const p = G(v.x0 + v.w * .82, v.y0 + .21, t); cyl(c, p[0], p[1], 3.6, 9, DARK, '#3F4A5A', 1); smoke(c, p[0] + 1, p[1] - 14, 1); [.5, .7, .9].forEach(u => line(c, v.f.L(u, .3), v.f.L(u, .95), DIM, 1));
});
E('infrastructure', 'train-car', 'Passenger car', 2, 1, 44, 'rail-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#FFF3DE', H: 17, stripe: '#3F8F9A', sv: .1, wheels: [.12, .28, .72, .88] }); for (let i = 0; i < 5; i++) quad(c, v.f.L, .14 + i * .15, .25 + i * .15, .48, .84, GLASS, .9); quad(c, v.f.L, .03, .1, .1, .84, '#3F8F9A', .9); quad(c, v.f.L, .9, .97, .1, .84, '#3F8F9A', .9); quad(c, v.f.R, .3, .7, .1, .84, '#D9C9A8', .9);
  box(c, v.x0 + .03, v.y0 + .03, v.w - .06, v.d - .06, 3, '#9EB3C2', '#B9CAD6', v.b + v.H);
});
E('infrastructure', 'crossing-gate', 'Rail crossing gate', 1, 1, 50, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx - 6, cy + 3, 10, 4); box(c, x + .22, y + .42, .18, .18, 7, YEL, '#FFE27A'); const px = cx - 6, py = cy + 1; rr(c, px - 1.6, py - 44, 3.2, 40, 1.2, '#3F4A5A', 1.1);
  [-.6, .6].forEach(a => { c.save(); c.translate(px, py - 40); c.rotate(a); rr(c, -11, -2.2, 22, 4.4, 1.5, WHT, 1); c.fillStyle = RED; c.fillRect(-10, -1.2, 4, 2.4); c.fillRect(6, -1.2, 4, 2.4); c.restore(); });
  rr(c, px - 8, py - 29, 16, 6, 3, DARK, 1); circ(c, px - 4.4, py - 26, 2.2, RED, .6); circ(c, px + 4.4, py - 26, 2.2, '#F08A3C', .6);
  const a = [px + 2, py - 10], b = [px + 30, py - 30]; bar(c, a, b, WHT, 3); for (let i = 0; i < 4; i++) line(c, lerp(a, b, .08 + i * .25), lerp(a, b, .2 + i * .25), RED, 3); circ(c, px + 1, py - 9.5, 3, '#3F4A5A', 1);
});
E('infrastructure', 'pylon', 'Power pylon', 1, 1, 98, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 2, 14, 6); const w = h => 11 - 8.5 * h / 88; [-1, 1].forEach(s => bar(c, [cx + s * 11, cy + 2], [cx + s * 2.5, cy - 86], STEEL, 2));
  for (let h = 0; h < 80; h += 13) { line(c, [cx - w(h), cy + 2 - h], [cx + w(h + 13), cy + 2 - h - 13], STEELD, 1.1); line(c, [cx + w(h), cy + 2 - h], [cx - w(h + 13), cy + 2 - h - 13], STEELD, 1.1); }
  [[50, 23], [66, 19], [80, 14]].forEach(([h, a]) => { bar(c, [cx - a, cy - h], [cx + a, cy - h], STEEL, 2); line(c, [cx - a, cy - h], [cx - 3, cy - h - 7], STEELD, 1.1); line(c, [cx + a, cy - h], [cx + 3, cy - h - 7], STEELD, 1.1);
    [-1, 1].forEach(s => { rr(c, cx + s * a - 1.3, cy - h + 1, 2.6, 5, 1.2, '#9ADDEA', .8); line(c, [cx + s * a, cy - h + 6], [cx + s * 31, cy - h + 9], 'rgba(59,47,69,.55)', .9); }); });
  poly(c, [[cx - 2.5, cy - 86], [cx + 2.5, cy - 86], [cx, cy - 95]], STEEL, 1.1); rr(c, cx - 4, cy - 14, 8, 6, 1, YEL, .9); icon(c, 'bolt', cx, cy - 11, DARK);
});
E('infrastructure', 'city-bus', 'City bus', 2, 1, 42, 'road-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#58B7C4', H: 18, stripe: '#FFFFFF', sv: .2, wheels: [.18, .8] }); for (let i = 0; i < 4; i++) quad(c, v.f.L, .06 + i * .17, .2 + i * .17, .5, .88, GLASS, .9); quad(c, v.f.L, .76, .84, .08, .88, '#3F8F9A', .9); quad(c, v.f.L, .86, .94, .08, .88, '#3F8F9A', .9);
  quad(c, v.f.R, .1, .9, .42, .78, GLASS, .9); quad(c, v.f.R, .15, .85, .82, .97, DARK, .8); faceText(c, v.f.R, .5, .895, '12', 4.4, '#FFE27A', true);
});
E('infrastructure', 'control-tower', 'Control tower', 1, 1, 102, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 20, 9); box(c, x + .24, y + .24, .52, .52, 10, '#DDE3EA', '#F4F6FA'); cyl(c, cx, cy - 8, 7, 52, '#F4F6FA', null, 1.2); [18, 36].forEach(h => { c.beginPath(); c.ellipse(cx, cy - 8 - h, 7, 3.5, 0, 0, Math.PI); c.strokeStyle = RED; c.lineWidth = 2.2; c.stroke(); });
  ell(c, cx, cy - 60, 10, 4.5, '#B9C2CE', 1.1); poly(c, [[cx - 10, cy - 60], [cx + 10, cy - 60], [cx + 16, cy - 75], [cx - 16, cy - 75]], GLASS, 1.3); [-8, 0, 8].forEach(dx => line(c, [cx + dx * .66, cy - 60], [cx + dx, cy - 75], WHT, 1.2)); poly(c, [[cx + 4, cy - 60], [cx + 10, cy - 60], [cx + 16, cy - 75], [cx + 7, cy - 75]], SHD, 0);
  rr(c, cx - 17.5, cy - 80, 35, 6, 2.5, '#3D5A9A', 1.2); bar(c, [cx - 5, cy - 80], [cx - 5, cy - 96], STEELD, 1.4); circ(c, cx - 5, cy - 97, 2, RED, .8); arcS(c, cx + 8, cy - 86, 5, Math.PI * .1, Math.PI * .9, STEELD, 1.6); line(c, [cx + 8, cy - 81], [cx + 8, cy - 86], STEELD, 1.2);
});
E('infrastructure', 'plane', 'Small plane', 2, 2, 48, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 6, 44, 13); const e = (u, v, h) => G(x + u, y + v, h); [[1.42, .8], [1.42, 1.2], [.42, 1]].forEach(([u, v]) => { const p = e(u, v, 0); line(c, p, [p[0], p[1] - 9], STEELD, 1.6); circ(c, p[0], p[1] - 2.6, 2.8, DARK, .8); });
  poly(c, [e(.2, .82, 13), e(.42, .82, 13), e(.42, 1.18, 13), e(.2, 1.18, 13)], RED, 1.1); poly(c, [e(.18, 1, 13), e(.5, 1, 13), e(.28, 1, 30), e(.14, 1, 30)], RED, 1.2);
  const a = e(.2, 1, 13), b = e(1.82, 1, 12); c.beginPath(); c.moveTo(a[0], a[1] - 2); c.quadraticCurveTo(lerp(a, b, .6)[0], lerp(a, b, .6)[1] - 15, b[0], b[1] - 5); c.quadraticCurveTo(b[0] + 5, b[1], b[0], b[1] + 4); c.quadraticCurveTo(lerp(a, b, .5)[0], lerp(a, b, .5)[1] + 11, a[0], a[1] + 1); c.closePath(); c.fillStyle = WHT; c.fill(); ink(c, 1.3);
  line(c, lerp(a, b, .12), lerp(a, b, .95), RED, 2.2); poly(c, [e(1.34, .92, 18), e(1.62, .92, 16), e(1.62, 1.08, 16), e(1.34, 1.08, 18)], GLASS, 1); [.7, .95].forEach(u => { const p = e(u, 1.02, 14.5); ell(c, p[0], p[1], 2.6, 2.2, GLASS, .8); });
  poly(c, [e(.98, .12, 20), e(1.36, .12, 20), e(1.36, 1.88, 20), e(.98, 1.88, 20)], '#F4F6FA', 1.3); poly(c, [e(.98, .12, 20), e(1.36, .12, 20), e(1.36, .3, 20), e(.98, .3, 20)], RED, 1); poly(c, [e(.98, 1.7, 20), e(1.36, 1.7, 20), e(1.36, 1.88, 20), e(.98, 1.88, 20)], RED, 1);
  const n = e(1.88, 1, 12); bar(c, [n[0], n[1] - 13], [n[0], n[1] + 11], '#3F4A5A', 2); circ(c, n[0], n[1] - 1, 2.6, RED, 1);
});
E('infrastructure', 'clarifier', 'Water treatment tank', 2, 2, 30, 'sidewalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 5, 44, 20); cyl(c, cx, cy + 4, 42, 9, '#C9CED8', '#E4E8EE', 1.3); ell(c, cx, cy - 5, 37, 18.5, WATER, 1.1); ring(c, cx, cy - 5, 26, 12, 'rgba(255,255,255,.55)', 1.3); ring(c, cx, cy - 5, 14, 6.4, 'rgba(255,255,255,.6)', 1.2);
  const a = [cx - 34, cy - 14], b = [cx + 34, cy + 4]; bar(c, [a[0], a[1] - 5], [b[0], b[1] - 5], STEEL, 3.4); [.15, .32, .68, .85].forEach(t => { const p = lerp(a, b, t); line(c, [p[0], p[1] - 5], [p[0], p[1] + 1], STEELD, 1.2); }); strokePts(c, [[a[0], a[1] - 11], [b[0], b[1] - 11]], YEL, 1.4);
  cyl(c, cx, cy - 4, 5, 8, '#9EB3C2', '#DDE3EA', 1.1); const v = [cx + 30, cy + 20]; bar(c, [v[0] - 10, v[1] - 3], [v[0] + 6, v[1] + 5], '#6FB3E8', 3.6); line(c, [v[0] - 2, v[1] + 1], [v[0] - 2, v[1] - 7], STEELD, 1.4); ring(c, v[0] - 2, v[1] - 8.5, 4, 2, RED, 1.8);
});
E('infrastructure', 'windsock', 'Windsock', 1, 1, 52, 'grass', (c, x, y, cx, cy) => {
  ell(c, cx, cy + 1, 13, 6, YEL, 1); ell(c, cx, cy + 1, 8, 3.6, '#A3DA7E', .8); bar(c, [cx, cy + 1], [cx, cy - 44], WHT, 2); [10, 26].forEach(h => line(c, [cx, cy - h], [cx, cy - h - 7], '#F08A3C', 2)); circ(c, cx, cy - 46, 2, RED, .8);
  for (let i = 0; i < 4; i++) { const x0 = cx + 1.5 + i * 6.4, x1 = x0 + 6.4, t0 = 6 - i * .9, t1 = 6 - (i + 1) * .9, d0 = i * i * .5, d1 = (i + 1) * (i + 1) * .5; poly(c, [[x0, cy - 43 - t0 + d0], [x1, cy - 43 - t1 + d1], [x1, cy - 43 + t1 + d1], [x0, cy - 43 + t0 + d0]], i % 2 ? WHT : '#F08A3C', 1); }
});
// ---------- industry ----------
E('industry', 'workshop', 'Workshop', 2, 2, 74, 'dirt', (c, x, y) => {
  const x0 = x + .1, y0 = y + .1, w = 1.8, d = 1.7, H = 30, wall = '#D98E6B'; shadow(c, ...P(x + 1.08, y + 1.03), 46, 22); const f = box(c, x0, y0, w, d, H, wall, null);
  for (let i = 0; i < 2; i++) { const xa = x0 + i * w / 2, xb = xa + w / 2; poly(c, [G(xa, y0, H), G(xb, y0, H + 14), G(xb, y0 + d, H + 14), G(xa, y0 + d, H)], '#7A8CA3', 1.2); poly(c, [G(xb, y0 + d, H), G(xb, y0, H), G(xb, y0, H + 14), G(xb, y0 + d, H + 14)], GLASS, 1.2); [.25, .5, .75].forEach(t => line(c, G(xb, y0 + d * t, H), G(xb, y0 + d * t, H + 14), WHT, 1.1)); poly(c, [G(xa, y0 + d, H), G(xb, y0 + d, H), G(xb, y0 + d, H + 14)], shade(wall, 1.06), 1.2); }
  quad(c, f.L, .08, .52, 0, .7, '#D5DAE2', 1.2); [.18, .35, .52].forEach(v => line(c, f.L(.08, v), f.L(.52, v), DIM, 1)); quad(c, f.L, .66, .84, 0, .62, '#6B4C34', 1.1); quad(c, f.L, .56, .96, .76, .96, '#3F4A5A', 1); faceText(c, f.L, .76, .86, 'WORKS', 5.4, YEL); windowOn(c, f.R, .2, .45, .35, .72); windowOn(c, f.R, .58, .83, .35, .72);
  const p = G(x0 + .3, y0 + .4, H + 5); cyl(c, p[0], p[1], 3, 16, STEELD, DARK, 1); const g = P(x + 1.82, y + 1.9); circ(c, g[0] - 6, g[1] - 4, 4.2, STEEL, 1); circ(c, g[0] - 6, g[1] - 4, 1.5, DARK, 0);
});
E('industry', 'factory', 'Factory', 3, 2, 148, 'dirt', (c, x, y) => {
  shadow(c, ...P(x + 1.55, y + 1.03), 76, 34); const f = box(c, x + .08, y + .08, 2.84, 1.84, 40, '#C9CED8', '#DDE3EA'); for (let i = 1; i < 18; i++) { line(c, f.L(i / 18, 0), f.L(i / 18, 1), 'rgba(59,47,69,.1)', 1); if (i < 12) line(c, f.R(i / 12, 0), f.R(i / 12, 1), 'rgba(59,47,69,.1)', 1); }
  quad(c, f.L, .05, .6, .52, .78, GLASS, 1.2); [.16, .27, .38, .49].forEach(u => line(c, f.L(u, .52), f.L(u, .78), WHT, 1.2)); quad(c, f.L, .68, .93, 0, .56, STEEL, 1.2); [.14, .28, .42].forEach(v => line(c, f.L(.68, v), f.L(.93, v), 'rgba(255,255,255,.4)', 1));
  quad(c, f.L, .06, .34, .12, .4, '#F08A3C', 1.1); faceText(c, f.L, .2, .26, 'FACTORY', 5.4, WHT); quad(c, f.R, .1, .9, .52, .78, GLASS, 1.2); [.3, .5, .7].forEach(u => line(c, f.R(u, .52), f.R(u, .78), WHT, 1.2)); quad(c, f.L, 0, 1, .93, 1, '#F08A3C', .9); quad(c, f.R, 0, 1, .93, 1, '#D0732C', .9);
  box(c, x + 1.9, y + .5, .6, .5, 8, '#9EB3C2', '#B9CAD6', 40); [[.6, .55, 52], [1.2, .7, 44]].forEach(([u, v, h]) => { const p = G(x + u, y + v, 40); cyl(c, p[0], p[1], 6.5, h, '#F2EEE6', null, 1.2); cyl(c, p[0], p[1] - h + 14, 6.5, 7, RED, null, 1.1); ell(c, p[0], p[1] - h, 6.5, 3.25, DARK, 1.1); smoke(c, p[0] + 2, p[1] - h - 7, 1.25); });
  const q = G(x + 2.6, y + 1.5, 40); bar(c, q, [q[0], q[1] - 8], '#6FB3E8', 3); bar(c, [q[0], q[1] - 8], G(x + 2.2, y + 1.0, 46), '#6FB3E8', 3);
});
E('industry', 'recycling-yard', 'Recycling yard', 2, 2, 46, 'dirt', (c, x, y) => {
  dia(c, x, y, 2, 2, '#D7DCE3', 1, .05); fence(c, x + .07, y + .07, x + 1.93, y + .07, 5, STEEL, 12); fence(c, x + .07, y + .07, x + .07, y + 1.93, 5, STEEL, 12);
  const skip = (u, v, col, fill) => { const f = box(c, x + u, y + v, .62, .42, 13, col, DARK); const m = G(x + u + .31, y + v + .21, 13); mound(c, m[0], m[1], 12, 5, 6, fill, 1); const s = f.L(.5, .5); poly(c, [[s[0], s[1] - 4], [s[0] + 4, s[1] + 3], [s[0] - 4, s[1] + 3]], WHT, 0); poly(c, [[s[0], s[1] - 1.2], [s[0] + 1.7, s[1] + 1.8], [s[0] - 1.7, s[1] + 1.8]], col, 0); };
  skip(.22, .26, BLUE, '#E9D9B8'); skip(1.06, .26, '#4FAA7C', '#9ADDEA'); skip(.22, .98, '#F2B23E', '#C9CED8');
  crate(c, x + 1.1, y + 1.0, .34, 12, 0, '#C99562'); crate(c, x + 1.42, y + 1.04, .3, 11, 0, '#D9A873'); crate(c, x + 1.2, y + 1.06, .3, 10, 12, '#C99562');
  const t = P(x + 1.55, y + 1.58); [0, 1, 2].forEach(i => { ell(c, t[0], t[1] - i * 4.4, 9, 4.5, DARK, 1); ell(c, t[0], t[1] - i * 4.4 - .6, 4, 2, i === 2 ? '#D7DCE3' : '#5A5568', 0); });
  const b = P(x + .9, y + 1.66); mound(c, b[0], b[1], 9, 4, 7, '#8FC9B8', 1); [[-3, -3], [3, -2], [0, -5]].forEach(([dx, dy]) => circ(c, b[0] + dx, b[1] + dy, 1.3, WHT, 0));
  fence(c, x + .07, y + 1.93, x + 1.15, y + 1.93, 3, STEEL, 12); fence(c, x + 1.93, y + .07, x + 1.93, y + 1.93, 5, STEEL, 12);
});
E('industry', 'crate-stack', 'Crate stack', 1, 1, 38, 'boardwalk', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 3, 26, 11); box(c, x + .12, y + .12, .76, .76, 3, WOODD, WOODL); crate(c, x + .16, y + .16, .32, 13, 3); crate(c, x + .52, y + .16, .32, 13, 3, '#6FB3E8'); crate(c, x + .16, y + .52, .32, 13, 3, '#D9A873'); crate(c, x + .52, y + .52, .32, 13, 3);
  crate(c, x + .32, y + .3, .34, 13, 16, '#E9B872'); const p = G(x + .7, y + .7, 16); rr(c, p[0] - 4, p[1] - 6, 8, 6, 1.5, '#F4F6FA', .9); line(c, [p[0] - 4, p[1] - 3], [p[0] + 4, p[1] - 3], RED, 1);
});
E('industry', 'forklift', 'Forklift', 1, 1, 40, 'sidewalk', (c, x, y, cx, cy) => {
  const Y = '#F2B23E'; shadow(c, cx + 2, cy + 4, 22, 8); side(c, x + .46, y + .66, () => {
    circ(c, -3, -11, 5, '#2E2633', 0); circ(c, 13, -11, 5, '#2E2633', 0); rr(c, 10, -36, 2.6, 34, 1, STEELD, 1); rr(c, 13.4, -36, 2.6, 34, 1, STEEL, 1); line(c, [13, -10], [16, -10], STEELD, 2); bar(c, [15, -9], [16.5, -9], STEELD, 2);
    rr(c, 8, -20, 9, 9, 1, '#C7864F', 1.1); line(c, [8.8, -19.4], [16.2, -11.6], 'rgba(90,55,30,.5)', 1.1); line(c, [16.2, -19.4], [8.8, -11.6], 'rgba(90,55,30,.5)', 1.1); bar(c, [7, -10.5], [17, -10.5], '#3F4A5A', 1.6);
    rr(c, -17, -18, 25, 12, 3, Y, 1.2); rr(c, -17, -18, 7, 12, 3, '#3F4A5A', 1.1); line(c, [-9, -18], [-8, -32], '#3F4A5A', 1.6); line(c, [5, -18], [5, -32], '#3F4A5A', 1.6); rr(c, -11, -34, 18, 3, 1.5, '#3F4A5A', 1); rr(c, -6, -22, 6, 5, 1.5, RED, .9);
    circ(c, -9, -5, 5.4, DARK, 1.1); circ(c, -9, -5, 2.2, Y, 0); circ(c, 5, -4.6, 5, DARK, 1.1); circ(c, 5, -4.6, 2, Y, 0);
  });
});
E('industry', 'storage-tank', 'Storage tank', 1, 1, 50, 'dirt', (c, x, y, cx, cy) => {
  shadow(c, cx + 3, cy + 4, 20, 9); cyl(c, cx, cy + 3, 16, 38, '#F4F6FA', null, 1.3); cyl(c, cx, cy - 11, 16, 8, '#6FB3E8', null, 1.1); mound(c, cx, cy - 35, 16, 8, 8, '#DDE3EA', 1.3); circ(c, cx, cy - 44, 2, STEELD, .9);
  line(c, [cx - 9, cy - 37], [cx - 9, cy + 9], STEELD, 1); line(c, [cx - 5.5, cy - 36], [cx - 5.5, cy + 10], STEELD, 1); for (let i = 0; i < 9; i++) line(c, [cx - 9, cy + 6 - i * 5], [cx - 5.5, cy + 7 - i * 5], STEELD, 1);
  bar(c, [cx + 10, cy + 6], [cx + 22, cy + 6], STEEL, 3); bar(c, [cx + 22, cy + 6], [cx + 22, cy + 10], STEEL, 3); line(c, [cx + 16, cy + 5], [cx + 16, cy], STEELD, 1.3); ring(c, cx + 16, cy - 1.5, 3.6, 1.8, RED, 1.8); rr(c, cx + 2, cy - 27, 9, 9, 2, YEL, 1); poly(c, [[cx + 6.5, cy - 25], [cx + 9, cy - 20.5], [cx + 4, cy - 20.5]], DARK, 0);
});
E('industry', 'containers', 'Shipping containers', 2, 1, 46, 'boardwalk', (c, x, y) => {
  const cont = (x0, base, col) => { const f = box(c, x0, y + .22, .9, .56, 15, col, mix(col, '#FFFFFF', .25), base); for (let i = 1; i < 10; i++) line(c, f.L(i / 10, .06), f.L(i / 10, .94), 'rgba(59,47,69,.18)', 1); line(c, f.R(.5, .06), f.R(.5, .94), DIM, 1.1); [.3, .7].forEach(u => line(c, f.R(u, .25), f.R(u, .75), 'rgba(255,255,255,.6)', 1.2)); const s = f.L(.8, .6); rr(c, s[0] - 3, s[1] - 2, 6, 4, 1, WHT, 0); };
  shadow(c, ...P(x + 1.05, y + .56), 44, 10); cont(x + .06, 0, '#E2564B'); cont(x + 1.02, 0, '#4D8BD6'); cont(x + .5, 15, '#F2B23E');
});
E('industry', 'garbage-truck', 'Recycling truck', 2, 1, 48, 'road-x', (c, x, y) => {
  const v = veh(c, x, y, 2, { col: '#4FAA7C', H: 16, cab: [0, .66, 7, '#6CC9A0'], wheels: [.14, .3, .84] }); quad(c, v.f.L, .76, .95, .46, .88, GLASS, .9); quad(c, v.f.R, .1, .9, .46, .9, GLASS, .9); [.2, .42].forEach(u => line(c, v.f.L(u, .08), v.f.L(u, 1.36), DIM, 1.1));
  const s = v.f.L(.32, .8); poly(c, [[s[0], s[1] - 5], [s[0] + 5, s[1] + 3.5], [s[0] - 5, s[1] + 3.5]], WHT, 0); poly(c, [[s[0], s[1] - 1.6], [s[0] + 2.2, s[1] + 2], [s[0] - 2.2, s[1] + 2]], '#4FAA7C', 0); quad(c, v.f.L, 0, .04, .1, 1.3, '#3E8A62', .9); const l = G(v.x0 + v.w * .84, v.y0 + .2, v.b + v.H); rr(c, l[0] - 2.5, l[1] - 3.5, 5, 4, 1.5, '#F08A3C', .8);
});
// ---------- lots for sale ----------
E('forsale', 'fenced-lot', 'Fenced empty lot', 2, 2, 44, 'grass', (c, x, y, cx, cy, r) => {
  dia(c, x, y, 2, 2, '#CFA470', 1, .12); fence(c, x + .08, y + .08, x + 1.92, y + .08, 5, WOODL, 11); fence(c, x + .08, y + .08, x + .08, y + 1.92, 5, WOODL, 11);
  for (let i = 0; i < 9; i++) { const p = P(x + .25 + r() * 1.5, y + .25 + r() * 1.5); tuft(c, p[0], p[1], i % 3 ? '#7CBF5A' : '#5DAE52'); if (i % 3 === 0) flower(c, p[0] + 3, p[1] - 5, i % 2 ? YEL : WHT); }
  const pd = P(x + 1.4, y + .7); ell(c, pd[0], pd[1], 11, 4.5, '#9ADDEA', .9); const tr = P(x + .55, y + 1.45); ell(c, tr[0], tr[1] - 1, 7, 3.5, DARK, 1); ell(c, tr[0], tr[1] - 1.6, 3.2, 1.6, '#CFA470', 0); prp(c, 'forsale', x + 1, y + 1, 1);
  fence(c, x + .08, y + 1.92, x + 1.3, y + 1.92, 3, WOODL, 11); fence(c, x + 1.92, y + .08, x + 1.92, y + 1.92, 5, WOODL, 11);
});
E('forsale', 'construction-site', 'Construction site', 2, 2, 80, 'dirt', (c, x, y) => {
  const O = '#F08A3C', e = (u, v, h) => G(x + u, y + v, h), a = .3, b = 1.7, col = (u, v) => bar(c, e(u, v, 3), e(u, v, 53), O, 2.4), beam = (u0, v0, u1, v1, h) => bar(c, e(u0, v0, h), e(u1, v1, h), O, 2.2);
  shadow(c, ...P(x + 1.08, y + 1.05), 46, 22); box(c, x + .15, y + .15, 1.7, 1.7, 3, '#B0ACBB', '#D7DCE3'); col(a, a); [28, 53].forEach(h => { beam(a, a, b, a, h); beam(a, a, a, b, h); }); col(b, a); col(a, b);
  poly(c, [e(a, a, 28), e(b, a, 28), e(b, b, 28), e(a, b, 28)], 'rgba(176,172,187,.75)', 1); const F = fc(x + a, y + b, x + b, y + b, 25, 3); quad(c, F, 0, .56, 0, .72, '#D98E6B', 1.2); [.24, .48].forEach(v => line(c, F(0, v), F(.56, v), 'rgba(255,255,255,.45)', 1)); [.14, .28, .42].forEach(u => line(c, F(u, 0), F(u, .72), 'rgba(255,255,255,.3)', 1));
  [28, 53].forEach(h => { beam(b, a, b, b, h); beam(a, b, b, b, h); }); col(b, b); line(c, e(b, a, 3), e(b, b, 28), STEELD, 1.2); line(c, e(b, b, 3), e(b, a, 28), STEELD, 1.2);
  const pl = e(1.1, 1.0, 28); rr(c, pl[0] - 8, pl[1] - 6, 16, 6, 1, '#C7864F', 1); rr(c, pl[0] - 7, pl[1] - 10, 14, 4, 1, '#D9A873', 1);
  const s = P(x + .5, y + 1.86); mound(c, s[0], s[1], 10, 3.6, 8, '#EBD49A', 1.1); const m = P(x + 1.86, y + 1.4); cyl(c, m[0], m[1], 4, 5, STEELD, null, 1); ellR(c, m[0], m[1] - 9, 6, 5, -.4, O, 1.1); ellR(c, m[0] + 3.4, m[1] - 11.4, 2.6, 2, -.4, DARK, 0); prp(c, 'cone', x + 1.3, y + 1.9, .7);
});
E('forsale', 'crane', 'Tower crane', 1, 1, 142, 'dirt', (c, x, y, cx, cy) => {
  const Y = '#F2B23E'; shadow(c, cx + 3, cy + 3, 20, 9); box(c, x + .26, y + .26, .48, .48, 6, '#B0ACBB', '#D7DCE3'); [-4.5, 4.5].forEach(dx => bar(c, [cx + dx, cy - 6], [cx + dx, cy - 120], Y, 2));
  for (let h = 6; h < 116; h += 11) { line(c, [cx - 4.5, cy - h], [cx + 4.5, cy - h - 11], '#D99A2B', 1.1); line(c, [cx + 4.5, cy - h], [cx - 4.5, cy - h - 11], '#D99A2B', 1.1); }
  line(c, [cx, cy - 137], [cx - 22, cy - 121], INK, 1); line(c, [cx, cy - 137], [cx + 29, cy - 121], INK, 1); bar(c, [cx, cy - 120], [cx, cy - 138], Y, 2);
  bar(c, [cx - 24, cy - 120], [cx + 30, cy - 120], Y, 2); bar(c, [cx - 6, cy - 126], [cx + 30, cy - 126], Y, 1.6); for (let i = 0; i < 6; i++) line(c, [cx - 6 + i * 6, cy - 126], [cx - 3 + i * 6, cy - 120], '#D99A2B', 1); for (let i = 0; i < 6; i++) line(c, [cx - 3 + i * 6, cy - 120], [cx + i * 6, cy - 126], '#D99A2B', 1);
  rr(c, cx - 26, cy - 121, 10, 9, 1.5, '#9D99A8', 1.1); rr(c, cx + 3, cy - 119, 10, 10, 2, WHT, 1.1); rr(c, cx + 5, cy - 117, 6, 5, 1, GLASS, .8);
  line(c, [cx + 23, cy - 120], [cx + 23, cy - 92], INK, 1); rr(c, cx + 20.5, cy - 93, 5, 5, 1.5, RED, .9); line(c, [cx + 23, cy - 88], [cx + 17, cy - 82], INK, .9); line(c, [cx + 23, cy - 88], [cx + 29, cy - 82], INK, .9); rr(c, cx + 15, cy - 82, 16, 3.6, 1, STEEL, 1);
});
E('forsale', 'sold-sign', 'Sold sign', 1, 1, 62, 'grass', (c, x, y, cx, cy) => {
  shadow(c, cx, cy, 7, 3); rr(c, cx - 1.5, cy - 26, 3, 26, 1, WOODD, 1); line(c, [cx + 12, cy - 33], [cx + 15, cy - 45], INK, .9); line(c, [cx + 12, cy - 33], [cx + 8, cy - 47], INK, .9); ell(c, cx + 16, cy - 50, 5, 6, YEL, 1); ell(c, cx + 7.5, cy - 52, 5, 6, RED, 1);
  rr(c, cx - 15, cy - 34, 30, 14, 3, WHT, 1.2); label(c, 'FOR SALE', cx, cy - 27, 5.6, '#9D99A8'); c.save(); c.translate(cx, cy - 27); c.rotate(-.2); rr(c, -14, -4.2, 28, 8.4, 2, RED, 1.1); label(c, 'SOLD', 0, .4, 7, WHT); c.restore();
  tuft(c, cx - 10, cy + 3, GRN); flower(c, cx + 9, cy + 3, WHT);
});
E('forsale', 'survey-stakes', 'Survey stakes', 1, 1, 30, 'dirt', (c, x, y, cx, cy) => {
  const st = [[.16, .16], [.84, .16], [.84, .84], [.16, .84]].map(([u, v]) => G(x + u, y + v)); strokePts(c, st.concat([st[0]]).map(p => [p[0], p[1] - 7]), '#F08A3C', 1);
  st.forEach(p => { rr(c, p[0] - 1.5, p[1] - 10, 3, 10, 1, WOODL, 1); c.fillStyle = '#F08A3C'; c.fillRect(p[0] - 1.5, p[1] - 10, 3, 3); });
  shadow(c, cx, cy + 1, 10, 4); [[-8, 2], [8, 3], [0, -4]].forEach(([dx, dy]) => bar(c, [cx + dx, cy + dy], [cx, cy - 20], WOODD, 1.4)); rr(c, cx - 5, cy - 27, 10, 7, 2, YEL, 1.1); circ(c, cx + 5.5, cy - 23.5, 2, DARK, .8);
  const b = P(x + .7, y + .78); c.save(); c.translate(b[0], b[1] - 2); c.rotate(.46); rr(c, -7, -2.4, 14, 4.8, 2.4, '#BFE3F5', 1); c.restore();
});
E('forsale', 'digger', 'Digger', 1, 1, 36, 'dirt', (c, x, y, cx, cy) => {
  const Y = '#F2B23E'; shadow(c, cx + 2, cy + 4, 22, 8); const d = P(x + .88, y + .4); mound(c, d[0] - 2, d[1], 8, 3, 8, '#B98A5A', 1.1);
  side(c, x + .44, y + .66, () => {
    rr(c, -13, -15, 28, 7, 3.5, '#2E2633', 0); rr(c, -16, -8, 30, 8, 4, DARK, 1.2); [-11, -4, 3, 10].forEach(px => circ(c, px, -4, 2, STONE, 0));
    rr(c, -13, -20, 20, 12, 2.5, Y, 1.2); rr(c, -13, -20, 7, 12, 2.5, '#D99A2B', 1); rr(c, -2, -31, 11, 13, 2, Y, 1.2); rr(c, 0, -29, 7, 7, 1.2, GLASS, .9);
    bar(c, [5, -19], [9, -36], Y, 3.2); bar(c, [9, -36], [15, -18], Y, 2.8); circ(c, 9, -36, 1.8, DARK, 0); poly(c, [[11.5, -18.5], [18, -18], [17, -11], [12, -12.5]], STEELD, 1.1);
  });
});
E('forsale', 'brick-pile', 'Building supplies', 1, 1, 30, 'dirt', (c, x, y, cx, cy) => {
  shadow(c, cx + 2, cy + 3, 26, 10); box(c, x + .14, y + .16, .44, .4, 3, WOODD, WOODL); const f = box(c, x + .16, y + .18, .4, .36, 12, '#D98E6B', '#E6A281', 3); [.33, .66].forEach(v => { line(c, f.L(0, v), f.L(1, v), 'rgba(255,255,255,.5)', 1); line(c, f.R(0, v), f.R(1, v), 'rgba(255,255,255,.4)', 1); }); [.25, .5, .75].forEach(u => line(c, f.L(u, 0), f.L(u, 1), 'rgba(255,255,255,.35)', 1));
  const s = P(x + .72, y + .36); mound(c, s[0], s[1], 9, 3.6, 9, '#EBD49A', 1.1); bar(c, [s[0] + 2, s[1] - 5], [s[0] + 9, s[1] - 19], WOODL, 1.5); poly(c, [[s[0] - 1.5, s[1] - 3], [s[0] + 4, s[1] - 7], [s[0] + 4.6, s[1] - 1.6]], STEEL, .9);
  [[.3, .78, 0], [.52, .8, 0], [.4, .8, 6]].forEach(([u, v, h]) => { const p = G(x + u, y + v, h); rr(c, p[0] - 7, p[1] - 7, 14, 7, 3, '#C9C5D3', 1.1); line(c, [p[0] - 4, p[1] - 3.5], [p[0] + 4, p[1] - 3.5], '#58B7C4', 1.4); });
  const h = P(x + .84, y + .78); mound(c, h[0], h[1], 5.5, 2, 6, YEL, 1.1); rr(c, h[0] - 7, h[1] - 1.6, 14, 2.6, 1.3, YEL, .9);
});
E('forsale', 'site-office', 'Site office', 2, 1, 48, 'dirt', (c, x, y) => {
  shadow(c, ...P(x + 1.04, y + .56), 44, 10); [[.2, .3], [1.7, .3], [.2, .7], [1.7, .7]].forEach(([u, v]) => box(c, x + u, y + v, .12, .08, 3, '#9D99A8', '#B4B0BE'));
  const f = box(c, x + .1, y + .2, 1.8, .6, 22, '#F4F6FA', '#DDE3EA', 3); quad(c, f.L, 0, 1, .74, .94, BLUE, .9); quad(c, f.R, 0, 1, .74, .94, '#3D74B8', .9); faceText(c, f.L, .56, .84, 'SITE OFFICE', 4.6, WHT);
  quad(c, f.L, .08, .24, 0, .68, '#4D8BD6', 1.1); windowOn(c, f.L, .36, .56, .26, .64); windowOn(c, f.L, .66, .86, .26, .64); windowOn(c, f.R, .25, .75, .26, .64);
  box(c, x + .22, y + .8, .26, .12, 3, '#9D99A8', '#C9C5D3'); const h = G(x + .35, y + .86, 3); mound(c, h[0], h[1], 5, 2, 6, YEL, 1.1); rr(c, h[0] - 6.5, h[1] - 1.4, 13, 2.4, 1.2, YEL, .9);
});
// ---------- public interface ----------
function hash(id, x, y) { let h = 2166136261; const s = id + ':' + x + ':' + y; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const root = typeof window !== 'undefined' ? window : globalThis;
root.ZoneKit = {
  list: LIST, zones: ZONES,
  draw(c, id, x, y, opts) {
    const e = Object.prototype.hasOwnProperty.call(FN, id) ? FN[id] : null; if (!e || !c) return;
    x = +x || 0; y = +y || 0; const seed = opts && opts.seed != null ? (+opts.seed || 0) + hash(id, 0, 0) : hash(id, x, y), ctr = P(x + e.w / 2, y + e.h / 2);
    c.save(); try { e.fn(c, x, y, ctr[0], ctr[1], rng(seed), opts || {}); } finally { c.restore(); }
  },
};
})();
