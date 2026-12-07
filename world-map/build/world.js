// ---------- world: plan -> tile grid -> seeded placements -> renderer ----------
const World = (() => {
const S = 3, LW = 80, LH = 56, COLS = LW * S, ROWS = LH * S, CH = 16, N = COLS * ROWS;
const ZK = (typeof window !== 'undefined' && window.ZoneKit) || null;
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pk = (r, a) => a[Math.floor(r() * a.length) % a.length];
function shuffled(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- plan data (lot units), copied from the zone map ----------
function samp(pts, closed, k) {
  k = k || 8; const n = pts.length, g = i => closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))], out = [], last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(a => .5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } }
  if (!closed) out.push(pts[n - 1]); return out;
}
function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1); t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
function lineDist(p, x, y) { let m = 1e9; for (let i = 1; i < p.length; i++) { const d = segDist(x, y, p[i - 1], p[i]); if (d < m) m = d; } return m; }
function interp(pts, t, ki, vi) { if (t <= pts[0][ki]) return pts[0][vi]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][ki]) { const a = pts[i - 1], b = pts[i]; return a[vi] + (b[vi] - a[vi]) * (t - a[ki]) / (b[ki] - a[ki]); } return pts[pts.length - 1][vi]; }
const MOUNT = [[0, 9.2], [6, 10], [12, 8.6], [18, 9.5], [24, 7.6], [30, 8], [34, 6.2], [42, 5.4], [50, 6], [55, 4.2], [60, 2.2], [64, 0]];
const mountY = x => x >= 64 ? -1 : interp(MOUNT, x, 0, 1);
const COAST = [[69, 0], [70, 8], [69.2, 16], [68.6, 21], [69, 26], [69.6, 32], [70.2, 36], [69.8, 40], [68, 44], [66.8, 50], [67.5, 56]];
const coastX = y => interp(COAST, y, 1, 0);
const LAKE = samp([[33.5, 12.5], [35.5, 9.2], [40, 7.6], [45.5, 7.8], [49.6, 10], [50.5, 13], [48.6, 16], [43, 17.5], [37.5, 16.6], [34.6, 15]], true);
const RIVER = samp([[49.5, 14.5], [53, 17.2], [57, 17.8], [61, 19.5], [65, 20.3], [69.5, 21.6], [71, 22]], false);
const DESERT = samp([[0, 33.8], [6, 34.2], [14, 34.6], [20, 35.5], [24, 38.5], [25.5, 44], [24.5, 50], [26, 56]], false).concat([[26, 57], [-1, 57], [-1, 33.8]]);
const OASIS = { cx: 7, cy: 48.6 };
const FORESTS = [
  [[0, 10.5], [5, 11], [9, 13.2], [10, 19], [8.6, 26], [9.6, 31], [6, 33.2], [0, 33.4], [-2, 22]],
  [[51, 7], [56, 4.6], [62, 2.2], [68.5, 1], [69, 8], [68.4, 14], [66.5, 18.3], [60, 16.6], [55, 15.2], [51.6, 11]],
  [[29, 10], [33, 9.6], [32.2, 14], [33.2, 19], [30.4, 21], [28.6, 16]],
  [[53.5, 50.8], [60, 50.4], [65.4, 51.2], [66, 57], [53, 57]],
].map(f => samp(f, true));
const FOREST_NAMES = ['Whisper Woods', 'Fern Forest', 'Lakeside Grove', 'Kite Hill Woods'];
const FARMS = [[[11, 14], [17, 11.6], [23, 10.6], [26.5, 13], [27, 20], [23.4, 23], [23, 32.4], [11, 32.4], [10.3, 23]], [[26.8, 50.7], [39, 50.5], [52.2, 50.7], [52.6, 57], [27.6, 57]]].map(f => samp(f, true));
const HILLS = [{ cx: 58, cy: 10.6, rx: 4, ry: 2.6, name: 'Windy Hill' }, { cx: 58.6, cy: 53.4, rx: 3.6, ry: 1.9, name: 'Kite Hill' }];
const HST = [['Main Avenue', 33, 10, 65], ['Ring Road', 22, 28, 64], ['Ring Road', 45, 28, 64], ['Orchard Street', 28, 28, 60], ['Park Street', 39, 28, 60]]; // name, lot row, first lot, last lot
const VST = [['Ring Road', 28, 22, 45], ['Ring Road', 60, 22, 45], ['School Street', 36, 22, 45], ['Lake Street', 44, 18, 52], ['Market Street', 52, 22, 45], ['Coast Road', 64, 22, 48]];
const PASS = samp([[28.5, 22.5], [26.4, 19], [24, 15.5], [22.6, 11], [22, 7], [21.2, 3], [21, -0.5]], false, 12);
const DROAD = samp([[22.5, 33.5], [21.2, 37], [20.6, 42.4], [16, 45.6], [9.4, 47.6]], false, 12);
const PEAKS = [[4, 5], [9, 3.4], [14, 5.6], [17, 2.4], [31, 4.6], [33.5, 2.2], [48, 3.6], [52, 2], [56.5, 1.6], [12, 1.6], [2.5, 1.8], [29.5, 1.4]];
const DUNES = [[4, 42], [14, 48.8], [20, 47.5], [3, 54.6], [12, 55], [22, 53.6], [17.5, 36.4], [2.5, 45.6], [21.5, 44.6]];
const TYPES = { com: 'Commercial', res: 'Residential', civ: 'Civic and services', inf: 'Infrastructure', grn: 'Green and leisure', ind: 'Industry', emp: 'Empty lot' };
const TCOL = { com: '#FFCF9C', res: '#FFEE9E', civ: '#D8C6F4', inf: '#C9D2DE', grn: '#A9E090', ind: '#EBB09A', emp: '#FFFDF6' };
const Z = (t, x, y, w, h, label, owner) => ({ t, x, y, w, h, label, owner: owner || null });
const zones = [
  Z('com', 37, 29, 7, 4, 'Downtown Shops'), Z('com', 45, 34, 4, 5, 'Market Square'), Z('com', 61, 34, 3, 5, 'Harbor Street Shops'), Z('com', 53, 29, 4, 4, 'Office Block'), Z('com', 45, 40, 4, 5, 'Station Shops'),
  Z('res', 29, 23, 7, 5, 'Maple Apartments'), Z('res', 29, 29, 7, 4, 'Old Town Houses'), Z('res', 29, 34, 4, 5, 'Garden Houses'),
  Z('res', 33, 34, 3, 2, 'House lot', 'Owned by Mei'), Z('res', 33, 36, 3, 3, 'House lot', 'Owned by Tom'),
  Z('res', 53, 34, 7, 5, 'Bayview Apartments'), Z('res', 37, 40, 4, 5, 'South Houses'), Z('res', 53, 40, 7, 5, 'Harbor Row Houses'),
  Z('res', 61, 23, 3, 6, 'Seaside Villas'), Z('res', 12, 29, 6, 4, 'Farm Village'),
  Z('civ', 37, 23, 4, 5, 'School'), Z('civ', 41, 23, 3, 3, 'Library'), Z('civ', 45, 23, 7, 5, 'Lakeview College'),
  Z('civ', 53, 23, 4, 5, 'Hospital'), Z('civ', 45, 29, 3, 4, 'Town Hall', 'Town land'), Z('civ', 48, 29, 2, 2, 'Post Office'),
  Z('civ', 50, 29, 2, 2, 'Police'), Z('civ', 48, 31, 4, 2, 'Fire Station'), Z('civ', 49, 34, 3, 2, 'Clinic'),
  Z('inf', 57, 29, 3, 4, 'Bus Depot'), Z('inf', 45, 46, 6, 3, 'Train Station'), Z('inf', 65, 34, 4, 6, 'Harbor'),
  Z('inf', 12, 38, 6, 4, 'Solar Field', 'Town land'), Z('inf', 3, 37, 6, 3, 'Wind Farm'), Z('inf', 45, 19, 4, 3, 'Water Works'),
  Z('inf', 29, 46, 5, 3, 'Waste and Recycling'), Z('inf', 33, 51, 11, 3, 'Airfield'),
  Z('grn', 37, 34, 7, 5, 'Central Park', 'Town land'), Z('grn', 37, 19, 7, 3, 'Lakeside Park'), Z('grn', 29, 40, 7, 5, 'Sports Field'),
  Z('grn', 24, 3, 5, 3, 'Campground'), Z('grn', 24, 24, 4, 4, 'Cemetery'),
  Z('ind', 35, 46, 9, 3, 'Workshops'), Z('ind', 52, 46, 5, 3, 'Factory'),
  Z('emp', 41, 26, 3, 2, 'Empty lot', 'For sale'), Z('emp', 57, 23, 3, 2, 'Empty lot', 'For sale'), Z('emp', 57, 25, 3, 3, 'Empty lot', 'Town land'),
  Z('emp', 49, 36, 3, 3, 'Empty lot', 'Town land'), Z('emp', 41, 40, 3, 2, 'Empty lot', 'For sale'), Z('emp', 41, 42, 3, 3, 'Empty lot', 'For sale'),
  Z('emp', 49, 40, 3, 2, 'Empty lot', 'For sale'), Z('emp', 49, 42, 3, 3, 'Empty lot', 'Town land'), Z('emp', 61, 29, 3, 4, 'Empty lot', 'For sale'),
  Z('emp', 61, 40, 3, 5, 'Empty lot', 'Town land'), Z('emp', 19, 30, 3, 3, 'Farm plot', 'For sale'), Z('emp', 58, 46, 5, 3, 'Empty lot', 'For sale'),
];
const USE = {
  'Downtown Shops': 'The main shopping street: cafés, a bakery, bookshop and cinema. Most residents come here to eat, shop and meet.',
  'Market Square': 'An open square with fruit stalls, food carts and a fountain. Busy in the morning and on market days.',
  'Harbor Street Shops': 'Small shops by the water selling noodles, fish and pet supplies to harbor workers and beach visitors.',
  'Office Block': 'Office buildings where clerks and other desk workers spend the day, with a gym and a bank machine.',
  'Station Shops': 'Shops for people on their way to and from the train: a supermarket, snacks and a vet.',
  'Maple Apartments': 'Apartment blocks around shared courtyards with benches and a playground. Home to many residents.',
  'Old Town Houses': 'The oldest cottages in town, each with a small garden.',
  'Garden Houses': 'Houses with large gardens, vegetable beds and ponds.',
  'House lot': 'A private house lot. The owner lives here and decides what gets built.',
  'Bayview Apartments': 'Apartment blocks with a view of Gull Bay, close to Market Street.',
  'South Houses': 'A quiet street of family houses near the sports field.',
  'Harbor Row Houses': 'Rows of colourful houses where harbor and factory workers live.',
  'Seaside Villas': 'Bright villas with palm trees, a short walk from Sunny Beach.',
  'Farm Village': 'Farmhouses, a barn and a windmill at the edge of Green Acres. Farmers live and store crops here.',
  'School': 'The town school with a playground and a playing field. Kids are here on weekday mornings.',
  'Library': 'A quiet place to read, study and borrow books.',
  'Lakeview College': 'Lecture halls and a study café around a green quad, for students and teachers.',
  'Hospital': 'The main hospital with an ambulance bay and a helipad. Doctors and nurses work in shifts.',
  'Town Hall': 'Where the town is run: lots are sold here, notices are posted and meetings are held on the plaza.',
  'Post Office': 'Letters and parcels are sent and collected here. The mail carrier starts the round from this door.',
  'Police': 'The police station. Officers patrol from here.',
  'Fire Station': 'Fire engines wait in the bays, ready to go.',
  'Clinic': 'A small walk-in clinic for check-ups and minor care.',
  'Bus Depot': 'Buses are parked, cleaned and sent out from here.',
  'Train Station': 'The stop on the Sand Line railway. Visitors and new residents arrive on the platform.',
  'Harbor': 'Warehouses, cargo and fishing boats on the quay, with two piers into Gull Bay.',
  'Solar Field': 'Rows of solar panels in the desert sun that power the town by day.',
  'Wind Farm': 'Wind turbines on the desert edge that keep the lights on at night.',
  'Water Works': 'Pumps and tanks that clean water from Mirror Lake for the town.',
  'Waste and Recycling': 'Rubbish is sorted here and recycled.',
  'Airfield': 'A small runway with hangars for light planes.',
  'Central Park': 'The town park: a pond, paths, flower beds and a playground. A favourite place to walk, rest and chat.',
  'Lakeside Park': 'A lawn and promenade on the shore of Mirror Lake, with a jetty for boats.',
  'Sports Field': 'A football pitch with a running track, open to everyone.',
  'Campground': 'Tents and log cabins in the Pine Mountains, reached by the Pass Road.',
  'Cemetery': 'A quiet, tree-lined resting place.',
  'Workshops': 'Small workshops and garages for carpenters, mechanics and makers.',
  'Factory': 'The town factory. Goods are made here and sent out by rail.',
  'Farm plot': 'A plot of farmland for sale. A resident can buy it and start growing crops.',
};
const EMPTY_USE = { 'For sale': 'An empty lot for sale. A resident can buy it and build a home or a business.', 'Town land': 'Empty land held by the town for future public use.' };

// ---------- grid ----------
const KN = ['grass', 'meadow', 'sidewalk', 'road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'plaza', 'dirt', 'water', 'lake', 'path', 'gravel', 'sand', 'sandp', 'shallow', 'deep', 'boardwalk', 'bridge', 'bridge-y',
  'desert', 'dune', 'snow', 'rock', 'rockp', 'forest', 'forestp', 'farmland', 'wheat', 'rail-x', 'xing', 'pitch', 'tarmac', 'lawn', 'track', 'walk'];
const K = {}; KN.forEach((k, i) => K[k] = i);
const ROADC = '#6E7484';
const BASEC = Object.assign({}, TBASE, { 'road-x': ROADC, 'road-y': ROADC, crosswalk: ROADC, 'crosswalk-y': ROADC, junction: ROADC, manhole: ROADC, lake: '#74C3E6', gravel: '#E9D7B4', sandp: TBASE.sand, 'bridge-y': '#D2A56E', bridge: '#D2A56E',
  dune: TBASE.desert, rockp: TBASE.rock, forestp: TBASE.forest, xing: ROADC, pitch: '#8FD070', tarmac: '#8B90A0', lawn: '#9CD678', track: '#DE9374', walk: TBASE.grass });
const WET = new Set([K.water, K.lake, K.shallow, K.deep, K.bridge, K['bridge-y'], K.boardwalk]);
const G = new Uint8Array(N), REG = new Uint8Array(N), ZN = new Int16Array(N).fill(-1), OCC = new Uint8Array(N), EDGE = new Uint8Array(N), MD = new Float32Array(N);
const R = { MEADOW: 0, MOUNT: 1, LAKE: 2, RIVER: 3, SEA: 4, BEACH: 5, DESERT: 6, WOODS: 7, FARM: 11, HILL: 13, OASIS: 15, ROAD: 16, RAIL: 17, TRACK: 18 };
const I = (x, y) => y * COLS + x, inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const sg = (x, y, k) => { if (inb(x, y)) G[I(x, y)] = K[k]; };
const gk = (x, y) => inb(x, y) ? KN[G[I(x, y)]] : '';
function fill(k, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) sg(i, j, k); }

