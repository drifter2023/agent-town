'use strict';
/**
 * Kamakura design, part 2: the town.
 * Every block is laid out on purpose: rows of houses with gardens and lanes, shop streets, temple precincts, parks, the
 * beach and the harbor. `put` refuses to stack objects, to build on roads, rails or water, or to set a building on a slope.
 */
const { buildTerrain } = require('./terrain.js');

const BUILT = /^(house|shop|block|hall|gate|pagoda|buddha|stage|bell|teahouse|station|halt|market|lighthouse|kura|school|cityhall|library|boathouse|beachhouse|b:|z:(boathouse|warehouse|workshop|market-hall|greenhouse|bandstand|seafood-shack|watermill))/;

function buildPlaces() {
  const T = buildTerrain(), { COLS, ROWS, N, KN, K, R, I, V, inb, G, REG, H, set, fill, hash, noise, coastY } = T;
  const occ = new Uint8Array(N), solid = new Uint8Array(N), objs = [], zones = [], problems = [];
  const WATER = new Set(['water', 'lake', 'shallow', 'deep'].map(k => K[k])), deckAt = new Set(T.decks.map(d => I(d.x, d.y)));
  const hMin = (x, y, w, h) => { let a = 1e9, b = -1e9; for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) { a = Math.min(a, H[V(i, j)]); b = Math.max(b, H[V(i, j)]); } return [a, b]; };
  /** Place an object. opt: soft (no complaint when it does not fit), road, water, rail, slope */
  function put(id, x, y, w, h, v, opt) {
    w = w || 1; h = h || 1; opt = opt || {};
    const no = why => { if (!opt.soft) problems.push(`${id} ${v || ''} at ${x},${y} ${w}x${h}: ${why}`); return false; };
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (!inb(i, j)) return no('outside'); const q = I(i, j); if (occ[q]) return no('occupied');
      if (deckAt.has(q) && !opt.deck) return no('bridge'); if (WATER.has(G[q]) !== !!opt.water && !opt.any) return no(opt.water ? 'needs water' : 'on water');
      if (REG[q] === R.RAIL && !opt.rail) return no('on rail'); if (REG[q] === R.ROAD && !opt.road && !opt.rail) return no('on road');
    }
    if (BUILT.test(id) && !opt.slope) { const [a, b] = hMin(x, y, w, h); if (b - a > 2) return no('slope ' + (b - a)); }
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { occ[I(i, j)] = 1; if (BUILT.test(id)) solid[I(i, j)] = 1; }
    objs.push([id, x, y, w, h, v || '', opt.s != null ? opt.s : 1 + Math.floor(hash(x, y, 200) * 9998)]); return true;
  }
  const soft = (id, x, y, w, h, v, opt) => put(id, x, y, w, h, v, Object.assign({ soft: true }, opt));
  const tree = (kind, x, y, opt) => soft('tree', x, y, 1, 1, kind, opt);
  const trees = (kind, ...pts) => pts.forEach(p => tree(kind, p[0], p[1]));
  /** thin boundary on a tile edge: axis x runs from (x, y) for len tiles to the east, y to the south */
  const fence = (kind, ax, x, y, len) => { if (len > 0) objs.push(['fence', x, y, ax === 'x' ? len : .13, ax === 'x' ? .13 : len, kind + '/' + ax, 1]); };
  /** fence along x with openings: gaps = list of tile x to leave open */
  const fenceGap = (kind, x0, x1, y, gaps) => { let a = x0; for (let x = x0; x <= x1; x++) if (x === x1 || gaps.includes(x)) { fence(kind, 'x', a, y, x - a); a = x + 1; } };
  const deck = (x, y, kind, ax, z0, z1, ed, tile) => { set(x, y, tile || (ax === 'y' ? 'bridge-y' : 'bridge'), REG[I(x, y)]); T.decks.push({ x, y, kind, ax, z0, z1, ed }); deckAt.add(I(x, y)); };
  const pick = (a, r) => a[Math.floor(r * a.length) % a.length];
  const MARKS = new Set(['Tsurugaoka Hachimangu', 'Great Buddha of Kamakura', 'Komachi-dori Shops', 'Kamakura Station', 'Yuigahama Beach', 'Benten Island', 'Zaimokuza Harbor', 'Hokokuji Bamboo Temple', 'Genjiyama Park', 'Komyoji Temple']); // the names shown when the whole map is in view
  const Z = (t, lx, ly, lw, lh, label, style, kind, use, owner) => { zones.push({ t, x: lx, y: ly, w: lw, h: lh, label, style, kind, use, owner: owner || null, ...(MARKS.has(label) ? { mark: 1 } : {}) }); return { x: lx * 3, y: ly * 3, w: lw * 3, h: lh * 3, x1: lx * 3 + lw * 3, y1: ly * 3 + lh * 3 }; };
  const blob = (k, cx, cy, rx, ry, r, s) => { for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) if (inb(x, y) && Math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry) + (noise(x / 2.3, y / 2.3, s || 5) - .5) * .28 < 1 && !occ[I(x, y)]) set(x, y, k, r); };
  /** level a small pad on natural ground and blend the rim */
  const level = (x, y, w, h, z, ring) => { if (z == null) { let s = 0, n = 0; for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) { s += H[V(i, j)]; n++; } z = Math.round(s / n / 4) * 4; } ring = ring || 2; const old = new Map(); for (let j = y - ring; j <= y + h + ring; j++) for (let i = x - ring; i <= x + w + ring; i++) if (i >= 0 && j >= 0 && i <= COLS && j <= ROWS) old.set(V(i, j), H[V(i, j)]); for (let j = y - ring; j <= y + h + ring; j++) for (let i = x - ring; i <= x + w + ring; i++) { if (!old.has(V(i, j))) continue; const d = Math.max(x - i, i - x - w, y - j, j - y - h, 0); if (T.FIX[V(i, j)] === 2 && d > 0) continue; H[V(i, j)] = d === 0 ? z : Math.round((z + (old.get(V(i, j)) - z) * d / (ring + 1)) / 4) * 4; } return z; };
  const PARK = R.PARK, M = R.MEADOW;

  // ---------- building blocks ----------
  const split = (w, sizes, s) => { const out = []; let left = w, n = 0; while (left > 0) { let p = sizes[Math.floor(hash(s, n++, 91) * sizes.length)]; if (left - p < Math.min(...sizes) && left !== p) p = left >= 2 * Math.min(...sizes) ? Math.min(...sizes) + Math.floor((left - 2 * Math.min(...sizes)) / 2) : left; out.push(p); left -= p; } return out; };
  const FENCE = { old: ['wall', 'bamboo'], garden: ['hedge', 'hedge', 'picket'], sea: ['picket', 'picket', 'hedge'], hill: ['bamboo', 'hedge'], modern: ['hedge', 'wall'] };
  const YARD = { old: ['niwaki', 'maple', 'pine'], garden: ['olive', 'sakura', 'maple', 'oak'], sea: ['palm', 'olive', 'palm'], hill: ['maple', 'cedar', 'niwaki'], modern: ['olive', 'oak', 'sakura'] };
  /**
   * A neighbourhood: rows of [back garden, house, front yard, lane] depths from north to south. Each parcel has a house with its
   * front door on a path to the lane, a side yard with a car, a tree or a garden, and a fence that opens at the gate.
   */
  function homes(z, style, rows, o) {
    o = o || {}; let y = z.y, count = 0; const alt = o.alt || style, pocket = o.pocket == null ? Math.floor(hash(z.x, z.y, 92) * rows.length) : o.pocket;
    rows.forEach(([gd, hh, yd, ln], ri) => {
      const s = z.x * 7 + z.y * 3 + ri, yh = y + gd, yy = yh + hh, yl = yy + yd; fill('lawn', z.x, y, z.w, gd + hh + yd, M); if (ln) fill('lane', z.x, yl, z.w, ln, M);
      let x = z.x; const ws = split(z.w, o.sizes || [4, 4, 5], s), pk = ri === pocket ? Math.floor(ws.length / 2) : -1;
      ws.forEach((pw, pi) => {
        const a = hash(x, y, 93), b = hash(x, y, 94), st = a < .22 ? alt : style, end = x + pw, last = end >= z.x1, yardTree = pick(YARD[style], b), fk = pick(FENCE[style], hash(x, y, 95));
        if (pi === pk) { // pocket garden shared by the block
          fill('grass', x, y, pw, gd + hh + yd, PARK); const c = x + (pw >> 1); for (let j = y; j < yl; j++) set(c, j, 'path', PARK); trees(b < .5 ? 'sakura' : 'maple', [x, y], [end - 1, y], [x, yl - 1]); soft('p:bench', c - 1, yh + 1); soft(b < .5 ? 'p:swing' : 'p:slide', c + 1, yh + 1); soft('hydra', end - 1, yl - 1); soft('hydra', c - 1, yl - 1); soft('n:flowerbed', c + 1, y); if (pw > 4) soft('z:sandbox', end - 1, yh); x = end; return;
        }
        const hw = pw >= 5 ? 3 : Math.max(2, pw - 1), door = x + (hw >= 3 ? 1 : 0), side = x + hw; put('house', x, yh, hw, hh, st + '/s'); count++;
        for (let j = yy; j < yl; j++) set(door, j, 'path', M);
        const drive = side < end && b < .5 && style !== 'old'; if (drive) { for (let j = yh + 1; j < yl; j++) set(side, j, 'gravel', M); soft('car', side, yh + (hh > 2 ? 2 : 1), 1, 1, 'car/y'); } else if (side < end) { b < .66 ? soft('z:clothesline', side, yh + 1) : b < .8 ? soft('z:garden', side, yh + 1) : tree(yardTree, side, yh + 1); }
        for (let i = side; i < end; i++) if (hash(i, yh, 96) < .75) tree(pick(YARD[style], hash(i, yh, 97)), i, yh);
        for (let i = x; i < end; i++) for (let j = yy; j < yl; j++) { if (i === door || (drive && i === side)) continue; const q = hash(i, j, 98); q < .34 ? soft('hydra', i, j) : q < .5 ? tree(yardTree, i, j) : q < .64 ? soft('n:flowerbed', i, j) : q < .72 ? soft('n:potted', i, j) : q < .78 ? soft(style === 'old' ? 'toro' : 'p:bike', i, j) : 0; }
        if (gd) for (let i = x; i < end; i++) for (let j = y; j < yh; j++) { const q = hash(i, j, 99); q < .4 ? tree(pick(YARD[style], hash(i, j, 100)), i, j) : q < .6 ? soft('hydra', i, j) : q < .68 ? soft('n:bush', i, j) : 0; }
        fenceGap(fk, x, end, yl - .17, drive ? [door, side] : [door]); if (!last) fence(fk, 'y', end - .15, yh, yl - yh - .2); if (gd && y > z.y) fence(fk, 'x', x, y + .02, pw);
        x = end;
      });
      if (ln) for (let i = z.x + 2; i < z.x1 - 1; i += 7) soft('lamp', i, yl, 1, 1, style === 'old' || style === 'hill' ? 'jp' : '');
      y = yl + ln;
    });
    return count;
  }
  const SH = { old: ['matcha', 'dango', 'kimono', 'senbei', 'crafts', 'soba', 'tea', 'incense', 'sushi'], cafe: ['coffee', 'bakery', 'books', 'flowers', 'gelato', 'records', 'curry', 'toys', 'bento'], sea: ['surf', 'poke', 'burger', 'gelato', 'coffee', 'curry'] };
  let shopN = 0;
  /** contiguous shop fronts; dir s runs along x and faces south, dir e runs along y and faces east */
  function shops(x, y, len, depth, dir, set_, o) {
    o = o || {}; const L = SH[set_] || set_, ws = split(len, o.sizes || [2, 3, 2, 3], x * 5 + y); let p = 0;
    ws.forEach(w => { const v = L[(shopN++ * 4 + (x % 3)) % L.length] + '/' + dir + (o.low ? '/low' : ''); dir === 's' ? put('shop', x + p, y, w, depth, v) : put('shop', x, y + p, depth, w, v); p += w; });
  }
  /** a strip of street life: a repeating, evenly spaced set of props */
  function strip(x, y, len, ax, items, step, o) { for (let i = (o && o.off) || 0, n = 0; i < len; i += step, n++) { const it = items[n % items.length]; if (!it) continue; const [id, v] = it.split('|'); soft(id, ax === 'x' ? x + i : x, ax === 'x' ? y : y + i, 1, 1, v || '', o); } }
  const CAFE = ['p:cafetable', 'n:potted', 'p:sandwich', 'p:cafetable', 'banner', 'n:flowerbed'];
  const ring = (k, z, t, r) => { for (let y = z.y; y < z.y1; y++) for (let x = z.x; x < z.x1; x++) if (Math.min(x - z.x, z.x1 - 1 - x, y - z.y, z.y1 - 1 - y) < t) set(x, y, k, r); };

  // ========== north: shrine, temples, hills and the lake ==========
  (() => { // Tsurugaoka Hachimangu, on the axis of Wakamiya-oji (x = 121)
    const z = Z('grn', 33, 8, 15, 9, 'Tsurugaoka Hachimangu', 'shrine', 'shrine', 'The town\'s great shrine. Cross the red bridge between the lotus ponds and climb the stone stairs to the main hall.');
    fill('gravel', z.x, 22, z.w, 29, PARK); for (const [x, w] of [[99, 5], [139, 5]]) fill('f-cedar', x, 22, w, 20, R.WOODS); fill('f-cedar', 104, 22, 12, 2, R.WOODS); fill('f-cedar', 127, 22, 12, 2, R.WOODS);
    // upper terrace with its retaining wall
    for (let x = z.x; x < z.x1; x++) set(x, 33, 'wall', PARK); for (let y = 30; y < 34; y++) { set(117, y, 'wall', PARK); set(125, y, 'wall', PARK); fill('stairs', 118, y, 7, 1, PARK); }
    fill('stone', 116, 28, 11, 2, PARK); put('hall', 117, 23, 9, 5, 'shrine/big'); put('hall', 107, 24, 5, 4, 'shrine'); put('hall', 131, 24, 5, 4, 'shrine'); put('kura', 103, 25, 2, 2); put('kura', 137, 25, 2, 2);
    fence('red', 'x', 99, 32.8, 18); fence('red', 'x', 126, 32.8, 18); strip(105, 30, 12, 'x', ['toro', 'tree|niwaki'], 2); strip(127, 30, 12, 'x', ['tree|niwaki', 'toro'], 2); soft('fox', 117, 29); soft('fox', 125, 29);
    // lower precinct
    fill('stone', 116, 34, 11, 6, PARK); put('stage', 120, 35, 3, 3); put('great', 113, 35, 3, 3, 'ginkgo/rope'); fill('stone', 120, 40, 3, 11, PARK);
    put('hall', 106, 35, 5, 4, 'temple'); put('teahouse', 129, 36, 3, 2); put('teahouse', 116, 40, 2, 2); put('kura', 134, 35, 2, 2); put('kura', 137, 35, 2, 2); strip(133, 38, 6, 'x', ['tree|maple', 'hydra'], 1); strip(104, 40, 10, 'x', ['tree|sakura', 'hydra'], 1);
    strip(127, 40, 12, 'x', ['tree|sakura', 'hydra'], 1); strip(129, 35, 3, 'x', ['p:bench'], 2); soft('banner', 128, 38); soft('banner', 132, 38);
    fill('moss', 99, 41, 18, 10, PARK); fill('moss', 126, 41, 18, 10, PARK); blob('lake', 109, 45.5, 7.4, 3.2, R.LAKE, 3); blob('lake', 134, 45.5, 7.4, 3.2, R.LAKE, 4); fill('lake', 115, 45, 12, 2, R.LAKE);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const f = t => 56 + 14 * Math.sin(Math.PI * t / 4); set(120 + i, 44 + j, 'lake', R.LAKE); deck(120 + i, 44 + j, 'red', 'y', f(j), f(j + 1), i === 0 ? 'w' : i === 2 ? 'e' : '', 'bridge-y'); }
    set(108, 45, 'moss', PARK); set(109, 45, 'moss', PARK); set(108, 46, 'moss', PARK); set(109, 46, 'moss', PARK); fill('moss', 133, 44, 3, 3, PARK); tree('pine', 108, 45); soft('toro', 109, 46); put('teahouse', 133, 44, 2, 2); soft('tree', 135, 46, 1, 1, 'sakura');
    for (let y = 41; y < 50; y++) for (let x = 99; x < 144; x++) { const q = hash(x, y, 101); if (G[I(x, y)] === K.lake) { q < .2 ? soft('lotus', x, y, 1, 1, '', { water: 1 }) : q < .28 && soft('koi', x, y, 1, 1, '', { water: 1 }); } else if (G[I(x, y)] === K.moss) { q < .22 ? tree('sakura', x, y) : q < .3 ? tree('pine', x, y) : q < .44 ? soft('hydra', x, y) : 0; } }
    for (let y = 41; y < 49; y += 2) { soft('toro', 119, y, 1, 1, 'red'); soft('toro', 123, y, 1, 1, 'red'); } put('torii', 118, 49, 7, 1, 's'); fenceGap('wall', 99, 144, 50.8, [117, 118, 119, 120, 121, 122, 123, 124, 125]);
  })();
  (() => { // Jufukuji
    const z = Z('grn', 24, 12, 6, 5, 'Jufukuji Temple', 'temple', 'temple', 'A quiet Zen temple behind a long mossy approach.');
    fill('moss', 72, 33, 18, 18, PARK); fill('f-cedar', 72, 33, 4, 9, R.WOODS); fill('f-cedar', 86, 33, 4, 11, R.WOODS); fill('stone', 80, 44, 2, 7, PARK); fill('stairs', 79, 41, 4, 3, PARK); fill('stone', 77, 40, 8, 1, PARK); put('hall', 78, 35, 6, 5, 'temple'); put('bell', 84, 41 + 3, 2, 2);
    put('gate', 79, 47, 4, 2, 'temple'); for (const x of [73, 75, 77, 84, 86, 88]) { tree(x % 4 === 1 ? 'maple' : 'cedar', x, 50 - (x % 3)); soft('hydra', x, 43); soft('hydra', x - 1, 42); } trees('maple', [78, 45], [83, 46], [76, 46], [87, 47]); trees('niwaki', [77, 40], [84, 40]); soft('toro', 79, 45); soft('toro', 82, 45); put('teahouse', 73, 46, 3, 2); fenceGap('wall', 72, 90, 50.8, [79, 80, 81, 82]);
  })();
  (() => { // Genjiyama: a cherry hill with a lookout
    const z = Z('grn', 15, 11, 7, 6, 'Genjiyama Park', 'hillpark', 'park', 'A round hill covered in cherry trees, with a winding path to the lookout on top.');
    level(54, 39, 3, 3, null, 1); const p = [[55, 50], [55, 49], [56, 49], [57, 48], [58, 48], [59, 47], [60, 46], [60, 45], [59, 44], [58, 44], [57, 43], [56, 43], [55, 42], [55, 41]]; p.forEach(([x, y], i) => { set(x, y, 'track', R.TRACK); if (i) set(x, p[i - 1][1], 'track', R.TRACK); }); fill('gravel', 54, 39, 3, 3, PARK); soft('z:gazebo', 55, 40); soft('p:bench', 54, 41); soft('p:bench', 56, 39); soft('z:trail-sign', 54, 50); soft('p:bench', 57, 47); for (const [x, y] of [[50, 47], [52, 48], [48, 44]]) soft('z:picnic-table', x, y);
  })();
  (() => { // Sasuke Inari: a tunnel of red gates
    const z = Z('grn', 8, 13, 6, 4, 'Sasuke Inari Shrine', 'shrine', 'shrine', 'Red torii gates climb the hillside to a small fox shrine in the cedars.');
    fill('f-cedar', 29, 38, 10, 13, R.WOODS); fill('gravel', 31, 38, 6, 6, PARK); fill('stairs', 33, 44, 2, 7, PARK); put('hall', 32, 38, 4, 4, 'shrine'); for (let y = 44; y < 51; y++) put('torii', 33, y, 2, 1, 's', { slope: 1 }); for (const y of [45, 47, 49]) { soft('fox', 32, y); soft('fox', 35, y); } soft('toro', 31, 43, 1, 1, 'red'); soft('toro', 36, 43, 1, 1, 'red'); soft('fox', 32, 42); soft('fox', 35, 42);
  })();
  (() => { // lakeside park
    const z = Z('grn', 57, 14, 7, 3, 'Kamakura Lake Park', 'lakepark', 'park', 'Lawns, willows and a boat dock at the foot of the mountains. Rent a swan boat.');
    for (let y = 41; y < 51; y++) for (let x = 171; x < 193; x++) if (!WATER.has(G[I(x, y)]) && H[V(x, y)] < 64) set(x, y, hash(x, y, 102) < .12 ? 'meadow' : 'lawn', PARK);
    fill('promenade', 171, 47, 21, 1, PARK); for (let y = 42; y < 51; y++) if (!WATER.has(G[I(181, y)])) fill('promenade', 181, y, 2, 1, PARK);
    for (let y = 36; y < 46; y++) if (WATER.has(G[I(181, y)])) for (const x of [181, 182]) deck(x, y, 'wood', 'y', 60, 60, x === 181 ? 'w' : 'e', 'bridge-y'); for (const x of [179, 180, 183, 184]) if (WATER.has(G[I(x, 37)])) deck(x, 37, 'wood', 'x', 60, 60, 'ns', 'bridge');
    put('boathouse', 184, 44, 3, 2, ''); put('z:bandstand', 175, 44, 2, 2); soft('z:gazebo', 189, 45); strip(172, 48, 20, 'x', ['tree|sakura', 'p:bench', 'tree|willow', 'n:flowerbed', 'lamp'], 2); strip(172, 46, 20, 'x', ['tree|willow', 'p:bench', 'hydra'], 3); soft('p:icecream', 180, 48); soft('z:picnic-table', 187, 49); soft('z:picnic-table', 176, 49); strip(171, 50, 21, 'x', ['hydra', 'n:flowerbed', 'tree|olive'], 2);
    for (const [k, x, y] of [['z:swan-boat', 178, 35], ['z:swan-boat', 185, 35], ['z:swan-boat', 174, 31], ['z:swan-boat', 191, 32], ['z:rowboat', 184, 38], ['z:rowboat', 179, 39], ['z:rowboat', 168, 27], ['z:canoe', 197, 29], ['sail', 172, 25], ['sail', 190, 23]]) soft(k, x, y, 1, 1, '', { water: 1 });
    for (let y = 16; y < 46; y++) for (let x = 148; x < 212; x++) if (G[I(x, y)] === K.lake && hash(x, y, 103) < .05 && T.lakeD(x, y) > .8) soft('lotus', x, y, 1, 1, '', { water: 1 }); // lily pads hug the shore
    level(185, 26, 2, 2, 60, 1); fill('moss', 184, 25, 5, 4, PARK); for (let y = 23; y < 31; y++) for (let x = 180; x < 192; x++) if (!WATER.has(G[I(x, y)])) set(x, y, 'moss', PARK); put('torii', 184, 28, 2, 1, 's', { slope: 1, soft: 1 }); soft('teahouse', 185, 26, 2, 2, ''); trees('pine', [183, 26], [187, 25], [188, 27], [184, 25]);
  })();
  (() => { // campground under the ridge
    const z = Z('grn', 66, 13, 4, 4, 'Tenen Campground', 'camp', 'park', 'Tents and a fire ring where the ridge trail begins.');
    fill('grass', 198, 39, 12, 12, PARK); ring('forestp', z, 1, R.WOODS); for (let y = 39; y < 51; y++) set(204, y, 'track', R.TRACK); fill('track-x', 200, 44, 9, 1, R.TRACK); put('z:camp-circle', 201, 41, 2, 2); for (const [x, y] of [[199, 42], [200, 46], [202, 46], [206, 43], [208, 43], [206, 46], [208, 46]]) soft('p:tent', x, y); soft('z:trail-sign', 205, 49); put('house', 206, 40, 3, 2, 'hill/s'); soft('z:picnic-table', 201, 48); soft('z:deer', 208, 48); trees('pine', [203, 49], [199, 49], [209, 44]);
  })();

  // ========== row A, under the hills ==========
  homes(Z('res', 8, 18, 6, 5, 'Sasuke Hillside Homes', 'houses', 'residential', 'Timber houses with deep gardens on the highest streets of town.'), 'hill', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'old' });
  homes(Z('res', 15, 18, 7, 5, 'Ogigayatsu Homes', 'houses', 'residential', 'Family homes with hedges and cherry trees below Genjiyama.'), 'garden', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'modern' });
  (() => {
    const z = Z('civ', 23, 18, 4, 5, 'Kamakura City Hall', 'townhall', 'civic', 'Town notices, lots and permits, with a fountain square in front.', 'Town land');
    fill('plaza', z.x, z.y, z.w, z.h, M); fill('lawn', z.x, z.y, z.w, 1, M); put('cityhall', 71, 55, 8, 4); strip(69, 54, 12, 'x', ['tree|ginkgo', 'hydra'], 1); trees('ginkgo', [69, 57], [80, 57], [69, 59], [80, 59]);
    put('z:grand-fountain', 74, 63, 2, 2); for (const [x, y] of [[70, 61], [78, 61], [70, 65], [78, 65]]) { fill('lawn', x, y, 2, 2, M); soft('tree', x, y, 1, 1, 'ginkgo'); soft('n:flowerbed', x + 1, y); soft('n:flowerbed', x, y + 1); soft('hydra', x + 1, y + 1); } for (const [x, y] of [[73, 62], [76, 62], [73, 66], [76, 66]]) soft('p:bench', x, y); soft('z:flag-plaza', 73, 60); soft('z:flagpole', 76, 60); strip(69, 68, 12, 'x', ['n:hedge', 'n:hedge', 'lamp', null, null, null], 1); soft('p:noticeboard', 79, 68); soft('a:pigeons', 75, 67); soft('p:bikerack', 80, 68);
  })();
  (() => {
    const z = Z('civ', 27, 18, 3, 5, 'Kamakura Library', 'library', 'civic', 'Quiet reading rooms and a garden with benches under the maples.');
    fill('lawn', z.x, z.y, z.w, z.h, M); put('library', 82, 55, 7, 3); fill('stone', 84, 58, 3, 11, M); strip(81, 54, 9, 'x', ['hydra', 'n:bush'], 1); for (let y = 59; y < 68; y += 3) { soft('p:bench', 83, y); soft('p:bench', 87, y); trees('maple', [81, y], [89, y + 1]); tree('olive', 82, y + 1); soft('hydra', 88, y); soft('hydra', 83, y + 1); } soft('z:statue', 85, 62); soft('p:bikerack', 82, 68); soft('n:flowerbed', 88, 68); fenceGap('hedge', 81, 90, 68.8, [84, 85, 86]);
  })();
  (() => { // Komachi-dori: shop street with lanterns, running north from the station to the shrine
    const z = Z('com', 32, 18, 7, 5, 'Komachi-dori Shops', 'shops', 'commercial', 'The busy lantern street between the station and the shrine: matcha, dango, kimono and crafts.');
    fill('lane', z.x, z.y, z.w, z.h, M); fill('promenade', 105, 54, 4, 15, M); fill('lawn', 96, 54, 1, 15, M); fill('lawn', 113, 54, 1, 15, M);
    shops(97, 54, 15, 3, 'e', 'cafe'); shops(102, 54, 7, 3, 'e', 'old'); shops(102, 62, 7, 3, 'e', 'old'); shops(109, 54, 7, 2, 'e', 'old', { low: 1 }); shops(109, 62, 6, 2, 'e', 'old', { low: 1 }); shops(114, 54, 15, 3, 'e', 'old');
    put('torii', 105, 68, 4, 1, 's'); for (const y of [56, 60, 64]) put('strings', 105, y, 4, 1); strip(105, 54, 14, 'y', ['banner', null, 'n:potted', null, 'p:bench', null, 'banner'], 1); strip(108, 55, 13, 'y', ['n:flowerbed', 'p:sandwich', null, 'banner'], 1); strip(100, 54, 15, 'y', ['p:cafetable', 'n:potted', 'p:sandwich', 'lamp|jp', null], 1); strip(101, 55, 14, 'y', [null, 'tree|olive', null, null], 1); strip(111, 54, 15, 'y', ['lamp|jp', 'p:cafetable', 'n:flowerbed', null], 1); strip(96, 54, 15, 'y', ['tree|olive', 'hydra', 'hydra'], 1); strip(113, 54, 15, 'y', ['hydra', 'tree|maple', 'n:bush'], 1); soft('p:vending', 104, 61); soft('p:postbox', 102, 61); soft('z:street-clock', 110, 61);
  })();
  (() => {
    const z = Z('com', 42, 18, 6, 5, 'Yukinoshita Cafés', 'cafes', 'commercial', 'Cafés and bakeries around a small green square by the shrine gate.');
    fill('promenade', z.x, z.y, z.w, z.h, M); fill('lawn', z.x, 54, z.w, 1, M); strip(126, 54, 18, 'x', ['tree|sakura', 'hydra', 'n:bush'], 1); shops(126, 55, 18, 3, 's', 'cafe'); strip(126, 58, 18, 'x', CAFE, 1); strip(127, 59, 18, 'x', ['tree|sakura', null, null, 'p:cafetable', null, null], 1);
    shops(126, 61, 8, 3, 's', 'cafe'); shops(139, 61, 5, 3, 's', 'old'); strip(126, 64, 8, 'x', CAFE, 1); strip(139, 64, 5, 'x', CAFE, 1); fill('lawn', 127, 66, 6, 2, M); fill('lawn', 139, 66, 4, 2, M); put('z:grand-fountain', 135, 63, 2, 2); for (const [x, y] of [[134, 61], [138, 61], [134, 67], [138, 67]]) { tree('sakura', x, y); } for (const [x, y] of [[134, 65], [137, 65], [136, 61]]) soft('p:bench', x, y); strip(127, 66, 6, 'x', ['tree|olive', 'hydra', 'n:flowerbed'], 1); strip(127, 67, 6, 'x', ['n:flowerbed', 'p:bench', 'hydra'], 1); strip(139, 66, 4, 'x', ['hydra', 'tree|maple'], 1); strip(126, 68, 18, 'x', ['lamp', null, null, 'n:potted', null, null], 1);
  })();
  homes(Z('res', 49, 18, 6, 5, 'Nikaido Garden Homes', 'houses', 'residential', 'Old timber houses and tile-roofed walls beside the Nameri River.'), 'old', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'garden' });
  (() => {
    const z = Z('grn', 57, 18, 6, 5, 'Jomyoji Tea Garden', 'teagarden', 'park', 'Clipped tea bushes in long rows, with a tea house beside a koi pond.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); for (let y = 54; y < 69; y++) set(180, y, 'path', PARK); for (let x = 171; x < 189; x++) set(x, 62, 'path-x', PARK); for (let y = 55; y < 62; y += 2) { fill('dirt', 172, y, 7, 1, R.FARM); put('tea', 172, y, 3, 1); put('tea', 175, y, 4, 1); } for (let y = 64; y < 68; y += 2) { put('tea', 172, y, 3, 1); put('tea', 175, y, 4, 1); } put('tea', 182, 55, 6, 1); put('tea', 182, 57, 6, 1);
    blob('lake', 185.5, 65.5, 2.7, 2, R.LAKE, 6); put('teahouse', 182, 59, 3, 2); put('teahouse', 186, 59, 2, 2); for (let y = 62; y < 69; y++) for (let x = 181; x < 189; x++) if (G[I(x, y)] === K.lake) soft(hash(x, y, 1) < .5 ? 'koi' : 'lotus', x, y, 1, 1, '', { water: 1 }); else if (G[I(x, y)] === K.moss) { const q = hash(x, y, 2); q < .3 ? tree('niwaki', x, y) : q < .5 ? soft('hydra', x, y) : q < .6 ? soft('boulder', x, y, 1, 1, 'moss') : 0; } trees('maple', [171, 54], [188, 61], [181, 68], [188, 54]); soft('toro', 181, 63); soft('toro', 179, 63); fenceGap('bamboo', 171, 189, 68.8, [180]);
  })();
  (() => {
    const z = Z('grn', 64, 18, 6, 5, 'Hokokuji Bamboo Temple', 'temple', 'temple', 'A raked stone garden inside a tall bamboo grove.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); ring('f-bamboo', z, 2, R.WOODS); fill('f-bamboo', 204, 54, 6, 8, R.WOODS); fill('stone', 198, 61, 2, 8, PARK); put('hall', 196, 56, 6, 5, 'temple'); fill('zen', 201, 63, 6, 4, PARK); for (const [x, y] of [[202, 64], [204, 65], [205, 63]]) soft('boulder', x, y, 1, 1, 'moss'); fence('bamboo', 'x', 201, 66.8, 6); fence('bamboo', 'y', 206.85, 63, 4); put('gate', 197, 66, 4, 2, 'temple/low'); put('teahouse', 194, 62, 3, 2, '', { soft: 1 }); trees('niwaki', [200, 62], [195, 65], [203, 62]); trees('maple', [202, 61], [196, 64]); soft('toro', 197, 63); soft('toro', 200, 64); strip(204, 62, 4, 'x', ['p:bench', 'hydra'], 1);
  })();

  // ========== row B, around the station ==========
  (() => {
    const z = Z('grn', 8, 24, 6, 5, 'Great Buddha of Kamakura', 'temple', 'temple', 'The great bronze Buddha of Kotoku-in, sitting in the open air since the old hall washed away.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); ring('f-maple', z, 1, R.WOODS); fill('f-cedar', 25, 72, 16, 2, R.WOODS); fill('stone', 29, 75, 8, 6, PARK); fill('stone', 32, 81, 2, 6, PARK); put('buddha', 31, 75, 4, 4); strip(29, 80, 8, 'x', ['toro', null, null, null, null, null, null, 'toro'], 1); soft('n:potted', 31, 79); soft('n:potted', 34, 79); put('gate', 31, 83, 4, 2, 'temple'); put('hall', 37, 76, 4, 4, 'brown', { soft: 1 }); put('kura', 26, 76, 2, 2); put('teahouse', 26, 81, 3, 2); trees('pine', [29, 82], [36, 82], [27, 79], [38, 81]); trees('niwaki', [30, 81], [35, 81]); trees('sakura', [26, 84], [28, 84], [37, 84], [39, 84]); for (let x = 26; x < 41; x += 2) soft('hydra', x, 85); soft('p:bench', 36, 80); fenceGap('wall', 24, 42, 86.8, [31, 32, 33, 34]);
  })();
  (() => {
    const z = Z('civ', 15, 24, 7, 5, 'Onari Elementary School', 'school', 'school', 'Red-roofed school with a running track and a big playing field.');
    fill('lawn', z.x, z.y, z.w, z.h, M); fill('plaza', 45, 76, 21, 1, M); put('school', 47, 73, 12, 3); strip(45, 72, 21, 'x', ['tree|sakura', 'hydra', 'n:bush'], 1); for (let y = 78; y < 86; y++) for (let x = 46; x < 60; x++) { const d = Math.min(x - 46, 59 - x, y - 78, 85 - y); if ((x === 46 || x === 59) && (y === 78 || y === 85)) continue; set(x, y, d === 0 ? (y === 78 || y === 85 ? 'track-x' : 'track') : 'pitch', M); }
    put('z:bleachers', 61, 78, 2, 1); put('z:climbing-frame', 62, 81); soft('p:swing', 64, 81); soft('p:slide', 62, 83); soft('z:sandbox', 64, 83); soft('z:seesaw', 63, 85); put('z:school-bus', 61, 76, 2, 1); soft('z:flagpole', 60, 75); soft('z:basketball-court', 62, 73, 2, 1); strip(65, 72, 15, 'y', ['tree|ginkgo', 'hydra'], 2); strip(45, 78, 9, 'y', ['tree|sakura', null], 1); fenceGap('rail', 45, 66, 86.8, [60, 61]); soft('p:goal', 47, 81);
  })();
  (() => {
    const z = Z('com', 23, 24, 7, 5, 'Onari-dori Cafés', 'market', 'commercial', 'Coffee, curry and second-hand records on the quiet side of the tracks.');
    fill('lane', z.x, z.y, z.w, z.h, M); fill('lawn', 69, 72, 21, 1, M); strip(69, 72, 21, 'x', ['hydra', 'tree|olive', 'n:bush'], 1); shops(69, 73, 21, 3, 's', 'cafe'); fill('promenade', 69, 76, 21, 3, M); strip(69, 76, 21, 'x', CAFE, 1); strip(70, 78, 20, 'x', ['tree|olive', null, 'n:flowerbed', null, 'p:bench', null], 1); shops(69, 79, 8, 2, 's', 'old', { low: 1 }); shops(81, 79, 9, 2, 's', 'cafe', { low: 1 }); fill('promenade', 69, 81, 21, 2, M); strip(69, 81, 8, 'x', CAFE, 1); strip(81, 81, 9, 'x', CAFE, 1); for (const y of [79]) { soft('tree', 77, y, 1, 1, 'maple'); soft('tree', 80, y, 1, 1, 'maple'); soft('p:bench', 78, y); } shops(69, 84, 21, 2, 's', 'cafe', { low: 1 }); strip(69, 86, 21, 'x', ['n:potted', null, 'p:bikerack', null, 'banner', null], 1); strip(69, 83, 21, 'x', ['hydra', 'n:bush', 'tree|olive', null], 1);
  })();
  (() => {
    const z = Z('inf', 32, 24, 4, 5, 'Kamakura Station', 'trainstation', 'infrastructure', 'JR Yokosuka Line and the little green Enoden meet under the clock gable.');
    fill('plaza', 96, 72, 21, 15, M); fill('stone', 97, 72, 1, 15, M); put('platform', 96, 73, 1, 13, 'y'); put('station', 98, 75, 4, 7); fill('stone', 103, 75, 2, 7, M); strip(98, 73, 5, 'x', ['p:vending', 'p:ticket', 'n:potted', 'p:atm'], 1); strip(98, 83, 5, 'x', ['p:bikerack', 'p:bike', 'p:bikerack', 'n:flowerbed'], 1); strip(98, 85, 8, 'x', ['tree|ginkgo', 'hydra'], 1); strip(98, 72, 8, 'x', ['tree|ginkgo', 'hydra'], 1);
    const q = Z('com', 36, 24, 3, 5, 'Station Square Shops', 'shops', 'commercial', 'Bento counters, bakeries and bookshops facing the bus loop.');
    fill('tarmac', 104, 76, 7, 1, M); fill('tarmac', 104, 81, 7, 1, M); fill('tarmac', 104, 76, 1, 6, M); fill('tarmac', 110, 76, 1, 6, M); fill('lawn', 105, 77, 5, 4, M); put('great', 107, 78, 2, 2, 'sakura'); strip(105, 77, 5, 'x', ['n:flowerbed', 'hydra'], 1); strip(105, 80, 5, 'x', ['hydra', 'n:flowerbed'], 1); soft('z:street-clock', 105, 79); put('car', 106, 76, 2, 1, 'bus/x'); put('car', 107, 81, 1, 1, 'car/x'); put('car', 109, 81, 1, 1, 'car/x'); soft('p:busstop', 106, 75); soft('p:busstop', 109, 75);
    shops(106, 72, 6, 2, 's', 'cafe'); shops(114, 72, 15, 3, 'e', ['bento', 'books', 'bakery', 'flowers', 'senbei', 'coffee']); strip(106, 74, 7, 'x', ['n:potted', 'p:sandwich'], 2); strip(113, 72, 15, 'y', ['tree|olive', 'hydra', 'n:bush'], 1); strip(106, 83, 7, 'x', ['p:cafetable', 'n:potted'], 1); shops(106, 84, 6, 2, 's', 'old', { low: 1 }); strip(106, 86, 8, 'x', ['banner', null, 'n:potted', null], 1); strip(111, 75, 9, 'y', ['lamp', 'p:bench', null], 1); soft('a:pigeons', 103, 82);
  })();
  (() => {
    const z = Z('com', 42, 24, 6, 5, 'Wakamiya Oji Shops', 'shops', 'commercial', 'Lacquer, kimono and sweets in old merchant houses on the cherry avenue.');
    fill('stone', z.x, z.y, z.w, z.h, M); fill('lawn', 126, 72, 18, 1, M); strip(126, 72, 18, 'x', ['hydra', 'tree|maple', 'n:bush'], 1); shops(126, 73, 13, 3, 's', 'old', { sizes: [3, 3, 4] }); put('kura', 139, 73, 2, 2); put('kura', 141, 73, 2, 2); strip(126, 76, 18, 'x', ['banner', 'n:potted', 'p:bench', 'n:flowerbed', 'toro', 'n:potted'], 1); fill('lane', 126, 77, 18, 2, M); strip(127, 78, 17, 'x', ['lamp|jp', null, null, null, 'tree|niwaki', null], 1);
    shops(126, 79, 6, 2, 's', 'old', { low: 1 }); shops(136, 79, 8, 2, 's', 'old', { low: 1 }); fill('moss', 132, 79, 4, 4, PARK); blob('lake', 134, 81, 1.5, 1.3, R.LAKE, 2); trees('niwaki', [132, 79], [135, 79]); soft('toro', 132, 82); soft('hydra', 135, 82); for (let y = 79; y < 83; y++) for (let x = 132; x < 136; x++) if (G[I(x, y)] === K.lake) soft('koi', x, y, 1, 1, '', { water: 1 }); strip(126, 81, 6, 'x', CAFE, 1); strip(136, 81, 8, 'x', CAFE, 1); shops(126, 84, 18, 2, 's', 'old', { low: 1 }); strip(126, 83, 18, 'x', ['hydra', 'n:bush', 'hydra', 'tree|maple'], 1); strip(126, 86, 18, 'x', ['banner', null, 'n:potted', null, 'toro', null], 1);
  })();
  homes(Z('res', 49, 24, 6, 5, 'Omachi Old Town', 'houses', 'residential', 'Lattice fronts and narrow lanes, a neighbourhood that has hardly changed.'), 'old', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'old', sizes: [3, 4, 4, 5] });
  homes(Z('res', 57, 24, 6, 5, 'Nameri Riverside Homes', 'houses', 'residential', 'Bright family houses along the riverside walk.'), 'garden', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'modern' });
  (() => {
    const z = Z('grn', 64, 24, 6, 5, 'Myohonji Temple', 'temple', 'temple', 'A wide wooden hall among the reddest maples in town.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); ring('f-maple', z, 2, R.WOODS); fill('f-maple', 204, 72, 6, 8, R.WOODS); fill('stone', 199, 79, 2, 8, PARK); put('hall', 196, 73, 7, 6, 'brown/big'); fill('gravel', 195, 79, 9, 2, PARK); fill('stone', 199, 79, 2, 8, PARK); put('gate', 198, 83, 4, 2, 'temple'); put('bell', 203, 81, 2, 2); put('kura', 194, 81, 2, 2); trees('maple', [196, 82], [202, 80], [197, 80], [205, 83], [206, 81]); trees('niwaki', [195, 80], [203, 80]); for (const x of [194, 196, 203, 205]) soft('hydra', x, 84); soft('toro', 198, 81); soft('toro', 201, 81); fenceGap('wall', 192, 210, 86.8, [198, 199, 200, 201]);
  })();

  // ========== row C ==========
  (() => {
    const z = Z('grn', 8, 30, 6, 5, 'Hase-dera Temple', 'temple', 'temple', 'Hydrangea paths, a red pagoda and a wide view over the bay.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); fill('f-cedar', 24, 90, 18, 2, R.WOODS); fill('f-maple', 24, 92, 2, 10, R.WOODS); put('pagoda', 37, 93, 3, 3, 'red/3'); put('hall', 28, 93, 7, 5, 'temple'); fill('gravel', 27, 98, 14, 2, PARK); fill('stone', 31, 98, 2, 7, PARK); put('gate', 30, 102, 4, 2, 'temple/low'); blob('lake', 37.5, 102, 2.6, 1.7, R.LAKE, 7); for (let y = 100; y < 105; y++) for (let x = 24; x < 42; x++) { const k = G[I(x, y)], q = hash(x, y, 4); if (k === K.lake) soft(q < .5 ? 'koi' : 'lotus', x, y, 1, 1, '', { water: 1 }); else if (k === K.moss) q < .68 ? soft('hydra', x, y) : q < .84 && tree(q < .76 ? 'niwaki' : 'maple', x, y); } for (let y = 93; y < 98; y++) for (const x of [26, 27, 35, 36, 40, 41]) hash(x, y, 6) < .7 ? soft('hydra', x, y) : tree('maple', x, y); soft('toro', 30, 99); soft('toro', 33, 99); soft('p:bench', 39, 98); soft('p:bench', 35, 98); fenceGap('wall', 24, 42, 104.8, [30, 31, 32, 33]);
  })();
  homes(Z('res', 15, 30, 7, 5, 'Hase Garden Houses', 'houses', 'residential', 'Hedges, clotheslines and vegetable beds a short walk from the Great Buddha.'), 'garden', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'hill' });
  (() => {
    const z = Z('civ', 23, 30, 4, 5, 'Kamakura Central Hospital', 'hospital', 'hospital', 'The town hospital, with a helipad and a healing garden.');
    fill('lawn', z.x, z.y, z.w, z.h, M); put('block', 70, 91, 7, 3, 'white/s/5'); put('b:hospital', 77, 91, 3, 2); fill('tarmac', 69, 94, 12, 2, M); put('z:ambulance', 77, 94, 2, 1); put('z:ambulance-bay', 70, 94, 2, 1); fill('plaza', 74, 96, 2, 9, M); put('z:helipad', 78, 98, 2, 2); soft('z:hospital-sign', 76, 96); for (const [x, y] of [[70, 98], [72, 100], [70, 102], [78, 102]]) soft('z:recovery-garden', x, y); trees('sakura', [71, 97], [73, 97], [71, 103], [73, 102], [76, 100], [77, 104], [80, 104]); trees('olive', [69, 90], [73, 90], [77, 90], [80, 90]); soft('p:bench', 73, 99); soft('p:bench', 76, 102); strip(69, 104, 12, 'x', ['hydra', 'n:flowerbed'], 2); strip(69, 99, 5, 'y', ['hydra'], 2);
  })();
  homes(Z('res', 27, 30, 3, 5, 'Wadazuka Row Houses', 'rowhouses', 'residential', 'Small houses side by side next to the tracks.'), 'old', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 1, 0]], { alt: 'garden', sizes: [3, 3], pocket: -1 });
  (() => {
    const z = Z('com', 32, 31, 7, 4, 'Yuigahama Market', 'market', 'commercial', 'Kamakura vegetables, fish and flowers under a glass roof.');
    fill('plaza', z.x, z.y, z.w, z.h, M); strip(96, 93, 21, 'x', ['tree|olive', 'hydra', 'n:bush'], 1); put('market', 98, 94, 10, 4); put('market', 110, 94, 6, 4); for (let x = 97; x < 116; x += 3) put('z:market-tent', x, 100, 2, 1, '', { soft: 1 }); strip(99, 100, 18, 'x', ['p:fruitstand'], 3); strip(97, 102, 19, 'x', ['p:fruitstand', 'n:flowerbed', 'p:crate', 'n:potted', 'z:farm-stand', 'n:flowerbed'], 2); strip(96, 104, 21, 'x', ['tree|ginkgo', null, 'p:bench', null, 'lamp', null], 1); soft('z:pumpkins', 109, 99); soft('p:foodtruck', 109, 98 + 4, 1, 1);
  })();
  (() => {
    const p = Z('civ', 42, 31, 2, 4, 'Police Station', 'police', 'civic', 'Friendly officers, lost-and-found and patrol bikes.'), q = Z('civ', 44, 31, 2, 4, 'Post Office', 'postoffice', 'civic', 'Letters and parcels for every lane in town.'), f = Z('civ', 46, 31, 2, 4, 'Fire Station', 'firestation', 'civic', 'Two engines, ready for the whole valley.');
    fill('plaza', 126, 93, 18, 12, M); fill('lawn', 126, 93, 18, 2, M); strip(126, 93, 18, 'x', ['tree|ginkgo', 'hydra'], 1); put('b:police', 128, 96, 2, 2); put('b:postoffice', 134, 96, 2, 2); put('b:firestation', 139, 96, 3, 2); fill('tarmac', 138, 98, 6, 4, M); put('z:fire-engine', 139, 99, 2, 1); put('z:fire-engine', 141, 101, 2, 1); fill('tarmac', 126, 99, 5, 2, M); put('car', 127, 99, 1, 1, 'car/x'); put('car', 129, 99, 1, 1, 'car/x'); soft('z:police-box', 127, 102); soft('p:postbox', 133, 99); soft('p:postbox', 136, 99); for (const x of [131, 137]) for (let y = 95; y < 105; y++) { set(x, y, 'lawn', M); y % 2 ? tree('olive', x, y) : soft('hydra', x, y); } fill('lawn', 132, 101, 5, 3, M); soft('z:statue', 134, 102); soft('p:bench', 133, 103); soft('p:bench', 135, 103); soft('n:flowerbed', 133, 101); soft('n:flowerbed', 135, 101); soft('tree', 132, 102, 1, 1, 'sakura'); soft('tree', 136, 102, 1, 1, 'sakura'); strip(126, 104, 18, 'x', ['lamp', null, null, 'n:flowerbed', null, null], 1);
  })();
  (() => {
    const z = Z('res', 49, 31, 6, 4, 'Omachi Apartments', 'apartments', 'residential', 'Balconies over a shared garden, minutes from the river.');
    fill('lawn', z.x, z.y, z.w, z.h, M); strip(147, 93, 18, 'x', ['tree|olive', 'hydra', 'n:bush'], 1); put('block', 148, 94, 4, 3, 'peach/s/4'); put('block', 154, 94, 4, 3, 'mint/s/5'); put('block', 160, 94, 4, 3, 'sky/s/4'); fill('lane', 147, 97, 18, 1, M); put('block', 148, 100, 3, 3, 'cream/s/3'); put('block', 161, 100, 3, 3, 'brick/s/3'); fill('lane', 147, 103, 18, 1, M); fill('gravel', 152, 98, 8, 5, PARK); fill('lawn', 154, 99, 4, 3, PARK); put('great', 155, 99, 2, 2, 'oak'); soft('p:swing', 153, 99); soft('p:slide', 153, 101); soft('z:sandbox', 158, 101); soft('p:bench', 158, 99); trees('sakura', [152, 94], [153, 95], [158, 95], [159, 94], [151, 99], [160, 99], [152, 102], [159, 102]); strip(147, 98, 5, 'x', ['car|car/y', 'car|car/y'], 2); strip(161, 98, 4, 'x', ['car|car/y'], 2); strip(147, 104, 18, 'x', ['hydra', 'n:flowerbed', 'tree|olive'], 2);
  })();
  homes(Z('res', 57, 31, 3, 4, 'East Ridge Cottages', 'cottages', 'residential', 'A handful of cottages where the rice fields begin.'), 'hill', [[1, 2, 1, 2], [1, 3, 2, 0]], { alt: 'garden', pocket: -1, sizes: [4, 5] });
  // ---- lots the town keeps free for newcomers
  function lot(lx, ly, lw, lh, label, use, owner) {
    const z = Z('emp', lx, ly, lw, lh, label, null, 'forsale', use, owner || 'For sale'); for (let y = z.y; y < z.y1; y++) for (let x = z.x; x < z.x1; x++) set(x, y, hash(x, y, 7) < .3 ? 'meadow' : 'grass', M); fenceGap('rail', z.x, z.x1, z.y1 - .17, [z.x + (z.w >> 1), z.x + (z.w >> 1) - 1]); fence('rail', 'x', z.x, z.y + .05, z.w); fence('rail', 'y', z.x + .02, z.y, z.h); fence('rail', 'y', z.x1 - .15, z.y, z.h); soft('p:forsale', z.x + (z.w >> 1) + 1, z.y1 - 1); soft('z:survey-stakes', z.x + (z.w >> 1), z.y + (z.h >> 1) - 1); trees('oak', [z.x + 1, z.y + 1]); trees('sakura', [z.x1 - 2, z.y + 1]);
  }
  lot(60, 31, 3, 4, 'Riverside Lot', 'An open plot by the river, ready for a newcomer.');
  (() => {
    const z = Z('grn', 64, 31, 6, 4, 'Zaimokuza Rice Fields', 'farm', 'farmland', 'Flooded paddies and vegetable rows between the town and the eastern hills.');
    fill('paddy', z.x, z.y, z.w, z.h, R.FARM); for (let y = z.y; y < z.y1; y++) for (const x of [192, 198, 204, 209]) set(x, y, 'track', R.FARM); for (let x = z.x; x < z.x1; x++) for (const y of [93, 97, 101, 104]) set(x, y, 'track-x', R.FARM); fill('farmland', 205, 98, 4, 3, R.FARM); fill('wheat', 205, 94, 4, 3, R.FARM); fill('grass', 193, 94, 5, 3, R.FARM); put('house', 194, 94, 3, 2, 'old/s'); tree('maple', 193, 94); soft('hydra', 193, 95); soft('p:haybale', 197, 96); soft('p:scarecrow', 201, 99); soft('p:scarecrow', 195, 102); soft('z:heron', 200, 95); soft('z:tractor', 204, 99); soft('z:sunflowers', 205, 102); soft('z:sunflowers', 206, 102); soft('z:sunflowers', 207, 102); soft('z:sunflowers', 208, 102);
  })();

  // ========== row D, down to the sea ==========
  homes(Z('res', 8, 37, 6, 4, 'Inamuragasaki Cape Houses', 'houses', 'residential', 'White houses at the western cape, with the surf below.'), 'sea', [[1, 2, 2, 1], [1, 3, 2, 0]], { alt: 'garden' });
  lot(8, 41, 3, 2, 'Cape Lot West', 'Open plot near the cape.'); lot(11, 41, 3, 2, 'Cape Lot East', 'Open plot near the cape.');
  const halt = (lx, name, use) => { const z = Z('inf', lx, 37, 3, 2, name, 'trainstation', 'infrastructure', use); fill('plaza', z.x, z.y, z.w, z.h, M); put('platform', z.x + 1, z.y, 7, 1, 'x/eno'); put('halt', z.x + 3, z.y + 2, 3, 2); soft('p:bikerack', z.x + 1, z.y + 3); soft('p:vending', z.x + 6, z.y + 3); soft('p:bench', z.x + 7, z.y + 3); tree('sakura', z.x, z.y + 2); tree('sakura', z.x + 8, z.y + 2); strip(z.x, z.y + 5, 9, 'x', ['hydra', 'n:flowerbed', 'hydra', null, null], 1); soft('lamp', z.x + 2, z.y + 4); };
  halt(15, 'Hase Station', 'Enoden stop for the Great Buddha and Hase-dera.'); lot(18, 37, 4, 2, 'Hase Lot', 'Open plot beside the Enoden line.');
  homes(Z('res', 15, 39, 7, 4, 'Yuigahama Cottages', 'cottages', 'residential', 'Beach cottages with picket fences and palms.'), 'sea', [[1, 2, 2, 1], [1, 3, 2, 0]], { alt: 'garden' });
  halt(23, 'Yuigahama Station', 'Enoden stop two minutes from the sand.'); lot(26, 37, 4, 2, 'Town Green Lot', 'Land the town keeps for a future project.', 'Town land');
  (() => {
    const z = Z('grn', 23, 39, 7, 4, 'Yuigahama Beach Park', 'beachpark', 'park', 'Play lawn, fountain garden and skate bowl behind the beach.', 'Town land');
    fill('lawn', z.x, z.y, z.w, z.h, PARK); fill('promenade', 79, 117, 2, 12, PARK); fill('promenade', 69, 122, 21, 2, PARK); fill('plaza', 77, 120, 6, 6, PARK); put('z:grand-fountain', 79, 122, 2, 2); for (const [x, y] of [[77, 120], [82, 120], [77, 125], [82, 125]]) soft('z:topiary', x, y); for (const [x, y] of [[78, 121], [81, 121], [78, 124], [81, 124]]) soft('p:bench', x, y); put('z:bandstand', 72, 118, 2, 2); fill('sandp', 85, 118, 4, 3, PARK); soft('z:climbing-frame', 86, 118); soft('p:swing', 88, 118); soft('p:slide', 85, 120); soft('z:seesaw', 88, 120); strip(69, 117, 9, 'x', ['tree|sakura', 'hydra', null], 1); strip(82, 117, 8, 'x', ['tree|sakura', null, 'hydra'], 1); strip(69, 121, 8, 'x', ['n:flowerbed', 'hydra', 'lamp', 'hydra'], 1); strip(69, 124, 8, 'x', ['hydra', 'n:flowerbed'], 1); strip(83, 124, 7, 'x', ['n:flowerbed', 'hydra'], 1); for (const [x, y] of [[70, 126], [73, 126], [84, 126], [87, 126]]) soft('z:picnic-table', x, y); strip(69, 128, 10, 'x', ['tree|palm', 'hydra', null], 1); strip(81, 128, 9, 'x', ['tree|palm', 'hydra', null], 1); trees('olive', [75, 126], [71, 125 + 2], [86, 127], [89, 126], [69, 119], [75, 119]); soft('p:icecream', 78, 127);
  })();
  (() => {
    const z = Z('res', 32, 36, 7, 4, 'Bayview Apartments', 'apartments', 'residential', 'Seaside apartments with balconies facing the bay.');
    fill('lawn', z.x, z.y, z.w, z.h, M); strip(96, 108, 21, 'x', ['tree|olive', 'hydra', 'hydra'], 1); put('block', 97, 109, 5, 3, 'white/s/5'); put('block', 104, 109, 5, 3, 'sky/s/6'); put('block', 111, 109, 5, 3, 'peach/s/5'); fill('lane', 96, 112, 21, 1, M); fill('gravel', 96, 113, 21, 1, M); strip(97, 113, 20, 'x', ['car|car/y', 'car|car/y', null, 'tree|olive', 'car|car/y', null], 1); for (const x of [96, 103, 110]) { const w = x === 110 ? 6 : 6; fill('lawn', x, 114, w, 5, PARK); } put('block', 97, 115, 3, 3, 'cream/s/3'); put('block', 112, 115, 4, 3, 'mint/s/3'); fill('stone', 102, 114, 8, 5, PARK); blob('lake', 106, 116.5, 2.6, 1.6, R.LAKE, 9); for (const [x, y] of [[102, 114], [109, 114], [102, 118], [109, 118]]) tree('palm', x, y); soft('p:deckchair', 103, 118); soft('p:deckchair', 105, 118); soft('p:deckchair', 107, 118); soft('parasol', 104, 118); soft('parasol', 108, 118); trees('sakura', [101, 116], [110, 116], [96, 116], [116, 116]); fill('lane', 96, 119, 21, 1, M);
    const q = Z('com', 32, 40, 7, 3, 'Yuigahama Beach Hotel', 'hotel', 'commercial', 'The big white hotel on the beach road, with a palm court and a pool.');
    fill('stone', q.x, q.y, q.w, q.h, M); put('block', 98, 121, 11, 3, 'white/s/5/hotel'); fill('lawn', 96, 120, 21, 1, M); strip(96, 120, 21, 'x', ['hydra', 'tree|olive'], 1); fill('lake', 99, 126, 6, 2, R.LAKE); strip(98, 125, 9, 'x', ['parasol', 'p:deckchair'], 1); strip(98, 128, 19, 'x', ['tree|palm', 'n:flowerbed', null], 1); put('z:gazebo', 110, 125); fill('lawn', 111, 121, 6, 7, M); put('teahouse', 112, 122, 3, 2); trees('palm', [111, 121], [116, 121], [111, 126], [116, 126], [97, 124], [109, 124]); strip(112, 126, 4, 'x', ['hydra', 'n:flowerbed'], 1); soft('p:bench', 108, 127); soft('p:bench', 110, 127);
  })();
  (() => {
    const z = Z('com', 42, 36, 6, 7, 'Surf Street', 'shops', 'commercial', 'Surf shops, burgers, poke and gelato on the way to the water.');
    fill('promenade', z.x, z.y, z.w, z.h, M); fill('lawn', 126, 108, 18, 1, M); strip(126, 108, 18, 'x', ['tree|palm', 'hydra', 'n:bush'], 1); shops(126, 109, 18, 3, 's', 'sea'); strip(126, 112, 18, 'x', ['z:surf-rack', 'n:potted', 'p:cafetable', 'p:sandwich', 'banner', 'p:cafetable'], 1); strip(128, 114, 16, 'x', ['tree|palm', null, null, 'p:bench', null, null], 1); shops(126, 115, 7, 2, 's', 'sea', { low: 1 }); shops(137, 115, 7, 2, 's', 'sea', { low: 1 }); strip(126, 117, 7, 'x', ['p:cafetable', 'z:surf-rack'], 1); strip(137, 117, 7, 'x', ['z:surf-rack', 'p:cafetable'], 1);
    fill('sandp', 133, 115, 4, 4, PARK); soft('z:tiki-bar', 134, 116); trees('palm', [133, 115], [136, 115], [133, 118], [136, 118]); shops(126, 121, 18, 3, 's', 'sea'); strip(126, 120, 18, 'x', ['hydra', 'tree|palm', 'n:bush'], 1); strip(126, 124, 18, 'x', ['p:cafetable', 'n:potted', 'z:surf-rack', 'p:sandwich', 'p:cafetable', 'n:flowerbed'], 1); fill('lawn', 126, 126, 18, 2, M); strip(126, 126, 18, 'x', ['tree|palm', 'n:flowerbed', 'hydra', 'p:bench'], 1); strip(126, 127, 18, 'x', [null, 'hydra', null, 'hydra'], 1); soft('p:icecream', 130, 128); soft('p:bikerack', 138, 128); soft('p:scooter', 134, 128); soft('p:scooter', 135, 128);
  })();
  homes(Z('res', 49, 36, 6, 7, 'Zaimokuza Seaside Villas', 'villa', 'residential', 'Villas with blue roofs and palms, two streets from the surf.'), 'sea', [[1, 2, 1, 1], [1, 2, 1, 1], [1, 2, 1, 1], [1, 3, 2, 0]], { alt: 'modern', sizes: [4, 5, 5] });
  (() => {
    const z = Z('grn', 57, 36, 6, 4, 'Komyoji Temple', 'temple', 'temple', 'A broad temple near the beach, loved for its lotus pond.');
    fill('moss', z.x, z.y, z.w, z.h, PARK); fill('f-cedar', 171, 108, 18, 1, R.WOODS); put('hall', 174, 109, 7, 5, 'temple/big'); fill('gravel', 173, 114, 9, 2, PARK); fill('stone', 177, 114, 2, 6, PARK); put('gate', 176, 117, 4, 2, 'temple'); blob('lake', 185.5, 112.5, 2.8, 2.6, R.LAKE, 11); put('pagoda', 183, 116, 3, 3, 'w/3'); put('bell', 172, 116, 2, 2); for (let y = 109; y < 120; y++) for (let x = 171; x < 189; x++) { const k = G[I(x, y)], q = hash(x, y, 12); if (k === K.lake) q < .7 && soft('lotus', x, y, 1, 1, '', { water: 1 }); else if (k === K.moss) q < .16 ? tree('pine', x, y) : q < .3 ? tree('niwaki', x, y) : q < .46 ? soft('hydra', x, y) : 0; } soft('toro', 176, 115); soft('toro', 179, 115); fenceGap('wall', 171, 189, 119.8, [176, 177, 178, 179]);
  })();
  homes(Z('res', 57, 40, 6, 3, 'South Beach Houses', 'houses', 'residential', 'A single friendly lane behind the beach road.'), 'sea', [[0, 2, 1, 1], [1, 2, 2, 0]], { alt: 'garden', pocket: -1 });
  (() => {
    const z = Z('ind', 64, 36, 6, 2, 'Harbor Boatyard', 'boatyard', 'industrial', 'Hulls, nets and fresh paint.'); fill('gravel', z.x, z.y, z.w, z.h, M); put('b:warehouse', 193, 109, 3, 2); put('b:warehouse', 197, 109, 3, 2); put('z:workshop', 202, 109, 2, 2); put('fisher', 205, 110, 2, 1, '', { any: 1 }); strip(193, 112, 16, 'x', ['p:crate', 'p:barrel', 'z:net-rack', null, 'z:crate-stack'], 1); strip(192, 108, 18, 'x', ['tree|pine', 'hydra'], 2);
    const q = Z('com', 64, 38, 6, 5, 'Harbor Fish Market', 'market', 'commercial', 'Whitebait and squid straight off the boats, grilled while you wait.'); fill('plaza', q.x, q.y, q.w, q.h, M); put('market', 194, 115, 10, 4); put('z:seafood-shack', 206, 116, 2, 2); strip(193, 120, 16, 'x', ['z:market-tent|', null, 'p:barrel', 'p:crate'], 1, { off: 1 }); shops(193, 122, 7, 2, 's', ['sushi', 'poke', 'bento'], { low: 1 }); shops(202, 122, 7, 2, 's', ['sushi', 'curry', 'senbei'], { low: 1 }); strip(193, 124, 16, 'x', CAFE, 1); fill('lawn', 192, 126, 18, 2, M); strip(192, 126, 18, 'x', ['tree|palm', 'hydra', 'n:flowerbed'], 1); strip(192, 128, 18, 'x', ['lamp', null, 'p:bench', null], 2); trees('pine', [192, 115], [209, 119], [205, 119]);
  })();

  for (let y = 111; y < 129; y++) { set(94, y, 'path', PARK); set(93, y, 'lawn', PARK); set(95, y, 'lawn', PARK); y % 3 === 0 ? (tree('sakura', 93, y), soft('hydra', 95, y)) : y % 3 === 1 ? (soft('hydra', 93, y), tree('sakura', 95, y)) : y % 2 && soft('p:bench', 93, y); } // green walk from the Enoden to the sea

  // ========== coast ==========
  for (let x = 45; x < 210; x++) if (!WATER.has(G[I(x, 132)]) && !deckAt.has(I(x, 132))) set(x, 132, 'promenade', R.TRACK);
  (() => { // working harbor: quay wall, two piers and the fishing fleet
    const z = Z('inf', 64, 44, 6, 7, 'Zaimokuza Harbor', 'harbor', 'infrastructure', 'Fishing boats tie up here at dawn. Take the long pier for the best view of the bay.');
    for (let y = 132; y <= 146; y++) for (let x = 190; x <= 212; x++) { H[V(x, y)] = y <= 144 ? (x < 192 ? Math.max(H[V(x, y)], 4) : 8) : 0; } for (let y = 133; y < 145; y++) for (let x = 192; x < 210; x++) set(x, y, y === 144 ? 'wall' : y > 141 ? 'stone' : 'tarmac', y === 144 ? R.BEACH : M); for (let y = 145; y < 160; y++) for (let x = 190; x < 213; x++) if (!WATER.has(G[I(x, y)])) { set(x, y, 'shallow', R.SEA); } for (let y = 145; y <= 160; y++) for (let x = 190; x <= 213; x++) H[V(x, y)] = 0; for (let y = 133; y < 144; y++) { set(191, y, 'wall', R.BEACH); }
    for (const x0 of [195, 203]) for (let y = 144; y < (x0 === 203 ? 160 : 156); y++) for (const x of [x0, x0 + 1]) deck(x, y, 'wood', 'y', 10, 10, x === x0 ? 'w' : 'e', 'bridge-y'); for (let x = 205; x < 209; x++) for (const y of [158, 159]) deck(x, y, 'wood', 'x', 10, 10, y === 158 ? 'n' : 's' + (x === 208 ? 'e' : ''), 'bridge');
    for (const [x, y] of [[193, 147], [193, 150], [197, 146], [197, 149], [197, 152], [201, 148], [201, 151], [205, 147], [205, 150], [205, 153]]) soft('fisher', x, y, 2, 1, '', { water: 1 }); put('b:warehouse', 193, 134, 3, 2); put('b:warehouse', 197, 134, 3, 2); soft('z:harbor-crane', 201, 141); soft('z:harbor-crane', 207, 141); put('z:containers', 203, 135, 2, 1); put('z:containers', 206, 135, 2, 1); put('z:containers', 203, 137, 2, 1); soft('z:forklift', 206, 138); strip(193, 138, 8, 'x', ['p:crate', 'z:crate-stack', 'p:barrel', null], 1); strip(193, 142, 16, 'x', ['z:net-rack', null, 'p:barrel', null, 'lamp', null], 1); strip(192, 133, 18, 'x', ['lamp', null, null, null, null], 1);
  })();
  for (let y = 132; y < 142; y++) for (let x = 24; x < 46; x++) if (REG[I(x, y)] === M) { const q = hash(x, y, 17); q < .42 ? tree('pine', x, y) : q < .56 && soft('hydra', x, y); } // windbreak pines behind the cape beach
  (() => { // two beaches
    const a = Z('grn', 23, 44, 16, 3, 'Yuigahama Beach', 'beach', 'beach', 'Wide sand, beach houses and swimmers all summer.'), b = Z('grn', 42, 44, 12, 3, 'Zaimokuza Beach', 'beach', 'beach', 'The quiet end of the bay, full of windsurfers.');
    for (const [x0, n] of [[70, 5], [100, 4], [128, 4], [148, 3]]) for (let i = 0; i < n; i++) put('beachhouse', x0 + i * 3, 134, 3, 2, '', { soft: 1, slope: 1 });
    for (let x = 46; x < 190; x += 5) { x % 2 ? tree('palm', x, 132) : soft('lamp', x, 132); if (hash(x, 1, 1) < .4) soft('p:bench', x + 2, 132); }
    for (let x = 48; x < 186; x++) for (let y = 137; y < 143; y++) { if (x > 117 && x < 125) continue; const bay = Math.floor((x - 48) / 12), k = (x - 48) % 12; if (k > 8 || y > coastY(x) - 3) continue; if (y % 2 === 1 && k % 2 === 0) soft('parasol', x, y); else if (y % 2 === 1 && k % 2 === 1 && hash(x, y, 13) < .7) soft('p:deckchair', x, y); } // tidy blocks of parasols with walkways between
    for (const x of [58, 94, 130, 154]) soft('p:lifeguard', x, 141); for (const [x, y] of [[82, 142], [106, 142], [140, 141], [57, 143]]) soft('z:sandcastle', x, y); for (const x of [69, 99, 127, 147]) { soft('z:surf-rack', x, 136); soft('banner', x, 134); } soft('a:crab', 112, 143); put('torii', 118, 136, 7, 1, 's/stone', { slope: 1 }); fill('stone', 120, 132, 3, 10, R.TRACK);
    for (let i = 0; i < 44; i++) { const x = 40 + Math.floor(hash(i, 1, 14) * 150), y = Math.floor(coastY(x) + 6 + hash(i, 2, 14) * 17); if (y > 164 || T.isleD(x, y) < 1.4) continue; const q = hash(i, 3, 14); q < .42 ? soft('sail', x, y, 1, 1, '', { water: 1 }) : q < .72 ? soft('sail', x, y, 1, 1, 'wind', { water: 1 }) : q < .86 ? soft('fisher', x, y, 2, 1, '', { water: 1 }) : soft('p:buoy', x, y, 1, 1, '', { water: 1 }); }
    for (const [x, y, w] of [[27, 161, 2], [31, 164, 1], [36, 159, 1], [214, 161, 2], [219, 164, 1], [46, 164, 1], [80, 162, 1], [83, 160, 1]]) soft('searock', x, y, w, w, '', { water: 1 });
  })();
  (() => { // Benten Island
    const z = Z('grn', 18, 50, 8, 5, 'Benten Island', 'island', 'shrine', 'A steep little island with a sea shrine and a lighthouse, reached by a long bridge.');
    level(60, 153, 5, 2, 8, 1); level(65, 156, 3, 3, 52, 1); level(57, 156, 4, 3, 44, 1); const bx = 62; let y0 = 140; while (!WATER.has(G[I(bx, y0)])) y0++; y0--; let y1 = y0 + 1; while (WATER.has(G[I(bx, y1)]) && y1 < 156) y1++;
    for (let y = y0 + 1; y < y1; y++) for (const x of [bx, bx + 1]) if (WATER.has(G[I(x, y)])) { const t = k => 8 + 8 * Math.sin(Math.PI * (k - y0 - 1) / (y1 - y0 - 1)); deck(x, y, 'stone', 'y', t(y), t(y + 1), x === bx ? 'w' : 'e', 'bridge-y'); }
    for (let y = 133; y <= y0; y++) fill('stone', bx, y, 2, 1, R.TRACK); for (let y = 148; y < 167; y++) for (let x = 46; x < 80; x++) if (T.isleD(x + .5, y + .5) < 1 && !WATER.has(G[I(x, y)]) && !deckAt.has(I(x, y))) { const e = T.isleD(x + .5, y + .5); if (e < .8 && KN[G[I(x, y)]] !== 'rockp') set(x, y, 'forestp', R.WOODS); else if (e >= .8) set(x, y, 'rockp', R.MOUNT); }
    fill('stone', 60, y1, 5, 155 - y1, PARK); for (let y = 155; y < 157; y++) fill('stairs', 62, y, 2, 1, PARK); fill('gravel', 57, 156, 11, 3, PARK); put('torii', 61, y1, 4, 1, 's', { slope: 1, soft: 1 }); put('lighthouse', 66, 156, 2, 2); put('hall', 57, 156, 4, 3, 'shrine', { soft: 1 }); soft('toro', 61, 157, 1, 1, 'red'); soft('toro', 64, 157, 1, 1, 'red'); soft('p:bench', 65, 158); soft('hydra', 62, 158); soft('hydra', 63, 158);
  })();

  // ========== rail ==========
  put('tunnel', 93, 26, 3, 1, 's', { any: 1, rail: 1 }); put('tunnel', 23, 108, 1, 3, 'e', { any: 1, rail: 1 }); put('tunnel', 212, 90, 1, 3, 'w', { any: 1, rail: 1 });
  put('train', 95, 73, 1, 12, 'jr/y', { rail: 1 }); put('train', 94, 76, 1, 6, 'enoden/y', { rail: 1 }); put('train', 93, 38, 1, 9, 'jr/y', { rail: 1 }); put('train', 47, 109, 6, 1, 'enoden/x', { rail: 1 }); put('train', 174, 90, 12, 1, 'jr/x', { rail: 1 });
  for (const y of [54, 60, 66, 72, 78, 84, 96, 102]) { tree('olive', 92, y, { road: 1 }); }
  for (let y = 27; y < 51; y++) { if (hash(1, y, 15) < .5) soft('hydra', 92, y, 1, 1, '', { rail: 1 }); if (hash(2, y, 15) < .5) soft('hydra', 96, y, 1, 1, '', { rail: 1 }); }
  for (let y = 54; y < 109; y++) if (REG[I(93, y)] === R.RAIL && !KN[G[I(93, y)]].startsWith('xing') && REG[I(92, y)] === R.ROAD && KN[G[I(92, y)]] === 'sidewalk') fence('rail', 'y', 92.86, y, 1);

  // ========== streets: avenue, trees, lamps, cars ==========
  for (let y = 52; y < 129; y++) { const r = Math.floor(y / 3); if (T.STREET_ROWS.includes(r) || (y >= 89 && y <= 93) || (y >= 125 && y <= 127) || (y >= 86 && y <= 88)) continue; if (y % 2 === 0) { tree('sakura', 119, y, { road: 1 }); tree('sakura', 123, y, { road: 1 }); } else if (y % 4 === 1) { soft('toro', 120, y, 1, 1, '', { road: 1 }); soft('toro', 122, y, 1, 1, '', { road: 1 }); } else { soft('n:flowerbed', 119, y, 1, 1, '', { road: 1 }); soft('n:flowerbed', 123, y, 1, 1, '', { road: 1 }); } }
  put('torii', 119, 126, 5, 1, 's/stone', { road: 1 }); put('torii', 119, 86, 5, 1, 's', { road: 1 });
  const ROWTREE = { 17: 'maple', 23: 'ginkgo', 29: 'oak', 35: 'ginkgo', 43: 'palm' }, COLTREE = { 14: 'oak', 22: 'ginkgo', 48: 'sakura', 63: 'maple', 70: 'oak' }, walk = (x, y) => G[I(x, y)] === K.sidewalk && REG[I(x, y)] === R.ROAD && !deckAt.has(I(x, y));
  const clear = (x, y) => { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = KN[G[I(x + a, y + b)]]; if (/cross|junction|xing/.test(k)) return false; } return true; };
  for (const r of T.STREET_ROWS) for (let x = 25; x < 212; x++) for (const [y, o] of [[r * 3, 0], [r * 3 + 2, 3]]) { if (!walk(x, y) || !clear(x, y)) continue; const m = (x + o) % 6; if (m === 0) tree(ROWTREE[r], x, y, { road: 1 }); else if (m === 3) soft('lamp', x, y, 1, 1, '', { road: 1 }); }
  for (const c of T.STREET_COLS) for (let y = 55; y < 129; y++) for (const [x, o] of [[c * 3, 0], [c * 3 + 2, 3]]) { if (!walk(x, y) || !clear(x, y)) continue; const m = (y + o) % 6; if (m === 0 && COLTREE[c]) tree(COLTREE[c], x, y, { road: 1 }); else if (m === 3) soft('lamp', x, y, 1, 1, '', { road: 1 }); }
  for (let y = 54; y < 129; y++) for (const x of [165, 170]) if (G[I(x, y)] === K.promenade && REG[I(x, y)] === R.TRACK) { const m = (y + (x === 165 ? 0 : 2)) % 5; m === 0 ? tree('sakura', x, y) : m === 2 && y % 2 ? soft('p:bench', x, y) : m === 3 && y % 3 === 0 && soft('lamp', x, y); } // cherry trees along both river banks
  for (let y = 51; y < 132; y++) for (let x = 25; x < 212; x++) { const k = G[I(x, y)], q = hash(x, y, 16); if (deckAt.has(I(x, y)) || occ[I(x, y)]) continue; if (k === K['road-x'] && q < .085) (q < .012 && G[I(x + 1, y)] === k && soft('car', x, y, 2, 1, 'bus/x', { road: 1 })) || soft('car', x, y, 1, 1, 'car/x', { road: 1 }); else if (k === K['road-y'] && q < .06) soft('car', x, y, 1, 1, 'car/y', { road: 1 }); }

  // ========== names ==========
  const regions = [{ name: 'Mt. Fuji', x: 8.3, y: 7, big: true }, { name: 'Kamakura Alps', x: 56, y: 2.5, big: true }, { name: 'Kamakura Lake', x: 60, y: 9, big: false, water: true }, { name: 'Yuigahama Bay', x: 40, y: 52.5, big: true, water: true }, { name: 'Nameri River', x: 56, y: 46, big: false, water: true }, { name: 'Inamuragasaki Cape', x: 5, y: 48, big: false }, { name: 'Zaimokuza Woods', x: 76, y: 38, big: false }, { name: 'Kinubari Hills', x: 76, y: 20, big: false }, { name: 'Sasuke Hills', x: 3.5, y: 28, big: false }];
  const streets = [{ name: 'Wakamiya-ōji', x: 40.4, y: 33.5 }, { name: 'Yuigahama-dori', x: 26, y: 35.5 }, { name: 'Route 134', x: 44.5, y: 43.5 }, { name: 'Enoden Line', x: 12.5, y: 36.5 }, { name: 'JR Yokosuka Line', x: 52, y: 30.5 }];
  const regInfo = [['Meadow', 'Open grass.'], ['Rocky slopes', 'High ground above the tree line.'], ['Pond', 'Still water with lotus and koi.'], ['Nameri River', 'Clear water from the lake to the bay.'], ['Yuigahama Bay', 'Surf, sails and fishing boats.'], ['Beach', 'Soft sand along the bay.'], ['Dunes', ''], ['Woods', 'Forest on the hills around town.'], ['Fields', ''], ['Garden', 'Public green.'], ['Street', 'A street in town.'], ['Railway', 'JR Yokosuka Line and Enoden.'], ['Footpath', 'A walking path.']];
  const areas = [{ x: 0, y: 0, w: 63, h: 60, reg: [R.MOUNT, R.WOODS], name: 'Mt. Fuji', use: 'Snow on top, cedars below. On clear days it is the first thing everyone looks at.' }, { x: 145, y: 10, w: 70, h: 38, reg: [R.LAKE], name: 'Kamakura Lake', use: 'A mountain lake with swan boats and a small island shrine.' }, { x: 63, y: 0, w: 177, h: 24, reg: [R.MOUNT, R.WOODS], name: 'Kamakura Alps', use: 'The Tenen ridge north of town, with rocky tops and deep cedar woods.' }, { x: 211, y: 24, w: 29, h: 60, reg: [R.MOUNT, R.WOODS], name: 'Kinubari Hills', use: 'Bamboo and maple woods on the eastern ridge.' }, { x: 211, y: 84, w: 29, h: 84, reg: [R.MOUNT, R.WOODS], name: 'Zaimokuza Woods', use: 'Wooded hills that end in the eastern cape.' }, { x: 0, y: 60, w: 24, h: 64, reg: [R.MOUNT, R.WOODS], name: 'Sasuke Hills', use: 'Wooded hills on the western side of town.' }, { x: 0, y: 124, w: 46, h: 44, reg: [R.MOUNT, R.WOODS], name: 'Inamuragasaki Cape', use: 'Cliffs and pines at the western end of the bay.' }];
  return { T, zones, objs, solid, occ, problems, regions, streets, regInfo, areas };
}

