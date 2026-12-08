const TW = 64, TH = 32;
let OUT = true;               // cartoon outlines
const INK = '#3B2F45', WH = '#FFFFFF';
const P = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
const U = (p, h) => [p[0], p[1] - h];
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const c = v => Math.max(0, Math.min(255, Math.round(v * f))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }
function mix(a, b, t) { const m = parseInt(a.slice(1), 16), n = parseInt(b.slice(1), 16); const ch = s => Math.round(((m >> s) & 255) * (1 - t) + ((n >> s) & 255) * t); return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1); }
function lum(hex) { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); }
function path(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
function ink(c, w) { if (!OUT || w === 0) return; c.lineWidth = w || 1.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function poly(c, pts, fill, w) { path(c, pts); c.fillStyle = fill; c.fill(); ink(c, w); }
function circ(c, x, y, r, fill, w) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); ink(c, w); }
function ell(c, x, y, rx, ry, fill, w) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); ink(c, w); }
function ellR(c, x, y, rx, ry, rot, fill, w) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); ink(c, w); }
function half(c, x, y, rx, ry, fill, w) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, Math.PI, 0); c.closePath(); c.fillStyle = fill; c.fill(); ink(c, w); }
function rr(c, x, y, w, h, r, fill, lw) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = fill; c.fill(); ink(c, lw); }
function shadow(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(40,30,60,.22)'; c.fill(); }
function line(c, a, b, col, w) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
// a fat curve with an ink edge (tails, trunks)
function curve(c, a, q, b, col, w) { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(q[0], q[1], b[0], b[1]); c.lineCap = 'round'; if (OUT) { c.strokeStyle = INK; c.lineWidth = w + 1.6; c.stroke(); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
function label(c, text, x, y, size, col) { c.fillStyle = col; c.font = `700 ${size}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y); }

// box on tile footprint; returns face helpers L (front-left, along x) and R (front-right, along y)
function box(c, x, y, w, h, H, wall, top, base) {
  base = base || 0;
  const A = U(P(x, y + h), base), B = U(P(x + w, y + h), base), C = U(P(x + w, y), base), D = U(P(x, y), base);
  poly(c, [A, B, U(B, H), U(A, H)], wall);
  poly(c, [B, C, U(C, H), U(B, H)], shade(wall, 0.84));
  if (top) poly(c, [U(D, H), U(C, H), U(B, H), U(A, H)], top);
  return {
    L: (u, v) => { const p = P(x + u * w, y + h); return [p[0], p[1] - base - v * H]; },
    R: (u, v) => { const p = P(x + w, y + u * h); return [p[0], p[1] - base - v * H]; },
  };
}
const quad = (c, f, u0, u1, v0, v1, col, w) => poly(c, [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)], col, w);
function faceText(c, f, u, v, text, size, col, onR) {
  c.save(); const s = f(u, v); c.translate(s[0], s[1]); c.transform(1, onR ? -0.5 : 0.5, 0, 1, 0, 0);
  c.fillStyle = col; c.font = `700 ${size}px Fredoka, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0); c.restore();
}
function windowOn(c, f, u0, u1, v0, v1, frame) {
  quad(c, f, u0, u1, v0, v1, '#BFE3F5', 1.2);
  quad(c, f, u0 + (u1 - u0) * 0.15, u0 + (u1 - u0) * 0.35, v0 + (v1 - v0) * 0.55, v1 - (v1 - v0) * 0.1, 'rgba(255,255,255,.75)', 0);
  const m = f((u0 + u1) / 2, v0), n = f((u0 + u1) / 2, v1); line(c, m, n, frame || '#FFFFFF', 1.4);
}
// small flat pictograms for roof boards
function icon(c, k, x, y, col) {
  col = col || '#E24B4B';
  if (k === 'cross') { c.fillStyle = col; c.fillRect(x - 1.8, y - 5.5, 3.6, 11); c.fillRect(x - 5.5, y - 1.8, 11, 3.6); }
  if (k === 'paw' || k === 'pawcross') { ell(c, x, y + 1.8, 3.6, 3, col, 0); [[-4.2, -1.6], [-1.5, -4], [1.5, -4], [4.2, -1.6]].forEach(([dx, dy]) => circ(c, x + dx, y + dy, 1.5, col, 0)); if (k === 'pawcross') { c.fillStyle = WH; c.fillRect(x - .7, y - .2, 1.4, 4); c.fillRect(x - 2, y + 1.1, 4, 1.4); } }
  if (k === 'star') { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } poly(c, pts, col, 0.8); }
  if (k === 'mail') { rr(c, x - 6, y - 4, 12, 8, 1.5, WH, 1); c.beginPath(); c.moveTo(x - 6, y - 4); c.lineTo(x, y + 1); c.lineTo(x + 6, y - 4); c.strokeStyle = col; c.lineWidth = 1.2; c.stroke(); }
  if (k === 'book') { poly(c, [[x - 6, y - 4], [x, y - 2.5], [x, y + 4.5], [x - 6, y + 3]], col, 0.8); poly(c, [[x + 6, y - 4], [x, y - 2.5], [x, y + 4.5], [x + 6, y + 3]], WH, 0.8); }
  if (k === 'cart') { poly(c, [[x - 5, y - 3], [x + 6, y - 3], [x + 4.5, y + 2], [x - 3.5, y + 2]], col, 0.8); line(c, [x - 5, y - 3], [x - 7, y - 5], INK, 1.2); circ(c, x - 2.5, y + 4, 1.3, INK, 0); circ(c, x + 3.5, y + 4, 1.3, INK, 0); }
  if (k === 'dumbbell') { line(c, [x - 5, y], [x + 5, y], INK, 1.6); rr(c, x - 7, y - 3.5, 3, 7, 1, col, 0.8); rr(c, x + 4, y - 3.5, 3, 7, 1, col, 0.8); }
  if (k === 'film') { circ(c, x, y, 5.5, col, 0.9); [[0, -3], [3, 0], [0, 3], [-3, 0]].forEach(([dx, dy]) => circ(c, x + dx, y + dy, 1.1, WH, 0)); }
  if (k === 'cup') { rr(c, x - 4.5, y - 3, 8, 7, 2, col, 0.8); c.beginPath(); c.arc(x + 4, y, 2.4, -Math.PI / 2, Math.PI / 2); c.strokeStyle = col; c.lineWidth = 1.3; c.stroke(); line(c, [x - 2, y - 5], [x - 1, y - 7], col, 1); line(c, [x + 1, y - 5], [x + 2, y - 7], col, 1); }
  if (k === 'bolt') poly(c, [[x + 1.5, y - 6], [x - 3.5, y + 1], [x - .5, y + 1], [x - 1.5, y + 6], [x + 3.5, y - 1], [x + .5, y - 1]], col, 0.8);
}
function clockAt(c, s) { rr(c, s[0] - 9, s[1] - 16, 18, 18, 4, '#FFF0B5', 1.2); circ(c, s[0], s[1] - 7, 5.5, '#FFFFFF', 1.1); line(c, [s[0], s[1] - 7], [s[0], s[1] - 11], INK, 1.2); line(c, [s[0], s[1] - 7], [s[0] + 3, s[1] - 7], INK, 1.2); }
// pitched roof on a footprint, ridge along x
function gableRoof(c, x, y, w, h, H, R, drop, roof, wall, snow) {
  const ry = y + h / 2, e = (px, py, hh) => U(P(px, py), hh), o = .12;
  poly(c, [e(x - o, y - o, H - drop), e(x + w + o, y - o, H - drop), e(x + w + o, ry, H + R), e(x - o, ry, H + R)], shade(roof, .82));
  poly(c, [e(x + w, y, H), e(x + w, y + h, H), e(x + w, ry, H + R)], shade(wall, .9));
  const f = [e(x - o, y + h + o, H - drop), e(x + w + o, y + h + o, H - drop), e(x + w + o, ry, H + R), e(x - o, ry, H + R)];
  poly(c, f, roof);
  if (snow) { const k = .55, m = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; const a = m(f[3], f[0]), b = m(f[2], f[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 5]; poly(c, [f[3], f[2], b, [mid[0] + 10, mid[1] - 7], mid, [mid[0] - 12, mid[1] - 8], a], '#FFFFFF', 1); }
  return e;
}

// ---------- buildings ----------
const BLD = [
  { id: 'cottage', name: 'Cottage', w: 2, h: 2, H: 40, wall: '#FFE6C2', roofType: 'gable', roof: '#EE6B5E', door: '#A0603E', winL: 2, winR: 1, chimney: true },
  { id: 'cafe', name: 'Café', w: 2, h: 2, H: 44, wall: '#FFF5E6', roofType: 'flat', roof: '#EDE3D2', trim: '#4FAA7C', door: '#4FAA7C', awning: ['#4FAA7C', '#FFFFFF'], sign: 'CAFÉ', big: true, winR: 1 },
  { id: 'bakery', name: 'Bakery', w: 2, h: 2, H: 42, wall: '#FFD9C9', roofType: 'gable', roof: '#BE7C4E', door: '#8E5A3A', awning: ['#F58FAD', '#FFFFFF'], sign: 'BAKERY', big: true, winR: 1, bread: true },
  { id: 'bookshop', name: 'Bookshop', w: 2, h: 2, H: 58, wall: '#CFE1F5', roofType: 'flat', roof: '#BACCE2', trim: '#41629A', door: '#41629A', sign: 'BOOKS', floors: 2, big: true, winL: 2, winR: 1 },
  { id: 'florist', name: 'Flower shop', w: 2, h: 2, H: 42, wall: '#ECE0F8', roofType: 'flat', roof: '#DCCDEE', trim: '#9A7CCB', door: '#9A7CCB', awning: ['#9A7CCB', '#FFFFFF'], sign: 'FLOWERS', big: true, pots: true, winR: 1 },
  { id: 'school', name: 'School', w: 3, h: 2, H: 56, wall: '#FFF0B5', roofType: 'hip', roof: '#E27D5C', door: '#7A5236', floors: 2, winL: 4, winR: 2, clock: true },
  { id: 'clinic', name: 'Clinic', w: 2, h: 2, H: 52, wall: '#FFFFFF', roofType: 'flat', roof: '#E2EEF1', trim: '#58B7C4', door: '#58B7C4', floors: 2, winL: 2, winR: 1, cross: true },
  { id: 'apartments', name: 'Apartments', w: 2, h: 2, H: 96, wall: '#F7CBA3', roofType: 'flat', roof: '#E5B78F', trim: '#B5825B', door: '#7C5640', floors: 4, winL: 2, winR: 2, balcony: true, laundry: true },
  { id: 'noodles', name: 'Noodle bar', w: 2, h: 2, H: 40, wall: '#FFF3DE', roofType: 'gable', roof: '#3E4A6B', door: '#B33A3A', awning: ['#B33A3A', '#FFF3DE'], sign: 'NOODLES', big: true, winR: 1, lanterns: true },
  { id: 'townhall', name: 'Town hall', w: 3, h: 2, H: 60, wall: '#F2EEE6', roofType: 'hip', roof: '#5E8C6A', door: '#6B4C34', floors: 2, winL: 4, winR: 2, columns: true, flag: true },
  // --- town services
  { id: 'hospital', name: 'Hospital', w: 3, h: 2, H: 84, wall: '#FFFFFF', roofType: 'flat', roof: '#E2EEF1', trim: '#E2605A', door: '#58B7C4', floors: 3, winL: 4, winR: 2, sign: 'HOSPITAL', big: true, board: 'cross', heli: true },
  { id: 'police', name: 'Police station', w: 2, h: 2, H: 54, wall: '#DCE6F5', roofType: 'flat', roof: '#C6D3E8', trim: '#3D5A9A', door: '#3D5A9A', floors: 2, winL: 2, winR: 1, sign: 'POLICE', big: true, board: 'star', boardCol: '#3D5A9A', iconCol: '#F2C14E' },
  { id: 'firestation', name: 'Fire station', w: 3, h: 2, H: 60, wall: '#F3A796', roofType: 'flat', roof: '#E3C9C0', trim: '#B93A30', door: '#7A2E28', floors: 2, winL: 3, winR: 1, sign: 'FIRE', bays: 2, open: 0, veh: '#E24B4B', sideDoor: true, flag: false },
  { id: 'postoffice', name: 'Post office', w: 2, h: 2, H: 44, wall: '#FFF1DC', roofType: 'flat', roof: '#EBDCC4', trim: '#D9534A', door: '#D9534A', awning: ['#D9534A', '#FFFFFF'], sign: 'POST', big: true, winR: 1, board: 'mail', boardCol: '#D9534A', iconCol: '#D9534A' },
  { id: 'library', name: 'Library', w: 3, h: 2, H: 58, wall: '#EADFCB', roofType: 'dome', roof: '#D9CDB6', trim: '#8C7A5E', dome: '#6FA8A0', door: '#6B4C34', floors: 2, winL: 4, winR: 2, columns: true, sign: 'LIBRARY' },
  { id: 'trainstation', name: 'Train station', w: 4, h: 2, H: 46, wall: '#F5E3C8', roofType: 'gable', roof: '#5B7B9A', door: '#6B4C34', sign: 'STATION', big: true, winR: 1, clock: true, platform: true, rows: ['sidewalk', 'rail-x'] },
  { id: 'busdepot', name: 'Bus depot', w: 4, h: 2, H: 42, wall: '#E8EDF2', roofType: 'flat', roof: '#D3DBE4', trim: '#4D8BD6', door: '#4D8BD6', sign: 'BUS DEPOT', bays: 3, open: 1, veh: '#F2B23E', winR: 2 },
  // --- shops and fun
  { id: 'supermarket', name: 'Supermarket', w: 3, h: 2, H: 46, wall: '#F4F7E8', roofType: 'flat', roof: '#E0E6CF', trim: '#4FAA7C', door: '#4FAA7C', awning: ['#4FAA7C', '#F7CF5A'], sign: 'MARKET', big: true, winR: 2, board: 'cart', iconCol: '#4FAA7C' },
  { id: 'gym', name: 'Gym', w: 2, h: 2, H: 54, wall: '#E3E7F2', roofType: 'flat', roof: '#CDD3E3', trim: '#F08A3C', door: '#F08A3C', floors: 2, winL: 2, winR: 1, sign: 'GYM', big: true, board: 'dumbbell', iconCol: '#F08A3C' },
  { id: 'cinema', name: 'Cinema', w: 3, h: 2, H: 62, wall: '#5A4B86', roofType: 'flat', roof: '#4A3D70', trim: '#F2C14E', door: '#E24B4B', sign: 'CINEMA', big: true, winR: 0, marquee: true, posters: true, board: 'film', boardCol: '#FFF5D6', iconCol: '#E24B4B' },
  { id: 'bookcafe', name: 'Café-bookstore', w: 3, h: 2, H: 60, wall: '#FBEBD3', roofType: 'flat', roof: '#EAD7BA', trim: '#8C5E3C', door: '#8C5E3C', awning: ['#8C5E3C', '#FBEBD3'], sign: 'BOOK CAFÉ', floors: 2, big: true, winL: 3, winR: 2, pots: true, board: 'cup', iconCol: '#8C5E3C' },
  { id: 'petshop', name: 'Pet shop', w: 2, h: 2, H: 42, wall: '#FFF0D0', roofType: 'flat', roof: '#F0DDB5', trim: '#F2836B', door: '#F2836B', awning: ['#F2836B', '#FFFFFF'], sign: 'PETS', big: true, winR: 1, board: 'paw', iconCol: '#F2836B' },
  { id: 'vet', name: 'Vet clinic', w: 2, h: 2, H: 54, wall: '#FFFFFF', roofType: 'flat', roof: '#DDF0E6', trim: '#4FAA7C', door: '#4FAA7C', floors: 2, winL: 2, winR: 1, sign: 'VET', big: true, board: 'pawcross', iconCol: '#4FAA7C' },
  // --- seaside
  { id: 'warehouse', name: 'Harbor warehouse', w: 3, h: 2, H: 44, wall: '#8FB3C9', roofType: 'gable', roof: '#55677A', R: 16, door: '#3F566B', sign: 'HARBOR', bays: 1, open: -1, sideDoor: true, corrug: true, winR: 2 },
  { id: 'lighthouse', name: 'Lighthouse', w: 1, h: 1, sp: 'lighthouse', top: 98 },
  { id: 'beachhut', name: 'Beach hut', w: 1, h: 1, H: 26, wall: '#FFFFFF', stripes: ['#7EC8E3', '#FFFFFF'], roofType: 'gable', roof: '#F2836B', R: 13, door: '#F7CF5A', winR: 0 },
  // --- desert, mountain, farm
  { id: 'adobe', name: 'Desert adobe house', w: 2, h: 2, H: 36, wall: '#E2A46E', roofType: 'flat', roof: '#D4915A', trim: '#D18F58', door: '#3F8F9A', winL: 2, winR: 1, vigas: true },
  { id: 'cabin', name: 'Mountain log cabin', w: 2, h: 2, H: 30, wall: '#B07A4E', roofType: 'gable', roof: '#5E7A6A', R: 38, drop: 10, door: '#6B4226', winL: 2, winR: 1, logs: true, chimney: true, snow: true },
  { id: 'farm', name: 'Farmhouse with barn', w: 4, h: 2, parts: [
    { dx: 0, w: 2, h: 2, H: 38, wall: '#FFF3D6', roofType: 'gable', roof: '#8C6A4A', door: '#4E8A5C', winL: 2, winR: 1, chimney: true },
    { dx: 2, w: 2, h: 2, H: 44, wall: '#C94F3F', roofType: 'gable', roof: '#6B4A3A', R: 26, door: '#A63D30', barn: true, winR: 0 }] },
  { id: 'windmill', name: 'Windmill', w: 1, h: 1, sp: 'windmill', top: 88 },
  // --- infrastructure
  { id: 'turbine', name: 'Wind turbine', w: 1, h: 1, sp: 'turbine', top: 126 },
  { id: 'watertower', name: 'Water tower', w: 1, h: 1, sp: 'watertower', top: 82 },
  { id: 'substation', name: 'Power substation', w: 2, h: 2, sp: 'substation', top: 56 },
];
const bTop = b => b.top || (b.parts ? Math.max(...b.parts.map(bTop)) : b.H + (b.roofType === 'gable' ? (b.R || 22) + (b.clock ? 26 : 14) : b.roofType === 'hip' ? 50 : b.roofType === 'dome' ? 36 : b.board ? 34 : 22));
function building(c, b, x, y) {
  x = x || 0; y = y || 0;
  if (b.parts) return b.parts.forEach(p => building(c, p, x + p.dx, y));
  if (b.sp) return special(c, b, x, y);
  const { w, h, H } = b, floors = b.floors || 1, gT = 1 / floors, flat = b.roofType === 'flat' || b.roofType === 'dome';
  shadow(c, ...P(x + w / 2 + 0.25, y + h / 2 + 0.25), w * 30, h * 15);
  const f = box(c, x, y, w, h, H, b.wall, flat ? b.roof : null);
  if (b.stripes) for (let i = 0; i < 6; i++) { quad(c, f.L, i / 6, (i + 1) / 6, 0, 1, b.stripes[i % 2], 0.8); quad(c, f.R, i / 6, (i + 1) / 6, 0, 1, shade(b.stripes[i % 2], .86), 0.8); }
  if (b.logs) for (let i = 1; i < 6; i++) { line(c, f.L(0, i / 6), f.L(1, i / 6), 'rgba(59,47,69,.32)', 1.1); line(c, f.R(0, i / 6), f.R(1, i / 6), 'rgba(59,47,69,.32)', 1.1); }
  if (b.corrug) for (let i = 1; i < 14; i++) { line(c, f.L(i / 14, 0), f.L(i / 14, 1), 'rgba(59,47,69,.16)', 1); if (i < 9) line(c, f.R(i / 9, 0), f.R(i / 9, 1), 'rgba(59,47,69,.16)', 1); }
  // ground floor, front-left face
  if (b.barn) {
    quad(c, f.L, 0.28, 0.72, 0, 0.6, b.door, 1.2); quad(c, f.L, 0.31, 0.69, 0.03, 0.57, shade(b.door, 1.12), 0);
    [[.31, .03, .69, .57], [.31, .57, .69, .03]].forEach(([a, bb, cc, d]) => line(c, f.L(a, bb), f.L(cc, d), '#FFF3E4', 1.6)); line(c, f.L(.5, .03), f.L(.5, .57), '#FFF3E4', 1.4);
    quad(c, f.L, 0.42, 0.58, 0.72, 0.9, '#5A2A22', 1); line(c, f.L(.42, .72), f.L(.58, .72), '#FFF3E4', 1.6);
  } else if (b.bays) {
    const n = b.bays, span = (b.sideDoor ? .72 : .9) / n;
    for (let i = 0; i < n; i++) {
      const a = .05 + i * span + .012, e = a + span - .024, open = i === b.open;
      quad(c, f.L, a, e, 0, gT * .7, open ? '#4A4656' : '#D5DAE2', 1.2);
      if (open) {
        quad(c, f.L, a + .025, e - .025, 0.02, gT * .56, b.veh, 1.1); quad(c, f.L, a + .045, e - .045, gT * .28, gT * .5, '#BFE3F5', 1);
        quad(c, f.L, a + .025, e - .025, gT * .1, gT * .16, 'rgba(255,255,255,.8)', 0);
        [a + .05, e - .05].forEach(u => { const s = f.L(u, gT * .19); circ(c, s[0], s[1], 1.8, '#FFE7A3', .7); });
      } else for (const k of [.18, .34, .5]) line(c, f.L(a, gT * k), f.L(e, gT * k), 'rgba(59,47,69,.28)', 1);
    }
    if (b.sideDoor) quad(c, f.L, .83, .94, 0, gT * .58, b.door, 1.1);
  }
  else if (b.big) { windowOn(c, f.L, 0.07, 0.48, gT * 0.18, gT * 0.6); quad(c, f.L, 0.6, 0.82, 0, gT * 0.64, b.door); }
  else { const dw = w < 2 ? .16 : .08; quad(c, f.L, .5 - dw, .5 + dw, 0, gT * 0.62, b.door); if (w >= 2) { windowOn(c, f.L, 0.1, 0.28, gT * 0.28, gT * 0.6); windowOn(c, f.L, 0.72, 0.9, gT * 0.28, gT * 0.6); } }
  if (b.columns) for (const u of [0.32, 0.68]) quad(c, f.L, u - 0.02, u + 0.02, 0, gT * 0.8, '#FFFFFF', 1);
  // upper floors
  for (let k = 1; k < floors; k++) {
    const n = b.winL || 2, v0 = (k + 0.25) / floors, v1 = (k + 0.68) / floors;
    for (let i = 0; i < n; i++) { const u0 = (i + 0.22) / n, u1 = (i + 0.78) / n; windowOn(c, f.L, u0, u1, v0, v1); }
    if (b.balcony) { quad(c, f.L, 0.06, 0.94, v0 - 0.035, v0 + 0.02, b.trim, 1); if (b.laundry && k === 2) laundry(c, f.L, v0 + 0.06); }
  }
  // right face windows every floor
  const nR = b.winR == null ? 1 : b.winR;
  for (let k = 0; k < floors; k++) {
    const v0 = (k + 0.3) / floors, v1 = (k + 0.68) / floors;
    for (let i = 0; i < nR; i++) { const u0 = (i + 0.25) / nR, u1 = (i + 0.75) / nR; windowOn(c, f.R, u0, u1, v0, v1); }
  }
  if (b.posters) [['#F58FAD', .2], ['#7EC8E3', .6]].forEach(([col, u]) => { quad(c, f.R, u, u + .22, .16, .62, '#FFF5D6', 1); quad(c, f.R, u + .03, u + .19, .2, .58, col, 0); });
  // awning
  if (b.awning) {
    const v0 = gT * 0.66, v1 = gT * 0.78;
    for (let i = 0; i < 6; i++) {
      const u0 = 0.04 + i * 0.153, u1 = u0 + 0.153;
      const p = [f.L(u0, v1), f.L(u1, v1), f.L(u1, v0), f.L(u0, v0)].map(([a, bb], kk) => kk > 1 ? [a - 3, bb + 7] : [a, bb]);
      poly(c, p, b.awning[i % 2], 1);
    }
  }
  // sign
  if (b.sign) {
    const v0 = gT * 0.8, v1 = gT * 0.97, hw = Math.min(.34, .8 / w); quad(c, f.L, .5 - hw, .5 + hw, v0, v1, b.marquee ? '#FFF5D6' : (b.trim || b.door), 1.2);
    faceText(c, f.L, 0.5, (v0 + v1) / 2 + 0.01, b.sign, b.sign.length > 6 ? 7.5 : 9, b.marquee ? '#C93A2B' : '#FFFFFF');
    if (b.marquee) for (let i = 0; i <= 8; i++) for (const v of [v0 - .012, v1 + .012]) { const s = f.L(.5 - hw + i * hw / 4, v); circ(c, s[0], s[1], 1.3, '#FFE27A', .5); }
  }
  if (b.cross) { const s = f.L(0.5, gT * 0.84); rr(c, s[0] - 7, s[1] - 7, 14, 14, 3, '#FFFFFF', 1.2); icon(c, 'cross', s[0], s[1]); }
  if (b.bread) { for (let i = 0; i < 3; i++) { const s = f.L(0.15 + i * 0.11, gT * 0.27); ell(c, s[0], s[1], 4.5, 2.6, '#E2A55B', 1); } }
  if (b.lanterns) { for (const u of [0.1, 0.9]) { const s = f.L(u, gT * 0.6); line(c, U(s, 0), [s[0] - 3, s[1] + 4], INK, 1); ell(c, s[0] - 3, s[1] + 9, 3.6, 5, '#E24B4B', 1); } }
  if (b.vigas) for (let i = 0; i < 6; i++) { const s = f.L(.12 + i * .152, .84); circ(c, s[0], s[1], 1.9, '#8A5A3A', .8); }
  const e = (px, py, hh) => U(P(px, py), hh);
  // roofs
  if (flat) {
    const A = P(x, y + h), B = P(x + w, y + h), C = P(x + w, y);
    if (b.heli) { const s = e(x + w * .68, y + h / 2, H); ell(c, s[0], s[1], 15, 7.5, '#8E96A6', 1); c.beginPath(); c.ellipse(s[0], s[1], 11, 5.5, 0, 0, 7); c.strokeStyle = WH; c.lineWidth = 1.2; c.stroke(); label(c, 'H', s[0], s[1] + .5, 7, WH); }
    if (b.roofType === 'dome') { const s = e(x + w / 2, y + h / 2, H + 2); ell(c, s[0], s[1], 22, 11, shade(b.dome, .8), 1.2); half(c, s[0], s[1], 20, 22, b.dome, 1.3); c.beginPath(); c.ellipse(s[0] - 7, s[1] - 10, 3, 6, .5, 0, 7); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); line(c, [s[0], s[1] - 22], [s[0], s[1] - 29], INK, 1.3); circ(c, s[0], s[1] - 30, 2, '#F2C14E', 1); }
    poly(c, [U(A, H), U(B, H), U(B, H + 5), U(A, H + 5)], b.trim || shade(b.wall, .8), 1.2);
    poly(c, [U(B, H), U(C, H), U(C, H + 5), U(B, H + 5)], shade(b.trim || b.wall, .8), 1.2);
    if (b.id === 'apartments') { const t = U(P(x + 1.3, y + 0.6), H + 5); rr(c, t[0] - 6, t[1] - 16, 12, 16, 3, '#9EB3C2', 1.2); }
    if (b.board) { const s = f.L(b.heli ? .25 : .5, 1); [-7, 7].forEach(dx => line(c, [s[0] + dx, s[1] - 4], [s[0] + dx, s[1] - 12], '#3F4A5A', 1.6)); rr(c, s[0] - 12, s[1] - 30, 24, 20, 5, b.boardCol || WH, 1.3); icon(c, b.board, s[0], s[1] - 20, b.iconCol); }
  } else if (b.roofType === 'gable') {
    const R = b.R || 22, ry = y + h / 2;
    gableRoof(c, x, y, w, h, H, R, b.drop || 0, b.roof, b.wall, b.snow);
    if (b.chimney) { const s = e(x + w * 0.72, y + h * 0.3, H + R * 0.55); rr(c, s[0] - 4.5, s[1] - 16, 9, 18, 2, '#9A6450', 1.2); if (b.snow) rr(c, s[0] - 5.5, s[1] - 18, 11, 4, 2, WH, 1); }
    if (b.clock) clockAt(c, e(x + w / 2, ry, H + R + 4));
  } else if (b.roofType === 'hip') {
    const R = 22;
    const r0 = e(x + 0.7, y + h / 2, H + R), r1 = e(x + w - 0.7, y + h / 2, H + R);
    poly(c, [e(x - .12, y - .12, H), e(x + w + .12, y - .12, H), r1, r0], shade(b.roof, .8));
    poly(c, [e(x + w + .12, y - .12, H), e(x + w + .12, y + h + .12, H), r1], shade(b.roof, .88));
    poly(c, [e(x - .12, y + h + .12, H), e(x + w + .12, y + h + .12, H), r1, r0], b.roof);
    if (b.clock) clockAt(c, e(x + w / 2, y + h / 2, H + R + 4));
    if (b.flag) { const s = e(x + w / 2, y + h / 2, H + R); line(c, s, [s[0], s[1] - 26], INK, 1.5); poly(c, [[s[0], s[1] - 26], [s[0] + 14, s[1] - 22], [s[0], s[1] - 18]], '#F2C14E', 1); }
  }
  if (b.pots) { [0.12, 0.32].forEach((u, i) => { const s = P(x + u * w, y + h + 0.2); rr(c, s[0] - 4, s[1] - 7, 8, 7, 2, '#C9784E', 1); circ(c, s[0] - 2, s[1] - 10, 3, i ? '#F58FAD' : '#F2C14E', 1); circ(c, s[0] + 2, s[1] - 11, 3, '#B07CD6', 1); }); }
  if (b.platform) {
    box(c, x, y + h, w, .9, 5, '#CFC8BB', '#ECE4D6'); line(c, U(P(x + .05, y + h + .76), 5), U(P(x + w - .05, y + h + .76), 5), '#F2C14E', 1.8);
    const s = U(P(x + w - .5, y + h + .35), 5); rr(c, s[0] - 1.2, s[1] - 22, 2.4, 22, 1, '#3F4A5A', 0.8); rr(c, s[0] - 11, s[1] - 31, 22, 10, 2.5, '#3D5A9A', 1.1); label(c, 'PLAT 1', s[0], s[1] - 25.6, 6, WH);
    box(c, x + .5, y + h + .18, .7, .2, 4, '#C7864F', '#D99A62', 9);
  }
}
function laundry(c, f, v) {
  const a = f(0.12, v + 0.12), b = f(0.88, v + 0.12); line(c, a, b, '#FFFFFF', 1);
  ['#F58FAD', '#7EC8E3', '#FFFFFF', '#F2C14E'].forEach((col, i) => { const s = f(0.2 + i * 0.18, v + 0.115); poly(c, [[s[0] - 3, s[1]], [s[0] + 3, s[1] + 1.5], [s[0] + 3, s[1] + 8.5], [s[0] - 3, s[1] + 7]], col, 0.9); });
}
// towers and yards that are not plain boxes
function special(c, b, x, y) {
  const [cx, cy] = P(x + b.w / 2, y + b.h / 2);
  const taper = (y0, y1, w0, w1, col, lw) => poly(c, [[cx - w0, cy - y0], [cx + w0, cy - y0], [cx + w1, cy - y1], [cx - w1, cy - y1]], col, lw);
  if (b.sp === 'lighthouse') {
    shadow(c, cx + 5, cy + 2, 20, 9); ell(c, cx, cy, 16, 8, '#C9C5D3', 1.2);
    poly(c, [[cx + 5, cy - 77], [cx + 46, cy - 90], [cx + 46, cy - 62]], 'rgba(255,231,140,.4)', 0);
    const hw = t => 11 - 4.5 * t;
    taper(0, 66, 11, 6.5, WH, 1.3);
    [[.16, .36], [.56, .76]].forEach(([a, bb]) => poly(c, [[cx - hw(a), cy - 66 * a], [cx + hw(a), cy - 66 * a], [cx + hw(bb), cy - 66 * bb], [cx - hw(bb), cy - 66 * bb]], '#E2564B', 1));
    poly(c, [[cx + 2, cy], [cx + 11, cy], [cx + 6.5, cy - 66], [cx + 2, cy - 66]], 'rgba(40,30,60,.1)', 0);
    rr(c, cx - 3.2, cy - 12, 6.4, 12, 3, '#7A5236', 1.1); rr(c, cx - 2, cy - 31, 4, 6, 2, '#BFE3F5', 1); rr(c, cx - 1.8, cy - 58, 3.6, 5, 1.8, '#BFE3F5', 1);
    rr(c, cx - 10.5, cy - 70, 21, 4.5, 1.5, '#3F4A5A', 1.1); rr(c, cx - 6, cy - 82, 12, 12, 2, '#FFE7A3', 1.2); line(c, [cx - 2, cy - 82], [cx - 2, cy - 70], INK, 1); line(c, [cx + 2, cy - 82], [cx + 2, cy - 70], INK, 1);
    poly(c, [[cx - 8.5, cy - 82], [cx + 8.5, cy - 82], [cx, cy - 93]], '#E2564B', 1.2); circ(c, cx, cy - 94, 1.8, '#F2C14E', 1);
  }
  if (b.sp === 'windmill') {
    shadow(c, cx + 4, cy + 2, 18, 8); taper(0, 50, 12.5, 7.5, '#F5E9D3', 1.3);
    poly(c, [[cx + 3, cy], [cx + 12.5, cy], [cx + 7.5, cy - 50], [cx + 3, cy - 50]], 'rgba(40,30,60,.1)', 0);
    rr(c, cx - 3.5, cy - 13, 7, 13, 3.5, '#8A5A3A', 1.1); rr(c, cx - 2.2, cy - 33, 4.4, 6, 2, '#BFE3F5', 1);
    poly(c, [[cx - 9.5, cy - 50], [cx + 9.5, cy - 50], [cx, cy - 64]], '#B5563F', 1.3);
    for (let k = 0; k < 4; k++) { c.save(); c.translate(cx, cy - 51); c.rotate(Math.PI / 5 + k * Math.PI / 2); line(c, [0, 0], [31, 0], '#6B4A30', 1.8); rr(c, 7, 0, 23, 7.5, 1, '#FFFDF5', 1); for (let i = 1; i < 4; i++) line(c, [7 + i * 5.75, 0], [7 + i * 5.75, 7.5], 'rgba(107,74,48,.6)', .8); c.restore(); }
    circ(c, cx, cy - 51, 2.6, '#6B4A30', 1);
  }
  if (b.sp === 'turbine') {
    shadow(c, cx + 2, cy + 1, 9, 4); ell(c, cx, cy, 6, 3, '#C9C5D3', 1); taper(0, 90, 2.8, 1.5, '#F4F6FA', 1.1); rr(c, cx - 4, cy - 95, 11, 6, 3, '#E3E7EF', 1.1);
    for (let k = 0; k < 3; k++) { c.save(); c.translate(cx - 2, cy - 92); c.rotate(-Math.PI / 2 + .35 + k * Math.PI * 2 / 3); poly(c, [[0, -1.6], [10, -3], [33, 0], [0, 1.6]], WH, 1.1); c.restore(); }
    circ(c, cx - 2, cy - 92, 2.6, '#E24B4B', 1);
  }
  if (b.sp === 'watertower') {
    shadow(c, cx + 3, cy + 1, 17, 7);
    const L = [[-11, -2], [11, -2], [-7, 4], [7, 4]]; L.slice(0, 2).forEach(([dx, dy]) => line(c, [cx + dx, cy + dy], [cx + dx * .9, cy - 42], '#7A8796', 2.2));
    line(c, [cx - 11, cy - 2], [cx + 10, cy - 24], '#7A8796', 1.2); line(c, [cx + 11, cy - 2], [cx - 10, cy - 24], '#7A8796', 1.2);
    L.slice(2).forEach(([dx, dy]) => line(c, [cx + dx, cy + dy], [cx + dx * 1.2, cy - 40], '#5F6B7A', 2.4));
    ell(c, cx, cy - 40, 15, 5.5, '#5FA9C9', 1.2); rr(c, cx - 15, cy - 64, 30, 24, 2, '#7EC8E3', 1.3); ell(c, cx, cy - 40, 15, 5.5, '#7EC8E3', 0); c.fillStyle = 'rgba(40,30,60,.1)'; c.fillRect(cx + 5, cy - 64, 10, 26);
    line(c, [cx - 15, cy - 52], [cx + 15, cy - 52], 'rgba(59,47,69,.35)', 1.2); label(c, 'TOWN', cx - 2, cy - 57, 6.5, WH);
    half(c, cx, cy - 64, 16.5, 12, '#E27D5C', 1.3); circ(c, cx, cy - 77, 1.8, '#F2C14E', 1);
    line(c, [cx + 12, cy - 40], [cx + 12, cy], '#3F4A5A', 1); line(c, [cx + 15, cy - 40], [cx + 15, cy], '#3F4A5A', 1); for (let i = 1; i < 8; i++) line(c, [cx + 12, cy - i * 5], [cx + 15, cy - i * 5], '#3F4A5A', .9);
  }
  if (b.sp === 'substation') {
    poly(c, [P(x + .08, y + .08), P(x + 1.92, y + .08), P(x + 1.92, y + 1.92), P(x + .08, y + 1.92)], '#CFCBD6', 1);
    const fence = (a, bb) => { for (let i = 0; i <= 6; i++) { const t = i / 6, p = P(a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t); line(c, p, U(p, 13), '#7A8796', 1.3); } [5, 9, 13].forEach(hh => line(c, U(P(...a), hh), U(P(...bb), hh), 'rgba(90,100,115,.8)', .9)); };
    fence([x + .1, y + .1], [x + 1.9, y + .1]); fence([x + .1, y + .1], [x + .1, y + 1.9]);
    const hut = box(c, x + .3, y + .35, .6, .5, 22, '#F2EEE6', '#B9C2CE'); quad(c, hut.L, .35, .65, 0, .6, '#4D8BD6', 1);
    const pole = (px, py, hh) => { const s = P(px, py); line(c, s, U(s, hh), '#6B4A30', 2.4); line(c, [s[0] - 9, s[1] - hh + 5], [s[0] + 9, s[1] - hh + 1], '#6B4A30', 2); [-8, 0, 8].forEach(dx => circ(c, s[0] + dx, s[1] - hh + 1 - dx * .22, 1.6, '#BFE3F5', .7)); return [s[0], s[1] - hh]; };
    const p1 = pole(x + 1.5, y + .45, 50);
    [[x + 1.1, y + 1.05, 20, '#8FA3B5'], [x + .35, y + 1.2, 16, '#9DB5A8']].forEach(([px, py, hh, col]) => {
      const t = box(c, px, py, .5, .45, hh, col, shade(col, 1.15)); for (let i = 1; i < 5; i++) line(c, t.L(i / 5, .1), t.L(i / 5, .9), 'rgba(59,47,69,.3)', 1);
      [.3, .7].forEach(u => { const s = U(P(px + u * .5, py + .22), hh); line(c, s, U(s, 7), '#E9E4DA', 2.2); circ(c, s[0], s[1] - 8, 1.6, '#BFE3F5', .7); c.beginPath(); c.moveTo(s[0], s[1] - 8); c.quadraticCurveTo((s[0] + p1[0]) / 2, s[1] - 8, p1[0], p1[1] + 3); c.strokeStyle = 'rgba(59,47,69,.6)'; c.lineWidth = .8; c.stroke(); });
    });
    fence([x + .1, y + 1.9], [x + 1.9, y + 1.9]); fence([x + 1.9, y + .1], [x + 1.9, y + 1.9]);
    const s = U(P(x + 1, y + 1.9), 8); poly(c, [[s[0], s[1] - 8], [s[0] + 8, s[1] + 5], [s[0] - 8, s[1] + 5]], '#F7CF3A', 1.1); icon(c, 'bolt', s[0], s[1] + .5, INK);
  }
}

// ---------- ground tiles ----------
const tileD = (x, y) => [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)];
const GRD = [
  { id: 'grass', name: 'Grass' }, { id: 'meadow', name: 'Grass with flowers' }, { id: 'sidewalk', name: 'Sidewalk' },
  { id: 'road-x', name: 'Road, along' }, { id: 'road-y', name: 'Road, across' }, { id: 'crosswalk', name: 'Crosswalk' },
  { id: 'junction', name: 'Road junction' }, { id: 'manhole', name: 'Road with manhole' }, { id: 'plaza', name: 'Brick plaza' },
  { id: 'dirt', name: 'Dirt lot' }, { id: 'water', name: 'Pond water' }, { id: 'path', name: 'Garden path' },
  { id: 'sand', name: 'Sand' }, { id: 'beach', name: 'Beach edge' }, { id: 'shallow', name: 'Shallow water' }, { id: 'deep', name: 'Deep water' },
  { id: 'boardwalk', name: 'Boardwalk / pier' }, { id: 'bridge', name: 'Bridge' },
  { id: 'desert', name: 'Desert with cactus' }, { id: 'snow', name: 'Snow' }, { id: 'rock', name: 'Rocky mountain' }, { id: 'forest', name: 'Forest floor' },
  { id: 'farmland', name: 'Farmland rows' }, { id: 'wheat', name: 'Wheat field' },
  { id: 'rail-x', name: 'Rail track, along' }, { id: 'rail-y', name: 'Rail track, across' },
];
const TBASE = { grass: '#A3DA7E', meadow: '#A3DA7E', sidewalk: '#ECE4D6', plaza: '#F2D3A0', dirt: '#CFA470', water: '#86CDEA', path: '#A3DA7E',
  sand: '#F3E2B3', beach: '#F3E2B3', shallow: '#9ADDEA', deep: '#4FA3D1', boardwalk: '#D2A56E', bridge: '#86CDEA', desert: '#EBCB8E', snow: '#F4F8FC',
  rock: '#B4B0BE', forest: '#86C36E', farmland: '#B98A5A', wheat: '#E9C766', 'rail-x': '#B9B2A6', 'rail-y': '#B9B2A6' };