// terrain
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
  const u = (tx + .5) / S, v = (ty + .5) / S, i = I(tx, ty), h = hash(tx, ty, 1), cd = u - coastX(v), band = (v >= 22.8 && v <= 33.4) || v >= 40.6;
  let k, r = R.MEADOW, f;
  if (inPoly(LAKE, u, v)) { k = 'lake'; r = R.LAKE; }
  else if (cd > (band ? .2 : 0)) { k = cd < 2.3 + hash(tx >> 1, ty >> 1, 2) * .7 ? 'shallow' : 'deep'; r = R.SEA; }
  else if (lineDist(RIVER, u, v) < .43) { k = 'water'; r = R.RIVER; }
  else if (band && cd > -2.6) { k = h < .12 ? 'sand' : 'sandp'; r = R.BEACH; }
  else if (u < 64 && v < mountY(u)) { const m = mountY(u) - v; MD[i] = m; k = m > 4.1 + hash(tx >> 1, ty >> 1, 3) * 1.4 ? 'snow' : h < .22 ? 'rock' : 'rockp'; r = R.MOUNT; }
  else if (Math.hypot(u - OASIS.cx, v - OASIS.cy) < 2) { k = ((u - OASIS.cx) / 1.15) ** 2 + ((v - OASIS.cy) / .85) ** 2 < 1 ? 'water' : h < .4 ? 'meadow' : 'grass'; r = R.OASIS; }
  else if (inPoly(DESERT, u, v)) { k = h < .05 ? 'desert' : 'dune'; r = R.DESERT; }
  else if ((f = HILLS.findIndex(q => ((u - q.cx) / q.rx) ** 2 + ((v - q.cy) / q.ry) ** 2 < 1)) >= 0) { k = h < .5 ? 'meadow' : 'grass'; r = R.HILL + f; }
  else if ((f = FORESTS.findIndex(q => inPoly(q, u, v))) >= 0) { k = h < .18 ? 'forest' : 'forestp'; r = R.WOODS + f; }
  else if ((f = FARMS.findIndex(q => inPoly(q, u, v))) >= 0) {
    r = R.FARM + f; const bx = Math.floor(tx / 7), by = Math.floor(ty / 6), t = hash(bx, by, 4);
    k = (tx % 7 === 0 || ty % 6 === 0) ? 'grass' : t < .32 ? 'farmland' : t < .58 ? 'wheat' : t < .72 ? 'meadow' : t < .84 ? 'lawn' : 'farmland';
  } else k = h < .1 ? 'meadow' : 'grass';
  G[i] = K[k]; REG[i] = r;
}
// country roads (dirt), then streets, then the railway
const STREETNAME = new Map();
[[PASS, 'Pass Road'], [DROAD, 'Desert Road']].forEach(([pl, name]) => { const q = pl.map(p => [p[0] * S, p[1] * S]);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; q.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  for (let ty = Math.max(0, Math.floor(y0) - 1); ty <= Math.min(ROWS - 1, y1 + 1); ty++) for (let tx = Math.max(0, Math.floor(x0) - 1); tx <= Math.min(COLS - 1, x1 + 1); tx++)
    if (lineDist(q, tx + .5, ty + .5) < .78 && !WET.has(G[I(tx, ty)])) { G[I(tx, ty)] = K.dirt; REG[I(tx, ty)] = R.TRACK; STREETNAME.set(I(tx, ty), name); } });
const isH = (lx, ly) => HST.some(s => s[1] === ly && lx >= s[2] && lx <= s[3]), isV = (lx, ly) => VST.some(s => s[1] === lx && ly >= s[2] && ly <= s[3]);
HST.forEach(s => { for (let lx = s[2]; lx <= s[3]; lx++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const i = I(lx * S + a, s[1] * S + b); G[i] = K.sidewalk; REG[i] = R.ROAD; STREETNAME.set(i, s[0]); } });
VST.forEach(s => { for (let ly = s[2]; ly <= s[3]; ly++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const i = I(s[1] * S + a, ly * S + b); G[i] = K.sidewalk; REG[i] = R.ROAD; if (!STREETNAME.has(i)) STREETNAME.set(i, s[0]); } });
const VC = new Uint8Array(N), HC = new Uint8Array(N);
HST.forEach(s => { const y = s[1] * S + 1, a = s[2] * S + (isV(s[2], s[1]) ? 1 : 0), b = s[3] * S + 2 - (isV(s[3], s[1]) ? 1 : 0); for (let x = a; x <= b; x++) HC[I(x, y)] = 1; });
VST.forEach(s => { const x = s[1] * S + 1, a = s[2] * S + (isH(s[1], s[2]) ? 1 : 0), b = s[3] * S + 2 - (isH(s[1], s[3]) ? 1 : 0); for (let y = a; y <= b; y++) VC[I(x, y)] = 1; });
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const i = I(tx, ty), lx = Math.floor(tx / S), ly = Math.floor(ty / S);
  if (HC[i] && VC[i]) G[i] = K.junction;
  else if (HC[i]) G[i] = isV(lx, ly) ? K.crosswalk : hash(tx, ty, 5) < .025 ? K.manhole : K['road-x'];
  else if (VC[i]) G[i] = isH(lx, ly) ? K['crosswalk-y'] : K['road-y']; }
const RAILY = 49 * S + 1, RAILX0 = 24 * S, RAILX1 = 64 * S + 2;
for (let tx = RAILX0; tx <= RAILX1; tx++) { const i = I(tx, RAILY); G[i] = VC[i] ? K.xing : K['rail-x']; REG[i] = R.RAIL; }
const RAILCURVE = []; for (let k = 0; k <= 48; k++) { const t = k / 48, u = 1 - t, bz = (a, b, c2, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c2 + t * t * t * d; RAILCURVE.push([bz(-1, 10, 16, 24) * S, bz(53, 53, 49.5, 49.5) * S]); }
// trail and footbridge over Silver River to Windy Hill
(() => { const x = 60 * S + 1; for (let y = 22 * S - 1; y >= 13 * S; y--) { const i = I(x, y); if (REG[i] === R.MOUNT) break; G[i] = WET.has(G[i]) ? K['bridge-y'] : K.gravel; OCC[i] |= 4; }
  for (let xx = x; xx >= 58 * S; xx--) { const i = I(xx, 13 * S); if (!WET.has(G[i])) { G[i] = K.gravel; OCC[i] |= 4; } } })();

// ---------- objects ----------
const OBJ = [], DEC = [];
const NATH = {}, PRPH = {}; NAT.forEach(n => NATH[n.id] = n.h); PRP.forEach(p => PRPH[p.id] = p.h);
const ANIS = new Set(ANI.map(a => a.id));
const BD = id => BLD.find(b => b.id === id), vcache = new Map();
const V = (id, o) => { const key = id + JSON.stringify(o); if (!vcache.has(key)) vcache.set(key, Object.assign({}, BD(id), o)); return vcache.get(key); };
function free(x, y, w, h) { w = w || 1; h = h || 1; x = Math.floor(x); y = Math.floor(y); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!inb(i, j) || OCC[I(i, j)]) return false; return true; }
function mark(x, y, w, h, v) { x = Math.floor(x); y = Math.floor(y); for (let j = y; j < y + (h || 1); j++) for (let i = x; i < x + (w || 1); i++) if (inb(i, j)) OCC[I(i, j)] |= v; }
function push(o, w, h, top) {
  o.w = w || 1; o.h = h || 1; const x = o.x, y = o.y, big = o.w > 1 || o.h > 1, m = Math.max(o.w, o.h);
  o.bb = [(x - y - o.h) * 32 - 18, (x + y) * 16 - top - 10, (x + o.w - y) * 32 + 18, (x + y + o.w + o.h) * 16 + 12];
  if (o.d == null) o.d = x + y + (big ? m - .45 : .5);
  if (big) { mark(x, y, o.w, o.h, 2); // keep the tiles that a single depth key cannot sort correctly free of standing objects
    for (let j = 0; j < m + 1; j++) for (let i = 0; i < m + 1; i++) if ((j >= o.h || i >= o.w) && i + j <= m - 1 && i + j >= Math.min(o.w, o.h)) mark(x + i, y + j, 1, 1, 1); }
  else mark(x, y, 1, 1, 2);
  o.i = OBJ.length; OBJ.push(o); return o;
}
const pb = (def, x, y) => { if (typeof def === 'string') def = BD(def); if (!free(x, y, def.w, def.h)) return null; return push({ t: 'b', b: def, x, y }, def.w, def.h, bTop(def) + 8); };
const pn = (k, x, y) => free(x, y) ? push({ t: 'n', k, x, y, d: x + y + .6 }, 1, 1, (NATH[k] || 40) + 10) : null;
const pp = (k, x, y) => { const w = k === 'foodtruck' ? 2 : 1; return free(x, y, w, 1) ? push({ t: 'p', k, x, y }, w, 1, (PRPH[k] || 30) + 12) : null; };
const pa = (k, x, y) => free(x, y) ? push({ t: 'a', k, x, y }, 1, 1, 30) : null;
const pr = (o, x, y) => free(x, y) ? push({ t: 'r', o, x, y, d: x + y + .7 }, 1, 1, 80) : null;
const pc = (f, x, y, w, h, top, a) => free(x, y, w, h) ? push({ t: 'c', f, x, y, a: a || {} }, w, h, top) : null;
const put = (k, x, y) => !k ? null : NATH[k] != null ? pn(k, x, y) : ANIS.has(k) ? pa(k, x, y) : pp(k, x, y);
const zid = id => (ZK && ZK.list.find(q => q.id === id)) || null;
const pz = (id, x, y) => { const e = zid(id); if (!e || !free(x, y, e.w, e.h)) return null; return push({ t: 'z', id, x, y }, e.w, e.h, (e.H || 60) + 26); };
const car = (x, y, dir, kind, col) => pc('veh', x, y, 1, 1, 34, { dir, kind: kind || 'car', col: col || pk(() => hash(x, y, 9), ['#E2605A', '#4D8BD6', '#F2C14E', '#FFFFFF', '#6CC9A0', '#B59AE6', '#F08A3C', '#3D4F7A']) });

// ---------- zone fillers ----------
const WALLS = ['#FFE6C2', '#FFF3D6', '#F6D8D0', '#DDEBF7', '#E6F2D8', '#FBE3B6', '#EADFF5', '#FFFFFF'], ROOFS = ['#EE6B5E', '#5B7B9A', '#5E8C6A', '#BE7C4E', '#8C6A9A', '#E2A03D', '#3E4A6B', '#D9534A'], DOORS = ['#A0603E', '#4FAA7C', '#41629A', '#B33A3A', '#7A5236', '#F2836B'];
const house = (r, st) => st === 'villa' ? V('cottage', { wall: pk(r, ['#FFFFFF', '#FFF5E6', '#E3F3F6', '#FFE9E0']), roof: pk(r, ['#58B7C4', '#F2836B', '#6FB3E8', '#F7CF5A']), door: pk(r, ['#F2836B', '#3F8F9A', '#F7CF5A']), chimney: false })
  : st === 'row' ? V('cottage', { wall: pk(r, ['#F58FAD', '#7EC8E3', '#F7CF5A', '#6CC9A0', '#F2836B', '#B59AE6', '#FFF3D6']), roof: pk(r, ['#3E4A6B', '#55677A', '#6B4A3A']), door: '#FFFFFF' })
  : V('cottage', { wall: pk(r, WALLS), roof: pk(r, ROOFS), door: pk(r, DOORS), chimney: r() < .6 });
