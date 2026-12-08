// World runtime for designed town maps: terrain with real height, drawn as a diorama.
// Expects MAP_PLAN with `hgt` (vertex heights), `objs` (placed objects) and `decks` (bridges and piers), plus kitcore.js,
// zone-elements.js and kamakura-kit.js in scope. Maps without `hgt` keep using world-runtime.js.
const World = (() => {
const PLAN = MAP_PLAN;
const S = 3, LW = 80, LH = 56, COLS = LW * S, ROWS = LH * S, CH = 16, N = COLS * ROWS, VC = COLS + 1, SK = 118;
const ZK = (typeof window !== 'undefined' && window.ZoneKit) || null;
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t), mixn = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function noise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi); return mixn(mixn(hash(xi, yi, s), hash(xi + 1, yi, s), u), mixn(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v); }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TYPES = { com: 'Commercial', res: 'Residential', civ: 'Civic and services', inf: 'Infrastructure', grn: 'Green and leisure', ind: 'Industry', emp: 'Empty lot' };
const TCOL = { com: '#FFCF9C', res: '#FFEE9E', civ: '#D8C6F4', inf: '#C9D2DE', grn: '#A9E090', ind: '#EBB09A', emp: '#FFFDF6' };

// ---------- tiles ----------
const KN = ['grass', 'meadow', 'sidewalk', 'road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'plaza', 'dirt', 'water', 'lake', 'path', 'gravel', 'sand', 'sandp', 'shallow', 'deep', 'boardwalk', 'bridge', 'bridge-y',
  'desert', 'dune', 'snow', 'rock', 'rockp', 'forest', 'forestp', 'farmland', 'wheat', 'rail-x', 'xing', 'pitch', 'tarmac', 'lawn', 'track', 'walk',
  'rail-y', 'xing-y', 'rail-ne', 'rail-nw', 'rail-z', 'stone', 'stairs', 'stairs-x', 'wall', 'moss', 'zen', 'paddy', 'lane', 'promenade', 'f-sakura', 'f-maple', 'f-bamboo', 'f-cedar', 'alpine', 'path-x', 'track-x'];
const K = {}; KN.forEach((k, i) => { K[k] = i; });
const ROADC = '#7C8294', GRASS = '#A2D77C';
const BASEC = { grass: GRASS, meadow: '#A9DB80', sidewalk: '#EAE3D6', 'road-x': ROADC, 'road-y': ROADC, crosswalk: ROADC, 'crosswalk-y': ROADC, junction: ROADC, manhole: ROADC, plaza: '#F0D2A4', dirt: '#CFA877', water: '#6DBFE0', lake: '#62B7DC', path: '#A0D67B', 'path-x': '#A0D67B', gravel: '#E6DCC8', sand: '#F4E4B8', sandp: '#F4E4B8', shallow: '#8FDDE4', deep: '#4A9FD0',
  boardwalk: '#4A9FD0', bridge: '#6DBFE0', 'bridge-y': '#6DBFE0', desert: '#EBCB8E', dune: '#EBCB8E', snow: '#F7FAFE', rock: '#A79FAE', rockp: '#B3ABB6', forest: '#79B862', forestp: '#86C06A', farmland: '#B98A5A', wheat: '#E9C766', 'rail-x': '#CFC6B6', 'rail-y': '#CFC6B6', 'rail-ne': '#CFC6B6', 'rail-nw': '#CFC6B6', 'rail-z': '#CFC6B6', xing: ROADC, 'xing-y': ROADC,
  pitch: '#93D274', tarmac: '#9299A8', lawn: '#98D476', track: '#D9B88C', 'track-x': '#D9B88C', walk: '#A0D67B', stone: '#E4DFD4', stairs: '#DAD4C8', 'stairs-x': '#DAD4C8', wall: '#BEB6A8', moss: '#8DBE62', zen: '#F1ECE0', paddy: '#9CCFC4', lane: '#EADBB0', promenade: '#EFDDB2', 'f-sakura': '#9CCB78', 'f-maple': '#A9B762', 'f-bamboo': '#93B95C', 'f-cedar': '#639F58', alpine: '#A9BC7E' };
const WATERK = new Set(['water', 'lake', 'shallow', 'deep', 'boardwalk', 'bridge', 'bridge-y'].map(k => K[k]));
const SOFTK = new Set(['grass', 'meadow', 'lawn', 'forest', 'forestp', 'sand', 'sandp', 'f-sakura', 'f-maple', 'f-bamboo', 'f-cedar', 'alpine', 'rock', 'rockp', 'moss', 'snow', 'dirt'].map(k => K[k]));
const FORK = { forest: 'oak', forestp: 'mix', 'f-sakura': 'sakura', 'f-maple': 'maple', 'f-bamboo': 'bamboo', 'f-cedar': 'cedar' };
const G = new Uint8Array(N), REG = new Uint8Array(N), ZN = new Int16Array(N).fill(-1), OCC = new Uint8Array(N);
const R = { MEADOW: 0, MOUNT: 1, LAKE: 2, RIVER: 3, SEA: 4, BEACH: 5, DESERT: 6, WOODS: 7, FARM: 8, PARK: 9, ROAD: 10, RAIL: 11, TRACK: 12 };
const I = (x, y) => y * COLS + x, inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const unrle = (arr, out) => { let p = 0; for (let i = 0; i < arr.length; i += 2) for (let k = 0; k < arr[i + 1] && p < out.length; k++) out[p++] = arr[i]; };
unrle(PLAN.gridRle, G); unrle(PLAN.regRle, REG);
// heights: run-length coded differences along the raster, in units of PLAN.hgtUnit pixels
const H = new Float32Array(VC * (ROWS + 1)); let MAXH = 0;
(() => { const d = new Int16Array(H.length); unrle(PLAN.hgt, d); let v = 0; const u = PLAN.hgtUnit || 4; for (let i = 0; i < d.length; i++) { v += d[i]; H[i] = v * u; if (H[i] > MAXH) MAXH = H[i]; } })();

