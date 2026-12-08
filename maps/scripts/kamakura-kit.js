// Kamakura art kit: Japanese houses, shops, shrines, temples, trees, trains and street furniture for designed town maps.
// Plain script: expects the kit core globals (OUT, INK, P, poly, path, ink, circ, ell, rr, line, ...) to be in scope.
// Every entry draws at tile (x, y) with its footprint on flat ground; the world runtime lifts it to the terrain height.
// JK.defs[id] = { w, h, top, draw(c, x, y, o) } where o = { w, h, s: seed, v: variant string, lite: overview drawing }.
const JK = (() => {
'use strict';
const Q = (x, y, z) => [(x - y) * 32, (x + y) * 16 - (z || 0)];
const rngOf = seed => { let a = (Math.imul((seed | 0) + 1, 2654435761) ^ 0x5bd1e995) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const _sh = new Map();
// shade that returns hex, so shaded colors can be shaded again
function sh(hex, f) {
  const key = hex + f; let v = _sh.get(key); if (v) return v;
  const n = parseInt(hex.slice(1), 16), c = q => Math.max(0, Math.min(255, Math.round(q * f)));
  v = '#' + ((1 << 24) | (c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).slice(1); _sh.set(key, v); return v;
}
const DK = .83; // the east (right) face sits in shade
const THIN = 'rgba(59,47,69,.32)', SOFT = 'rgba(59,47,69,.18)';

// ---------- solids ----------
// face helpers: t = tiles from the left corner as seen on screen, z = pixels above the base
const faceS = (x, y, w, h, b) => { const f = (t, z) => Q(x + t, y + h, b + z); f.len = w; f.k = 1; return f; };
const faceE = (x, y, w, h, b) => { const f = (t, z) => Q(x + w, y + h - t, b + z); f.len = h; f.k = DK; return f; };
const rect = (c, f, t0, t1, z0, z1, col, lw) => poly(c, [f(t0, z0), f(t1, z0), f(t1, z1), f(t0, z1)], f.k === 1 ? col : sh(col, f.k), lw);
const seg = (c, f, t0, z0, t1, z1, col, lw) => line(c, f(t0, z0), f(t1, z1), col, lw);
function slab(c, x, y, w, h, b, H, col, top, lw) {
  poly(c, [Q(x, y + h, b), Q(x + w, y + h, b), Q(x + w, y + h, b + H), Q(x, y + h, b + H)], col, lw);
  poly(c, [Q(x + w, y + h, b), Q(x + w, y, b), Q(x + w, y, b + H), Q(x + w, y + h, b + H)], sh(col, DK), lw);
  if (top) poly(c, [Q(x, y, b + H), Q(x + w, y, b + H), Q(x + w, y + h, b + H), Q(x, y + h, b + H)], top, lw);
  return { S: faceS(x, y, w, h, b), E: faceE(x, y, w, h, b) };
}
// soft cast shadow: the footprint pushed to the east, light comes from the south-west
function cast(c, x, y, w, h, H, lite) {
  const d = Math.min(1.3, .16 + H / 90);
  c.fillStyle = lite ? 'rgba(40,36,70,.16)' : 'rgba(40,30,70,.2)';
  path(c, [Q(x, y + h), Q(x + w, y + h), Q(x + w + d, y + h - d * .45), Q(x + w + d, y - d * .45), Q(x + w, y), Q(x, y)]); c.fill();
}
const dia = (c, x, y, w, h, z, col, lw) => poly(c, [Q(x, y, z), Q(x + w, y, z), Q(x + w, y + h, z), Q(x, y + h, z)], col, lw);

// ---------- roofs ----------
// axis: direction of the ridge. hip: sloped ends. iri: hip below, small gable on top (temple roofs). kick: lifted corners.
function roof(c, x, y, w, h, z, o) {
  const ax = o.axis || 'x', La = ax === 'x' ? w : h, Lb = ax === 'x' ? h : w, ov = o.ov == null ? .2 : o.ov, R = o.R, col = o.col, kick = o.kick || 0, lite = o.lite;
  const e = ax === 'x' ? (a, b, q) => Q(x + a, y + b, z + q) : (a, b, q) => Q(x + b, y + a, z + q);
  const near = ax === 'x' ? 1 : DK, end = ax === 'x' ? DK : 1.0, slope = R / (Lb / 2), drop = Math.min(9, ov * slope), th = o.th == null ? 3 : o.th;
  const A = e(-ov, Lb + ov, kick - drop), B = e(La + ov, Lb + ov, kick - drop), C = e(La + ov, -ov, kick - drop), D = e(-ov, -ov, kick - drop);
  const cN = sh(col, near), cE = sh(col, end * .97), cF = sh(col, .8), rim = sh(col, .62);
  const sag = -drop - kick * .7, mN = e(La / 2, Lb + ov, sag), mE = e(La + ov, Lb / 2, sag);
  const eave = (p, m, q, rest, fill, lw) => { c.beginPath(); c.moveTo(p[0], p[1]); if (kick) c.quadraticCurveTo(m[0], m[1], q[0], q[1]); else c.lineTo(q[0], q[1]); rest.forEach(s => c.lineTo(s[0], s[1])); c.closePath(); c.fillStyle = fill; c.fill(); ink(c, lw); };
  const fascia = () => { if (!th) return; const dn = p => [p[0], p[1] + th];
    c.beginPath(); c.moveTo(A[0], A[1]); if (kick) c.quadraticCurveTo(mN[0], mN[1], B[0], B[1]); else c.lineTo(B[0], B[1]); const b2 = dn(B), a2 = dn(A); c.lineTo(b2[0], b2[1]); if (kick) c.quadraticCurveTo(mN[0], mN[1] + th, a2[0], a2[1]); else c.lineTo(a2[0], a2[1]); c.closePath(); c.fillStyle = rim; c.fill(); ink(c, 1);
    if (o.hip || o.iri) { c.beginPath(); c.moveTo(B[0], B[1]); if (kick) c.quadraticCurveTo(mE[0], mE[1], C[0], C[1]); else c.lineTo(C[0], C[1]); const c2 = dn(C); c.lineTo(c2[0], c2[1]); if (kick) c.quadraticCurveTo(mE[0], mE[1] + th, b2[0], b2[1]); else c.lineTo(b2[0], b2[1]); c.closePath(); c.fillStyle = sh(rim, .9); c.fill(); ink(c, 1); } };
  const ribs = (p0, p1, q0, q1, n) => { if (lite || o.ribs === 0) return; for (let i = 1; i < n; i++) { const t = i / n; line(c, [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], [q0[0] + (q1[0] - q0[0]) * t, q0[1] + (q1[1] - q0[1]) * t], 'rgba(40,32,56,.2)', 1.1); } };
  const cap = (p, q, wd) => { if (!lite && OUT) line(c, p, q, INK, wd + 2); line(c, p, q, o.cap || sh(col, .72), wd); if (!lite) line(c, [p[0], p[1] - 1], [q[0], q[1] - 1], sh(o.cap || col, 1.16), 1); };
  const nb = Math.max(3, Math.round((La + ov * 2) * (o.dense || 3.2))), ne = Math.max(2, Math.round((Lb + ov * 2) * (o.dense || 3.2)));
  if (o.iri) {
    const f = .48, i = (Lb / 2 + ov) * f, R1 = (R + drop) * f * .82 - drop, a1 = -ov + i, b1 = -ov + i;
    const a = e(a1, Lb - b1, R1), b = e(La - a1, Lb - b1, R1), d = e(La - a1, b1, R1), g = e(a1, b1, R1), r0 = e(a1 - .06, Lb / 2, R), r1 = e(La - a1 + .06, Lb / 2, R);
    fascia(); poly(c, [D, C, d, g], cF); poly(c, [A, D, g, a], sh(col, .9)); eave(B, mE, C, [d, b], cE); ribs(b, d, B, C, ne); eave(A, mN, B, [b, a], cN); ribs(a, b, A, B, nb);
    poly(c, [g, d, r1, r0], cF); poly(c, [b, d, r1], o.gable ? sh(o.gable, end) : sh('#F6EBD8', end)); if (!lite) { line(c, e(La - a1, Lb / 2, R1), r1, o.beam || '#7A4A34', 1.6); line(c, [(b[0] + r1[0]) / 2, (b[1] + r1[1]) / 2], [(d[0] + r1[0]) / 2, (d[1] + r1[1]) / 2], o.beam || '#7A4A34', 1.4); }
    poly(c, [a, b, r1, r0], cN); ribs(r0, r1, a, b, Math.max(3, Math.round((La - a1 * 2) * 3.2)));
    if (!lite) { line(c, B, b, sh(col, .68), 2.2); line(c, b, r1, sh(col, .66), 2.2); line(c, A, a, sh(col, .68), 2); line(c, C, d, sh(col, .6), 2); }
    cap(r0, r1, o.capW || 4); if (o.gold) [r0, r1].forEach(p => circ(c, p[0], p[1] - 2, 2.6, '#F2C14E', .9));
    return { r0, r1 };
  }
  if (o.hip) {
    const i = Math.min(La / 2 - .02, o.inset == null ? Lb / 2 : o.inset), r0 = e(i, Lb / 2, R), r1 = e(La - i, Lb / 2, R);
    fascia(); poly(c, [D, C, r1, r0], cF); poly(c, [A, D, r0], sh(col, .9)); eave(B, mE, C, [r1], cE); ribs(r1, r1, B, C, ne); eave(A, mN, B, [r1, r0], cN); ribs(r0, r1, A, B, nb);
    if (!lite) { line(c, B, r1, sh(col, .7), 2); line(c, A, r0, sh(col, .74), 1.6); line(c, C, r1, sh(col, .62), 1.6); } cap(r0, r1, o.capW || 3.4); return { r0, r1 };
  }
  const r0 = e(-ov, Lb / 2, R), r1 = e(La + ov, Lb / 2, R), gA = e(La, Lb, 0), gB = e(La, 0, 0), gT = e(La, Lb / 2, R);
  poly(c, [D, C, r1, r0], cF); poly(c, [gA, gB, gT], sh(o.wall || '#F4EAD6', end)); if (!lite) { line(c, e(La, Lb * .22, R * .4), e(La, Lb * .78, R * .4), o.beam || 'rgba(90,60,44,.8)', 1.5); line(c, e(La, Lb / 2, R * .4), e(La, Lb / 2, R * .86), o.beam || 'rgba(90,60,44,.8)', 1.5); }
  fascia(); eave(A, mN, B, [r1, r0], cN); ribs(r0, r1, A, B, nb);
  if (!lite) { line(c, B, r1, rim, 2.8); line(c, C, r1, sh(rim, .9), 2.4); } cap(r0, r1, o.capW || 3.2); return { r0, r1 };
}
// narrow lean-to roof along a face (the lower eave of a two-storey house)
function pent(c, x, y, w, h, z, dir, col, d, lite) {
  d = d || .42; const D = 9;
  if (dir === 'e') { poly(c, [Q(x + w, y + h + .1, z), Q(x + w, y - .1, z), Q(x + w + d, y - .1, z - D), Q(x + w + d, y + h + .1, z - D)], sh(col, DK), 1.1); if (!lite) for (let t = .3; t < h; t += .33) line(c, Q(x + w, y + t, z), Q(x + w + d, y + t, z - D), 'rgba(40,32,56,.2)', 1); }
  else { poly(c, [Q(x - .1, y + h, z), Q(x + w + .1, y + h, z), Q(x + w + .1, y + h + d, z - D), Q(x - .1, y + h + d, z - D)], col, 1.1); if (!lite) for (let t = .3; t < w; t += .33) line(c, Q(x + t, y + h, z), Q(x + t, y + h + d, z - D), 'rgba(40,32,56,.2)', 1); }
}

// ---------- facade details ----------
function win(c, f, t0, t1, z0, z1, kind, lite) {
  const glass = kind === 'night' ? '#FFE3A0' : '#BFE3F2';
  if (kind === 'shoji') { rect(c, f, t0, t1, z0, z1, '#FFF6E0', 1); if (lite) return; const n = Math.max(2, Math.round((t1 - t0) * 5)); for (let i = 1; i < n; i++) seg(c, f, t0 + (t1 - t0) * i / n, z0, t0 + (t1 - t0) * i / n, z1, '#A97C56', .9); seg(c, f, t0, (z0 + z1) / 2, t1, (z0 + z1) / 2, '#A97C56', .9); return; }
  if (kind === 'koshi') { rect(c, f, t0, t1, z0, z1, '#4A382F', 1); if (lite) return; const n = Math.max(3, Math.round((t1 - t0) * 8)); for (let i = 1; i < n; i++) seg(c, f, t0 + (t1 - t0) * i / n, z0 + 1, t0 + (t1 - t0) * i / n, z1 - 1, '#C08C5C', 1.1); return; }
  rect(c, f, t0, t1, z0, z1, glass, 1); if (lite) return;
  rect(c, f, t0 + (t1 - t0) * .12, t0 + (t1 - t0) * .32, z0 + (z1 - z0) * .45, z1 - 1.5, '#EAF7FC', 0); seg(c, f, (t0 + t1) / 2, z0, (t0 + t1) / 2, z1, '#FFFFFF', 1.2);
}
function noren(c, f, t0, t1, z1, len, col, n) { n = n || 3; for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + .88) / n; rect(c, f, a, b, z1 - len, z1, col, .8); } const m = f((t0 + t1) / 2, z1 - len * .55); circ(c, m[0], m[1], 1.9, '#FFF8E8', 0); }
function lantern(c, p, col, s) { s = s || 1; ell(c, p[0], p[1], 3 * s, 4.2 * s, col || '#E8513F', .9); line(c, [p[0] - 2 * s, p[1] - 4 * s], [p[0] + 2 * s, p[1] - 4 * s], '#3B2F45', 1.2); line(c, [p[0] - 2 * s, p[1] + 4 * s], [p[0] + 2 * s, p[1] + 4 * s], '#3B2F45', 1.2); }
function text(c, f, t, z, s, size, col) { c.save(); const p = f(t, z); c.translate(p[0], p[1]); c.transform(1, f.k === 1 ? .5 : -.5, 0, 1, 0, 0); c.fillStyle = col; c.font = `700 ${size}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); }
function awning(c, f, t0, t1, z, cols) { const n = Math.max(3, Math.round((t1 - t0) * 3.4)), dx = f.k === 1 ? -6 : 6; for (let i = 0; i < n; i++) { const a = f(t0 + (t1 - t0) * i / n, z), b = f(t0 + (t1 - t0) * (i + 1) / n, z); poly(c, [a, b, [b[0] + dx, b[1] + 8], [a[0] + dx, a[1] + 8]], f.k === 1 ? cols[i % 2] : sh(cols[i % 2], .9), .8); } }

// ---------- houses ----------
const KAWARA = ['#7C899F', '#6C7890', '#8A95A8', '#73808F'];
const STY = {
  old: { wall: ['#8E6748', '#A47A55', '#7A5842', '#B08A62'], up: ['#F3E8D2', '#EADBC0', '#F7EFDF'], roof: KAWARA.concat(['#8C7A70']), beam: '#5A3F31', win: 'koshi' },
  garden: { wall: ['#FFF4E2', '#F7E7CC', '#EEF0E4', '#FBE6D4', '#E9EFF4'], up: ['#FFF9EE', '#F4E5CB', '#E7EDDD', '#FFEFE2'], roof: ['#B9705A', '#CC8560', '#A0806A', '#7893A6', '#C4685A'], beam: '#8A6246', win: 'glass' },
  sea: { wall: ['#FFFFFF', '#F4FAFA', '#FFF7EC', '#EAF5F7'], up: ['#FFFFFF', '#FFF9F0'], roof: ['#4FA9B8', '#F08A70', '#5D9FD0', '#3F8FA6', '#F2B066'], beam: '#A8C4CC', win: 'glass' },
  hill: { wall: ['#B98E66', '#E7D6B8', '#A67A54', '#D9C29C'], up: ['#F1E4CA', '#E6D3B0'], roof: ['#6E9A7C', '#5F8A74', '#8AA67A', '#A08468'], beam: '#6A4A36', win: 'shoji' },
  modern: { wall: ['#FFFFFF', '#ECEFF2', '#DFE3E8', '#F3E7D8'], up: ['#C8A078', '#FFFFFF', '#5E6776', '#E9DCC8'], roof: ['#DADFE5', '#C9CFD8', '#E7E2D8'], beam: '#8A93A0', win: 'glass' },
};
function house(c, x, y, o) {
  const r = rngOf(o.s), st = STY[o.v.split('/')[0]] || STY.garden, style = o.v.split('/')[0], dir = o.v.split('/')[1] || 's', w0 = o.w, h0 = o.h, lite = o.lite;
  const m = .1; x += m; y += m; const w = w0 - m * 2, h = h0 - m * 2, two = style === 'modern' ? r() < .8 : r() < .62, z1 = 30, z2 = two ? 23 : 0, wall = pick(r, st.wall), up = pick(r, st.up), rc = pick(r, st.roof);
  const base = style === 'hill' ? 7 : 3;
  cast(c, x, y, w, h, z1 + z2 + 14, lite); slab(c, x - .05, y - .05, w + .1, h + .1, 0, base, style === 'hill' ? '#A9A39A' : '#C9C2B6', null, 1);
  const L = slab(c, x, y, w, h, base, z1, wall, null), F = dir === 'e' ? L.E : L.S, Sd = dir === 'e' ? L.S : L.E, fl = F.len, sl = Sd.len;
  // ground floor front: one door lined up with a tile centre, windows beside it
  const dt = (fl > 2.2 ? 1.5 : .5) - m; if (!lite || fl > 2) {
    rect(c, F, dt - .2, dt + .2, 0, 20, pick(r, style === 'sea' ? ['#F08A70', '#3F8FA6', '#F2C14E'] : style === 'old' ? ['#C79B6C', '#8A5A3A'] : ['#A0603E', '#5E8C6A', '#41629A', '#7A5236']), 1);
    if (dt + .4 < fl - .5) win(c, F, dt + .42, Math.min(fl - .14, dt + 1.12), 8, 21, st.win, lite); if (dt - .4 > .5) win(c, F, .16, dt - .42, 8, 21, st.win, lite);
    win(c, Sd, sl * .3, sl * .62, 9, 21, st.win, lite);
  }
  if (!lite && (style === 'old' || style === 'hill')) { [.02, fl * .5, fl - .02].forEach(t => seg(c, F, t, 0, t, z1, st.beam, 1.6)); [.02, sl - .02].forEach(t => seg(c, Sd, t, 0, t, z1, st.beam, 1.6)); }
  if (!lite) { const p = F(dt, 0); ell(c, p[0] + (dir === 'e' ? 5 : -5), p[1] + 3, 5.5, 2.6, '#D8D1C4', .8); }
  let zt = base + z1;
  if (style === 'modern') {
    // stacked volumes, flat roof with parapet, solar panels or a roof garden
    dia(c, x, y, w, h, zt, rc, 1);
    if (two) {
      const cut = r() < .6 ? .62 : 1, uw = dir === 'e' ? w : w * cut, uh = dir === 'e' ? h * cut : h, U2 = slab(c, x, y, uw, uh, zt, z2, up, rc); zt += z2;
      win(c, U2.S, .16, uw * .5, 5, 16, 'glass', lite); win(c, U2.S, uw * .62, uw - .12, 5, 16, 'glass', lite); win(c, U2.E, uh * .2, uh * .75, 6, 15, 'glass', lite);
      if (cut < 1 && !lite) { if (dir === 'e') { slab(c, x + w * .2, y + h * .72, .5, .3, zt - z2, 5, '#B97A52', '#6CC05F', .9); } else { slab(c, x + w * .72, y + h * .25, .36, .5, zt - z2, 5, '#B97A52', '#6CC05F', .9); const q = Q(x + w * .85, y + h * .8, zt - z2); umbrellaTop(c, q[0], q[1], pick(r, ['#F2836B', '#58B7C4', '#F2C14E'])); } }
    }
    if (!lite) { const k = r(); if (k < .5) for (let i = 0; i < 2; i++) poly(c, [Q(x + .2 + i * .5, y + h * .7, zt + 1), Q(x + .6 + i * .5, y + h * .7, zt + 1), Q(x + .6 + i * .5, y + h * .25, zt + 9), Q(x + .2 + i * .5, y + h * .25, zt + 9)], '#4A6E9E', 1); else slab(c, x + .25, y + .3, .4, .4, zt, 8, '#B8C2CC', '#D5DCE3', 1); }
    return;
  }
  if (two) {
    // upper floor set back a little, with a tiled skirt roof under it
    const i = style === 'old' ? .12 : .06; if (style === 'old' || style === 'hill' || r() < .5) { pent(c, x, y, w, h, zt + 5, 's', rc, .22, lite); pent(c, x, y, w, h, zt + 5, 'e', rc, .22, lite); }
    const U2 = slab(c, x + i, y + i, w - i * 2, h - i * 2, zt, z2, up, null), Fu = dir === 'e' ? U2.E : U2.S, So = dir === 'e' ? U2.S : U2.E, n = Math.max(1, Math.round(Fu.len));
    for (let k = 0; k < n; k++) win(c, Fu, Fu.len * (k + .22) / n, Fu.len * (k + .8) / n, 6, 16, style === 'old' ? 'shoji' : st.win, lite); win(c, So, So.len * .32, So.len * .66, 6, 16, style === 'old' ? 'shoji' : st.win, lite);
    if (!lite && style !== 'old' && r() < .45) { rect(c, Fu, .08, Fu.len - .08, 2, 7, st.beam, .9); if (r() < .6) { const q = r() < .5 ? '#F7B5CB' : '#BFE3F5'; rect(c, Fu, .3, .62, 1, 9, '#FFFFFF', .8); rect(c, Fu, .7, 1, 2, 9, q, .8); } }
    zt += z2;
  }
  const ax = w > h + .2 ? 'x' : h > w + .2 ? 'y' : (r() < .62 ? 'x' : 'y'), kind = r(), R = (style === 'sea' ? 15 : 18) + Math.min(w, h) * 3;
  const hip = style === 'old' ? kind < .25 : style === 'garden' ? kind < .5 : kind < .4, iri = !hip && (style === 'old' || style === 'hill') && kind > .74;
  roof(c, x, y, w, h, zt, { axis: ax, R, col: rc, hip, iri, wall: two ? up : wall, beam: st.beam, ov: .17, lite });
  if (!lite && style === 'garden' && r() < .3) { const p = Q(x + w * .7, y + h * .35, zt + R * .7); rr(c, p[0] - 4, p[1] - 12, 8, 14, 2, '#A06A55', 1); }
}
function umbrellaTop(c, px, py, col) { line(c, [px, py], [px, py - 14], '#E9EDF2', 1.6); c.beginPath(); c.ellipse(px, py - 13, 10, 7, 0, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1); }

// ---------- shops ----------
const SHOPS = {
  matcha: ['MATCHA', '#5E9A4E', 'old'], dango: ['DANGO', '#E58AA8', 'old'], soba: ['SOBA', '#34527F', 'old'], sushi: ['SUSHI', '#C8463A', 'old'], senbei: ['SENBEI', '#C98234', 'old'], tea: ['TEA', '#4E8A5C', 'old'], crafts: ['CRAFTS', '#7A5BA8', 'old'], kimono: ['KIMONO', '#B0457A', 'old'], incense: ['INCENSE', '#6B5AA0', 'old'],
  coffee: ['COFFEE', '#7A5236', 'new'], gelato: ['GELATO', '#58B7C4', 'new'], books: ['BOOKS', '#41629A', 'new'], bakery: ['BAKERY', '#E0803E', 'new'], flowers: ['FLOWERS', '#9A7CCB', 'new'], surf: ['SURF', '#2F9BB5', 'sea'], curry: ['CURRY', '#E0A030', 'new'], records: ['RECORDS', '#E2564B', 'new'], toys: ['TOYS', '#F2836B', 'new'], bento: ['BENTO', '#4FAA7C', 'new'], poke: ['POKE', '#F2836B', 'sea'], burger: ['BURGER', '#E2A23A', 'sea'],
};
function shop(c, x, y, o) {
  const r = rngOf(o.s), [id, dir] = o.v.split('/'), [name, tint, era] = SHOPS[id] || SHOPS.tea, lite = o.lite, m = .06; x += m; y += m; const w = o.w - m * 2, h = o.h - m * 2, two = r() < (o.low ? 0 : .78) && !/low/.test(o.v), z1 = 29, z2 = two ? 22 : 0;
  const wall = era === 'old' ? pick(r, ['#9A7250', '#86604A', '#B08A62', '#6F5142']) : era === 'sea' ? pick(r, ['#FFFFFF', '#F2FAFA', '#FFF4E4']) : pick(r, ['#FFF3DF', '#F4E2CC', '#E6EDF0', '#FBE3D8', '#EDEBDD']);
  const up = era === 'old' ? pick(r, ['#F5EBD7', '#EBDDC2', '#FFF6E6']) : pick(r, ['#FFF9EE', '#F0E3D0', '#DDE7EC', '#F7DDD0']), rc = era === 'old' ? pick(r, KAWARA) : era === 'sea' ? pick(r, ['#4FA9B8', '#F08A70', '#F2C46A']) : pick(r, ['#B9705A', '#7893A6', '#CC8560', '#7F9A74', '#8A95A8']);
  cast(c, x, y, w, h, z1 + z2 + 10, lite); const L = slab(c, x, y, w, h, 2, z1, wall, null), F = dir === 'e' ? L.E : L.S, Sd = dir === 'e' ? L.S : L.E, fl = F.len;
  // open shop front
  rect(c, F, .1, fl - .1, 0, 19, era === 'old' ? '#4E3A30' : '#5E5560', 1); rect(c, F, .16, fl * .58, 3, 18, '#FFE9B8', .9); if (!lite) { for (let i = 0; i < 4; i++) { const t = .24 + (fl * .58 - .3) * i / 4, q = pick(r, ['#E58AA8', '#F2C14E', '#6CC05F', '#E2564B', '#FFFFFF', tint]); rect(c, F, t, t + .12, 4, 8 + r() * 4, q, .6); } seg(c, F, .16, 9.5, fl * .58, 9.5, '#8A5A3A', 1.2); }
  rect(c, F, fl * .66, fl - .18, 0, 18, era === 'old' ? '#7A4F36' : '#BFE3F2', 1);
  if (era === 'old') noren(c, F, fl * .62, fl - .12, 20, 8, tint, 3); else awning(c, F, .06, fl - .06, 22, [tint, '#FFFFFF']);
  win(c, Sd, Sd.len * .34, Sd.len * .66, 9, 20, era === 'old' ? 'koshi' : 'glass', lite);
  rect(c, F, .2, fl - .2, 22, 30, era === 'old' ? '#3F3029' : tint, 1.1); if (!lite) text(c, F, fl / 2, 26, name, name.length > 5 ? 6.6 : 7.8, era === 'old' ? '#FFE8B4' : '#FFFFFF');
  if (!lite) { seg(c, F, .02, 0, .02, z1, sh(wall, .6), 1.5); seg(c, F, fl - .02, 0, fl - .02, z1, sh(wall, .6), 1.5); }
  let zt = 2 + z1; const flat = era !== 'old' && r() < .34;
  if (two) {
    if (era === 'old') { pent(c, x, y, w, h, zt + 6, 's', rc, .3, lite); pent(c, x, y, w, h, zt + 6, 'e', rc, .3, lite); }
    const U2 = slab(c, x + .05, y + .05, w - .1, h - .1, zt, z2, up, null), Fu = dir === 'e' ? U2.E : U2.S, So = dir === 'e' ? U2.S : U2.E, n = Math.max(2, Math.round(Fu.len * 1.1));
    for (let k = 0; k < n; k++) win(c, Fu, Fu.len * (k + .2) / n, Fu.len * (k + .8) / n, 7, 17, era === 'old' ? 'koshi' : 'glass', lite); win(c, So, So.len * .34, So.len * .66, 7, 17, era === 'old' ? 'shoji' : 'glass', lite);
    if (!lite && era !== 'old') { rect(c, Fu, .1, Fu.len - .1, 3, 6.5, '#B97A52', .8); for (let k = 0; k < 5; k++) { const p = Fu(.25 + (Fu.len - .5) * k / 4, 7.5); circ(c, p[0], p[1], 2, k % 2 ? '#F58FAD' : '#F2C14E', .6); } }
    zt += z2;
  }
  if (flat) { const t = slab(c, x - .04, y - .04, w + .08, h + .08, zt, 4, sh(tint, .95), rc, 1); if (!lite) { dia(c, x + .14, y + .14, w - .28, h - .28, zt + 4, sh('#E9E4DA', 1), .8); slab(c, x + .3, y + .35, .4, .34, zt + 4, 7, '#B8C2CC', '#D5DCE3', .9); } }
  else roof(c, x, y, w, h, zt, { axis: dir === 'e' ? 'y' : 'x', R: 17 + Math.min(w, h) * 2.5, col: rc, hip: era !== 'old' && r() < .5, iri: era === 'old' && r() < .3, wall: two ? up : wall, ov: .16, lite });
  if (!lite && era === 'old') { lantern(c, F(.08, 14), '#E8513F'); if (fl > 1.7) lantern(c, F(fl * .6, 14), '#FFF0CE'); }
}

// ---------- mid-rise blocks ----------
function block(c, x, y, o) {
  // v = palette/dir/floors : apartments, hotels and offices
  const r = rngOf(o.s), [pal, dir, fs] = o.v.split('/'), lite = o.lite, fl = +fs || 4, m = .08; x += m; y += m; const w = o.w - m * 2, h = o.h - m * 2, FH = 20;
  const pals = { peach: ['#F8D3B2', '#FFF4E6', '#B5825B'], sky: ['#D3E4F2', '#FFFFFF', '#4D77A8'], cream: ['#FFF3DE', '#EBD9BC', '#8C6A4A'], mint: ['#DDEEDC', '#FFFFFF', '#5E8C6A'], white: ['#FFFFFF', '#E6F2F6', '#58A7BC'], brick: ['#D99A7C', '#F3D9C6', '#8A4F3C'], grey: ['#DCE1E7', '#F6F8FA', '#6A7686'] }, p = pals[pal] || pals.cream;
  const H = fl * FH + 5; cast(c, x, y, w, h, H, lite); const L = slab(c, x, y, w, h, 0, H, p[0], '#CFCBC6'), F = dir === 'e' ? L.E : L.S, Sd = dir === 'e' ? L.S : L.E;
  const bays = Math.max(2, Math.round(F.len * 1.05));
  for (let k = 0; k < fl; k++) {
    const z = 5 + k * FH;
    if (k === 0) { rect(c, F, .08, F.len - .08, 0, FH - 3, sh(p[2], .9), 1); rect(c, F, .2, F.len * .4, 3, FH - 5, '#FFE9B8', .9); rect(c, F, F.len * .48, F.len * .62, 0, FH - 5, '#BFE3F2', .9); rect(c, F, F.len * .7, F.len - .2, 3, FH - 5, '#BFE3F2', .9); }
    else {
      for (let b = 0; b < bays; b++) win(c, F, F.len * (b + .14) / bays, F.len * (b + .86) / bays, z + 3, z + 14, r() < .14 ? 'night' : 'glass', lite);
      rect(c, F, .04, F.len - .04, z - 1.5, z + 4, p[1], 1); if (!lite) { for (let b = 1; b < bays; b++) seg(c, F, F.len * b / bays, z - 1, F.len * b / bays, z + 14, p[1], 1.8); if (r() < .7) { const b = Math.floor(r() * bays), t = F.len * (b + .25) / bays; rect(c, F, t, t + .18, z + 1, z + 9, pick(r, ['#FFFFFF', '#F7B5CB', '#BFE3F5', '#F7E08A']), .7); } if (r() < .5) { const q = F(F.len * (Math.floor(r() * bays) + .75) / bays, z + 5); circ(c, q[0], q[1], 2.4, '#5DAE52', .7); } }
    }
    const ns = Math.max(1, Math.round(Sd.len * .8)); for (let b = 0; b < ns; b++) win(c, Sd, Sd.len * (b + .3) / ns, Sd.len * (b + .7) / ns, z + 4, z + 13, 'glass', lite);
  }
  slab(c, x - .05, y - .05, w + .1, h + .1, H, 4, p[2], '#DDD9D2', 1.1); dia(c, x + .1, y + .1, w - .2, h - .2, H + 4, '#E7E3DB', .8);
  if (!lite) { slab(c, x + w * .18, y + h * .2, .6, .5, H + 4, 13, p[1], p[0], 1); const q = Q(x + w * .68, y + h * .35, H + 4); rr(c, q[0] - 8, q[1] - 15, 16, 13, 4, '#A9BCC9', 1.1); [-5, 5].forEach(d => line(c, [q[0] + d, q[1] - 3], [q[0] + d, q[1] + 1], '#5F6B7A', 1.5)); if (w > 2.4) { dia(c, x + w * .42, y + h * .62, w * .3, h * .22, H + 4.5, '#8CCB74', .8); } }
  if (/hotel/.test(o.v)) { const q = F(F.len / 2, H + 6); if (!lite) { rr(c, q[0] - 22, q[1] - 17, 44, 13, 3, p[2], 1.2); label(c, 'HOTEL', q[0], q[1] - 10, 9, '#FFFFFF'); } }
}

// ---------- shrine and temple architecture ----------
const VERM = '#E2503A', VERMD = '#B93A2C', COPPER = '#6FAE9A', SLATE = '#6E7B92', TIMBER = '#8A5F42', PLASTER = '#FBF3E2', STONE = '#C9C4BA', STONEL = '#DED9CE';
function podium(c, x, y, w, h, H, steps, sdir) {
  slab(c, x, y, w, h, 0, H, STONE, STONEL); const f = faceS(x, y, w, h, 0), g = faceE(x, y, w, h, 0); for (let z = 5; z < H; z += 5) { seg(c, f, 0, z, f.len, z, SOFT, .9); seg(c, g, 0, z, g.len, z, SOFT, .9); }
  if (steps) { const n = Math.max(2, Math.round(H / 4)), sx = x + w / 2 - steps / 2; for (let i = 0; i < n; i++) slab(c, sx, y + h + .5 * (n - 1 - i) / n - .5 / n, steps, .5 / n + .04, H * i / n * 0, H * (i + 1) / n, '#D6D0C4', '#E9E4D9', .8); for (let i = n - 1; i >= 0; i--) { const yy = y + h + .5 * (n - 1 - i) / n; slab(c, sx, yy, steps, .5 / n, 0, H * (i + 1) / n, '#D2CCC0', '#EAE5DA', .8); } }
}
function hall(c, x, y, o) {
  // grand hall. v: shrine (vermilion + copper), temple (timber + slate), stone (pale)
  const lite = o.lite, sty = o.v.split('/')[0], big = /big/.test(o.v), w = o.w - .9, h = o.h - 1.3; x += .45; y += .4; const shr = sty === 'shrine', pb = big ? 13 : 8, WH = big ? 44 : 36, col = shr ? COPPER : sty === 'brown' ? '#7B6253' : SLATE, post = shr ? VERM : TIMBER;
  cast(c, x - .3, y - .3, w + .6, h + .6, 70, lite); podium(c, x - .32, y - .3, w + .64, h + .62, pb, Math.min(2.4, w * .42));
  const L = slab(c, x, y, w, h, pb, WH, shr ? PLASTER : '#EFE2C8', null), n = Math.max(3, Math.round(w)), nh = Math.max(2, Math.round(h));
  for (let i = 0; i < n; i++) { const a = w * (i + .12) / n, b = w * (i + .88) / n, mid = Math.abs(i + .5 - n / 2) < (n % 2 ? .6 : 1.1); if (mid) { rect(c, L.S, a, b, 0, WH - 8, shr ? '#7A2E28' : '#4E382C', 1); if (!lite) { win(c, L.S, a + .04, b - .04, 2, WH - 10, shr ? 'shoji' : 'koshi', lite); } } else win(c, L.S, a, b, 5, WH - 9, shr ? 'koshi' : 'shoji', lite); }
  for (let i = 0; i < nh; i++) win(c, L.E, h * (i + .2) / nh, h * (i + .8) / nh, 6, WH - 9, shr ? 'koshi' : 'shoji', lite);
  for (let i = 0; i <= n; i++) rect(c, L.S, Math.max(0, w * i / n - .05), Math.min(w, w * i / n + .05), 0, WH, post, lite ? 0 : .8); for (let i = 0; i <= nh; i++) rect(c, L.E, Math.max(0, h * i / nh - .05), Math.min(h, h * i / nh + .05), 0, WH, post, lite ? 0 : .8);
  rect(c, L.S, 0, w, WH - 6, WH - 2, post, .8); rect(c, L.E, 0, h, WH - 6, WH - 2, post, .8); if (shr && !lite) { for (let i = 0; i < n * 2; i++) rect(c, L.S, w * (i + .3) / n / 2, w * (i + .7) / n / 2, WH - 2, WH, '#F2C14E', 0); }
  if (big) { // double roof
    roof(c, x - .12, y - .12, w + .24, h + .24, pb + WH, { hip: 1, R: 20, col, inset: h * .3, ov: .4, kick: 5, lite, capW: 2 }); const i = .75, w2 = w - i * 2, h2 = h - i * 1.3, z = pb + WH + 10; const M = slab(c, x + i, y + i * .65, w2, h2, z, 20, PLASTER, null); rect(c, M.S, 0, w2, 2, 6, post, .7); rect(c, M.E, 0, h2, 2, 6, post, .7); for (let k = 0; k <= n; k++) rect(c, M.S, Math.max(0, w2 * k / n - .04), Math.min(w2, w2 * k / n + .04), 0, 20, post, 0);
    roof(c, x + i, y + i * .65, w2, h2, z + 20, { iri: 1, R: 52, col, ov: .46, kick: 8, gold: 1, gable: shr ? VERM : '#F0E2C6', lite, capW: 5 });
  } else roof(c, x, y, w, h, pb + WH, { iri: 1, R: 30 + h * 8, col, ov: .42, kick: 7, gold: shr, gable: shr ? VERM : '#F0E2C6', lite, capW: 4.5 });
  // porch roof over the steps, offering box, rope
  const pw = Math.min(2.2, w * .4), px = x + w / 2 - pw / 2; [0, pw].forEach(t => { const a = Q(px + t, y + h + .62, 0); line(c, a, [a[0], a[1] - pb - WH + 4], post, 3); });
  if (!lite) { const q = Q(x + w / 2, y + h + .25, pb); slab(c, x + w / 2 - .25, y + h + .02, .5, .22, pb, 6, '#8A5A3A', '#B07A4E', .9); line(c, [q[0] + 2, q[1] - 22], [q[0] + 2, q[1] - 9], shr ? '#FFFFFF' : '#E9D7B4', 2.2); circ(c, q[0] + 2, q[1] - 22, 2.6, '#F2C14E', .8); }
  roof(c, px - .05, y + h - .1, pw + .1, .9, pb + WH - 7, { axis: 'x', R: 15, col, ov: .24, kick: 4, lite, wall: PLASTER });
}
function gate(c, x, y, o) {
  // roofed two-storey gate to walk through, path runs along y
  const lite = o.lite, shr = /shrine/.test(o.v), w = o.w - .5, h = o.h - .6; x += .25; y += .3; const post = shr ? VERM : TIMBER, col = shr ? COPPER : SLATE, two = !/low/.test(o.v); cast(c, x, y, w, h, 60, lite);
  dia(c, x - .1, y - .1, w + .2, h + .2, 2, STONEL, .9); const g = w * .3, H = 36;
  [0, w - g].forEach(t => { const L = slab(c, x + t, y, g, h, 2, H, shr ? PLASTER : '#E8D8BA', null); rect(c, L.S, .08, g - .08, 4, 28, shr ? '#4E8A72' : '#5A3F31', .9); if (!lite) for (let k = 1; k < 5; k++) seg(c, L.S, 0.08 + (g - .16) * k / 5, 4, .08 + (g - .16) * k / 5, 28, post, 1); [0, g].forEach(q => rect(c, L.S, Math.max(0, q - .07), Math.min(g, q + .07), 0, H, post, .7)); });
  slab(c, x, y + h - .16, w, .16, 2 + H - 7, 7, post, sh(post, 1.1), .9);
  let z = 2 + H; if (two) { pent(c, x, y, w, h, z + 7, 's', col, .42, lite); pent(c, x, y, w, h, z + 7, 'e', col, .42, lite); const M = slab(c, x + .12, y + .1, w - .24, h - .2, z + 2, 22, PLASTER, null), n = Math.round(w); for (let i = 0; i < n; i++) win(c, M.S, M.S.len * (i + .2) / n, M.S.len * (i + .8) / n, 5, 13, 'koshi', lite); rect(c, M.S, 0, M.S.len, 0, 3, post, .7); rect(c, M.E, 0, M.E.len, 0, 3, post, .7); z += 24; }
  roof(c, x, y, w, h, z, { iri: 1, R: 34, col, ov: .34, kick: 6, gold: shr, gable: shr ? VERM : '#F0E2C6', lite });
}
function torii(c, x, y, o) {
  // v: s|e (path direction) + size; w or h is the span
  const along = /e/.test(o.v.split('/')[0]) ? 'y' : 'x', span = (along === 'x' ? o.w : o.h), stone = /stone/.test(o.v), H = 20 + span * 11, col = stone ? '#BDB7AC' : VERM, dk = stone ? '#8F897F' : VERMD, t0 = span * .14, t1 = span * .86, lite = o.lite, th = Math.max(3, span * 1.5);
  const p = along === 'x' ? (t, z) => Q(x + t, y + .5, z) : (t, z) => Q(x + .5, y + span - t, z); const bar = (a, za, b, zb, wd, cl) => { if (OUT && !lite) line(c, p(a, za), p(b, zb), INK, wd + 2); line(c, p(a, za), p(b, zb), cl, wd); };
  [t0, t1].forEach(t => { const b = p(t, 0); ell(c, b[0], b[1], th * .95, th * .5, stone ? dk : '#3B3446', .8); bar(t, 1, t + (t < span / 2 ? .03 : -.03) * span, H, th, col); }); bar(t0 - .06 * span, H * .72, t1 + .06 * span, H * .72, th * .72, col);
  const a = p(-.04 * span, H + 4 + span), b = p(span * 1.04, H + 4 + span), m = p(span / 2, H - 1), up = th * .95; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.lineTo(b[0], b[1] - up); c.quadraticCurveTo(m[0], m[1] - up, a[0], a[1] - up); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.1);
  c.beginPath(); c.moveTo(a[0], a[1] - up); c.quadraticCurveTo(m[0], m[1] - up, b[0], b[1] - up); c.lineTo(b[0], b[1] - up - 3); c.quadraticCurveTo(m[0], m[1] - up - 3, a[0], a[1] - up - 3); c.closePath(); c.fillStyle = stone ? dk : '#3B3446'; c.fill();
  if (span >= 2) { const q = p(span / 2, H * .74); rr(c, q[0] - 3.2, q[1] - H * .24, 6.4, H * .22, 1, '#3B3446', .9); rr(c, q[0] - 2, q[1] - H * .24 + 1.5, 4, H * .22 - 3, .5, '#F2C14E', 0); }
}
function pagoda(c, x, y, o) {
  const lite = o.lite, n = +(o.v.split('/')[1] || 3), red = /red/.test(o.v), post = red ? VERM : TIMBER, col = red ? COPPER : SLATE; let w = o.w - .9, z = 8, i = .45; cast(c, x + i, y + i, w, w, 120, lite); podium(c, x + .2, y + .2, o.w - .4, o.w - .4, 8, 1);
  for (let k = 0; k < n; k++) { const H = k ? 21 : 30, L = slab(c, x + i, y + i, w, w, z, H, PLASTER, null); [L.S, L.E].forEach(f => { for (let q = 0; q <= 3; q++) rect(c, f, Math.max(0, w * q / 3 - .05), Math.min(w, w * q / 3 + .05), 0, H, post, 0); rect(c, f, 0, w, 0, 3, post, .7); rect(c, f, 0, w, H - 4, H, post, .7); if (H > 21) rect(c, f, w * .37, w * .63, 0, H - 5, '#4E382C', .8); else win(c, f, w * .38, w * .62, 4, H - 5, 'koshi', true); });
    z += H; const last = k === n - 1; roof(c, x + i, y + i, w, w, z, { hip: 1, R: last ? 32 : 15, inset: last ? w / 2 - .03 : w * .34, col, ov: .36 + (n - k) * .015, kick: 5, lite, capW: 2 }); z += last ? 31 : 8; i += .13; w -= .26; }
  const q = Q(x + o.w / 2, y + o.w / 2, z); line(c, [q[0], q[1] + 2], [q[0], q[1] - 34], '#8C7A3E', 3); for (let k = 0; k < 6; k++) ell(c, q[0], q[1] - 6 - k * 4, 5.5 - k * .55, 1.8, '#E3B84A', .7); circ(c, q[0], q[1] - 35, 2.6, '#F2C14E', .8);
}
function buddha(c, x, y, o) {
  const s = o.w / 4, cx = Q(x + o.w / 2, y + o.h / 2)[0], cy = Q(x + o.w / 2, y + o.h / 2)[1], B = '#79A896', BD = '#5C8B7C', BL = '#9CC6B4', lite = o.lite; cast(c, x + .3, y + .3, o.w - .6, o.h - .6, 110, lite);
  slab(c, x + .25, y + .25, o.w - .5, o.h - .5, 0, 9, STONE, STONEL); slab(c, x + .55, y + .55, o.w - 1.1, o.h - 1.1, 9, 10, '#B7B1A6', '#CFC9BD'); const by = cy - 17; c.save(); c.translate(cx, by); c.scale(s, s);
  // folded legs, robe, arms, head
  ell(c, 0, 4, 52, 19, BD, 1.5); ell(c, -27, 0, 27, 13, B, 1.2); ell(c, 27, 0, 27, 13, sh(B, .9), 1.2); ell(c, 0, 4, 30, 11, B, 0);
  c.beginPath(); c.moveTo(-34, -6); c.quadraticCurveTo(-46, -50, -26, -66); c.quadraticCurveTo(0, -78, 26, -66); c.quadraticCurveTo(46, -50, 34, -6); c.quadraticCurveTo(0, 8, -34, -6); c.closePath(); c.fillStyle = B; c.fill(); ink(c, 1.5);
  c.beginPath(); c.moveTo(12, -72); c.quadraticCurveTo(46, -62, 36, -6); c.quadraticCurveTo(26, 0, 16, 1); c.quadraticCurveTo(30, -40, 12, -72); c.closePath(); c.fillStyle = BD; c.fill();
  c.beginPath(); c.moveTo(-12, -66); c.quadraticCurveTo(0, -36, 13, -66); c.closePath(); c.fillStyle = BL; c.fill(); ink(c, 1);
  if (!lite) [[-30, -50, -14, -14], [-22, -40, -4, -10], [30, -52, 16, -16], [20, -38, 8, -12]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2 + (a < 0 ? 6 : -6), (b + e) / 2 + 8, d, e); c.strokeStyle = 'rgba(40,70,64,.5)'; c.lineWidth = 1.6; c.stroke(); });
  ell(c, 0, -9, 15, 6.5, BL, 1.2); circ(c, -5, -14, 3.4, BL, 1); circ(c, 5, -14, 3.4, BL, 1); rr(c, -8, -78, 16, 12, 4, BD, 1); ell(c, -17, -84, 3.5, 9, BD, 1); ell(c, 17, -84, 3.5, 9, BD, 1);
  ell(c, 0, -90, 17, 19, B, 1.5); c.beginPath(); c.ellipse(0, -96, 17.5, 14, 0, Math.PI, 0); c.quadraticCurveTo(0, -103, -17.5, -96); c.closePath(); c.fillStyle = '#4F7A70'; c.fill(); ink(c, 1.2); half(c, 0, -107, 9, 8, '#4F7A70', 1.2); circ(c, 0, -97, 1.8, '#F2E6C0', 0);
  if (!lite) { [-6.5, 6.5].forEach(d => { c.beginPath(); c.moveTo(d - 4, -89); c.quadraticCurveTo(d, -86.5, d + 4, -89); c.strokeStyle = '#2F4F4A'; c.lineWidth = 1.5; c.stroke(); }); line(c, [0, -89], [0, -84], '#4F7A70', 1.4); line(c, [-3.5, -79.5], [3.5, -79.5], '#3D625B', 1.6); } c.restore();
  if (!lite) [[.7, 3.5], [3.3, 3.5]].forEach(([u, v]) => { const p = Q(x + u * s, y + v * s, 9); rr(c, p[0] - 3, p[1] - 8, 6, 8, 1.5, '#7A8C84', 1); circ(c, p[0] - 2, p[1] - 12, 3.4, '#F7B5CB', .8); circ(c, p[0] + 2.5, p[1] - 12, 3.4, '#FFFFFF', .8); });
}
function stage(c, x, y, o) { // open dance stage
  const lite = o.lite, w = o.w - .7; x += .35; y += .35; cast(c, x, y, w, w, 60, lite); podium(c, x - .1, y - .1, w + .2, w + .2, 9, 1); const p = [[0, 0], [w, 0], [0, w], [w, w]].map(([a, b]) => [a ? a - .1 : .1, b ? b - .1 : .1]); dia(c, x + .1, y + .1, w - .2, w - .2, 10, '#C99A66', .8); [p[0], p[1], p[2], p[3]].forEach(([a, b]) => { const q = Q(x + a, y + b, 9); if (OUT && !lite) line(c, q, [q[0], q[1] - 40], INK, 5); line(c, q, [q[0], q[1] - 40], VERM, 3.4); });
  const f = faceS(x, y, w, w, 9), g = faceE(x, y, w, w, 9); [f, g].forEach(q => { rect(c, q, .05, w - .05, 4, 6, VERM, .6); rect(c, q, .05, w - .05, 36, 41, VERM, .8); }); roof(c, x, y, w, w, 49, { iri: 1, R: 36, col: COPPER, ov: .32, kick: 6, gold: 1, gable: VERM, lite });
}
function bell(c, x, y, o) { const lite = o.lite, w = o.w - .7; x += .35; y += .35; podium(c, x - .1, y - .1, w + .2, w + .2, 10, .7); [[.1, .1], [w - .1, .1], [.1, w - .1], [w - .1, w - .1]].forEach(([a, b]) => { const q = Q(x + a, y + b, 10); line(c, q, [q[0], q[1] - 36], TIMBER, 3.6); }); const m = Q(x + w / 2, y + w / 2, 18); rr(c, m[0] - 7, m[1] - 17, 14, 17, 5, '#5E8378', 1.2); line(c, [m[0] - 7, m[1] - 5], [m[0] + 7, m[1] - 5], '#3E5E56', 1.2); roof(c, x, y, w, w, 45, { iri: 1, R: 30, col: SLATE, ov: .26, kick: 5, lite }); }
function teahouse(c, x, y, o) { const lite = o.lite, w = o.w - .4, h = o.h - .4; x += .2; y += .2; cast(c, x, y, w, h, 40, lite); slab(c, x - .12, y - .05, w + .3, h + .3, 0, 5, '#B98C60', '#D9B184'); const L = slab(c, x, y, w, h, 5, 29, '#EAD9B6', null); win(c, L.S, .15, w * .6, 2, 20, 'shoji', lite); rect(c, L.S, w * .68, w - .12, 0, 19, '#7A5236', .9); win(c, L.E, h * .25, h * .75, 4, 15, 'shoji', lite); roof(c, x, y, w, h, 35, { axis: 'x', R: 34, col: '#C2A067', hip: 1, inset: h * .36, ov: .22, th: 6, dense: 5, cap: '#7C5F3A', capW: 5, lite }); }

// ---------- stone, gardens, street pieces ----------
function toro(c, x, y, o) { const [cx, cy] = Q(x + .5, y + .5), red = /red/.test(o.v || ''); ell(c, cx + 2, cy + 1, 8, 3.6, 'rgba(40,30,60,.2)', 0); if (red) { line(c, [cx, cy], [cx, cy - 19], VERM, 3); rr(c, cx - 5, cy - 29, 10, 10, 1.5, '#FFF3D0', 1.1); poly(c, [[cx - 8, cy - 28], [cx, cy - 35], [cx + 8, cy - 28]], VERMD, 1); return; } rr(c, cx - 6, cy - 4, 12, 5, 1.5, '#ABA598', 1); rr(c, cx - 2.6, cy - 16, 5.2, 13, 1, '#C4BEB1', 1); rr(c, cx - 6, cy - 19, 12, 3.6, 1.2, '#B5AFA2', .9); rr(c, cx - 4.4, cy - 26, 8.8, 7.4, 1, '#D6D0C3', 1); rr(c, cx - 2, cy - 24.5, 4, 4.4, .6, '#FFE39A', .5); poly(c, [[cx - 9, cy - 25.5], [cx, cy - 33], [cx + 9, cy - 25.5]], '#A29C90', 1.1); circ(c, cx, cy - 34, 1.9, '#B5AFA2', .9); }
function fox(c, x, y) { const [cx, cy] = Q(x + .5, y + .5); rr(c, cx - 7, cy - 9, 14, 10, 1.5, STONE, 1); c.beginPath(); c.moveTo(cx - 5, cy - 9); c.quadraticCurveTo(cx - 6, cy - 20, cx - 1, cy - 23); c.quadraticCurveTo(cx + 6, cy - 20, cx + 5, cy - 9); c.closePath(); c.fillStyle = '#FFFFFF'; c.fill(); ink(c, 1.1); poly(c, [[cx - 6, cy - 25], [cx - 5, cy - 32], [cx - 1, cy - 28], [cx + 3, cy - 32], [cx + 4, cy - 24], [cx - 1, cy - 20]], '#FFFFFF', 1.1); rr(c, cx - 5, cy - 20, 9, 3, 1, '#E2503A', .6); }
function hydra(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5), cols = [['#7FA0E6', '#A6BEF2'], ['#A98BE0', '#C6AEF0'], ['#E79AC6', '#F4BEDC'], ['#86BDE8', '#B4D9F4']], lite = o.lite; if (!lite) ell(c, cx + 1, cy + 2, 17, 7, 'rgba(40,30,60,.18)', 0); ell(c, cx, cy - 5, 16, 9.5, '#4E9A55', lite ? 0 : 1.1); const k = pick(r, cols); for (let i = 0; i < (lite ? 3 : 7); i++) { const a = r() * 6.28, d = r() * 10; const px = cx + Math.cos(a) * d * 1.1, py = cy - 8 + Math.sin(a) * d * .5; circ(c, px, py, 4.1, k[0], lite ? 0 : .7); if (!lite) circ(c, px - 1, py - 1.2, 1.9, k[1], 0); } }
function fence(c, x, y, o) {
  // thin boundary line along a tile edge. v: kind/axis ; length in w or h
  const [kind, ax] = o.v.split('/'), L = ax === 'y' ? o.h : o.w, lite = o.lite, t = .13;
  const bx = (a, len, H, col, top) => ax === 'y' ? slab(c, x, y + a, t, len, 0, H, col, top, lite ? 0 : .9) : slab(c, x + a, y, len, t, 0, H, col, top, lite ? 0 : .9);
  if (kind === 'hedge') { const t2 = .24; if (ax === 'y') slab(c, x - .05, y, t2, L, 0, 10, '#5BA556', '#78C36C', lite ? 0 : 1); else slab(c, x, y - .05, L, t2, 0, 10, '#5BA556', '#78C36C', lite ? 0 : 1); if (!lite) for (let i = .25; i < L; i += .45) { const p = ax === 'y' ? Q(x + .1, y + i, 11) : Q(x + i, y + .08, 11); circ(c, p[0], p[1], 1.5, '#95D786', 0); } }
  else if (kind === 'wall') { bx(0, L, 11, '#F2E8D4', '#F2E8D4'); const f = ax === 'y' ? faceE(x, y, t, L, 0) : faceS(x, y, L, t, 0); rect(c, f, 0, L, 0, 3, '#B9B2A6', lite ? 0 : .6); if (ax === 'y') slab(c, x - .09, y, t + .18, L, 11, 3.4, SLATE, '#75819A', lite ? 0 : .9); else slab(c, x, y - .09, L, t + .18, 11, 3.4, SLATE, '#75819A', lite ? 0 : .9); }
  else if (kind === 'bamboo') { bx(0, L, 13, '#CDB070', '#E0C88C'); if (!lite) { const f = ax === 'y' ? faceE(x, y, t, L, 0) : faceS(x, y, L, t, 0); for (let i = .12; i < L; i += .15) seg(c, f, i, 0, i, 13, 'rgba(110,80,30,.4)', .9); seg(c, f, 0, 4, L, 4, '#6B4A2C', 1.2); seg(c, f, 0, 10, L, 10, '#6B4A2C', 1.2); } }
  else if (kind === 'red') { const q = (a, z) => ax === 'y' ? Q(x + t / 2, y + a, z) : Q(x + a, y + t / 2, z); line(c, q(0, 11), q(L, 11), VERM, 2.4); line(c, q(0, 6), q(L, 6), VERM, 1.6); for (let i = 0; i <= L + .01; i += Math.min(1, L)) line(c, q(i, 0), q(i, 13), VERMD, 2.6); }
  else if (kind === 'rail') { const q = (a, z) => ax === 'y' ? Q(x + t / 2, y + a, z) : Q(x + a, y + t / 2, z); line(c, q(0, 11), q(L, 11), '#FFFFFF', 2); line(c, q(0, 6), q(L, 6), '#E6EEF2', 1.4); for (let i = 0; i <= L + .01; i += Math.min(1, L)) line(c, q(i, 0), q(i, 11), '#C6D4DC', 2); }
  else { const q = (a, z) => ax === 'y' ? Q(x + t / 2, y + a, z) : Q(x + a, y + t / 2, z); line(c, q(0, 8), q(L, 8), '#FFFFFF', 1.8); line(c, q(0, 4), q(L, 4), '#FFFFFF', 1.4); for (let i = .1; i < L; i += .24) line(c, q(i, 0), q(i, 10), i ? '#FFFFFF' : '#E9E4DA', 1.8); }
}
function lamp(c, x, y, o) { const [cx, cy] = Q(x + .5, y + .5); if (/jp/.test(o.v || '')) { line(c, [cx, cy], [cx, cy - 42], INK, 3.6); line(c, [cx, cy], [cx, cy - 42], '#6B4A3A', 2); line(c, [cx - 10, cy - 40], [cx + 10, cy - 40], '#6B4A3A', 2); lantern(c, [cx - 9, cy - 33], '#FFF1CC', 1.1); lantern(c, [cx + 9, cy - 33], '#E8513F', 1.1); } else { line(c, [cx, cy], [cx, cy - 44], INK, 3.4); line(c, [cx, cy], [cx, cy - 44], '#55677A', 1.8); rr(c, cx - 4.5, cy - 53, 9, 9, 3, '#FFF2C0', 1); poly(c, [[cx - 6, cy - 52], [cx, cy - 57], [cx + 6, cy - 52]], '#55677A', .9); } }
function banner(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5), col = pick(r, ['#E2503A', '#4E8A5C', '#3D5A9A', '#E58AA8', '#F2B23E']); line(c, [cx - 5, cy], [cx - 5, cy - 38], '#6B5A50', 1.8); line(c, [cx - 5, cy - 37], [cx + 7, cy - 37], '#6B5A50', 1.5); rr(c, cx - 4, cy - 36, 11, 26, 1, col, .9); for (let i = 0; i < 3; i++) circ(c, cx + 1.5, cy - 30 + i * 7, 1.8, '#FFFFFF', 0); }
function strings(c, x, y, o) { // lanterns strung across a street, span along x
  const a = Q(x, y + .5, 46), b = Q(x + o.w, y + .5, 46), m = Q(x + o.w / 2, y + .5, 34); [a, b].forEach(p => { line(c, [p[0], p[1] + 46], p, INK, 3); line(c, [p[0], p[1] + 46], p, '#7A5236', 1.6); }); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); const n = Math.round(o.w * 1.6); for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t, p = [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1] + 5]; lantern(c, p, i % 2 ? '#E8513F' : '#FFF1CC', .85); } }

// ---------- trees: one clean outline around the whole crown ----------
function crown(c, blobs, col, hi, lite, inkW) {
  const px = c._isPixelCtx === true; if (px && YELLOW[col]) [col, hi] = YELLOW[col];
  if (OUT && !lite) { // in 8-bit the outline is a full pixel (2 units) outside the leaves: one drawn on their edge is half painted over again
    if (px) { c.fillStyle = INK; blobs.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r + 2.4, 0, 6.2832); c.fill(); }); }
    else { c.strokeStyle = INK; c.lineWidth = (inkW || 1.3) * 2; blobs.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.stroke(); }); }
  }
  c.fillStyle = col; blobs.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); });
  c.fillStyle = hi; blobs.forEach(([x, y, r], i) => { if (lite && i) return; c.beginPath(); c.arc(x - r * .26, y - r * .3, r * .66, 0, 6.2832); c.fill(); });
}
// Ginkgo yellow and the paving of the squares are the same colour in the 8-bit palette. There the tree is a deeper gold
const YELLOW = { '#E8B93A': ['#B89000', '#E8D888'], '#F0C64A': ['#B89000', '#E8D888'] };
const LEAF = { // [crown, light, deeper accent]
  oak: [['#5AA654', '#7CC36A'], ['#4F9A50', '#6FB863'], ['#66AF58', '#8BCB72'], ['#478F4E', '#66AE60']],
  sakura: [['#F3A6C2', '#FBC8DA'], ['#F7B6CD', '#FFDCE8'], ['#EE98B8', '#F9BDD2']],
  maple: [['#E0653C', '#F2934E'], ['#D84E40', '#EE7C56'], ['#EC8A3A', '#F8B45A'], ['#C8443E', '#E56C52']],
  ginkgo: [['#E8B93A', '#F8DA6C'], ['#F0C64A', '#FCE48A']],
  olive: [['#7FA65A', '#A2C274'], ['#8FB064', '#B3CE84']],
};
function tree(c, x, y, o) {
  const r = rngOf(o.s), kind = o.v, lite = o.lite, jx = (o.j ? (r() - .5) * 18 : 0), jy = (o.j ? (r() - .5) * 8 : 0); let [cx, cy] = Q(x + .5, y + .5); cx += jx; cy += jy; const k = (o.k || 1) * (.86 + r() * .34);
  if (kind === 'cedar' || kind === 'pine') {
    const t = pick(r, kind === 'cedar' ? [['#3F7F58', '#57996A'], ['#37744F', '#4E8F62'], ['#478A5C', '#62A672']] : [['#4C8F5A', '#6BAC6C'], ['#417F50', '#5F9F62']]), H = (kind === 'cedar' ? 74 : 60) * k, W = (kind === 'cedar' ? 14 : 16) * k;
    if (lite) { poly(c, [[cx, cy - H], [cx - W, cy - 8], [cx + W, cy - 8]], t[0], 0); poly(c, [[cx, cy - H], [cx - W, cy - 8], [cx - W * .1, cy - 8]], t[1], 0); return; }
    ell(c, cx + 5, cy + 1, 14 * k, 5.5 * k, 'rgba(40,30,60,.2)', 0); rr(c, cx - 2.4, cy - 14 * k, 4.8, 15 * k, 1.5, '#7A5038', 1); const n = 3, px = OUT && c._isPixelCtx === true; /* as in crown(): the dark edge lies around the needles */ for (let i = 0; i < n; i++) { const b = cy - 9 * k - i * (H - 24 * k) / n, hh = (H - 10 * k) / n * 1.55, ww = W * (1.08 - i * .24); if (px) { c.beginPath(); c.moveTo(cx, b - hh - 4); c.lineTo(cx - ww - 3, b + 1); c.quadraticCurveTo(cx, b + 5 * k + 3, cx + ww + 3, b + 1); c.closePath(); c.fillStyle = INK; c.fill(); } c.beginPath(); c.moveTo(cx, b - hh); c.lineTo(cx - ww, b); c.quadraticCurveTo(cx, b + 5 * k, cx + ww, b); c.closePath(); c.fillStyle = t[0]; c.fill(); ink(c, 1.2); c.beginPath(); c.moveTo(cx - .5, b - hh + 3); c.lineTo(cx - ww + 2.5, b - 1); c.quadraticCurveTo(cx - ww * .4, b + 1, cx - ww * .12, b + .5); c.closePath(); c.fillStyle = t[1]; c.fill(); } return;
  }
  if (kind === 'niwaki') { // cloud-pruned garden pine
    if (!lite) ell(c, cx + 3, cy + 1, 15, 6, 'rgba(40,30,60,.2)', 0); c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx - 10, cy - 14, cx + 2, cy - 24); c.quadraticCurveTo(cx + 8, cy - 32, cx, cy - 42); c.lineCap = 'round'; if (OUT && !lite) { c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); } c.strokeStyle = '#7F5640'; c.lineWidth = 3.8; c.stroke(); [[-13, -18, 11], [12, -26, 11], [-9, -34, 9.5], [2, -45, 10]].forEach(([a, b, s]) => { ell(c, cx + a, cy + b, s, s * .52, '#3F8457', lite ? 0 : 1.1); ell(c, cx + a - 2, cy + b - 1.6, s * .62, s * .26, '#66AB6E', 0); }); return;
  }
  if (kind === 'bamboo') {
    if (!lite) ell(c, cx + 2, cy + 1, 13, 5, 'rgba(40,30,60,.18)', 0); for (let i = 0; i < 5; i++) { const dx = -11 + i * 5.4 + r() * 2, H = (48 + r() * 26) * k, g = pick(r, ['#86C46C', '#74B85E', '#98CF7C']), ln = (r() - .5) * 7; if (OUT && !lite) line(c, [cx + dx, cy + (i % 2) * 3], [cx + dx + ln, cy - H], 'rgba(59,60,50,.7)', 3.8); line(c, [cx + dx, cy + (i % 2) * 3], [cx + dx + ln, cy - H], g, lite ? 3 : 2.3); if (!lite) for (let q = 12; q < H; q += 12) circ(c, cx + dx + ln * q / H, cy - q, 1.1, '#D6EDB8', 0); }
    crown(c, [[cx - 8, cy - 50 * k, 8.5 * k], [cx + 7, cy - 56 * k, 9 * k], [cx - 1, cy - 64 * k, 8 * k], [cx + 11, cy - 44 * k, 6.5 * k]], '#7DBE62', '#A4DB82', lite, .9); return;
  }
  if (kind === 'palm') { nature(c, 'palm', x, y); return; }
  if (kind === 'willow') { if (!lite) ell(c, cx + 3, cy + 1, 17, 7, 'rgba(40,30,60,.2)', 0); rr(c, cx - 3, cy - 26, 6, 27, 2, '#8A6246', 1.1); crown(c, [[cx - 9, cy - 38, 12], [cx + 9, cy - 38, 12], [cx, cy - 46, 13]], '#8CBF62', '#AEDB80', lite); if (!lite) for (let i = -5; i <= 5; i++) { const a = cx + i * 3.9, b = cy - 34 + Math.abs(i); c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + i * .8, b + 10, a + i * .5, b + 20 - Math.abs(i)); c.strokeStyle = i % 2 ? '#7DB357' : '#A6D478'; c.lineWidth = 2.4; c.stroke(); } return; }
  const t = pick(r, LEAF[kind] || LEAF.oak), s = k; if (!lite) ell(c, cx + 5, cy + 1.5, 16 * s, 6.5 * s, 'rgba(40,30,60,.2)', 0);
  if (!lite || o.k > 1) { if (OUT && !lite) line(c, [cx, cy], [cx, cy - 20 * s], INK, 7.4); line(c, [cx, cy], [cx, cy - 20 * s], '#85593F', 5); }
  const f = r(); const bl = f < .4 ? [[cx - 9 * s, cy - 29 * s, 11 * s], [cx + 9 * s, cy - 30 * s, 11 * s], [cx, cy - 41 * s, 13.5 * s]] : f < .75 ? [[cx, cy - 34 * s, 16 * s], [cx - 10 * s, cy - 26 * s, 9 * s], [cx + 11 * s, cy - 27 * s, 9 * s]] : [[cx - 6 * s, cy - 31 * s, 12 * s], [cx + 8 * s, cy - 37 * s, 12 * s], [cx - 3 * s, cy - 44 * s, 10 * s], [cx + 12 * s, cy - 27 * s, 8 * s]];
  crown(c, lite ? [[cx, cy - 30 * s, 17 * s], [cx + 8 * s, cy - 24 * s, 11 * s]] : bl, t[0], t[1], lite); if (!lite && kind === 'sakura') for (let i = 0; i < 5; i++) circ(c, cx + (r() - .5) * 26 * s, cy + (r() - .35) * 9, 1.3, '#FBD0DF', 0);
}

// ---------- rail, road and water vehicles ----------
function train(c, x, y, o) {
  const [kind, ax] = o.v.split('/'), ez = kind === 'enoden', body = ez ? '#3F7F5A' : '#EDF1F4', band = ez ? '#F4E3B4' : '#3C6FB4', band2 = ez ? '#F4E3B4' : '#F2E7C6', roofc = ez ? '#9FAAA2' : '#B9C3CC', L = ax === 'y' ? o.h : o.w, n = Math.round(L / 3), lite = o.lite, b = 4, H = 25, wd = .66;
  for (let i = 0; i < n; i++) { const a = i * 3 + .07, ln = 2.86, bx = ax === 'y' ? x + (1 - wd) / 2 : x + a, by = ax === 'y' ? y + a : y + (1 - wd) / 2, bw = ax === 'y' ? wd : ln, bh = ax === 'y' ? ln : wd; cast(c, bx, by, bw, bh, 16, lite);
    if (i && !lite) { const q = ax === 'y' ? Q(x + .5, y + a - .07, 10) : Q(x + a - .07, y + .5, 10); rr(c, q[0] - 5, q[1] - 8, 10, 14, 2, '#4A4656', 1); }
    const S = slab(c, bx, by, bw, bh, b, H, body, roofc, 1.2), F = ax === 'y' ? S.E : S.S, E = ax === 'y' ? S.S : S.E; rect(c, F, 0, ln, 2, 5, sh(band, .95), 0); rect(c, F, 0, ln, 10, 20, ez ? band : sh(body, 1), 0); if (!ez) { rect(c, F, 0, ln, 20, 23, band, 0); rect(c, F, 0, ln, 5, 7, band2, 0); }
    for (let k = 0; k < 7; k++) { const t = .12 + k * (ln - .24) / 7; if (k === 1 || k === 5) rect(c, F, t, t + .28, 2, 20, ez ? '#2F6A49' : '#CFD8DF', .7); rect(c, F, t + .03, t + .27, 11, 19, '#4D6C86', .6); } rect(c, E, .06, wd - .06, 10, 20, '#4D6C86', .8); rect(c, E, 0, wd, 2, 5, band, 0); if (!lite) { [.14, wd - .14].forEach(t => { const q = E(t, 7.5); circ(c, q[0], q[1], 1.6, '#FFE7A3', .6); }); const q = ax === 'y' ? Q(bx + wd / 2, by + ln / 2, b + H) : Q(bx + ln / 2, by + wd / 2, b + H); rr(c, q[0] - 9, q[1] - 5, 18, 6, 2, sh(roofc, .85), .9); } }
}
const CARC = ['#E2605A', '#4D8BD6', '#F2C14E', '#FFFFFF', '#6CC9A0', '#3D4F7A', '#C9D2DB', '#B9D3A0'];
function car(c, x, y, o) { const r = rngOf(o.s), [kind, ax] = o.v.split('/'), dx = ax !== 'y', lite = o.lite, bus = kind === 'bus', len = bus ? 1.84 : .8, wd = bus ? .5 : .44, col = bus ? '#E9EDE4' : pick(r, CARC), bx = dx ? x + .1 : x + (1 - wd) / 2, by = dx ? y + (1 - wd) / 2 : y + .1, bw = dx ? len : wd, bh = dx ? wd : len; cast(c, bx, by, bw, bh, 5, lite); const H = bus ? 21 : 8, S = slab(c, bx, by, bw, bh, 3, H, col, sh(col, 1.06), 1.1), F = dx ? S.S : S.E, E = dx ? S.E : S.S;
  if (bus) { rect(c, F, 0, len, 3, 7, '#E2564B', 0); rect(c, F, .08, len - .08, 10, 18, '#7FA9C4', .9); for (let k = 1; k < 6; k++) seg(c, F, .08 + (len - .16) * k / 6, 10, .08 + (len - .16) * k / 6, 18, '#FFFFFF', 1.3); rect(c, E, .05, wd - .05, 9, 18, '#7FA9C4', .9); } else { const q = slab(c, bx + (dx ? len * .22 : .04), by + (dx ? .04 : len * .22), dx ? len * .5 : wd - .08, dx ? wd - .08 : len * .5, 3 + H, 7, '#A9D3E8', sh(col, 1.1), 1); const g = E(.1, 5), g2 = E(wd - .1, 5); circ(c, g[0], g[1], 1.3, '#FFE7A3', .5); circ(c, g2[0], g2[1], 1.3, '#FFE7A3', .5); }
  [.2, .8].forEach(t => { const p = F(len * t, -1); ell(c, p[0], p[1], 3.4, 3.4, '#3B3446', 0); circ(c, p[0], p[1], 1.3, '#C9CED8', 0); }); }
function sail(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5), wind = /wind/.test(o.v), col = pick(r, [['#F2836B', '#FFD9A8'], ['#FFFFFF', '#E4EEF6'], ['#F7CF5A', '#F2836B'], ['#6CC9A0', '#E8F7EE'], ['#EF7BA4', '#FFE0EC'], ['#5DA9E0', '#FFFFFF']]); ell(c, cx, cy + 3, wind ? 15 : 22, wind ? 4 : 7, 'rgba(255,255,255,.5)', 0); if (wind) { ell(c, cx, cy, 13, 3.4, '#FFF6E0', 1); poly(c, [[cx - 1, cy - 2], [cx + 2, cy - 40], [cx + 17, cy - 10]], col[0], 1.2); poly(c, [[cx + .5, cy - 20], [cx + 2, cy - 40], [cx + 8, cy - 26]], col[1], .8); line(c, [cx - 4, cy - 1], [cx - 3, cy - 9], '#3D4F7A', 3); circ(c, cx - 3, cy - 12, 2.6, '#F2C9A5', .8); return; }
  c.beginPath(); c.moveTo(cx - 20, cy - 4); c.lineTo(cx + 22, cy - 4); c.quadraticCurveTo(cx + 12, cy + 7, cx - 12, cy + 5); c.closePath(); c.fillStyle = '#FFFFFF'; c.fill(); ink(c, 1.3); line(c, [cx - 15, cy], [cx + 17, cy], col[0] === '#FFFFFF' ? '#4D8BD6' : col[0], 2); line(c, [cx + 1, cy - 4], [cx + 1, cy - 58], '#8A5A3A', 2); poly(c, [[cx + 3, cy - 56], [cx + 3, cy - 9], [cx + 22, cy - 9]], col[0], 1.2); poly(c, [[cx - 1, cy - 50], [cx - 1, cy - 9], [cx - 16, cy - 9]], col[1], 1.2); }
function fisher(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + o.w / 2, y + .5), col = pick(r, ['#4D8BD6', '#E2564B', '#4FAA7C']); ell(c, cx, cy + 4, 34, 11, 'rgba(255,255,255,.4)', 0); c.save(); c.translate(cx, cy); c.transform(1, .5, 0, 1, 0, 0); c.beginPath(); c.moveTo(-30, -9); c.lineTo(30, -11); c.quadraticCurveTo(24, 5, 12, 6); c.lineTo(-22, 6); c.quadraticCurveTo(-30, 2, -30, -9); c.closePath(); c.fillStyle = '#FFFFFF'; c.fill(); ink(c, 1.3); line(c, [-28, -4], [27, -5], col, 3); rr(c, -14, -24, 17, 15, 2, '#F4F7F9', 1.2); rr(c, -11, -21, 11, 6, 1, '#7FA9C4', .9); rr(c, -16, -27, 21, 4, 1.5, col, 1); line(c, [14, -10], [14, -36], '#8A5A3A', 2); line(c, [14, -34], [26, -14], '#6B5A50', 1.1); line(c, [14, -34], [2, -26], '#6B5A50', 1.1); c.restore(); }

// ---------- landmarks ----------
function station(c, x, y, o) {
  const lite = o.lite, w = o.w - .3, h = o.h - .5; x += .15; y += .2; cast(c, x, y, w, h, 60, lite); const L = slab(c, x, y, w, h, 2, 34, '#FFF3DC', null), n = Math.round(h); // main face looks east onto the station square
  rect(c, L.E, 0, h, 0, 5, '#C98A5E', .8); for (let i = 0; i < n; i++) { const a = h * (i + .12) / n, b = h * (i + .88) / n; if (Math.abs(i + .5 - n / 2) < 1.1) rect(c, L.E, a, b, 0, 24, '#7FA9C4', 1); else win(c, L.E, a + .05, b - .05, 9, 24, 'glass', lite); } rect(c, L.S, 0, w, 0, 5, '#C98A5E', .8); win(c, L.S, w * .15, w * .42, 9, 24, 'glass', lite); win(c, L.S, w * .58, w * .85, 9, 24, 'glass', lite);
  roof(c, x, y, w, h, 36, { axis: 'y', R: 36, col: '#4F7F8C', hip: 1, inset: w * .4, ov: .3, lite, capW: 4 });
  // clock gable over the entrance
  const gx = x + w * .42, gy = y + h / 2 - 1, gw = w * .66; const T = slab(c, gx, gy, gw, 2, 34, 18, '#FFF8EA', null); roof(c, gx, gy, gw, 2, 52, { axis: 'x', R: 22, col: '#4F7F8C', ov: .2, wall: '#FFF8EA', lite }); const q = Q(gx + gw, gy + 1, 58); circ(c, q[0], q[1], 7.4, '#FFFFFF', 1.5); line(c, q, [q[0], q[1] - 5], INK, 1.5); line(c, q, [q[0] + 3.4, q[1] + 1], INK, 1.4); if (!lite) { rect(c, T.E, .2, 1.8, 1, 10, '#3D5A9A', 1); text(c, T.E, 1, 5.6, 'KAMAKURA', 6.2, '#FFFFFF'); }
  poly(c, [Q(x + w, y + h * .24, 28), Q(x + w, y + h * .76, 28), Q(x + w + .75, y + h * .76, 23), Q(x + w + .75, y + h * .24, 23)], '#4F7F8C', 1.1); [.28, .72].forEach(t => { const p = Q(x + w + .68, y + h * t, 0); line(c, p, [p[0], p[1] - 23], '#FFFFFF', 2.4); });
}
function platform(c, x, y, o) { const ax = o.v.split('/')[0], lite = o.lite, w = o.w, h = o.h; slab(c, x + .05, y + .05, w - .1, h - .1, 0, 7, '#B9B3A8', '#E9E3D7', 1); if (ax === 'y') { line(c, Q(x + .2, y + .1, 7), Q(x + .2, y + h - .1, 7), '#F2C14E', 2); line(c, Q(x + w - .2, y + .1, 7), Q(x + w - .2, y + h - .1, 7), '#F2C14E', 2); } else { line(c, Q(x + .1, y + .2, 7), Q(x + w - .1, y + .2, 7), '#F2C14E', 2); line(c, Q(x + .1, y + h - .2, 7), Q(x + w - .1, y + h - .2, 7), '#F2C14E', 2); }
  const L = ax === 'y' ? h : w, a0 = L * .1, a1 = L * .9, col = /eno/.test(o.v) ? '#4E8A5C' : '#5B8FA6'; for (let t = a0 + .3; t < a1; t += 1.6) { const p = ax === 'y' ? Q(x + w / 2, y + t, 7) : Q(x + t, y + h / 2, 7); line(c, p, [p[0], p[1] - 28], '#EEF2F4', 2.6); } if (ax === 'y') roof(c, x + .12, y + a0, w - .24, a1 - a0, 35, { axis: 'y', R: 7, col, ov: .1, ribs: 1, dense: 1.4, wall: '#EEF2F4', lite }); else roof(c, x + a0, y + .12, a1 - a0, h - .24, 35, { axis: 'x', R: 7, col, ov: .1, dense: 1.4, wall: '#EEF2F4', lite }); }
function halt(c, x, y, o) { // small wooden Enoden stop building
  house(c, x, y, Object.assign({}, o, { v: 'hill/s', w: o.w, h: o.h })); const f = faceS(x + .1, y + .1, o.w - .2, o.h - .2, 3); rect(c, f, .2, o.w - .4, 19, 26, '#3F7F5A', 1.1); if (!o.lite) text(c, f, o.w / 2 - .1, 22.6, 'ENODEN', 6.4, '#FFF3D0'); }
function market(c, x, y, o) { // long hall with a glass barrel roof
  const lite = o.lite, w = o.w - .3, h = o.h - .3; x += .15; y += .15; cast(c, x, y, w, h, 60, lite); const L = slab(c, x, y, w, h, 2, 26, '#D98A63', null), n = Math.round(w); for (let i = 0; i < n; i++) { const a = w * (i + .1) / n, b = w * (i + .9) / n; rect(c, L.S, a, b, 0, 17, '#5A4038', 1); rect(c, L.S, a + .05, b - .05, 2, 10, ['#F2C14E', '#E2564B', '#7CC36A', '#F58FAD', '#F5F0E2'][i % 5], .7); awning(c, L.S, a - .03, b + .03, 20, [['#E2564B', '#4FAA7C', '#3D5A9A', '#F2B23E'][i % 4], '#FFFFFF']); } for (let i = 0; i < Math.round(h); i++) win(c, L.E, h * (i + .2) / Math.round(h), h * (i + .8) / Math.round(h), 7, 19, 'glass', lite);
  const arc = (a, t) => Q(x + a, y + h / 2 + Math.cos(t) * h / 2, 28 + Math.sin(t) * 27), N = 8; poly(c, [Q(x + w, y + h, 28)].concat(Array.from({ length: N + 1 }, (_, i) => arc(w, i * Math.PI / N))), '#F4E7D2', 1.2); const q = arc(w, Math.PI / 2); circ(c, q[0] + 0, q[1] + 15, 6, '#FFFFFF', 1.2);
  for (let i = N - 1; i >= 0; i--) { const t0 = i * Math.PI / N, t1 = (i + 1) * Math.PI / N; poly(c, [arc(0, t0), arc(w, t0), arc(w, t1), arc(0, t1)], ['#8DC3D6', '#A5D3E2', '#BEE2EC', '#D3EEF4', '#B7DDE8', '#93C2D2', '#7FB0C2', '#6F9FB2'][i], 0); } if (!lite) for (let a = 0; a <= w + .01; a += w / Math.round(w)) { c.beginPath(); for (let i = 0; i <= N; i++) { const p = arc(a, i * Math.PI / N); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.6; c.stroke(); } line(c, arc(0, 0), arc(w, 0), '#B5674A', 2.6); if (!lite) { rect(c, L.S, w / 2 - 1.3, w / 2 + 1.3, 21, 31, '#3F5E54', 1.2); text(c, L.S, w / 2, 26, 'MARKET', 8.5, '#FFF3D0'); } }
function lighthouse(c, x, y, o) { const [cx, cy] = Q(x + o.w / 2, y + o.h / 2), s = o.w / 2, lite = o.lite; ell(c, cx + 8 * s, cy + 2, 26 * s, 11 * s, 'rgba(40,30,60,.2)', 0); slab(c, x + o.w * .14, y + o.h * .14, o.w * .72, o.h * .72, 0, 8, STONE, STONEL); c.save(); c.translate(cx, cy - 8); c.scale(s, s); const T = (z0, z1, r0, r1, col, lw) => { c.beginPath(); c.moveTo(-r0, -z0); c.lineTo(-r1, -z1); c.lineTo(r1, -z1); c.lineTo(r0, -z0); c.ellipse(0, -z0, r0, r0 * .42, 0, 0, Math.PI); c.closePath(); c.fillStyle = col; c.fill(); ink(c, lw || 1.2); }; for (let i = 0; i < 5; i++) { const r = k => 16 - k * .062; T(i * 22, (i + 1) * 22, r(i * 22), r((i + 1) * 22), i % 2 ? '#E2564B' : '#FFFFFF'); } c.beginPath(); c.moveTo(4, 2); c.lineTo(3, -110); c.lineTo(9.2, -110); c.lineTo(16, 0); c.closePath(); c.fillStyle = 'rgba(50,40,80,.13)'; c.fill(); ell(c, 0, -110, 13.5, 5.4, '#5F6B7A', 1.2); rr(c, -7.5, -129, 15, 18, 2, '#FFE9A0', 1.2); line(c, [0, -129], [0, -112], '#FFFFFF', 1.4); half(c, 0, -129, 9.5, 8, '#E2564B', 1.3); circ(c, 0, -138, 2, '#F2C14E', .9); rr(c, -4, -13, 8, 14, 3, '#7A5236', 1); c.restore(); }
function tunnel(c, x, y, o) { // portal at the foot of a slope. v: s (track along y, mouth faces south) or e
  if (o.v[0] === 'w') { slab(c, x + .25, y - .3, .7, o.h + .6, 0, 48, '#B9B2A6', '#D8D1C4', 1.2); return; } // seen from behind
  const e = o.v[0] === 'e', L = e ? o.h : o.w, f = e ? ((t, z) => Q(x + .7, y + L - t, z)) : ((t, z) => Q(x + t, y + .7, z)), H = 48, k = e ? DK : 1; const ar = (t0, t1, z) => { const p = [f(t0, 0)]; for (let i = 0; i <= 10; i++) { const a = Math.PI - Math.PI * i / 10; p.push(f((t0 + t1) / 2 + Math.cos(a) * (t1 - t0) / 2, z + Math.sin(a) * 15)); } p.push(f(t1, 0)); return p; }; poly(c, [f(-.3, 0), f(L + .3, 0), f(L + .3, H), f(-.3, H)], sh('#B9B2A6', k), 1.3); if (!o.lite) for (let z = 8; z < H; z += 8) line(c, f(-.3, z), f(L + .3, z), SOFT, 1); poly(c, ar(.1, L - .1, 22), sh('#D8D1C4', k), 1.2); poly(c, ar(.3, L - .3, 19), '#2E2A3C', 0); poly(c, [f(-.45, H), f(L + .45, H), f(L + .45, H + 7), f(-.45, H + 7)], sh('#D8D1C4', k), 1.2); }
function greatTree(c, x, y, o) { // one very large old tree
  const [cx, cy] = Q(x + o.w / 2, y + o.h / 2), t = LEAF[o.v] ? LEAF[o.v][0] : LEAF.oak[0], s = o.w / 2 * 1.15, lite = o.lite; ell(c, cx + 10, cy + 3, 46 * s, 19 * s, 'rgba(40,30,60,.2)', 0); c.beginPath(); c.moveTo(cx - 12 * s, cy + 3); c.quadraticCurveTo(cx - 4 * s, cy - 14 * s, cx - 6 * s, cy - 44 * s); c.lineTo(cx + 7 * s, cy - 44 * s); c.quadraticCurveTo(cx + 4 * s, cy - 14 * s, cx + 13 * s, cy + 3); c.closePath(); c.fillStyle = '#85593F'; c.fill(); ink(c, 1.4); crown(c, [[cx - 24, cy - 46, 19], [cx + 24, cy - 48, 19], [cx - 13, cy - 66, 20], [cx + 14, cy - 68, 20], [cx, cy - 82, 18], [cx, cy - 52, 22]].map(([a, b, r]) => [cx + (a - cx) * s, cy + (b - cy) * s, r * s]), t[0], t[1], lite, 1.5); if (/maple|ginkgo|sakura/.test(o.v) && !lite) { const r = rngOf(o.s); for (let i = 0; i < 16; i++) ell(c, cx + (r() - .5) * 96 * s, cy + (r() - .4) * 34 * s, 2, 1.1, t[1], 0); } if (/rope/.test(o.v)) line(c, [cx - 7 * s, cy - 20 * s], [cx + 7 * s, cy - 20 * s], '#FFF6E0', 4); }
function islandRock(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + o.w / 2, y + o.h / 2), s = o.w; ell(c, cx, cy + 4, 23 * s, 9 * s, 'rgba(255,255,255,.55)', 0); poly(c, [[cx - 20 * s, cy + 3], [cx - 14 * s, cy - 13 * s], [cx - 3 * s, cy - (20 + r() * 8) * s], [cx + 7 * s, cy - 13 * s], [cx + 19 * s, cy + 2], [cx + 2, cy + 8 * s]], '#A49C98', 1.3); poly(c, [[cx - 3 * s, cy - 20 * s], [cx + 7 * s, cy - 13 * s], [cx + 19 * s, cy + 2], [cx + 2, cy + 8 * s]], '#847D80', 0); if (s > 1.2) { ell(c, cx - 5 * s, cy - 17 * s, 9 * s, 4 * s, '#6FAE5A', 1); } }
function boulder(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5), s = .8 + r() * .7, g = /moss/.test(o.v || ''); if (!o.lite) ell(c, cx + 2, cy + 1, 13 * s, 5 * s, 'rgba(40,30,60,.18)', 0); poly(c, [[cx - 12 * s, cy + 1], [cx - 9 * s, cy - 9 * s], [cx, cy - 14 * s], [cx + 8 * s, cy - 8 * s], [cx + 12 * s, cy + 2]], '#BDB6B4', o.lite ? 0 : 1.1); poly(c, [[cx, cy - 14 * s], [cx + 8 * s, cy - 8 * s], [cx + 12 * s, cy + 2], [cx + 2, cy + 2]], '#988F94', 0); if (g) ell(c, cx - 2 * s, cy - 10 * s, 7 * s, 3 * s, '#7DB35E', 0); }
function kura(c, x, y, o) { const lite = o.lite, w = o.w - .3, h = o.h - .3; x += .15; y += .15; cast(c, x, y, w, h, 46, lite); const L = slab(c, x, y, w, h, 2, 40, '#FFFFFF', null); [L.S, L.E].forEach(f => { rect(c, f, 0, f.len, 0, 14, '#4A5160', .9); if (!lite) for (let i = 0; i < f.len * 3; i++) { const t = i / 3; seg(c, f, t, 0, Math.min(f.len, t + .33), 14, '#E8ECEF', 1); seg(c, f, t, 14, Math.min(f.len, t + .33), 0, '#E8ECEF', 1); } rect(c, f, f.len * .36, f.len * .64, 24, 33, '#3F4654', 1); }); rect(c, L.S, w * .36, w * .64, 0, 17, '#6B4A36', 1.1); roof(c, x, y, w, h, 42, { axis: w >= h ? 'x' : 'y', R: 22, col: SLATE, ov: .2, wall: '#FFFFFF', lite }); }
function school(c, x, y, o) { const lite = o.lite, w = o.w - .2, h = o.h - .3; x += .1; y += .15; const fl = 3, H = fl * 20 + 4; cast(c, x, y, w, h, H, lite); const L = slab(c, x, y, w, h, 0, H, '#FFF4D8', '#D8D3C8'), n = Math.round(w * 1.2); for (let k = 0; k < fl; k++) { const z = 4 + k * 20; for (let i = 0; i < n; i++) { if (k === 0 && Math.abs(i + .5 - n / 2) < 1.1) continue; win(c, L.S, w * (i + .12) / n, w * (i + .88) / n, z + 4, z + 14, 'glass', lite); } rect(c, L.S, 0, w, z - 3, z, '#E7A36C', 0); for (let i = 0; i < 2; i++) win(c, L.E, h * (i + .25) / 2, h * (i + .75) / 2, z + 4, z + 14, 'glass', lite); } rect(c, L.S, w / 2 - .7, w / 2 + .7, 0, 17, '#7FA9C4', 1.1); slab(c, x + w / 2 - 1, y + h, 2, .5, 18, 4, '#E7A36C', '#F4C79A'); slab(c, x - .05, y - .05, w + .1, h + .1, H, 4, '#D98A5A', '#E9E4DA'); const T = slab(c, x + w / 2 - .7, y + h - 1.1, 1.4, 1.1, H + 4, 20, '#FFF8E6', '#D98A5A'); const q = Q(x + w / 2, y + h, H + 15); circ(c, q[0], q[1], 7, '#FFFFFF', 1.3); line(c, q, [q[0], q[1] - 4.6], INK, 1.4); line(c, q, [q[0] + 3, q[1] + 1.6], INK, 1.3); if (!lite) for (let i = 0; i < 3; i++) poly(c, [Q(x + .5 + i * .8, y + h * .75, H + 5), Q(x + 1.1 + i * .8, y + h * .75, H + 5), Q(x + 1.1 + i * .8, y + h * .3, H + 12), Q(x + .5 + i * .8, y + h * .3, H + 12)], '#4A6E9E', .9); }
function cityhall(c, x, y, o) { const lite = o.lite, w = o.w - .3, h = o.h - .4; x += .15; y += .2; cast(c, x, y, w, h, 80, lite); podium(c, x - .1, y - .1, w + .2, h + .2, 6, 2); const L = slab(c, x, y, w, h, 6, 44, '#F6EEDF', null), n = Math.round(w); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) if (k || Math.abs(i + .5 - n / 2) > 1) win(c, L.S, w * (i + .2) / n, w * (i + .8) / n, 6 + k * 21, 18 + k * 21, 'glass', lite); for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) win(c, L.E, h * (i + .25) / 2, h * (i + .75) / 2, 6 + k * 21, 18 + k * 21, 'glass', lite); rect(c, L.S, w / 2 - .8, w / 2 + .8, 0, 18, '#6B4C34', 1.1); [-1, -.35, .35, 1].forEach(t => rect(c, L.S, w / 2 + t - .06, w / 2 + t + .06, 0, 22, '#FFFFFF', .9)); rect(c, L.S, w / 2 - 1.25, w / 2 + 1.25, 22, 27, '#FFFFFF', 1); rect(c, L.S, 0, w, 41, 44, '#D9C9A8', .7); rect(c, L.E, 0, h, 41, 44, '#D9C9A8', .7); roof(c, x, y, w, h, 50, { axis: 'x', R: 30, col: '#5E8C7A', hip: 1, ov: .26, kick: 3, lite, capW: 4 }); const tx = x + w / 2 - .6, ty = y + h / 2 - .6; const T = slab(c, tx, ty, 1.2, 1.2, 70, 26, '#FFF8EA', null); [T.S, T.E].forEach(f => { const q = f(.6, 15); circ(c, q[0], q[1], 6, '#FFFFFF', 1.2); line(c, q, [q[0], q[1] - 4], INK, 1.2); line(c, q, [q[0] + 2.6, q[1] + 1], INK, 1.1); }); roof(c, tx, ty, 1.2, 1.2, 96, { hip: 1, inset: .57, R: 24, col: '#5E8C7A', ov: .16, kick: 3, lite }); const q = Q(tx + .6, ty + .6, 120); line(c, q, [q[0], q[1] - 16], '#6B5A50', 1.6); poly(c, [[q[0], q[1] - 16], [q[0] + 13, q[1] - 12], [q[0], q[1] - 8]], '#E2564B', 1); }
function library(c, x, y, o) { const lite = o.lite, w = o.w - .3, h = o.h - .4; x += .15; y += .2; cast(c, x, y, w, h, 60, lite); const L = slab(c, x, y, w, h, 3, 38, '#D9A98A', null), n = Math.round(w); for (let i = 0; i < n; i++) if (Math.abs(i + .5 - n / 2) > .8) { const a = w * (i + .2) / n, b = w * (i + .8) / n, p = [L.S(a, 4), L.S(b, 4), L.S(b, 22)]; for (let k = 0; k <= 6; k++) { const g = Math.PI * k / 6; p.push(L.S((a + b) / 2 + Math.cos(g) * (b - a) / 2, 22 + Math.sin(g) * 8)); } p.push(L.S(a, 22)); poly(c, p, '#BFE3F2', 1.1); } [.28, .72].forEach(t => win(c, L.E, h * t - .3, h * t + .3, 6, 26, 'glass', lite)); rect(c, L.S, w / 2 - .5, w / 2 + .5, 0, 19, '#5A4038', 1.1); rect(c, L.S, w / 2 - .9, w / 2 + .9, 22, 30, '#FFF3DC', 1); if (!lite) text(c, L.S, w / 2, 26, 'LIBRARY', 7, '#5A4038'); rect(c, L.S, 0, w, 35, 38, '#F4E3CC', .7); rect(c, L.E, 0, h, 35, 38, '#F4E3CC', .7); roof(c, x, y, w, h, 41, { axis: 'x', R: 32, col: '#5E7483', ov: .22, wall: '#D9A98A', lite, capW: 4 }); }
function boathouse(c, x, y, o) { house(c, x, y, Object.assign({}, o, { v: 'hill/s' })); }
function cloud(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x, y), s = o.w; c.fillStyle = 'rgba(255,255,255,.72)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(cx + (i - 2.5) * 26 * s, cy - (i % 2 ? 10 : 2) * s - r() * 6 * s, (26 + r() * 12) * s, (12 + r() * 6) * s, 0, 0, 6.2832); c.fill(); } }
function teeRow(c, x, y, o) { const lite = o.lite, w = o.w; const g = slab(c, x + .08, y + .2, w - .16, .6, 0, 9, '#4F9350', '#78BC62', lite ? 0 : 1); if (!lite) for (let t = .3; t < w - .1; t += .4) { const p = Q(x + t, y + .5, 10); ell(c, p[0], p[1], 5, 2.2, '#93D07A', 0); } }
function koi(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5); for (let i = 0; i < 3; i++) { const a = cx + (r() - .5) * 30, b = cy + (r() - .5) * 12; ellR(c, a, b, 4.6, 1.9, r() * 3, pick(r, ['#F2793A', '#FFFFFF', '#F2A03D']), .6); } }
function lotus(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5); for (let i = 0; i < 4; i++) { const a = cx + (r() - .5) * 36, b = cy + (r() - .5) * 16; ell(c, a, b, 6, 3, '#6FB868', o.lite ? 0 : .9); if (i % 2) { circ(c, a, b - 3, 3, '#F7A8C4', .8); circ(c, a, b - 4, 1.3, '#FFF3B0', 0); } } }
function parasol(c, x, y, o) { const r = rngOf(o.s), [cx, cy] = Q(x + .5, y + .5), cs = pick(r, [['#F2836B', '#FFFFFF'], ['#58B7C4', '#FFFFFF'], ['#F7CF5A', '#FFFFFF'], ['#EF7BA4', '#FFF3DE'], ['#4D8BD6', '#FFFFFF']]), lite = o.lite; if (!lite) ell(c, cx + 8, cy + 1, 19, 7, 'rgba(90,60,40,.2)', 0); const tw = pick(r, ['#FFFFFF', '#BFE3F5', '#F7B5CB', '#FBE38E']); poly(c, [Q(x + .62, y + .52), Q(x + .98, y + .52), Q(x + .98, y + .98), Q(x + .62, y + .98)], tw, lite ? 0 : .9); line(c, [cx - 4, cy], [cx - 4, cy - 30], '#E9DCC4', 2); const px = cx - 4, py = cy - 26; for (let i = 0; i < 6; i++) { const a = Math.PI + i * Math.PI / 6, b = a + Math.PI / 6; c.beginPath(); c.moveTo(px, py - 12); c.lineTo(px + Math.cos(a) * 20, py + Math.sin(a) * 3 + 1); c.quadraticCurveTo(px + Math.cos((a + b) / 2) * 20, py + 3, px + Math.cos(b) * 20, py + Math.sin(b) * 3 + 1); c.closePath(); c.fillStyle = cs[i % 2]; c.fill(); ink(c, .9); } }
function beachHouse(c, x, y, o) { const r = rngOf(o.s), lite = o.lite, w = o.w - .2, h = o.h - .3; x += .1; y += .1; slab(c, x, y, w, h + .15, 0, 6, '#C99A66', '#E3BE8C', 1); [.1, w - .1].forEach(a => { const p = Q(x + a, y + h, 6); line(c, p, [p[0], p[1] - 22], '#FFFFFF', 2.4); }); const L = slab(c, x + .05, y + .05, w - .1, h * .55, 6, 22, pick(r, ['#FFFFFF', '#EAF7F9', '#FFF1D8']), null); rect(c, L.S, .15, w * .6, 6, 16, '#FFE3A0', .9); rect(c, L.S, w * .68, w - .3, 0, 16, '#3F8FA6', .9); const cs = pick(r, ['#58B7C4', '#F2836B', '#F2C14E', '#EF8FB0']); roof(c, x, y, w, h, 28, { axis: 'x', R: 12, col: cs, ov: .18, wall: '#FFFFFF', lite, dense: 2 }); if (!lite) for (let i = 0; i < 3; i++) lantern(c, Q(x + w * (i + .5) / 3, y + h + .15, 20), i % 2 ? '#FFF1CC' : '#E8513F', .7); }

// ---------- decks: bridges, piers and boardwalks, one tile at a time ----------
// v = kind/axis/edges ; edges: n s w e sides that need a railing or a face
function deck(c, x, y, o) {
  const [kind, ax, ed] = o.v.split('/'), z0 = o.z0 || 0, z1 = o.z1 == null ? z0 : o.z1, lite = o.lite; const at = ax === 'x' ? (u, v, q) => Q(x + u, y + v, z0 + (z1 - z0) * u + (q || 0)) : (u, v, q) => Q(x + u, y + v, z0 + (z1 - z0) * v + (q || 0)); const red = kind === 'red', wood = kind === 'wood' || red, top = kind === 'road' ? '#7C8294' : kind === 'rail' ? '#CFC6B6' : red ? '#D9A06C' : kind === 'walk' ? '#E7E0D2' : kind === 'stone' ? '#DDD7CA' : '#D7AC78', sideC = red ? VERM : wood ? '#A0744A' : '#B9B2A6', th = wood ? 5 : 8;
  if (wood && !red && (x + y) % 2 === 0) [[.15, .85], [.85, .85]].forEach(([u, v]) => { const p = at(u, v); line(c, p, [p[0], p[1] + o.dp], '#7A5236', 3.4); });
  if (!wood && !/s/.test(ed)) { path(c, [at(0, 1), at(1, 1), at(1, 1, -6), at(0, 1, -6)]); c.fillStyle = sh(top, .9); c.fill(); } // closes the step to the next, lower lane
  if (/s/.test(ed)) poly(c, [at(0, 1), at(1, 1), at(1, 1, -th), at(0, 1, -th)], sideC, lite ? 0 : 1); if (/e/.test(ed)) poly(c, [at(1, 1), at(1, 0), at(1, 0, -th), at(1, 1, -th)], sh(sideC, DK), lite ? 0 : 1);
  path(c, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]); c.fillStyle = top; c.fill(); c.lineWidth = .8; c.strokeStyle = lite ? top : wood ? 'rgba(110,70,40,.35)' : top; c.stroke();
  if (!lite) { if (wood) for (let i = 1; i < 5; i++) ax === 'x' ? line(c, at(i / 5, 0), at(i / 5, 1), 'rgba(110,70,40,.4)', 1) : line(c, at(0, i / 5), at(1, i / 5), 'rgba(110,70,40,.4)', 1); if (kind === 'rail') { for (let i = 0; i < 5; i++) line(c, at((i + .5) / 5, .2), at((i + .5) / 5, .8), '#9A6E4C', 3.4); [.34, .66].forEach(v => { line(c, at(0, v), at(1, v), '#4E5361', 2.8); line(c, at(0, v), at(1, v), '#D5DBE4', 1.2); }); } if (kind === 'road') ax === 'x' ? line(c, at(.2, .5), at(.75, .5), '#FFF4C2', 2) : line(c, at(.5, .2), at(.5, .75), '#FFF4C2', 2); if (kind === 'stone' || kind === 'walk') line(c, at(0, .5), at(1, .5), SOFT, 1); }
  const rl = (a, b) => { const g = (p, q) => [p[0], p[1] - q]; if (red) { line(c, g(a, 15), g(b, 15), VERM, 3); line(c, g(a, 8), g(b, 8), VERM, 1.8); line(c, a, g(a, 17), VERMD, 3); circ(c, a[0], a[1] - 18, 2.2, '#F2C14E', .7); } else if (kind === 'wood') { line(c, a, g(a, 11), '#8A5A3A', 2.6); line(c, g(a, 10), g(b, 10), '#B98550', 1.8); } else { poly(c, [a, b, g(b, 9), g(a, 9)], '#CFC8BC', lite ? 0 : 1); line(c, g(a, 9), g(b, 9), '#EAE5DA', 2.4); } };
  if (/n/.test(ed)) rl(at(0, .04), at(1, .04)); if (/w/.test(ed)) rl(at(.04, 0), at(.04, 1)); o.rail = () => { if (/s/.test(ed)) rl(at(0, .96), at(1, .96)); if (/e/.test(ed)) rl(at(.96, 1), at(.96, 0)); }; o.rail();
}

const D = {}, def = (id, w, h, top, draw) => { D[id] = { w, h, top, draw }; };
def('house', 2, 2, 92, house); def('shop', 2, 2, 92, shop); def('block', 3, 3, 170, block); def('hall', 7, 5, 180, hall); def('gate', 4, 2, 124, gate); def('torii', 1, 1, 130, torii); def('pagoda', 3, 3, 270, pagoda); def('buddha', 4, 4, 170, buddha); def('stage', 3, 3, 112, stage); def('bell', 2, 2, 80, bell); def('teahouse', 2, 2, 74, teahouse);
def('toro', 1, 1, 42, toro); def('fox', 1, 1, 38, fox); def('hydra', 1, 1, 26, hydra); def('fence', 1, 1, 20, fence); def('lamp', 1, 1, 62, lamp); def('banner', 1, 1, 44, banner); def('strings', 4, 1, 56, strings);
def('tree', 1, 1, 104, tree); def('great', 2, 2, 130, greatTree); def('train', 3, 1, 46, train); def('car', 1, 1, 34, car); def('sail', 1, 1, 64, sail); def('fisher', 2, 1, 50, fisher);
def('station', 4, 6, 120, station); def('platform', 1, 8, 54, platform); def('halt', 3, 2, 80, halt); def('market', 6, 4, 70, market); def('lighthouse', 2, 2, 170, lighthouse); def('tunnel', 3, 1, 64, tunnel); def('searock', 1, 1, 60, islandRock); def('boulder', 1, 1, 26, boulder); def('kura', 2, 2, 76, kura); def('school', 8, 3, 110, school); def('cityhall', 7, 4, 150, cityhall); def('library', 5, 3, 84, library); def('boathouse', 3, 2, 90, boathouse); def('cloud', 1, 1, 60, cloud);
def('tea', 3, 1, 16, teeRow); def('koi', 1, 1, 8, koi); def('lotus', 1, 1, 12, lotus); def('parasol', 1, 1, 48, parasol); def('beachhouse', 3, 2, 56, beachHouse); def('deck', 1, 1, 30, deck);
return { defs: D, Q, sh, rngOf, roof, slab, tree, SHOPS: Object.keys(SHOPS), STYLES: Object.keys(STY) };
})();
