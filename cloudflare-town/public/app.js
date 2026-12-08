// Agent Town live viewer: draws the town that runs in the Durable Object and lets people look around in it.
// The page only listens. It opens one WebSocket, sends nothing over it but pings, and moves nothing but its own camera (which can also walk around as a cat).
(async () => {
'use strict';

const $ = id => document.getElementById(id);
const SLUG = (new URLSearchParams(location.search).get('town') || 'kamakura').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'kamakura';
const API = '/api/town/' + SLUG;
const Engine = window.AgentTownEngine;
const cv = $('map'), ctx = cv.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d');
const t = (k, v) => String(OBSERVER_STR.en[k] || k).replace(/\{(\w+)\}/g, (m, n) => (v && v[n] != null ? v[n] : m));
const pref = { get(k, d) { try { return localStorage.getItem('atlive-' + k) || d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('atlive-' + k, v); } catch { /* private window */ } } };
const opt = { style: ['stack', 'cartoon', 'clean', 'pixel'].includes(pref.get('style')) ? pref.get('style') : 'stack', labels: pref.get('labels', '1') === '1', grid: pref.get('grid', '0') === '1' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const iso = (x, y) => [(x - y) * 32, (x + y) * 16 - (W.elev ? W.elev(x, y) : 0)]; // a spot on the ground, hills and bridges included, in world pixels

// ---------- the town, as last heard from the server ----------
let plan, town = null; // { tick, residents, journal }
if (window.OFFLINE_TOWN && window.OFFLINE_TOWN.plan) {
  plan = window.OFFLINE_TOWN.plan;
} else {
  try {
    const r = await fetch(API + '/plan'); if (!r.ok) throw new Error('the server answered ' + r.status);
    plan = await r.json();
  } catch (e) { $('loading').textContent = 'The town could not be opened: ' + e.message + '. Reload the page to try again.'; return; }
}
Engine.setOutlines(opt.style !== 'clean');
const W = Engine.createWorld(plan, { noStaticResidents: true });
const stackView = (window.StackTown && W.H) ? new window.StackTown.StackView({ W, keyOf: o => TownLens.keyOf(o) }) : null;
if (!stackView && opt.style === 'stack') opt.style = 'pixel';
const is3D = () => opt.style === 'stack' && !!stackView;
const name = plan.shortName || plan.name || SLUG;
$('townName').textContent = name; document.title = name + ' · Agent Town';

const seen = new Map(); // resident id -> { x, y: where it is drawn, from, way: tiles still to walk, t0, preset }
let msPerMin = 6000, tickAt = performance.now(), lastClockSec = -1; // 1 real second = 10 town seconds (6000 ms per town minute)
let logRev = 0;
function walkTo(r, i, jump) {
  let v = seen.get(r.id); if (!v) { v = { x: r.x, y: r.y, preset: Engine.findPreset(r.name, r.species, i) }; seen.set(r.id, v); jump = true; }
  v.way = [];
  if (jump || Math.hypot(r.x - v.x, r.y - v.y) > 40) { v.x = r.x; v.y = r.y; return; }
  const pts = [[v.x, v.y], ...(r.trail.length ? r.trail : [[r.x, r.y]])]; let d = 0;
  v.way = pts.map((p, j) => { if (j) d += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]); return [p[0], p[1], d]; });
  if (d < 0.01) v.way = []; v.t0 = performance.now();
}
function moveResidents(now) {
  for (const v of seen.values()) {
    if (!v.way || !v.way.length) continue;
    const w = v.way, end = w[w.length - 1], f = Math.min(1, (now - v.t0) / (msPerMin + 50)), at = end[2] * f; let i = 1; while (i < w.length - 1 && w[i][2] < at) i++;
    const a = w[i - 1], b = w[i], k = b[2] > a[2] ? clamp((at - a[2]) / (b[2] - a[2]), 0, 1) : 1; v.x = a[0] + (b[0] - a[0]) * k; v.y = a[1] + (b[1] - a[1]) * k;
    if (f >= 1) v.way = [];
  }
}
function hear(m) {
  if (m.type === 'snapshot') { const fresh = !town; if (m.snapshot.realMsPerGameMinute) msPerMin = m.snapshot.realMsPerGameMinute; tickAt = performance.now(); lastClockSec = -1; town = { tick: m.snapshot.tick, residents: m.snapshot.residents, journal: m.snapshot.journal.slice() }; logRev++; town.residents.forEach((r, i) => walkTo(r, i, fresh)); }
  else if (m.type === 'diff' && town) { tickAt = performance.now(); lastClockSec = -1; town.tick = m.tick; town.residents = m.residents; if (m.newJournal.length) { town.journal = town.journal.concat(m.newJournal).slice(-800); logRev++; } town.residents.forEach((r, i) => walkTo(r, i, false)); }
  else return;
  if (UI) UI.render();
}

// ---------- canvas and raster cache ----------
const [WX0, WY0, WX1, WY1] = W.BOUNDS || [-W.ROWS * 32 - 64, -340, W.COLS * 32 + 64, (W.COLS + W.ROWS) * 16 + 64], WW = WX1 - WX0, WH = WY1 - WY0;
const RISE = Math.max(340, (W.MAXH || 0) + 130), SKIRT = W.BOUNDS ? 140 : 20; // how far a map with terrain height reaches above and below its flat outline
const T = 512, LEVELS = [0.25, 0.5, 1, 2], PIXEL_LEVELS = [0.25, 0.5], BS = 0.125, ZMAX = 1.8, START_ZOOM = 0.6;
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cam = { x: 0, y: 0, z: START_ZOOM, anim: null, chase: null };
let dpr = 1, vw = 1280, vh = 800, moving = 0, edge = { l: 0, r: 0, t: 0, b: 0 }, UI = null;

// Base overview canvas (1/8 scale)
const base = document.createElement('canvas');
base.width = Math.ceil(WW * BS);
base.height = Math.ceil(WH * BS);
const bctx = base.getContext('2d');
let basePieces = [], baseTotal = 0;

function baseFlat() {
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, base.width, base.height);
  if (opt.style === 'pixel' && window.PixelArt) {
    const pctx = window.PixelArt.createPixelCtx(base.width, base.height, { palette: 'nes', dither: false, outline: false });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(pctx, WX0, WY0, WX1, WY1, 2);
    pctx.blitTo(base, 1);
  } else {
    bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(bctx, WX0, WY0, WX1, WY1, 2);
  }
  basePieces = [];
  const nx = 8, ny = 5;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const px0 = Math.round(base.width * i / nx), px1 = Math.round(base.width * (i + 1) / nx);
      const py0 = Math.round(base.height * j / ny), py1 = Math.round(base.height * (j + 1) / ny);
      basePieces.push([WX0 + px0 / BS, WY0 + py0 / BS, WX0 + px1 / BS, WY0 + py1 / BS, px0, py0, px1, py1]);
    }
  }
  const cx = cam.x, cy = cam.y;
  basePieces.sort((a, b) =>
    Math.hypot((a[0] + a[2]) / 2 - cx, (a[1] + a[3]) / 2 - cy) -
    Math.hypot((b[0] + b[2]) / 2 - cx, (b[1] + b[3]) / 2 - cy)
  );
  baseTotal = basePieces.length;
}

function basePiece() {
  const p = basePieces.shift();
  if (!p) return;
  if (opt.style === 'pixel' && window.PixelArt) {
    const px0 = p[4], py0 = p[5], pw = p[6] - px0, ph = p[7] - py0;
    if (pw <= 0 || ph <= 0) return;
    const pctx = window.PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS - px0, -WY0 * BS - py0);
    W.render(pctx, p[0], p[1], p[2], p[3], 1);
    const img = bctx.createImageData(pw, ph);
    img.data.set(pctx.getBuffer());
    bctx.putImageData(img, px0, py0);
    return;
  }
  bctx.save();
  bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
  bctx.beginPath();
  bctx.rect(p[0], p[1], p[2] - p[0], p[3] - p[1]);
  bctx.clip();
  W.render(bctx, p[0], p[1], p[2], p[3], 1);
  bctx.restore();
}

// Tile cache
const cache = new Map(), pool = [];
let wanted = [], cap = 64;
const EMPTY = 1;