const APT = [['#F7CBA3', '#E5B78F', '#B5825B'], ['#CFE1F5', '#BACCE2', '#41629A'], ['#F6D8D0', '#E8C2B8', '#B5625B'], ['#E6F2D8', '#CFE0BC', '#5E8C6A'], ['#FFF0B5', '#EBDCA0', '#B58A3A']];
const apt = (r, floors) => { const p = pk(r, APT), f = floors || (r() < .5 ? 4 : 3); return V('apartments', { wall: p[0], roof: p[1], trim: p[2], floors: f, H: f * 24, laundry: r() < .5 }); };
const office = r => { const p = pk(r, [['#CFE6F2', '#B5D2E2', '#3D6A9A'], ['#DDE3F2', '#C6CDE3', '#5A4B86'], ['#E2F0E8', '#C9DDD1', '#3F8F7A']]), f = 3 + Math.floor(r() * 3); return V('apartments', { wall: p[0], roof: p[1], trim: p[2], floors: f, H: f * 24, laundry: false, balcony: false, door: p[2] }); };
const lawnFill = (z, m) => { for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) sg(x, y, z.r() < (m == null ? .12 : m) ? 'meadow' : 'grass'); };
function scatter(z, kinds, n, grounds, x0, y0, w, h) {
  x0 = x0 == null ? z.X : x0; y0 = y0 == null ? z.Y : y0; w = w || z.W; h = h || z.H; let done = 0;
  for (let t = 0; t < n * 12 && done < n; t++) { const x = x0 + Math.floor(z.r() * w), y = y0 + Math.floor(z.r() * h); if (grounds && !grounds.includes(gk(x, y))) continue; if (put(kinds[(done + Math.floor(z.r() * kinds.length)) % kinds.length], x, y)) done++; }
  return done;
}
function garden(z, x, y) {
  const t = Math.floor(z.r() * 5);
  if (t === 0) { pn(pk(z.r, ['tree-round', 'tree-blossom', 'tree-maple']), x + 1, y + 1); pn('flowerbed', x, y + 2); pn('flowerbed', x + 2, y); }
  else if (t === 1) { pp('swing', x, y); pp('slide', x + 2, y + 1); pp('bench', x, y + 2); }
  else if (t === 2) { fill('farmland', x, y, 2, 2); pn('bush', x + 2, y); pp('birdhouse', x + 2, y + 2); }
  else if (t === 3) { sg(x + 1, y + 1, 'water'); sg(x, y + 1, 'water'); pn('lilypads', x, y + 1); pn('reeds', x + 1, y); pp('bench', x + 2, y + 2); }
  else { pn('tree-round', x, y); pn('bush', x + 2, y + 1); pp('doghouse', x + 1, y + 1); }
}
function gHouses(z, o) {
  o = o || {}; lawnFill(z, .12);
  for (let j = 0; j < z.H / 3; j++) for (let i = 0; i < z.W / 3; i++) { const x = z.X + i * 3, y = z.Y + j * 3;
    if (o.skip && o.skip(i, j)) continue;
    if (z.r() < (o.dens || .7)) { if (!pb(house(z.r, o.style), x, y)) continue; sg(x + 1, y + 2, 'walk');
      put(pk(z.r, o.side || ['tree-round', 'tree-blossom', 'bush', 'flowerbed', 'hedge', 'doghouse', 'birdhouse', 'bike', 'tree-maple', null]), x + 2, y + (z.r() < .5 ? 0 : 1));
      if (z.r() < .35) put(pk(z.r, ['flowerbed', 'potted', 'bench', 'postbox', 'bush']), x + 2, y + 2); if (z.r() < .25) put('flowerbed', x, y + 2);
    } else garden(z, x, y); }
}
function gApts(z) {
  lawnFill(z, .08);
  for (let j = 1; j < z.H / 3; j += 2) fill('gravel', z.X, z.Y + j * 3 + 1, z.W, 1);
  for (let j = 0; j < z.H / 3; j++) for (let i = 0; i < z.W / 3; i++) { const x = z.X + i * 3, y = z.Y + j * 3;
    if (i % 2 === 0 && j % 2 === 0) { pb(apt(z.r), x, y); sg(x, y + 2, 'sidewalk'); sg(x + 1, y + 2, 'sidewalk'); put(pk(z.r, ['bikerack', 'recycling', 'bush', 'tree-round', 'streetlight', 'hedge']), x + 2, y + 1); if (z.r() < .5) put(pk(z.r, ['bush', 'potted', 'scooter', 'bike']), x + 2, y + 2); }
    else if (j % 2 === 1 && i % 2 === 1) { const t = Math.floor(z.r() * 3); if (t === 0) { pp('swing', x, y); pp('slide', x + 2, y + 2); } else if (t === 1) { pn('tree-blossom', x + 1, y); pp('benchcat', x + 1, y + 2); } else { pp('fountain', x + 1, y + 1); pn('flowerbed', x, y + 2); pn('flowerbed', x + 2, y); } }
    else if (z.r() < .75) { put(pk(z.r, ['tree-round', 'tree-round', 'tree-maple', 'flowerbed', 'bench', 'bush']), x + 1, y + (j % 2 ? 0 : 1)); if (z.r() < .4) put(pk(z.r, ['bench', 'flowerbed', 'bush']), x + (z.r() < .5 ? 0 : 2), y + 2); } }
}
const SHOPS = ['cafe', 'bakery', 'bookshop', 'florist', 'noodles', 'supermarket', 'gym', 'cinema', 'bookcafe', 'petshop', 'vet'];
function gShops(z, pool, o) {
  o = o || {}; fill('plaza', z.X, z.Y, z.W, z.H); const list = shuffled(z.r, pool); let pi = 0, fountain = false;
  for (let j = 0; j < z.H / 3; j++) { const y = z.Y + j * 3;
    if (j % 2 === 0 && j < (o.rows || 9) * 2) { let x = z.X + (z.W % 3 === 0 && z.r() < .5 ? 1 : 0);
      for (let g = 0; g < 12; g++) { const def = typeof list[pi % list.length] === 'string' ? BD(list[pi % list.length]) : list[pi % list.length]; if (x + def.w > z.X + z.W) break; pi++; if (!pb(def, x, y)) break;
        if (z.r() < .75) put(pk(z.r, o.front || ['cafetable', 'sandwich', 'bikerack', 'vending', 'postbox', 'potted', 'bench', 'bike', 'scooter']), x + def.w - 1, y + 2);
        x += def.w; if (x < z.X + z.W) { if (z.r() < .6) put(pk(z.r, ['potted', 'streetlight', 'bench', 'atm', 'phonebooth', 'recycling']), x, y + 1); x += 1; } }
    } else if (o.market) { for (let yy = y; yy < y + 3; yy += 2) for (let x = z.X + 1; x < z.X + z.W - 1; x += 2) if (z.r() < .6) put(pk(z.r, ['fruitstand', 'fruitstand', 'icecream', 'cafetable', 'crate', 'potted']), x, yy); }
    else { const cx = z.X + (z.W >> 1); if (!fountain) { fountain = !!pp('fountain', cx, y + 1); if (z.W > 9) pp('foodtruck', z.X + 1, y + 1); }
      for (let yy = y; yy < y + 3; yy++) for (let x = z.X; x < z.X + z.W; x++) if (z.r() < .13) put(pk(z.r, o.open || ['tree-round', 'bench', 'potted', 'fruitstand', 'flowerbed', 'streetlight', 'cafetable', 'benchcat', 'tree-blossom', 'bikerack', 'icecream']), x, yy); } }
}
function gCivic(z, main, o) {
  o = o || {}; lawnFill(z, .1); if (typeof main === 'string') main = BD(main);
  const bx = z.X + (o.bx != null ? o.bx : (z.W - main.w) >> 1), by = z.Y + (z.H >= 9 ? 1 : 0), big = z.H >= 9 && z.W >= 9;
  const px = z.X + (big ? 1 : 0), pw = z.W - (big ? 2 : 0), py = by + main.h, ph = z.Y + z.H - py - (big ? 1 : 0);
  fill(o.ground || 'plaza', px, py, pw, ph); pb(main, bx, by);
  (o.more || []).forEach(([def, dx, dy]) => pb(def, z.X + dx, z.Y + dy));
  if (o.fountain) pp('fountain', z.X + (z.W >> 1), py + Math.max(1, ph >> 1));
  (o.fixed || []).forEach(([k, dx, dy]) => put(k, z.X + dx, z.Y + dy));
  scatter(z, o.props || ['bench', 'streetlight', 'potted'], o.n || Math.max(2, (pw * ph) >> 4), null, px, py, pw, ph);
  scatter(z, o.trees || ['tree-round', 'bush', 'tree-blossom'], o.nt != null ? o.nt : Math.max(2, (z.W * z.H) >> 5), ['grass', 'meadow']);
}
const ZF = {
  'Downtown Shops': z => gShops(z, SHOPS),
  'Market Square': z => gShops(z, ['bakery', 'cafe', 'florist'], { rows: 1, market: true }),
  'Harbor Street Shops': z => gShops(z, ['noodles', 'petshop', 'cafe', V('bakery', { sign: 'FISH', wall: '#DDEEF5', roof: '#55677A', awning: ['#4D8BD6', '#FFFFFF'], bread: false }), 'bookshop'], { open: ['crate', 'barrel', 'bench', 'potted', 'fruitstand', 'palm', 'streetlight'] }),
  'Office Block': z => gShops(z, [office(z.r), office(z.r), 'gym', office(z.r), 'bookcafe', office(z.r)], { front: ['atm', 'vending', 'potted', 'bikerack', 'bench', 'scooter'], open: ['tree-round', 'bench', 'potted', 'flowerbed', 'streetlight', 'cafetable'] }),
  'Station Shops': z => gShops(z, ['supermarket', 'cafe', 'vet', 'bakery', 'petshop', 'bookshop', 'florist']),
  'Maple Apartments': z => gApts(z), 'Bayview Apartments': z => gApts(z),
  'Old Town Houses': z => gHouses(z, { dens: .8 }), 'Garden Houses': z => gHouses(z, { dens: .5 }), 'South Houses': z => gHouses(z, { dens: .68 }),
  'Harbor Row Houses': z => gHouses(z, { dens: .78, style: 'row', skip: (i, j) => j % 2 === 1 && i % 3 === 1 }),
  'Seaside Villas': z => gHouses(z, { dens: .62, style: 'villa', side: ['palm', 'palm', 'bush', 'flowerbed', 'deckchair', 'bike'] }),
  'House lot': z => { lawnFill(z, .2); pb(house(z.r), z.X + 1, z.Y + 1); sg(z.X + 2, z.Y + 3, 'walk'); if (z.H > 6) { sg(z.X + 2, z.Y + 4, 'walk'); fill('farmland', z.X + 5, z.Y + 5, 3, 2); pp('doghouse', z.X + 1, z.Y + 6); }
    pn('tree-blossom', z.X + 5, z.Y + 1); pn('flowerbed', z.X + 4, z.Y + 3); pp('postbox', z.X + 3, z.Y + z.H - 1); pn('hedge', z.X + 7, z.Y + 2); pn('hedge', z.X + 7, z.Y + 3); pp('bench', z.X + 6, z.Y + 3); pp(z.H > 6 ? 'birdhouse' : 'bike', z.X + 4, z.Y + 1); },
  'Farm Village': z => { lawnFill(z, .2); pb('farm', z.X + 1, z.Y + 1); pb('windmill', z.X + 8, z.Y + 1); fill('farmland', z.X + 11, z.Y + 1, 5, 3); pp('scarecrow', z.X + 13, z.Y + 2); fill('wheat', z.X + 1, z.Y + 8, 5, 3);
    [[7, 5], [11, 6], [14, 8], [8, 9]].forEach(([dx, dy]) => { if (pb(house(z.r), z.X + dx, z.Y + dy)) sg(z.X + dx + 1, z.Y + dy + 2, 'walk'); });
    fill('gravel', z.X, z.Y + 4, z.W, 1); scatter(z, ['haybale', 'haybale', 'tree-round', 'bush', 'doghouse', 'crate', 'barrel', 'flowerbed', 'cat-orange', 'dog-shiba'], 14, ['grass', 'meadow']); },
  'School': z => { gCivic(z, 'school', { bx: 1, more: [[V('gym', { sign: 'HALL', wall: '#FFF0B5', roof: '#EBDCA0', trim: '#E27D5C', door: '#7A5236', board: null }), 7, 1]], props: ['bikerack', 'bench', 'noticeboard', 'streetlight', 'potted'], n: 5, nt: 0, ground: 'sidewalk' });
    fill('grass', z.X + 1, z.Y + 5, z.W - 2, z.H - 6); fill('pitch', z.X + 1, z.Y + 7, 7, 6); DEC.push({ f: 'pitch', x: z.X + 1, y: z.Y + 7, w: 7, h: 6 }); pc('goal', z.X + 1, z.Y + 9, 1, 2, 30, { dir: 'x' }); pc('goal', z.X + 7, z.Y + 9, 1, 2, 30, { dir: 'x', far: 1 });
    pp('swing', z.X + 9, z.Y + 7); pp('slide', z.X + 10, z.Y + 9); pp('bench', z.X + 9, z.Y + 11); pn('tree-round', z.X + 10, z.Y + 12); pn('tree-blossom', z.X + 9, z.Y + 5); pn('tree-round', z.X + 3, z.Y + 5); pn('hedge', z.X + 5, z.Y + 5); pn('hedge', z.X + 6, z.Y + 5); },
  'Library': z => gCivic(z, 'library', { props: ['bench', 'benchcat', 'bikerack', 'potted', 'streetlight', 'noticeboard'], n: 5, trees: ['tree-maple', 'tree-round', 'flowerbed'] }),
  'Lakeview College': z => { lawnFill(z, .1); pb(V('school', { wall: '#E9B8A0', roof: '#55677A', door: '#5A3A2A' }), z.X + 1, z.Y + 1); pb(V('library', { sign: 'COLLEGE', wall: '#F2E6D0', dome: '#B5625B' }), z.X + 9, z.Y + 1); pb(V('bookcafe', { sign: 'STUDY CAFÉ' }), z.X + 16, z.Y + 1);
    pb(V('bookshop', { sign: 'LAB', wall: '#E2EEF1', roof: '#C9DDE2', trim: '#3F8F9A', door: '#3F8F9A' }), z.X + 1, z.Y + 10); pb(V('gym', { sign: 'DORM', wall: '#F6D8D0', roof: '#E8C2B8', trim: '#B5625B', door: '#B5625B', board: null }), z.X + 17, z.Y + 10);
    fill('gravel', z.X + 1, z.Y + 3, z.W - 2, 1); fill('gravel', z.X + 1, z.Y + 8, z.W - 2, 1); fill('gravel', z.X + 10, z.Y + 3, 1, 11); fill('gravel', z.X + 5, z.Y + 3, 1, 6); fill('gravel', z.X + 15, z.Y + 3, 1, 6); fill('plaza', z.X + 9, z.Y + 5, 3, 3); pp('fountain', z.X + 10, z.Y + 6);
    scatter(z, ['bench', 'bikerack', 'streetlight', 'noticeboard', 'benchcat'], 9, ['gravel', 'plaza']); scatter(z, ['tree-blossom', 'tree-round', 'tree-maple', 'flowerbed', 'bush'], 22, ['grass', 'meadow']); },
  'Hospital': z => { lawnFill(z, .08); pb('hospital', z.X + 1, z.Y + 1); pb(V('clinic', { sign: 'ER', big: true, winL: 0 }), z.X + 7, z.Y + 1); fill('tarmac', z.X + 1, z.Y + 3, 10, 3); fill('sidewalk', z.X + 1, z.Y + 6, 10, 1);
    pc('veh', z.X + 7, z.Y + 4, 2, 1, 36, { dir: 'x', kind: 'amb' }); pc('veh', z.X + 4, z.Y + 5, 2, 1, 36, { dir: 'x', kind: 'amb' }); pp('cone', z.X + 10, z.Y + 3); pp('cone', z.X + 1, z.Y + 5);
    fill('tarmac', z.X + 7, z.Y + 9, 4, 4); DEC.push({ f: 'helipad', x: z.X + 7, y: z.Y + 9, w: 4, h: 4 }); pz('helicopter', z.X + 8, z.Y + 10); mark(z.X + 7, z.Y + 9, 4, 4, 1);
    fill('gravel', z.X + 1, z.Y + 10, 5, 1); scatter(z, ['bench', 'tree-round', 'tree-blossom', 'flowerbed', 'bush', 'streetlight'], 12, ['grass', 'meadow']); pp('bench', z.X + 3, z.Y + 6); pp('vending', z.X + 9, z.Y + 6); },
  'Town Hall': z => gCivic(z, 'townhall', { fountain: true, props: ['bench', 'streetlight', 'noticeboard', 'flowerbed', 'potted', 'bench', 'pigeons'], n: 9, trees: ['tree-round', 'tree-blossom'], nt: 4 }),
  'Post Office': z => gCivic(z, 'postoffice', { fixed: [['postbox', 4, 2], ['scooter', 0, 3]], props: ['bench', 'bike', 'potted'], n: 2, nt: 1 }),
  'Police': z => { gCivic(z, 'police', { ground: 'sidewalk', props: ['cone', 'streetlight', 'bikerack'], n: 2, nt: 1 }); fill('tarmac', z.X + 1, z.Y + 4, 4, 1); car(z.X + 2, z.Y + 4, 'x', 'police'); },
  'Fire Station': z => { gCivic(z, 'firestation', { bx: 1, ground: 'tarmac', props: ['cone', 'hydrant', 'cone'], n: 3, nt: 0 }); pc('veh', z.X + 6, z.Y + 3, 2, 1, 36, { dir: 'x', kind: 'fire' }); pp('hydrant', z.X + 5, z.Y + 1); pn('tree-round', z.X + 11, z.Y + 5); pn('bush', z.X + 6, z.Y); },
  'Clinic': z => gCivic(z, 'clinic', { bx: 1, more: [['vet', 5, 0]], props: ['bench', 'potted', 'bikerack', 'streetlight'], n: 4, nt: 2 }),
  'Bus Depot': z => { fill('tarmac', z.X, z.Y, z.W, z.H); pb('busdepot', z.X + 1, z.Y + 1); fill('sidewalk', z.X, z.Y + z.H - 1, z.W, 1); fill('sidewalk', z.X, z.Y, 1, z.H);
    [[1, 5], [4, 5], [2, 7], [5, 8]].forEach(([dx, dy], i) => pc('veh', z.X + dx, z.Y + dy, 2, 1, 40, { dir: 'x', kind: 'bus', col: i % 2 ? '#F2B23E' : '#4D8BD6' }));
    pp('busstop', z.X + 2, z.Y + z.H - 1); pp('ticket', z.X + 4, z.Y + z.H - 1); pp('bench', z.X + 6, z.Y + z.H - 1); pp('streetlight', z.X, z.Y + 4); pp('cone', z.X + 8, z.Y + 4); pp('cone', z.X + 7, z.Y + 6); pp('recycling', z.X, z.Y + 8); },
  'Train Station': z => { fill('plaza', z.X, z.Y, z.W, z.H); fill('sidewalk', z.X - 3, z.Y + z.H, z.W + 6, 1); pb('trainstation', z.X + 7, z.Y + 7); fill('tarmac', z.X + 1, z.Y + 1, 5, 2); car(z.X + 2, z.Y + 1, 'x', 'taxi'); car(z.X + 4, z.Y + 2, 'x', 'taxi');
    [['busstop', 8, 0], ['ticket', 6, 8], ['ticket', 12, 8], ['bench', 3, 8], ['bench', 14, 8], ['streetlight', 0, 4], ['streetlight', 17, 4], ['bikerack', 15, 1], ['bikerack', 16, 1], ['vending', 13, 6], ['noticeboard', 5, 5], ['fountain', 9, 3], ['signpost', 11, 0], ['icecream', 13, 2], ['pigeons', 7, 4]].forEach(([k, dx, dy]) => put(k, z.X + dx, z.Y + dy));
    scatter(z, ['tree-round', 'potted', 'bench', 'flowerbed'], 8, ['plaza'], z.X, z.Y, z.W, 6);
    for (let i = 0; i < 3; i++) pc('veh', z.X + 3 + i * 3, RAILY, 3, 1, 44, { dir: 'x', kind: i ? 'coach' : 'loco', col: i ? '#F2836B' : '#3D5A9A' }); [-2, 1, 16, 19].forEach(dx => put(dx % 2 ? 'bench' : 'streetlight', z.X + dx, z.Y + z.H)); },
  'Harbor': z => { fill('tarmac', z.X, z.Y, z.W, z.H); for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X + 8; x < COLS && !WET.has(G[I(x, y)]); x++) sg(x, y, 'boardwalk');
    [[108, 220], [115, 216]].forEach(([y, x1]) => { for (let x = z.X + 12; x <= x1; x++) if (WET.has(G[I(x, y)])) { sg(x, y, 'boardwalk'); REG[I(x, y)] = R.SEA; ZN[I(x, y)] = z.i; } });
    sg(221, 108, 'rockp'); sg(221, 107, 'rockp'); sg(222, 108, 'rockp'); ZN[I(221, 108)] = z.i; pb('lighthouse', 221, 108);
    pb('warehouse', z.X + 1, z.Y + 1); pb(V('warehouse', { wall: '#E8B36A', roof: '#8C5E3C', sign: 'CARGO', door: '#6B4A3A' }), z.X + 1, z.Y + 7); pb(V('warehouse', { wall: '#B9D8C2', roof: '#3F6A5A', sign: 'FISH', door: '#2F5A4A' }), z.X + 1, z.Y + 13);
    [[5, 2, '#E2605A'], [5, 4, '#4D8BD6'], [6, 9, '#F2C14E'], [5, 11, '#6CC9A0'], [6, 15, '#F08A3C'], [8, 5, '#B59AE6']].forEach(([dx, dy, col], i) => pc('container', z.X + dx, z.Y + dy, 2, 1, 44, { col, two: i % 2 === 0 }));
    scatter(z, ['crate', 'barrel', 'crate', 'barrel', 'streetlight', 'seagull', 'fruitstand', 'bench'], 20, ['boardwalk', 'tarmac']); if (!pz('harbor-crane', z.X + 9, z.Y + 11)) pc('crane', z.X + 9, z.Y + 11, 2, 2, 120, {});
    [[212, 107], [215, 109], [211, 114], [214, 116], [218, 107]].forEach(([x, y]) => pp('boat', x, y)); pp('barrel', 219, 108); pp('crate', 215, 115); pa('seagull', 216, 115); },
  'Solar Field': z => { fill('dune', z.X, z.Y, z.W, z.H); for (let y = z.Y + 1; y < z.Y + z.H - 1; y += 2) for (let x = z.X + 1; x + 1 < z.X + z.W - 3; x += 3) pc('solar', x, y, 2, 1, 34, {});
    pb('substation', z.X + z.W - 3, z.Y + 1); pp('signpost', z.X + z.W - 1, z.Y + z.H - 1); pn('cactus', z.X + z.W - 2, z.Y + 6); pn('rock', z.X + z.W - 1, z.Y + 9); },
  'Wind Farm': z => { fill('dune', z.X, z.Y, z.W, z.H); [[1, 1], [6, 0], [11, 1], [16, 0], [3, 5], [8, 6], [13, 5], [16, 7]].forEach(([dx, dy]) => pb('turbine', z.X + dx, z.Y + dy)); pb('substation', z.X + 5, z.Y + 2); scatter(z, ['cactus', 'rock', 'bush'], 6); },
  'Water Works': z => { fill('gravel', z.X, z.Y, z.W, z.H); fill('grass', z.X, z.Y, z.W, 1); pb('watertower', z.X + 1, z.Y + 2); pb('watertower', z.X + 3, z.Y + 1); pb(V('warehouse', { wall: '#CFE6F2', roof: '#4D8BD6', sign: 'WATER', door: '#3D6A9A' }), z.X + 5, z.Y + 1);
    pc('tank', z.X + 9, z.Y + 1, 2, 2, 40, { col: '#C9D2DE', H: 22, water: 1 }); pc('tank', z.X + 9, z.Y + 5, 2, 2, 40, { col: '#C9D2DE', H: 22, water: 1 }); pc('tank', z.X + 6, z.Y + 5, 2, 2, 40, { col: '#C9D2DE', H: 22, water: 1 }); fill('water', z.X + 1, z.Y + 6, 3, 2); mark(z.X + 1, z.Y + 6, 3, 2, 1);
    pn('reeds', z.X + 4, z.Y + 7); pp('signpost', z.X + 11, z.Y + 8); pn('bush', z.X, z.Y); pn('tree-round', z.X + 4, z.Y); pn('tree-round', z.X + 8, z.Y); pp('barrel', z.X + 5, z.Y + 4); },
  'Waste and Recycling': z => { fill('dirt', z.X, z.Y, z.W, z.H); pb(V('warehouse', { wall: '#B9D8A8', roof: '#4E8A5C', sign: 'RECYCLE', door: '#3A6A44' }), z.X + 1, z.Y + 1); pb(V('busdepot', { sign: 'SORTING', wall: '#E6E0D0', roof: '#CFC6B0', trim: '#4E8A5C', door: '#4E8A5C', veh: '#6CC9A0', w: 4 }), z.X + 6, z.Y + 1);
    [[11, 1, '#4FAA7C'], [11, 3, '#4D8BD6'], [12, 5, '#F2B23E']].forEach(([dx, dy, col]) => pc('container', z.X + dx, z.Y + dy, 2, 1, 30, { col })); for (let x = z.X + 1; x < z.X + 10; x += 2) pp('recycling', x, z.Y + 5);
    pc('veh', z.X + 2, z.Y + 7, 2, 1, 36, { dir: 'x', kind: 'truck', col: '#4FAA7C' }); scatter(z, ['crate', 'barrel', 'cone', 'crate', 'bush'], 9); },
  'Airfield': z => { lawnFill(z, .1); fill('tarmac', z.X, z.Y + 4, z.W, 3); fill('road-x', z.X + 1, z.Y + 5, z.W - 2, 1); mark(z.X, z.Y + 4, z.W, 3, 1); fill('tarmac', z.X + 8, z.Y, 12, 4); DEC.push({ f: 'runway', x: z.X, y: z.Y + 4, w: z.W, h: 3 });
    pb(V('warehouse', { wall: '#DCE6F5', roof: '#55677A', sign: 'HANGAR', door: '#3D5A9A' }), z.X + 1, z.Y + 1); pb(V('warehouse', { wall: '#F5E3C8', roof: '#B5625B', sign: 'HANGAR', door: '#7A2E28' }), z.X + 5, z.Y + 1); pc('tower', z.X + 21, z.Y + 1, 1, 1, 90, {});
    OCC[I(z.X + 10, z.Y + 2)] = 0; pc('plane', z.X + 10, z.Y + 1, 2, 2, 40, { col: '#E2605A' }); pc('plane', z.X + 14, z.Y + 1, 2, 2, 40, { col: '#4D8BD6' }); OCC[I(z.X + 24, z.Y + 5)] = 0; OCC[I(z.X + 25, z.Y + 5)] = 0; OCC[I(z.X + 24, z.Y + 6)] = 0; OCC[I(z.X + 25, z.Y + 6)] = 0; pc('plane', z.X + 24, z.Y + 5, 2, 2, 40, { col: '#F2C14E' });
    pc('windsock', z.X + 30, z.Y + 2, 1, 1, 50, {}); pc('windsock', z.X + 1, z.Y + 8, 1, 1, 50, {}); pp('cone', z.X + 18, z.Y + 3); pp('cone', z.X + 9, z.Y + 3); scatter(z, ['bush', 'tree-round', 'rock'], 8, ['grass', 'meadow']); },
  'Central Park': z => { lawnFill(z, .3); const cx = z.X + 10, cy = z.Y + 7;
    for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) { const e = ((x - cx) / 4.4) ** 2 + ((y - cy) / 2.9) ** 2; if (e < 1) sg(x, y, 'water'); else if (e < 2.1 || x === cx || y === cy) sg(x, y, 'gravel'); }
    [[cx - 2, cy - 1], [cx + 2, cy + 1], [cx, cy + 2]].forEach(([x, y]) => pn('lilypads', x, y)); pa('ducklings', cx + 1, cy - 1); pn('reeds', cx - 4, cy); pn('reeds', cx + 3, cy - 2); pp('boat', cx - 1, cy);
    pp('swing', z.X + 1, z.Y + 1); pp('slide', z.X + 3, z.Y + 2); pp('swing', z.X + 4, z.Y); pp('fountain', z.X + 17, z.Y + 12); pp('icecream', z.X + 11, z.Y + 1); pp('noticeboard', z.X + 9, z.Y + z.H - 1); pp('birdhouse', z.X + 18, z.Y + 2);
    scatter(z, ['bench', 'benchcat', 'bench', 'streetlight'], 10, ['gravel']); scatter(z, ['tree-round', 'tree-blossom', 'tree-maple', 'tree-round', 'flowerbed', 'bush', 'flowerbed', 'butterflies'], 52, ['grass', 'meadow']); },
  'Lakeside Park': z => { lawnFill(z, .35); fill('gravel', z.X, z.Y + 4, z.W, 1); const jx = z.X + 15; for (let y = z.Y + 3; y > z.Y - 12; y--) { const w = WET.has(G[I(jx, y)]); sg(jx, y, 'boardwalk'); if (w && WET.has(G[I(jx, y - 3)]) && REG[I(jx, y - 3)] === R.LAKE && y < z.Y - 6) break; }
    pp('boat', jx + 1, z.Y - 8); pp('boat', jx - 2, z.Y - 9); scatter(z, ['bench', 'benchcat', 'streetlight', 'bench'], 7, ['gravel']); pp('icecream', z.X + 13, z.Y + 5); pp('noticeboard', z.X + 17, z.Y + 5);
    scatter(z, ['tree-blossom', 'tree-round', 'tree-blossom', 'flowerbed', 'bush', 'reeds', 'butterflies', 'cafetable'], 26, ['grass', 'meadow']); },
  'Sports Field': z => { lawnFill(z, .05); fill('track', z.X + 2, z.Y + 3, 17, 11); fill('pitch', z.X + 3, z.Y + 4, 15, 9); DEC.push({ f: 'pitch', x: z.X + 3, y: z.Y + 4, w: 15, h: 9 }); mark(z.X + 2, z.Y + 3, 17, 11, 1);
    OCC[I(z.X + 3, z.Y + 8)] = OCC[I(z.X + 3, z.Y + 9)] = OCC[I(z.X + 17, z.Y + 8)] = OCC[I(z.X + 17, z.Y + 9)] = 0; pc('goal', z.X + 3, z.Y + 8, 1, 2, 30, { dir: 'x' }); pc('goal', z.X + 17, z.Y + 8, 1, 2, 30, { dir: 'x', far: 1 });
    for (let x = z.X + 4; x < z.X + 17; x += 2) pp('bench', x, z.Y + 1); [[1, 2], [19, 2], [1, 14], [19, 14]].forEach(([dx, dy]) => pp('streetlight', z.X + dx, z.Y + dy)); pp('vending', z.X + 19, z.Y); pp('bikerack', z.X + 20, z.Y + 5); pp('bikerack', z.X + 20, z.Y + 6);
    pb(V('gym', { sign: 'CLUB' }), z.X, z.Y) ; scatter(z, ['tree-round', 'bush', 'tree-round'], 6, ['grass', 'meadow']); },
  'Campground': z => { for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) if (gk(x, y) !== 'dirt') sg(x, y, z.r() < .2 ? 'forest' : z.r() < .5 ? 'grass' : 'forestp');
    for (let x = 62; x < z.X + 9; x++) if (REG[I(x, z.Y + 4)] !== R.TRACK) { sg(x, z.Y + 4, 'dirt'); mark(x, z.Y + 4, 1, 1, 4); }
    pb('cabin', z.X + 1, z.Y + 1); pb('cabin', z.X + 11, z.Y + 1); pb(V('cabin', { roof: '#B5625B' }), z.X + 12, z.Y + 6); [[5, 1], [7, 2], [4, 6], [6, 7], [9, 6], [2, 6]].forEach(([dx, dy]) => pp('tent', z.X + dx, z.Y + dy)); pp('campfire', z.X + 6, z.Y + 5 - 2); pp('campfire', z.X + 3, z.Y + 7);
    pp('signpost', z.X, z.Y + 3); pp('noticeboard', z.X + 9, z.Y + 3); pp('bench', z.X + 8, z.Y + 7); scatter(z, ['tree-pine', 'tree-snowpine', 'tree-pine', 'rock', 'mushrooms', 'bush'], 16, ['grass', 'forest', 'forestp']); },
  'Cemetery': z => { fill('lawn', z.X, z.Y, z.W, z.H); fill('gravel', z.X + 5, z.Y, 2, z.H); fill('gravel', z.X, z.Y + 6, z.W, 1); pb(V('cottage', { wall: '#E6E2EC', roof: '#55677A', door: '#5A4B86', chimney: false }), z.X + 8, z.Y);
    for (let y = z.Y + 1; y < z.Y + z.H - 1; y += 2) for (let x = z.X + 1; x < z.X + z.W - 1; x++) if (gk(x, y) === 'lawn' && z.r() < .72) pc('grave', x, y, 1, 1, 24, { v: Math.floor(z.r() * 3) });
    [[0, 0], [11, 11], [0, 11], [4, 5], [7, 7]].forEach(([dx, dy]) => pn('tree-maple', z.X + dx, z.Y + dy)); for (let x = z.X + 1; x < z.X + 5; x++) pn('hedge', x, z.Y + z.H - 1); pp('bench', z.X + 7, z.Y + 5); pn('flowerbed', z.X + 4, z.Y + 7); pn('flowerbed', z.X + 7, z.Y + 9); },
  'Workshops': z => { fill('tarmac', z.X, z.Y, z.W, z.H); fill('sidewalk', z.X, z.Y, z.W, 1);
    [[V('warehouse', { wall: '#D98A6A', roof: '#6B4A3A', sign: 'WOOD', door: '#5A3A2A' }), 1], [V('busdepot', { sign: 'GARAGE', wall: '#F2E6D0', roof: '#D9CDB6', trim: '#E2605A', door: '#E2605A', veh: '#E2605A' }), 5], [V('warehouse', { wall: '#F2C96B', roof: '#8C6A4A', sign: 'TOOLS', door: '#6B4A3A' }), 10],
      [V('warehouse', { wall: '#9AD1C9', roof: '#3F6A6A', sign: 'PAINT', door: '#2F5A5A' }), 14], [V('busdepot', { sign: 'METAL', wall: '#DCE0E8', roof: '#B9C0CC', trim: '#55677A', door: '#55677A', veh: '#8B90A0' }), 18], [V('warehouse', { wall: '#C9B6E6', roof: '#5A4B86', sign: 'PRINT', door: '#4A3D70' }), 23]].forEach(([d, dx]) => pb(d, z.X + dx, z.Y + 1));
    [[2, 5, '#E2605A'], [9, 6, '#4D8BD6'], [16, 5, '#F2C14E'], [22, 6, '#6CC9A0']].forEach(([dx, dy, col]) => pc('container', z.X + dx, z.Y + dy, 2, 1, 30, { col })); car(z.X + 6, z.Y + 5, 'x'); pc('veh', z.X + 12, z.Y + 7, 2, 1, 36, { dir: 'x', kind: 'truck', col: '#F08A3C' });
    scatter(z, ['crate', 'barrel', 'cone', 'crate', 'scooter', 'streetlight', 'recycling', 'vending'], 18, ['tarmac'], z.X, z.Y + 4, z.W, 5); },
  'Factory': z => { fill('tarmac', z.X, z.Y, z.W, z.H); pb(V('warehouse', { w: 5, h: 3, H: 58, R: 20, wall: '#E3C9B0', roof: '#7A5A4A', sign: 'FACTORY', door: '#5A3A2A', winR: 3 }), z.X + 1, z.Y + 1); pc('stack', z.X + 7, z.Y + 1, 1, 1, 150, { H: 96 }); pc('stack', z.X + 7, z.Y + 3, 1, 1, 150, { H: 78 });
    pc('tank', z.X + 9, z.Y + 1, 2, 2, 60, { col: '#DCE0E8', H: 40 }); pc('tank', z.X + 12, z.Y + 1, 2, 2, 60, { col: '#F2C96B', H: 30 }); [[9, 5, '#4D8BD6'], [12, 6, '#E2605A'], [8, 7, '#F2C14E']].forEach(([dx, dy, col], i) => pc('container', z.X + dx, z.Y + dy, 2, 1, 44, { col, two: i === 1 }));
    pc('veh', z.X + 3, z.Y + 6, 2, 1, 36, { dir: 'x', kind: 'truck', col: '#4D8BD6' }); scatter(z, ['crate', 'barrel', 'cone', 'streetlight', 'crate'], 8); },
  'Farm plot': z => { lawnFill(z, .3); fill('farmland', z.X + 1, z.Y + 1, z.W - 2, 4); pp('forsale', z.X + (z.W >> 1), z.Y + z.H - 2); pp('scarecrow', z.X + 4, z.Y + 2); pp('haybale', z.X + 1, z.Y + 6); pn('bush', z.X + 7, z.Y + 7); },
  'Empty lot': z => { const sale = z.owner === 'For sale'; for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) sg(x, y, sale ? (hash(x >> 1, y >> 1, 6) < .3 ? 'dirt' : z.r() < .15 ? 'meadow' : 'grass') : z.r() < .55 ? 'meadow' : 'grass');
    const cx = z.X + (z.W >> 1), cy = z.Y + z.H - 2; if (sale) { pp('forsale', cx, cy); if (z.W * z.H > 60) pp('forsale', z.X + 1, z.Y + 1); } else { pp('signpost', cx, cy); pn(pk(z.r, ['tree-round', 'tree-blossom']), z.X + 1, z.Y + 1); pa('butterflies', cx - 2, cy - 2); }
    scatter(z, sale ? ['bush', 'rock', 'cone', 'crate'] : ['bush', 'flowerbed', 'rock', 'bush'], Math.max(2, (z.W * z.H) >> 5)); },
};
const KIND = z => z.t === 'com' ? 'commercial' : z.t === 'res' ? 'residential' : z.t === 'inf' ? 'infrastructure' : z.t === 'ind' ? 'industry' : z.t === 'emp' ? 'forsale' : z.t === 'grn' ? 'park' : /School|College/.test(z.label) ? 'school' : /Hospital|Clinic/.test(z.label) ? 'hospital' : 'civic';
zones.forEach((z, i) => { z.i = i; z.X = z.x * S; z.Y = z.y * S; z.W = z.w * S; z.H = z.h * S; z.kind = KIND(z); z.type = TYPES[z.t]; z.col = TCOL[z.t]; z.r = rng(1000 + i * 7919);
  z.use = z.t === 'emp' && z.label === 'Empty lot' ? EMPTY_USE[z.owner] : USE[z.label];
  for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) ZN[I(x, y)] = i; });
