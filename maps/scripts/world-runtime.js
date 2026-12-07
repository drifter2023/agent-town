// Data-driven World runtime for real-world OSM-generated Agent Town maps.
// Expects global MAP_PLAN (injected by generate-map.js) plus kitcore.js (and optionally ZoneKit & PixelArt).
const World = (() => {
const PLAN = MAP_PLAN;
const S = 3, LW = 80, LH = 56, COLS = LW * S, ROWS = LH * S, CH = 16, N = COLS * ROWS;
const ZK = (typeof window !== 'undefined' && window.ZoneKit) || null;
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pk = (r, a) => a[Math.floor(r() * a.length) % a.length];
function shuffled(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const TYPES = { com: 'Commercial', res: 'Residential', civ: 'Civic and services', inf: 'Infrastructure', grn: 'Green and leisure', ind: 'Industry', emp: 'Empty lot' };
const TCOL = { com: '#FFCF9C', res: '#FFEE9E', civ: '#D8C6F4', inf: '#C9D2DE', grn: '#A9E090', ind: '#EBB09A', emp: '#FFFDF6' };

// ---------- tile vocabulary (matches world-map/build/world.js) ----------
const KN = ['grass', 'meadow', 'sidewalk', 'road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'plaza', 'dirt', 'water', 'lake', 'path', 'gravel', 'sand', 'sandp', 'shallow', 'deep', 'boardwalk', 'bridge', 'bridge-y',
  'desert', 'dune', 'snow', 'rock', 'rockp', 'forest', 'forestp', 'farmland', 'wheat', 'rail-x', 'xing', 'pitch', 'tarmac', 'lawn', 'track', 'walk'];
const K = {}; KN.forEach((k, i) => K[k] = i);
const ROADC = '#6E7484';
const BASEC = Object.assign({}, TBASE, { 'road-x': ROADC, 'road-y': ROADC, crosswalk: ROADC, 'crosswalk-y': ROADC, junction: ROADC, manhole: ROADC, lake: '#74C3E6', gravel: '#E9D7B4', sandp: TBASE.sand, 'bridge-y': '#D2A56E', bridge: '#D2A56E',
  dune: TBASE.desert, rockp: TBASE.rock, forestp: TBASE.forest, xing: ROADC, pitch: '#8FD070', tarmac: '#8B90A0', lawn: '#9CD678', track: '#DE9374', walk: TBASE.grass });
const WET = new Set([K.water, K.lake, K.shallow, K.deep, K.bridge, K['bridge-y'], K.boardwalk]);
const ROADK = new Set([K['road-x'], K['road-y'], K.junction, K.crosswalk, K['crosswalk-y'], K.manhole, K.xing, K.bridge, K['bridge-y']]);
const RAILK = new Set([K['rail-x'], K.xing]);

const G = new Uint8Array(N), REG = new Uint8Array(N), ZN = new Int16Array(N).fill(-1), OCC = new Uint8Array(N), EDGE = new Uint8Array(N);
const R = { MEADOW: 0, MOUNT: 1, LAKE: 2, RIVER: 3, SEA: 4, BEACH: 5, DESERT: 6, WOODS: 7, FARM: 8, PARK: 9, ROAD: 10, RAIL: 11, TRACK: 12 };
const I = (x, y) => y * COLS + x, inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const sg = (x, y, k) => { if (inb(x, y) && K[k] != null) G[I(x, y)] = K[k]; };
const gk = (x, y) => inb(x, y) ? KN[G[I(x, y)]] : '';
function fill(k, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) sg(i, j, k); }

// Decode RLE ground & region layers from PLAN
function decodeRle(arr, out) {
  let p = 0;
  for (let i = 0; i < arr.length; i += 2) {
    const v = arr[i], cnt = arr[i + 1];
    for (let k = 0; k < cnt && p < out.length; k++) out[p++] = v;
  }
}
decodeRle(PLAN.gridRle, G);
decodeRle(PLAN.regRle, REG);

// ---------- objects ----------
const OBJ = [], DEC = [];
const NATH = {}, PRPH = {}; NAT.forEach(n => NATH[n.id] = n.h); PRP.forEach(p => PRPH[p.id] = p.h);
const ANIS = new Set(ANI.map(a => a.id));
const BD = id => BLD.find(b => b.id === id), vcache = new Map();
const V = (id, o) => { const key = id + JSON.stringify(o); if (!vcache.has(key)) vcache.set(key, Object.assign({}, BD(id), o)); return vcache.get(key); };
function free(x, y, w, h) { w = w || 1; h = h || 1; x = Math.floor(x); y = Math.floor(y); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!inb(i, j) || OCC[I(i, j)] || WET.has(G[I(i, j)]) || ROADK.has(G[I(i, j)]) || RAILK.has(G[I(i, j)])) return false; return true; }
function freeAny(x, y, w, h) { w = w || 1; h = h || 1; x = Math.floor(x); y = Math.floor(y); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!inb(i, j) || OCC[I(i, j)]) return false; return true; }
function mark(x, y, w, h, v) { x = Math.floor(x); y = Math.floor(y); for (let j = y; j < y + (h || 1); j++) for (let i = x; i < x + (w || 1); i++) if (inb(i, j)) OCC[I(i, j)] |= v; }
function push(o, w, h, top) {
  o.w = w || 1; o.h = h || 1; const x = o.x, y = o.y, big = o.w > 1 || o.h > 1, m = Math.max(o.w, o.h);
  o.bb = [(x - y - o.h) * 32 - 18, (x + y) * 16 - top - 10, (x + o.w - y) * 32 + 18, (x + y + o.w + o.h) * 16 + 12];
  if (o.d == null) o.d = x + y + (big ? m - .45 : .5);
  if (big) { mark(x, y, o.w, o.h, 2);
    for (let j = 0; j < m + 1; j++) for (let i = 0; i < m + 1; i++) if ((j >= o.h || i >= o.w) && i + j <= m - 1 && i + j >= Math.min(o.w, o.h)) mark(x + i, y + j, 1, 1, 1); }
  else mark(x, y, 1, 1, 2);
  o.i = OBJ.length; OBJ.push(o); return o;
}
const pb = (def, x, y) => { if (typeof def === 'string') def = BD(def); if (!def || !free(x, y, def.w, def.h)) return null; return push({ t: 'b', b: def, x, y }, def.w, def.h, bTop(def) + 8); };
const pn = (k, x, y) => free(x, y) ? push({ t: 'n', k, x, y, d: x + y + .6 }, 1, 1, (NATH[k] || 40) + 10) : null;
const pp = (k, x, y) => { const w = k === 'foodtruck' ? 2 : 1; return free(x, y, w, 1) ? push({ t: 'p', k, x, y }, w, 1, (PRPH[k] || 30) + 12) : null; };
const ppWet = (k, x, y) => freeAny(x, y) ? push({ t: 'p', k, x, y }, 1, 1, (PRPH[k] || 30) + 12) : null;
const pa = (k, x, y) => free(x, y) ? push({ t: 'a', k, x, y }, 1, 1, 30) : null;
const paWet = (k, x, y) => freeAny(x, y) ? push({ t: 'a', k, x, y }, 1, 1, 30) : null;
const pr = (o, x, y) => free(x, y) ? push({ t: 'r', o, x, y, d: x + y + .7 }, 1, 1, 80) : null;
const pc = (f, x, y, w, h, top, a, allowRoad) => (allowRoad ? freeAny(x, y, w, h) : free(x, y, w, h)) ? push({ t: 'c', f, x, y, a: a || {} }, w, h, top) : null;
const put = (k, x, y) => !k ? null : NATH[k] != null ? pn(k, x, y) : ANIS.has(k) ? pa(k, x, y) : pp(k, x, y);
const zid = id => (ZK && ZK.list.find(q => q.id === id)) || null;
const pz = (id, x, y) => { const e = zid(id); if (!e || !free(x, y, e.w, e.h)) return null; return push({ t: 'z', id, x, y }, e.w, e.h, (e.H || 60) + 26); };