function isEmpty(x0, y0, x1, y1) {
  const c = [[x0 - 40, y0 - SKIRT], [x1 + 40, y0 - SKIRT], [x0 - 40, y1 + RISE], [x1 + 40, y1 + RISE]]
    .map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  return c.every(p => p[0] < 0) || c.every(p => p[1] < 0) || c.every(p => p[0] > W.COLS) || c.every(p => p[1] > W.ROWS);
}

function makeTile(L, i, j) {
  const s = T / L, x0 = WX0 + i * s, y0 = WY0 + j * s;
  if (isEmpty(x0, y0, x0 + s, y0 + s)) return EMPTY;
  const c = pool.pop() || document.createElement('canvas');
  if (c.width !== T) { c.width = T; c.height = T; }
  if (opt.style === 'pixel' && window.PixelArt) {
    const pctx = window.PixelArt.createPixelCtx(T, T, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
    W.render(pctx, x0, y0, x0 + s, y0 + s, L <= 0.25 ? 1 : 0);
    pctx.blitTo(c, 1);
    return c;
  }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, T, T);
  g.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
  W.render(g, x0, y0, x0 + s, y0 + s, L <= 0.25 ? 1 : 0);
  return c;
}

function touch(key) {
  const v = cache.get(key);
  if (v !== undefined) { cache.delete(key); cache.set(key, v); }
  return v;
}
function trim() {
  while (cache.size > cap) {
    const k = cache.keys().next().value, v = cache.get(k);
    cache.delete(k);
    if (v !== EMPTY && pool.length < 16) pool.push(v);
  }
}
function clearTiles() {
  cache.forEach(v => { if (v !== EMPTY && pool.length < 16) pool.push(v); });
  cache.clear();
}