function wave(c, p, col, w) { c.beginPath(); c.moveTo(p[0] - 7, p[1]); c.quadraticCurveTo(p[0] - 3.5, p[1] - 2.5, p[0], p[1]); c.quadraticCurveTo(p[0] + 3.5, p[1] + 2.5, p[0] + 7, p[1]); c.strokeStyle = col; c.lineWidth = w || 1.3; c.lineCap = 'round'; c.stroke(); }
function tile(c, kind, x, y) {
  x = x || 0; y = y || 0; const d = tileD(x, y), mid = P(x + .5, y + .5);
  const base = TBASE[kind] || '#6E7484';
  path(c, d); c.fillStyle = base; c.fill(); if (OUT) { c.lineWidth = 0.8; c.strokeStyle = 'rgba(59,47,69,.22)'; c.stroke(); }
  const at = (u, v) => P(x + u, y + v);
  if (kind === 'grass' || kind === 'meadow') { [[.25, .3], [.7, .45], [.4, .75]].forEach(([u, v]) => { const p = at(u, v); line(c, [p[0] - 2, p[1]], [p[0] - 3, p[1] - 4], '#7CBF5A', 1.2); line(c, [p[0] + 1, p[1]], [p[0] + 2, p[1] - 4], '#7CBF5A', 1.2); }); }
  if (kind === 'meadow') { [[.3, .55, '#FFFFFF'], [.6, .25, '#F2C14E'], [.75, .7, '#F58FAD'], [.2, .2, '#F58FAD'], [.5, .85, '#FFFFFF']].forEach(([u, v, col]) => { const p = at(u, v); circ(c, p[0], p[1] - 1, 2, col, 0.7); }); }
  if (kind === 'sidewalk') { line(c, at(.5, 0), at(.5, 1), 'rgba(59,47,69,.18)', 1); line(c, at(0, .5), at(1, .5), 'rgba(59,47,69,.18)', 1); }
  if (kind === 'road-x' || kind === 'manhole') { c.setLineDash([7, 7]); line(c, at(0, .5), at(1, .5), '#FFF4C2', 2); c.setLineDash([]); }
  if (kind === 'road-y') { c.setLineDash([7, 7]); line(c, at(.5, 0), at(.5, 1), '#FFF4C2', 2); c.setLineDash([]); }
  if (kind === 'crosswalk') { for (let i = 0; i < 5; i++) { const u0 = .08 + i * .18; poly(c, [at(u0, .1), at(u0 + .09, .1), at(u0 + .09, .9), at(u0, .9)], '#FFFFFF', 0); } }
  if (kind === 'junction') { line(c, at(.15, .15), at(.85, .15), 'rgba(255,255,255,.55)', 1.5); line(c, at(.85, .15), at(.85, .85), 'rgba(255,255,255,.55)', 1.5); }
  if (kind === 'manhole') { ell(c, mid[0] + 10, mid[1] + 3, 7, 3.5, '#4E5361', 1); line(c, [mid[0] + 5, mid[1] + 3], [mid[0] + 15, mid[1] + 3], '#7C8293', 1); }
  if (kind === 'plaza') { for (let i = 1; i < 4; i++) line(c, at(0, i / 4), at(1, i / 4), 'rgba(160,100,60,.35)', 1); for (let i = 0; i < 4; i++) { const o = i % 2 ? .25 : .5; line(c, at(o, i / 4), at(o, (i + 1) / 4), 'rgba(160,100,60,.35)', 1); } }
  if (kind === 'dirt') { [[.3, .4], [.65, .3], [.55, .7], [.2, .75]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 2.4, 1.3, '#A9804F', 0); }); }
  if (kind === 'water') [[.35, .4], [.6, .65]].forEach(([u, v]) => wave(c, at(u, v), '#FFFFFF'));
  if (kind === 'path') { poly(c, [at(.3, 0), at(.7, 0), at(.7, 1), at(.3, 1)], '#E9D7B4', 0); [[.5, .25], [.5, .7]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 4, 2, '#D9C39A', 0.8); }); }
  // --- seaside
  const speck = (pts, col) => pts.forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 1.6, .9, col, 0); });
  if (kind === 'sand' || kind === 'beach') speck([[.25, .25], [.6, .2], [.8, .4], [.4, .42]], '#DCC68C');
  if (kind === 'sand') { speck([[.3, .7], [.7, .75]], '#DCC68C'); const p = at(.62, .58); half(c, p[0], p[1], 3, 2.6, '#F7B5CB', .8); }
  if (kind === 'beach') { poly(c, [at(0, .56), at(1, .56), at(1, 1), at(0, 1)], '#9ADDEA', 0); line(c, at(.02, .56), at(.98, .56), '#FFFFFF', 2.6); line(c, at(.1, .72), at(.5, .72), 'rgba(255,255,255,.7)', 1.2); line(c, at(.6, .86), at(.9, .86), 'rgba(255,255,255,.7)', 1.2); }
  if (kind === 'shallow') { [[.3, .35], [.65, .6]].forEach(([u, v]) => wave(c, at(u, v), '#FFFFFF')); speck([[.7, .25], [.3, .75]], '#C4EEF3'); }
  if (kind === 'deep') [[.3, .3], [.62, .5], [.35, .75]].forEach(([u, v]) => wave(c, at(u, v), '#A9DBF2', 1.5));
  if (kind === 'boardwalk') { for (let i = 1; i < 6; i++) line(c, at(i / 6, 0), at(i / 6, 1), 'rgba(110,70,40,.5)', 1); [[.08, .2], [.08, .8], [.92, .2], [.92, .8]].forEach(([u, v]) => { const p = at(u, v); circ(c, p[0], p[1], .9, '#8A5A3A', 0); }); }
  if (kind === 'bridge') {
    [[.5, .08], [.5, .93]].forEach(([u, v]) => wave(c, at(u, v), '#FFFFFF', 1));
    const e = (u, v, hh) => U(at(u, v), hh);
    poly(c, [e(0, .8, 0), e(1, .8, 0), e(1, .8, 5), e(0, .8, 5)], '#A9794A', 1); poly(c, [e(0, .2, 5), e(1, .2, 5), e(1, .8, 5), e(0, .8, 5)], '#D2A56E', 1.1);
    for (let i = 1; i < 6; i++) line(c, e(i / 6, .2, 5), e(i / 6, .8, 5), 'rgba(110,70,40,.5)', 1);
    [.2, .8].forEach(v => { line(c, e(0, v, 14), e(1, v, 14), '#8A5A3A', 2); [0, .5, 1].forEach(u => line(c, e(u, v, 5), e(u, v, 14), '#8A5A3A', 2)); });
  }
  // --- desert, mountain, forest, farm
  if (kind === 'desert') {
    [[.3, .3], [.6, .75]].forEach(([u, v]) => wave(c, at(u, v), '#D9B372', 1.2)); speck([[.75, .3], [.2, .6]], '#D2AC6B');
    const p = at(.6, .45); rr(c, p[0] - 2.2, p[1] - 11, 4.4, 11, 2.2, '#5DAE52', 1); rr(c, p[0] - 6.5, p[1] - 8, 3, 5, 1.5, '#5DAE52', .9); rr(c, p[0] - 6.5, p[1] - 5, 5.5, 2.4, 1.2, '#5DAE52', 0); circ(c, p[0], p[1] - 11.5, 1.4, '#F58FAD', .6);
  }
  if (kind === 'snow') { [[.3, .35], [.65, .6]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 7, 2.6, '#DCE8F4', 0); }); [[.6, .25], [.25, .7], [.8, .75]].forEach(([u, v]) => { const p = at(u, v); line(c, [p[0] - 1.6, p[1]], [p[0] + 1.6, p[1]], '#FFFFFF', 1); line(c, [p[0], p[1] - 1.6], [p[0], p[1] + 1.6], '#FFFFFF', 1); }); }
  if (kind === 'rock') {
    line(c, at(.15, .3), at(.45, .45), 'rgba(59,47,69,.3)', 1); line(c, at(.45, .45), at(.4, .8), 'rgba(59,47,69,.3)', 1); line(c, at(.45, .45), at(.8, .35), 'rgba(59,47,69,.3)', 1);
    const p = at(.62, .62); poly(c, [[p[0] - 9, p[1] + 2], [p[0] - 5, p[1] - 9], [p[0] + 1, p[1] - 13], [p[0] + 7, p[1] - 5], [p[0] + 9, p[1] + 2]], '#9D99A8', 1.1); poly(c, [[p[0] - 3, p[1] - 10.5], [p[0] + 1, p[1] - 13], [p[0] + 4, p[1] - 9], [p[0] + 1, p[1] - 8]], '#FFFFFF', 0);
    const q = at(.25, .6); poly(c, [[q[0] - 4, q[1] + 1], [q[0] - 1, q[1] - 5], [q[0] + 4, q[1] + 1]], '#C9C5D3', 1);
  }
  if (kind === 'forest') {
    [[.2, .3, '#6FAE5A'], [.7, .25, '#6FAE5A'], [.5, .8, '#6FAE5A']].forEach(([u, v, col]) => { const p = at(u, v); line(c, [p[0] - 2, p[1]], [p[0] - 3.5, p[1] - 4.5], col, 1.3); line(c, [p[0], p[1]], [p[0], p[1] - 5.5], col, 1.3); line(c, [p[0] + 2, p[1]], [p[0] + 3.5, p[1] - 4.5], col, 1.3); });
    [[.4, .4, '#E8743B'], [.75, .6, '#C9784E'], [.25, .7, '#F2B23E'], [.55, .22, '#C9784E']].forEach(([u, v, col]) => { const p = at(u, v); ellR(c, p[0], p[1], 2.2, 1.1, .5, col, 0); });
    const p = at(.62, .5); rr(c, p[0] - 1, p[1] - 3.5, 2, 3.5, .8, '#FFF3E4', .6); half(c, p[0], p[1] - 3, 3.2, 2.8, '#E24B4B', .8);
  }
  if (kind === 'farmland') { for (let i = 0; i < 5; i++) { const v = .1 + i * .2; line(c, at(.04, v), at(.96, v), '#96693F', 2.4); [.2, .5, .8].forEach(u => { const p = at(u, v); line(c, p, [p[0] - 1.5, p[1] - 3.5], '#5DAE52', 1.3); line(c, p, [p[0] + 1.5, p[1] - 3.5], '#5DAE52', 1.3); }); } }
  if (kind === 'wheat') { for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const p = at(.12 + i * .19 + (j % 2) * .05, .1 + j * .2); line(c, p, [p[0] + .5, p[1] - 7], '#C99A2E', 1.2); ellR(c, p[0] + .8, p[1] - 8.5, 1.3, 2.6, .2, '#F2D36B', .6); } }
  if (kind === 'rail-x' || kind === 'rail-y') {
    const a = kind === 'rail-x' ? (u, v) => at(u, v) : (u, v) => at(v, u);
    for (let i = 0; i < 6; i++) line(c, a((i + .5) / 6, .24), a((i + .5) / 6, .76), '#8A5A3A', 3.2);
    [.36, .64].forEach(v => { line(c, a(0, v), a(1, v), '#4E5361', 2.6); line(c, a(0, v), a(1, v), '#C9CED8', 1.1); });
  }
}