// ---------- zones ----------
const zones = PLAN.zones.map((z, i) => ({
  t: z.t, x: z.x, y: z.y, w: z.w, h: z.h, label: z.label, owner: z.owner || null,
  style: z.style || null, use: z.use || '',
  i, X: z.x * S, Y: z.y * S, W: z.w * S, H: z.h * S,
  kind: z.kind || (z.t === 'com' ? 'commercial' : z.t === 'res' ? 'residential' : z.t === 'inf' ? 'infrastructure' : z.t === 'ind' ? 'industry' : z.t === 'emp' ? 'forsale' : z.t === 'grn' ? 'park' : 'civic'),
  type: TYPES[z.t] || 'Zone', col: TCOL[z.t] || '#FFFDF6', r: rng(2000 + i * 7919),
}));
zones.forEach(z => {
  for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) {
    if (inb(x, y) && !WET.has(G[I(x, y)]) && !ROADK.has(G[I(x, y)]) && !RAILK.has(G[I(x, y)])) ZN[I(x, y)] = z.i;
  }
});

// Helper: only paint ground inside zone if not road/rail/water
function zfill(k, x, y, w, h, zi) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (inb(i, j) && ZN[I(i, j)] === zi && !WET.has(G[I(i, j)]) && !ROADK.has(G[I(i, j)]) && !RAILK.has(G[I(i, j)])) sg(i, j, k);
  }
}
function zlawn(z, m) {
  for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) {
    if (inb(x, y) && ZN[I(x, y)] === z.i) sg(x, y, z.r() < (m == null ? .12 : m) ? 'meadow' : 'grass');
  }
}
function scatter(z, kinds, n, grounds) {
  let done = 0;
  for (let t = 0; t < n * 14 && done < n; t++) {
    const x = z.X + Math.floor(z.r() * z.W), y = z.Y + Math.floor(z.r() * z.H);
    if (!inb(x, y) || ZN[I(x, y)] !== z.i) continue;
    if (grounds && !grounds.includes(gk(x, y))) continue;
    if (put(kinds[(done + Math.floor(z.r() * kinds.length)) % kinds.length], x, y)) done++;
  }
}