// ---------- camera: the one thing a viewer can move ----------
const offX = () => (edge.l - edge.r) / 2, offY = () => (edge.t - edge.b) / 2; // from the middle of the window to the middle of the visible map
const fitZoom = () => Math.min((vw - edge.l - edge.r) / WW, (vh - edge.t - edge.b) / WH), zmin = () => fitZoom() * 0.9;
const wxAt = px => (px - vw / 2) / cam.z + cam.x, wyAt = py => (py - vh / 2) / cam.z + cam.y;
const toScreen = (wx, wy) => [(wx - cam.x) * cam.z + vw / 2, (wy - cam.y) * cam.z + vh / 2];
const ease = f => f * f * (3 - 2 * f), mixLog = (a, b, e) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e);
function keepIn() { cam.z = clamp(cam.z, zmin(), ZMAX); cam.x = clamp(cam.x, WX0 - edge.l / cam.z, WX1 + edge.r / cam.z); cam.y = clamp(cam.y, WY0, WY1 + edge.b / cam.z); }
function setView(x, y) { cam.anim = null; cam.x = x; cam.y = y; keepIn(); moving = performance.now(); }
function sync2DFrom3D() {
  if (!stackView) return;
  const p = iso(stackView.cam.cx, stackView.cam.cy);
  cam.x = p[0] - offX() / cam.z; cam.y = p[1] - offY() / cam.z; keepIn();
}
function sync3DFrom2D() {
  if (!stackView) return;
  const wx = cam.x + offX() / cam.z, wy = cam.y + offY() / cam.z;
  const tile = W.pick ? W.pick(wx, wy) : [wx / 64 + wy / 32, wy / 32 - wx / 64];
  stackView.setCenter(tile[0] + 0.5, tile[1] + 0.5);
  stackView.cam.zoom = stackView.zoomFrom2D(cam.z, dpr);
}
function zoomAt(px, py, f) {
  if (is3D()) {
    const before = stackView.unprojectTile(px, py, dpr);
    cam.z = clamp(cam.z * f, zmin(), ZMAX);
    stackView.cam.zoom = stackView.zoomFrom2D(cam.z, dpr);
    if (cam.chase) { cam.chase.t0 = -1e9; cam.chase.z = cam.z; moving = performance.now(); return; }
    stackView.renderer.setCamera(stackView.cam, cv.width, cv.height);
    const after = stackView.unprojectTile(px, py, dpr);
    stackView.setCenter(stackView.cam.cx + (before[0] - after[0]), stackView.cam.cy + (before[1] - after[1]));
    sync2DFrom3D(); moving = performance.now(); return;
  }
  if (cam.chase) { cam.chase.t0 = -1e9; cam.z = clamp(cam.z * f, zmin(), ZMAX); cam.chase.z = cam.z; moving = performance.now(); return; }
  const wx = wxAt(px), wy = wyAt(py); cam.z = clamp(cam.z * f, zmin(), ZMAX); cam.x = wx - (px - vw / 2) / cam.z; cam.y = wy - (py - vh / 2) / cam.z; keepIn(); moving = performance.now();
}
function flyTo(wx, wy, z, dur) {
  const put = e => {
    cam.z = e.z; cam.x = e.x - offX() / e.z; cam.y = e.y - offY() / e.z; keepIn();
    if (is3D()) sync3DFrom2D();
  };
  if (reduce) { cam.anim = null; put({ x: wx, y: wy, z }); return; }
  const a = { x: cam.x + offX() / cam.z, y: cam.y + offY() / cam.z, z: cam.z }, t0 = performance.now();
  cam.anim = now => { const f = clamp((now - t0) / dur, 0, 1), e = ease(f); put({ x: a.x + (wx - a.x) * e, y: a.y + (wy - a.y) * e, z: mixLog(a.z, z, e) }); moving = now; if (f >= 1) cam.anim = null; };
}
function zoomBy(f) {
  const z = clamp(cam.z * f, zmin(), ZMAX);
  if (cam.chase) Object.assign(cam.chase, { z, from: { x: cam.x, y: cam.y, z: cam.z }, t0: performance.now(), dur: 260 }); else flyTo(cam.x + offX() / cam.z, cam.y + offY() / cam.z, z, 260);
}
function chase(id) { cam.anim = null; cam.chase = id ? { id, z: cam.z < 0.45 ? 0.85 : cam.z, from: { x: cam.x, y: cam.y, z: cam.z }, t0: performance.now(), dur: reduce ? 1 : 900 } : null; }
let lastFrame = 0;
function moveCam(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.1); lastFrame = now;
  if (stackView) stackView.tick(now);
  if (cam.anim) { cam.anim(now); return; }
  const c = cam.chase, v = c && seen.get(c.id); if (!v) return;
  if (is3D()) {
    const f = (now - c.t0) / c.dur;
    if (f < 1) {
      const e = ease(Math.max(0, f));
      cam.z = mixLog(c.from.z, c.z, e);
      stackView.cam.zoom = stackView.zoomFrom2D(cam.z, dpr);
      const k = 1 - Math.exp(-dt * 9);
      stackView.setCenter(stackView.cam.cx + (v.x + 0.5 - stackView.cam.cx) * k, stackView.cam.cy + (v.y + 0.5 - stackView.cam.cy) * k);
    } else {
      const k = 1 - Math.exp(-dt * 9);
      stackView.setCenter(stackView.cam.cx + (v.x + 0.5 - stackView.cam.cx) * k, stackView.cam.cy + (v.y + 0.5 - stackView.cam.cy) * k);
    }
    sync2DFrom3D();
    return;
  }
  const p = iso(v.x + 0.5, v.y + 0.5), at = z => [p[0] - offX() / z, p[1] - 24 - offY() / z], f = (now - c.t0) / c.dur;
  if (f < 1) { const e = ease(Math.max(0, f)), z = mixLog(c.from.z, c.z, e), q = at(z); cam.z = z; cam.x = c.from.x + (q[0] - c.from.x) * e; cam.y = c.from.y + (q[1] - c.from.y) * e; moving = now; }
  else { const k = 1 - Math.exp(-dt * 9), q = at(cam.z); cam.x += (q[0] - cam.x) * k; cam.y += (q[1] - cam.y) * k; }
  keepIn();
}
function resize() {
  vw = cv.clientWidth || 1280; vh = cv.clientHeight || 800; dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(vw * dpr), h = Math.round(vh * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const mw = mini.clientWidth || 320, mh = Math.round(mw * WH / WW), bw = Math.round(mw * dpr), bh = Math.round(mh * dpr); mini.style.height = mh + 'px';
  if (mini.width !== bw || mini.height !== bh) { mini.width = bw; mini.height = bh; }
  cap = clamp(Math.ceil((cv.width / T + 2) * (cv.height / T + 2) * 2.5), 56, 180);
}

// ---------- which building is which ----------
const zoneById = new Map(W.zones.map((z, i) => [plan.zones[i].id, z])), zoneAt = (x, y) => { const i = W.info(clamp(Math.floor(x), 0, W.COLS - 1), clamp(Math.floor(y), 0, W.ROWS - 1)); return i && i.zone; };
const areaAt = (x, y) => { const i = W.info(clamp(Math.floor(x), 0, W.COLS - 1), clamp(Math.floor(y), 0, W.ROWS - 1)); return i ? (i.zone ? i.zone.label || 'Empty lot' : i.name) : ''; };
const buildings = W.OBJ.filter(o => TownLens.isBuilding(o)), mid = o => [o.x + (o.w - 1) / 2, o.y + (o.h - 1) / 2], inZone = new Map();
const indoors = new Uint8Array(W.COLS * W.ROWS); // tiles under a roof: whoever is there is inside
for (const o of buildings) {
  const z = zoneAt(...mid(o)); if (z) { if (!inZone.has(z)) inZone.set(z, []); inZone.get(z).push(o); }
  for (let y = Math.floor(o.y); y < o.y + o.h; y++) for (let x = Math.floor(o.x); x < o.x + o.w; x++) if (x >= 0 && y >= 0 && x < W.COLS && y < W.ROWS) indoors[y * W.COLS + x] = 1;
}
for (const o of buildings) { const z = zoneAt(...mid(o)); if (o.kit === 'block' && z && z.style === 'hospital') o.key = 'k:block/ward'; }
const SIGN = { trainstation: ['k:station', 'k:halt'], townhall: ['k:cityhall'], library: ['k:library'], school: ['k:school'], shrine: ['k:hall/shrine'], island: ['k:hall/shrine'], temple: ['k:hall', 'k:hall/shrine'], hotel: ['k:block/hotel'], market: ['k:market'] };
const signed = new Map(); // a station, school or temple hall carries the name of its zone: the largest one, if there are several
plan.zones.forEach(z => { const keys = ['b:' + z.style, ...(SIGN[z.style] || [])], o = (inZone.get(zoneById.get(z.id)) || []).filter(b => keys.includes(TownLens.keyOf(b))).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (o) signed.set(o, z); });
const homeOf = new Map(); // resident id -> the house it lives in
function settleHomes() {
  const used = new Map();
  for (const r of town.residents) { const all = inZone.get(zoneById.get(r.homeZoneId)) || [], homes = all.filter(b => TownLens.entry(b) && TownLens.entry(b).beh === 'home'), list = homes.length ? homes : all, n = used.get(r.homeZoneId) || 0; used.set(r.homeZoneId, n + 1); if (list.length) homeOf.set(r.id, list[n % list.length]); }
}
const atHome = r => r.state === 'asleep' || r.state === 'home';
const SHOP = { baker: ['b:bakery', 'k:shop/bakery'], 'shop clerk': ['b:supermarket', 'b:bookshop', 'k:shop/books', 'k:shop/crafts'], grocer: ['b:supermarket', 'k:market', 'k:shop/bento'], barista: ['b:cafe', 'b:bookcafe', 'k:shop/coffee', 'k:shop/matcha', 'k:shop/tea'], teacher: ['b:school', 'k:school'], student: ['b:school', 'k:school'], nurse: ['b:hospital', 'b:clinic'], 'mail carrier': ['b:postoffice', 'b:trainstation', 'k:station', 'k:halt'] };
const isOpen = o => { const e = TownLens.entry(o), m = town.tick % 1440; return !e || e.beh !== 'open' || (m >= e.from && m < e.to); };
function buildingOf(r) { // at work: the building that fits the job. Otherwise the nearest one that is open at the place they are visiting
  if (r.state === 'walk') return null; if (atHome(r) && homeOf.has(r.id)) return homeOf.get(r.id);
  const list = inZone.get(zoneAt(r.x, r.y)) || [];
  if (r.state === 'work') for (const k of SHOP[r.role] || []) { const o = list.find(b => TownLens.keyOf(b) === k); if (o) return o; }
  let best = null, bd = 1e9; for (const o of list) { if (!isOpen(o) || TownLens.entry(o) && TownLens.entry(o).beh === 'home') continue; const d = TownLens.distTo(o, r.x, r.y); if (d < bd) { bd = d; best = o; } }
  return bd <= 6 ? best : null;
}
const hidden = (r, v) => r.state === 'asleep' || !!indoors[Math.round(v.y) * W.COLS + Math.round(v.x)];

// ---------- drawing ----------
const FD = "Fredoka, 'Trebuchet MS', sans-serif", FB = 'Inter, system-ui, sans-serif';
function pill(s, x, y, bg, fg, size, bold, placed) {
  ctx.font = `${bold ? 600 : 500} ${size}px ${FD}`; const w = ctx.measureText(s).width + 14, h = size + 8, bx = x - w / 2, by = y - h / 2;
  if (placed) { if (placed.some(q => bx < q[0] + q[2] + 4 && q[0] < bx + w + 4 && by < q[1] + q[3] + 3 && q[1] < by + h + 3)) return; placed.push([bx, by, w, h]); }
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y + 0.5);
}
const MARKED = W.zones.some(z => z.mark); // landmarks: the only zones named when the whole map is in view
const LABELS = [
  ...W.REGIONS.map(r => ({ text: r.name, x: r.x, y: r.y, min: 0, plain: true, pri: r.big ? 0 : 3 })),
  ...W.zones.filter(z => z.t !== 'emp' && z.label).sort((a, b) => b.W * b.H - a.W * a.H).map(z => ({ text: z.label, x: z.X + z.W / 2, y: z.Y + z.H / 2, min: MARKED && !z.mark ? 0.14 : 0, pri: z.mark ? 0.5 : 1 })),
  ...W.STREETS.map(s => ({ text: s.name, x: s.x, y: s.y, min: 0.3, plain: true, pri: 4 })),
].sort((a, b) => a.pri - b.pri);
function drawLabels(projFn) {
  const placed = [], f = UI.following && seen.get(UI.following);
  if (f && f.sx != null) placed.push([f.sx - 30, f.sy - 50 * cam.z, 60, 90 * cam.z]); // never cover the one being followed
  for (const l of LABELS) {
    if (cam.z < l.min) continue;
    const q = projFn ? projFn(l.x, l.y) : toScreen(...iso(l.x, l.y));
    if (q[0] < -80 || q[1] < -20 || q[0] > vw + 80 || q[1] > vh + 20) continue;
    if (!l.plain) { pill(l.text, q[0], q[1], 'rgba(44,35,56,.84)', '#FFFFFF', cam.z >= 0.4 ? 12 : 11, true, placed); continue; }
    ctx.font = `600 ${l.pri ? 12 : 15}px ${FD}`; const w = ctx.measureText(l.text).width + 8, b = [q[0] - w / 2, q[1] - 10, w, 20];
    if (placed.some(p => b[0] < p[0] + p[2] + 4 && p[0] < b[0] + w + 4 && b[1] < p[1] + p[3] + 3 && p[1] < b[1] + 23)) continue; placed.push(b);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,253,246,.92)'; ctx.strokeText(l.text, q[0], q[1]); ctx.fillStyle = '#3B2F45'; ctx.fillText(l.text, q[0], q[1]);
  }
}
function wrap(s, n) { const out = []; let line = ''; for (const w of s.split(' ')) { if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out.slice(0, 3); }
function bubble(s, x, y) { // what someone says, above the name pill at (x, y)
  const lines = wrap(s, 28); ctx.font = `500 12px ${FB}`; let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width); bw += 16;
  const bh = lines.length * 15 + 9, bx = clamp(x - bw / 2, 4, Math.max(4, vw - bw - 4)), by = y - 14 - bh; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#3B2F45'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#2C2338'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 12 + i * 15));
}
function drawResidents() {
  const fid = UI.following, list = town.residents.map(r => ({ r, v: seen.get(r.id) })).sort((a, b) => a.v.x + a.v.y - b.v.x - b.v.y), tags = [];
  for (const { r, v } of list) {
    const inn = hidden(r, v), w = r.state === 'asleep' && homeOf.has(r.id) ? iso(...mid(homeOf.get(r.id)).map(n => n + 0.5)) : iso(v.x + 0.5, v.y + 0.5), p = toScreen(w[0], w[1]), me = r.id === fid; v.sx = null;
    if (p[0] < -90 || p[1] < -110 || p[0] > vw + 90 || p[1] > vh + 90) continue;
    if (cam.z < 0.2) { ctx.beginPath(); ctx.arc(p[0], p[1], me ? 7 : 5, 0, Math.PI * 2); ctx.fillStyle = me ? '#F2C14E' : r.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2C2338'; ctx.stroke(); v.sx = p[0]; v.sy = p[1]; if (me) tags.push([r, p, p[1] - 18]); continue; }
    if (inn) { if (me) tags.push([r, p, p[1] - 40 * cam.z, true]); continue; }
    if (me) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 17 * cam.z, 8.5 * cam.z, 0, 0, Math.PI * 2); ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = Math.max(2, 3.5 * cam.z); ctx.stroke(); }
    const sp = opt.style === 'pixel' && Engine.getResidentSprite8Bit(v.preset);
    if (sp) { const k = cam.z / 0.5; ctx.imageSmoothingEnabled = false; ctx.drawImage(sp.canvas, Math.round(p[0] - sp.anchorX * k), Math.round(p[1] - sp.anchorY * k), Math.round(sp.w * k), Math.round(sp.h * k)); }
    else { ctx.save(); ctx.translate(p[0], p[1] - (v.way && v.way.length ? Math.abs(Math.sin(lastFrame / 110)) * 2 * cam.z : 0)); ctx.scale(cam.z, cam.z); Engine.drawResidentVector(ctx, v.preset, 0, 0); ctx.restore(); }
    v.sx = p[0]; v.sy = p[1] - 28 * cam.z; tags.push([r, p, p[1] - 64 * cam.z]);
  }
  return () => {
    for (const [r, p, y, inn] of tags) {
      const me = r.id === fid; if (cam.z < 0.28 && !me) continue;
      pill(inn ? `${r.name} is inside: ${low(r.activity)}` : r.name, p[0], y, me ? '#F2C14E' : 'rgba(255,255,255,.94)', '#2C2338', me ? 12 : 10.5, me);
      if (!r.bubble || inn || cam.z < 0.35) continue;
      bubble(r.bubble.text, p[0], y);
    }
  };
}
function drawGrid() { // single tiles up close, 3-tile plots further out, and always the 16-tile chunks; the lines follow the ground
  const C = W.COLS, R = W.ROWS, k = cam.z, ox = vw / 2 - cam.x * k, oy = vh / 2 - cam.y * k, X = (x, y) => (x - y) * 32 * k + ox, Y = (x, y) => ((x + y) * 16 - (W.H ? W.H[y * (C + 1) + x] : 0)) * k + oy;
  const line = (x, y, dx, dy, n) => {
    let pen = false, px = X(x, y), py = Y(x, y);
    for (let i = 1; i <= n; i++) {
      const qx = X(x + dx * i, y + dy * i), qy = Y(x + dx * i, y + dy * i), off = Math.max(px, qx) < 0 || Math.min(px, qx) > vw || Math.max(py, qy) < 0 || Math.min(py, qy) > vh;
      if (off) pen = false; else { if (!pen) ctx.moveTo(px, py); ctx.lineTo(qx, qy); pen = true; }
      px = qx; py = qy;
    }
  };
  const pass = (step, width, alpha) => {
    ctx.beginPath(); for (let x = 0; x <= C; x += step) line(x, 0, 0, 1, R); for (let y = 0; y <= R; y += step) line(0, y, 1, 0, C);
    ctx.lineWidth = width; ctx.strokeStyle = `rgba(59,47,69,${alpha})`; ctx.stroke();
  };
  ctx.lineCap = 'butt'; if (k >= 0.12) pass(k >= 0.45 ? 1 : W.S, 1, 0.22);
  pass(W.CH, k >= 0.3 ? 2 : 1.4, 0.45);
}
function drawGrid3D() {
  const C = W.COLS, R = W.ROWS, k = cam.z, HK = window.StackTown.HK;
  const pt = (x, y) => stackView.projectCss(x, y, (W.H ? W.H[y * (C + 1) + x] : 0) * HK, dpr);
  const line = (x, y, dx, dy, n) => {
    let pen = false, p = pt(x, y);
    for (let i = 1; i <= n; i++) {
      const q = pt(x + dx * i, y + dy * i), off = Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > vw || Math.max(p[1], q[1]) < 0 || Math.min(p[1], q[1]) > vh;
      if (off) pen = false; else { if (!pen) ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); pen = true; }
      p = q;
    }
  };
  const pass = (step, width, alpha) => {
    ctx.beginPath(); for (let x = 0; x <= C; x += step) line(x, 0, 0, 1, R); for (let y = 0; y <= R; y += step) line(0, y, 1, 0, C);
    ctx.lineWidth = width; ctx.strokeStyle = `rgba(59,47,69,${alpha})`; ctx.stroke();
  };
  ctx.lineCap = 'butt'; if (k >= 0.18) pass(k >= 0.55 ? 1 : W.S, 1, 0.22);
  pass(W.CH, k >= 0.3 ? 2 : 1.4, 0.45);
}
function draw3D(now) {
  const cw = cv.width, chh = cv.height, sky = '#BFD9E6';
  stackView.cam.zoom = stackView.zoomFrom2D(cam.z, dpr);
  const dyn = stackView.buildDyn(town.residents, seen, hidden, now);
  let hoverTarget = null;
  if (UI.hover) {
    if (UI.hover.instId != null) hoverTarget = UI.hover.instId;
    else if (UI.hover.resident) {
      const di = dyn.findIndex(d => d.id === UI.hover.resident);
      if (di >= 0) hoverTarget = { dyn: di, key: UI.hover.resident };
    }
  }
  stackView.render(ctx, cw, chh, dpr, dyn, hoverTarget, offX(), offY());
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opt.grid) drawGrid3D();

  // Resident overlays (follow ring, zoomed-out dots, name pills, speech bubbles)
  const fid = UI.following, tags = [];
  for (const r of town.residents) {
    const v = seen.get(r.id); if (!v) continue;
    const inn = hidden(r, v), me = r.id === fid; v.sx = null;
    const tx = (r.state === 'asleep' && homeOf.has(r.id) ? mid(homeOf.get(r.id))[0] : v.x) + 0.5;
    const ty = (r.state === 'asleep' && homeOf.has(r.id) ? mid(homeOf.get(r.id))[1] : v.y) + 0.5;
    const tz = stackView.groundZ(tx, ty);
    const p = stackView.projectCss(tx, ty, tz, dpr);
    const head = stackView.projectCss(tx, ty, tz + 23, dpr);
    if (p[0] < -90 || p[1] < -110 || p[0] > vw + 90 || p[1] > vh + 90) continue;
    if (cam.z < 0.2) {
      ctx.beginPath(); ctx.arc(p[0], p[1], me ? 7 : 5, 0, Math.PI * 2); ctx.fillStyle = me ? '#F2C14E' : r.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2C2338'; ctx.stroke();
      v.sx = p[0]; v.sy = p[1]; if (me) tags.push([r, p, p[1] - 18, false]); continue;
    }
    if (inn) { if (me) tags.push([r, p, head[1] - 16, true]); continue; }
    if (me) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 16 * cam.z, 8 * cam.z, 0, 0, Math.PI * 2); ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = Math.max(2, 3.2 * cam.z); ctx.stroke(); }
    v.sx = head[0]; v.sy = (p[1] + head[1]) / 2;
    tags.push([r, head, head[1] - 12, false]);
  }

  const nt = nightAmt();
  if (nt > 0) { ctx.fillStyle = `rgba(24,30,78,${0.4 * nt})`; ctx.fillRect(0, 0, vw, vh); }
  if (opt.labels) drawLabels((x, y) => stackView.projectCss(x, y, stackView.groundZ(x, y) + 18, dpr));
  for (const [r, p, y, inn] of tags) {
    const me = r.id === fid; if (cam.z < 0.28 && !me) continue;
    pill(inn ? `${r.name} is inside: ${low(r.activity)}` : r.name, p[0], y, me ? '#F2C14E' : 'rgba(255,255,255,.94)', '#2C2338', me ? 12 : 10.5, me);
    if (!r.bubble || inn || cam.z < 0.35) continue;
    bubble(r.bubble.text, p[0], y);
  }

  // Minimap with rotated 3D viewport quad
  const mw = mini.width, mh = mini.height;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.imageSmoothingEnabled = false; mctx.fillStyle = sky; mctx.fillRect(0, 0, mw, mh); mctx.drawImage(base, 0, 0, mw, mh);
  const corners = [[edge.l, edge.t], [vw - edge.r, edge.t], [vw - edge.r, vh - edge.b], [edge.l, vh - edge.b]].map(([sx, sy]) => {
    const t = stackView.unprojectTile(sx, sy, dpr), w = iso(t[0], t[1]);
    return [(w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh];
  });
  mctx.beginPath(); corners.forEach((q, i) => (i ? mctx.lineTo(q[0], q[1]) : mctx.moveTo(q[0], q[1]))); mctx.closePath();
  mctx.lineWidth = 3.5 * dpr; mctx.strokeStyle = '#3B2F45'; mctx.stroke(); mctx.lineWidth = 1.5 * dpr; mctx.strokeStyle = '#FFFFFF'; mctx.stroke();
  for (const p of town.residents.slice().sort((a, b) => (a.id === fid) - (b.id === fid))) { const v = seen.get(p.id), w = iso(v.x + 0.5, v.y + 0.5), me = p.id === fid; mctx.beginPath(); mctx.arc((w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh, (me ? 5.5 : 3.6) * dpr, 0, Math.PI * 2); mctx.fillStyle = me ? '#F2C14E' : p.color; mctx.fill(); mctx.lineWidth = 1.4 * dpr; mctx.strokeStyle = '#2C2338'; mctx.stroke(); }
}
function nightAmt() { const h = (town.tick % 1440) / 60; return h >= 20 || h < 5 ? 1 : h >= 18 ? (h - 18) / 2 : h < 6.5 ? (6.5 - h) / 1.5 : 0; }
function draw(now) {
  if (is3D()) { draw3D(now); return; }
  const k = cam.z * dpr, cw = cv.width, chh = cv.height, isPixel = opt.style === 'pixel', sky = isPixel ? '#A8CCFF' : '#BFD9E6';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = sky; ctx.fillRect(0, 0, cw, chh);
  const dx = wx => (wx - cam.x) * k + cw / 2;
  const dy = wy => (wy - cam.y) * k + chh / 2;
  ctx.imageSmoothingEnabled = !isPixel;
  ctx.drawImage(base, dx(WX0), dy(WY0), WW * k, WH * k);

  wanted = [];
  if (k > BS * 1.25) {
    const lvls = isPixel ? PIXEL_LEVELS : LEVELS;
    const L = lvls.find(l => l >= k * 0.8) || lvls[lvls.length - 1];
    const s = T / L;
    const x0 = wxAt(0), x1 = wxAt(vw), y0 = wyAt(0), y1 = wyAt(vh);
    const i0 = Math.max(0, Math.floor((x0 - WX0) / s));
    const i1 = Math.min(Math.ceil(WW / s) - 1, Math.floor((x1 - WX0) / s));
    const j0 = Math.max(0, Math.floor((y0 - WY0) / s));
    const j1 = Math.min(Math.ceil(WH / s) - 1, Math.floor((y1 - WY0) / s));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const key = L + ':' + i + ':' + j;
        const t = touch(key);
        const X = Math.round(dx(WX0 + i * s));
        const Y = Math.round(dy(WY0 + j * s));
        const X1 = Math.round(dx(WX0 + (i + 1) * s));
        const Y1 = Math.round(dy(WY0 + (j + 1) * s));
        if (t === EMPTY) continue;
        if (t) { ctx.drawImage(t, X, Y, X1 - X, Y1 - Y); continue; }
        wanted.push([L, i, j, key, Math.hypot(WX0 + (i + 0.5) * s - cam.x, WY0 + (j + 0.5) * s - cam.y)]);
        const pL = L / 2, pk2 = pL + ':' + (i >> 1) + ':' + (j >> 1), pt = cache.get(pk2);
        if (pt && pt !== EMPTY) {
          ctx.drawImage(pt, (i & 1) * T / 2, (j & 1) * T / 2, T / 2, T / 2, X, Y, X1 - X, Y1 - Y);
        } else {
          const cL = L * 2;
          for (let b = 0; b < 2; b++) {
            for (let a = 0; a < 2; a++) {
              const ct = cache.get(cL + ':' + (i * 2 + a) + ':' + (j * 2 + b));
              if (ct && ct !== EMPTY) {
                const hx = Math.round(X + (X1 - X) * a / 2);
                const hy = Math.round(Y + (Y1 - Y) * b / 2);
                ctx.drawImage(ct, hx, hy, Math.round(X + (X1 - X) * (a + 1) / 2) - hx, Math.round(Y + (Y1 - Y) * (b + 1) / 2) - hy);
              }
            }
          }
        }
      }
    }
    wanted.sort((a, b) => a[4] - b[4]);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (opt.grid) drawGrid();
  const ho = UI.hover && UI.hover.object;
  if (ho) { // around an object; along the two front walls of a building
    const q = TownLens.footprint(ho).map(p => toScreen(p[0], p[1])); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
    if (TownLens.isBuilding(ho)) { ctx.moveTo(...q[3]); ctx.lineTo(...q[2]); ctx.lineTo(...q[1]); } else { q.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); }
    ctx.lineWidth = 5; ctx.strokeStyle = '#2C2338'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  }
  const tags = drawResidents(), nt = nightAmt();
  if (nt > 0) { ctx.fillStyle = `rgba(24,30,78,${0.4 * nt})`; ctx.fillRect(0, 0, vw, vh); }
  if (opt.labels) drawLabels();
  tags();

  const mw = mini.width, mh = mini.height, fid = UI.following;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.imageSmoothingEnabled = !isPixel; mctx.fillStyle = sky; mctx.fillRect(0, 0, mw, mh); mctx.drawImage(base, 0, 0, mw, mh);
  const r = [(wxAt(edge.l) - WX0) / WW * mw, (wyAt(edge.t) - WY0) / WH * mh, (vw - edge.l - edge.r) / cam.z / WW * mw, (vh - edge.t - edge.b) / cam.z / WH * mh];
  mctx.lineWidth = 3.5 * dpr; mctx.strokeStyle = '#3B2F45'; mctx.strokeRect(...r); mctx.lineWidth = 1.5 * dpr; mctx.strokeStyle = '#FFFFFF'; mctx.strokeRect(...r);
  for (const p of town.residents.slice().sort((a, b) => (a.id === fid) - (b.id === fid))) { const v = seen.get(p.id), w = iso(v.x + 0.5, v.y + 0.5), me = p.id === fid; mctx.beginPath(); mctx.arc((w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh, (me ? 5.5 : 3.6) * dpr, 0, Math.PI * 2); mctx.fillStyle = me ? '#F2C14E' : p.color; mctx.fill(); mctx.lineWidth = 1.4 * dpr; mctx.strokeStyle = '#2C2338'; mctx.stroke(); }
}

