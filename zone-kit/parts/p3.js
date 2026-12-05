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