const WALLS = ['#FFE6C2', '#FFF3DE', '#F6E8D8', '#DDEBF7', '#E6F2D8', '#FBE3B6', '#EADFF5', '#FFFFFF'];
const ROOFS = ['#3E4A6B', '#55677A', '#5E8C6A', '#8C6A4A', '#EE6B5E', '#BE7C4E', '#6B4A3A'];
const DOORS = ['#A0603E', '#4FAA7C', '#41629A', '#B33A3A', '#7A5236'];
const house = (r, st) => st === 'villa'
  ? V('cottage', { wall: pk(r, ['#FFFFFF', '#FFF5E6', '#E3F3F6', '#FFE9E0']), roof: pk(r, ['#58B7C4', '#F2836B', '#6FB3E8', '#3E4A6B']), door: pk(r, ['#F2836B', '#3F8F9A', '#7A5236']), chimney: false })
  : V('cottage', { wall: pk(r, WALLS), roof: pk(r, ROOFS), door: pk(r, DOORS), chimney: r() < .35 });
const apt = r => {
  const p = pk(r, [['#F7CBA3', '#E5B78F', '#B5825B'], ['#CFE1F5', '#BACCE2', '#41629A'], ['#FFF3DE', '#E5D8C0', '#6B4A3A'], ['#E6F2D8', '#CFE0BC', '#5E8C6A']]);
  const f = r() < .5 ? 3 : 4;
  return V('apartments', { wall: p[0], roof: p[1], trim: p[2], floors: f, H: f * 24, laundry: r() < .5 });
};

const SHOPS_JP = ['noodles', 'cafe', 'bakery', 'bookshop', 'florist', 'bookcafe', 'supermarket', 'petshop', 'noodles', 'cafe', 'gym'];