/*ZONEKIT-HOOK*/
zones.forEach(z => { z.n0 = OBJ.length; (ZF[z.label] || ZF['Empty lot'])(z); });

// ---------- terrain dressing ----------
const clearT = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { if (!inb(i, j)) return false; const q = I(i, j); if (OCC[q] || ZN[q] >= 0 || REG[q] === R.TRACK || REG[q] === R.ROAD || REG[q] === R.RAIL || WET.has(G[q])) return false; } return true; };
RAILCURVE.forEach(p => mark(p[0] - 1, p[1] - 1, 2, 2, 4));
DEC.push({ f: 'rail', x: 0, y: 0, w: 0, h: 0, bb: [(-3 - 160) * 32 - 40, (-3 + 147) * 16 - 30, (73 - 147) * 32 + 40, (73 + 160) * 16 + 30] });
pc('veh', RAILX1 - 1, RAILY, 1, 1, 30, { kind: 'buffer' });
// mountains: the plan's named peaks, then smaller seeded ones
PEAKS.forEach(([px, py], n) => { for (let r = n % 3 === 0 ? 4 : 3; r >= 2; r--) { const x = Math.round(px * S) - r, y = Math.round(py * S) - r; if (clearT(x, y, 2 * r, 2 * r)) { pc('peak', x, y, 2 * r, 2 * r, r * 56 + 20, { r, H: r * 56, v: n }); break; } } });
for (let ty = 0; ty < ROWS; ty += 2) for (let tx = 0; tx < COLS; tx += 2) { const i = I(tx, ty); if (REG[i] !== R.MOUNT || MD[i] < 1.6) continue; const h = hash(tx, ty, 11); if (h > .2) continue; const r = MD[i] > 3 && h < .09 ? 2 : 1; if (ZK && zid(r === 2 ? 'peak' : 'peak-small')) { const e = zid(r === 2 ? 'peak' : 'peak-small'); if (clearT(tx, ty, e.w, e.h)) pz(e.id, tx, ty); } else if (clearT(tx, ty, 2 * r, 2 * r)) pc('peak', tx, ty, 2 * r, 2 * r, r * 50 + 20, { r, H: r * 44 + h * 60, v: tx + ty, snow: G[i] === K.snow || MD[i] > 3.2 }); }
// farms and desert homes
[[42, 51], [60, 39], [48, 78], [66, 57], [144, 162]].forEach(([x, y], n) => { if (clearT(x, y, 4, 2)) { pb('farm', x, y); fill('grass', x - 1, y - 1, 7, 5); pp('haybale', x + 4, y + 1); pp('haybale', x + 5, y); pp('doghouse', x, y + 2); if (n % 2 === 0 && clearT(x + 5, y + 2, 1, 1)) pb('windmill', x + 5, y + 2); } });
[[52, 128], [44, 133], [56, 137], [30, 137], [12, 140], [36, 150], [62, 150]].forEach(([x, y]) => { if (clearT(x, y, 2, 2)) { pb('adobe', x, y); pn('cactus', x + 2, y); put('barrel', x + 2, y + 2); } });
(() => { const h = HILLS[0], x = Math.round(h.cx * S), y = Math.round(h.cy * S); pb('windmill', x, y); pp('bench', x + 1, y + 2); pp('signpost', x + 2, y + 6); const k = HILLS[1], kx = Math.round(k.cx * S), ky = Math.round(k.cy * S); [[0, 0, '#E2605A'], [-4, 1, '#4D8BD6'], [3, -2, '#F2C14E']].forEach(([dx, dy, col]) => pc('kite', kx + dx, ky + dy, 1, 1, 96, { col })); pp('bench', kx + 1, ky + 2); })();
DUNES.forEach(([x, y]) => { const tx = Math.round(x * S), ty = Math.round(y * S); if (clearT(tx, ty, 2, 2)) pc('dune', tx, ty, 2, 2, 40, { v: tx }); });
// oasis ring, beach sets
for (let a = 0; a < 12; a++) { const x = Math.round(OASIS.cx * S + Math.cos(a * .52) * 4.6), y = Math.round(OASIS.cy * S + Math.sin(a * .52) * 3.6); if (clearT(x, y, 1, 1)) put(a % 4 === 3 ? 'reeds' : a % 5 === 2 ? 'bush' : 'palm', x, y); }
(() => { const x = Math.round(OASIS.cx * S), y = Math.round(OASIS.cy * S); pn('lilypads', x - 1, y); pb('adobe', x + 3, y - 5); pp('tent', x - 5, y + 3); pp('campfire', x - 3, y + 4); })();
[27, 31, 44, 52].forEach((v, n) => { const x = Math.round((coastX(v) - .9) * S), y = v * S; if (clearT(x, y, 1, 1)) pp('lifeguard', x, y); });
for (let n = 0; n < 6; n++) { const v = 23.6 + n * 1.7, x = Math.round((coastX(v) - 2.4) * S), y = Math.round(v * S); if (clearT(x, y, 1, 1)) pb(V('beachhut', n % 2 ? { stripes: ['#F7CF5A', '#FFFFFF'], roof: '#6FB3E8', door: '#F2836B' } : n % 3 ? { stripes: ['#F58FAD', '#FFFFFF'], roof: '#5E8C6A' } : {}), x, y); }
// per-tile dressing
const TREES = [['tree-round', 'tree-round', 'tree-maple', 'tree-pine', 'tree-round', 'tree-maple'], ['tree-pine', 'tree-pine', 'bamboo', 'tree-round', 'tree-pine'], ['tree-blossom', 'tree-round', 'tree-blossom', 'tree-round'], ['tree-round', 'tree-maple', 'tree-round', 'tree-blossom']];
const nearWet = (x, y) => (inb(x - 1, y) && WET.has(G[I(x - 1, y)])) || (inb(x + 1, y) && WET.has(G[I(x + 1, y)])) || (inb(x, y - 1) && WET.has(G[I(x, y - 1)])) || (inb(x, y + 1) && WET.has(G[I(x, y + 1)]));
let lakeBoats = 0;
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
  const i = I(tx, ty); if (OCC[i] || ZN[i] >= 0) continue; const r = REG[i], h = hash(tx, ty, 20), h2 = hash(tx, ty, 21), k = G[i], t = a => a[Math.floor(h2 * a.length)];
  if (r === R.TRACK || k === K.gravel || k === K.boardwalk || k === K['bridge-y']) continue;
  if (r === R.ROAD) { const lx = Math.floor(tx / S), ly = Math.floor(ty / S), cross = isH(lx, ly) && isV(lx, ly);
    if (k === K.sidewalk && !cross) { const hz = isH(lx, ly), a = hz ? tx : ty, side = (hz ? ty : tx) % 3;
      if ((side === 0 && a % 8 === 3) || (side === 2 && a % 8 === 7)) pp('streetlight', tx, ty); else if (h < .03) put(t(['bench', 'hydrant', 'postbox', 'bikerack', 'recycling', 'busstop', 'potted', 'potted', 'signpost', 'bike', 'phonebooth', 'tree-round', 'tree-round']), tx, ty); }
    else if (k === K['road-x'] && h < .035) car(tx, ty, 'x'); else if (k === K['road-y'] && h < .035) car(tx, ty, 'y');
    continue; }
  if (r === R.RAIL) continue;
  if (WET.has(k)) {
    if (r === R.LAKE) { if (k === K.lake && h < .0025 && lakeBoats++ < 5) pp('boat', tx, ty); else if (k === K.lake && h > .994) pa('ducklings', tx, ty); }
    else if (r === R.SEA) { if (k === K.shallow && h < .004) pp('boat', tx, ty); else if (k === K.deep && h < .0022) pp('buoy', tx, ty); else if (k === K.shallow && h > .996) pa('seagull', tx, ty); }
    continue; }
  if (nearWet(tx, ty) && r !== R.BEACH && r !== R.DESERT) { if (h < .3) pn('reeds', tx, ty); else if (h < .38) pn('rock', tx, ty); continue; }
  if (r === R.MEADOW) { if (h < .034) pn(t(['tree-round', 'tree-round', 'tree-round', 'tree-blossom', 'tree-maple', 'tree-pine']), tx, ty); else if (h < .052) pn('bush', tx, ty); else if (h < .058) pn('rock', tx, ty); else if (h < .061) pa('butterflies', tx, ty); }
  else if (r === R.MOUNT) { const m = MD[i]; if (k === K.snow) { if (h < .055) pn('tree-snowpine', tx, ty); else if (h < .08) pn('rock', tx, ty); } else if (h < (m < 2.6 ? .2 : .1)) pn(m < 2 + h2 ? 'tree-pine' : 'tree-snowpine', tx, ty); else if (h < .25) pn('rock', tx, ty); }
  else if (r >= R.WOODS && r < R.WOODS + 4) { if (h < .27) pn(t(TREES[r - R.WOODS]), tx, ty); else if (h < .3) pn('mushrooms', tx, ty); else if (h < .335) pn('bush', tx, ty); else if (h < .345) pn('rock', tx, ty); else if (h < .348) pp('campfire', tx, ty); }
  else if (r === R.FARM || r === R.FARM + 1) { const edge = tx % 7 === 0 || ty % 6 === 0;
    if (k === K.lawn) { if (tx % 2 === 1 && ty % 2 === 1 && !edge) pn(hash(Math.floor(tx / 7), Math.floor(ty / 6), 22) < .5 ? 'tree-round' : 'tree-blossom', tx, ty); }
    else if (k === K.farmland) { if (tx % 7 === 3 && ty % 6 === 3) pp('scarecrow', tx, ty); }
    else if (k === K.wheat) { if (h < .012) pp('haybale', tx, ty); }
    else if (k === K.meadow) { if (h < .05) pp('haybale', tx, ty); else if (h < .07) pn('bush', tx, ty); }
    else if (edge) { if (h < .05) pn(t(['tree-round', 'bush', 'tree-round', 'hedge']), tx, ty); } }
  else if (r === R.DESERT) { if (h < .032) pn('cactus', tx, ty); else if (h < .046) pn('rock', tx, ty); else if (h < .052 && clearT(tx, ty, 2, 2)) pc('dune', tx, ty, 2, 2, 40, { v: tx + ty }); else if (h < .056) pn('bush', tx, ty); }
  else if (r === R.BEACH) { const cd = (tx + .5) / S - coastX((ty + .5) / S); if (cd < -1.9) { if (h < .1) pn('palm', tx, ty); else if (h < .13) pn('bush', tx, ty); } else if (cd < -.5) { if (h < .05) { pp('beachumbrella', tx, ty); if (free(tx + 1, ty)) pp('deckchair', tx + 1, ty); } else if (h < .065) pp('deckchair', tx, ty); else if (h < .075) pa('crab', tx, ty); } else if (h < .02) pa(h2 < .5 ? 'seagull' : 'crab', tx, ty); else if (h < .03) pn('rock', tx, ty); }
  else if (r === R.HILL || r === R.HILL + 1) { if (h < .03) pn(t(['tree-round', 'tree-blossom', 'bush']), tx, ty); else if (h < .045) pa('butterflies', tx, ty); }
  else if (r === R.OASIS) { if (h < .12) pn(t(['palm', 'bush', 'flowerbed']), tx, ty); }
}
// lake dressing that needs the final shoreline
for (let ty = 1; ty < ROWS - 1; ty++) for (let tx = 1; tx < COLS - 1; tx++) { const i = I(tx, ty); if (G[i] !== K.lake) continue; let land = false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!WET.has(G[I(tx + a, ty + b)])) land = true; if (land) { G[i] = K.water; if (!OCC[i] && hash(tx, ty, 23) < .1) pn('lilypads', tx, ty); } }
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const i = I(tx, ty), k = G[i]; if (k !== K.water && k !== K.lake && k !== K.shallow && k !== K.deep) continue; let e = 0;
  if (tx > 0 && !WET.has(G[i - 1])) e |= 1; if (tx < COLS - 1 && !WET.has(G[i + 1])) e |= 2; if (ty > 0 && !WET.has(G[i - COLS])) e |= 4; if (ty < ROWS - 1 && !WET.has(G[i + COLS])) e |= 8; EDGE[i] = e; }

