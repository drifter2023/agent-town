const fs = require('fs'); let s = fs.readFileSync(__dirname + '/world.js', 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 60)); s = s.replace(a, b); };
rep("'Harbor Row Houses': z => gHouses(z, { dens: .9,", "'Harbor Row Houses': z => gHouses(z, { dens: .78,");
// zonekit aliases for peaks, dunes, crane
rep("if (clearT(tx, ty, 2 * r, 2 * r)) pc('peak', tx, ty, 2 * r, 2 * r, r * 50 + 20,", "if (ZK && zid(r === 2 ? 'peak' : 'peak-small')) { const e = zid(r === 2 ? 'peak' : 'peak-small'); if (clearT(tx, ty, e.w, e.h)) pz(e.id, tx, ty); } else if (clearT(tx, ty, 2 * r, 2 * r)) pc('peak', tx, ty, 2 * r, 2 * r, r * 50 + 20,");
rep("pc('crane', z.X + 9, z.Y + 11, 2, 2, 120, {});", "if (!pz('harbor-crane', z.X + 9, z.Y + 11)) pc('crane', z.X + 9, z.Y + 11, 2, 2, 120, {});");
rep("const pz = (id, x, y) => { const e = ZK && ZK.list.find(q => q.id === id); if (!e || !free(x, y, e.w, e.h)) return null; return push({ t: 'z', id, x, y }, e.w, e.h, (e.H || 60) + 10); };",
 "const zid = id => (ZK && ZK.list.find(q => q.id === id)) || null;\nconst pz = (id, x, y) => { const e = zid(id); if (!e || !free(x, y, e.w, e.h)) return null; return push({ t: 'z', id, x, y }, e.w, e.h, (e.H || 60) + 26); };");
rep("// ---------- residents (static) ----------", `// ---------- zone elements from ZoneKit, when it is inlined: picked by zone kind, seeded, by footprint and ground hint ----------
const zkCount = {};
if (ZK) (() => {
  const LANDG = { grass: ['grass', 'meadow', 'lawn', 'forest', 'forestp'], meadow: ['grass', 'meadow', 'lawn'], plaza: ['plaza', 'sidewalk', 'gravel', 'tarmac'], sidewalk: ['plaza', 'sidewalk', 'gravel', 'tarmac'], path: ['gravel', 'plaza', 'sidewalk', 'grass', 'meadow'], sand: ['sand', 'sandp', 'dune', 'desert'], beach: ['sand', 'sandp'], desert: ['dune', 'desert'],
    dirt: ['dirt', 'tarmac', 'grass', 'dune', 'gravel'], farmland: ['farmland', 'wheat'], wheat: ['farmland', 'wheat'], forest: ['forest', 'forestp', 'grass'], rock: ['rock', 'rockp', 'snow'], snow: ['snow', 'rock', 'rockp'], boardwalk: ['boardwalk', 'tarmac'], road: ['tarmac'], tarmac: ['tarmac', 'plaza', 'sidewalk'] };
  const WG = new Set(['water', 'shallow', 'deep', 'lake']), NOGO = new Set(['road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'rail-x', 'xing', 'pitch', 'track', 'walk', 'bridge', 'bridge-y', 'boardwalk']);
  const els = k => (ZK.zones[k] || []).map(zid).filter(e => e && !/^peak/.test(e.id)), land = i => !WET.has(G[i]), wetk = i => G[i] === K.water || G[i] === K.lake || G[i] === K.shallow || G[i] === K.deep;
  const all = (x, y, w, h, f) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!inb(i, j) || !f(I(i, j))) return false; return true; };
  const place = e => { zkCount[e.id] = (zkCount[e.id] || 0) + 1; };
  // plan zones: a few elements each in the space the layout left free
  zones.forEach(z => { const c = els(z.kind); if (!c.length) return; const r = rng(5000 + z.i * 31), n = z.t === 'emp' ? 1 : Math.max(1, Math.min(6, Math.round(z.W * z.H / 45))), order = shuffled(r, c); let done = 0;
    for (let t = 0; t < n * 60 && done < n; t++) { const e = order[(done + (t >> 3)) % order.length], x = z.X + Math.floor(r() * (z.W - e.w + 1)), y = z.Y + Math.floor(r() * (z.H - e.h + 1)), strict = t < n * 40, wet = WG.has(e.g), ok = LANDG[e.g];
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

// ---------- residents (static) ----------`);
rep("return { S, COLS, ROWS, CH, CW, CR, G, KN, ZN, REG, OBJ, DEC, CHUNKS, zones, REGIONS, STREETS, TCOL, TYPES, render, info, counts, zoneKit: !!ZK, BASEC, FOLK };", "return { S, COLS, ROWS, CH, CW, CR, G, KN, ZN, REG, OBJ, DEC, CHUNKS, zones, REGIONS, STREETS, TCOL, TYPES, render, info, counts, zoneKit: !!ZK, zkCount, BASEC, FOLK };");
fs.writeFileSync(__dirname + '/world.js', s);