function fillZone(z) {
  const st = z.style || z.t;
  if (z.t === 'com') {
    zfill('plaza', z.X, z.Y, z.W, z.H, z.i);
    const pool = shuffled(z.r, st === 'market' ? ['noodles', 'bakery', 'cafe', 'florist', 'supermarket'] : SHOPS_JP);
    let pi = 0;
    for (let j = 0; j < z.H - 1; j += 3) {
      let x = z.X;
      while (x + 2 <= z.X + z.W) {
        const def = BD(pool[pi++ % pool.length]);
        if (x + def.w <= z.X + z.W && pb(def, x, z.Y + j)) {
          if (z.r() < .75) put(pk(z.r, ['cafetable', 'sandwich', 'vending', 'bikerack', 'potted', 'bench', 'bike', 'postbox']), x + def.w - 1, z.Y + j + 2);
          x += def.w + 1;
        } else x += 1;
      }
    }
    scatter(z, ['tree-blossom', 'potted', 'bench', 'streetlight', 'vending', 'fruitstand', 'icecream', 'bikerack'], Math.max(4, (z.W * z.H) >> 4));
  } else if (z.t === 'res') {
    zlawn(z, .12);
    const isApt = st === 'apartments';
    const dens = st === 'villa' ? .62 : .72;
    for (let j = 0; j + 2 <= z.H; j += 3) for (let i = 0; i + 2 <= z.W; i += 3) {
      const x = z.X + i, y = z.Y + j;
      if (isApt && (i % 6 === 0 && j % 6 === 0)) {
        if (pb(apt(z.r), x, y)) put(pk(z.r, ['bikerack', 'recycling', 'tree-blossom', 'bench', 'vending']), x + 2, y + 1);
      } else if (z.r() < dens) {
        if (pb(house(z.r, st), x, y)) {
          if (inb(x + 1, y + 2) && ZN[I(x + 1, y + 2)] === z.i) sg(x + 1, y + 2, 'walk');
          put(pk(z.r, st === 'villa' ? ['palm', 'bush', 'flowerbed', 'bike', 'deckchair'] : ['tree-blossom', 'tree-round', 'tree-maple', 'bamboo', 'bush', 'flowerbed', 'hedge', 'bike', 'potted']), x + 2, y + (z.r() < .5 ? 0 : 1));
        }
      } else {
        put(pk(z.r, ['tree-blossom', 'tree-round', 'tree-maple', 'flowerbed', 'bench', 'bush']), x + 1, y + 1);
      }
    }
  } else if (z.t === 'civ') {
    zlawn(z, .1);
    const mainId = st === 'school' ? 'school' : st === 'library' ? 'library' : st === 'hospital' ? 'hospital' : st === 'clinic' ? 'clinic' : st === 'police' ? 'police' : st === 'firestation' ? 'firestation' : st === 'postoffice' ? 'postoffice' : 'townhall';
    const def = BD(mainId) || BD('townhall');
    let placed = false;
    for (let dy = 0; dy <= z.H - def.h && !placed; dy++) for (let dx = 0; dx <= z.W - def.w && !placed; dx++) {
      if (pb(def, z.X + dx, z.Y + dy)) {
        placed = true;
        zfill('plaza', z.X + Math.max(0, dx - 1), z.Y + dy + def.h, Math.min(z.W, def.w + 2), Math.max(2, z.H - dy - def.h), z.i);
      }
    }
    if (st === 'school' && z.W >= 9 && z.H >= 9) {
      zfill('pitch', z.X + 1, z.Y + z.H - 5, Math.min(7, z.W - 2), 4, z.i);
      pp('swing', z.X + z.W - 2, z.Y + z.H - 2);
      pp('slide', z.X + z.W - 3, z.Y + z.H - 3);
    }
    scatter(z, ['tree-blossom', 'tree-round', 'bench', 'streetlight', 'bikerack', 'noticeboard', 'flowerbed', 'potted'], Math.max(4, (z.W * z.H) >> 4));
  } else if (z.t === 'inf') {
    zfill('plaza', z.X, z.Y, z.W, z.H, z.i);
    const def = st === 'busdepot' ? BD('busdepot') : st === 'harbor' ? BD('warehouse') : BD('trainstation');
    let placed = false;
    for (let dy = 0; dy <= z.H - def.h && !placed; dy++) for (let dx = 0; dx <= z.W - def.w && !placed; dx++) {
      if (pb(def, z.X + dx, z.Y + dy)) placed = true;
    }
    if (!placed) pb(BD('cafe'), z.X + 1, z.Y + 1);
    scatter(z, ['busstop', 'ticket', 'bench', 'bikerack', 'vending', 'streetlight', 'signpost', 'potted', 'noticeboard'], Math.max(5, (z.W * z.H) >> 4));
  } else if (z.t === 'grn') {
    if (st === 'beachpark') {
      zlawn(z, .35);
      scatter(z, ['palm', 'tree-blossom', 'bench', 'icecream', 'cafetable', 'flowerbed', 'swing', 'slide', 'fountain'], Math.max(8, (z.W * z.H) >> 3));
    } else if (st === 'shrine') {
      zlawn(z, .25);
      zfill('gravel', z.X + (z.W >> 1), z.Y, 2, z.H, z.i);
      pb(V('cottage', { wall: '#FFF3DE', roof: '#3E4A6B', door: '#B33A3A', lanterns: true, chimney: false }), z.X + (z.W >> 1) - 1, z.Y + 1);
      scatter(z, ['tree-blossom', 'tree-maple', 'bamboo', 'tree-pine', 'rock', 'bench', 'flowerbed'], Math.max(10, (z.W * z.H) >> 3));
    } else {
      zlawn(z, .35);
      pp('fountain', z.X + (z.W >> 1), z.Y + (z.H >> 1));
      scatter(z, ['tree-blossom', 'tree-round', 'tree-maple', 'flowerbed', 'bench', 'swing', 'slide', 'bush', 'butterflies'], Math.max(8, (z.W * z.H) >> 3));
    }
  } else if (z.t === 'ind') {
    zfill('tarmac', z.X, z.Y, z.W, z.H, z.i);
    pb('warehouse', z.X + 1, z.Y + 1);
    scatter(z, ['crate', 'barrel', 'cone', 'recycling', 'streetlight'], Math.max(5, (z.W * z.H) >> 4));
  } else {
    // Empty / For-sale lot
    const sale = z.owner === 'For sale';
    for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) {
      if (inb(x, y) && ZN[I(x, y)] === z.i) sg(x, y, sale ? (hash(x >> 1, y >> 1, 6) < .35 ? 'dirt' : 'grass') : (z.r() < .5 ? 'meadow' : 'grass'));
    }
    if (sale) pp('forsale', z.X + (z.W >> 1), z.Y + (z.H >> 1));
    else pp('signpost', z.X + (z.W >> 1), z.Y + (z.H >> 1));
    scatter(z, sale ? ['bush', 'rock', 'cone'] : ['tree-blossom', 'flowerbed', 'bush', 'butterflies'], Math.max(2, (z.W * z.H) >> 5));
  }
}
zones.forEach(fillZone);

