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
