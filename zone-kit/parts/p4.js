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