// ---------- decks: walkable surfaces above water ----------
const DZ = new Map(), OBJ = [], DEC = [];
(PLAN.decks || []).forEach(d => DZ.set(I(d[0], d[1]), { x: d[0], y: d[1], kind: PLAN.deckKinds[d[2]], ax: d[3] ? 'y' : 'x', z0: d[4], z1: d[5], ed: d[6] || '' }));
function ground0(x, y) { const xi = clamp(Math.floor(x), 0, COLS - 1), yi = clamp(Math.floor(y), 0, ROWS - 1), u = clamp(x - xi, 0, 1), v = clamp(y - yi, 0, 1), o = yi * VC + xi; return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + VC] * (1 - u) + H[o + VC + 1] * u) * v; }
/** Height in pixels of the surface you stand on at tile position (x, y). */
function elev(x, y) { const xi = Math.floor(x), yi = Math.floor(y), d = inb(xi, yi) ? DZ.get(I(xi, yi)) : null; return d ? d.z0 + (d.z1 - d.z0) * (d.ax === 'y' ? y - yi : x - xi) : ground0(x, y); }
/** Tile under a world pixel, taking the terrain in front into account. */
function pick(wx, wy) { const k = wx / 32; for (let s = Math.ceil((wy + MAXH) / 16) + 1; s >= Math.floor(wy / 16) - 1; s -= .5) { const x = (s + k) / 2, y = (s - k) / 2; if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue; if (s * 16 - elev(x, y) <= wy) return [Math.floor(x), Math.floor(y)]; } const x = wx / 64 + wy / 32, y = wy / 32 - wx / 64; return [Math.floor(x), Math.floor(y)]; }

// ---------- tile colors: macro variation, slope light, water depth ----------
const hx = s => parseInt(s.slice(1), 16), toHex = (r, g, b) => '#' + ((1 << 24) | (clamp(Math.round(r), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(b), 0, 255)).toString(16).slice(1);
const mixc = (a, b, t) => { const m = hx(a), n = hx(b), f = s => ((m >> s) & 255) * (1 - t) + ((n >> s) & 255) * t; return toHex(f(16), f(8), f(0)); }, mul = (a, k, warm) => { const m = hx(a); return toHex((m >> 16) * k + (warm || 0), ((m >> 8) & 255) * k + (warm || 0) * .6, (m & 255) * k - (warm || 0) * .5); };
const WD = new Float32Array(N).fill(99); // distance from shore for water tiles
(() => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!WATERK.has(G[I(x, y)])) WD[I(x, y)] = 0; const rel = (i, j, c) => { if (WD[j] + c < WD[i]) WD[i] = WD[j] + c; }; for (let p = 0; p < 2; p++) { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const i = I(x, y); if (x) rel(i, i - 1, 1); if (y) { rel(i, i - COLS, 1); if (x) rel(i, i - COLS - 1, 1.4); if (x < COLS - 1) rel(i, i - COLS + 1, 1.4); } } for (let y = ROWS - 1; y >= 0; y--) for (let x = COLS - 1; x >= 0; x--) { const i = I(x, y); if (x < COLS - 1) rel(i, i + 1, 1); if (y < ROWS - 1) { rel(i, i + COLS, 1); if (x) rel(i, i + COLS - 1, 1.4); if (x < COLS - 1) rel(i, i + COLS + 1, 1.4); } } } })();
const ramp = (st, t) => { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mixc(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return st[st.length - 1][1]; };
const SEA = [[0, '#B9F0E6'], [1.2, '#A3E9E6'], [4, '#7BD4E4'], [8, '#58B9DC'], [14, '#4AA3D2'], [24, '#3F90D2']], POND = [[0, '#A5E2E2'], [1.2, '#8AD4E4'], [4, '#66BADF'], [8, '#56A8D6'], [12, '#4D9CCD']];
const COLR = new Array(N), FACE = new Float32Array(N);
function tint(x, y) {
  const i = I(x, y), kind = KN[G[i]], o = y * VC + x, a = H[o], b = H[o + 1], d = H[o + VC], e = H[o + VC + 1], bx = (b + e - a - d) / 2, by = (d + e - a - b) / 2;
  if (WATERK.has(G[i])) { const t = WD[i] + (noise(x / 7, y / 7, 3) - .5) * 2.4, drop = a + b - d - e; let c = REG[i] === R.SEA || kind === 'shallow' || kind === 'deep' || kind === 'boardwalk' ? ramp(SEA, t) : REG[i] === R.LAKE ? ramp(POND, t) : '#6FC3E2'; if (drop > 12) c = mixc(c, '#E8F8FC', .45); if ((kind === 'bridge' || kind === 'bridge-y') && Math.abs(bx) > 4) c = '#C4BCAE'; return c; }
  let c = BASEC[kind] || GRASS, f = 1;
  if (kind === 'grass' || kind === 'meadow' || kind === 'lawn' || kind === 'path' || kind === 'path-x' || kind === 'walk') { const n = noise(x / 9, y / 9, 5); c = mixc(c, n > .5 ? '#B7E08A' : '#8CCB70', Math.abs(n - .5) * 1.1); }
  else if (FORK[kind]) { const n = noise(x / 6, y / 6, 6); c = mixc(c, '#4F8F4E', n * .4); }
  else if (kind === 'sand' || kind === 'sandp') { const w = nearWet(x, y); c = w ? '#E6CF9A' : mixc(c, '#EBD6A2', noise(x / 6, y / 6, 7) * .55); }
  else if (kind === 'rock' || kind === 'rockp') c = mixc(REG[i] === R.MOUNT && a > 180 && x + y < 85 ? '#9AA0C2' : '#B9ADA6', '#8E86A0', noise(x / 4, y / 4, 8) * .6);
  else if (kind === 'alpine') c = mixc(x + y < 85 ? '#9DA9A4' : c, '#8E9C86', noise(x / 4, y / 4, 8) * .6);
  else if (SOFTK.has(G[i])) c = mixc(c, '#FFFFFF', noise(x / 5, y / 5, 9) * .08);
  // light from the south-west: ground that rises to the east is lit, ground that falls to the east is in shade
  if (kind !== 'wall') { f = clamp(1 + bx * .0125 / (1 + Math.abs(bx) / 34) - by * .004 / (1 + Math.abs(by) / 40), .6, 1.16); if (kind === 'snow') { const n = clamp((1 - f) * 2.1, 0, .75); return mixc('#FFFFFF', '#A9BCE2', n); } }
  return f === 1 ? c : f < 1 ? mixc(mul(c, f), '#4A5A92', (1 - f) * .34) : mul(c, f, (f - 1) * 60);
}
function nearWet(x, y) { return (x > 0 && WATERK.has(G[I(x - 1, y)])) || (x < COLS - 1 && WATERK.has(G[I(x + 1, y)])) || (y > 0 && WATERK.has(G[I(x, y - 1)])) || (y < ROWS - 1 && WATERK.has(G[I(x, y + 1)])); }
// Rounded natural borders: a soft tile with a different surface on two touching sides gives up that corner.
const CUT = new Uint8Array(N); // 1 N+W, 2 N+E, 3 S+E, 4 S+W ; low bits only, 0 = none
const cls = i => { const k = G[i]; if (WATERK.has(k)) return 1; const n = KN[k]; if (n === 'sand' || n === 'sandp') return 2; if (n === 'snow') return 3; if (n === 'rock' || n === 'rockp') return 4; if (n === 'alpine') return 5; if (FORK[n]) return 6; if (n === 'grass' || n === 'meadow' || n === 'lawn' || n === 'moss') return 7; return 0; };
for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) { const i = I(x, y), c = cls(i); if (!c || c === 1) continue; const n = cls(i - COLS), s = cls(i + COLS), w = cls(i - 1), e = cls(i + 1), ok = q => q && q !== c && (q < c); if (ok(n) && n === w && s !== n && e !== n) CUT[i] = 1; else if (ok(n) && n === e && s !== n && w !== n) CUT[i] = 2; else if (ok(s) && s === e && n !== s && w !== s) CUT[i] = 3; else if (ok(s) && s === w && n !== s && e !== s) CUT[i] = 4; }
const CN = [null, [0, -1], [0, -1], [0, 1], [0, 1]];