// ---------- first person: the viewer walks around as a cat ----------
// The cat is only a camera with paws. It lives in this page, nothing about it is sent, and the residents do not notice it.
const cat = { on: false, view: null, keys: new Set(), drag: new Map(), stick: null, jump: false, last: 0, seenAt: 0, place: '', placeAt: 0, splash: 0, sees: new Map(), freedAt: 0, lockedAt: 0 };
const catLocked = () => document.pointerLockElement === cv;
function catSay(s, now) { const p = $('catPlace'); p.textContent = s; p.classList.add('show'); cat.placeAt = now; }
function enterCat() {
  if (cat.on || !is3D()) return;
  if (!cat.view) { try { cat.view = new window.StackTown.CatView(stackView.renderer); } catch (e) { console.error(e); const b = $('catBtn'); b.disabled = true; b.textContent = 'No cat: WebGL2 is off'; return; } }
  UI.release(); cam.anim = null; stackView.rotAnim = null;
  const b = cat.view.body, yaw = stackView.cam.yaw; b.place(stackView.cam.cx, stackView.cam.cy); b.heading = Math.atan2(-Math.cos(yaw), -Math.sin(yaw)); b.pitch = 0.04;
  cat.on = true; cat.keys.clear(); cat.drag.clear(); cat.stick = null; cat.jump = false; cat.last = performance.now(); cat.place = ''; cat.splash = b.splash; cat.warm = true;
  document.body.classList.add('as-cat'); $('catHud').hidden = false; $('catHud').classList.toggle('touch', matchMedia('(pointer: coarse)').matches); $('tip').hidden = true;
  UI.layout(); cv.focus({ preventScroll: true }); lockCat();
}
function leaveCat() {
  if (!cat.on) return;
  cat.on = false; cat.keys.clear(); if (catLocked()) document.exitPointerLock();
  document.body.classList.remove('as-cat', 'locked'); $('catHud').hidden = true;
  UI.layout(); stackView.setCenter(cat.view.body.x / window.StackTown.V, cat.view.body.y / window.StackTown.V); sync2DFrom3D(); $('catBtn').focus({ preventScroll: true });
}
function lockCat() { // a browser may say no (or have no such thing): then dragging turns the head
  if (!cv.requestPointerLock || $('catHud').classList.contains('touch')) return;
  try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* drag instead */ }
}
function catInput() {
  const k = c => cat.keys.has(c), s = cat.stick, on = (a, b) => (k(a) || k(b) ? 1 : 0);
  const i = { fwd: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), side: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), run: k('ShiftLeft') || k('ShiftRight'), jump: k('Space') || cat.jump };
  if (s) { const r = Math.hypot(s.dx, s.dy); i.side = clamp(s.dx / 44, -1, 1); i.fwd = clamp(-s.dy / 44, -1, 1); i.run = r > 62; }
  return i;
}
function drawCat(now) {
  const V = window.StackTown.V, view = cat.view, b = view.body, dt = clamp((now - cat.last) / 1000, 0, 0.1); cat.last = now;
  b.update(dt, catInput()); const tx = b.x / V, ty = b.y / V;
  const dyn = stackView.buildDyn(town.residents, seen, hidden, now), hour = ((town.tick + Math.min(1, (now - tickAt) / msPerMin)) % 1440) / 60;
  const done = view.draw(Math.round(vw), Math.round(vh), dyn, { hour, now, calm: reduce, budget: cat.warm ? 350 : 5 }); cat.warm = false;
  if (!done) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(view.cv, 0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // names and speech of the residents in sight; landmarks stay marked from further away, clear of the text at the crosshair
  const look = now - cat.seenAt > 160; if (look) cat.seenAt = now;
  if (opt.labels) for (const z of W.zones) {
    if (!z.mark || !z.label) continue; const x = z.X + z.W / 2, y = z.Y + z.H / 2, d = Math.hypot(x - tx, y - ty); if (d < 14 || d > 95) continue;
    const p = view.project(x * V, y * V, stackView.groundZ(x, y) + 70, vw, vh); if (p && p[0] > -60 && p[0] < vw + 60 && !(Math.abs(p[0] - vw / 2) < 190 && Math.abs(p[1] - vh / 2 - 20) < 50)) { ctx.globalAlpha = 0.8; pill(z.label, p[0], p[1], 'rgba(44,35,56,.84)', '#FFFFFF', 11, true); ctx.globalAlpha = 1; }
  }
  let aim = null, aimD = 1e9; const people = [];
  for (const r of dyn) {
    const d = Math.hypot(r.x - tx, r.y - ty); if (d > 26) continue;
    const p = view.project(r.x * V, r.y * V, r.z + 26, vw, vh); if (!p) continue;
    if (look) cat.sees.set(r.id, view.canSee(r.x * V, r.y * V, r.z + 18)); if (!cat.sees.get(r.id)) continue;
    people.push([r.r, p]);
    const mid = view.project(r.x * V, r.y * V, r.z + 11, vw, vh); if (mid && mid[2] < aimD && Math.abs(mid[0] - vw / 2) < 7 * view.lens[1] * vh / 2 / mid[2] && Math.abs(mid[1] - vh / 2) < 12 * view.lens[1] * vh / 2 / mid[2]) { aim = r.r; aimD = mid[2]; }
  }
  for (const [r, p] of people.sort((a, b) => b[1][2] - a[1][2])) { pill(r.name, p[0], p[1], 'rgba(255,255,255,.94)', '#2C2338', 12, false); if (r.bubble && p[2] < 18 * V) bubble(r.bubble.text, p[0], p[1]); }

  if (look) {
    const i = W.info(Math.floor(tx), Math.floor(ty)), at = i && i.type !== 'Road and rail' && areaAt(tx, ty); if (at && at !== cat.place) { cat.place = at; catSay(at, now); } // streets lie between all places: not news
    if (b.splash !== cat.splash) { cat.splash = b.splash; catSay('Cats do not swim. Back to dry land.', now); }
    if (now - cat.placeAt > 3500) $('catPlace').classList.remove('show');
    const h = view.lookingAt(Math.min(9 * V, aimD)), el = $('catLook'); let a = '', c = '';
    if (h) { const m = TownLens.describe(h.inst.o, lens()); if (!/^k:(deck|fence|tree)/.test(h.inst.key)) { a = m.name; c = m.status; } } else if (aim) { a = aim.name; c = aim.activity; }
    if (el.dataset.s !== a + '|' + c) { el.dataset.s = a + '|' + c; el.textContent = a; if (c) { const s = document.createElement('small'); s.textContent = c; el.append(s); } }
  }

  const mw = mini.width, mh = mini.height, dot = (x, y) => { const w = iso(x, y); return [(w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh]; };
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.imageSmoothingEnabled = false; mctx.fillStyle = '#BFD9E6'; mctx.fillRect(0, 0, mw, mh); mctx.drawImage(base, 0, 0, mw, mh);
  for (const r of town.residents) { const v = seen.get(r.id), q = dot(v.x + 0.5, v.y + 0.5); mctx.beginPath(); mctx.arc(q[0], q[1], 3 * dpr, 0, Math.PI * 2); mctx.fillStyle = r.color; mctx.fill(); mctx.lineWidth = 1.2 * dpr; mctx.strokeStyle = '#2C2338'; mctx.stroke(); }
  const q = dot(tx, ty), c = Math.cos(b.heading), s = Math.sin(b.heading); // an arrow that points where the cat looks
  mctx.setTransform(1, 0, 0, 1, q[0], q[1]); mctx.rotate(Math.atan2((c + s) * 0.5, c - s)); mctx.beginPath(); mctx.moveTo(9 * dpr, 0); mctx.lineTo(-6 * dpr, 5.5 * dpr); mctx.lineTo(-3 * dpr, 0); mctx.lineTo(-6 * dpr, -5.5 * dpr); mctx.closePath(); mctx.fillStyle = '#F2C14E'; mctx.fill(); mctx.lineWidth = 1.6 * dpr; mctx.strokeStyle = '#2C2338'; mctx.stroke();
}

// ---------- what the observer interface reads ----------
const low = s => s.charAt(0).toLowerCase() + s.slice(1), up = s => s.charAt(0).toUpperCase() + s.slice(1);
const time = (m, sec) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), ss = sec != null ? ':' + String(sec).padStart(2, '0') : ''; return `${((h + 11) % 12) + 1}:${String(Math.floor(m % 60)).padStart(2, '0')}${ss} ${h < 12 ? 'AM' : 'PM'}`; };
const clockSec = () => Math.min(50, Math.floor(Math.max(0, performance.now() - tickAt) / (msPerMin / 6)) * 10);
const dayOf = tick => Math.floor(tick / 1440) + 1, GROUP = { activity: 'day', gossip: 'talk', chat: 'talk', event: 'news' };
const person = r => ({ name: r.name, act: low(r.activity), still: r.state !== 'walk' }), byId = id => town.residents.find(r => r.id === id);
const whereIs = r => (atHome(r) ? zoneById.get(r.homeZoneId).label : areaAt(r.x, r.y));
const lens = () => ({
  lang: 'en', minute: town.tick % 1440, time,
  title: o => { if (signed.has(o)) return signed.get(o).label; const own = town.residents.filter(r => homeOf.get(r.id) === o); return own.length ? own.map(r => r.name + "'s").join(' and ') + ' home' : null; },
  place: o => areaAt(...mid(o)),
  here: o => town.residents.filter(r => buildingOf(r) === o).map(person),
  near: o => town.residents.filter(r => { const v = seen.get(r.id); return !hidden(r, v) && TownLens.distTo(o, v.x, v.y) <= 1.5; }).map(person),
  tenants: o => town.residents.filter(r => homeOf.get(r.id) === o).map(r => ({ name: r.name, home: atHome(r), asleep: r.state === 'asleep' })),
  last: o => { const z = signed.get(o); if (z) for (let i = town.journal.length - 1; i >= 0; i--) { const e = town.journal[i]; if (e.zoneId === z.id && e.ids[0]) return { name: byId(e.ids[0]).name, time: time(e.tick) }; } return null; },
  news: () => { for (let i = town.journal.length - 1; i >= 0; i--) if (GROUP[town.journal[i].kind] !== 'day') return town.journal[i].text; return ''; },
});
function hit(px, py) {
  if (is3D()) {
    const h = stackView.pickCss(px, py, dpr);
    if (h && h.resident) {
      const best = byId(h.resident);
      if (best) return { resident: best.id, dynIndex: h.dynIndex, model: { key: 'r:' + best.id, building: false, name: best.name, type: best.species, category: up(best.role), place: whereIs(best), tone: best.state === 'talk' ? 'busy' : best.state === 'walk' ? 'idle' : 'on', status: best.activity, peopleLabel: '', people: [], note: '' } };
    }
    if (h && h.object) return { object: h.object, instId: h.instId, model: TownLens.describe(h.object, lens()) };
    // fallback proximity check for zoomed-out resident dots
    for (const r of town.residents) { const v = seen.get(r.id); if (v.sx == null) continue; if (Math.hypot(px - v.sx, py - v.sy) < 12) return { resident: r.id, model: { key: 'r:' + r.id, building: false, name: r.name, type: r.species, category: up(r.role), place: whereIs(r), tone: r.state === 'talk' ? 'busy' : r.state === 'walk' ? 'idle' : 'on', status: r.activity, peopleLabel: '', people: [], note: '' } }; }
    return null;
  }
  let best = null, bd = 1e9;
  for (const r of town.residents) { const v = seen.get(r.id); if (v.sx == null) continue; const rx = Math.max(9, 17 * cam.z), ry = Math.max(9, 34 * cam.z), dx = Math.abs(px - v.sx) / rx, dy = Math.abs(py - v.sy) / ry; if (dx <= 1 && dy <= 1 && dx + dy < bd) { bd = dx + dy; best = r; } }
  if (best) return { resident: best.id, model: { key: 'r:' + best.id, building: false, name: best.name, type: best.species, category: up(best.role), place: whereIs(best), tone: best.state === 'talk' ? 'busy' : best.state === 'walk' ? 'idle' : 'on', status: best.activity, peopleLabel: '', people: [], note: '' } };
  const o = TownLens.pick(W, wxAt(px), wyAt(py), cam.z); return o ? { object: o, model: TownLens.describe(o, lens()) } : null;
}
function portrait(c, id) {
  const g = c.getContext('2d'), w = c.width, h = c.height, v = seen.get(id), sp = opt.style === 'pixel' && Engine.getResidentSprite8Bit(v.preset); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); c.className = sp ? 'pixelated' : '';
  if (sp) { const k = Math.max(1, Math.floor(h / 30)); g.imageSmoothingEnabled = false; g.drawImage(sp.canvas, Math.round(w / 2 - sp.anchorX * k), Math.round(h * 0.94 - sp.anchorY * k), sp.w * k, sp.h * k); }
  else { const k = h / 59; g.setTransform(k, 0, 0, k, w / 2, h * 0.94); Engine.drawResidentVector(g, v.preset, 0, 0); }
}
const source = {
  t, canvas: cv, mini,
  clock: () => { const sec = clockSec(); return { text: `Day ${dayOf(town.tick)}, ${time(town.tick, sec)}`, minute: (town.tick % 1440) + sec / 60, day: dayOf(town.tick) }; },
  roster: () => town.residents.map(r => ({ id: r.id, name: r.name, role: r.role, color: r.color, state: r.state, act: r.activity, place: whereIs(r) })),
  detail: id => { const r = byId(id); return { name: r.name, sub: `${r.species} · ${r.role}`, act: r.activity, mind: '', needs: [['Food', 'hunger'], ['Energy', 'energy'], ['Company', 'social'], ['Fun', 'fun']].map(([label, k]) => ({ label, v: r.needs[k] })),
    facts: [['Where', whereIs(r)], ['Home', zoneById.get(r.homeZoneId).label], ['Works at', `${zoneById.get(r.workZoneId).label}, ${time(r.workFrom * 60)} to ${time(r.workTo * 60)}`], ['Coins', String(r.coins)], ['Last heard', r.heard || 'Nothing yet']] }; },
  log: id => ({ rev: logRev, list: town.journal.filter(e => !id || e.ids.includes(id)).map(e => ({ t: e.tick, k: e.kind, group: GROUP[e.kind] || 'day', color: (byId(id || e.ids[0]) || {}).color, text: () => e.text })) }),
  diary: () => [], time, dayOf, portrait, look: () => opt.style, hit,
  cam: {
    pan: (dx, dy) => { if (is3D()) { cam.anim = null; stackView.panScreen(dx, dy, dpr); sync2DFrom3D(); moving = performance.now(); } else setView(cam.x - dx / cam.z, cam.y - dy / cam.z); },
    zoomAt, zoom: zoomBy,
    fit: () => flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom(), 600),
    halt: () => { cam.anim = null; },
    mini: (fx, fy) => { setView(WX0 + fx * WW - offX() / cam.z, WY0 + fy * WH - offY() / cam.z); if (is3D()) sync3DFrom2D(); },
  },
  onFollow: chase, onLayout: () => { const was = edge; edge = UI ? UI.insets() : edge; resize(); if (!cam.chase) { cam.x += ((was.l - was.r) - (edge.l - edge.r)) / 2 / cam.z; keepIn(); } },
};