// ---------- nature ----------
const NAT = [
  { id: 'tree-round', name: 'Round tree', h: 60 }, { id: 'tree-pine', name: 'Pine tree', h: 66 }, { id: 'tree-blossom', name: 'Blossom tree', h: 60 },
  { id: 'tree-maple', name: 'Autumn maple', h: 60 }, { id: 'tree-snowpine', name: 'Snowy pine', h: 66, g: 'snow' }, { id: 'palm', name: 'Palm tree', h: 64, g: 'sand' },
  { id: 'bush', name: 'Bush', h: 22 }, { id: 'hedge', name: 'Hedge', h: 22 }, { id: 'flowerbed', name: 'Flower bed', h: 20 },
  { id: 'potted', name: 'Potted plant', h: 26 }, { id: 'rock', name: 'Rocks', h: 16 }, { id: 'lilypads', name: 'Lily pads', h: 6, g: 'water' },
  { id: 'cactus', name: 'Cactus', h: 40, g: 'sand' }, { id: 'bamboo', name: 'Bamboo', h: 56 }, { id: 'mushrooms', name: 'Mushrooms', h: 16, g: 'forest' }, { id: 'reeds', name: 'Reeds', h: 30, g: 'shallow' },
];
function puff(c, x, y, r, col, hi) { circ(c, x, y, r, col); if (hi) circ(c, x - r * .35, y - r * .35, r * .28, 'rgba(255,255,255,.35)', 0); }
function nature(c, kind, x, y) {
  x = x || 0; y = y || 0; const [cx, cy] = P(x + .5, y + .5);
  if (kind.startsWith('tree')) {
    shadow(c, cx + 4, cy + 1, 17, 7); rr(c, cx - 3, cy - 22, 6, 23, 2, '#8A5A3A', 1.2);
    if (kind === 'tree-round') { puff(c, cx - 7, cy - 30, 11, '#5DAE52'); puff(c, cx + 7, cy - 31, 11, '#5DAE52'); puff(c, cx, cy - 41, 14, '#6CC05F', true); }
    if (kind === 'tree-pine' || kind === 'tree-snowpine') { poly(c, [[cx, cy - 66], [cx - 13, cy - 40], [cx + 13, cy - 40]], '#3E8E58'); poly(c, [[cx, cy - 52], [cx - 17, cy - 24], [cx + 17, cy - 24]], '#46A064'); }
    if (kind === 'tree-snowpine') { poly(c, [[cx, cy - 66], [cx - 7, cy - 52], [cx - 3, cy - 54], [cx, cy - 50], [cx + 4, cy - 54], [cx + 7, cy - 52]], '#FFFFFF', 1); poly(c, [[cx - 7, cy - 40.5], [cx - 12, cy - 32], [cx - 6, cy - 35], [cx - 1, cy - 31], [cx + 5, cy - 35], [cx + 12, cy - 32], [cx + 7, cy - 40.5]], '#FFFFFF', 1); }
    if (kind === 'tree-blossom') { puff(c, cx - 8, cy - 31, 11, '#F7A8C4'); puff(c, cx + 8, cy - 32, 11, '#F7A8C4'); puff(c, cx, cy - 42, 14, '#FBC0D5', true); [[-5, -36], [6, -44], [2, -30]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.6, '#FFFFFF', 0)); }
    if (kind === 'tree-maple') { puff(c, cx - 8, cy - 31, 11, '#E8743B'); puff(c, cx + 8, cy - 32, 11, '#E2564B'); puff(c, cx, cy - 42, 14, '#F2A03D', true); [[-12, -8, '#E8743B'], [10, -3, '#F2A03D'], [14, -14, '#E2564B']].forEach(([dx, dy, col]) => ellR(c, cx + dx, cy + dy, 2.4, 1.4, .6, col, .6)); }
  }
  if (kind === 'palm') {
    shadow(c, cx + 5, cy + 1, 15, 6); curve(c, [cx - 2, cy], [cx - 5, cy - 26], [cx + 4, cy - 46], '#B58350', 5);
    [[-2.6, -12], [-3, -24], [-.6, -35]].forEach(([dx, dy]) => line(c, [cx + dx - 2.2, cy + dy], [cx + dx + 2.4, cy + dy - .8], 'rgba(59,47,69,.35)', 1));
    const t = [cx + 4, cy - 47];
    [[-2.45, 25, '#3E9A58'], [-.7, 25, '#3E9A58'], [-1.95, 24, '#4FB869'], [-1.2, 24, '#4FB869'], [-2.95, 23, '#4FB869'], [-.2, 23, '#4FB869']].forEach(([a, len, col]) => {
      const e = [t[0] + Math.cos(a) * len, t[1] + Math.sin(a) * len * .7 + 9], q = [t[0] + Math.cos(a) * len * .6, t[1] + Math.sin(a) * len * .9 - 6];
      c.beginPath(); c.moveTo(t[0], t[1]); c.quadraticCurveTo(q[0], q[1] - 7, e[0], e[1]); c.quadraticCurveTo(q[0], q[1] + 7, t[0], t[1]); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.1);
    });
    circ(c, t[0] - 2, t[1] + 2, 2.4, '#8A5A3A', .9); circ(c, t[0] + 2.5, t[1] + 2.5, 2.4, '#8A5A3A', .9);
  }
  if (kind === 'cactus') {
    shadow(c, cx + 2, cy + 1, 11, 4.5); rr(c, cx - 12.5, cy - 25, 5.5, 11, 2.7, '#4FA85A', 1.1); rr(c, cx - 12.5, cy - 18.5, 10, 4.6, 2.3, '#4FA85A', 1.1);
    rr(c, cx + 7, cy - 30, 5.5, 11, 2.7, '#4FA85A', 1.1); rr(c, cx + 2, cy - 23.5, 10.5, 4.6, 2.3, '#4FA85A', 1.1);
    rr(c, cx - 4.5, cy - 36, 9, 36, 4.5, '#5DB868', 1.2); [-26, -18, -10].forEach(dy => { line(c, [cx - 1.5, cy + dy], [cx - 1.5, cy + dy + 3], 'rgba(255,255,255,.6)', 1); line(c, [cx + 2, cy + dy - 3], [cx + 2, cy + dy], 'rgba(255,255,255,.6)', 1); });
    circ(c, cx, cy - 37, 2.4, '#F58FAD', .9); circ(c, cx + 9.8, cy - 31, 1.6, '#F2C14E', .7);
  }
  if (kind === 'bamboo') {
    shadow(c, cx + 2, cy + 1, 13, 5);
    [[-7, 46, '#7CC46A'], [0, 54, '#6BB85C'], [7, 42, '#7CC46A']].forEach(([dx, hh, col]) => { rr(c, cx + dx - 1.8, cy - hh, 3.6, hh, 1.5, col, 1); for (let k = 10; k < hh; k += 10) line(c, [cx + dx - 1.8, cy - k], [cx + dx + 1.8, cy - k], 'rgba(59,47,69,.45)', 1); });
    [[-7, -44, -.7], [-9, -34, -1], [0, -52, .7], [3, -40, .9], [7, -40, -.6], [9, -30, .8], [-2, -28, -.9]].forEach(([dx, dy, r]) => ellR(c, cx + dx + Math.sign(r) * 4, cy + dy, 5.5, 1.9, r, '#4FA85A', .8));
  }
  if (kind === 'mushrooms') { shadow(c, cx, cy + 1, 12, 4); [[-7, 0, 1], [3, 2, 1.25], [10, -2, .8]].forEach(([dx, dy, s], i) => { rr(c, cx + dx - 1.8 * s, cy + dy - 7 * s, 3.6 * s, 7 * s, 1.4, '#FFF3E4', 1); half(c, cx + dx, cy + dy - 6 * s, 6 * s, 5.5 * s, i === 2 ? '#F2A03D' : '#E24B4B', 1.1); circ(c, cx + dx - 2 * s, cy + dy - 8.4 * s, 1 * s, WH, 0); circ(c, cx + dx + 2.4 * s, cy + dy - 7.6 * s, .8 * s, WH, 0); }); }
  if (kind === 'reeds') { [[-9, 24, -2], [-4, 30, 1], [2, 22, 2], [7, 28, -1], [11, 18, 2]].forEach(([dx, hh, lean], i) => { line(c, [cx + dx, cy + 2], [cx + dx + lean, cy - hh], '#5DAE52', 1.6); if (i % 2 === 1 || i === 0) rr(c, cx + dx + lean - 1.7, cy - hh - 3, 3.4, 8, 1.7, '#8A5A3A', .9); }); wave(c, [cx, cy + 5], '#FFFFFF', 1.1); }
  if (kind === 'bush') { shadow(c, cx, cy + 1, 13, 6); puff(c, cx - 6, cy - 7, 8, '#5DAE52'); puff(c, cx + 6, cy - 7, 8, '#5DAE52'); puff(c, cx, cy - 12, 9, '#6CC05F', true); }
  if (kind === 'hedge') { box(c, x + .1, y + .3, .8, .4, 16, '#5AAE55', '#6CC05F'); }
  if (kind === 'flowerbed') { box(c, x + .15, y + .15, .7, .7, 6, '#B97A52', '#7A5236'); [[.3, .3, '#F58FAD'], [.6, .3, '#F2C14E'], [.35, .65, '#FFFFFF'], [.65, .62, '#B07CD6'], [.5, .48, '#F58FAD']].forEach(([u, v, col]) => { const p = U(P(x + u, y + v), 9); line(c, [p[0], p[1] + 4], p, '#4E9A47', 1.2); circ(c, p[0], p[1], 2.8, col, 0.9); }); }
  if (kind === 'potted') { shadow(c, cx, cy, 8, 4); poly(c, [[cx - 6, cy - 12], [cx + 6, cy - 12], [cx + 4.5, cy], [cx - 4.5, cy]], '#D7834F'); [[-4, -20], [4, -21], [0, -26]].forEach(([dx, dy]) => ell(c, cx + dx, cy + dy, 4, 6.5, '#5DAE52', 1)); }
  if (kind === 'rock') { shadow(c, cx, cy, 13, 5); poly(c, [[cx - 12, cy], [cx - 9, cy - 9], [cx - 1, cy - 12], [cx + 4, cy - 5], [cx + 3, cy]], '#B4B0BE'); poly(c, [[cx + 2, cy + 1], [cx + 5, cy - 6], [cx + 11, cy - 5], [cx + 13, cy + 1]], '#9D99A8'); }
  if (kind === 'lilypads') { tile(c, 'water', x, y); [[-10, -2], [8, 4], [2, -6]].forEach(([dx, dy], i) => { ell(c, cx + dx, cy + dy, 6, 3, '#6CC05F', 1); if (i === 0) circ(c, cx + dx + 1, cy + dy - 2, 2.2, '#F7A8C4', .8); }); }
}