// ---------- zones ----------
const zones = PLAN.zones.map((z, i) => ({ t: z.t, x: z.x, y: z.y, w: z.w, h: z.h, label: z.label, owner: z.owner || null, style: z.style || null, use: z.use || '', mark: !!z.mark, i, X: z.x * S, Y: z.y * S, W: z.w * S, H: z.h * S, kind: z.kind || z.t, type: TYPES[z.t] || 'Zone', col: TCOL[z.t] || '#FFFDF6' }));
zones.forEach(z => { for (let y = z.Y; y < z.Y + z.H; y++) for (let x = z.X; x < z.X + z.W; x++) if (inb(x, y) && (REG[I(x, y)] !== R.ROAD || DZ.has(I(x, y)))) ZN[I(x, y)] = z.i; });

// ---------- objects ----------
const NATH = {}, PRPH = {}; NAT.forEach(n => { NATH[n.id] = n.h; }); PRP.forEach(p => { PRPH[p.id] = p.h; });
const BD = {}; BLD.forEach(b => { BD[b.id] = b; }); const ZE = {}; if (ZK) ZK.list.forEach(e => { ZE[e.id] = e; });
function add(o, top) {
  const w = o.w, h = o.h, x = o.x, y = o.y; if (o.z == null) o.z = elev(x + w / 2, y + h / 2);
  o.bb = [(x - y - h) * 32 - 34, (x + y) * 16 - top - 12 - o.z, (x + w - y) * 32 + 46, (x + y + w + h) * 16 + 22 - o.z];
  o.d = x + y + (w + h) / 2; o.nd = Math.ceil(x + w) + Math.ceil(y + h) - 1; o.big = w > 1 || h > 1 || w < 1 || h < 1; o.i = OBJ.length; OBJ.push(o); return o;
}
const ok = PLAN.objKinds || [], ov = PLAN.objVars || [], OA = PLAN.objs || [], noStaticTrains = typeof __WORLD_NO_STATIC_TRAINS__ !== 'undefined' && !!__WORLD_NO_STATIC_TRAINS__;
for (let p = 0; p < OA.length; p += 7) {
  const id = ok[OA[p]], x = OA[p + 1], y = OA[p + 2], w = OA[p + 3], h = OA[p + 4], v = ov[OA[p + 5]], s = OA[p + 6];
  for (let b = Math.floor(y + .001); b < y + h - .001; b++) for (let a = Math.floor(x + .001); a < x + w - .001; a++) if (inb(a, b) && w > .5 && h > .5) OCC[I(a, b)] = 1;
  const c = id[1] === ':' ? id[0] : 'k', k = id[1] === ':' ? id.slice(2) : id;
  if (c === 'k') { const d = JK.defs[k]; add({ t: k === 'tree' || k === 'hydra' ? 'n' : /house|shop|block|hall|gate|pagoda|stage|bell|station|halt|market|kura|school|library|lighthouse/.test(k) ? 'b' : 'p', f: d.draw, x, y, w, h, v, s, k: k === 'tree' && s % 7 === 0 ? 1.15 : undefined, ...(noStaticTrains && k === 'train' ? { skip: 1 } : {}) }, d.top); }
  else if (c === 'b') add({ t: 'b', b: BD[k], x, y, w, h }, bTop(BD[k]) + 10); else if (c === 'n') add({ t: 'n', k, x, y, w, h }, (NATH[k] || 40) + 10); else if (c === 'p') add({ t: 'p', k, x, y, w, h }, (PRPH[k] || 30) + 12); else if (c === 'a') add({ t: 'a', k, x, y, w, h }, 34); else if (c === 'z' && ZE[k]) add({ t: 'z', id: k, x, y, w, h }, (ZE[k].H || 60) + 26);
}
DZ.forEach((d, i) => { const w = ground0(d.x + .5, d.y + .5); add({ t: 'k', f: JK.defs.deck.draw, x: d.x, y: d.y, w: 1, h: 1, v: d.kind + '/' + d.ax + '/' + d.ed, z: 0, z0: d.z0, z1: d.z1, dp: Math.max(4, d.z0 - w + 4), s: i }, 30 + Math.max(d.z0, d.z1)); });
// Forests: one jittered tree per tile where the forest is dense, thinning out at the edges and on high ground
const MIX = ['oak', 'oak', 'cedar', 'olive', 'oak', 'pine'];
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
  const i = I(x, y), sp = FORK[KN[G[i]]], h = hash(x, y, 20), q = hash(x, y, 21); if (OCC[i]) continue;
  if (!sp) { if (REG[i] === R.MOUNT && !DZ.has(i) && KN[G[i]] !== 'snow') { if (h < .05) add({ t: 'n', f: JK.defs.boulder.draw, x, y, w: 1, h: 1, v: '', s: i }, 26); else if (KN[G[i]] === 'alpine' && h < .2) add({ t: 'n', f: JK.tree, x, y, w: 1, h: 1, v: 'pine', s: i, j: 1, k: .62 }, 70); } else if (REG[i] === R.MEADOW && ZN[i] < 0 && h < .1) add({ t: 'n', f: q < .4 ? JK.defs.hydra.draw : JK.tree, x, y, w: 1, h: 1, v: q < .8 ? 'oak' : 'sakura', s: i, j: 1, k: .8 }, 80); continue; }
  let edge = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inb(x + a, y + b) || !FORK[KN[G[I(x + a, y + b)]]]) edge++;
  const dens = (sp === 'cedar' ? .84 : sp === 'bamboo' ? .9 : .76) - edge * .13 - (noise(x / 4, y / 4, 22) < .2 ? .3 : 0); if (h > dens) { if (h > .965) add({ t: 'n', f: JK.defs.boulder.draw, x, y, w: 1, h: 1, v: 'moss', s: i }, 26); continue; }
  const kind = sp === 'mix' ? MIX[Math.floor(q * MIX.length)] : sp === 'oak' ? (q < .14 ? 'olive' : q < .24 ? 'pine' : 'oak') : sp === 'sakura' ? (q < .16 ? 'oak' : 'sakura') : sp === 'maple' ? (q < .16 ? 'ginkgo' : q < .26 ? 'oak' : 'maple') : sp;
  add({ t: 'n', f: JK.tree, x, y, w: 1, h: 1, v: kind, s: i, j: 1, k: sp === 'cedar' && H[y * VC + x] > 190 ? .8 : 1 }, 108);
}
// Residents strolling through town
const FOLK = (typeof PRESETS !== 'undefined' ? PRESETS : []).concat(typeof CRITTERS !== 'undefined' ? CRITTERS : []).map(p => Object.assign({}, p, { online: true }));
if (FOLK.length && (typeof __WORLD_NO_STATIC_RESIDENTS__ === 'undefined' || !__WORLD_NO_STATIC_RESIDENTS__)) (() => {
  const W8 = { plaza: .05, stone: .05, promenade: .03, lane: .035, sidewalk: .012, sandp: .008, gravel: .02, boardwalk: .05 }, spots = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const i = I(x, y); if (OCC[i] || REG[i] === R.RAIL) continue; const w = W8[KN[G[i]]] || 0; if (w && hash(x, y, 30) < w) spots.push([hash(x, y, 31), x, y]); }
  spots.sort((a, b) => a[0] - b[0]).slice(0, 110).forEach(([, x, y], n) => { if (n % 9 === 8) add({ t: 'a', k: ['cat-orange', 'cat-black', 'dog-shiba', 'pigeons'][n % 4], x, y, w: 1, h: 1 }, 30); else add({ t: 'r', o: FOLK[n % FOLK.length], x, y, w: 1, h: 1 }, 84); });
})();
zones.forEach(z => { z.count = 0; }); OBJ.forEach(o => { const zi = ZN[I(clamp(Math.floor(o.x), 0, COLS - 1), clamp(Math.floor(o.y), 0, ROWS - 1))]; if (zi >= 0 && o.t !== 'k') zones[zi].count++; });