// ---------- terrain & street dressing ----------
const nearWet = (x, y) => (inb(x - 1, y) && WET.has(G[I(x - 1, y)])) || (inb(x + 1, y) && WET.has(G[I(x + 1, y)])) || (inb(x, y - 1) && WET.has(G[I(x, y - 1)])) || (inb(x, y + 1) && WET.has(G[I(x, y + 1)]));
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
  const i = I(tx, ty), k = G[i], r = REG[i], h = hash(tx, ty, 20), h2 = hash(tx, ty, 21), t = a => a[Math.floor(h2 * a.length)];
  if (OCC[i] || ZN[i] >= 0) continue;
  if (r === R.ROAD) {
    if (k === K.sidewalk) {
      if ((tx + ty) % 11 === 0 && h < .22) pp('streetlight', tx, ty);
      else if (h < .025) put(t(['tree-blossom', 'tree-round', 'bench', 'vending', 'bikerack', 'postbox', 'hydrant', 'potted']), tx, ty);
    } else if ((k === K['road-x'] || k === K['road-y']) && h < .024) {
      pc('veh', tx, ty, 1, 1, 34, { dir: k === K['road-y'] ? 'y' : 'x', kind: 'car', col: t(['#E2605A', '#4D8BD6', '#F2C14E', '#FFFFFF', '#6CC9A0', '#3D4F7A']) }, true);
    }
    continue;
  }
  if (r === R.RAIL) {
    if (k === K['rail-x'] && h < .012 && freeAny(tx, ty, 3, 1)) {
      pc('veh', tx, ty, 3, 1, 44, { dir: 'x', kind: 'coach', col: '#4E8A5C' }, true); // Enoden green train!
    }
    continue;
  }
  if (WET.has(k)) {
    if (r === R.SEA) {
      if (k === K.shallow && h < .0045) ppWet('boat', tx, ty);
      else if (k === K.deep && h < .0025) ppWet('buoy', tx, ty);
      else if (k === K.shallow && h > .994) paWet('seagull', tx, ty);
    } else if (r === R.LAKE && h < .004) paWet('ducklings', tx, ty);
    continue;
  }
  if (nearWet(tx, ty) && r !== R.BEACH) {
    if (h < .22) pn('reeds', tx, ty);
    else if (h < .28) pn('rock', tx, ty);
    continue;
  }
  if (r === R.WOODS) {
    if (h < .32) pn(t(['tree-pine', 'tree-round', 'tree-maple', 'bamboo', 'tree-blossom', 'tree-pine']), tx, ty);
    else if (h < .36) pn('bush', tx, ty);
    else if (h < .38) pn('mushrooms', tx, ty);
    else if (h < .395) pn('rock', tx, ty);
  } else if (r === R.MOUNT) {
    if (h < .22) pn(t(['tree-pine', 'tree-round', 'bamboo']), tx, ty);
    else if (h < .3) pn('rock', tx, ty);
  } else if (r === R.BEACH) {
    if (h < .022) pb(V('beachhut', h2 < .5 ? { stripes: ['#7EC8E3', '#FFFFFF'], roof: '#F2836B' } : { stripes: ['#F7CF5A', '#FFFFFF'], roof: '#4FAA7C' }), tx, ty);
    else if (h < .055) pp('beachumbrella', tx, ty);
    else if (h < .075) pp('deckchair', tx, ty);
    else if (h < .085) pa('crab', tx, ty);
    else if (h < .092) pn('palm', tx, ty);
  } else if (r === R.PARK) {
    if (h < .14) pn(t(['tree-blossom', 'tree-round', 'tree-maple', 'flowerbed', 'bush']), tx, ty);
    else if (h < .16) pp('bench', tx, ty);
  } else if (r === R.FARM) {
    if (h < .025) pp('haybale', tx, ty);
    else if (h < .04) pn('bush', tx, ty);
  } else if (r === R.DESERT) {
    if (h < .03) pn('cactus', tx, ty);
    else if (h < .045) pn('rock', tx, ty);
  } else {
    // Open neighborhood infill outside formal zones: cozy cottages & cherry trees along lanes
    if (h < .038) pb(house(() => h2), tx, ty);
    else if (h < .085) pn(t(['tree-round', 'tree-blossom', 'tree-maple', 'bush', 'flowerbed']), tx, ty);
  }
}