// ---------- street objects ----------
const PRP = [
  { id: 'streetlight', name: 'Streetlight', h: 44 }, { id: 'bench', name: 'Bench', h: 16 }, { id: 'benchcat', name: 'Bench with cat', h: 24 }, { id: 'recycling', name: 'Recycling bins', h: 18 },
  { id: 'postbox', name: 'Post box', h: 22 }, { id: 'hydrant', name: 'Fire hydrant', h: 14 }, { id: 'vending', name: 'Vending machine', h: 34 },
  { id: 'atm', name: 'ATM', h: 32 }, { id: 'phonebooth', name: 'Phone booth', h: 44 }, { id: 'ticket', name: 'Ticket machine', h: 32 },
  { id: 'busstop', name: 'Bus stop', h: 40 }, { id: 'bikerack', name: 'Bike rack', h: 12 }, { id: 'bike', name: 'Parked bike', h: 16 },
  { id: 'scooter', name: 'Scooter', h: 20 }, { id: 'cone', name: 'Traffic cone', h: 12 }, { id: 'sandwich', name: 'Sandwich board', h: 18 }, { id: 'signpost', name: 'Signpost', h: 36 },
  { id: 'cafetable', name: 'Café table', h: 18 }, { id: 'fruitstand', name: 'Fruit stand', h: 34 }, { id: 'icecream', name: 'Ice cream cart', h: 40 }, { id: 'foodtruck', name: 'Food truck', h: 40, w: 2 },
  { id: 'noticeboard', name: 'Notice board', h: 34 }, { id: 'fountain', name: 'Fountain', h: 26 }, { id: 'swing', name: 'Swing set', h: 34, g: 'grass' }, { id: 'slide', name: 'Slide', h: 30, g: 'grass' },
  { id: 'forsale', name: 'For sale sign', h: 30, g: 'dirt' },
  { id: 'petbowl', name: 'Pet bowl', h: 8 }, { id: 'doghouse', name: 'Doghouse', h: 30, g: 'grass' }, { id: 'birdhouse', name: 'Bird house', h: 42, g: 'grass' },
  { id: 'beachumbrella', name: 'Beach umbrella', h: 42, g: 'sand' }, { id: 'deckchair', name: 'Deckchair', h: 20, g: 'sand' }, { id: 'lifeguard', name: 'Lifeguard tower', h: 56, g: 'sand' },
  { id: 'boat', name: 'Boat', h: 34, g: 'shallow' }, { id: 'buoy', name: 'Buoy', h: 24, g: 'deep' }, { id: 'crate', name: 'Crate', h: 18, g: 'boardwalk' }, { id: 'barrel', name: 'Barrel', h: 20, g: 'boardwalk' },
  { id: 'haybale', name: 'Hay bale', h: 18, g: 'grass' }, { id: 'scarecrow', name: 'Scarecrow', h: 46, g: 'farmland' }, { id: 'campfire', name: 'Campfire', h: 20, g: 'forest' }, { id: 'tent', name: 'Tent', h: 30, g: 'forest' },
];
function prop(c, kind, x, y) {
  x = x || 0; y = y || 0; const [cx, cy] = P(x + .5, y + .5);
  switch (kind) {
    case 'streetlight': shadow(c, cx, cy, 6, 3); rr(c, cx - 2, cy - 40, 4, 40, 2, '#3F4A5A', 1); circ(c, cx, cy - 43, 5.5, '#FFE7A3', 1.2); rr(c, cx - 6, cy - 50, 12, 4, 2, '#3F4A5A', 1); break;
    case 'bench': case 'benchcat': shadow(c, cx, cy + 1, 15, 5); box(c, x + .15, y + .4, .7, .22, 3, '#8A5A3A', null, 6); box(c, x + .15, y + .38, .7, .08, 9, '#C7864F', '#D99A62', 9); box(c, x + .15, y + .3, .7, .1, 2, '#C7864F', '#D99A62', 9);
      if (kind === 'benchcat') { c.save(); c.translate(cx - 2, cy - 9); c.scale(.8, .8); cat(c, 0, 0, '#F2A049', '#3B2F45', true); c.restore(); } break;
    case 'recycling': shadow(c, cx, cy + 2, 18, 6); ['#4FAA7C', '#4D8BD6', '#F2B23E'].forEach((col, i) => { const f = box(c, x + .12 + i * .26, y + .35, .22, .3, 15, col, shade(col, 1.15)); const s = f.L(.5, .55); circ(c, s[0], s[1], 2.4, '#FFFFFF', 0); }); break;
    case 'postbox': shadow(c, cx, cy, 7, 3); rr(c, cx - 1.5, cy - 8, 3, 8, 1, '#3F4A5A', 1); rr(c, cx - 7, cy - 24, 14, 17, 6, '#E24B4B', 1.3); rr(c, cx - 4, cy - 19, 8, 2, 1, '#3B2F45', 0); break;
    case 'hydrant': shadow(c, cx, cy, 6, 3); rr(c, cx - 4.5, cy - 13, 9, 13, 3, '#E24B4B', 1.2); circ(c, cx, cy - 14, 4.5, '#E24B4B', 1.2); rr(c, cx - 7, cy - 9, 14, 3.5, 1.5, '#C53B3B', 1); break;
    case 'vending': { const f = box(c, x + .2, y + .3, .6, .4, 34, '#4D8BD6', '#3D74B8'); quad(c, f.L, .1, .62, .45, .9, '#DFF2FF', 1); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const s = f.L(.18 + i * .16, .55 + j * .17); circ(c, s[0], s[1], 2, ['#F58FAD', '#F2C14E', '#4FAA7C'][i], .6); } quad(c, f.L, .72, .9, .5, .7, '#2E5C93', 1); break; }
    case 'atm': { const f = box(c, x + .28, y + .32, .44, .36, 30, '#4FAA7C', '#3F9069'); quad(c, f.L, .16, .84, .5, .82, '#DFF2FF', 1); quad(c, f.L, .2, .6, .24, .42, '#E9E4DA', .9); quad(c, f.L, .68, .82, .3, .36, '#2A2433', 0); faceText(c, f.L, .5, .91, 'ATM', 5.5, WH); break; }
    case 'ticket': { const f = box(c, x + .28, y + .34, .44, .32, 30, '#F2B23E', '#D99A2E'); quad(c, f.L, .14, .86, .52, .84, '#DFF2FF', 1); quad(c, f.L, .2, .5, .28, .42, '#3D5A9A', .8); quad(c, f.L, .6, .82, .14, .2, '#2A2433', 0); const s = f.L(.72, .36); circ(c, s[0], s[1], 1.6, '#E24B4B', .6); faceText(c, f.L, .5, .92, 'TICKETS', 4.4, '#4A3516'); break; }
    case 'phonebooth': { const f = box(c, x + .27, y + .27, .46, .46, 40, '#E24B4B', '#C53B3B'); for (const g of [f.L, f.R]) { quad(c, g, .16, .84, .12, .78, '#BFE3F5', 1); line(c, g(.5, .12), g(.5, .78), '#E24B4B', 1.4); line(c, g(.16, .45), g(.84, .45), '#E24B4B', 1.4); } quad(c, f.L, .14, .86, .83, .96, WH, .9); faceText(c, f.L, .5, .895, 'TEL', 4.6, '#C53B3B'); break; }
    case 'busstop': shadow(c, cx, cy, 12, 5); box(c, x + .1, y + .3, .8, .12, 4, '#7A8796', null, 0); rr(c, cx + 12, cy - 38, 3, 38, 1.5, '#3F4A5A', 1); circ(c, cx + 13.5, cy - 40, 7, '#4D8BD6', 1.2); label(c, 'BUS', cx + 13.5, cy - 40, 8, WH); box(c, x + .1, y + .35, .7, .3, 7, '#C7864F', '#D99A62', 7); break;
    case 'bikerack': shadow(c, cx, cy, 14, 4); [0.25, 0.5, 0.75].forEach(u => { const a = P(x + u, y + .35), b = P(x + u, y + .65); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0], a[1] - 10); c.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - 16, b[0], b[1] - 10); c.lineTo(b[0], b[1]); c.strokeStyle = '#7A8796'; c.lineWidth = 2.2; c.stroke(); }); break;
    case 'bike': bike(c, cx, cy, '#F58FAD'); break;
    case 'scooter': shadow(c, cx, cy, 12, 4); circ(c, cx - 9, cy - 3, 3.5, '#3B2F45', 1); circ(c, cx + 9, cy - 3, 3.5, '#3B2F45', 1); rr(c, cx - 10, cy - 7, 18, 3, 1.5, '#7EC8E3', 1); line(c, [cx + 8, cy - 6], [cx + 6, cy - 20], '#7EC8E3', 2.2); line(c, [cx + 2, cy - 20], [cx + 10, cy - 20], '#3B2F45', 2); break;
    case 'cone': shadow(c, cx, cy, 7, 3); poly(c, [[cx - 7, cy], [cx + 7, cy], [cx + 7, cy - 2], [cx - 7, cy - 2]], '#F08A3C', 1); poly(c, [[cx - 4.5, cy - 2], [cx + 4.5, cy - 2], [cx + 1.2, cy - 14], [cx - 1.2, cy - 14]], '#F08A3C', 1.1); poly(c, [[cx - 3.4, cy - 6], [cx + 3.4, cy - 6], [cx + 2.6, cy - 9], [cx - 2.6, cy - 9]], '#FFFFFF', 0); break;
    case 'sandwich': shadow(c, cx, cy, 9, 3); poly(c, [[cx - 8, cy], [cx - 2, cy - 18], [cx + 2, cy - 18], [cx + 8, cy]], '#8A5A3A'); poly(c, [[cx - 6, cy - 2], [cx - 1.5, cy - 16], [cx + 1.5, cy - 16], [cx + 6, cy - 2]], '#2F3B36', 0); line(c, [cx - 3, cy - 11], [cx + 3, cy - 11], '#FFFFFF', 1); line(c, [cx - 3.5, cy - 7], [cx + 3.5, cy - 7], '#F2C14E', 1); break;
    case 'signpost': shadow(c, cx, cy, 6, 3); rr(c, cx - 1.6, cy - 36, 3.2, 36, 1.2, '#8A5A3A', 1); poly(c, [[cx - 1, cy - 34], [cx + 13, cy - 34], [cx + 17, cy - 30.5], [cx + 13, cy - 27], [cx - 1, cy - 27]], '#7EC8E3', 1.1); label(c, 'BEACH', cx + 7, cy - 30.2, 4.6, WH); poly(c, [[cx + 1, cy - 25], [cx - 13, cy - 25], [cx - 17, cy - 21.5], [cx - 13, cy - 18], [cx + 1, cy - 18]], '#F2C14E', 1.1); label(c, 'TOWN', cx - 7, cy - 21.2, 4.6, '#4A3516'); poly(c, [[cx - 1, cy - 16], [cx + 12, cy - 16], [cx + 16, cy - 12.5], [cx + 12, cy - 9], [cx - 1, cy - 9]], '#6CC9A0', 1.1); label(c, 'PARK', cx + 6.5, cy - 12.2, 4.6, WH); break;
    case 'cafetable': shadow(c, cx, cy, 14, 5); [[-11, 1], [11, 1]].forEach(([dx, dy]) => { rr(c, cx + dx - 3, cy + dy - 9, 6, 9, 2, '#4FAA7C', 1); }); rr(c, cx - 1, cy - 14, 2, 14, 1, '#3F4A5A', 0.8); ell(c, cx, cy - 14, 9, 4.5, '#FFFFFF', 1.2); ell(c, cx + 2, cy - 15, 2, 1.2, '#8A5A3A', 0); break;
    case 'fruitstand': { box(c, x + .12, y + .2, .76, .6, 13, '#A86E45', '#C08455'); const fr = ['#E24B4B', '#F2B23E', '#6CC05F', '#F58FAD']; for (let i = 0; i < 8; i++) { const p = U(P(x + .25 + (i % 4) * .15, y + .35 + (i > 3 ? .25 : 0)), 15); circ(c, p[0], p[1], 2.8, fr[i % 4], .8); } [[x + .14, y + .78], [x + .86, y + .78]].forEach(([px, py]) => { const p = P(px, py); rr(c, p[0] - 1, p[1] - 34, 2, 34, 1, '#6B4A30', 0); }); const e = (px, py) => U(P(px, py), 34); poly(c, [e(x, y + .1), e(x + 1, y + .1), e(x + 1, y + 1), e(x, y + 1)], '#E24B4B'); for (let i = 1; i < 4; i += 2) poly(c, [e(x + i / 4, y + .1), e(x + (i + 1) / 4, y + .1), e(x + (i + 1) / 4, y + 1), e(x + i / 4, y + 1)], '#FFFFFF', 0.8); break; }
    case 'icecream': {
      shadow(c, cx + 2, cy + 3, 17, 6); [[x + .25, y + .78], [x + .78, y + .78]].forEach(([px, py]) => { const p = P(px, py); circ(c, p[0], p[1] - 4, 4, '#3B2F45', 1); circ(c, p[0], p[1] - 4, 1.5, '#C9CED8', 0); });
      const f = box(c, x + .2, y + .3, .6, .42, 14, '#FFFFFF', '#FFE3EC', 5); quad(c, f.L, 0, 1, .55, 1, '#F7A8C4', 1); const s = f.L(.5, .3); poly(c, [[s[0] - 2.6, s[1] - 2], [s[0] + 2.6, s[1] - 2], [s[0], s[1] + 4.5]], '#E2A55B', .7); circ(c, s[0], s[1] - 3.4, 2.8, '#FBC0D5', .7);
      const t = U(P(x + .5, y + .5), 19); line(c, t, U(t, 20), '#6B4A30', 1.6); half(c, t[0], t[1] - 18, 17, 9, '#7EC8E3', 1.2); [[-11, -5.5], [0, 5.5]].forEach(([a, b]) => { c.beginPath(); c.moveTo(t[0] + a, t[1] - 18); c.quadraticCurveTo(t[0] + (a + b) / 2 - 2.5, t[1] - 26, t[0], t[1] - 27); c.quadraticCurveTo(t[0] + (a + b) / 2 + 2.5, t[1] - 25, t[0] + b, t[1] - 18); c.closePath(); c.fillStyle = WH; c.fill(); });
      break; }
    case 'foodtruck': {
      shadow(c, ...P(x + 1.1, y + .65), 40, 12); [[x + .35, y + .82], [x + 1.55, y + .82]].forEach(([px, py]) => { const p = P(px, py); circ(c, p[0], p[1] - 4, 5, '#3B2F45', 1); circ(c, p[0], p[1] - 4, 2, '#C9CED8', 0); });
      const f = box(c, x + .1, y + .2, 1.38, .62, 30, '#7EC8E3', '#A5DAF0', 5); quad(c, f.L, .12, .7, .36, .74, '#4A4656', 1.1); quad(c, f.L, .12, .7, .3, .37, '#FFF5D6', 1);
      const cab = box(c, x + 1.45, y + .24, .42, .56, 20, '#F7CF5A', '#F2B23E', 5); windowOn(c, cab.R, .15, .85, .45, .9); quad(c, cab.L, .15, .85, .45, .88, '#BFE3F5', 1); const hl = cab.R(.5, .18); circ(c, hl[0], hl[1], 1.8, '#FFE7A3', .7);
      for (let i = 0; i < 5; i++) { const u0 = .1 + i * .124, u1 = u0 + .124; const p = [f.L(u0, .88), f.L(u1, .88), f.L(u1, .76), f.L(u0, .76)].map(([a, bb], kk) => kk > 1 ? [a - 3, bb + 6] : [a, bb]); poly(c, p, i % 2 ? WH : '#F2836B', 1); }
      faceText(c, f.L, .84, .58, 'TACOS', 5, WH); const s = f.L(.84, .3); half(c, s[0], s[1] + 2, 4.5, 4, '#F2C14E', .8); line(c, [s[0] - 3, s[1]], [s[0] + 3, s[1] + 1], '#6CC05F', 1.4);
      break; }
    case 'noticeboard': shadow(c, cx, cy, 13, 4); [[-10], [10]].forEach(([dx]) => rr(c, cx + dx - 1.5, cy - 30, 3, 30, 1, '#8A5A3A', 1)); rr(c, cx - 14, cy - 32, 28, 18, 3, '#C7864F', 1.3); [[-9, -29, '#FFFFFF'], [0, -28, '#F7E58A'], [6, -24, '#BFE3F5'], [-6, -22, '#F7A8C4']].forEach(([dx, dy, col]) => rr(c, cx + dx, cy + dy, 6, 6, 1, col, 0.7)); break;
    case 'fountain': ell(c, cx, cy, 24, 12, '#C9C5D3', 1.3); ell(c, cx, cy - 3, 20, 9.5, '#86CDEA', 1); rr(c, cx - 3, cy - 18, 6, 15, 2, '#C9C5D3', 1); ell(c, cx, cy - 18, 8, 3.5, '#C9C5D3', 1); [[-6, -22], [6, -22], [0, -26]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1.8, '#FFFFFF', 0)); break;
    case 'swing': { const a = P(x + .15, y + .5), b = P(x + .85, y + .5); shadow(c, cx, cy, 18, 6); line(c, a, [a[0] + 4, a[1] - 34], '#E27D5C', 2.6); line(c, b, [b[0] - 4, b[1] - 34], '#E27D5C', 2.6); line(c, [a[0] + 4, a[1] - 34], [b[0] - 4, b[1] - 34], '#E27D5C', 2.6); [.35, .65].forEach(u => { const t = P(x + u, y + .5); line(c, [t[0], t[1] - 31], [t[0], t[1] - 12], '#3B2F45', 1); rr(c, t[0] - 4, t[1] - 13, 8, 3, 1, '#F2C14E', .8); }); break; }
    case 'slide': shadow(c, cx, cy, 16, 6); rr(c, cx - 12, cy - 28, 3, 28, 1, '#4D8BD6', 1); rr(c, cx - 4, cy - 28, 3, 28, 1, '#4D8BD6', 1); poly(c, [[cx - 12, cy - 28], [cx - 1, cy - 28], [cx + 16, cy - 2], [cx + 9, cy - 2]], '#F2C14E', 1.2); break;
    case 'forsale': shadow(c, cx, cy, 6, 3); rr(c, cx - 1.5, cy - 26, 3, 26, 1, '#8A5A3A', 1); rr(c, cx - 15, cy - 34, 30, 14, 3, '#FFFFFF', 1.2); c.fillStyle = '#C93A2B'; c.font = '700 7px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FOR SALE', cx, cy - 27); break;
    // --- pets
    case 'petbowl': shadow(c, cx, cy + 1, 10, 4); ell(c, cx, cy - 1, 9, 4.6, '#C53B3B', 1.1); ell(c, cx, cy - 3.5, 8, 3.8, '#E24B4B', 1.1); ell(c, cx, cy - 3.8, 5.6, 2.4, '#A86E45', .8); [[-2, -4.4], [1.5, -3.4], [3, -4.6]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 1, '#8A5A3A', 0)); break;
    case 'doghouse': { const f = box(c, x + .2, y + .2, .6, .6, 15, '#F2D3A0'); const a = f.L(.3, 0), b = f.L(.7, 0), m = f.L(.5, .78); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0], a[1] - 7); c.quadraticCurveTo(m[0] - 2, m[1] - 3, b[0], b[1] - 7); c.lineTo(b[0], b[1]); c.closePath(); c.fillStyle = '#5A3A2A'; c.fill(); ink(c, 1.1);
      gableRoof(c, x + .2, y + .2, .6, .6, 15, 11, 0, '#E2564B', '#F2D3A0'); const s = f.L(.5, 1.25); rr(c, s[0] - 6, s[1] - 2.5, 12, 5.5, 1.5, WH, .9); label(c, 'REX', s[0], s[1] + .4, 4.4, '#C53B3B'); break; }
    case 'birdhouse': shadow(c, cx, cy, 6, 3); rr(c, cx - 1.6, cy - 30, 3.2, 30, 1.2, '#8A5A3A', 1); rr(c, cx - 7.5, cy - 43, 15, 14, 2, '#7EC8E3', 1.2); circ(c, cx, cy - 36.5, 2.6, '#3B2F45', 0); line(c, [cx - 2, cy - 31.5], [cx + 3, cy - 31.5], '#8A5A3A', 1.4); poly(c, [[cx - 10, cy - 42], [cx, cy - 51], [cx + 10, cy - 42]], '#E2564B', 1.2);
      ell(c, cx + 5, cy - 51.5, 3.4, 2.6, '#F2C14E', .9); circ(c, cx + 7.4, cy - 53.6, 2, '#F2C14E', .9); poly(c, [[cx + 9.2, cy - 54], [cx + 11.6, cy - 53.4], [cx + 9.2, cy - 52.8]], '#F08A3C', 0); circ(c, cx + 7.9, cy - 54, .5, INK, 0); break;
    // --- seaside
    case 'beachumbrella': { shadow(c, cx + 3, cy + 1, 18, 7); line(c, [cx, cy], [cx + 2, cy - 34], '#8A5A3A', 2); const t = [cx + 2, cy - 30]; half(c, t[0], t[1], 22, 13, '#E24B4B', 1.3);
      [[-13.5, -4.5], [4.5, 13.5]].forEach(([a, b]) => { c.beginPath(); c.moveTo(t[0] + a, t[1]); c.quadraticCurveTo(t[0] + a * .55, t[1] - 12, t[0], t[1] - 13); c.quadraticCurveTo(t[0] + b * .55, t[1] - 12, t[0] + b, t[1]); c.closePath(); c.fillStyle = WH; c.fill(); });
      c.beginPath(); c.ellipse(t[0], t[1], 22, 13, 0, Math.PI, 0); c.closePath(); ink(c, 1.3); circ(c, t[0], t[1] - 13.5, 1.6, '#F2C14E', .8); break; }
    case 'deckchair': shadow(c, cx, cy + 1, 14, 5); line(c, [cx - 11, cy - 1], [cx + 5, cy - 18], '#8A5A3A', 2); line(c, [cx + 11, cy], [cx - 4, cy - 10], '#8A5A3A', 2); line(c, [cx - 2, cy + 3], [cx + 12, cy - 15], '#8A5A3A', 2);
      { const a = [cx + 3, cy - 17], b = [cx + 11, cy - 14], d = [cx - 9, cy - 3], e = [cx - 1, cy], n = 5; for (let i = 0; i < n; i++) { const m = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; poly(c, [m(a, d, i / n), m(b, e, i / n), m(b, e, (i + 1) / n), m(a, d, (i + 1) / n)], i % 2 ? WH : '#6FB3E8', .8); } } break;
    case 'lifeguard': { shadow(c, cx + 3, cy + 2, 20, 8); const corners = [[.22, .22], [.78, .22], [.22, .78], [.78, .78]].map(([u, v]) => P(x + u, y + v)); corners.forEach(p => line(c, p, U(p, 24), '#C7864F', 2.4)); line(c, corners[2], U(corners[3], 20), '#C7864F', 1.4); line(c, corners[3], U(corners[2], 20), '#C7864F', 1.4);
      box(c, x + .15, y + .15, .7, .7, 3, '#D99A62', '#E9C08E', 22); const f = box(c, x + .25, y + .2, .5, .45, 16, '#FFFFFF', null, 25); quad(c, f.L, .2, .8, .3, .8, '#BFE3F5', 1); gableRoof(c, x + .25, y + .2, .5, .45, 41, 9, 0, '#E24B4B', '#FFFFFF');
      const lp = U(P(x + .5, y + .86), 0); line(c, [lp[0] - 3, lp[1] + 1], [lp[0] - 1, lp[1] - 21], '#8A5A3A', 1.4); line(c, [lp[0] + 4, lp[1] + 2], [lp[0] + 6, lp[1] - 20], '#8A5A3A', 1.4); for (let i = 1; i < 5; i++) line(c, [lp[0] - 3 + i * .4, lp[1] + 1 - i * 4.4], [lp[0] + 4 + i * .4, lp[1] + 2 - i * 4.4], '#8A5A3A', 1.2);
      const r = f.R(.5, .5); circ(c, r[0], r[1], 4.2, '#F08A3C', 1); circ(c, r[0], r[1], 1.8, shade('#FFFFFF', .84), .8); const fl = U(P(x + .78, y + .22), 46); line(c, fl, U(fl, 14), INK, 1.2); poly(c, [[fl[0], fl[1] - 14], [fl[0] + 10, fl[1] - 11], [fl[0], fl[1] - 8]], '#F2C14E', 1); break; }
    case 'boat': ell(c, cx, cy + 1, 22, 6, 'rgba(255,255,255,.45)', 0); line(c, [cx - 2, cy - 6], [cx - 2, cy - 32], '#8A5A3A', 1.8); poly(c, [[cx - 1, cy - 31], [cx + 13, cy - 11], [cx - 1, cy - 11]], '#FFFFFF', 1.2); poly(c, [[cx - 3, cy - 28], [cx - 12, cy - 11], [cx - 3, cy - 11]], '#F7CF5A', 1.1);
      poly(c, [[cx - 20, cy - 8], [cx + 20, cy - 8], [cx + 14, cy + 2], [cx - 13, cy + 2]], '#E2564B', 1.3); poly(c, [[cx - 20, cy - 8], [cx + 20, cy - 8], [cx + 18.2, cy - 5], [cx - 18, cy - 5]], '#FFFFFF', 1); wave(c, [cx - 14, cy + 4], WH, 1.2); wave(c, [cx + 10, cy + 5], WH, 1.2); break;
    case 'buoy': ell(c, cx, cy, 11, 4, 'rgba(255,255,255,.5)', 0); poly(c, [[cx - 7, cy - 1], [cx + 7, cy - 1], [cx + 3.5, cy - 14], [cx - 3.5, cy - 14]], '#E24B4B', 1.2); poly(c, [[cx - 5.6, cy - 6], [cx + 5.6, cy - 6], [cx + 4.6, cy - 10], [cx - 4.6, cy - 10]], WH, 0); line(c, [cx, cy - 14], [cx, cy - 20], INK, 1.3); circ(c, cx, cy - 21.5, 2.4, '#FFE27A', 1); wave(c, [cx + 12, cy + 4], WH, 1.1); break;
    case 'crate': { shadow(c, cx + 2, cy + 2, 14, 6); const f = box(c, x + .26, y + .26, .48, .48, 16, '#C7864F', '#D99A62'); for (const g of [f.L, f.R]) { line(c, g(.08, .1), g(.92, .9), 'rgba(90,55,30,.6)', 1.3); line(c, g(.08, .9), g(.92, .1), 'rgba(90,55,30,.6)', 1.3); } break; }
    case 'barrel': shadow(c, cx + 2, cy + 1, 10, 4); rr(c, cx - 7.5, cy - 18, 15, 19, 4.5, '#A86E45', 1.2); ell(c, cx, cy - 17.5, 6.6, 2.6, '#C08455', 1); [-12, -5].forEach(dy => line(c, [cx - 7.5, cy + dy], [cx + 7.5, cy + dy], '#5F6B7A', 1.6)); [-3, 2].forEach(dx => line(c, [cx + dx, cy - 14], [cx + dx, cy - 1], 'rgba(59,47,69,.25)', 1)); break;
    // --- farm and camp
    case 'haybale': shadow(c, cx + 2, cy + 2, 16, 6); rr(c, cx - 14, cy - 16, 26, 17, 8, '#E9C766', 1.3); ell(c, cx + 7, cy - 7.5, 6, 8.2, '#F2D98A', 1.1); c.beginPath(); c.arc(cx + 7, cy - 7.5, 3, 0, 5); c.strokeStyle = '#C99A2E'; c.lineWidth = 1; c.stroke(); [-9, -4].forEach(dx => line(c, [cx + dx, cy - 15.5], [cx + dx, cy + .5], '#C99A2E', 1.1)); break;
    case 'scarecrow': shadow(c, cx, cy, 8, 3); rr(c, cx - 1.5, cy - 30, 3, 30, 1, '#8A5A3A', 1); line(c, [cx - 14, cy - 24], [cx + 14, cy - 24], '#8A5A3A', 2.6); rr(c, cx - 7, cy - 28, 14, 15, 3, '#6FB3E8', 1.2); rr(c, cx - 14, cy - 27, 8, 6, 2, '#6FB3E8', 1); rr(c, cx + 6, cy - 27, 8, 6, 2, '#6FB3E8', 1); rr(c, cx - 3, cy - 21, 5, 5, 1, '#F2836B', .8);
      [-15, 15].forEach(dx => { line(c, [cx + dx, cy - 24], [cx + dx * 1.2, cy - 27], '#E9C766', 1.3); line(c, [cx + dx, cy - 24], [cx + dx * 1.22, cy - 23], '#E9C766', 1.3); line(c, [cx + dx, cy - 24], [cx + dx * 1.15, cy - 20], '#E9C766', 1.3); });
      circ(c, cx, cy - 35, 7, '#EAD3A2', 1.2); circ(c, cx - 2.6, cy - 36, 1.2, INK, 0); circ(c, cx + 2.6, cy - 36, 1.2, INK, 0); c.beginPath(); c.arc(cx, cy - 34, 3, .15 * Math.PI, .85 * Math.PI); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); ell(c, cx, cy - 40, 12, 3, '#E9CF7A', 1.1); rr(c, cx - 6, cy - 47, 12, 7.5, 3.5, '#E9CF7A', 1.1); break;
    case 'campfire': shadow(c, cx, cy + 1, 14, 5); [[-10, 0], [-6, 4], [0, 5.5], [6, 4], [10, 0], [6, -4], [-6, -4]].forEach(([dx, dy]) => ell(c, cx + dx, cy + dy, 3.2, 2.2, '#B4B0BE', .9)); line(c, [cx - 7, cy + 1], [cx + 6, cy - 3], '#8A5A3A', 3); line(c, [cx - 6, cy - 3], [cx + 7, cy + 1], '#6B4A30', 3);
      c.beginPath(); c.moveTo(cx - 6, cy - 2); c.quadraticCurveTo(cx - 8, cy - 12, cx - 2, cy - 15); c.quadraticCurveTo(cx - 2, cy - 19, cx + 1, cy - 22); c.quadraticCurveTo(cx + 8, cy - 13, cx + 6, cy - 2); c.closePath(); c.fillStyle = '#F08A3C'; c.fill(); ink(c, 1.1);
      c.beginPath(); c.moveTo(cx - 3, cy - 2); c.quadraticCurveTo(cx - 4, cy - 9, cx, cy - 13); c.quadraticCurveTo(cx + 4, cy - 8, cx + 3, cy - 2); c.closePath(); c.fillStyle = '#FFE27A'; c.fill(); break;
    case 'tent': { shadow(c, cx + 3, cy + 3, 24, 9); const A = P(x + .12, y + .9), B = P(x + .88, y + .9), C = P(x + .88, y + .1), D = P(x + .12, y + .1), r0 = U(P(x + .12, y + .5), 26), r1 = U(P(x + .88, y + .5), 26);
      poly(c, [D, C, r1, r0], shade('#F2836B', .8)); poly(c, [B, C, r1], '#FFE3C2', 1.2); poly(c, [P(x + .88, y + .62), P(x + .88, y + .38), U(P(x + .88, y + .5), 17)], '#5A3A2A', 1); poly(c, [A, B, r1, r0], '#F2836B', 1.3); line(c, [(A[0] + r0[0]) / 2 + 12, (A[1] + r0[1]) / 2 + 6], [(B[0] + r1[0]) / 2 - 4, (B[1] + r1[1]) / 2 - 2], 'rgba(255,255,255,.6)', 1.6); break; }
  }
}
function bike(c, cx, cy, col) {
  shadow(c, cx, cy, 13, 4);
  c.lineWidth = 2; c.strokeStyle = '#3B2F45';
  c.beginPath(); c.arc(cx - 8, cy - 6, 5.5, 0, 7); c.stroke(); c.beginPath(); c.arc(cx + 8, cy - 6, 5.5, 0, 7); c.stroke();
  line(c, [cx - 8, cy - 6], [cx - 1, cy - 12], col, 2.2); line(c, [cx - 1, cy - 12], [cx + 8, cy - 6], col, 2.2); line(c, [cx - 1, cy - 12], [cx + 5, cy - 13], col, 2.2); line(c, [cx + 5, cy - 13], [cx + 8, cy - 6], col, 2.2);
  line(c, [cx - 3, cy - 14], [cx + 1, cy - 14], '#3B2F45', 2); line(c, [cx + 5, cy - 13], [cx + 6, cy - 17], '#3B2F45', 1.8);
}