// ---------- paint order: exact for footprints of any size, via a topological sort of overlapping neighbours ----------
(() => {
  const C = 256, grid = new Map(), n = OBJ.length, out = Array.from({ length: n }, () => null), deg = new Int32Array(n), E = 1e-4;
  const cells = (b, f) => { for (let j = Math.floor(b[1] / C); j <= Math.floor(b[3] / C); j++) for (let i = Math.floor(b[0] / C); i <= Math.floor(b[2] / C); i++) f(i * 100003 + j); };
  OBJ.forEach(o => cells(o.bb, k => { const a = grid.get(k); if (a) a.push(o); else grid.set(k, [o]); }));
  const behind = (a, b) => a.x + a.w <= b.x + E || a.y + a.h <= b.y + E, seen = new Set();
  OBJ.forEach(a => { if (!a.big) return; seen.clear(); cells(a.bb, k => { for (const b of grid.get(k)) { if (b === a || seen.has(b.i) || (b.big && b.i < a.i)) continue; seen.add(b.i); if (a.bb[0] >= b.bb[2] || b.bb[0] >= a.bb[2] || a.bb[1] >= b.bb[3] || b.bb[1] >= a.bb[3]) continue; const ab = behind(a, b), ba = behind(b, a); if (ab === ba) continue; const [p, q] = ab ? [a, b] : [b, a]; (out[p.i] = out[p.i] || []).push(q.i); deg[q.i]++; } }); });
  const heap = [], less = (a, b) => OBJ[a].d < OBJ[b].d || (OBJ[a].d === OBJ[b].d && a < b); const push = v => { let i = heap.length; heap.push(v); while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = i * 2 + 1, b = a + 1; if (a < heap.length && less(heap[a], heap[m])) m = a; if (b < heap.length && less(heap[b], heap[m])) m = b; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return t; };
  for (let i = 0; i < n; i++) if (!deg[i]) push(i); let s = 0; while (heap.length) { const v = pop(); OBJ[v].s = s++; (out[v] || []).forEach(w => { if (!--deg[w]) push(w); }); } OBJ.forEach(o => { if (o.s == null) o.s = s++; });
})();
const CW = Math.ceil(COLS / CH), CR = Math.ceil(ROWS / CH), CHUNKS = []; for (let n = 0; n < CW * CR; n++) CHUNKS.push({ objs: [], bb: [1e9, 1e9, -1e9, -1e9] });
OBJ.forEach(o => { const ch = CHUNKS[Math.min(CR - 1, Math.floor(o.y / CH)) * CW + Math.min(CW - 1, Math.floor(o.x / CH))]; ch.objs.push(o); ch.bb = [Math.min(ch.bb[0], o.bb[0]), Math.min(ch.bb[1], o.bb[1]), Math.max(ch.bb[2], o.bb[2]), Math.max(ch.bb[3], o.bb[3])]; });
const hit = (b, x0, y0, x1, y1) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0;