// ---------- zone elements from ZoneKit, when it is inlined: picked by zone kind, seeded, by footprint and ground hint ----------
const zkCount = {};
if (ZK) (() => {
  const LANDG = { grass: ['grass', 'meadow', 'lawn', 'forest', 'forestp'], meadow: ['grass', 'meadow', 'lawn'], plaza: ['plaza', 'sidewalk', 'gravel', 'tarmac'], sidewalk: ['plaza', 'sidewalk', 'gravel', 'tarmac'], path: ['gravel', 'plaza', 'sidewalk', 'grass', 'meadow'], sand: ['sand', 'sandp', 'dune', 'desert'], beach: ['sand', 'sandp'], desert: ['dune', 'desert'],
    dirt: ['dirt', 'tarmac', 'grass', 'dune', 'gravel'], farmland: ['farmland', 'wheat'], wheat: ['farmland', 'wheat'], forest: ['forest', 'forestp', 'grass'], rock: ['rock', 'rockp', 'snow'], snow: ['snow', 'rock', 'rockp'], boardwalk: ['boardwalk', 'tarmac'], road: ['tarmac'], tarmac: ['tarmac', 'plaza', 'sidewalk'], 'road-x': ['tarmac'], 'road-y': ['tarmac'], 'rail-x': ['rail-x'] };
  const WG = new Set(['water', 'shallow', 'deep', 'lake']), NOGO = new Set(['road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'rail-x', 'xing', 'pitch', 'track', 'walk', 'bridge', 'bridge-y', 'boardwalk']);
  const els = k => (ZK.zones[k] || []).map(zid).filter(e => e && !/^peak/.test(e.id)), land = i => !WET.has(G[i]), wetk = i => G[i] === K.water || G[i] === K.lake || G[i] === K.shallow || G[i] === K.deep;
  const all = (x, y, w, h, f) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!inb(i, j) || !f(I(i, j))) return false; return true; };
  const place = e => { zkCount[e.id] = (zkCount[e.id] || 0) + 1; };
  // plan zones: a few elements each in the space the layout left free
  zones.forEach(z => { const c = els(z.kind); if (!c.length) return; const r = rng(5000 + z.i * 31), n = z.t === 'emp' ? 1 : Math.max(1, Math.min(6, Math.round(z.W * z.H / 45))), order = shuffled(r, c); let done = 0;
    for (let t = 0; t < n * 60 && done < n; t++) { const e = order[(done + (t >> 3)) % order.length], x = z.X + Math.floor(r() * (z.W - e.w + 1)), y = z.Y + Math.floor(r() * (z.H - e.h + 1)), strict = t < n * 40 || /^(road|rail)/.test(e.g), wet = WG.has(e.g), ok = LANDG[e.g];
      if (!all(x, y, e.w, e.h, i => ZN[i] === z.i && !OCC[i] && (wet ? wetk(i) : land(i) && !NOGO.has(KN[G[i]]) && (!strict || !ok || ok.includes(KN[G[i]]))))) continue;
      if (!pz(e.id, x, y)) continue; if (!wet && ok && K[e.g] != null && !all(x, y, e.w, e.h, i => ok.includes(KN[G[i]]))) fill(e.g, x, y, e.w, e.h); place(e); done++; } });
  // terrain: sparse seeded scatter by region
  const NEAR = new Uint8Array(N); for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const r = REG[I(tx, ty)]; if (r !== R.LAKE && r !== R.RIVER) continue; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (inb(tx + a, ty + b) && land(I(tx + a, ty + b))) NEAR[I(tx + a, ty + b)] |= r === R.LAKE ? 1 : 2; }
  const E = { mountains: els('mountains'), lake: els('lake'), river: els('river'), seaside: els('seaside'), desert: els('desert'), woods: els('woods'), farmland: els('farmland') };
  const DENS = { mountains: .012, lake: .006, river: .05, seaside: .012, desert: .007, woods: .013, farmland: .012 };
  for (let ty = 1; ty < ROWS - 3; ty++) for (let tx = 1; tx < COLS - 3; tx++) { const i = I(tx, ty); if (OCC[i] || ZN[i] >= 0) continue; const r = REG[i]; if (r === R.ROAD || r === R.RAIL || r === R.TRACK) continue;
    const kind = r === R.MOUNT ? 'mountains' : r === R.LAKE ? 'lake' : r === R.RIVER ? 'river' : r === R.SEA || r === R.BEACH ? 'seaside' : r === R.DESERT || r === R.OASIS ? 'desert' : r >= R.WOODS && r < R.WOODS + 4 ? 'woods' : r === R.FARM || r === R.FARM + 1 ? 'farmland' : NEAR[i] & 1 ? 'lake' : NEAR[i] & 2 ? 'river' : null;
    if (!kind || !E[kind].length) continue; const shore = (kind === 'lake' || kind === 'river') && land(i), sea = r === R.SEA, d = shore ? .03 : sea ? .0025 : r === R.BEACH ? .03 : DENS[kind]; if (hash(tx, ty, 40) >= d) continue;
    const isWet = wetk(i), cand = E[kind].filter(e => WG.has(e.g) === isWet && (zkCount[e.id] || 0) < (e.w * e.h >= 4 ? 5 : e.w * e.h > 1 ? 8 : 36)); if (!cand.length) continue; const e = cand[Math.floor(hash(tx, ty, 41) * cand.length)], ok = LANDG[e.g];
    if (isWet) { if (!all(tx, ty, e.w, e.h, q => wetk(q) && !OCC[q] && ZN[q] < 0)) continue; if (e.g === 'deep' && G[i] !== K.deep) continue; if (e.g === 'shallow' && sea && G[i] !== K.shallow) continue; if (e.g === 'shallow' && !sea && r === R.LAKE && !EDGE[i] && G[i] !== K.water) continue;
      if (e.w >= 3 && !(land(I(tx - 1, ty)) && land(I(tx + e.w, ty)))) continue; if (e.h >= 2 && e.w === 1 && !land(I(tx, ty - 1))) continue; }
    else { if (!clearT(tx, ty, e.w, e.h)) continue; if (!all(tx, ty, e.w, e.h, q => REG[q] === r && (!ok || ok.includes(KN[G[q]]) || r === R.MEADOW))) continue; if (r === R.MEADOW && ok && K[e.g] != null && !ok.includes(KN[G[i]])) continue; }
    if (pz(e.id, tx, ty)) place(e); }
})();