// ---------- animals (pets and wildlife) ----------
const ANI = [{ id: 'cat-orange', name: 'Orange cat' }, { id: 'cat-black', name: 'Black cat' }, { id: 'dog-shiba', name: 'Shiba dog' }, { id: 'dog-white', name: 'White dog' }, { id: 'pigeons', name: 'Pigeons' },
  { id: 'seagull', name: 'Seagull', g: 'boardwalk' }, { id: 'crab', name: 'Crab', g: 'sand' }, { id: 'ducklings', name: 'Ducklings', g: 'shallow' }, { id: 'butterflies', name: 'Butterflies', g: 'meadow' }];
function cat(c, cx, cy, col, eye, noShadow) {
  if (!noShadow) shadow(c, cx, cy, 9, 3.5); ell(c, cx, cy - 6, 7, 6, col, 1.2);
  c.beginPath(); c.moveTo(cx + 6, cy - 4); c.quadraticCurveTo(cx + 15, cy - 6, cx + 12, cy - 15); c.strokeStyle = OUT ? INK : col; c.lineWidth = OUT ? 4 : 2.6; c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke();
  circ(c, cx - 2, cy - 15, 6.5, col, 1.2); poly(c, [[cx - 7.5, cy - 17], [cx - 6.5, cy - 24], [cx - 3, cy - 20]], col, 1.1); poly(c, [[cx + 3.5, cy - 17], [cx + 2.5, cy - 24], [cx - 1, cy - 20.5]], col, 1.1);
  circ(c, cx - 4.5, cy - 15, 1.3, eye, 0); circ(c, cx + 0.5, cy - 15, 1.3, eye, 0);
}
function animal(c, kind, x, y) {
  x = x || 0; y = y || 0; const [cx, cy] = P(x + .5, y + .5);
  if (kind.startsWith('cat')) cat(c, cx, cy, kind === 'cat-black' ? '#3B3446' : '#F2A049', kind === 'cat-black' ? '#F2E06B' : '#3B2F45');
  if (kind.startsWith('dog')) {
    const col = kind === 'dog-shiba' ? '#E59A55' : '#F7F3EC', ear = kind === 'dog-shiba' ? '#C97A3C' : '#E7DCCC';
    shadow(c, cx, cy, 11, 4); ell(c, cx + 2, cy - 7, 10, 6.5, col, 1.2);
    [[-4], [6]].forEach(([dx]) => rr(c, cx + dx - 1.8, cy - 4, 3.6, 4.5, 1.5, col, 1));
    circ(c, cx + 11, cy - 15, 3.6, col, 1.1); circ(c, cx - 6, cy - 14, 7, col, 1.2);
    poly(c, [[cx - 12, cy - 15], [cx - 11, cy - 23], [cx - 7, cy - 19]], ear, 1); poly(c, [[cx - 2, cy - 18], [cx - 1, cy - 24], [cx - 5, cy - 20]], ear, 1);
    if (kind === 'dog-shiba') ell(c, cx - 7, cy - 11, 4, 3, '#FFF3E4', 0);
    circ(c, cx - 9, cy - 15, 1.3, '#3B2F45', 0); circ(c, cx - 4, cy - 15, 1.3, '#3B2F45', 0); circ(c, cx - 6.5, cy - 11.5, 1.4, '#3B2F45', 0);
  }
  if (kind === 'pigeons') { [[-8, 0], [7, 3], [0, -5]].forEach(([dx, dy]) => { const px = cx + dx, py = cy + dy; shadow(c, px, py, 5, 2); ell(c, px, py - 4, 5, 3.5, '#9DA3B8', 1); circ(c, px - 4, py - 8, 2.6, '#7E86A0', 1); poly(c, [[px - 6.5, py - 8], [px - 9, py - 7.4], [px - 6.5, py - 7]], '#F2B23E', 0); }); }
  if (kind === 'seagull') { shadow(c, cx, cy, 8, 3); line(c, [cx - 1, cy - 4], [cx - 1, cy], '#F08A3C', 1.2); line(c, [cx + 2, cy - 4], [cx + 2, cy], '#F08A3C', 1.2); ell(c, cx + 1, cy - 8, 8, 5, WH, 1.2); poly(c, [[cx + 1, cy - 11], [cx + 11, cy - 9], [cx + 3, cy - 5.5]], '#B7C0CF', 1); circ(c, cx - 6, cy - 14, 4.4, WH, 1.2); poly(c, [[cx - 10, cy - 14.5], [cx - 15, cy - 13.2], [cx - 10, cy - 12.4]], '#F2B23E', .8); circ(c, cx - 7, cy - 15, 1, INK, 0); }
  if (kind === 'crab') { shadow(c, cx, cy + 1, 10, 3.5); [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) line(c, [cx + s * 5, cy - 3 + i], [cx + s * (10 + i), cy - 1 + i * 1.6], '#C53B3B', 1.3); line(c, [cx + s * 6, cy - 6], [cx + s * 10, cy - 11], '#C53B3B', 1.6); circ(c, cx + s * 10.5, cy - 12.5, 2.8, '#E24B4B', 1); line(c, [cx + s * 3, cy - 8], [cx + s * 3, cy - 11.5], INK, 1); circ(c, cx + s * 3, cy - 12.2, 1.3, WH, .7); circ(c, cx + s * 3, cy - 12.2, .6, INK, 0); }); ell(c, cx, cy - 5, 7.5, 4.6, '#E24B4B', 1.2); c.beginPath(); c.arc(cx, cy - 5.5, 2.4, .15 * Math.PI, .85 * Math.PI); c.strokeStyle = INK; c.lineWidth = .9; c.stroke(); }
  if (kind === 'ducklings') { [[-9, 2, 1.3, WH], [3, -1, .85, '#F7CF5A'], [11, 3, .85, '#F7CF5A']].forEach(([dx, dy, s, col]) => { const px = cx + dx, py = cy + dy; ell(c, px, py + 1, 8 * s, 2.6 * s, 'rgba(255,255,255,.5)', 0); ell(c, px, py - 3 * s, 6 * s, 3.8 * s, col, 1.1); circ(c, px - 4.4 * s, py - 8 * s, 3.2 * s, col, 1.1); poly(c, [[px - 7 * s, py - 8.4 * s], [px - 10.4 * s, py - 7.4 * s], [px - 7 * s, py - 6.6 * s]], '#F08A3C', .7); circ(c, px - 5 * s, py - 8.6 * s, .7 * s, INK, 0); }); }
  if (kind === 'butterflies') { [[-8, -10, '#F58FAD'], [6, -18, '#7EC8E3'], [9, -5, '#F7CF5A']].forEach(([dx, dy, col]) => { const px = cx + dx, py = cy + dy; ellR(c, px - 2.6, py - 1, 3, 2.2, .6, col, .8); ellR(c, px + 2.6, py - 1, 3, 2.2, -.6, col, .8); line(c, [px, py - 2.5], [px, py + 1.5], INK, 1.1); }); }
}

