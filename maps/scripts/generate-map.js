#!/usr/bin/env node
'use strict';
/**
 * Generate Agent Town map artifacts (plan.json, 2D Zone Map HTML, 240x168 Isometric World Map HTML)
 * from a real-world town in maps/templates/catalog.json + cached maps/templates/osm/<slug>.osm.json.
 *
 * Usage: node maps/scripts/generate-map.js <slug>
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '../..');
const MAPS_DIR = path.join(REPO, 'maps');
const CATALOG = JSON.parse(fs.readFileSync(path.join(MAPS_DIR, 'templates/catalog.json'), 'utf8'));
const slug = process.argv[2] || 'kamakura';
const town = CATALOG.find(t => t.slug === slug);
if (!town) {
  console.error(`Unknown town slug "${slug}". Available: ${CATALOG.map(t => t.slug).join(', ')}`);
  process.exit(1);
}
const osmPath = path.join(MAPS_DIR, 'templates/osm', `${slug}.osm.json`);
if (!fs.existsSync(osmPath)) {
  console.error(`Missing cached OSM data: ${osmPath}\nRun: python3 maps/scripts/fetch-osm.py ${slug}`);
  process.exit(1);
}
const osm = JSON.parse(fs.readFileSync(osmPath, 'utf8'));

// ---------- constants matching world-map & zone-map ----------
const S = 3, LW = 80, LH = 56, COLS = LW * S, ROWS = LH * S, N = COLS * ROWS;
const [B_S, B_W, B_N, B_E] = town.bbox;
const projLot = (lat, lon) => [(lon - B_W) / (B_E - B_W) * LW, (B_N - lat) / (B_N - B_S) * LH];
const projTile = (lat, lon) => [(lon - B_W) / (B_E - B_W) * COLS, (B_N - lat) / (B_N - B_S) * ROWS];

const KN = ['grass', 'meadow', 'sidewalk', 'road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'plaza', 'dirt', 'water', 'lake', 'path', 'gravel', 'sand', 'sandp', 'shallow', 'deep', 'boardwalk', 'bridge', 'bridge-y',
  'desert', 'dune', 'snow', 'rock', 'rockp', 'forest', 'forestp', 'farmland', 'wheat', 'rail-x', 'xing', 'pitch', 'tarmac', 'lawn', 'track', 'walk'];
const K = {}; KN.forEach((k, i) => K[k] = i);
const R = { MEADOW: 0, MOUNT: 1, LAKE: 2, RIVER: 3, SEA: 4, BEACH: 5, DESERT: 6, WOODS: 7, FARM: 8, PARK: 9, ROAD: 10, RAIL: 11, TRACK: 12 };
const WET = new Set([K.water, K.lake, K.shallow, K.deep, K.bridge, K['bridge-y'], K.boardwalk]);
const I = (x, y) => y * COLS + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const hash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };

function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
function bboxOf(pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
function simplifyLine(pts, eps) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) >= eps) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ---------- 1. Classify OSM elements ----------
const coastWays = [], beachPolys = [], waterPolys = [], riverWays = [], woodPolys = [], parkPolys = [], farmPolys = [], desertPolys = [];
const mainRoads = [], localRoads = [], railWays = [];
const pois = [];
const lotScores = Array.from({ length: LW * LH }, () => ({ com: 0, res: 0, civ: 0, inf: 0, grn: 0, ind: 0, worship: 0, names: [] }));
const addLotScore = (u, v, key, w, label) => {
  const lx = Math.floor(u), ly = Math.floor(v);
  if (lx < 0 || ly < 0 || lx >= LW || ly >= LH) return;
  const cell = lotScores[ly * LW + lx];
  cell[key] += w;
  if (label && cell.names.length < 6) cell.names.push(label);
};

for (const el of osm.elements) {
  const t = el.tags || {};
  const label = t['name:en'] || t['name:ja-Latn'] || t.name || '';
  if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
    const pts = el.geometry.map(g => projTile(g.lat, g.lon));
    const lpts = el.geometry.map(g => projLot(g.lat, g.lon));
    const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1.5 && pts.length >= 4;

    if (t.natural === 'coastline') coastWays.push({ pts, lpts });
    if ((t.natural === 'beach' || t.natural === 'sand') && closed) beachPolys.push({ pts, lpts, bb: bboxOf(pts) });
    if (t.natural === 'water' && closed) waterPolys.push({ pts, lpts, bb: bboxOf(pts) });
    if (t.waterway === 'river' || t.waterway === 'stream' || t.waterway === 'canal') {
      riverWays.push({ pts, lpts, major: t.waterway === 'river' || t.waterway === 'canal', name: label });
    }
    if ((t.natural === 'wood' || t.natural === 'scrub' || t.landuse === 'forest') && closed) woodPolys.push({ pts, lpts, bb: bboxOf(pts) });
    if ((t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'pitch' || t.landuse === 'recreation_ground') && closed) parkPolys.push({ pts, lpts, bb: bboxOf(pts), name: label });
    if ((t.landuse === 'farmland' || t.landuse === 'orchard' || t.landuse === 'meadow') && closed) farmPolys.push({ pts, lpts, bb: bboxOf(pts) });
    if (t.natural === 'desert' && closed) desertPolys.push({ pts, lpts, bb: bboxOf(pts) });

    if (t.highway) {
      if (['motorway', 'trunk', 'primary', 'secondary', 'tertiary'].includes(t.highway)) {
        mainRoads.push({ pts, lpts, cls: t.highway, name: label });
      } else if (['unclassified', 'residential', 'living_street', 'pedestrian'].includes(t.highway)) {
        localRoads.push({ pts, lpts, cls: t.highway, name: label });
        for (const [u, v] of lpts) addLotScore(u, v, t.highway === 'pedestrian' ? 'com' : 'res', 0.45);
      }
    }
    if (['rail', 'light_rail', 'tram', 'narrow_gauge'].includes(t.railway)) {
      railWays.push({ pts, lpts, name: label });
    }
    if (t.landuse === 'commercial' || t.landuse === 'retail') for (const [u, v] of lpts) addLotScore(u, v, 'com', 2);
    if (t.landuse === 'industrial') for (const [u, v] of lpts) addLotScore(u, v, 'ind', 3);
    if (t.landuse === 'residential') for (const [u, v] of lpts) addLotScore(u, v, 'res', 1.5);
  }

  // POIs (nodes + way centers)
  const c = el.center || (el.lat != null ? { lat: el.lat, lon: el.lon } : null);
  if (c) {
    const [u, v] = projLot(c.lat, c.lon);
    if (u >= 1 && u <= LW - 1 && v >= 1 && v <= LH - 1) {
      if (t.railway === 'station') {
        pois.push({ kind: 'station', u, v, name: label || 'Station', t: 'inf', style: 'trainstation' });
        addLotScore(u, v, 'inf', 8, label);
      } else if (t.amenity === 'townhall') {
        pois.push({ kind: 'townhall', u, v, name: label || 'City Hall', t: 'civ', style: 'townhall' });
        addLotScore(u, v, 'civ', 8, label);
      } else if (t.amenity === 'library') {
        pois.push({ kind: 'library', u, v, name: label || 'Library', t: 'civ', style: 'library' });
        addLotScore(u, v, 'civ', 6, label);
      } else if (t.amenity === 'school' || t.amenity === 'college') {
        pois.push({ kind: 'school', u, v, name: label || 'School', t: 'civ', style: 'school' });
        addLotScore(u, v, 'civ', 6, label);
      } else if (t.amenity === 'hospital') {
        pois.push({ kind: 'hospital', u, v, name: label || 'Hospital', t: 'civ', style: 'hospital' });
        addLotScore(u, v, 'civ', 6, label);
      } else if (t.amenity === 'clinic') {
        pois.push({ kind: 'clinic', u, v, name: label || 'Clinic', t: 'civ', style: 'clinic' });
        addLotScore(u, v, 'civ', 4, label);
      } else if (t.amenity === 'post_office') {
        pois.push({ kind: 'postoffice', u, v, name: label || 'Post Office', t: 'civ', style: 'postoffice' });
        addLotScore(u, v, 'civ', 4, label);
      } else if (t.amenity === 'police') {
        pois.push({ kind: 'police', u, v, name: label || 'Police', t: 'civ', style: 'police' });
        addLotScore(u, v, 'civ', 4, label);
      } else if (t.amenity === 'fire_station') {
        pois.push({ kind: 'firestation', u, v, name: label || 'Fire Station', t: 'civ', style: 'firestation' });
        addLotScore(u, v, 'civ', 4, label);
      } else if (t.amenity === 'place_of_worship') {
        pois.push({ kind: 'shrine', u, v, name: label || 'Shrine', t: 'grn', style: 'shrine' });
        addLotScore(u, v, 'worship', 2.5, label);
        addLotScore(u, v, 'grn', 1.5);
      } else if (t.leisure === 'park' || t.leisure === 'garden') {
        pois.push({ kind: 'park', u, v, name: label || 'Park', t: 'grn', style: 'park' });
        addLotScore(u, v, 'grn', 4, label);
      } else if (t.shop || ['cafe', 'restaurant', 'bakery', 'fast_food'].includes(t.amenity)) {
        addLotScore(u, v, 'com', t.shop ? 1.8 : 1.5);
      }
    }
  }
}

// ---------- 2. Rasterize 240x168 real-OSM terrain, road, rail grid ----------
const G = new Uint8Array(N), REG = new Uint8Array(N);
for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
  const i = I(tx, ty);
  G[i] = hash(tx, ty, 1) < 0.09 ? K.meadow : K.grass;
  REG[i] = R.MEADOW;
}

function paintPoly(polyObj, tileFn, regVal) {
  const [x0, y0, x1, y1] = polyObj.bb;
  const ax = Math.max(0, Math.floor(x0)), bx = Math.min(COLS - 1, Math.ceil(x1));
  const ay = Math.max(0, Math.floor(y0)), by = Math.min(ROWS - 1, Math.ceil(y1));
  for (let ty = ay; ty <= by; ty++) for (let tx = ax; tx <= bx; tx++) {
    if (inPoly(polyObj.pts, tx + 0.5, ty + 0.5)) {
      const i = I(tx, ty);
      G[i] = tileFn(tx, ty);
      REG[i] = regVal;
    }
  }
}

function paintPolyline(pts, radius, cb) {
  for (let s = 1; s < pts.length; s++) {
    const a = pts[s - 1], b = pts[s];
    const ax = Math.max(0, Math.floor(Math.min(a[0], b[0]) - radius - 1));
    const bx = Math.min(COLS - 1, Math.ceil(Math.max(a[0], b[0]) + radius + 1));
    const ay = Math.max(0, Math.floor(Math.min(a[1], b[1]) - radius - 1));
    const by = Math.min(ROWS - 1, Math.ceil(Math.max(a[1], b[1]) + radius + 1));
    const horiz = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
    for (let ty = ay; ty <= by; ty++) for (let tx = ax; tx <= bx; tx++) {
      if (segDist(tx + 0.5, ty + 0.5, a, b) <= radius) cb(tx, ty, horiz);
    }
  }
}

// Farms, deserts, woods, parks
for (const p of farmPolys) paintPoly(p, (tx, ty) => hash(tx >> 2, ty >> 2, 4) < 0.5 ? K.farmland : K.wheat, R.FARM);
for (const p of desertPolys) paintPoly(p, (tx, ty) => hash(tx, ty, 5) < 0.08 ? K.desert : K.dune, R.DESERT);
for (const p of woodPolys) paintPoly(p, (tx, ty) => hash(tx, ty, 6) < 0.25 ? K.forest : K.forestp, R.WOODS);
for (const p of parkPolys) paintPoly(p, (tx, ty) => hash(tx, ty, 7) < 0.4 ? K.meadow : K.lawn, R.PARK);

// Beaches
for (const p of beachPolys) paintPoly(p, (tx, ty) => hash(tx, ty, 8) < 0.14 ? K.sand : K.sandp, R.BEACH);

// Sea / Coastline (compute smooth coastal profile from real OSM coastline ways)
const coastProfile = new Float32Array(COLS).fill(-1);
if (coastWays.length && town.coastEdge === 'south') {
  const allPts = [];
  for (const w of coastWays) for (const pt of w.pts) allPts.push(pt);
  allPts.sort((a, b) => a[0] - b[0]);
  for (let tx = 0; tx < COLS; tx++) {
    const x = tx + 0.5;
    if (x < allPts[0][0] - 2 || x > allPts[allPts.length - 1][0] + 2) continue;
    let yVal = allPts[0][1];
    for (let k = 1; k < allPts.length; k++) {
      if (x <= allPts[k][0]) {
        const a = allPts[k - 1], b = allPts[k];
        const t = (x - a[0]) / (b[0] - a[0] || 1);
        yVal = a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, t));
        break;
      }
      yVal = allPts[k][1];
    }
    coastProfile[tx] = yVal;
    for (let ty = Math.max(0, Math.floor(yVal)); ty < ROWS; ty++) {
      const depth = ty - yVal;
      const i = I(tx, ty);
      G[i] = depth < 5 + hash(tx >> 1, ty >> 1, 9) * 2 ? K.shallow : K.deep;
      REG[i] = R.SEA;
    }
  }
}

// Inland lakes & rivers
for (const p of waterPolys) paintPoly(p, () => K.lake, R.LAKE);
for (const rw of riverWays) {
  paintPolyline(rw.pts, rw.major ? 1.55 : 0.85, (tx, ty) => {
    const i = I(tx, ty);
    if (REG[i] === R.SEA) return;
    G[i] = K.water;
    REG[i] = R.RIVER;
  });
}

// Local neighborhood roads (subtle sidewalk/lane skeleton)
const localMask = new Uint8Array(N);
for (const rd of localRoads) {
  paintPolyline(rd.pts, 0.55, (tx, ty, horiz) => {
    const i = I(tx, ty);
    if (REG[i] === R.SEA) return;
    if (REG[i] === R.RIVER) { G[i] = horiz ? K.bridge : K['bridge-y']; return; }
    localMask[i] = horiz ? 1 : 2;
    if (REG[i] !== R.WOODS && REG[i] !== R.BEACH) {
      G[i] = K.sidewalk;
      REG[i] = R.TRACK;
    }
  });
}

// Main arterial roads (sidewalk shoulders + paved center)
const mainH = new Uint8Array(N), mainV = new Uint8Array(N);
for (const rd of mainRoads) {
  const isPrimary = rd.cls === 'primary' || rd.cls === 'trunk' || rd.cls === 'secondary';
  paintPolyline(rd.pts, isPrimary ? 1.7 : 1.35, (tx, ty) => {
    const i = I(tx, ty);
    if (REG[i] === R.SEA || REG[i] === R.RIVER) return;
    G[i] = K.sidewalk;
    REG[i] = R.ROAD;
  });
  paintPolyline(rd.pts, isPrimary ? 0.8 : 0.6, (tx, ty, horiz) => {
    const i = I(tx, ty);
    if (REG[i] === R.SEA) return;
    if (REG[i] === R.RIVER) { G[i] = horiz ? K.bridge : K['bridge-y']; return; }
    if (horiz) mainH[i] = 1; else mainV[i] = 1;
    REG[i] = R.ROAD;
  });
}
for (let i = 0; i < N; i++) {
  if (mainH[i] && mainV[i]) G[i] = K.junction;
  else if (mainH[i]) G[i] = K['road-x'];
  else if (mainV[i]) G[i] = K['road-y'];
}

// Railways (JR Yokosuka & Enoden!)
for (const rl of railWays) {
  paintPolyline(rl.pts, 0.65, (tx, ty) => {
    const i = I(tx, ty);
    if (REG[i] === R.SEA) return;
    G[i] = (mainH[i] || mainV[i]) ? K.xing : K['rail-x'];
    REG[i] = R.RAIL;
  });
}

// ---------- 3. Pack clean non-overlapping 80x56 zones from real OSM data ----------
const lotBlocked = new Uint8Array(LW * LH);
for (let ly = 0; ly < LH; ly++) for (let lx = 0; lx < LW; lx++) {
  let wet = 0, woods = 0, beach = 0, road = 0, rail = 0;
  for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
    const r = REG[I(lx * S + dx, ly * S + dy)];
    if (r === R.SEA || r === R.LAKE || r === R.RIVER) wet++;
    if (r === R.WOODS) woods++;
    if (r === R.BEACH) beach++;
    if (r === R.ROAD) road++;
    if (r === R.RAIL) rail++;
  }
  if (wet >= 2 || woods >= 5 || beach >= 5) lotBlocked[ly * LW + lx] = 1;
  else if (road >= 6 || rail >= 5) lotBlocked[ly * LW + lx] = 2; // major corridor
}

const zones = [];
const zGrid = new Int16Array(LW * LH).fill(-1);
function canPlaceZone(x, y, w, h, allowRoad) {
  if (x < 1 || y < 1 || x + w > LW - 1 || y + h > LH - 1) return false;
  let bad = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (zGrid[j * LW + i] >= 0) return false;
    const b = lotBlocked[j * LW + i];
    if (b === 1) return false;
    if (b === 2 && !allowRoad) bad++;
  }
  return bad <= Math.floor(w * h * 0.25);
}
function addZone(z) {
  const idx = zones.length;
  zones.push(z);
  for (let j = z.y; j < z.y + z.h; j++) for (let i = z.x; i < z.x + z.w; i++) zGrid[j * LW + i] = idx;
  return true;
}
function tryPlaceAround(cx, cy, w, h, zBase, allowRoad) {
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  for (let rad = 0; rad <= 4; rad++) {
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue;
      if (canPlaceZone(x0 + dx, y0 + dy, w, h, allowRoad)) {
        return addZone(Object.assign({}, zBase, { x: x0 + dx, y: y0 + dy, w, h }));
      }
    }
  }
  return false;
}

function cleanName(raw, fallback) {
  if (!raw) return fallback;
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (/^[\x20-\x7E]+$/.test(trimmed)) return trimmed.length > 22 ? trimmed.slice(0, 20) + '…' : trimmed;
  // Map key Japanese Kamakura names to crisp English labels for Agent Town UI
  const JP_MAP = [
    ['鎌倉市立御成中学校', 'Onari Junior High'],
    ['鎌倉市立御成小学校', 'Onari Elementary'],
    ['鎌倉由比ヶ浜郵便局', 'Yuigahama Post Office'],
    ['鎌倉警察署', 'Kamakura Police'],
    ['鎌倉消防署', 'Kamakura Fire Station'],
    ['鎌倉ヒロ病院', 'Kamakura Hiro Hospital'],
    ['若宮大路公園', 'Wakamiya Oji Park'],
    ['由比ガ浜ひらめ公園', 'Yuigahama Beach Park'],
    ['材木座ひるがお公園', 'Zaimokuza Park'],
  ];
  for (const [jp, en] of JP_MAP) if (trimmed.includes(jp)) return en;
  return fallback;
}

// 3a. Anchor real OSM landmark zones (stations -> civic -> parks)
const usedKinds = new Map();
const landmarkPriority = ['station', 'townhall', 'library', 'hospital', 'school', 'postoffice', 'police', 'firestation', 'clinic'];
const orderedPois = pois
  .filter(p => landmarkPriority.includes(p.kind))
  .sort((a, b) => landmarkPriority.indexOf(a.kind) - landmarkPriority.indexOf(b.kind));

const placedPts = [];
for (const p of orderedPois) {
  const cnt = usedKinds.get(p.kind) || 0;
  const maxForKind = p.kind === 'station' ? 3 : p.kind === 'school' ? 3 : p.kind === 'hospital' ? 2 : 1;
  if (cnt >= maxForKind) continue;
  if (placedPts.some(q => Math.hypot(q[0] - p.u, q[1] - p.v) < 4.5)) continue;
  const [w, h] = p.kind === 'station' ? [5, 3] : p.kind === 'school' ? [5, 4] : p.kind === 'hospital' ? [4, 4] : [3, 3];
  const label = cleanName(p.name, p.kind === 'station' ? 'Train Station' : p.kind.charAt(0).toUpperCase() + p.kind.slice(1));
  const useMap = {
    station: `Real OpenStreetMap rail stop (${label}) serving commuters and visitors.`,
    townhall: `Civic hall at ${label} where town notices and lots are managed.`,
    library: `Quiet public library at ${label} for reading and study.`,
    school: `Local school campus (${label}) with classrooms and playing field.`,
    hospital: `Community hospital (${label}) serving the surrounding neighborhoods.`,
    clinic: `Neighborhood walk-in clinic (${label}).`,
    postoffice: `Post office (${label}) for mail rounds and parcels.`,
    police: `Local police box / station (${label}).`,
    firestation: `Fire station (${label}) with emergency bays.`,
  };
  if (tryPlaceAround(p.u, p.v, w, h, {
    t: p.t, label, style: p.style, owner: p.kind === 'townhall' ? 'Town land' : null,
    kind: p.kind === 'school' ? 'school' : (p.kind === 'hospital' || p.kind === 'clinic') ? 'hospital' : p.t === 'inf' ? 'infrastructure' : 'civic',
    use: useMap[p.kind] || `${label}.`,
  }, p.kind === 'station')) {
    usedKinds.set(p.kind, cnt + 1);
    placedPts.push([p.u, p.v]);
  }
}

// 3b. Score & pack commercial, shrine/park, residential, and empty-lot districts from OSM density
function sumBox(x, y, w, h, key) {
  let s = 0;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) s += lotScores[j * LW + i][key];
  return s;
}

// Commercial hotspots (Komachi-dori, Onari-dori, Wakamiya-oji, Hase/Yuigahama shops)
const comCandidates = [];
for (let y = 2; y < LH - 6; y += 2) for (let x = 2; x < LW - 6; x += 2) {
  const sc = sumBox(x, y, 5, 4, 'com');
  if (sc >= 12) comCandidates.push({ x, y, sc });
}
comCandidates.sort((a, b) => b.sc - a.sc);
const comNames = slug === 'kamakura'
  ? ['Komachi-dori Shops', 'Onari-dori Cafés', 'Wakamiya Oji Shops', 'Yuigahama Market', 'Hase Street Shops', 'Omachi Corner Shops']
  : ['Main Street Shops', 'Market Square', 'Station Shops', 'Harbor Cafés', 'Old Town Shops', 'Corner Market'];
let comIdx = 0;
for (const c of comCandidates) {
  if (comIdx >= 6) break;
  const w = 5, h = 4;
  if (canPlaceZone(c.x, c.y, w, h, false)) {
    const nm = comNames[comIdx++];
    addZone({
      t: 'com', x: c.x, y: c.y, w, h, label: nm, style: comIdx % 2 ? 'shops' : 'market', kind: 'commercial',
      use: `Busy real-world shopping and café corridor (${nm}) derived from dense OSM shop and restaurant clusters.`,
    });
  }
}

// Parks & Shrine/Temple grounds
const grnCandidates = [];
for (let y = 2; y < LH - 6; y += 2) for (let x = 2; x < LW - 6; x += 2) {
  const sc = sumBox(x, y, 5, 4, 'grn') + sumBox(x, y, 5, 4, 'worship') * 1.4;
  if (sc >= 5) grnCandidates.push({ x, y, sc, shrine: sumBox(x, y, 5, 4, 'worship') >= 2.5 });
}
grnCandidates.sort((a, b) => b.sc - a.sc);
const grnNames = slug === 'kamakura'
  ? ['Yuigahama Beach Park', 'Shrine & Temple Grove', 'Wakamiya Garden', 'Sasuke Shrine Park', 'Zaimokuza Green']
  : ['Central Park', 'Waterfront Park', 'Botanical Garden', 'Hillside Green', 'Neighborhood Park'];
let grnIdx = 0;
for (const g of grnCandidates) {
  if (grnIdx >= 5) break;
  if (canPlaceZone(g.x, g.y, 5, 4, false)) {
    const nm = grnNames[grnIdx++];
    const style = nm.includes('Beach') ? 'beachpark' : g.shrine ? 'shrine' : 'park';
    addZone({
      t: 'grn', x: g.x, y: g.y, w: 5, h: 4, label: nm, style, kind: 'park', owner: grnIdx === 1 ? 'Town land' : null,
      use: g.shrine ? `Quiet temple and shrine grounds (${nm}) nestled among maples, cherry trees, and bamboo.` : `Green neighborhood park (${nm}) with paths, benches, and trees.`,
    });
  }
}

// Residential districts filling open walkable neighborhood blocks
const resNames = slug === 'kamakura'
  ? ['Yuigahama Cottages', 'Sasuke Hillside Homes', 'Zaimokuza Seaside Villas', 'Omachi Old Town', 'Hase Garden Houses', 'Komachi Apartments', 'Wadazuka Row Houses', 'Ogigayatsu Homes', 'Nameri Riverside Homes', 'Bayview Apartments', 'South Beach Houses', 'East Ridge Cottages']
  : ['Old Town Houses', 'Garden Houses', 'Harbor Row Houses', 'Seaside Villas', 'Maple Apartments', 'South Houses', 'Station Apartments', 'Hillside Cottages', 'Riverside Homes', 'West End Houses'];
let resIdx = 0;
const resCandidates = [];
for (let y = 2; y < LH - 6; y += 3) for (let x = 2; x < LW - 7; x += 3) {
  const sc = sumBox(x, y, 6, 4, 'res') + 0.5;
  resCandidates.push({ x, y, sc });
}
resCandidates.sort((a, b) => b.sc - a.sc);
for (const rc of resCandidates) {
  if (resIdx >= 11) break;
  if (canPlaceZone(rc.x, rc.y, 6, 4, false)) {
    const nm = resNames[resIdx++];
    const style = /Apartments/.test(nm) ? 'apartments' : /Villa|Beach|Seaside/.test(nm) ? 'villa' : 'houses';
    addZone({
      t: 'res', x: rc.x, y: rc.y, w: 6, h: 4, label: nm, style, kind: 'residential',
      use: `Cozy residential neighborhood (${nm}) built along real street blocks.`,
    });
  }
}

// 5 Empty / For-Sale lots so Agent Town residents have room to build
let empCount = 0;
for (let y = 6; y < LH - 8 && empCount < 5; y += 7) {
  for (let x = 8; x < LW - 8 && empCount < 5; x += 11) {
    if (canPlaceZone(x, y, 3, 3, false)) {
      const own = empCount % 2 === 0 ? 'For sale' : 'Town land';
      addZone({
        t: 'emp', x, y, w: 3, h: 3, label: 'Empty lot', owner: own, kind: 'forsale',
        use: own === 'For sale' ? 'An empty lot for sale where a resident can build a home or shop.' : 'Open town land reserved for future civic use.',
      });
      empCount++;
    }
  }
}

// ---------- 4. Named regions & street labels ----------
const regions = slug === 'kamakura' ? [
  { name: 'Yuigahama Bay', x: 14, y: 54.5, big: true, water: true },
  { name: 'Yuigahama Beach', x: 15, y: 51.8, big: false },
  { name: 'Sasuke Hills', x: 5, y: 11, big: true },
  { name: 'Genjiyama Woods', x: 34, y: 11, big: false },
  { name: 'Nameri River', x: 64, y: 18, big: false, water: true },
  { name: 'Zaimokuza Woods', x: 73, y: 53, big: false },
] : [
  { name: town.shortName, x: 40, y: 6, big: true },
];

const streets = slug === 'kamakura' ? [
  { name: 'Wakamiya-ōji', x: 56, y: 24 },
  { name: 'Komachi-dori', x: 57, y: 6 },
  { name: 'Yuigahama-dori', x: 32, y: 28 },
  { name: 'JR Yokosuka Line', x: 65, y: 36 },
  { name: 'Enoden Line', x: 25, y: 36 },
  { name: 'Route 134', x: 18, y: 50 },
] : [];

// ---------- 5. Compress 240x168 layers with RLE & save plan.json ----------
function encodeRle(arr) {
  const out = [];
  let i = 0;
  while (i < arr.length) {
    const v = arr[i]; let j = i + 1;
    while (j < arr.length && arr[j] === v) j++;
    out.push(v, j - i);
    i = j;
  }
  return out;
}

const outDir = path.join(MAPS_DIR, slug);
fs.mkdirSync(outDir, { recursive: true });

const plan = {
  slug: town.slug,
  name: town.name,
  shortName: town.shortName,
  region: town.region,
  archetype: town.archetype,
  bbox: town.bbox,
  summary: town.summary,
  osmElementCount: osm.elements.length,
  gridRle: encodeRle(G),
  regRle: encodeRle(REG),
  zones,
  regions,
  streets,
  // Lightweight SVG vectors (in 80x56 lot units) for the 2D Zone Map
  svgVectors: {
    woods: woodPolys.map(p => simplifyLine(p.lpts, 0.45)),
    parks: parkPolys.map(p => simplifyLine(p.lpts, 0.45)),
    beaches: beachPolys.map(p => simplifyLine(p.lpts, 0.45)),
    waters: waterPolys.map(p => simplifyLine(p.lpts, 0.45)),
    coast: coastWays.map(w => simplifyLine(w.lpts, 0.45)),
    rivers: riverWays.map(w => ({ major: w.major, pts: simplifyLine(w.lpts, 0.45) })),
    mainRoads: mainRoads.map(r => ({ cls: r.cls, pts: simplifyLine(r.lpts, 0.4) })),
    localRoads: localRoads.map(r => simplifyLine(r.lpts, 0.55)),
    rails: railWays.map(r => simplifyLine(r.lpts, 0.4)),
  },
};
fs.writeFileSync(path.join(outDir, 'plan.json'), JSON.stringify(plan));

// ---------- 6. Build standalone 2D Zone Map HTML (<slug>-zone-map.html) ----------
const C = 20, W = LW * C, H = LH * C, INK = '#4A4358';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const px = v => +(v * C).toFixed(1);
const polyD = pts => pts.length < 2 ? '' : 'M' + pts.map(([x, y]) => `${px(x)},${px(y)}`).join('L') + 'Z';
const lineD = pts => pts.length < 2 ? '' : 'M' + pts.map(([x, y]) => `${px(x)},${px(y)}`).join('L');

const TMETA = {
  com: { name: 'Commercial', fill: '#FFCF9C' }, res: { name: 'Residential', fill: '#FFEE9E' },
  civ: { name: 'Civic and services', fill: '#D8C6F4' }, inf: { name: 'Infrastructure', fill: '#C9D2DE' },
  grn: { name: 'Green and leisure', fill: '#A9E090' }, ind: { name: 'Industry', fill: '#EBB09A' },
  emp: { name: 'Empty lot', fill: '#FFFDF6' },
};

// Sea polygon along south coast (if south coastline exists)
let seaSvg = '';
if (plan.svgVectors.coast.length && town.coastEdge === 'south') {
  const cpts = plan.svgVectors.coast.flat().sort((a, b) => a[0] - b[0]);
  if (cpts.length >= 2) {
    const seaPts = [[-2, 60], [cpts[0][0], cpts[0][1]], ...cpts, [cpts[cpts.length - 1][0], 60]];
    seaSvg = `<path d="${polyD(seaPts)}" fill="#A6DBF0" stroke="${INK}" stroke-width="1.2"/><path d="${polyD(seaPts)}" fill="url(#p-wave)" stroke="none"/>`;
  }
}

const woodSvg = plan.svgVectors.woods.map(pts => `<path d="${polyD(pts)}" fill="#A8D99A"/><path d="${polyD(pts)}" fill="url(#p-forest)" stroke="none"/>`).join('\n');
const beachSvg = plan.svgVectors.beaches.map(pts => `<path d="${polyD(pts)}" fill="#FBEBBE"/><path d="${polyD(pts)}" fill="url(#p-sand)" stroke="none"/>`).join('\n');
const waterSvg = plan.svgVectors.waters.map(pts => `<path d="${polyD(pts)}" fill="#A6DBF0"/>`).join('\n');
const riverSvg = plan.svgVectors.rivers.map(r => `<path d="${lineD(r.pts)}" fill="none" stroke="${INK}" stroke-width="${r.major ? 10 : 5.5}" stroke-linecap="round"/><path d="${lineD(r.pts)}" fill="none" stroke="#A6DBF0" stroke-width="${r.major ? 7.6 : 3.8}" stroke-linecap="round"/>`).join('\n');
const localRoadSvg = plan.svgVectors.localRoads.map(pts => `<path d="${lineD(pts)}" stroke="#D6CCB8" stroke-width="2.6"/>`).join('');
const mainRoadUnder = plan.svgVectors.mainRoads.map(r => `<path d="${lineD(r.pts)}" stroke="${INK}" stroke-width="${r.cls === 'primary' ? 11 : 8}"/>`).join('');
const mainRoadOver = plan.svgVectors.mainRoads.map(r => `<path d="${lineD(r.pts)}" stroke="#FFFAEC" stroke-width="${r.cls === 'primary' ? 8.5 : 5.8}"/>`).join('');
const railUnder = plan.svgVectors.rails.map(pts => `<path d="${lineD(pts)}" stroke="${INK}" stroke-width="5.2"/>`).join('');
const railOver = plan.svgVectors.rails.map(pts => `<path d="${lineD(pts)}" stroke="#FFFDF6" stroke-width="2.8" stroke-dasharray="6 5"/>`).join('');
const zoneSvg = zones.map(z => `<rect class="z z-${z.t}" x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');
const gridSvg = zones.map(z => `<rect x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');

let labelSvg = '', ownerSvg = '';
zones.forEach(z => {
  const words = z.label.split(' ');
  const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [z.label];
  const maxChars = Math.max(...lines.map(s => s.length), z.owner ? z.owner.length * 0.85 : 0);
  const f = Math.max(7, Math.min(12.5, Math.floor(Math.min((z.w * C - 8) / (maxChars * 0.58), (z.h * C - 6) / ((lines.length + (z.owner ? 1 : 0)) * 1.18)) * 2) / 2));
  const of = Math.max(6.5, +(f * 0.82).toFixed(1)), lh = f * 1.12;
  const cx = (z.x + z.w / 2) * C, cy = (z.y + z.h / 2) * C;
  let y = cy - (lines.length * lh + (z.owner ? of * 1.15 : 0)) / 2 + lh * 0.78;
  lines.forEach(s => { labelSvg += `<text x="${cx}" y="${y.toFixed(1)}" font-size="${f}">${esc(s)}</text>`; y += lh; });
  if (z.owner) ownerSvg += `<text x="${cx}" y="${(y - lh + of * 1.15).toFixed(1)}" font-size="${of}">${esc(z.owner)}</text>`;
});
const regionSvg = regions.map(r => `<text x="${px(r.x)}" y="${px(r.y)}" font-size="${r.big ? 22 : 14}"${r.water ? ' class="water"' : ''}>${esc(r.name)}</text>`).join('');
const streetSvg = streets.map(s => `<text x="${px(s.x)}" y="${px(s.y)}">${esc(s.name)}</text>`).join('');

const zoneMapSvg = `<svg id="map" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(town.name)} Zone Map">
<defs>
<pattern id="p-sand" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="4" cy="5" r="1.1" fill="#DDBB70"/><circle cx="13" cy="13" r="1.1" fill="#DDBB70"/></pattern>
<pattern id="p-wave" width="44" height="22" patternUnits="userSpaceOnUse"><path d="M3,7q4,-4 8,0t8,0M25,18q4,-4 8,0t8,0" fill="none" stroke="#6FB6D8" stroke-width="1.2" stroke-linecap="round"/></pattern>
<pattern id="p-forest" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.4" fill="#86C27A"/><circle cx="17" cy="16" r="3.4" fill="#86C27A"/></pattern>
<pattern id="p-grid" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".3" stroke-width=".8"/></pattern>
<pattern id="p-grid-wide" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".09" stroke-width=".8"/></pattern>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="14"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="#E2F1CB"/>
<g id="terrain" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round">
${woodSvg}
${beachSvg}
${waterSvg}
${seaSvg}
${riverSvg}
</g>
<rect id="gridWide" width="${W}" height="${H}" fill="url(#p-grid-wide)"/>
<g id="localRoads" fill="none" stroke-linecap="round" stroke-linejoin="round">${localRoadSvg}</g>
<g id="rail" fill="none">${railUnder}${railOver}</g>
<g id="roads" fill="none" stroke-linecap="round" stroke-linejoin="round">${mainRoadUnder}${mainRoadOver}</g>
<g id="zones" stroke="${INK}" stroke-width="1.3" fill-opacity=".86">${zoneSvg}</g>
<g id="g-grid" fill="url(#p-grid)">${gridSvg}</g>
<g id="g-streets" class="street">${streetSvg}</g>
<g id="g-regions" class="region">${regionSvg}</g>
<g id="g-labels" class="zl">${labelSvg}</g>
<g id="g-owners" class="own">${ownerSvg}</g>
<g transform="translate(${px(76.6)} ${px(5.2)})"><circle r="24" fill="#FFFDF6" stroke="${INK}" stroke-width="1.3"/><path d="M0,-18L6,0L0,18L-6,0Z" fill="#FFFDF6" stroke="${INK}" stroke-width="1.2"/><path d="M0,-18L6,0H-6Z" fill="#E8826A" stroke="${INK}" stroke-width="1.2"/><text y="-28" class="fx" font-size="13">N</text></g>
</g>
<rect x=".7" y=".7" width="${W - 1.4}" height="${H - 1.4}" rx="14" fill="none" stroke="${INK}" stroke-width="1.4"/>
</svg>`;

const zmCss = fs.readFileSync(path.join(REPO, 'zone-map/build/page.css'), 'utf8');
const zmRuntime = fs.readFileSync(path.join(REPO, 'zone-map/build/runtime.js'), 'utf8');
const cardsHtml = zones.map(z => `<article class="card"><h3><span class="sw${z.t === 'emp' ? ' sw-dash' : ''}" style="background:${TMETA[z.t].fill}"></span>${esc(z.label)}${z.owner ? ` · ${esc(z.owner)}` : ''}</h3><p>${esc(z.use)}</p></article>`).join('\n    ');
const zoneMapHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(town.name)} — Agent Town Zone Map</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${zmCss}${Object.entries(TMETA).map(([k, v]) => `.z-${k}{fill:${v.fill}}`).join('')}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>${esc(town.name)} Zone Map</h1>
      <p class="lede">Generated from real OpenStreetMap data (${town.bbox.join(', ')}) onto Agent Town's 80×56 lot grid. <a href="${slug}-world-map.html">Open isometric World Map &rarr;</a></p>
    </div>
    <div class="toggle" role="group" aria-label="Map layers">
      <button id="tLabels" type="button" aria-pressed="true">Labels</button>
      <button id="tGrid" type="button" aria-pressed="true">Grid</button>
      <button id="tOwners" type="button" aria-pressed="true">Owners</button>
    </div>
  </header>
  <section aria-label="Map">
    <div class="mapbar">
      <p class="sec-note">1 square = 1 lot (80 × 56 lots). Real coastlines, rivers, woods, streets, and railways projected from OpenStreetMap.</p>
      <div class="zoom" role="group" aria-label="Zoom">
        <button id="zOut" type="button" aria-label="Zoom out">&minus;</button>
        <button id="zFit" type="button">Fit</button>
        <button id="zIn" type="button" aria-label="Zoom in">+</button>
        <span id="zPct" class="count" aria-live="polite">100%</span>
      </div>
    </div>
    <div class="paper" id="paper" tabindex="0" role="group" aria-label="Scrollable map">
${zoneMapSvg}
    </div>
  </section>
  <section>
    <div class="sec-head"><h2>Zones</h2><span class="count">${zones.length} zones from ${osm.elements.length} OSM features</span></div>
    <div class="grid">
    ${cardsHtml}
    </div>
  </section>
</div>
<script>
${zmRuntime}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, `${slug}-zone-map.html`), zoneMapHtml);
fs.writeFileSync(path.join(outDir, `${slug}-zone-map.svg`), zoneMapSvg.replace('<svg ', '<svg width="1600" height="1120" '));

// ---------- 7. Build standalone 240x168 Isometric World Map HTML (<slug>-world-map.html) ----------
const wmDir = path.join(REPO, 'world-map/build');
const pixelEngine = fs.readFileSync(path.join(REPO, 'pixel-art/pixel-engine.js'), 'utf8');
const kitcore = fs.readFileSync(path.join(wmDir, 'kitcore.js'), 'utf8');
const zoneKit = fs.readFileSync(path.join(REPO, 'zone-kit/zone-elements.js'), 'utf8');
const worldRuntime = fs.readFileSync(path.join(__dirname, 'world-runtime.js'), 'utf8');
const appJs = fs.readFileSync(path.join(wmDir, 'app.js'), 'utf8');
const pageCss = fs.readFileSync(path.join(wmDir, 'page.css'), 'utf8');
let pageHtml = fs.readFileSync(path.join(wmDir, 'page.html'), 'utf8');
pageHtml = pageHtml
  .replace('<h1>Agent Town World Map</h1>', `<h1>${esc(town.shortName)} — Agent Town World Map</h1>`)
  .replace(
    'The whole town as it looks in the game: every zone of the plan filled in with buildings, streets, nature and a few residents.',
    `Generated from real OpenStreetMap geography of ${esc(town.name)} (${esc(town.region)}). Switch between Cartoon, Clean, and NES 8-bit styles. <a href="${slug}-zone-map.html">View 2D Zone Map &rarr;</a>`
  );

// Strip heavy svgVectors from embedded World plan to keep HTML crisp & fast
const worldPlan = Object.assign({}, plan);
delete worldPlan.svgVectors;

const worldScript = `(() => {\n'use strict';\nconst MAP_PLAN = ${JSON.stringify(worldPlan)};\n${pixelEngine}\n${kitcore}\n${zoneKit}\n${worldRuntime}\n${appJs}\n})();`;
if (/<\/script/i.test(worldScript)) throw new Error('worldScript contains closing script tag');

const worldMapHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(town.shortName)} — Agent Town World Map</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${pageCss}</style>
</head>
<body>
${pageHtml}
<script>
${worldScript}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, `${slug}-world-map.html`), worldMapHtml);

console.log(`Generated ${town.name} (${slug}):`);
console.log(`  zones: ${zones.length} (${['com', 'res', 'civ', 'inf', 'grn', 'ind', 'emp'].map(t => `${t}:${zones.filter(z => z.t === t).length}`).join(' ')})`);
console.log(`  plan.json: ${fs.statSync(path.join(outDir, 'plan.json')).size} bytes`);
console.log(`  ${slug}-zone-map.html: ${zoneMapHtml.length} bytes`);
console.log(`  ${slug}-world-map.html: ${worldMapHtml.length} bytes`);