// ---------- residents (static) ----------
const FOLK = (typeof PRESETS !== 'undefined' ? PRESETS : []).concat(typeof CRITTERS !== 'undefined' ? CRITTERS : []).map(p => Object.assign({}, p, { online: true }));
if (FOLK.length && (typeof __WORLD_NO_STATIC_RESIDENTS__ === 'undefined' || !__WORLD_NO_STATIC_RESIDENTS__)) (() => { const spots = []; for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) { const i = I(tx, ty), k = G[i]; if (OCC[i]) continue; const z = ZN[i] >= 0 ? zones[ZN[i]] : null;
    const w = k === K.plaza ? .05 : k === K.gravel && z ? .05 : k === K.sidewalk && REG[i] === R.ROAD ? .006 : k === K.sandp && REG[i] === R.BEACH ? .012 : k === K.pitch ? .03 : k === K.boardwalk ? .02 : k === K.sidewalk && z ? .04 : 0;
    if (hash(tx, ty, 30) < w) spots.push([tx, ty]); }
  const r = rng(77); shuffled(r, spots).slice(0, 64).forEach(([x, y], n) => { if (n % 9 === 8) put(pk(r, ['cat-orange', 'cat-black', 'dog-shiba', 'dog-white', 'pigeons']), x, y); else pr(FOLK[n % FOLK.length], x, y); }); })();
zones.forEach(z => { z.count = 0; });
OBJ.forEach(o => { const zi = ZN[I(Math.min(COLS - 1, Math.max(0, Math.floor(o.x))), Math.min(ROWS - 1, Math.max(0, Math.floor(o.y))))]; if (zi >= 0) zones[zi].count++; });