// ---------- residents: shared parts ----------
const SKIN = { 'Light': '#FBE0CB', 'Warm': '#F2C9A5', 'Tan': '#D9A177', 'Deep': '#A8714E' };
const HAIRCOL = { 'Black': '#2E2633', 'Brown': '#7A4A2E', 'Chestnut': '#A0522D', 'Blonde': '#E8C46A', 'Pink': '#F28BB0', 'Blue-gray': '#6F86A8', 'White': '#ECE8F2' };
const HAIR = ['Short', 'Bob', 'Ponytail', 'Spiky', 'Bun', 'Long', 'Twin tails', 'Curly', 'Afro', 'Braids', 'Mohawk', 'Side part', 'Bald', 'Hijab'];
const OUTCOL = { 'Coral': '#F2836B', 'Mint': '#6CC9A0', 'Sky': '#6FB3E8', 'Lilac': '#B59AE6', 'Sun': '#F7CF5A', 'Navy': '#3D4F7A', 'Rose': '#F28BB0', 'Forest': '#4E8A5C' };
const ACC = ['None', 'Glasses', 'Cap', 'Scarf', 'Headphones', 'Flower clip', 'Backpack', 'Bag', 'Umbrella', 'Flower crown', 'Earrings', 'Bow', 'Bandana', 'Bell collar'];
const AGE = { 'Adult': { s: 1, h: 1 }, 'Kid': { s: .76, h: 1.18 }, 'Elder': { s: .93, h: 1 } };
// outfit table: top/pants colors ('C' = the chosen outfit color), body shape, sleeves, hat
const OFT = {
  'T-shirt': { top: 'C' }, 'Apron': { top: WH }, 'Hoodie': { top: 'C', hood: 1 }, 'School uniform': { top: WH, bare: 1 },
  'Suit': { top: '#2F3448', pants: '#2F3448' }, 'Overalls': { top: WH, pants: '#4D73B8' }, 'Dress': { top: 'C', bare: 1, shape: 'dress', sleeve: 'skin' },
  'Doctor coat': { top: WH, shape: 'coat' }, 'Sweater': { top: 'C' }, 'Little vest': { top: 'C', sleeve: 'skin' },
  'Chef': { top: WH, pants: '#55607A', hat: 'chef' }, 'Firefighter': { top: '#3A3F52', pants: '#3A3F52', hat: 'fire', shoe: '#2A2433' },
  'Police': { top: '#3D5A9A', pants: '#2F3448', hat: 'police' }, 'Nurse': { top: '#E3F4F6', pants: '#E3F4F6', hat: 'nurse', shoe: WH },
  'Farmer': { top: 'C', pants: '#4D73B8', hat: 'straw', shoe: '#7A5236' }, 'Fisher': { top: 'C', pants: '#6B7A56', hat: 'bucket', shoe: '#4E8A5C' },
  'Painter': { top: WH, hat: 'beret' }, 'Athlete': { top: 'C', pants: '#2F3448', bare: 1, shorts: 1, hat: 'band', shoe: WH },
  'Construction': { top: '#F28A3C', pants: '#55607A', hat: 'hard', shoe: '#7A5236' }, 'Lab coat': { top: WH, shape: 'coat' },
  'Kimono robe': { top: 'C', shape: 'robe', wide: 1 }, 'Pajamas': { top: 'C', pants: 'C', hat: 'nightcap', shoe: '#F7A8C4' },
  'Raincoat': { top: 'C', shape: 'coat', hood: 1, hat: 'rain', shoe: '#E24B4B' },
};
const OUTFIT = Object.keys(OFT);