// ---------- ground ----------
const DIM = 'rgba(59,47,69,.16)';
function tileGround(c, x, y, mode) {
  const i = I(x, y), o = y * VC + x, a = H[o], b = H[o + 1], d = H[o + VC], e = H[o + VC + 1], X = (x - y) * 32, Y = (x + y) * 16, col = COLR[i] || (COLR[i] = tint(x, y)), lite = mode > 0, kind = KN[G[i]];
  c.beginPath(); c.moveTo(X, Y - a); c.lineTo(X + 32, Y + 16 - b); c.lineTo(X, Y + 32 - e); c.lineTo(X - 32, Y + 16 - d); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = col; c.lineJoin = 'round'; c.stroke();
  const at = (u, v) => [X + (u - v) * 32, Y + (u + v) * 16 - ((a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v)];
  const cut = CUT[i]; if (cut) { const nb = i + CN[cut][1] * COLS, q = COLR[nb] || (COLR[nb] = tint(x, y + CN[cut][1])), p = cut === 1 ? [at(0, 0), at(1, 0), at(0, 1)] : cut === 2 ? [at(1, 0), at(1, 1), at(0, 0)] : cut === 3 ? [at(1, 1), at(0, 1), at(1, 0)] : [at(0, 1), at(0, 0), at(1, 1)]; path(c, p); c.fillStyle = q; c.fill(); c.strokeStyle = q; c.lineWidth = 1.4; c.stroke(); if (cls(nb) === 1 && !lite) line(c, p[1], p[2], 'rgba(255,255,255,.9)', 2.4); if (cls(nb) === 1) return; }
  if (lite) { if (a + b - d - e > 14 && WATERK.has(G[i])) [.25, .5, .75].forEach(u => line(c, at(u, .05), at(u, .95), '#FFFFFF', 3)); if (kind === 'stairs') [.25, .75].forEach(v => line(c, at(0, v), at(1, v), 'rgba(90,80,80,.3)', 2.5)); return; }
  const h = hash(x, y, 41), g = hash(x, y, 42);
  switch (kind) {
    case 'grass': case 'lawn': case 'moss': if (h < .3) { const p = at(.2 + g * .6, .25 + h); line(c, [p[0] - 2, p[1]], [p[0] - 3.2, p[1] - 4], kind === 'moss' ? '#6F9F4C' : '#7DBE5C', 1.2); line(c, [p[0] + 1, p[1]], [p[0] + 2, p[1] - 4], kind === 'moss' ? '#6F9F4C' : '#7DBE5C', 1.2); } else if (h > .95 && kind !== 'moss') { const p = at(g, .5); circ(c, p[0], p[1] - 1, 1.6, g < .5 ? '#FFFFFF' : '#FBE38E', 0); } break;
    case 'meadow': { const n = noise(x / 6, y / 6, 43), cs = n < .4 ? ['#FFFFFF', '#FBE38E'] : n < .62 ? ['#F7A8C4', '#FFFFFF'] : ['#B79BE8', '#F7CF5A']; for (let k = 0; k < 5; k++) { const p = at(hash(x, y, 50 + k), hash(x, y, 60 + k)); circ(c, p[0], p[1] - 1.4, 1.8, cs[k % 2], .6); } break; }
    case 'forest': case 'forestp': case 'f-cedar': case 'f-bamboo': if (h < .5) { const p = at(.2 + g * .6, .3 + h * .6); [-2, 0, 2].forEach(q => line(c, [p[0] + q, p[1]], [p[0] + q * 1.7, p[1] - 5], '#5A9A50', 1.2)); } break;
    case 'f-sakura': case 'f-maple': for (let k = 0; k < 5; k++) { const p = at(hash(x, y, 50 + k), hash(x, y, 60 + k)); ell(c, p[0], p[1], 2.2, 1.1, kind === 'f-sakura' ? (k % 2 ? '#FBD3E0' : '#F6B7CC') : (k % 2 ? '#EE9A48' : '#D9583F'), 0); } break;
    case 'sand': case 'sandp': [[.25, .3], [.7, .55], [.4, .8]].forEach(([u, v], k) => { const p = at((u + g) % 1, (v + h) % 1); ell(c, p[0], p[1], 1.5, .8, '#DCC489', 0); }); if (kind === 'sand') { const p = at(.6, .5); half(c, p[0], p[1], 3, 2.6, g < .5 ? '#F7B5CB' : '#FFFFFF', .8); } break;
    case 'snow': break;
    case 'rock': case 'rockp': case 'alpine': if (h < .5) { line(c, at(.15 + g * .3, .2), at(.5, .45 + g * .2), 'rgba(70,60,90,.24)', 1.2); line(c, at(.5, .45 + g * .2), at(.42, .85), 'rgba(70,60,90,.18)', 1.2); } break;
    case 'sidewalk': line(c, at(.5, 0), at(.5, 1), 'rgba(59,47,69,.1)', 1); line(c, at(0, .5), at(1, .5), 'rgba(59,47,69,.1)', 1); line(c, at(0, 0), at(1, 0), 'rgba(59,47,69,.1)', 1); line(c, at(0, 0), at(0, 1), 'rgba(59,47,69,.1)', 1); break;
    case 'road-x': line(c, at(.18, .5), at(.72, .5), '#FFF1BE', 2); line(c, at(0, .03), at(1, .03), '#F4F0E6', 1.6); line(c, at(0, .97), at(1, .97), '#F4F0E6', 1.6); break;
    case 'road-y': line(c, at(.5, .18), at(.5, .72), '#FFF1BE', 2); line(c, at(.03, 0), at(.03, 1), '#F4F0E6', 1.6); line(c, at(.97, 0), at(.97, 1), '#F4F0E6', 1.6); break;
    case 'crosswalk': for (let k = 0; k < 5; k++) poly(c, [at(.07 + k * .18, .12), at(.17 + k * .18, .12), at(.17 + k * .18, .88), at(.07 + k * .18, .88)], '#F8F6EE', 0); break;
    case 'crosswalk-y': for (let k = 0; k < 5; k++) poly(c, [at(.12, .07 + k * .18), at(.88, .07 + k * .18), at(.88, .17 + k * .18), at(.12, .17 + k * .18)], '#F8F6EE', 0); break;
    case 'plaza': for (let k = 0; k < 4; k++) { line(c, at(0, k / 4), at(1, k / 4), 'rgba(160,100,60,.2)', 1); const u = k % 2 ? .25 : .5; line(c, at(u, k / 4), at(u, (k + 1) / 4), 'rgba(160,100,60,.2)', 1); } break;
    case 'lane': case 'promenade': { const t = kind === 'lane' ? 'rgba(150,110,60,.2)' : 'rgba(190,120,70,.24)'; line(c, at(0, .5), at(1, .5), t, 1); line(c, at(.25, 0), at(.25, .5), t, 1); line(c, at(.75, .5), at(.75, 1), t, 1); line(c, at(0, 0), at(1, 0), t, 1); if (kind === 'promenade' && (x + y) % 3 === 0) ell(c, ...at(.5, .25), 4, 2, 'rgba(226,120,90,.35)', 0); break; }
    case 'stone': line(c, at(0, 0), at(1, 0), 'rgba(80,74,90,.2)', 1.1); line(c, at(0, .5), at(1, .5), 'rgba(80,74,90,.2)', 1.1); line(c, at(.5, 0), at(.5, .5), 'rgba(80,74,90,.2)', 1.1); line(c, at(0, .5), at(0, 1), 'rgba(80,74,90,.2)', 1.1); break;
    case 'gravel': [[.2, .3], [.7, .2], [.5, .6], [.85, .75], [.25, .85]].forEach(([u, v]) => { const p = at((u + g) % 1, v); ell(c, p[0], p[1], 2, 1, '#CDBF9F', 0); }); break;
    case 'zen': for (let k = 0; k < 5; k++) line(c, at(0, k / 5 + .1), at(1, k / 5 + .1), 'rgba(150,140,120,.34)', 1.1); break;
    case 'stairs': for (let k = 0; k < 4; k++) { poly(c, [at(0, k / 4), at(1, k / 4), at(1, k / 4 + .1), at(0, k / 4 + .1)], '#B7B0A4', 0); line(c, at(0, k / 4 + .1), at(1, k / 4 + .1), '#F7F3EA', 1.6); } break;
    case 'stairs-x': for (let k = 0; k < 4; k++) { poly(c, [at(k / 4, 0), at(k / 4, 1), at(k / 4 + .1, 1), at(k / 4 + .1, 0)], '#B7B0A4', 0); line(c, at(k / 4 + .1, 0), at(k / 4 + .1, 1), '#F7F3EA', 1.6); } break;
    case 'wall': { const ew = Math.abs(a + d - b - e) > Math.abs(a + b - d - e); path(c, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]); c.fillStyle = ew ? '#A79F94' : '#C4BCAE'; c.fill(); for (let r = 0; r < 4; r++) { const t = r / 4; ew ? line(c, at(t, 0), at(t, 1), 'rgba(70,60,70,.34)', 1.1) : line(c, at(0, t), at(1, t), 'rgba(70,60,70,.34)', 1.1); for (let q = 0; q < 2; q++) { const u = q / 2 + (r % 2 ? .25 : 0) + hash(x * 4 + q, y * 4 + r, 5) * .12; ew ? line(c, at(t, u), at(t + .25, u), 'rgba(70,60,70,.3)', 1.1) : line(c, at(u, t), at(u, t + .25), 'rgba(70,60,70,.3)', 1.1); } } if (h < .5) ell(c, ...at(.4, .2 + g * .5), 5, 2.4, 'rgba(110,160,80,.6)', 0); const top = ew ? (a + d > b + e ? [at(0, 0), at(0, 1)] : [at(1, 0), at(1, 1)]) : (a + b > d + e ? [at(0, 0), at(1, 0)] : [at(0, 1), at(1, 1)]); line(c, top[0], top[1], '#E8E2D6', 3); break; }
    case 'path': case 'walk': for (let k = 0; k < 3; k++) { const p = at(.5 + (k % 2 ? .05 : -.05), .18 + k * .32); ell(c, p[0], p[1], 9, 4.2, '#D9D2C4', 1); } break;
    case 'path-x': for (let k = 0; k < 3; k++) { const p = at(.18 + k * .32, .5 + (k % 2 ? .05 : -.05)); ell(c, p[0], p[1], 9, 4.2, '#D9D2C4', 1); } break;
    case 'track': case 'track-x': [[.3, .4], [.65, .7]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 2.6, 1.3, '#BE9A6C', 0); }); break;
    case 'paddy': for (let k = 0; k < 4; k++) for (let q = 0; q < 4; q++) { const p = at(.14 + q * .24, .14 + k * .24); line(c, p, [p[0] - 2, p[1] - 6], '#6DB457', 1.5); line(c, p, [p[0] + 2, p[1] - 6], '#86C768', 1.5); } break;
    case 'pitch': if ((x >> 1) % 2) { path(c, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); } break;
    case 'farmland': for (let k = 0; k < 4; k++) { line(c, at(.03, .14 + k * .25), at(.97, .14 + k * .25), '#96693F', 2.6); [.2, .5, .8].forEach(u => { const p = at(u, .14 + k * .25); circ(c, p[0], p[1] - 2, 2.5, (y >> 1) % 2 ? '#6CC05F' : '#8FCB5E', .6); }); } break;
    case 'dirt': [[.3, .4], [.65, .3], [.55, .7]].forEach(([u, v]) => { const p = at(u, v); ell(c, p[0], p[1], 2.4, 1.3, '#A9804F', 0); }); break;
    case 'rail-x': case 'rail-y': case 'rail-ne': case 'rail-nw': case 'rail-z': case 'xing': case 'xing-y': rails(c, kind, at, x, y); break;
    default: if (WATERK.has(G[i])) water(c, i, x, y, at, a, b, d, e, h, g);
  }
}
function rails(c, kind, at, x, y) {
  const st = (f, n, tie) => { if (tie) for (let k = 0; k < n; k++) { const t = (k + .5) / n; line(c, f(t, .2), f(t, .8), '#9A6E4C', 3.4); } [.34, .66].forEach(v => { for (let k = 0; k < (n > 6 ? n : 1); k++) { const m = n > 6 ? n : 1; line(c, f(k / m, v), f((k + 1) / m, v), '#4E5361', 2.8); } for (let k = 0; k < (n > 6 ? n : 1); k++) { const m = n > 6 ? n : 1; line(c, f(k / m, v), f((k + 1) / m, v), '#D5DBE4', 1.2); } }); };
  const fx = (t, v) => at(t, v), fy = (t, v) => at(v, t);
  if (kind === 'rail-x') st(fx, 5, 1); else if (kind === 'rail-y') st(fy, 5, 1); else if (kind === 'rail-z') { st(fx, 5, 1); st(fy, 5, 0); }
  else if (kind === 'xing') { poly(c, [at(0, .12), at(1, .12), at(1, .88), at(0, .88)], '#A6917C', 0); st(fx, 1, 0); } else if (kind === 'xing-y') { poly(c, [at(.12, 0), at(.88, 0), at(.88, 1), at(.12, 1)], '#A6917C', 0); st(fy, 1, 0); }
  else { const e = kind === 'rail-ne'; st((t, v) => { const q = t * Math.PI / 2, r = e ? 1 - v : 1 - v; return e ? at(1 - Math.cos(q) * r, Math.sin(q) * r) : at(Math.cos(q) * r, Math.sin(q) * r); }, 7, 1); }
}
function water(c, i, x, y, at, a, b, d, e, h, g) {
  const w = 'rgba(255,255,255,.8)', land = (p, q) => inb(p, q) && !WATERK.has(G[I(p, q)]) && KN[G[I(p, q)]] !== 'wall', drop = a + b - d - e;
  if (drop > 12) { for (let k = 0; k < 7; k++) line(c, at(k / 7 + .05, 0), at(k / 7 + .05, 1), k % 2 ? '#FFFFFF' : '#BDE8F4', 3); if (!(H[(y + 2) * VC + x] < d - 3)) for (let k = 0; k < 4; k++) circ(c, ...at(k / 4 + .1, 1), 4 + (k % 2) * 2, 'rgba(255,255,255,.85)', 0); return; }
  const edge = (p, q, a0, b0) => land(p, q) && CUT[I(p, q)] !== a0 && CUT[I(p, q)] !== b0; // a cut corner draws its own diagonal foam line
  if (edge(x - 1, y, 2, 3)) line(c, at(.07, 0), at(.07, 1), w, 2.6); if (edge(x + 1, y, 1, 4)) line(c, at(.93, 0), at(.93, 1), w, 2.6); if (edge(x, y - 1, 3, 4)) line(c, at(0, .07), at(1, .07), w, 2.6); if (edge(x, y + 1, 1, 2)) line(c, at(0, .93), at(1, .93), w, 2.6);
  const t = WD[i];
  if (REG[i] === R.SEA) { // rollers parallel to the beach, then open-water sparkle
    const band = t + Math.sin(x * .21) * .6 + noise(x / 5, y / 9, 12) * .8; for (const [q, al, wd] of [[2.1, .85, 2.8], [4.4, .6, 2.2], [7.2, .38, 1.8]]) if (Math.abs(band - q) < .5 && noise(x / 6, q, 13) > .3) { const p = at(0, .5), m = at(.5, .3), r = at(1, .5); c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(m[0], m[1], r[0], r[1]); c.strokeStyle = 'rgba(255,255,255,' + al + ')'; c.lineWidth = wd; c.lineCap = 'round'; c.stroke(); }
    if (h < .16) wave(c, at(.2 + g * .6, .5), t > 9 ? 'rgba(190,228,246,.75)' : 'rgba(255,255,255,.7)', 1.4);
  } else if (h < (REG[i] === R.LAKE ? .22 : .55)) wave(c, at(.25 + g * .5, .5), 'rgba(255,255,255,.75)', 1.3);
}
// cut faces along the two front edges, so the map sits like a model on a table
function skirt(c, x, y, lite) {
  const o = y * VC + x, side = (p, q, hp, hq, east, wet) => { const k = east ? .84 : 1, at = (t, z) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + z], band = (a0, b0, a1, b1, col) => { path(c, [[p[0], p[1] - a0], [q[0], q[1] - b0], [q[0], q[1] - b1], [p[0], p[1] - a1]]); c.fillStyle = JK.sh(col, k); c.fill(); c.strokeStyle = c.fillStyle; c.lineWidth = 1; c.stroke(); };
    if (wet) { band(hp, hq, hp - 34, hq - 34, '#5DB3D8'); band(hp - 12, hq - 12, hp - 34, hq - 34, '#4A9DCB'); band(hp - 34, hq - 34, -SK * .62, -SK * .62, '#E2CC98'); } else { band(hp, hq, hp - 7, hq - 7, '#7FBF62'); band(hp - 7, hq - 7, Math.max(hp - 26, -20), Math.max(hq - 26, -20), '#B98D62'); band(Math.max(hp - 26, -20), Math.max(hq - 26, -20), -SK * .62, -SK * .62, '#A27A58'); } band(-SK * .62, -SK * .62, -SK, -SK, '#8D8290'); band(-SK + 6, -SK + 6, -SK, -SK, '#776C80');
    if (!lite) { const r = hash(x, y, 70); if (r < .5) ell(c, ...at(.5, SK * .78), 5, 2.6, JK.sh('#A79DAA', k), 0); if (!wet && r > .6) ell(c, ...at(.4, 48), 4, 2, JK.sh('#CBA67C', k), 0); } };
  const wet = WATERK.has(G[I(x, y)]);
  if (y === ROWS - 1) side([(x - y - 1) * 32, (x + y + 1) * 16], [(x - y) * 32, (x + y + 2) * 16], H[o + VC], H[o + VC + 1], false, wet);
  if (x === COLS - 1) side([(x - y) * 32, (x + y + 2) * 16], [(x + 1 - y) * 32, (x + y + 1) * 16], H[o + VC + 1], H[o + 1], true, wet);
}
const LT = { w: 1, h: 1, v: '', s: 0, lite: true };
function drawObj(c, o, lite) {
  const z = o.z || 0; if (z) c.translate(0, -z);
  if (o.f) { o.lite = !!lite; o.f(c, o.x, o.y, o); }
  else switch (o.t) { case 'b': building(c, o.b, o.x, o.y); break; case 'n': nature(c, o.k, o.x, o.y); break; case 'p': prop(c, o.k, o.x, o.y); break; case 'a': animal(c, o.k, o.x, o.y); break; case 'r': { const s = P(o.x + .5, o.y + .5); resident(c, o.o, s[0], s[1]); break; } case 'z': if (ZK) ZK.draw(c, o.id, o.x, o.y, o.a); break; }
  if (z) c.translate(0, z);
}
/** mode 0: full detail, 1: overview drawing without outlines, 2: ground only */
function render(c, x0, y0, x1, y1, mode) {
  const list = []; if (mode !== 2) { for (const ch of CHUNKS) if (ch.objs.length && hit(ch.bb, x0, y0, x1, y1)) for (const o of ch.objs) if (!o.skip && hit(o.bb, x0, y0, x1, y1) && !(mode === 1 && SMALL.has(o.k || o.id))) list.push(o); list.sort((a, b) => a.s - b.s); }
  const k0 = Math.floor(x0 / 32) - 2, k1 = Math.ceil(x1 / 32) + 2, d0 = Math.max(0, Math.floor((y0 - SK) / 16) - 3), d1 = Math.min(COLS + ROWS - 2, Math.ceil((y1 + MAXH) / 16) + 1), keep = OUT; let dg = d0;
  const upto = q => { for (; dg <= q && dg <= d1; dg++) { let tx = Math.max(0, dg - ROWS + 1, Math.ceil((dg + k0) / 2)); const te = Math.min(COLS - 1, dg, Math.floor((dg + k1) / 2)); for (; tx <= te; tx++) { const ty = dg - tx, o = ty * VC + tx, hi = Math.max(H[o], H[o + 1], H[o + VC], H[o + VC + 1]), lo = Math.min(H[o], H[o + 1], H[o + VC], H[o + VC + 1]), rim = tx === COLS - 1 || ty === ROWS - 1; if (dg * 16 - hi > y1 + 4 || dg * 16 + 32 + (rim ? SK : -lo) < y0 - 4) continue; tileGround(c, tx, ty, mode); if (rim) skirt(c, tx, ty, mode > 0); } } };
  if (mode === 1) OUT = false;
  try { for (const o of list) { if (o.nd >= dg) upto(o.nd); drawObj(c, o, mode === 1); } upto(d1); } finally { OUT = keep; }
  return list.length;
}
const SMALL = new Set(['butterflies', 'crab', 'petbowl', 'hydrant', 'cone']);

