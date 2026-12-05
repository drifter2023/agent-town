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