// everything below draws in "figure space": feet at 0,0, neck at 0,-21, head centre 0,-30
function legs(c, o, T, oc, S) {
  const pants = T.pants === 'C' ? oc : T.pants || '#55607A', lg = T.bare ? S.leg : pants;
  if (T.shape !== 'robe') { rr(c, -4.5, -9, 3.6, 9, 1.5, lg, 1); rr(c, 0.9, -9, 3.6, 9, 1.5, lg, 1); }
  if (T.shorts) rr(c, -5.4, -10.5, 10.8, 5.5, 1.5, pants, 1);
  if (S.paw && !T.shoe) { ell(c, -2.8, 0, 3.1, 1.9, S.foot, 1); ell(c, 2.8, 0, 3.1, 1.9, S.foot, 1); }
  else { ell(c, -2.8, 0, 2.8, 1.6, T.shoe || '#3B2F45', T.shoe ? .9 : 0); ell(c, 2.8, 0, 2.8, 1.6, T.shoe || '#3B2F45', T.shoe ? .9 : 0); }
}
function torso(c, o, T, oc, S) {
  const top = T.top === 'C' ? oc : T.top, K = o.outfit, dim = 'rgba(59,47,69,.35)';
  if (T.shape === 'dress') poly(c, [[-5, -21], [5, -21], [8, -7], [-8, -7]], top, 1.2);
  else if (T.shape === 'coat') poly(c, [[-6, -21], [6, -21], [7, -5], [-7, -5]], top, 1.2);
  else if (T.shape === 'robe') poly(c, [[-6, -21], [6, -21], [7.5, -1.5], [-7.5, -1.5]], top, 1.2);
  else rr(c, -6.5, -21, 13, 13, 4.5, top, 1.2);
  switch (K) {
    case 'School uniform': poly(c, [[-6, -10], [6, -10], [8, -4], [-8, -4]], '#3D4F7A', 1.1); poly(c, [[-6, -21], [6, -21], [0, -15]], '#3D4F7A', 1); poly(c, [[-2.5, -16], [2.5, -16], [0, -12.5]], oc, 0.8); break;
    case 'Apron': rr(c, -4.5, -18, 9, 11, 2, oc, 1); break;
    case 'Overalls': rr(c, -5, -16, 10, 8, 2, '#4D73B8', 1); line(c, [-3.5, -16], [-4, -21], '#4D73B8', 1.6); line(c, [3.5, -16], [4, -21], '#4D73B8', 1.6); break;
    case 'Suit': poly(c, [[-3, -21], [3, -21], [0, -14]], '#FFFFFF', 0); poly(c, [[-1, -19], [1, -19], [1.3, -13], [0, -12], [-1.3, -13]], oc, 0); break;
    case 'Doctor coat': line(c, [0, -20], [0, -6], dim, 1); rr(c, -5, -18, 3, 3, 1, '#6FB3E8', 0); break;
    case 'Hoodie': line(c, [-1.5, -20], [-1.5, -16], '#FFFFFF', 1); line(c, [1.5, -20], [1.5, -16], '#FFFFFF', 1); rr(c, -4, -13, 8, 3.5, 1.5, shade(oc, .85), 0.8); break;
    case 'Sweater': line(c, [-6, -11], [6, -11], 'rgba(255,255,255,.6)', 1.2); line(c, [-6, -14], [6, -14], 'rgba(255,255,255,.6)', 1.2); break;
    case 'Little vest': poly(c, [[-2.2, -21], [2.2, -21], [1.2, -8.5], [-1.2, -8.5]], WH, .9); [-17, -13.5].forEach(dy => circ(c, 0, dy, .8, '#F2C14E', 0)); break;
    case 'Chef': poly(c, [[-3.4, -21], [3.4, -21], [0, -16.8]], oc, .9); [[-2.2, -15], [2.2, -15], [-2.2, -11.5], [2.2, -11.5]].forEach(([dx, dy]) => circ(c, dx, dy, .8, '#7A8796', 0)); break;
    case 'Firefighter': c.fillStyle = '#F7E45A'; c.fillRect(-6.3, -12.5, 12.6, 2.2); c.fillStyle = '#D5DAE2'; c.fillRect(-6.3, -11.9, 12.6, .9); line(c, [0, -20], [0, -13], dim, 1); [-18, -15.5].forEach(dy => rr(c, -1.2, dy, 2.4, 1.4, .5, '#F2C14E', 0)); break;
    case 'Police': poly(c, [[-2.4, -21], [2.4, -21], [0, -17.5]], '#BFD3F2', 0); line(c, [0, -17.5], [0, -11], '#2A2F45', 1.4); rr(c, -6.4, -11, 12.8, 2.2, .8, '#2A2433', 0); rr(c, -1.2, -11.2, 2.4, 2.6, .6, '#F2C14E', 0); circ(c, -3.8, -16.2, 1.5, '#F2C14E', .6); break;
    case 'Nurse': poly(c, [[-3, -21], [3, -21], [0, -16.5]], oc, .8); c.fillStyle = '#E24B4B'; c.fillRect(2.6, -16.4, 1.2, 3.6); c.fillRect(1.4, -15.2, 3.6, 1.2); rr(c, -5, -12.5, 3.4, 3, .8, WH, .7); break;
    case 'Farmer': [-3.2, 0, 3.2].forEach(dx => line(c, [dx, -20.5], [dx, -8.5], 'rgba(255,255,255,.45)', 1)); [-17, -13].forEach(dy => line(c, [-6, dy], [6, dy], 'rgba(59,47,69,.25)', 1)); line(c, [-3.6, -21], [-3.2, -8.5], '#7A5236', 1.5); line(c, [3.6, -21], [3.2, -8.5], '#7A5236', 1.5); break;
    case 'Fisher': rr(c, -6.5, -20.5, 5, 12.5, 2, '#B9A46A', 1); rr(c, 1.5, -20.5, 5, 12.5, 2, '#B9A46A', 1); rr(c, -5.6, -14, 3.2, 3.4, .8, '#9C8850', .7); rr(c, 2.4, -14, 3.2, 3.4, .8, '#9C8850', .7); circ(c, 3.8, -17.6, .9, '#E24B4B', 0); break;
    case 'Painter': [[-3, -16, '#E24B4B', 1.5], [2.6, -13, '#6FB3E8', 1.7], [-1, -11, '#F7CF5A', 1.3], [3, -18, '#6CC9A0', 1.1]].forEach(([dx, dy, col, r]) => circ(c, dx, dy, r, col, 0)); rr(c, -4.5, -12.5, 9, 3.5, 1.2, 'rgba(59,47,69,.12)', 0); break;
    case 'Athlete': c.fillStyle = WH; c.fillRect(-6.3, -15, 12.6, 1.6); label(c, '7', 0, -11.2, 5, WH); line(c, [-5.4, -8], [-5.4, -5.4], WH, 1); line(c, [5.4, -8], [5.4, -5.4], WH, 1); break;
    case 'Construction': [-3.2, 3.2].forEach(dx => line(c, [dx, -20.5], [dx, -8.5], '#F7E45A', 1.7)); line(c, [-6, -12], [6, -12], '#F7E45A', 1.7); break;
    case 'Lab coat': poly(c, [[-2.8, -21], [2.8, -21], [0, -16]], oc, .8); line(c, [0, -16], [0, -6], dim, 1); rr(c, 2, -14, 3.4, 3.6, .8, WH, .7); line(c, [3, -15.2], [3, -13.4], '#E24B4B', .9); line(c, [4.3, -15.2], [4.3, -13.4], '#3D5A9A', .9); break;
    case 'Kimono robe': line(c, [-4.5, -21], [1.5, -14], WH, 1.5); line(c, [4.5, -21], [-1, -15.5], WH, 1.5); rr(c, -6.9, -14, 13.8, 4, 1, shade(oc, .7), 1); [[-3, -6], [3.4, -8.5], [.4, -4]].forEach(([dx, dy]) => circ(c, dx, dy, 1.1, 'rgba(255,255,255,.7)', 0)); break;
    case 'Pajamas': line(c, [0, -20], [0, -9], 'rgba(255,255,255,.7)', 1); [[-3.4, -17], [3.4, -15], [-3, -11.5], [3.2, -10.5], [-2.7, -4.5], [2.7, -3.5]].forEach(([dx, dy]) => circ(c, dx, dy, .8, WH, 0)); break;
    case 'Raincoat': line(c, [0, -20], [0, -6], dim, 1); [-17, -13, -9].forEach(dy => circ(c, 1.4, dy, .8, WH, 0)); rr(c, -5.6, -11, 3.6, 3.2, .8, shade(oc, .88), .7); break;
  }
  // arms + hands
  const sl = T.sleeve === 'skin' ? S.arm : ['Overalls', 'Apron', 'School uniform'].includes(K) ? WH : K === 'Little vest' ? S.arm : top, aw = T.wide ? 5.4 : 4;
  rr(c, -5.5 - aw, -20, aw, T.wide ? 10.5 : 9, 2, sl, 1); rr(c, 5.5, -20, aw, T.wide ? 10.5 : 9, 2, sl, 1);
  if (K === 'Firefighter') { c.fillStyle = '#F7E45A'; c.fillRect(-9.3, -13.6, 3.6, 1.4); c.fillRect(5.7, -13.6, 3.6, 1.4); }
  circ(c, -7.5, -10.5, 2, S.hand, 0.9); circ(c, 7.5, -10.5, 2, S.hand, 0.9);
  if (K === 'Painter') { line(c, [7.5, -10.5], [10.5, -16.5], '#8A5A3A', 1.2); circ(c, 10.8, -17.2, 1.2, '#E24B4B', 0); }
  if (K === 'Fisher') { line(c, [7.8, -9], [13, -44], '#8A5A3A', 1.1); line(c, [13, -44], [14.5, -30], 'rgba(59,47,69,.5)', .6); }
}
function neckwear(c, o, oc, hairCol) {
  if (o.acc === 'Bag') { line(c, [-5, -21], [6, -11], '#7A5236', 1.4); rr(c, 3, -12.5, 7.5, 6.5, 1.8, shade(oc, .72), 1); line(c, [3.6, -10.4], [9.9, -10.4], 'rgba(255,255,255,.5)', .8); }
  if (o.acc === 'Scarf') rr(c, -7, -23, 14, 4, 2, '#E24B4B', 1);
  if (o.acc === 'Bandana') { poly(c, [[-6.5, -22.5], [6.5, -22.5], [0, -14.5]], '#E24B4B', 1); [[-2.4, -20.5], [2.4, -20.5], [0, -18]].forEach(([dx, dy]) => circ(c, dx, dy, .7, WH, 0)); }
  if (o.acc === 'Bell collar') { rr(c, -6, -22.6, 12, 3, 1.5, '#E24B4B', .9); circ(c, 0, -18.8, 1.9, '#F2C14E', .8); line(c, [-.9, -18.6], [.9, -18.6], INK, .6); }
  if (o.hair === 'Hijab') rr(c, -8.5, -24, 17, 7, 3.2, hairCol, 1.1);
}
function hat(c, k, oc) {
  switch (k) {
    case 'chef': rr(c, -6.5, -41.5, 13, 5, 1, WH, 1.1); [[-5.5, -44.5], [5.5, -44.5], [0, -46.5]].forEach(([dx, dy]) => circ(c, dx, dy, 4.6, WH, 1.1)); rr(c, -5.6, -43.6, 11.2, 4, 1, WH, 0); line(c, [-6.5, -39.4], [6.5, -39.4], 'rgba(59,47,69,.3)', .8); break;
    case 'fire': half(c, 0, -33.5, 10.3, 10.5, '#D9412F', 1.2); rr(c, -12.5, -35.2, 25, 3.2, 1.6, '#B5302A', 1); poly(c, [[-2.6, -41.5], [2.6, -41.5], [2, -36.6], [0, -35.4], [-2, -36.6]], '#F2C14E', .8); break;
    case 'police': rr(c, -9.6, -42.5, 19.2, 7, 3, '#2F3F6E', 1.2); rr(c, -9, -37.2, 18, 2.6, .8, '#1F2740', 0); poly(c, [[-9, -35], [9, -35], [7, -32.6], [-7, -32.6]], '#1F2740', 1); circ(c, 0, -39.4, 1.9, '#F2C14E', .7); break;
    case 'nurse': poly(c, [[-6.5, -38], [-5, -44], [5, -44], [6.5, -38]], WH, 1.1); c.fillStyle = '#E24B4B'; c.fillRect(-.7, -43, 1.4, 4); c.fillRect(-2, -41.7, 4, 1.4); break;
    case 'straw': ell(c, 0, -36.6, 14.5, 3.4, '#E9CF7A', 1.1); rr(c, -7, -44, 14, 8, 4, '#E9CF7A', 1.1); line(c, [-6.6, -38.4], [6.6, -38.4], '#C9573F', 1.6); break;
    case 'bucket': poly(c, [[-7.5, -43], [7.5, -43], [12, -34.6], [-12, -34.6]], '#9FB08A', 1.2); line(c, [-8.4, -38.6], [8.4, -38.6], 'rgba(59,47,69,.3)', 1); break;
    case 'beret': ell(c, 1.5, -39.4, 10.2, 4.4, oc, 1.2); line(c, [1.5, -43.6], [2.6, -45.6], INK, 1.2); break;
    case 'band': rr(c, -9.7, -36.8, 19.4, 2.8, 1, WH, .9); break;
    case 'hard': half(c, 0, -33.8, 10.2, 10, '#F7CF3A', 1.2); rr(c, -12, -35.4, 24, 2.8, 1.4, '#E5B92A', 1); line(c, [0, -43.6], [0, -35.6], 'rgba(59,47,69,.3)', 1.2); break;
    case 'nightcap': poly(c, [[-9.6, -35], [9.6, -35], [8.5, -40], [13, -46.5], [3, -43.5], [-6, -41]], oc, 1.2); rr(c, -10.2, -37, 20.4, 3.2, 1.6, WH, 1); circ(c, 13.4, -47, 2.5, WH, 1); break;
    case 'rain': c.beginPath(); c.arc(0, -31, 10.5, Math.PI * 1.04, Math.PI * 1.96); c.closePath(); c.fillStyle = oc; c.fill(); ink(c, 1.2); break;
  }
}
function headAcc(c, o, oc) {
  const ey = -29;
  if (o.acc === 'Glasses') { const lk = (o.look || 0) * 2; c.lineWidth = 1; c.strokeStyle = '#3B2F45'; [lk - 3.8, lk + 3.8].forEach(dx => { c.beginPath(); c.arc(dx, ey, 3, 0, 7); c.stroke(); }); line(c, [lk - .8, ey], [lk + .8, ey], '#3B2F45', 1); }
  if (o.acc === 'Cap') { c.beginPath(); c.arc(0, -33, 9.8, Math.PI, 0); c.closePath(); c.fillStyle = oc; c.fill(); ink(c, 1.2); rr(c, -12, -34.5, 11, 3, 1.5, shade(oc, .8), 1); }
  if (o.acc === 'Headphones') { c.beginPath(); c.arc(0, -31, 11, Math.PI * 1.05, Math.PI * 1.95); c.strokeStyle = '#3B2F45'; c.lineWidth = 2; c.stroke(); rr(c, -12.5, -32, 4, 7, 2, oc, 1); rr(c, 8.5, -32, 4, 7, 2, oc, 1); }
  if (o.acc === 'Flower clip') { [[0, 0], [2.2, 1.5], [-2.2, 1.5], [1.4, -2], [-1.4, -2]].forEach(([dx, dy]) => circ(c, 6 + dx, -37 + dy, 1.6, '#F7A8C4', 0)); circ(c, 6, -36.5, 1, '#F2C14E', 0); }
  if (o.acc === 'Flower crown') { c.beginPath(); c.arc(0, -30.5, 10, Math.PI * 1.12, Math.PI * 1.88); c.strokeStyle = '#4E9A47'; c.lineWidth = 1.6; c.stroke(); [[-8.2, -35.2, '#F7A8C4'], [-4.4, -38.6, WH], [0, -40, '#F2C14E'], [4.4, -38.6, '#F7A8C4'], [8.2, -35.2, '#B59AE6']].forEach(([dx, dy, col]) => { circ(c, dx, dy, 2.3, col, .8); circ(c, dx, dy, .8, '#F2B23E', 0); }); }
  if (o.acc === 'Earrings') [-9.6, 9.6].forEach(dx => circ(c, dx, -26.2, 1.4, '#F2C14E', .7));
  if (o.acc === 'Bow') { poly(c, [[0, -39.5], [-7, -43.5], [-6, -36.5]], '#F2587B', 1); poly(c, [[0, -39.5], [7, -43.5], [6, -36.5]], '#F2587B', 1); circ(c, 0, -39.5, 1.9, '#D93D62', .9); }
}
function umbrella(c, oc) {
  line(c, [7.6, -10], [7.6, -52], '#6B4A30', 1.3); half(c, 5, -47, 16, 9, oc, 1.2);
  [[-5.4, 0], [5.4, 10.6]].forEach(([a, b]) => { c.beginPath(); c.moveTo(5 + a, -47); c.quadraticCurveTo(5 + (a + b) / 2 - 2, -54.5, 5, -56); c.quadraticCurveTo(5 + (a + b) / 2 + 3, -54, 5 + b, -47); c.closePath(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); });
  circ(c, 5, -56.4, 1.2, '#6B4A30', 0);
}
function face(c, opt) {
  const ey = -29; opt = opt || {};
  if (!opt.noEyes) [-3.6, 3.6].forEach(dx => { if (opt.white && opt.white(dx)) ell(c, dx, ey, 2.5, 3.1, WH, 0); ell(c, dx, ey, 1.7, 2.4, '#3B2F45', 0); circ(c, dx + .6, ey - .9, .7, '#FFFFFF', 0); });
  if (OUT) { ell(c, -6, -26, 2, 1.1, 'rgba(242,120,140,.45)', 0); ell(c, 6, -26, 2, 1.1, 'rgba(242,120,140,.45)', 0); }
  if (!opt.noMouth) { c.beginPath(); c.arc(0, -25.8, 1.6, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = '#3B2F45'; c.lineWidth = 1; c.stroke(); }
}

// ---------- people ----------
function hairBack(c, style, col) {
  if (style === 'Long') rr(c, -10, -34, 20, 22, 7, col, 1.2);
  if (style === 'Twin tails') { ell(c, -11, -24, 3.8, 8, col, 1.1); ell(c, 11, -24, 3.8, 8, col, 1.1); }
  if (style === 'Ponytail') ell(c, 9, -27, 3.6, 7, col, 1.1);
  if (style === 'Afro') circ(c, 0, -33.5, 13.6, col, 1.2);
  if (style === 'Hijab') rr(c, -11, -40, 22, 22, 9, col, 1.2);
}
function hairFront(c, style, col, cx, cy) {
  const top = () => { c.beginPath(); c.arc(cx, cy - 31, 10, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.2); };
  if (style === 'Short' || style === 'Ponytail' || style === 'Bun' || style === 'Twin tails' || style === 'Braids') { top(); poly(c, [[cx - 9.5, cy - 32], [cx - 2, cy - 31], [cx - 5, cy - 35]], col, 0); }
  if (style === 'Bun') circ(c, cx, cy - 42, 4.6, col, 1.2);
  if (style === 'Bob' || style === 'Long') { c.beginPath(); c.moveTo(cx - 10.5, cy - 24); c.lineTo(cx - 10.5, cy - 32); c.arc(cx, cy - 32, 10.5, Math.PI, 0); c.lineTo(cx + 10.5, cy - 24); c.lineTo(cx + 8, cy - 24); c.lineTo(cx + 8, cy - 31); c.lineTo(cx - 8, cy - 31); c.lineTo(cx - 8, cy - 24); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.2); }
  if (style === 'Spiky') { poly(c, [[cx - 10, cy - 30], [cx - 11, cy - 38], [cx - 6, cy - 36], [cx - 4, cy - 43], [cx, cy - 38], [cx + 4, cy - 43], [cx + 6, cy - 36], [cx + 11, cy - 38], [cx + 10, cy - 30], [cx + 3, cy - 33], [cx - 3, cy - 33]], col, 1.2); }
  if (style === 'Curly') { [[-8, -33], [-4, -38], [1, -40], [6, -37], [9, -32], [-1, -35]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 4.4, col, 1)); }
  if (style === 'Afro') { [[-8.6, -33.5], [-5, -38], [0, -39.6], [5, -38], [8.6, -33.5]].forEach(([dx, dy]) => circ(c, cx + dx, cy + dy, 4.2, col, 0)); }
  if (style === 'Braids') [-1, 1].forEach(s => { [[10, -25.5, 2.6], [10.6, -21, 2.5], [10.2, -16.6, 2.3]].forEach(([dx, dy, r]) => circ(c, cx + s * dx, cy + dy, r, col, 1)); circ(c, cx + s * 10.2, cy - 13.6, 1.3, '#F2587B', .6); });
  if (style === 'Mohawk') poly(c, [[cx - 3.2, cy - 37.5], [cx - 4.4, cy - 43.5], [cx - 1.6, cy - 42], [cx, cy - 47], [cx + 1.6, cy - 42], [cx + 4.4, cy - 43.5], [cx + 3.2, cy - 37.5]], col, 1.2);
  if (style === 'Side part') { top(); poly(c, [[cx + 9.8, cy - 33.5], [cx + 4, cy - 39.6], [cx - 9.6, cy - 35], [cx - 9.4, cy - 29.5], [cx - 5, cy - 33.4], [cx + 3, cy - 34.6]], col, 1); }
  if (style === 'Bald') { c.beginPath(); c.arc(cx, cy - 30, 7, Math.PI * 1.2, Math.PI * 1.45); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.4; c.lineCap = 'round'; c.stroke(); }
  if (style === 'Hijab') { c.beginPath(); c.arc(cx, cy - 30.5, 10.9, 0, Math.PI * 2); c.ellipse(cx, cy - 28.6, 7.3, 7.5, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill('evenodd'); if (OUT) { c.beginPath(); c.arc(cx, cy - 30.5, 10.9, 0, Math.PI * 2); ink(c, 1.2); c.beginPath(); c.ellipse(cx, cy - 28.6, 7.3, 7.5, 0, 0, Math.PI * 2); ink(c, 1); } }
}
// one figure, human or animal. sp is a SPECIES entry or null
function figure(c, o, cx, cy, sp) {
  const A = AGE[o.age] || AGE.Adult, T = OFT[o.outfit] || OFT['T-shirt'], oc = OUTCOL[o.color] || OUTCOL.Coral;
  const skin = SKIN[o.skin] || SKIN.Warm, hair = HAIRCOL[o.hairColor] || HAIRCOL.Brown;
  const F = sp ? furSet(o, sp) : null;
  const S = sp ? { leg: F.limb, arm: F.limb, hand: F.paw, foot: sp.feet || F.paw, paw: true } : { leg: skin, arm: skin, hand: skin, foot: null, paw: false };
  shadow(c, cx, cy, 9 * A.s, 3.5 * A.s);
  c.save(); c.translate(cx, cy); c.scale(A.s, A.s);
  const inHead = fn => { c.save(); c.translate(0, -21); c.scale(A.h, A.h); c.translate(0, 21); fn(); c.restore(); };
  if (o.acc === 'Backpack') rr(c, -9, -23, 18, 13, 4, shade(oc, .7), 1.1);
  if (sp) tail(c, sp, F, o);
  legs(c, o, T, oc, S);
  inHead(() => { if (T.hood) circ(c, 0, -28, 10.5, shade(oc, .85), 1.2); if (!sp) hairBack(c, o.hair, hair); });
  torso(c, o, T, oc, S);
  if (o.age === 'Elder' && o.acc !== 'Umbrella' && o.outfit !== 'Fisher' && o.outfit !== 'Painter') { line(c, [8, -11], [9.6, -.4], '#7A5236', 1.5); c.beginPath(); c.arc(6.6, -11.4, 1.6, Math.PI, 0); c.strokeStyle = '#7A5236'; c.lineWidth = 1.5; c.stroke(); }
  neckwear(c, o, oc, hair);
  inHead(() => {
    if (sp) { ears(c, sp, F); critterHead(c, o, sp, F); }
    else {
      circ(c, 0, -30, 9.5, skin, 1.3); hairFront(c, o.hair, hair, 0, 0); c.save(); c.translate((o.look || 0) * 2, 0); face(c); c.restore();
      if (o.age === 'Elder') { line(c, [-7, -27.6], [-5.4, -27], 'rgba(59,47,69,.4)', .7); line(c, [7, -27.6], [5.4, -27], 'rgba(59,47,69,.4)', .7); line(c, [-5.2, -32.6], [-2.2, -32.2], shade(hair, .9), 1.1); line(c, [5.2, -32.6], [2.2, -32.2], shade(hair, .9), 1.1); }
    }
    const hatted = T.hat || o.acc === 'Cap';
    if (T.hat) hat(c, T.hat, oc);
    headAcc(c, o, oc);
    if (sp && hatted) ears(c, sp, F);      // ears poke through hats
  });
  if (o.acc === 'Umbrella') umbrella(c, oc);
  c.restore();
}
function person(c, o, cx, cy) { figure(c, o, cx, cy, null); }