// Water shoreline edge highlights
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
  const i = I(tx, ty), k = G[i];
  if (k !== K.water && k !== K.lake && k !== K.shallow && k !== K.deep) continue;
  let e = 0;
  if (tx > 0 && !WET.has(G[i - 1])) e |= 1;
  if (tx < COLS - 1 && !WET.has(G[i + 1])) e |= 2;
  if (ty > 0 && !WET.has(G[i - COLS])) e |= 4;
  if (ty < ROWS - 1 && !WET.has(G[i + COLS])) e |= 8;
  EDGE[i] = e;
}

// ZoneKit decorative accent scatter
const zkCount = {};
if (ZK) (() => {
  const els = k => (ZK.zones[k] || []).map(zid).filter(e => e && !/^peak/.test(e.id) && e.g !== 'water' && e.g !== 'shallow' && e.g !== 'deep' && e.g !== 'lake');
  zones.forEach(z => {
    const c = els(z.kind); if (!c.length) return;
    const r = rng(5000 + z.i * 31), n = Math.max(1, Math.min(4, Math.round(z.W * z.H / 55))), order = shuffled(r, c);
    let done = 0;
    for (let t = 0; t < n * 40 && done < n; t++) {
      const e = order[(done + (t >> 3)) % order.length];
      const x = z.X + Math.floor(r() * Math.max(1, z.W - e.w + 1)), y = z.Y + Math.floor(r() * Math.max(1, z.H - e.h + 1));
      if (pz(e.id, x, y)) { zkCount[e.id] = (zkCount[e.id] || 0) + 1; done++; }
    }
  });
})();

// Residents strolling through Kamakura
const FOLK = (typeof PRESETS !== 'undefined' ? PRESETS : []).concat(typeof CRITTERS !== 'undefined' ? CRITTERS : []).map(p => Object.assign({}, p, { online: true }));
if (FOLK.length && (typeof __WORLD_NO_STATIC_RESIDENTS__ === 'undefined' || !__WORLD_NO_STATIC_RESIDENTS__)) (() => {
  const spots = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const i = I(tx, ty), k = G[i]; if (OCC[i]) continue;
    const w = k === K.plaza ? .045 : k === K.sidewalk ? .012 : k === K.sandp ? .014 : k === K.gravel ? .03 : 0;
    if (hash(tx, ty, 30) < w) spots.push([tx, ty]);
  }
  const r = rng(77);
  shuffled(r, spots).slice(0, 64).forEach(([x, y], n) => {
    if (n % 9 === 8) put(pk(r, ['cat-orange', 'cat-black', 'dog-shiba', 'pigeons']), x, y);
    else pr(FOLK[n % FOLK.length], x, y);
  });
})();
zones.forEach(z => { z.count = 0; });
OBJ.forEach(o => { const zi = ZN[I(Math.min(COLS - 1, Math.max(0, Math.floor(o.x))), Math.min(ROWS - 1, Math.max(0, Math.floor(o.y))))]; if (zi >= 0) zones[zi].count++; });