const REGINFO = PLAN.regInfo || [];
function info(tx, ty) {
  if (!inb(tx, ty)) return null; const i = I(tx, ty), zi = ZN[i]; if (zi >= 0) return { zone: zones[zi] };
  for (const a of PLAN.areas || []) if (tx >= a.x && ty >= a.y && tx < a.x + a.w && ty < a.y + a.h && a.reg.includes(REG[i])) return { name: a.name, use: a.use, type: 'Terrain' };
  const r = REG[i] || 0, ri = REGINFO[r] || ['Open ground', '']; return { name: ri[0], use: ri[1], type: r === R.ROAD || r === R.RAIL || r === R.TRACK ? 'Road and rail' : 'Terrain' };
}
const REGIONS = (PLAN.regions || []).map(r => ({ name: r.name, x: r.x * S, y: r.y * S, big: !!r.big })), STREETS = (PLAN.streets || []).map(s => ({ name: s.name, x: s.x * S, y: s.y * S }));
const counts = {}; OBJ.forEach(o => { if (o.t !== 'k') counts[o.t] = (counts[o.t] || 0) + 1; });
const peakTop = (() => { let m = 0; for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) m = Math.max(m, H[y * VC + x] - (x + y) * 16); return m; })();
return { S, COLS, ROWS, CH, CW, CR, G, KN, ZN, REG, OCC, OBJ, DEC, CHUNKS, zones, REGIONS, STREETS, TCOL, TYPES, render, drawObj, info, counts, zoneKit: !!ZK, zkCount: {}, BASEC, FOLK, elev, pick, H, MAXH, BOUNDS: [-ROWS * 32 - 64, -Math.ceil(peakTop) - 120, COLS * 32 + 64, (COLS + ROWS) * 16 + SK + 40] };
})();