// ---------- animal residents ----------
const FUR = { 'Cream': '#F6E3C5', 'Ginger': '#F2A049', 'Red': '#D9643E', 'Golden': '#F2C96B', 'Brown': '#A9744B', 'Cocoa': '#7A5238', 'Gray': '#A7A9B8', 'Charcoal': '#4A4656', 'White': '#FAF7F2', 'Pink': '#F7B5CB', 'Mint': '#9EDDBE', 'Sky': '#9CCBEE' };
const PATTERN = ['Plain', 'Spots', 'Stripes', 'Mask', 'Patch', 'Socks'];
const SPECIES = {
  cat: { name: 'Cat', fur: 'Ginger', ear: 'point', tail: 'long', muz: 1, nose: 'tri', whisk: 1 },
  dog: { name: 'Shiba dog', fur: 'Ginger', ear: 'point', tail: 'curl', muz: 2, nose: 'round', brows: 1 },
  rabbit: { name: 'Rabbit', fur: 'White', ear: 'long', tail: 'puff', muz: 1, nose: 'tri', teeth: 1 },
  fox: { name: 'Fox', fur: 'Red', ear: 'point', earTip: 1, big: 1, tail: 'bushy', muz: 2, nose: 'round' },
  bear: { name: 'Bear', fur: 'Brown', ear: 'round', tail: 'puff', muz: 1, nose: 'round' },
  panda: { name: 'Panda', fur: 'White', ear: 'round', earDark: 1, eyePatch: 1, limbDark: 1, tail: 'puff', nose: 'round' },
  redpanda: { name: 'Red panda', fur: 'Red', ear: 'round', earLight: 1, tail: 'ring', muz: 2, brows: 1, nose: 'round', limbDark: 1 },
  raccoon: { name: 'Raccoon', fur: 'Gray', pattern: 'Mask', ear: 'round', tail: 'ring', muz: 1, nose: 'round' },
  penguin: { name: 'Penguin', fur: 'Charcoal', ear: 'none', tail: 'none', faceWhite: 1, nose: 'beak', feet: '#F2A03D' },
  duck: { name: 'Duck', fur: 'Golden', ear: 'crest', tail: 'tuft', nose: 'bill', feet: '#F08A3C' },
  frog: { name: 'Frog', fur: 'Mint', ear: 'none', tail: 'none', frog: 1, nose: 'frog' },
  owl: { name: 'Owl', fur: 'Brown', ear: 'tuft', tail: 'none', discs: 1, nose: 'beak', feet: '#F2A03D' },
  hamster: { name: 'Hamster', fur: 'Golden', ear: 'small', tail: 'puff', muz: 2, nose: 'tri', teeth: 1, whisk: 1 },
  deer: { name: 'Deer', fur: 'Brown', pattern: 'Spots', ear: 'leaf', antlers: 1, tail: 'puff', muz: 1, nose: 'round' },
  capybara: { name: 'Capybara', fur: 'Brown', ear: 'tiny', tail: 'none', boxy: 1, nose: 'snout' },
  koala: { name: 'Koala', fur: 'Gray', ear: 'fluffy', tail: 'none', nose: 'big' },
  tiger: { name: 'Tiger', fur: 'Ginger', pattern: 'Stripes', ear: 'round', tail: 'long', muz: 2, nose: 'tri', whisk: 1 },
  sheep: { name: 'Sheep', fur: 'White', ear: 'leaf', tail: 'puff', wool: 1, nose: 'tri' },
};
const SPECIES_IDS = Object.keys(SPECIES);
SPECIES_IDS.forEach(id => { SPECIES[id].id = id; });
const DARK = '#3B3446';
function furSet(o, sp) {
  const base = FUR[o.fur] || FUR[sp.fur], pat = o.pattern || sp.pattern || 'Plain';
  const pale = lum(base) > 225, lt = pale ? base : mix(base, '#FFFFFF', .62), dk = lum(base) < 110 ? mix(base, '#FFFFFF', .28) : mix(base, '#3B2F45', pale ? .3 : .5);
  return { base, lt, dk, pat, limb: sp.limbDark ? DARK : base, paw: pat === 'Socks' ? (pale ? '#E7DCCC' : lt) : sp.limbDark ? DARK : base };
}
function tail(c, sp, F, o) {
  const striped = F.pat === 'Stripes';
  switch (sp.tail) {
    case 'long': curve(c, [5, -7], [16, -8], [13.5, -21], F.base, 3); if (striped) [[10.4, -8.7, 0], [12.8, -11.4, 1], [13.9, -15.6, 1]].forEach(([x, y, v]) => line(c, v ? [x - 1.4, y + .4] : [x - .5, y - 1.3], v ? [x + 1.4, y - .4] : [x + .5, y + 1.3], F.dk, 1.2)); break;
    case 'curl': circ(c, 9.5, -12, 4.6, F.base, 1.2); circ(c, 9, -12.2, 2, F.lt, .8); break;
    case 'puff': circ(c, 7.6, -8.4, 3.3, sp.wool || F.pat === 'Socks' ? F.lt : F.base, 1.1); break;
    case 'bushy': case 'ring': ellR(c, 11.5, -12, 4.8, 9, .62, F.base, 1.2);
      if (sp.tail === 'ring') [[9.4, -9], [12, -12.6], [14.4, -16.2]].forEach(([x, y]) => ellR(c, x, y, 4, 1.3, .62, F.dk, 0));
      else circ(c, 15.4, -18.2, 3.2, F.lt, 1); break;
    case 'tuft': poly(c, [[5.5, -8], [12.5, -12.5], [9, -6.5], [12, -5]], F.base, 1.1); break;
  }
}
function ears(c, sp, F) {
  const inner = sp.earLight ? F.lt : '#F7B5CB', col = sp.earDark ? DARK : F.base;
  [-1, 1].forEach(s => {
    switch (sp.ear) {
      case 'point': { const b = sp.big ? 1.25 : 1; poly(c, [[s * 9, -33.5], [s * (7.4 + b), -37 - 7.5 * b], [s * 1.6, -38.6]], col, 1.2); poly(c, [[s * 7.6, -35.4], [s * (7 + b * .6), -37 - 4.6 * b], [s * 3.6, -38.4]], sp.earTip ? F.dk : inner, 0); break; }
      case 'long': ellR(c, s * 4.4, -45.5, 3, 9.5, s * .12, col, 1.2); ellR(c, s * 4.4, -45, 1.4, 6.6, s * .12, inner, 0); break;
      case 'round': circ(c, s * 7.8, -37.4, 4.3, col, 1.2); if (!sp.earDark) circ(c, s * 7.8, -37.2, 2.2, inner, 0); break;
      case 'small': circ(c, s * 7.4, -37.6, 3.1, col, 1.1); circ(c, s * 7.4, -37.4, 1.5, inner, 0); break;
      case 'tiny': circ(c, s * 6.6, -38.6, 2.2, F.dk, 1); break;
      case 'fluffy': circ(c, s * 10.2, -34.6, 5.8, col, 1.2); circ(c, s * 10.2, -34.4, 3.2, F.lt, 0); break;
      case 'leaf': ellR(c, s * 11.4, -33, 4.6, 2.3, s * -.35, sp.wool ? F.lt : col, 1.1); if (!sp.wool) ellR(c, s * 11.4, -33, 2.6, 1.1, s * -.35, inner, 0); break;
      case 'tuft': poly(c, [[s * 9.4, -33], [s * 10.4, -42.5], [s * 4, -38.4]], F.dk, 1.1); break;
      case 'crest': if (s === 1) { poly(c, [[-2.5, -38.6], [-1, -44.5], [.6, -40.6], [3.4, -43.6], [2.8, -38.6]], col, 1.1); } break;
    }
    if (sp.antlers) { const a = [s * 4.4, -38.6], b = [s * 6.4, -47.5]; c.lineCap = 'round'; [[a, b], [[s * 5.4, -43], [s * 9.4, -45.6]], [[s * 6, -45.6], [s * 3.6, -49]]].forEach(([p, q]) => { if (OUT) line(c, p, q, INK, 3.2); line(c, p, q, '#B58350', 1.8); }); }
  });
}
function critterHead(c, o, sp, F) {
  const hy = -30, pat = F.pat, base = F.base;
  // head shape
  if (sp.wool) { [[-8.4, -32], [-6, -37.4], [0, -39.6], [6, -37.4], [8.4, -32], [-9, -27], [9, -27]].forEach(([x, y]) => circ(c, x, y, 4.4, base, 1.1)); ell(c, 0, -29, 8.2, 8.4, F.lt === base ? '#F6E3C5' : F.lt, 1.2); [[-4.4, -36.4], [0, -37.6], [4.4, -36.4]].forEach(([x, y]) => circ(c, x, y, 3.3, base, 0)); }
  else if (sp.boxy) rr(c, -9.8, -39.4, 19.6, 18.6, 7.5, base, 1.3);
  else if (sp.frog) { [-5.2, 5.2].forEach(x => circ(c, x, -37.2, 4.3, base, 1.2)); ell(c, 0, -29.2, 10.6, 8.8, base, 1.3); [-5.2, 5.2].forEach(x => { circ(c, x, -37.4, 2.9, WH, .8); ell(c, x, -37.2, 1.5, 2, '#3B2F45', 0); circ(c, x + .5, -38, .6, WH, 0); }); }
  else ell(c, 0, hy, 10, 9.4, base, 1.3);
  if (o.look) { c.save(); c.translate(o.look * 2, 0); } // the face turns to one side (-1 left, 1 right), the head stays
  // markings
  if (sp.faceWhite) { circ(c, -3.6, -29.4, 5.2, WH, 0); circ(c, 3.6, -29.4, 5.2, WH, 0); ell(c, 0, -25.6, 6.2, 3.8, WH, 0); }
  if (sp.discs) [-4.2, 4.2].forEach(x => circ(c, x, -29.6, 5, F.lt, .8));
  if (sp.muz === 1) ell(c, 0, -26.2, 4.8, 3.4, F.lt, 0);
  if (sp.muz === 2) { ell(c, 0, -25.8, 7.6, 4.4, F.lt, 0); }
  if (sp.brows) [-3.8, 3.8].forEach(x => ell(c, x, -33.6, 1.7, 1.1, F.lt, 0));
  if (sp.eyePatch) [-1, 1].forEach(s => ellR(c, s * 4, -29.4, 3.2, 4, s * .35, DARK, 0));
  if (pat === 'Mask') { ell(c, -4.2, -29.2, 4.6, 3.2, F.dk, 0); ell(c, 4.2, -29.2, 4.6, 3.2, F.dk, 0); }
  if (pat === 'Patch') ell(c, 4, -30, 4.4, 4.6, F.dk, 0);
  if (pat === 'Spots') [[-6.4, -34.6, 1.5], [5.6, -36, 1.3], [8, -31.6, 1.1], [-8.2, -30.4, 1], [0, -37, 1.1]].forEach(([x, y, r]) => circ(c, x, y, r, sp.id === 'deer' ? F.lt : F.dk, 0));
  if (pat === 'Stripes') { [[0, -39.2, 0, -36], [-3.4, -38.6, -3, -36.2], [3.4, -38.6, 3, -36.2]].forEach(([a, b, d, e]) => line(c, [a, b], [d, e], F.dk, 1.4)); [-1, 1].forEach(s => { line(c, [s * 9.6, -30.6], [s * 7.2, -30], F.dk, 1.3); line(c, [s * 9.2, -27.6], [s * 7, -27.4], F.dk, 1.3); }); }
  // eyes
  const darkEye = dx => sp.eyePatch || pat === 'Mask' || (pat === 'Patch' && dx > 0) || (lum(base) < 110 && !sp.faceWhite && !sp.discs);
  if (sp.discs) [-4.2, 4.2].forEach(x => { circ(c, x, -29.6, 3.1, WH, .8); circ(c, x, -29.6, 1.8, '#3B2F45', 0); circ(c, x + .6, -30.3, .6, WH, 0); });
  face(c, { noEyes: sp.frog || sp.discs, noMouth: true, white: darkEye });
  // nose and mouth
  const smile = (y, r) => { c.beginPath(); c.arc(0, y, r, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = '#3B2F45'; c.lineWidth = 1; c.stroke(); };
  switch (sp.nose) {
    case 'tri': poly(c, [[-1.5, -27.4], [1.5, -27.4], [0, -25.8]], sp.wool ? '#3B2F45' : '#E2788F', 0); c.beginPath(); c.arc(-1.3, -25.4, 1.3, 0, Math.PI); c.arc(1.3, -25.4, 1.3, 0, Math.PI); c.strokeStyle = '#3B2F45'; c.lineWidth = .9; c.stroke(); break;
    case 'round': ell(c, 0, -27.2, 1.7, 1.25, '#3B2F45', 0); smile(-25.6, 1.5); break;
    case 'big': ell(c, 0, -27.4, 2.3, 3.3, '#3B2F45', 0); circ(c, -.6, -28.6, .6, 'rgba(255,255,255,.5)', 0); break;
    case 'snout': rr(c, -5, -29, 10, 6.6, 3, F.dk, 1); circ(c, -2, -26.6, .8, '#3B2F45', 0); circ(c, 2, -26.6, .8, '#3B2F45', 0); smile(-24, 1.4); break;
    case 'beak': poly(c, [[-2.2, -27.6], [2.2, -27.6], [0, -24.4]], '#F2A03D', .9); break;
    case 'bill': ell(c, 0, -25.4, 5.2, 2.5, '#F08A3C', 1); line(c, [-3.6, -25.2], [3.6, -25.2], 'rgba(59,47,69,.5)', .7); break;
    case 'frog': c.beginPath(); c.moveTo(-5.4, -26.4); c.quadraticCurveTo(0, -22.6, 5.4, -26.4); c.strokeStyle = '#3B2F45'; c.lineWidth = 1.1; c.stroke(); circ(c, -1.2, -28.6, .5, '#3B2F45', 0); circ(c, 1.2, -28.6, .5, '#3B2F45', 0); break;
  }
  if (sp.teeth) rr(c, -1.1, -24.6, 2.2, 1.9, .5, WH, .6);
  if (sp.whisk) [-1, 1].forEach(s => { line(c, [s * 6.4, -26.8], [s * 11.6, -27.8], 'rgba(59,47,69,.45)', .6); line(c, [s * 6.4, -25.6], [s * 11.6, -24.8], 'rgba(59,47,69,.45)', .6); });
  if (o.look) c.restore();
}
function critter(c, o, cx, cy) { const sp = SPECIES[o.species] || SPECIES.cat; figure(c, o, cx, cy, sp); }

// offline residents (routine only, no AI): draw to an offscreen canvas, convert to luminance, paste back
const GW = 72, GH = 92, GX = 36, GY = 76;
let grayCv = null;
function grayscale(c, cx, cy, draw) {
  const t = (c.getTransform && c.getTransform()) || null;
  const s = Math.min(12, Math.max(1, t && isFinite(t.a) ? Math.sqrt(Math.abs(t.a * t.d - t.b * t.c)) : 2));
  grayCv = grayCv || document.createElement('canvas');
  grayCv.width = Math.ceil(GW * s); grayCv.height = Math.ceil(GH * s);
  const g = grayCv.getContext('2d'); g.setTransform(s, 0, 0, s, GX * s, GY * s); draw(g, 0, 0);
  let im = null; try { im = g.getImageData(0, 0, grayCv.width, grayCv.height); } catch (e) { im = null; }
  if (im && im.data) { const d = im.data; for (let i = 0; i < d.length; i += 4) { const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; const w = v * .86 + 30; d[i] = d[i + 1] = d[i + 2] = w; } g.putImageData(im, 0, 0); }
  c.drawImage(grayCv, cx - GX, cy - GY, GW, GH);
}
// the one entry point: o.species is 'human' or an animal id; o.online === false draws in gray
function resident(c, o, cx, cy) {
  const draw = (k, x, y) => (!o.species || o.species === 'human') ? person(k, o, x, y) : critter(k, o, x, y);
  if (o.online === false) grayscale(c, cx, cy, draw); else draw(c, cx, cy);
}

const NAMES = ['Mei', 'Tom', 'Rosa', 'Kenji', 'Lena', 'Sam', 'Yuki', 'Omar', 'Grace', 'Leo', 'Ana', 'Ben'];
const PRESETS = [
  { skin: 'Warm', hair: 'Bun', hairColor: 'Black', outfit: 'Apron', color: 'Coral', acc: 'None', role: 'wants a bakery' },
  { skin: 'Light', hair: 'Short', hairColor: 'Brown', outfit: 'Overalls', color: 'Sun', acc: 'Cap', role: 'fruit stall' },
  { skin: 'Tan', hair: 'Curly', hairColor: 'Black', outfit: 'Sweater', color: 'Rose', acc: 'None', role: 'loves fishing' },
  { skin: 'Light', hair: 'Spiky', hairColor: 'Blue-gray', outfit: 'Hoodie', color: 'Sky', acc: 'Headphones', role: 'student' },
  { skin: 'Light', hair: 'Long', hairColor: 'Blonde', outfit: 'Dress', color: 'Lilac', acc: 'Flower clip', role: 'florist' },
  { skin: 'Deep', hair: 'Short', hairColor: 'Black', outfit: 'Suit', color: 'Coral', acc: 'Glasses', role: 'town clerk' },
  { skin: 'Light', hair: 'Twin tails', hairColor: 'Pink', outfit: 'School uniform', color: 'Rose', acc: 'Backpack', role: 'high schooler' },
  { skin: 'Tan', hair: 'Short', hairColor: 'Black', outfit: 'Doctor coat', color: 'Sky', acc: 'Glasses', role: 'doctor' },
  { skin: 'Warm', hair: 'Bob', hairColor: 'Chestnut', outfit: 'T-shirt', color: 'Mint', acc: 'Scarf', role: 'café owner' },
  { skin: 'Warm', hair: 'Ponytail', hairColor: 'Brown', outfit: 'T-shirt', color: 'Navy', acc: 'Cap', role: 'mail carrier' },
  { skin: 'Deep', hair: 'Curly', hairColor: 'Black', outfit: 'Dress', color: 'Sun', acc: 'None', role: 'teacher' },
  { skin: 'Light', hair: 'Short', hairColor: 'White', outfit: 'Sweater', color: 'Forest', acc: 'Glasses', role: 'retired, feeds pigeons', age: 'Elder' },
  // v2: kids, elders, new hair, uniforms
  { name: 'Nia', skin: 'Deep', hair: 'Afro', hairColor: 'Black', outfit: 'T-shirt', color: 'Sun', acc: 'None', role: 'kid, loves the swings', age: 'Kid' },
  { name: 'Hiro', skin: 'Warm', hair: 'Short', hairColor: 'Black', outfit: 'Raincoat', color: 'Sun', acc: 'Umbrella', role: 'kid, puddle jumper', age: 'Kid' },
  { name: 'Zoe', skin: 'Tan', hair: 'Braids', hairColor: 'Brown', outfit: 'School uniform', color: 'Sky', acc: 'Backpack', role: 'kid, first grader', age: 'Kid' },
  { name: 'Fumiko', skin: 'Light', hair: 'Bun', hairColor: 'White', outfit: 'Kimono robe', color: 'Lilac', acc: 'None', role: 'elder, tea house owner', age: 'Elder' },
  { name: 'Walt', skin: 'Tan', hair: 'Bald', hairColor: 'White', outfit: 'Fisher', color: 'Sky', acc: 'None', role: 'elder, old fisher', age: 'Elder', online: false },
  { name: 'Aisha', skin: 'Tan', hair: 'Hijab', hairColor: 'Blue-gray', outfit: 'Sweater', color: 'Mint', acc: 'Bag', role: 'librarian' },
  { name: 'Marco', skin: 'Warm', hair: 'Side part', hairColor: 'Brown', outfit: 'Chef', color: 'Coral', acc: 'None', role: 'chef' },
  { name: 'Dana', skin: 'Deep', hair: 'Ponytail', hairColor: 'Black', outfit: 'Firefighter', color: 'Coral', acc: 'None', role: 'firefighter' },
  { name: 'Ravi', skin: 'Tan', hair: 'Short', hairColor: 'Black', outfit: 'Police', color: 'Navy', acc: 'None', role: 'police officer' },
  { name: 'Ines', skin: 'Light', hair: 'Bob', hairColor: 'Chestnut', outfit: 'Nurse', color: 'Rose', acc: 'Earrings', role: 'nurse' },
  { name: 'Joe', skin: 'Warm', hair: 'Curly', hairColor: 'Blonde', outfit: 'Farmer', color: 'Coral', acc: 'None', role: 'farmer' },
  { name: 'Colette', skin: 'Light', hair: 'Long', hairColor: 'Pink', outfit: 'Painter', color: 'Rose', acc: 'None', role: 'painter' },
  { name: 'Kofi', skin: 'Deep', hair: 'Mohawk', hairColor: 'Blonde', outfit: 'Athlete', color: 'Mint', acc: 'None', role: 'gym coach' },
  { name: 'Lupe', skin: 'Tan', hair: 'Braids', hairColor: 'Black', outfit: 'Construction', color: 'Sun', acc: 'None', role: 'builder' },
  { name: 'Dr. Song', skin: 'Warm', hair: 'Side part', hairColor: 'Black', outfit: 'Lab coat', color: 'Sky', acc: 'Glasses', role: 'scientist' },
  { name: 'Pia', skin: 'Light', hair: 'Twin tails', hairColor: 'Blonde', outfit: 'Pajamas', color: 'Lilac', acc: 'None', role: 'night owl', online: false },
  { name: 'Tess', skin: 'Warm', hair: 'Afro', hairColor: 'Chestnut', outfit: 'Little vest', color: 'Forest', acc: 'Flower crown', role: 'park gardener' },
  { name: 'Bea', skin: 'Light', hair: 'Short', hairColor: 'Brown', outfit: 'Dress', color: 'Coral', acc: 'Bow', role: 'ice cream seller' },
];
PRESETS.forEach((p, i) => { p.name = p.name || NAMES[i]; p.species = 'human'; });
const CRITTERS = [
  { name: 'Mochi', species: 'cat', outfit: 'Apron', color: 'Rose', acc: 'Bell collar', role: 'baker' },
  { name: 'Taro', species: 'dog', outfit: 'T-shirt', color: 'Navy', acc: 'Cap', role: 'mail carrier' },
  { name: 'Hana', species: 'rabbit', outfit: 'Dress', color: 'Lilac', acc: 'Flower crown', role: 'florist' },
  { name: 'Rusty', species: 'fox', outfit: 'Suit', color: 'Sun', acc: 'Glasses', role: 'detective' },
  { name: 'Bruno', species: 'bear', outfit: 'Overalls', color: 'Forest', acc: 'None', role: 'honey seller' },
  { name: 'Bao', species: 'panda', outfit: 'Chef', color: 'Coral', acc: 'None', role: 'noodle chef' },
  { name: 'Momo', species: 'redpanda', outfit: 'Little vest', color: 'Forest', acc: 'Bandana', role: 'barista' },
  { name: 'Rocco', species: 'raccoon', outfit: 'Construction', color: 'Sun', acc: 'None', role: 'recycling crew', online: false },
  { name: 'Pip', species: 'penguin', outfit: 'Little vest', color: 'Sky', acc: 'Bow', role: 'ice cream seller' },
  { name: 'Quackers', species: 'duck', outfit: 'Fisher', color: 'Mint', acc: 'None', role: 'harbor fisher' },
  { name: 'Lily', species: 'frog', outfit: 'Raincoat', color: 'Sun', acc: 'Umbrella', role: 'weather reporter' },
  { name: 'Prof. Hoot', species: 'owl', outfit: 'Sweater', color: 'Navy', acc: 'Glasses', role: 'librarian', age: 'Elder' },
  { name: 'Nibbles', species: 'hamster', outfit: 'School uniform', color: 'Rose', acc: 'Backpack', role: 'kid, student', age: 'Kid' },
  { name: 'Fern', species: 'deer', outfit: 'Farmer', color: 'Forest', acc: 'None', role: 'park ranger' },
  { name: 'Cappy', species: 'capybara', outfit: 'Kimono robe', color: 'Mint', acc: 'None', role: 'hot spring owner' },
  { name: 'Kiki', species: 'koala', outfit: 'Nurse', color: 'Mint', acc: 'None', role: 'vet nurse', online: false },
  { name: 'Raja', species: 'tiger', outfit: 'Firefighter', color: 'Coral', acc: 'None', role: 'firefighter' },
  { name: 'Wooly', species: 'sheep', outfit: 'Sweater', color: 'Lilac', acc: 'Scarf', role: 'elder, knitter', age: 'Elder' },
  { name: 'Suki', species: 'cat', fur: 'Charcoal', pattern: 'Socks', outfit: 'Police', color: 'Navy', acc: 'None', role: 'police officer' },
  { name: 'Biscuit', species: 'dog', fur: 'Cream', pattern: 'Patch', outfit: 'Athlete', color: 'Coral', acc: 'None', role: 'lifeguard' },
];
const pick = a => a[Math.floor(Math.random() * a.length)];
function randomResident(species) {
  const sp = species || (Math.random() < .5 ? 'human' : pick(SPECIES_IDS)), S = SPECIES[sp];
  const o = { species: sp, age: Math.random() < .7 ? 'Adult' : pick(['Kid', 'Elder']), skin: pick(Object.keys(SKIN)), hair: pick(HAIR), hairColor: pick(Object.keys(HAIRCOL)), outfit: pick(OUTFIT), color: pick(Object.keys(OUTCOL)), acc: Math.random() < .45 ? 'None' : pick(ACC.slice(1)) };
  o.fur = S && Math.random() < .6 ? S.fur : pick(Object.keys(FUR)); o.pattern = S && Math.random() < .6 ? (S.pattern || 'Plain') : pick(PATTERN);
  return o;
}
const randomPerson = () => randomResident('human');