// ---------- custom drawings ----------
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function vehicle(c, x, y, a) {
  const k = a.kind, len = k === 'car' ? .78 : 2.6, dx = a.dir !== 'y', col = a.col || '#4E8A5C', wid = k === 'car' ? .46 : .56;
  const bx = dx ? x + .1 : x + (1 - wid) / 2, by = dx ? y + (1 - wid) / 2 : y + .1, bw = dx ? len : wid, bh = dx ? wid : len, low = k === 'car', H = low ? 8 : 20;
  shadow(c, ...P(bx + bw / 2 + .1, by + bh / 2 + .1), (dx ? len : wid) * 24 + 6, 8);
  const f = box(c, bx, by, bw, bh, H, col, shade(col, 1.08), 3), side = dx ? f.L : f.R, end = dx ? f.R : f.L;
  if (low) {
    box(c, bx + (dx ? len * .22 : .04), by + (dx ? .04 : len * .22), dx ? len * .5 : wid - .08, dx ? wid - .08 : len * .5, 7, '#BFE3F5', shade(col, 1.12), 3 + H);
  } else {
    for (let i = 0; i < 6; i++) quad(c, side, (i + .18) / 6, (i + .82) / 6, .48, .86, '#BFE3F5', 1);
    quad(c, end, .15, .85, .48, .86, '#BFE3F5', 1);
    quad(c, side, 0, 1, .16, .32, '#F2C14E', 0); // Enoden yellow stripe!
  }
  const nw = len > 2 ? 4 : 2;
  for (let i = 0; i < nw; i++) { const p = side((i + .5) / nw * .8 + .1, 0); ell(c, p[0], p[1] + 1.5, 3.4, 3.4, '#3B2F45', 0); circ(c, p[0], p[1] + 1.5, 1.3, '#C9CED8', 0); }
}
const CUS = { veh: (c, o) => vehicle(c, o.x, o.y, o.a) };

// ---------- ground & render ----------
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
    case 'dune': base(); if ((x * 3 + y) % 3 === 0) wave(c, at(.4, .5), '#D9B372', 1.2); break;
    case 'rockp': base(); line(c, at(.15, .3), at(.45, .45), 'rgba(59,47,69,.22)', 1); break;
    case 'forestp': base(); [[.2, .3], [.7, .6]].forEach(([u, v]) => { const p = at(u, v); line(c, [p[0] - 2, p[1]], [p[0] - 3.5, p[1] - 4.5], '#6FAE5A', 1.3); line(c, [p[0] + 2, p[1]], [p[0] + 3.5, p[1] - 4.5], '#6FAE5A', 1.3); }); break;
    case 'bridge-y': { path(c, d); c.fillStyle = TBASE.water; c.fill(); const f = (u, v, hh) => U(at(u, v), hh);
      poly(c, [f(.8, 0, 0), f(.8, 1, 0), f(.8, 1, 5), f(.8, 0, 5)], '#A9794A', 1); poly(c, [f(.2, 0, 5), f(.8, 0, 5), f(.8, 1, 5), f(.2, 1, 5)], '#D2A56E', 1.1); break; }
    case 'xing': tile(c, 'road-y', x, y); [.36, .64].forEach(v => { line(c, at(0, v), at(1, v), '#4E5361', 2.6); line(c, at(0, v), at(1, v), '#C9CED8', 1.1); }); break;
    case 'pitch': path(c, d); c.fillStyle = (x >> 1) % 2 ? '#8FD070' : '#9BD97C'; c.fill(); break;
    case 'tarmac': base(); break;
    case 'lawn': base(); break;
    case 'walk': tile(c, 'grass', x, y); poly(c, [at(-.2, 0), at(.2, 0), at(.2, 1), at(-.2, 1)], '#E9D7B4', 0); break;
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
    case 'z': if (ZK) ZK.draw(c, o.id, o.x, o.y, o.a); break;
  }
}