/** The full plan for the runtime, the server and the flat zone map. */
function buildPlan() {
  const D = buildPlaces(), T = D.T, rle = a => { const out = []; let v = a[0], n = 0; for (let i = 0; i < a.length; i++) if (a[i] === v) n++; else { out.push(v, n); v = a[i]; n = 1; } out.push(v, n); return out; };
  const U = 4, dh = []; let prev = 0; for (let i = 0; i < T.H.length; i++) { const q = Math.round(T.H[i] / U); dh.push(q - prev); prev = q; }
  const tab = () => { const l = []; return { l, of: v => { let i = l.indexOf(v); if (i < 0) { i = l.length; l.push(v); } return i; } }; }, ok = tab(), ov = tab(), dk = tab(), flat = [], r2 = v => Math.round(v * 100) / 100;
  D.objs.forEach(([id, x, y, w, h, v, s]) => flat.push(ok.of(id), r2(x), r2(y), r2(w), r2(h), ov.of(v), s));
  return { plan: { gridRle: rle(T.G), regRle: rle(T.REG), zones: D.zones, regions: D.regions, streets: D.streets, hgtUnit: U, hgt: rle(dh), deckKinds: (T.decks.forEach(d => dk.of(d.kind)), dk.l), decks: T.decks.map(d => [d.x, d.y, dk.of(d.kind), d.ax === 'y' ? 1 : 0, r2(d.z0), r2(d.z1), d.ed || '']), objKinds: ok.l, objVars: ov.l, objs: flat, solidRle: rle(D.solid), regInfo: D.regInfo, areas: D.areas, railLines: [[[93.5, 27], [93.5, 91], [95, 92.5], [213, 92.5]], [[94.6, 60], [94.6, 108], [93.4, 109.5], [24, 109.5]]] }, design: D };
}
module.exports = { buildPlaces, buildPlan };