// ---------- connection ----------
function setLive(on) { $('live').className = 'live' + (on ? '' : ' down'); $('liveText').textContent = t(on ? 'ob.live' : 'ob.offline'); }
let heardAt = 0, first;
const ready = new Promise(ok => { first = ok; });
function connect() {
  if (window.OFFLINE_TOWN && window.OFFLINE_TOWN.connect) {
    window.OFFLINE_TOWN.connect(m => { hear(m); if (m.type === 'snapshot') { setLive(true); first(); } }, setLive);
    return;
  }
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + API + '/ws');
  // an update is due every 6 seconds: if none has come for a while, the line is dead even if the browser has not noticed
  const watch = setInterval(() => { if (ws.readyState !== 1) return; const quiet = performance.now() - heardAt; if (quiet > 20000) ws.close(); else if (quiet > 8000) ws.send('{"type":"ping"}'); }, 5000);
  ws.onmessage = e => { heardAt = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); if (m.type === 'snapshot') { setLive(true); first(); } };
  ws.onopen = () => { heardAt = performance.now(); };
  ws.onclose = () => { clearInterval(watch); setLive(false); setTimeout(connect, 3000); };
}
setLive(false); connect(); await ready;

// ---------- start ----------
settleHomes(); resize();
if (stackView) stackView.registerResidents(town.residents, Engine.findPreset);
for (const [attr, set] of [['data-i18n', (e, s) => { e.textContent = s; }], ['data-i18n-aria', (e, s) => e.setAttribute('aria-label', s)], ['data-i18n-title', (e, s) => e.setAttribute('title', s)]]) for (const e of document.querySelectorAll(`[${attr}]`)) set(e, t(e.getAttribute(attr)));
setLive(true);
UI = ObserverUI.create(source); edge = UI.insets();
{ // the opening view: the street where most residents work
  const n = {}; for (const r of town.residents) n[r.workZoneId] = (n[r.workZoneId] || 0) + (zoneById.get(r.workZoneId).t === 'com' ? 1.5 : 1);
  const z = zoneById.get(Object.keys(n).sort((a, b) => n[b] - n[a])[0]), c = iso(z.X + z.W / 2, z.Y + z.H / 2); cam.x = c[0] - offX() / cam.z; cam.y = c[1] - offY() / cam.z; keepIn();
}
function setStyle(s) {
  const was3D = is3D();
  if (s === 'stack' && !stackView) s = 'pixel';
  opt.style = s; pref.set('style', s); Engine.setOutlines(s !== 'clean'); cv.className = mini.className = (s === 'pixel' || s === 'stack') ? 'pixelated' : '';
  for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', String(b.dataset.style === s));
  const c3 = $('cam3dSet'); if (c3) c3.hidden = s !== 'stack';
  if (s === 'stack' && !was3D) sync3DFrom2D();
  else if (s !== 'stack' && was3D) sync2DFrom3D();
  clearTiles(); baseFlat(); UI.refresh();
}
function bindCat() { // while the viewer is a cat, keys and pointer go to the cat and nowhere else
  $('catBtn').addEventListener('click', enterCat); $('catLeave').addEventListener('click', leaveCat);
  const GAME = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/, isBtn = e => e.target && e.target.closest && e.target.closest('button');
  window.addEventListener('keydown', e => {
    if (!cat.on) return;
    if (e.code === 'Escape') { e.stopImmediatePropagation(); if (!catLocked() && performance.now() - cat.freedAt > 250) leaveCat(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isBtn(e) && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Tab')) return;
    e.stopImmediatePropagation(); if (GAME.test(e.code)) { cat.keys.add(e.code); e.preventDefault(); }
  }, true);
  window.addEventListener('keyup', e => { if (cat.on) cat.keys.delete(e.code); }, true);
  const drop = () => { cat.keys.clear(); cat.drag.clear(); cat.stick = null; cat.jump = false; knob(); };
  window.addEventListener('blur', drop); document.addEventListener('visibilitychange', drop);
  document.addEventListener('pointerlockchange', () => { if (catLocked()) { cat.lockedAt = performance.now(); cat.drag.clear(); } else cat.freedAt = performance.now(); document.body.classList.toggle('locked', cat.on && catLocked()); });
  const turn = (dx, dy, k) => cat.view.body.look(dx * k, -dy * k), knob = () => { const s = cat.stick, r = s ? Math.max(1, Math.hypot(s.dx, s.dy) / 44) : 1; $('catStick').firstElementChild.style.transform = s ? `translate(${s.dx / r}px,${s.dy / r}px)` : ''; };
  cv.addEventListener('pointerdown', e => {
    if (!cat.on) return; e.stopImmediatePropagation(); e.preventDefault(); cv.focus({ preventScroll: true });
    if (catLocked()) return;
    if (e.pointerType === 'mouse') lockCat(); else $('catHud').classList.add('touch');
    try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    if (e.pointerType !== 'mouse' && e.clientX < vw * 0.42 && !cat.stick) cat.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; else cat.drag.set(e.pointerId, [e.clientX, e.clientY]);
  }, true);
  cv.addEventListener('pointermove', e => {
    if (!cat.on) return; e.stopImmediatePropagation();
    if (catLocked()) { if (performance.now() - cat.lockedAt > 100 && Math.hypot(e.movementX, e.movementY) < 400) turn(e.movementX, e.movementY, 0.0024); return; } // some browsers report one huge jump as the mouse is caught
    if (cat.stick && cat.stick.id === e.pointerId) { cat.stick.dx = e.clientX - cat.stick.x; cat.stick.dy = e.clientY - cat.stick.y; knob(); return; }
    const p = cat.drag.get(e.pointerId); if (p) { turn(e.clientX - p[0], e.clientY - p[1], 0.005); cat.drag.set(e.pointerId, [e.clientX, e.clientY]); }
  }, true);
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (!cat.on) return; e.stopImmediatePropagation(); cat.drag.delete(e.pointerId); if (cat.stick && cat.stick.id === e.pointerId) { cat.stick = null; knob(); } }, true);
  cv.addEventListener('wheel', e => { if (cat.on) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  const j = $('catJump'); j.addEventListener('pointerdown', e => { e.preventDefault(); cat.jump = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) j.addEventListener(n, () => { cat.jump = false; });
}
for (const b of document.querySelectorAll('[data-style]')) b.addEventListener('click', () => setStyle(b.dataset.style));
if (stackView) {
  const stepAng = Math.PI / 12; // 15 deg per click
  const syncPitch = () => { const b = $('pitchBtn'); if (b) { b.textContent = stackView.cam.pitch === 'steep' ? 'Steep' : '2:1'; b.setAttribute('aria-pressed', String(stackView.cam.pitch === 'steep')); } };
  if ($('rotLeft')) $('rotLeft').addEventListener('click', () => { stackView.rotateBy(stepAng, !reduce); });
  if ($('rotRight')) $('rotRight').addEventListener('click', () => { stackView.rotateBy(-stepAng, !reduce); });
  if ($('pitchBtn')) $('pitchBtn').addEventListener('click', () => { stackView.togglePitch(); syncPitch(); });
  if ($('resetYaw')) $('resetYaw').addEventListener('click', () => { stackView.resetYaw(!reduce); });
  syncPitch();
  // Middle-click (wheel pressed), right-click drag, or Shift+drag orbits smoothly in 3D mode
  let orbit = null;
  bindCat();
  cv.addEventListener('contextmenu', e => { if (is3D()) e.preventDefault(); });
  cv.addEventListener('mousedown', e => { if (is3D() && e.button === 1) e.preventDefault(); });
  cv.addEventListener('auxclick', e => { if (is3D() && e.button === 1) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (!is3D()) return;
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
      orbit = { id: e.pointerId, x: e.clientX };
      cv.classList.add('drag');
      try { cv.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  cv.addEventListener('pointermove', e => {
    if (!orbit || e.pointerId !== orbit.id) return;
    stackView.rotateBy(-(e.clientX - orbit.x) * 0.008, false);
    orbit.x = e.clientX;
    e.stopImmediatePropagation();
  }, true);
  const endOrbit = e => {
    if (!orbit || e.pointerId !== orbit.id) return;
    orbit = null;
    cv.classList.remove('drag');
    try { cv.releasePointerCapture(e.pointerId); } catch {}
    e.stopImmediatePropagation();
  };
  cv.addEventListener('pointerup', endOrbit, true);
  cv.addEventListener('pointercancel', endOrbit, true);
  window.addEventListener('keydown', e => {
    if (!is3D() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'q' || e.key === 'Q') { stackView.rotateBy(stepAng, !reduce); e.preventDefault(); }
    else if (e.key === 'e' || e.key === 'E') { stackView.rotateBy(-stepAng, !reduce); e.preventDefault(); }
    else if (e.key === 'p' || e.key === 'P') { stackView.togglePitch(); syncPitch(); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') { stackView.resetYaw(!reduce); e.preventDefault(); }
    else if (e.key === 'c' || e.key === 'C') { enterCat(); e.preventDefault(); }
  });
}
for (const k of ['labels', 'grid']) {
  const b = $(k + 'Btn'), sync = () => b.setAttribute('aria-pressed', String(opt[k])); sync();
  b.addEventListener('click', () => { opt[k] = !opt[k]; pref.set(k, opt[k] ? '1' : '0'); sync(); });
}
UI.layout(); if (is3D()) sync3DFrom2D(); setStyle(opt.style); $('loading').remove();

function frame() {
  requestAnimationFrame(frame); const now = performance.now();
  const sec = clockSec(); if (sec !== lastClockSec) { lastClockSec = sec; UI.renderClock(); }
  moveResidents(now);
  if (cat.on) { drawCat(now); if (basePieces.length && performance.now() - now < 8) basePiece(); return; }
  moveCam(now); draw(now);
  const viewSig = is3D() ? (stackView.cam.cx.toFixed(1) + stackView.cam.cy.toFixed(1) + stackView.cam.yaw.toFixed(2) + cam.z.toFixed(3)) : (cam.x.toFixed(1) + cam.y.toFixed(1) + cam.z.toFixed(3));
  UI.hoverTick(now, viewSig); UI.zoomText(Math.round(cam.z * 100) + '%');
  const busy = now - moving < 120, budget = busy ? 7 : 14;
  if (!is3D()) {
    while (wanted.length && performance.now() - now < budget) { const [L, i, j, key] = wanted.shift(); if (!cache.has(key)) { cache.set(key, makeTile(L, i, j)); trim(); } }
  }
  if (!busy && basePieces.length && performance.now() - now < budget) basePiece();
}
requestAnimationFrame(frame);
})();