// ---------- custom drawings ----------
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function vehicle(c, x, y, a) {
  const k = a.kind, len = k === 'car' || k === 'police' || k === 'taxi' ? .78 : k === 'bus' || k === 'truck' || k === 'fire' ? 1.7 : k === 'amb' ? 1.5 : 2.8;
  if (k === 'buffer') { box(c, x + .3, y + .2, .2, .6, 12, '#E24B4B', '#F2836B'); return; }
  const dx = a.dir !== 'y', col = k === 'amb' ? '#FFFFFF' : k === 'police' ? '#FFFFFF' : k === 'taxi' ? '#F7CF5A' : k === 'fire' ? '#E24B4B' : a.col, wid = k === 'car' || k === 'police' || k === 'taxi' ? .46 : .56;
  const bx = dx ? x + .1 : x + (1 - wid) / 2, by = dx ? y + (1 - wid) / 2 : y + .1, bw = dx ? len : wid, bh = dx ? wid : len, low = k === 'car' || k === 'police' || k === 'taxi', H = low ? 8 : k === 'loco' || k === 'coach' ? 22 : 19;
  shadow(c, ...P(bx + bw / 2 + .1, by + bh / 2 + .1), (dx ? len : wid) * 24 + 6, 8);
  const f = box(c, bx, by, bw, bh, H, col, shade(col, 1.08), 3), side = dx ? f.L : f.R, end = dx ? f.R : f.L;
  if (OUT) { poly(c, [f.L(0, 0), f.L(1, 0), f.L(1, 1), f.L(0, 1)], 'rgba(0,0,0,0)', 1.1); poly(c, [f.R(0, 0), f.R(1, 0), f.R(1, 1), f.R(0, 1)], 'rgba(0,0,0,0)', 1.1); }
  if (low) { const g = box(c, bx + (dx ? len * .22 : .04), by + (dx ? .04 : len * .22), dx ? len * .5 : wid - .08, dx ? wid - .08 : len * .5, 7, '#BFE3F5', shade(col, 1.12), 3 + H); if (OUT) { poly(c, [g.L(0, 0), g.L(1, 0), g.L(1, 1), g.L(0, 1)], 'rgba(0,0,0,0)', 1); poly(c, [g.R(0, 0), g.R(1, 0), g.R(1, 1), g.R(0, 1)], 'rgba(0,0,0,0)', 1); }
    if (k === 'police') { quad(c, side, 0, 1, .3, .7, '#3D5A9A', 0); const t = U(P(bx + bw / 2, by + bh / 2), H + 12); rr(c, t[0] - 4, t[1] - 3, 8, 4, 1.5, '#E24B4B', .8); }
    if (k === 'taxi') { const t = U(P(bx + bw / 2, by + bh / 2), H + 12); rr(c, t[0] - 4, t[1] - 3, 8, 4, 1.5, '#3B2F45', .8); } }
  else { const n = k === 'truck' ? 1 : Math.round(len * 3); if (k === 'truck') { quad(c, side, dx ? .72 : .05, dx ? .95 : .28, .45, .85, '#BFE3F5', 1); line(c, side(dx ? .68 : .32, 0), side(dx ? .68 : .32, 1), INK, OUT ? 1 : 0.01); }
    else for (let i = 0; i < n; i++) quad(c, side, (i + .18) / n, (i + .82) / n, .48, .86, '#BFE3F5', 1);
    quad(c, end, .15, .85, .48, .86, '#BFE3F5', 1);
    if (k === 'amb') { quad(c, side, 0, 1, .22, .36, '#E2605A', 0); const p = side(.3, .62); rr(c, p[0] - 1.6, p[1] - 5, 3.2, 10, 1, '#E2605A', 0); rr(c, p[0] - 5, p[1] - 1.6, 10, 3.2, 1, '#E2605A', 0); const t = U(P(bx + bw / 2, by + bh / 2), H + 5); rr(c, t[0] - 4, t[1] - 3, 8, 4, 1.5, '#4D8BD6', .8); }
    if (k === 'fire') { quad(c, side, 0, 1, .22, .34, '#FFFFFF', 0); const l0 = U(P(bx + .2, by + bh / 2), H + 5), l1 = U(P(bx + bw - .2, by + bh / 2), H + 5); line(c, l0, l1, '#C9CED8', 3); for (let i = 0; i <= 6; i++) { const q = lerp(l0, l1, i / 6); line(c, [q[0] - 2, q[1] - 2], [q[0] + 2, q[1] + 2], '#8B90A0', 1); } }
    if (k === 'bus') quad(c, side, 0, 1, .16, .3, '#FFFFFF', 0);
    if (k === 'loco') { quad(c, side, 0, 1, .12, .26, '#F2C14E', 0); const t = U(P(bx + bw - .5, by + bh / 2), H + 3); rr(c, t[0] - 4, t[1] - 10, 8, 10, 2, '#3B2F45', 1); circ(c, t[0] + 3, t[1] - 16, 5, 'rgba(255,255,255,.8)', 0); circ(c, t[0] + 9, t[1] - 24, 7, 'rgba(255,255,255,.65)', 0); }
    if (k === 'coach') quad(c, side, 0, 1, .12, .26, '#FFF3D6', 0); }
  const nw = len > 2 ? 4 : 2; for (let i = 0; i < nw; i++) { const p = side((i + .5) / nw * .8 + .1, 0); ell(c, p[0], p[1] + 1.5, 3.6, 3.6, '#3B2F45', 0); circ(c, p[0], p[1] + 1.5, 1.4, '#C9CED8', 0); }
}
const CUS = {
  veh: (c, o) => vehicle(c, o.x, o.y, o.a),
  peak(c, o) { const { x, y } = o, r = o.a.r, Ht = o.a.H, s = 2 * r, v = o.a.v || 0, base = v % 2 ? '#B4B0BE' : '#ABA6B8';
    const L = P(x, y + s), Bm = P(x + s, y + s), Rr = P(x + s, y), top = U(P(x + r, y + r), Ht); top[0] += ((v * 7) % 9 - 4) * r * 1.5;
    const mL = lerp(L, Bm, .5), mR = lerp(Bm, Rr, .5); mL[1] -= Ht * .1; mR[1] -= Ht * .08;
    poly(c, [L, mL, Bm, top], shade(base, 1.05), 1.5); poly(c, [Bm, mR, Rr, top], shade(base, .8), 1.5);
    line(c, lerp(top, Bm, .3), lerp(top, Bm, .96), 'rgba(59,47,69,.25)', 1.2); line(c, lerp(top, mL, .5), lerp(L, mL, .6), 'rgba(59,47,69,.18)', 1.1); line(c, lerp(top, mR, .55), lerp(Rr, mR, .5), 'rgba(59,47,69,.22)', 1.1);
    if (o.a.snow !== false && r >= 1) { const f = r >= 3 ? .36 : .3, a = lerp(top, L, f), b = lerp(top, Bm, f * 1.15), d = lerp(top, Rr, f), z1 = lerp(a, b, .5), z2 = lerp(b, d, .5); z1[1] -= Ht * .07; z2[1] -= Ht * .06;
      poly(c, [top, a, lerp(a, z1, .5).map((q, n) => q + (n ? Ht * .05 : 0)), z1, lerp(z1, b, .5).map((q, n) => q + (n ? Ht * .04 : 0)), b], '#FFFFFF', 1.2); poly(c, [top, b, lerp(b, z2, .5).map((q, n) => q + (n ? Ht * .05 : 0)), z2, lerp(z2, d, .5).map((q, n) => q + (n ? Ht * .04 : 0)), d], '#DCE6F2', 1.2); } },
  dune(c, o) { const [cx, cy] = P(o.x + 1, o.y + 1), f = o.a.v % 2 ? -1 : 1; c.beginPath(); c.moveTo(cx - 44, cy + 6); c.quadraticCurveTo(cx - 14 * f, cy - 34, cx + 14 * f, cy - 14); c.quadraticCurveTo(cx + 32, cy - 4, cx + 46, cy + 8); c.quadraticCurveTo(cx, cy + 18, cx - 44, cy + 6); c.closePath(); c.fillStyle = '#F2DCA6'; c.fill(); ink(c, 1.2);
    c.beginPath(); c.moveTo(cx - 8 * f, cy - 21); c.quadraticCurveTo(cx + 6 * f, cy - 6, cx - 4 * f, cy + 12); c.quadraticCurveTo(cx + 26 * f, cy + 12, cx + 44 * f, cy + 7); c.quadraticCurveTo(cx + 24 * f, cy - 8, cx - 8 * f, cy - 21); c.closePath(); c.fillStyle = '#DDBB7A'; c.fill(); },
  grave(c, o) { const [cx, cy] = P(o.x + .5, o.y + .5), v = o.a.v; shadow(c, cx + 2, cy + 1, 9, 4); if (v === 2) { rr(c, cx - 2, cy - 20, 4, 20, 1, '#C9C5D3', 1.1); rr(c, cx - 7, cy - 15, 14, 4, 1, '#C9C5D3', 1.1); } else { rr(c, cx - 6, cy - 16, 12, 16, v ? 2 : 6, v ? '#B9B4C6' : '#D6D2DE', 1.1); line(c, [cx - 3, cy - 10], [cx + 3, cy - 10], 'rgba(59,47,69,.35)', 1); line(c, [cx - 3, cy - 7], [cx + 2, cy - 7], 'rgba(59,47,69,.35)', 1); }
    if (v !== 1) { circ(c, cx + 8, cy - 1, 2, '#F58FAD', .7); circ(c, cx + 11, cy + 1, 1.8, '#F7CF5A', .7); } },
  solar(c, o) { const { x, y } = o, a = U(P(x + .08, y + .92), 5), b = U(P(x + 1.92, y + .92), 5), d = U(P(x + 1.92, y + .12), 24), e = U(P(x + .08, y + .12), 24); shadow(c, ...P(x + 1.1, y + .7), 40, 10);
    line(c, P(x + .3, y + .2), U(P(x + .3, y + .2), 22), '#6E7484', 2); line(c, P(x + 1.7, y + .2), U(P(x + 1.7, y + .2), 22), '#6E7484', 2); poly(c, [a, b, d, e], '#3D5A9A', 1.3);
    for (let i = 1; i < 6; i++) line(c, lerp(a, b, i / 6), lerp(e, d, i / 6), '#9CC3F0', 1); for (let i = 1; i < 3; i++) line(c, lerp(a, e, i / 3), lerp(b, d, i / 3), '#9CC3F0', 1); poly(c, [lerp(a, b, .04), lerp(a, b, .2), lerp(e, d, .2), lerp(e, d, .04)], 'rgba(255,255,255,.22)', 0); },
  tank(c, o) { const [cx, cy] = P(o.x + 1, o.y + 1), H = o.a.H, col = o.a.col; shadow(c, cx + 4, cy + 2, 30, 13); ell(c, cx, cy, 26, 13, shade(col, .84), 1.3); c.fillStyle = col; c.fillRect(cx - 26, cy - H, 52, H); c.fillStyle = 'rgba(40,30,60,.12)'; c.fillRect(cx + 4, cy - H, 22, H);
    if (OUT) { line(c, [cx - 26, cy], [cx - 26, cy - H], INK, 1.3); line(c, [cx + 26, cy], [cx + 26, cy - H], INK, 1.3); } ell(c, cx, cy - H, 26, 13, shade(col, 1.08), 1.3); if (o.a.water) ell(c, cx, cy - H, 21, 10, '#86CDEA', 1); else line(c, [cx - 26, cy - H * .5], [cx + 26, cy - H * .5], 'rgba(59,47,69,.25)', 1.2); },
  stack(c, o) { const [cx, cy] = P(o.x + .5, o.y + .5), H = o.a.H; shadow(c, cx + 3, cy + 1, 12, 5); poly(c, [[cx - 8, cy], [cx + 8, cy], [cx + 5.5, cy - H], [cx - 5.5, cy - H]], '#C9784E', 1.3); poly(c, [[cx + 2, cy], [cx + 8, cy], [cx + 5.5, cy - H], [cx + 1.5, cy - H]], 'rgba(40,30,60,.14)', 0);
    [.72, .86].forEach(t => poly(c, [[cx - 8 + 2.5 * t, cy - H * t], [cx + 8 - 2.5 * t, cy - H * t], [cx + 8 - 2.5 * (t + .07), cy - H * (t + .07)], [cx - 8 + 2.5 * (t + .07), cy - H * (t + .07)]], '#FFFFFF', .8)); ell(c, cx, cy - H, 5.5, 2.4, '#5A3A2A', 1.1);
    [[4, 10, 7], [11, 22, 9], [20, 36, 11]].forEach(([dx, dy, r]) => circ(c, cx + dx, cy - H - dy, r, 'rgba(255,255,255,.78)', 0)); },
  kite(c, o) { const [cx, cy] = P(o.x + .5, o.y + .5), kx = cx + 26, ky = cy - 78; c.beginPath(); c.moveTo(cx, cy - 4); c.quadraticCurveTo(cx + 22, cy - 30, kx, ky + 12); c.strokeStyle = 'rgba(59,47,69,.6)'; c.lineWidth = 1; c.stroke();
    poly(c, [[kx, ky - 13], [kx + 10, ky], [kx, ky + 15], [kx - 10, ky]], o.a.col, 1.2); line(c, [kx, ky - 13], [kx, ky + 15], 'rgba(255,255,255,.6)', 1); line(c, [kx - 10, ky], [kx + 10, ky], 'rgba(255,255,255,.6)', 1);
    [[3, 22], [-2, 29], [3, 36]].forEach(([dx, dy], i) => poly(c, [[kx + dx - 3, ky + dy - 2], [kx + dx + 3, ky + dy + 2], [kx + dx + 3, ky + dy - 2], [kx + dx - 3, ky + dy + 2]], i % 2 ? '#FFFFFF' : o.a.col, .7)); circ(c, cx, cy - 3, 2, '#8A5A3A', .8); },
  goal(c, o) { const { x, y } = o, u = o.a.far ? x + .75 : x + .25, a = P(u, y + .2), b = P(u, y + 1.8), a2 = U(a, 20), b2 = U(b, 20), k = o.a.far ? .5 : -.5, ra = P(u + k, y + .2), rb = P(u + k, y + 1.8);
    poly(c, [a2, b2, rb, ra], 'rgba(255,255,255,.4)', 0); for (let i = 1; i < 6; i++) line(c, lerp(a2, b2, i / 6), lerp(ra, rb, i / 6), 'rgba(255,255,255,.8)', .8); [[a, a2], [b, b2], [a2, b2]].forEach(([p, q]) => { if (OUT) line(c, p, q, INK, 4.2); line(c, p, q, '#FFFFFF', 2.6); }); },
  container(c, o) { const { x, y } = o, col = o.a.col; shadow(c, ...P(x + 1.1, y + .65), 44, 12); const draw = (base, cc) => { const f = box(c, x + .1, y + .15, 1.8, .7, 18, cc, shade(cc, 1.12), base); if (OUT) { poly(c, [f.L(0, 0), f.L(1, 0), f.L(1, 1), f.L(0, 1)], 'rgba(0,0,0,0)', 1.1); poly(c, [f.R(0, 0), f.R(1, 0), f.R(1, 1), f.R(0, 1)], 'rgba(0,0,0,0)', 1.1); } for (let i = 1; i < 12; i++) line(c, f.L(i / 12, .08), f.L(i / 12, .92), 'rgba(59,47,69,.2)', 1); line(c, f.R(.5, .08), f.R(.5, .92), 'rgba(59,47,69,.3)', 1); };
    draw(0, col); if (o.a.two) draw(18, mix(col, '#FFFFFF', .35)); },
  crane(c, o) { const [cx, cy] = P(o.x + 1, o.y + 1); shadow(c, cx + 6, cy + 3, 30, 12); [[-18, 4], [18, 4], [0, -8], [0, 14]].forEach(([dx, dy]) => { line(c, [cx + dx, cy + dy], [cx + dx * .3, cy + dy * .3 - 84], INK, OUT ? 5 : 0.01); line(c, [cx + dx, cy + dy], [cx + dx * .3, cy + dy * .3 - 84], '#F2B23E', 3.4); });
    for (let i = 1; i < 5; i++) line(c, [cx - 18 + i * 2.6, cy + 4 - i * 17.5], [cx + 18 - i * 2.6, cy + 4 - i * 17.5], '#D9962E', 2); rr(c, cx - 9, cy - 98, 18, 14, 3, '#F2B23E', 1.3); rr(c, cx - 6, cy - 95, 8, 7, 1.5, '#BFE3F5', 1);
    line(c, [cx - 30, cy - 88], [cx + 62, cy - 112], INK, OUT ? 5.5 : 0.01); line(c, [cx - 30, cy - 88], [cx + 62, cy - 112], '#F2B23E', 3.8); line(c, [cx + 54, cy - 110], [cx + 54, cy - 62], '#3B2F45', 1.2); rr(c, cx + 49, cy - 62, 10, 7, 1.5, '#E2605A', 1); rr(c, cx - 34, cy - 92, 10, 9, 2, '#6E7484', 1); },
  plane(c, o) { const [cx, cy] = P(o.x + 1, o.y + 1), col = o.a.col; shadow(c, cx + 2, cy + 4, 34, 11); const ax = [.894, .447], ay = [-.894, .447], pt = (u, v, h) => [cx + ax[0] * u + ay[0] * v, cy + ax[1] * u + ay[1] * v - (h || 0)];
    poly(c, [pt(4, -34, 12), pt(14, -34, 12), pt(12, 34, 12), pt(2, 34, 12)], '#FFFFFF', 1.2); poly(c, [pt(-28, -12, 12), pt(-22, -12, 12), pt(-23, 12, 12), pt(-29, 12, 12)], '#FFFFFF', 1.1);
    c.beginPath(); const n = pt(30, 0, 11), t = pt(-30, 0, 13), u1 = pt(0, -7, 17), u2 = pt(0, 7, 6); c.moveTo(n[0], n[1]); c.quadraticCurveTo(u1[0] + 14, u1[1] + 4, t[0], t[1]); c.quadraticCurveTo(u2[0] - 6, u2[1] + 2, n[0], n[1]); c.closePath(); c.fillStyle = col; c.fill(); ink(c, 1.3);
    poly(c, [pt(-30, 0, 13), pt(-22, 0, 14), pt(-28, 0, 28)], col, 1.1); const w = pt(12, 0, 16); ell(c, w[0], w[1], 6, 3.4, '#BFE3F5', 1); const p = pt(31, 0, 11); line(c, [p[0], p[1] - 9], [p[0], p[1] + 9], '#3B2F45', 2); [-8, 8].forEach(v => { const q = pt(6, v * 1.6, 2); circ(c, q[0], q[1], 2.6, '#3B2F45', 0); }); },
  windsock(c, o) { const [cx, cy] = P(o.x + .5, o.y + .5); shadow(c, cx, cy, 5, 2.5); rr(c, cx - 1.5, cy - 40, 3, 40, 1.5, '#C9CED8', 1); ['#F08A3C', '#FFFFFF', '#F08A3C', '#FFFFFF'].forEach((col, i) => poly(c, [[cx + 1 + i * 6, cy - 40 + i], [cx + 7 + i * 6, cy - 39 + i], [cx + 7 + i * 6, cy - 33 + i * .4], [cx + 1 + i * 6, cy - 31 + i * .2]], col, .9)); },
  tower(c, o) { const [cx, cy] = P(o.x + .5, o.y + .5); shadow(c, cx + 3, cy + 1, 14, 6); poly(c, [[cx - 7, cy], [cx + 7, cy], [cx + 5, cy - 52], [cx - 5, cy - 52]], '#F2EEE6', 1.3); poly(c, [[cx + 1, cy], [cx + 7, cy], [cx + 5, cy - 52], [cx + 1, cy - 52]], 'rgba(40,30,60,.1)', 0);
    poly(c, [[cx - 9, cy - 52], [cx + 9, cy - 52], [cx + 13, cy - 68], [cx - 13, cy - 68]], '#BFE3F5', 1.3); line(c, [cx - 4, cy - 52], [cx - 5.5, cy - 68], INK, 1); line(c, [cx + 4, cy - 52], [cx + 5.5, cy - 68], INK, 1); rr(c, cx - 14, cy - 73, 28, 6, 2, '#E2605A', 1.2); line(c, [cx, cy - 73], [cx, cy - 86], '#3B2F45', 1.4); circ(c, cx, cy - 87, 2, '#E24B4B', .8); rr(c, cx - 2.5, cy - 10, 5, 10, 1, '#7A5236', 1); },
};
const DECF = {
  pitch(c, d) { const { x, y, w, h } = d, q = (u, v) => P(x + u, y + v), W = 'rgba(255,255,255,.9)', L = (a, b) => line(c, a, b, W, 1.8), m = .5;
    L(q(m, m), q(w - m, m)); L(q(w - m, m), q(w - m, h - m)); L(q(w - m, h - m), q(m, h - m)); L(q(m, h - m), q(m, m)); L(q(w / 2, m), q(w / 2, h - m));
    const ce = q(w / 2, h / 2), r = Math.min(w, h) * .16; c.beginPath(); c.ellipse(ce[0], ce[1], r * 45.25, r * 22.6, 0, 0, Math.PI * 2); c.strokeStyle = W; c.lineWidth = 1.8; c.stroke();
    const bh = h * .22, bw = w * .12; [[m, 1], [w - m, -1]].forEach(([u, s]) => { L(q(u, h / 2 - bh), q(u + s * bw, h / 2 - bh)); L(q(u + s * bw, h / 2 - bh), q(u + s * bw, h / 2 + bh)); L(q(u + s * bw, h / 2 + bh), q(u, h / 2 + bh)); }); },
  helipad(c, d) { const ce = P(d.x + 2, d.y + 2); c.beginPath(); c.ellipse(ce[0], ce[1], 1.5 * 45.25, 1.5 * 22.6, 0, 0, Math.PI * 2); c.fillStyle = '#7C8192'; c.fill(); c.strokeStyle = '#F7CF5A'; c.lineWidth = 3; c.stroke();
    const q = (u, v) => P(d.x + 2 + u, d.y + 2 + v); [[[-.5, -.6], [-.5, .6]], [[.5, -.6], [.5, .6]], [[-.5, 0], [.5, 0]]].forEach(([a, b]) => line(c, q(...a), q(...b), '#FFFFFF', 4)); },
  runway(c, d) { const q = (u, v) => P(d.x + u, d.y + v); [0, d.w].forEach(u0 => { for (let i = 0; i < 5; i++) { const v = .4 + i * .55, a = u0 ? u0 - 1.6 : .4; line(c, q(a, v), q(a + 1.2, v), '#FFFFFF', 2.6); } }); line(c, q(.2, .12), q(d.w - .2, .12), 'rgba(255,255,255,.7)', 1.4); line(c, q(.2, 2.88), q(d.w - .2, 2.88), 'rgba(255,255,255,.7)', 1.4); },
  rail(c) { const pts = RAILCURVE, pp2 = pts.map(p => P(p[0], p[1] + .5)); c.lineJoin = 'round'; c.lineCap = 'butt';
    const stroke = (off, col, w) => { c.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1] + .5 + off); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    c.beginPath(); pp2.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.strokeStyle = '#B9B2A6'; c.lineWidth = 24; c.stroke();
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 9; k++) { const p = lerp(pts[i], pts[i + 1], k / 9); line(c, P(p[0], p[1] + .24), P(p[0], p[1] + .76), '#8A5A3A', 3.2); }
    [-.14, .14].forEach(o => { stroke(o, '#4E5361', 2.6); stroke(o, '#C9CED8', 1.1); }); },
};
DEC.forEach(d => { if (!d.bb) d.bb = [(d.x - d.y - d.h) * 32 - 8, (d.x + d.y) * 16 - 8, (d.x + d.w - d.y) * 32 + 8, (d.x + d.y + d.w + d.h) * 16 + 8]; });

