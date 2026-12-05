// Builds agent-town-zone-map.html (static SVG + small runtime script) and runs layout checks.
const fs = require('fs');
const OUT = process.argv[2];
const C = 20, COLS = 80, ROWS = 56, W = COLS * C, H = ROWS * C;
const p = v => +(v * C).toFixed(1);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const problems = [];

// ---------- curve helpers (Catmull-Rom to cubic Bezier, in cell units) ----------
function spline(pts, closed) {
  const n = pts.length, g = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = '';
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${p(c1[0])},${p(c1[1])} ${p(c2[0])},${p(c2[1])} ${p(p2[0])},${p(p2[1])}`;
  }
  return d;
}
const M = pt => `M${p(pt[0])},${p(pt[1])}`;
const L = pt => `L${p(pt[0])},${p(pt[1])}`;
const open = pts => M(pts[0]) + spline(pts, false);
const blob = pts => M(pts[0]) + spline(pts, true) + 'Z';
function interp(pts, t, ki, vi) { // piecewise linear lookup
  if (t <= pts[0][ki]) return pts[0][vi];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][ki]) {
    const a = pts[i - 1], b = pts[i]; return a[vi] + (b[vi] - a[vi]) * (t - a[ki]) / (b[ki] - a[ki]);
  }
  return pts[pts.length - 1][vi];
}

// ---------- terrain ----------
const MOUNT = [[0, 9.2], [6, 10], [12, 8.6], [18, 9.5], [24, 7.6], [30, 8], [34, 6.2], [42, 5.4], [50, 6], [55, 4.2], [60, 2.2], [64, 0]];
const mountY = x => x >= 64 ? -1 : interp(MOUNT, x, 0, 1);
const COAST = [[69, 0], [70, 8], [69.2, 16], [68.6, 21], [69, 26], [69.6, 32], [70.2, 36], [69.8, 40], [68, 44], [66.8, 50], [67.5, 56]]; // [x,y]
const coastX = y => interp(COAST, y, 1, 0);
const LAKE = { cx: 42, cy: 12.5, rx: 8.5, ry: 5 };
const RIVER = [[49.5, 14.5], [53, 17.2], [57, 17.8], [61, 19.5], [65, 20.3], [69.5, 21.6]];
const DESERT = [[0, 33.8], [6, 34.2], [14, 34.6], [20, 35.5], [24, 38.5], [25.5, 44], [24.5, 50], [26, 56]];
const OASIS = { cx: 7, cy: 48.6 };
function beachPoly(y0, y1) {
  const a = [], b = [];
  for (let y = y0; y <= y1 + 1e-6; y += 1.2) { const yy = Math.min(y, y1); a.push([coastX(yy) - 2.6, yy]); b.push([coastX(yy) + 0.6, yy]); }
  return M(a[0]) + spline(a, false) + L(b[b.length - 1]) + b.reverse().slice(1).map(L).join('') + 'Z';
}
const FORESTS = [
  [[0, 10.5], [5, 11], [9, 13.2], [10, 19], [8.6, 26], [9.6, 31], [6, 33.2], [0, 33.4], [-2, 22]],
  [[51, 7], [56, 4.6], [62, 2.2], [68.5, 1], [69, 8], [68.4, 14], [66.5, 18.3], [60, 16.6], [55, 15.2], [51.6, 11]],
  [[29, 10], [33, 9.6], [32.2, 14], [33.2, 19], [30.4, 21], [28.6, 16]],
  [[53.5, 50.8], [60, 50.4], [65.4, 51.2], [66, 57], [53, 57]],
];
const FARMS = [
  { pts: [[11, 14], [17, 11.6], [23, 10.6], [26.5, 13], [27, 20], [23.4, 23], [23, 32.4], [11, 32.4], [10.3, 23]], pat: 'p-field' },
  { pts: [[26.8, 50.7], [39, 50.5], [52.2, 50.7], [52.6, 57], [27.6, 57]], pat: 'p-field2' },
];
const HILLS = [{ cx: 58, cy: 10.6, rx: 4, ry: 2.6, name: 'Windy Hill' }, { cx: 58.6, cy: 53.4, rx: 3.6, ry: 1.9, name: 'Kite Hill' }];

// ---------- roads ----------
// Straight town roads occupy one grid cell in width; listed as cell rects for checks and centre lines for drawing.
const STREETS = [
  { name: 'Main Avenue', main: true, a: [10, 33.5], b: [66, 33.5] },
  { name: 'Ring Road N', a: [28, 22.5], b: [65, 22.5] },
  { name: 'Ring Road S', a: [28, 45.5], b: [65, 45.5] },
  { name: 'Ring Road W', a: [28.5, 22], b: [28.5, 46] },
  { name: 'Ring Road E', a: [60.5, 22], b: [60.5, 46] },
  { name: 'School Street', a: [36.5, 22], b: [36.5, 46] },
  { name: 'Lake Street', a: [44.5, 18], b: [44.5, 52.6] },
  { name: 'Market Street', a: [52.5, 22], b: [52.5, 46] },
  { name: 'Orchard Street', a: [28, 28.5], b: [61, 28.5] },
  { name: 'Park Street', a: [28, 39.5], b: [61, 39.5] },
  { name: 'Coast Road', a: [64.5, 22], b: [64.5, 49.6] },
];
const roadCells = STREETS.map(s => {
  const x0 = Math.floor(Math.min(s.a[0], s.b[0])), y0 = Math.floor(Math.min(s.a[1], s.b[1]));
  const x1 = Math.ceil(Math.max(s.a[0], s.b[0])), y1 = Math.ceil(Math.max(s.a[1], s.b[1]));
  return { name: s.name, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
});
const PASS = [[28.5, 22.5], [26.4, 19], [24, 15.5], [22.6, 11], [22, 7], [21.2, 3], [21, -0.5]];
const DROAD = [[22.5, 33.5], [21.2, 37], [20.6, 42.4], [16, 45.6], [9.4, 47.6]];
const RAIL = `M${p(-1)},${p(53)}C${p(10)},${p(53)} ${p(16)},${p(49.5)} ${p(24)},${p(49.5)}L${p(64.6)},${p(49.5)}`;

// ---------- zones (x, y, w, h in lots) ----------
const T = {
  com: { name: 'Commercial', fill: '#FFCF9C' }, res: { name: 'Residential', fill: '#FFEE9E' },
  civ: { name: 'Civic and services', fill: '#D8C6F4' }, inf: { name: 'Infrastructure', fill: '#C9D2DE' },
  grn: { name: 'Green and leisure', fill: '#A9E090' }, ind: { name: 'Industry', fill: '#EBB09A' },
  emp: { name: 'Empty lot', fill: '#FFFDF6' },
};
const Z = (t, x, y, w, h, label, owner, opt) => Object.assign({ t, x, y, w, h, label, owner }, opt || {});
const zones = [
  // commercial
  Z('com', 37, 29, 7, 4, 'Downtown Shops'), Z('com', 45, 34, 4, 5, 'Market\nSquare'),
  Z('com', 61, 34, 3, 5, 'Harbor\nStreet\nShops'), Z('com', 53, 29, 4, 4, 'Office\nBlock'), Z('com', 45, 40, 4, 5, 'Station\nShops'),
  // residential
  Z('res', 29, 23, 7, 5, 'Maple Apartments'), Z('res', 29, 29, 7, 4, 'Old Town Houses'), Z('res', 29, 34, 4, 5, 'Garden\nHouses'),
  Z('res', 33, 34, 3, 2, 'House lot', 'Owned by Mei'), Z('res', 33, 36, 3, 3, 'House lot', 'Owned by Tom'),
  Z('res', 53, 34, 7, 5, 'Bayview Apartments'), Z('res', 37, 40, 4, 5, 'South\nHouses'), Z('res', 53, 40, 7, 5, 'Harbor Row Houses'),
  Z('res', 61, 23, 3, 6, 'Seaside\nVillas'), Z('res', 12, 29, 6, 4, 'Farm Village'),
  // civic
  Z('civ', 37, 23, 4, 5, 'School'), Z('civ', 41, 23, 3, 3, 'Library'), Z('civ', 45, 23, 7, 5, 'Lakeview College'),
  Z('civ', 53, 23, 4, 5, 'Hospital'), Z('civ', 45, 29, 3, 4, 'Town\nHall', 'Town land'), Z('civ', 48, 29, 2, 2, 'Post\nOffice'),
  Z('civ', 50, 29, 2, 2, 'Police'), Z('civ', 48, 31, 4, 2, 'Fire Station'), Z('civ', 49, 34, 3, 2, 'Clinic'),
  // infrastructure
  Z('inf', 57, 29, 3, 4, 'Bus\nDepot'), Z('inf', 45, 46, 6, 3, 'Train Station'), Z('inf', 65, 34, 4, 6, 'Harbor'),
  Z('inf', 12, 38, 6, 4, 'Solar Field', 'Town land'), Z('inf', 3, 37, 6, 3, 'Wind Farm'), Z('inf', 45, 19, 4, 3, 'Water\nWorks'),
  Z('inf', 29, 46, 5, 3, 'Waste and\nRecycling'), Z('inf', 33, 51, 11, 3, 'Airfield'),
  // green
  Z('grn', 37, 34, 7, 5, 'Central Park', 'Town land'), Z('grn', 37, 19, 7, 3, 'Lakeside Park'), Z('grn', 29, 40, 7, 5, 'Sports Field'),
  Z('grn', 24, 3, 5, 3, 'Campground', null, { onMountain: true }), Z('grn', 24, 24, 4, 4, 'Cemetery'),
  // industry
  Z('ind', 35, 46, 9, 3, 'Workshops'), Z('ind', 52, 46, 5, 3, 'Factory'),
  // empty lots
  Z('emp', 41, 26, 3, 2, 'Empty lot', 'For sale'), Z('emp', 57, 23, 3, 2, 'Empty lot', 'For sale'), Z('emp', 57, 25, 3, 3, 'Empty lot', 'Town land'),
  Z('emp', 49, 36, 3, 3, 'Empty lot', 'Town land'), Z('emp', 41, 40, 3, 2, 'Empty lot', 'For sale'), Z('emp', 41, 42, 3, 3, 'Empty lot', 'For sale'),
  Z('emp', 49, 40, 3, 2, 'Empty lot', 'For sale'), Z('emp', 49, 42, 3, 3, 'Empty lot', 'Town land'), Z('emp', 61, 29, 3, 4, 'Empty\nlot', 'For sale'),
  Z('emp', 61, 40, 3, 5, 'Empty\nlot', 'Town land'), Z('emp', 19, 30, 3, 3, 'Farm plot', 'For sale'), Z('emp', 58, 46, 5, 3, 'Empty lot', 'For sale'),
];

// ---------- checks ----------
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1]; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy); t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
const polyDist = (px, py, pts) => Math.min(...pts.slice(1).map((b, i) => segDist(px, py, pts[i], b)));
zones.forEach((z, i) => {
  const id = `${z.label.replace(/\n/g, ' ')} (${z.x},${z.y})`;
  if (![z.x, z.y, z.w, z.h].every(Number.isInteger)) problems.push(`not on grid: ${id}`);
  if (z.x < 0 || z.y < 0 || z.x + z.w > COLS || z.y + z.h > ROWS) problems.push(`off map: ${id}`);
  for (let j = i + 1; j < zones.length; j++) if (hit(z, zones[j])) problems.push(`zones overlap: ${id} / ${zones[j].label}`);
  roadCells.forEach(r => { if (hit(z, r)) problems.push(`zone on road: ${id} / ${r.name}`); });
  for (let sx = 0; sx <= z.w; sx += 0.5) for (let sy = 0; sy <= z.h; sy += 0.5) {
    const x = z.x + sx, y = z.y + sy;
    if (((x - LAKE.cx) / (LAKE.rx + 0.4)) ** 2 + ((y - LAKE.cy) / (LAKE.ry + 0.4)) ** 2 < 1) problems.push(`zone in lake: ${id}`);
    if (x > coastX(y) + 0.01) problems.push(`zone in sea: ${id}`);
    if (polyDist(x, y, RIVER) < 0.9) problems.push(`zone on river: ${id}`);
    if (Math.hypot(x - OASIS.cx, y - OASIS.cy) < 2.4) problems.push(`zone on oasis: ${id}`);
    if (!z.onMountain && y < mountY(x) + 0.3) problems.push(`zone on mountains: ${id}`);
    if (y > 49.2 && y < 49.8 && x > 24) problems.push(`zone on railway: ${id}`);
    if (polyDist(x, y, PASS) < 0.6 || polyDist(x, y, DROAD) < 0.6) problems.push(`zone on country road: ${id}`);
  }
});

// ---------- labels ----------
const CW = 0.57; // rough Fredoka glyph width / font-size
const boxes = []; // label bounding boxes for overlap checks, px
function addBox(name, cx, cy, w, h, kind) { boxes.push({ name, x: cx - w / 2, y: cy - h / 2, w, h, kind }); }
let labelSvg = '', ownerSvg = '';
zones.forEach(z => {
  const lines = z.label.split('\n'), own = z.owner;
  const maxChars = Math.max(...lines.map(s => s.length), own ? own.length * 0.82 : 0);
  const rows = lines.length + (own ? 0.95 : 0);
  let f = Math.min(13.5, (z.w * C - 8) / (maxChars * CW), (z.h * C - 6) / (rows * 1.14));
  f = Math.floor(f * 2) / 2;
  if (f < 7) problems.push(`label too small (${f}px): ${z.label.replace(/\n/g, ' ')}`);
  const of = Math.max(6.5, +(f * 0.82).toFixed(1)), lh = f * 1.12;
  const cx = (z.x + z.w / 2) * C, cy = (z.y + z.h / 2) * C;
  const blockH = lines.length * lh + (own ? of * 1.2 : 0);
  let y = cy - blockH / 2 + lh * 0.78;
  lines.forEach(s => { labelSvg += `<text x="${cx}" y="${y.toFixed(1)}" font-size="${f}">${esc(s)}</text>`; y += lh; });
  if (own) ownerSvg += `<text x="${cx}" y="${(y - lh + of * 1.15 + lh * 0.1).toFixed(1)}" font-size="${of}">${esc(own)}</text>`;
  addBox(z.label.replace(/\n/g, ' '), cx, cy, maxChars * CW * f, blockH, 'zone');
});

const REGIONS = [ // [text, x, y, size, rotate, class]
  ['Pine Mountains', 40.5, 3.2, 28, 0], ['Mirror Lake', 42, 13.1, 24, 0, 'water'], ['Sunset Desert', 9.5, 44.2, 26, 0],
  ['Gull Bay', 75.2, 29, 26, 0, 'water'], ['Open Sea', 75.4, 46.5, 20, 0, 'water'], ['Whisper Woods', 4.9, 21, 19, 0],
  ['Fern Forest', 61.5, 5.6, 19, 0], ['Green Acres', 17, 20.5, 20, 0], ['South Fields', 49, 54, 15, 0],
  ['Windy Hill', 58, 11, 12, 0], ['Kite Hill', 58.6, 53.8, 12, 0], ['Silver River', 57.2, 16.4, 10.5, 9, 'water'],
  ['Sunny Beach', 67.6, 27.6, 11.5, 90], ['Shell Beach', 66.2, 47, 11.5, 86], ['Oasis', 7, 51.3, 11.5, 0],
  ['Mountain Pass', 18.2, 5.6, 11.5, 0], ['Pier', 72.6, 35.2, 10.5, 0, 'water'], ['Dunes', 18, 53, 12, 0],
];
let regionSvg = '';
REGIONS.forEach(([s, x, y, f, rot, cls]) => {
  const X = x * C, Y = y * C;
  regionSvg += `<text x="${X}" y="${Y}" font-size="${f}"${cls ? ` class="${cls}"` : ''}${rot ? ` transform="rotate(${rot} ${X} ${Y})"` : ''}>${esc(s)}</text>`;
  const w = s.length * (CW * f + 1.2), h = f * 1.1;
  const vertical = Math.abs(rot) > 45;
  addBox(s, X, Y - f * 0.33, vertical ? h : w, vertical ? w : h, 'region');
});
const STREETNAMES = [ // [text, x, y, rotate]
  ['Main Avenue', 32.5, 33.5, 0], ['Main Avenue', 56.5, 33.5, 0], ['Ring Road', 40.5, 22.5, 0], ['Ring Road', 48.5, 45.5, 0],
  ['Lake Street', 44.5, 36.5, -90], ['Market Street', 52.5, 25.5, -90], ['School Street', 36.5, 42.5, -90],
  ['Coast Road', 64.5, 27, -90], ['Orchard Street', 32.5, 28.5, 0], ['Park Street', 56.5, 39.5, 0],
  ['Pass Road', 23.4, 12.6, 76], ['Desert Road', 20.9, 39.8, 84], ['Sand Line railway', 20, 50.45, 0], ['Farm Lane', 16, 33.5, 0],
];
let streetSvg = '';
STREETNAMES.forEach(([s, x, y, rot]) => {
  const X = x * C, Y = y * C;
  streetSvg += `<text x="${X}" y="${Y + 2.8}"${rot ? ` transform="rotate(${rot} ${X} ${Y})"` : ''}>${esc(s)}</text>`;
});
// label overlap checks: region vs region, region vs zone rectangle
const bhit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
boxes.forEach((a, i) => {
  if (a.x < 2 || a.y < 2 || a.x + a.w > W - 2 || a.y + a.h > H - 2) problems.push(`label off map: ${a.name}`);
  for (let j = i + 1; j < boxes.length; j++) { const b = boxes[j]; if ((a.kind === 'region' || b.kind === 'region') && bhit(a, b)) problems.push(`labels overlap: ${a.name} / ${b.name}`); }
  if (a.kind === 'region') zones.forEach(z => { if (bhit(a, { x: z.x * C, y: z.y * C, w: z.w * C, h: z.h * C })) problems.push(`region label on zone: ${a.name} / ${z.label.replace(/\n/g, ' ')}`); });
});

// ---------- svg assembly ----------
const INK = '#4A4358';
const peaks = [[4, 5], [9, 3.4], [14, 5.6], [17, 2.4], [31, 4.6], [33.5, 2.2], [48, 3.6], [52, 2], [56.5, 1.6], [12, 1.6], [2.5, 1.8], [29.5, 1.4]];
const peakSvg = peaks.map(([x, y], i) => { const s = (i % 3 === 0 ? 1.5 : 1.15) * C, X = x * C, Y = y * C;
  return `<path d="M${X - s},${Y + s * 0.8}L${X},${Y - s * 0.8}L${X + s},${Y + s * 0.8}Z" fill="#C3BBD0" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M${X - s * 0.36},${(Y - s * 0.22).toFixed(1)}L${X},${Y - s * 0.8}L${X + s * 0.36},${(Y - s * 0.22).toFixed(1)}L${X + s * 0.12},${(Y - s * 0.36).toFixed(1)}L${X - s * 0.1},${(Y - s * 0.16).toFixed(1)}Z" fill="#FFFFFF" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`; }).join('');
const dunes = [[4, 42], [14, 48.8], [20, 47.5], [3, 54.6], [12, 55], [22, 53.6], [17.5, 36.4], [2.5, 45.6], [21.5, 44.6]].map(([x, y]) =>
  `<path d="M${p(x - 1.3)},${p(y)}Q${p(x)},${p(y - 0.9)} ${p(x + 1.3)},${p(y)}"/>`).join('');
const streetD = STREETS.filter(s => !s.main).map(s => M(s.a) + L(s.b)).join('');
const mainD = STREETS.filter(s => s.main).map(s => M(s.a) + L(s.b)).join('');
const countryD = open(PASS) + open(DROAD);
const zoneSvg = zones.map(z => `<rect class="z z-${z.t}" x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');
const gridSvg = zones.map(z => `<rect x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');
const lakeD = `<ellipse cx="${p(LAKE.cx)}" cy="${p(LAKE.cy)}" rx="${p(LAKE.rx)}" ry="${p(LAKE.ry)}"`;
const lakeBlob = blob([[33.5, 12.5], [35.5, 9.2], [40, 7.6], [45.5, 7.8], [49.6, 10], [50.5, 13], [48.6, 16], [43, 17.5], [37.5, 16.6], [34.6, 15]]);

const svg = `<svg id="map" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="mapTitle mapDesc">
<title id="mapTitle">Agent Town zone map</title>
<desc id="mapDesc">Top-down plan, 80 by 56 lots. Pine Mountains run along the north with a pass road. Mirror Lake sits north of the town and Silver River flows from it east to Gull Bay. The town is a ring of streets around Main Avenue with shops, homes, civic buildings, parks and empty lots. Sunset Desert with a solar field, wind farm and oasis is in the south-west; farmland and forest lie to the west and south; the beach, harbor and sea are on the east.</desc>
<defs>
<pattern id="p-mount" width="34" height="26" patternUnits="userSpaceOnUse"><path d="M4,20l6,-11l6,11M21,10l5,-8l5,8" fill="none" stroke="#9A90AC" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></pattern>
<pattern id="p-sand" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="4" cy="5" r="1.1" fill="#DDBB70"/><circle cx="13" cy="13" r="1.1" fill="#DDBB70"/></pattern>
<pattern id="p-wave" width="44" height="22" patternUnits="userSpaceOnUse"><path d="M3,7q4,-4 8,0t8,0M25,18q4,-4 8,0t8,0" fill="none" stroke="#6FB6D8" stroke-width="1.2" stroke-linecap="round"/></pattern>
<pattern id="p-forest" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.4" fill="#86C27A"/><circle cx="17" cy="16" r="3.4" fill="#86C27A"/></pattern>
<pattern id="p-field" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0,6H12" stroke="#C6CF72" stroke-width="1.4"/></pattern>
<pattern id="p-field2" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0,6H12" stroke="#C6CF72" stroke-width="1.4"/></pattern>
<pattern id="p-grid" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".3" stroke-width=".8"/></pattern>
<pattern id="p-grid-wide" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".09" stroke-width=".8"/></pattern>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="14"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="#E2F1CB"/>
<g id="terrain" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round">
${FARMS.map(f => `<path d="${blob(f.pts)}" fill="#EEF0B4"/><path d="${blob(f.pts)}" fill="url(#${f.pat})" stroke="none"/>`).join('\n')}
${FORESTS.map(f => `<path d="${blob(f)}" fill="#A8D99A"/><path d="${blob(f)}" fill="url(#p-forest)" stroke="none"/>`).join('\n')}
${HILLS.map(h => `<ellipse cx="${p(h.cx)}" cy="${p(h.cy)}" rx="${p(h.rx)}" ry="${p(h.ry)}" fill="#D3EBB2"/><ellipse cx="${p(h.cx)}" cy="${p(h.cy - 0.15)}" rx="${p(h.rx * 0.66)}" ry="${p(h.ry * 0.62)}" fill="#DEF1C2" stroke-width=".8" stroke-dasharray="4 3"/>`).join('\n')}
<path d="${M(DESERT[0])}${spline(DESERT, false)}L${p(-1)},${p(57)}L${p(-1)},${p(33.8)}Z" fill="#F7E2A8"/>
<path d="${M(DESERT[0])}${spline(DESERT, false)}L${p(-1)},${p(57)}L${p(-1)},${p(33.8)}Z" fill="url(#p-sand)" stroke="none"/>
<g fill="none" stroke="#C9A257" stroke-width="1.6" stroke-linecap="round">${dunes}</g>
<circle cx="${p(OASIS.cx)}" cy="${p(OASIS.cy)}" r="${p(2)}" fill="#A9E090"/><ellipse cx="${p(OASIS.cx)}" cy="${p(OASIS.cy)}" rx="${p(1.15)}" ry="${p(0.85)}" fill="#A6DBF0"/>
<path d="M${p(-1)},${p(-1)}L${p(-1)},${p(9.2)}${L(MOUNT[0])}${spline(MOUNT, false)}L${p(64)},${p(-1)}Z" fill="#DAD3E4"/>
<path d="M${p(-1)},${p(-1)}L${p(-1)},${p(9.2)}${L(MOUNT[0])}${spline(MOUNT, false)}L${p(64)},${p(-1)}Z" fill="url(#p-mount)" stroke="none"/>
${peakSvg}
<path d="${beachPoly(22.8, 33.4)}" fill="#FBEBBE"/><path d="${beachPoly(22.8, 33.4)}" fill="url(#p-sand)" stroke="none"/>
<path d="${beachPoly(40.6, 56.5)}" fill="#FBEBBE"/><path d="${beachPoly(40.6, 56.5)}" fill="url(#p-sand)" stroke="none"/>
<path d="${open(RIVER)}" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
<path d="${M(COAST[0])}${spline(COAST, false)}L${p(81)},${p(56)}L${p(81)},0Z" fill="#A6DBF0"/>
<path d="${M(COAST[0])}${spline(COAST, false)}L${p(81)},${p(56)}L${p(81)},0Z" fill="url(#p-wave)" stroke="none"/>
<path d="${lakeBlob}" fill="#A6DBF0"/><path d="${lakeBlob}" fill="url(#p-wave)" stroke="none"/>
<path d="${open(RIVER)}" fill="none" stroke="#A6DBF0" stroke-width="12.6" stroke-linecap="round"/>
<g stroke="${INK}" stroke-width="7" stroke-linecap="round"><path d="M${p(69)},${p(36)}H${p(73.4)}M${p(69)},${p(38.4)}H${p(72)}"/></g>
<g stroke="#E9DCC0" stroke-width="4.6" stroke-linecap="round"><path d="M${p(69)},${p(36)}H${p(73.4)}M${p(69)},${p(38.4)}H${p(72)}"/></g>
</g>
<rect id="gridWide" width="${W}" height="${H}" fill="url(#p-grid-wide)"/>
<g id="rail" fill="none"><path d="${RAIL}" stroke="${INK}" stroke-width="6"/><path d="${RAIL}" stroke="#FFFDF6" stroke-width="3.4" stroke-dasharray="7 6"/></g>
<g id="roads" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="${countryD}" stroke="${INK}" stroke-width="8.4"/><path d="${streetD}" stroke="${INK}" stroke-width="11"/><path d="${mainD}" stroke="${INK}" stroke-width="15"/>
<path d="${countryD}" stroke="#FFF6DE" stroke-width="6"/><path d="${streetD}" stroke="#FFFAEC" stroke-width="8.6"/><path d="${mainD}" stroke="#FFFAEC" stroke-width="12.6"/>
<path d="${mainD}" stroke="#E5C97A" stroke-width="1.2" stroke-dasharray="8 7"/>
</g>
<g id="zones" stroke="${INK}" stroke-width="1.3">${zoneSvg}</g>
<g id="g-grid" fill="url(#p-grid)">${gridSvg}</g>
<g id="g-streets" class="street">${streetSvg}</g>
<g id="g-regions" class="region">${regionSvg}</g>
<g id="g-labels" class="zl">${labelSvg}</g>
<g id="g-owners" class="own">${ownerSvg}</g>
<g id="furniture">
<g transform="translate(${p(76.6)} ${p(6)})"><circle r="26" fill="#FFFDF6" stroke="${INK}" stroke-width="1.3"/><path d="M0,-20L6,0L0,20L-6,0Z" fill="#FFFDF6" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M0,-20L6,0H-6Z" fill="#E8826A" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><text y="-30" class="fx" font-size="13">N</text></g>
<g transform="translate(${p(71.2)} ${p(52.2)})"><rect width="${p(8)}" height="${p(2.9)}" rx="10" fill="#FFFDF6" stroke="${INK}" stroke-width="1.3"/><rect x="14" y="14" width="${C}" height="${C}" fill="#FFEE9E" stroke="${INK}" stroke-width="1.2"/><text x="44" y="22" class="fx fx-l" font-size="12">1 square = 1 lot</text><text x="44" y="38" class="fx fx-l fx-s" font-size="10">Map is 80 x 56 lots</text></g>
</g>
</g>
<rect x=".7" y=".7" width="${W - 1.4}" height="${H - 1.4}" rx="14" fill="none" stroke="${INK}" stroke-width="1.4"/>
</svg>`;

// ---------- page ----------
const legendZones = Object.entries(T).map(([k, v]) => `<li><span class="sw${k === 'emp' ? ' sw-dash' : ''}" style="background:${v.fill}"></span>${v.name}${k === 'emp' ? ' (for sale or town land)' : ''}</li>`).join('\n      ');
const legendTerrain = [
  ['Mountains', '#DAD3E4', 'tri'], ['Lake, river and sea', '#A6DBF0', 'wave'], ['Desert and beach sand', '#F7E2A8', 'dot'],
  ['Forest', '#A8D99A', 'ring'], ['Farmland', '#EEF0B4', 'stripe'], ['Meadow and hills', '#E2F1CB', ''],
].map(([n, c, k]) => `<li><span class="sw sw-${k}" style="background-color:${c}"></span>${n}</li>`).join('\n      ');
const cards = [
  ['Downtown', 'com', 'Downtown Shops, Market Square, the Office Block and Station Shops sit along Main Avenue, with Harbor Street Shops down by the water.'],
  ['Homes', 'res', 'Two apartment districts, three house districts, Seaside Villas by the beach and a Farm Village out west, plus house lots owned by Mei and Tom.'],
  ['Civic', 'civ', 'Town Hall, post office, police and fire station share one block, with the school, library, college, hospital and clinic close by.'],
  ['Infrastructure', 'inf', 'Train station and bus depot in town, the harbor on the bay, water works at the lake, a solar field and wind farm in the desert, recycling and an airfield in the south.'],
  ['Nature', 'grn', 'Central Park, Lakeside Park, the sports field, cemetery and a mountain campground, surrounded by lake, river, forest, hills, desert and beach.'],
  ['Industry', 'ind', 'Workshops and a factory line the railway south of the ring road, kept away from most homes.'],
  ['Empty lots', 'emp', 'Twelve empty lots are spread around town, seven for sale and five held as town land, ready for residents to buy and build on.'],
].map(([h, k, s]) => `<article class="card"><h3><span class="sw${k === 'emp' ? ' sw-dash' : ''}" style="background:${T[k].fill}"></span>${h}</h3><p>${s}</p></article>`).join('\n    ');

const script = fs.readFileSync(__dirname + '/runtime.js', 'utf8');
const css = fs.readFileSync(__dirname + '/page.css', 'utf8');
const html = `<title>Agent Town Zone Map</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${css}${Object.entries(T).map(([k, v]) => `.z-${k}{fill:${v.fill}}`).join('')}
</style>

<div class="wrap">
  <header>
    <div>
      <h1>Agent Town Zone Map</h1>
      <p class="lede">A plain map of zones and terrain, before any buildings or residents.</p>
    </div>
    <div class="toggle" role="group" aria-label="Map layers">
      <button id="tLabels" type="button" aria-pressed="true">Labels</button>
      <button id="tGrid" type="button" aria-pressed="true">Grid</button>
      <button id="tOwners" type="button" aria-pressed="true">Owners</button>
    </div>
  </header>

  <section aria-label="Map">
    <div class="mapbar">
      <p class="sec-note">1 square = 1 lot. The map is 80 lots wide and 56 lots tall. Scroll or drag the map to move around.</p>
      <div class="zoom" role="group" aria-label="Zoom">
        <button id="zOut" type="button" aria-label="Zoom out">&minus;</button>
        <button id="zFit" type="button">Fit</button>
        <button id="zIn" type="button" aria-label="Zoom in">+</button>
        <span id="zPct" class="count" aria-live="polite">100%</span>
      </div>
    </div>
    <div class="paper" id="paper" tabindex="0" role="group" aria-label="Scrollable map">
${svg}
    </div>
  </section>

  <section>
    <div class="sec-head"><h2>Legend</h2><span class="count">zone colours match the map</span></div>
    <div class="legend">
      <div><h3>Zones</h3><ul>
      ${legendZones}
      </ul></div>
      <div><h3>Terrain</h3><ul>
      ${legendTerrain}
      </ul></div>
      <div><h3>Lines</h3><ul>
      <li><span class="ln ln-ave"></span>Main avenue</li>
      <li><span class="ln ln-road"></span>Streets and country roads</li>
      <li><span class="ln ln-rail"></span>Railway</li>
      <li><span class="sw sw-grid"></span>Lot grid inside a zone</li>
      </ul></div>
    </div>
  </section>

  <section>
    <div class="sec-head"><h2>Districts</h2><span class="count">${zones.length} zones</span></div>
    <div class="grid">
    ${cards}
    </div>
  </section>
</div>

<script>
${script}</script>
`;
if (problems.length) { console.log('PROBLEMS:\n' + [...new Set(problems)].join('\n')); }
else console.log('layout checks passed: ' + zones.length + ' zones, ' + roadCells.length + ' streets, ' + boxes.length + ' labels');
if (OUT) { fs.writeFileSync(OUT, html); console.log('wrote', OUT, html.length, 'bytes'); }
fs.writeFileSync(__dirname + '/map.svg', svg.replace('<svg ', '<svg width="1600" height="1120" '));
console.log(zones.map(z => `${z.t}|${z.label.replace(/\n/g, ' ')}|${z.w}x${z.h}|${z.owner || ''}`).join('\n'));
process.exitCode = problems.length ? 1 : 0;