OBJ.sort((a, b) => a.d - b.d || a.i - b.i).forEach((o, n) => { o.s = n; });
const CW = Math.ceil(COLS / CH), CR = Math.ceil(ROWS / CH), CHUNKS = [];
for (let n = 0; n < CW * CR; n++) CHUNKS.push({ objs: [], bb: [1e9, 1e9, -1e9, -1e9] });
OBJ.forEach(o => { const ch = CHUNKS[Math.min(CR - 1, Math.floor(o.y / CH)) * CW + Math.min(CW - 1, Math.floor(o.x / CH))]; ch.objs.push(o); ch.bb[0] = Math.min(ch.bb[0], o.bb[0]); ch.bb[1] = Math.min(ch.bb[1], o.bb[1]); ch.bb[2] = Math.max(ch.bb[2], o.bb[2]); ch.bb[3] = Math.max(ch.bb[3], o.bb[3]); });
const hit = (b, x0, y0, x1, y1) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0;

function render(c, x0, y0, x1, y1, mode) {
  const m = 20, cs = [[x0 - 40, y0 - m], [x1 + 40, y0 - m], [x0 - 40, y1 + m], [x1 + 40, y1 + m]].map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  const ax = Math.max(0, Math.floor(Math.min(...cs.map(p => p[0])))), bx = Math.min(COLS - 1, Math.ceil(Math.max(...cs.map(p => p[0])))), ay = Math.max(0, Math.floor(Math.min(...cs.map(p => p[1])))), by = Math.min(ROWS - 1, Math.ceil(Math.max(...cs.map(p => p[1]))));
  for (let ty = ay; ty <= by; ty++) {
    const lo = Math.max(ax, Math.floor((x0 - 40) / 32 + ty - 1)), hi = Math.min(bx, Math.ceil((x1 + 40) / 32 + ty));
    for (let tx = lo; tx <= hi; tx++) {
      const py = (tx + ty) * 16; if (py + 32 < y0 - m || py - 16 > y1 + m) continue;
      const i = ty * COLS + tx; ground(c, G[i], tx, ty, mode > 0, mode ? 0 : EDGE[i]);
    }
  }
  if (mode === 2) return 0;
  const list = [];
  for (const ch of CHUNKS) if (ch.objs.length && hit(ch.bb, x0, y0, x1, y1)) for (const o of ch.objs) if (hit(o.bb, x0, y0, x1, y1)) list.push(o);
  list.sort((a, b) => a.s - b.s);
  for (const o of list) drawObj(c, o);
  return list.length;
}

const REGINFO = [
  ['Neighborhood', 'Residential lanes and gardens based on real OpenStreetMap geometry.'],
  ['Forested Hills', 'Wooded Kamakura hill ridges surrounding the valley.'],
  ['Pond / Lake', 'Calm inland water feature.'],
  ['River', 'A real stream or river flowing toward the bay.'],
  ['Bay / Sea', 'Open coastal water along the shoreline.'],
  ['Sandy Beach', 'Coastal beach with umbrellas, huts, and sea breeze.'],
  ['Desert', 'Dry sand and desert scrub.'],
  ['Forest & Groves', 'Wooded hillsides, pines, maples, and bamboo groves.'],
  ['Farmland', 'Cultivated fields and plots.'],
  ['Park & Gardens', 'Green open space and neighborhood parks.'],
  ['Street', 'Paved real-world street with sidewalks.'],
  ['Railway', 'Active railway / tram track crossing town.'],
  ['Lane', 'Quiet residential street or walkway.'],
];
function info(tx, ty) {
  if (!inb(tx, ty)) return null;
  const i = I(tx, ty), zi = ZN[i];
  if (zi >= 0) return { zone: zones[zi] };
  const r = REG[i] || 0, ri = REGINFO[r] || REGINFO[0];
  return { name: ri[0], use: ri[1], type: r === R.ROAD || r === R.RAIL || r === R.TRACK ? 'Road and rail' : 'Terrain' };
}
const REGIONS = (PLAN.regions || []).map(r => ({ name: r.name, x: r.x * S, y: r.y * S, big: !!r.big }));
const STREETS = (PLAN.streets || []).map(s => ({ name: s.name, x: s.x * S, y: s.y * S }));
const counts = {}; OBJ.forEach(o => { counts[o.t] = (counts[o.t] || 0) + 1; });
return { S, COLS, ROWS, CH, CW, CR, G, KN, ZN, REG, OBJ, DEC, CHUNKS, zones, REGIONS, STREETS, TCOL, TYPES, render, drawObj, info, counts, zoneKit: !!ZK, zkCount, BASEC, FOLK };
})();