// ---------- ground ----------
function ground(c, k, x, y, lite, e) {
  const d = tileD(x, y), at = (u, v) => P(x + u, y + v), kind = KN[k];
  if (lite) { path(c, d); c.fillStyle = BASEC[kind] || ROADC; c.fill(); c.lineWidth = 1; c.strokeStyle = c.fillStyle; c.stroke(); return; }
  const base = () => { path(c, d); c.fillStyle = BASEC[kind]; c.fill(); if (OUT) { c.lineWidth = 0.8; c.strokeStyle = 'rgba(59,47,69,.22)'; c.stroke(); } };
  const speck = (pts, col) => pts.forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 1.6, .9, col, 0); });
  switch (kind) {
    case 'crosswalk-y': base(); for (let i = 0; i < 5; i++) { const v0 = .08 + i * .18; poly(c, [at(.1, v0), at(.9, v0), at(.9, v0 + .09), at(.1, v0 + .09)], '#FFFFFF', 0); } break;
    case 'lake': base(); if ((x + y * 3) % 4 === 0) wave(c, at(.5, .5), 'rgba(255,255,255,.75)', 1.3); break;
    case 'gravel': base(); [[.3, .3], [.7, .55], [.4, .8]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 3.2, 1.6, '#D9C39A', 0); }); break;
    case 'sandp': base(); speck([[.25, .25], [.6, .2], [.8, .4], [.4, .42], [.3, .7], [.7, .75]], '#DCC68C'); break;
    case 'dune': base(); if ((x * 3 + y) % 3 === 0) wave(c, at(.4, .5), '#D9B372', 1.2); speck([[.75, .3], [.2, .6]], '#D2AC6B'); break;
    case 'rockp': base(); line(c, at(.15, .3), at(.45, .45), 'rgba(59,47,69,.22)', 1); line(c, at(.45, .45), at(.4, .8), 'rgba(59,47,69,.22)', 1); if ((x + y) % 3 === 0) line(c, at(.45, .45), at(.8, .35), 'rgba(59,47,69,.22)', 1); break;
    case 'forestp': base(); [[.2, .3], [.7, .6]].forEach(([u, v]) => { const p = at(u, v); line(c, [p[0] - 2, p[1]], [p[0] - 3.5, p[1] - 4.5], '#6FAE5A', 1.3); line(c, [p[0] + 2, p[1]], [p[0] + 3.5, p[1] - 4.5], '#6FAE5A', 1.3); }); { const p = at(.45, .4); ellR(c, p[0], p[1], 2.2, 1.1, .5, (x + y) % 2 ? '#E8743B' : '#F2B23E', 0); } break;
    case 'bridge-y': { path(c, d); c.fillStyle = TBASE.water; c.fill(); const f = (u, v, hh) => U(at(u, v), hh);
      poly(c, [f(.8, 0, 0), f(.8, 1, 0), f(.8, 1, 5), f(.8, 0, 5)], '#A9794A', 1); poly(c, [f(.2, 0, 5), f(.8, 0, 5), f(.8, 1, 5), f(.2, 1, 5)], '#D2A56E', 1.1); for (let i = 1; i < 6; i++) line(c, f(.2, i / 6, 5), f(.8, i / 6, 5), 'rgba(110,70,40,.5)', 1);
      [.2, .8].forEach(u => { line(c, f(u, 0, 14), f(u, 1, 14), '#8A5A3A', 2); [0, .5, 1].forEach(v => line(c, f(u, v, 5), f(u, v, 14), '#8A5A3A', 2)); }); break; }
    case 'xing': tile(c, 'road-y', x, y); [.36, .64].forEach(v => { line(c, at(0, v), at(1, v), '#4E5361', 2.6); line(c, at(0, v), at(1, v), '#C9CED8', 1.1); }); break;
    case 'pitch': path(c, d); c.fillStyle = (x >> 1) % 2 ? '#8FD070' : '#9BD97C'; c.fill(); break;
    case 'tarmac': base(); if ((x * 5 + y * 3) % 7 === 0) { const p = at(.5, .5); ell(c, p[0], p[1], 4, 1.8, 'rgba(59,47,69,.1)', 0); } break;
    case 'lawn': base(); break;
    case 'track': base(); line(c, at(0, .5), at(1, .5), 'rgba(255,255,255,.45)', 1); line(c, at(.5, 0), at(.5, 1), 'rgba(255,255,255,.2)', 1); break;
    case 'walk': tile(c, 'grass', x, y); poly(c, [at(-.2, 0), at(.2, 0), at(.2, 1), at(-.2, 1)], '#E9D7B4', 0); { const p = at(0, .35), q = at(0, .75); ell(c, p[0], p[1], 4, 2, '#D9C39A', 0.8); ell(c, q[0], q[1], 4, 2, '#D9C39A', 0.8); } break;
    default: tile(c, kind, x, y);
  }
  if (e) { const F = 'rgba(255,255,255,.85)'; if (e & 1) line(c, at(.1, .08), at(.1, .92), F, 2.2); if (e & 2) line(c, at(.9, .08), at(.9, .92), F, 2.2); if (e & 4) line(c, at(.08, .1), at(.92, .1), F, 2.2); if (e & 8) line(c, at(.08, .9), at(.92, .9), F, 2.2); }
}
function drawObj(c, o) {
  switch (o.t) {
    case 'b': building(c, o.b, o.x, o.y); break;
    case 'n': nature(c, o.k, o.x, o.y); break;
    case 'p': prop(c, o.k, o.x, o.y); break;
    case 'a': animal(c, o.k, o.x, o.y); break;
    case 'r': { const s = P(o.x + .5, o.y + .5); resident(c, o.o, s[0], s[1]); break; }
    case 'c': CUS[o.f](c, o); break;
    case 'z': ZK.draw(c, o.id, o.x, o.y, o.a); break;
  }
}
// spatial index: 16 x 16 tile chunks, objects in global depth order
OBJ.sort((a, b) => a.d - b.d || a.i - b.i).forEach((o, n) => { o.s = n; });
const CW = Math.ceil(COLS / CH), CR = Math.ceil(ROWS / CH), CHUNKS = [];
for (let n = 0; n < CW * CR; n++) CHUNKS.push({ objs: [], bb: [1e9, 1e9, -1e9, -1e9] });
OBJ.forEach(o => { const ch = CHUNKS[Math.min(CR - 1, Math.floor(o.y / CH)) * CW + Math.min(CW - 1, Math.floor(o.x / CH))]; ch.objs.push(o); ch.bb[0] = Math.min(ch.bb[0], o.bb[0]); ch.bb[1] = Math.min(ch.bb[1], o.bb[1]); ch.bb[2] = Math.max(ch.bb[2], o.bb[2]); ch.bb[3] = Math.max(ch.bb[3], o.bb[3]); });
const hit = (b, x0, y0, x1, y1) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0;
// draws everything inside a world-pixel rectangle; the caller sets the transform and clip. mode: 0 full, 1 lite ground + objects, 2 flat ground only
function render(c, x0, y0, x1, y1, mode) {
  const m = 20, cs = [[x0 - 40, y0 - m], [x1 + 40, y0 - m], [x0 - 40, y1 + m], [x1 + 40, y1 + m]].map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  const ax = Math.max(0, Math.floor(Math.min(...cs.map(p => p[0])))), bx = Math.min(COLS - 1, Math.ceil(Math.max(...cs.map(p => p[0])))), ay = Math.max(0, Math.floor(Math.min(...cs.map(p => p[1])))), by = Math.min(ROWS - 1, Math.ceil(Math.max(...cs.map(p => p[1]))));
  for (let ty = ay; ty <= by; ty++) { const lo = Math.max(ax, Math.floor((x0 - 40) / 32 + ty - 1)), hi = Math.min(bx, Math.ceil((x1 + 40) / 32 + ty));
    for (let tx = lo; tx <= hi; tx++) { const py = (tx + ty) * 16; if (py + 32 < y0 - m || py - 16 > y1 + m) continue; const i = ty * COLS + tx; ground(c, G[i], tx, ty, mode > 0, mode ? 0 : EDGE[i]); } }
  if (mode === 2) return 0;
  for (const d of DEC) if (hit(d.bb, x0, y0, x1, y1)) DECF[d.f](c, d);
  const list = []; for (const ch of CHUNKS) if (ch.objs.length && hit(ch.bb, x0, y0, x1, y1)) for (const o of ch.objs) if (hit(o.bb, x0, y0, x1, y1)) list.push(o);
  list.sort((a, b) => a.s - b.s); for (const o of list) drawObj(c, o);
  return list.length;
}
// what is at a tile: a zone of the plan, a street, or a piece of terrain
const REGINFO = [
  ['Meadow', 'Open grassland around the town, with scattered trees.'], ['Pine Mountains', 'Snowy peaks and pine slopes along the north. The Pass Road leads up to the campground.'], ['Mirror Lake', 'A calm lake north of town. The water works draw from it and Silver River flows out of it.'],
  ['Silver River', 'Flows from Mirror Lake east to Gull Bay. A footbridge crosses it on the trail to Windy Hill.'], ['Gull Bay', 'The sea east of town, with the harbor piers and fishing boats.'], ['Beach', 'Sand, palms and beach umbrellas.'], ['Sunset Desert', 'Dunes and cacti in the south-west, crossed by the Desert Road and the Sand Line railway.'],
  [FOREST_NAMES[0], 'Old mixed forest on the western edge of the map.'], [FOREST_NAMES[1], 'Pine and bamboo forest between the mountains and the coast.'], [FOREST_NAMES[2], 'A small blossom grove on the west shore of Mirror Lake.'], [FOREST_NAMES[3], 'Woods around Kite Hill in the south-east.'],
  ['Green Acres', 'Farm fields, orchards and pastures west of town.'], ['South Fields', 'Fields south of the railway.'], ['Windy Hill', 'A grassy hill with a windmill, reached by the river trail.'], ['Kite Hill', 'A grassy hill where residents fly kites.'], ['Oasis', 'A pond ringed by palms in the middle of the desert.'],
  ['Street', 'A paved town street with sidewalks.'], ['Sand Line railway', 'The railway from the desert to the train station.'], ['Country road', 'An unpaved road out of town.'],
];
function info(tx, ty) {
  if (!inb(tx, ty)) return null; const i = I(tx, ty), zi = ZN[i]; if (zi >= 0) return { zone: zones[zi] };
  const r = REG[i]; let name = REGINFO[r][0], use = REGINFO[r][1], v = (ty + .5) / S;
  if (r === R.ROAD || r === R.TRACK) name = STREETNAME.get(i) || name; if (r === R.SEA && v >= 40) name = 'Open Sea'; if (r === R.BEACH) name = v < 34 ? 'Sunny Beach' : 'Shell Beach';
  return { name, use, type: r === R.ROAD || r === R.TRACK || r === R.RAIL ? 'Road and rail' : 'Terrain' };
}
const REGIONS = [['Pine Mountains', 40.5, 3.2], ['Mirror Lake', 42, 12.6], ['Sunset Desert', 9.5, 44.2], ['Gull Bay', 75.2, 29], ['Open Sea', 75.4, 46.5], ['Whisper Woods', 4.9, 21], ['Fern Forest', 61.5, 5.6], ['Green Acres', 17, 20.5], ['South Fields', 49, 54.6],
  ['Windy Hill', 58, 11.6], ['Kite Hill', 58.6, 54], ['Silver River', 57.2, 16.6], ['Sunny Beach', 67.4, 27.6], ['Shell Beach', 66, 47], ['Oasis', 7, 50.6]].map(([name, x, y], n) => ({ name, x: x * S, y: y * S, big: n < 5 }));
const STREETS = [['Main Avenue', 32.5, 33.5], ['Main Avenue', 56.5, 33.5], ['Ring Road', 40.5, 22.5], ['Ring Road', 48.5, 45.5], ['Lake Street', 44.5, 36.5], ['Market Street', 52.5, 25.5], ['School Street', 36.5, 42.5], ['Coast Road', 64.5, 27], ['Orchard Street', 32.5, 28.5], ['Park Street', 56.5, 39.5], ['Pass Road', 23.4, 12.6], ['Desert Road', 20.9, 39.8], ['Sand Line railway', 20, 50.2]].map(([name, x, y]) => ({ name, x: x * S, y: y * S }));
const counts = {}; OBJ.forEach(o => { counts[o.t] = (counts[o.t] || 0) + 1; });
return { S, COLS, ROWS, CH, CW, CR, G, KN, ZN, REG, OBJ, DEC, CHUNKS, zones, REGIONS, STREETS, TCOL, TYPES, render, drawObj, info, counts, zoneKit: !!ZK, zkCount, BASEC, FOLK };
})();
