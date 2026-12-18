// Agent Town live viewer: draws the town that runs in the Durable Object and lets people look around in it.
// The page only listens. It opens one WebSocket, sends nothing over it but pings, and moves nothing but its own camera.
(async () => {
'use strict';

const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);
const SLUG = (PARAMS.get('town') || 'kamakura').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'kamakura';
const AWAY_MIN_TICKS = (() => { const q = Number(PARAMS.get('awayThreshold')); return Number.isFinite(q) && q > 0 ? Math.floor(q) : Away.DEFAULT_MIN_TICKS; })();
const API = '/api/town/' + SLUG;
const Engine = window.AgentTownEngine;
const cv = $('map'), ctx = cv.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d');
let lang = TownI18n.detect();
TownI18n.ensureFont(lang);
document.documentElement.lang = TownI18n.HTML_LANG[lang] || 'en';
const t = (k, v) => TownI18n.t(lang, k, v);
const trPlace = s => TownI18n.place(lang, s);
const trAct = s => TownI18n.activity(lang, s);
const i18nCtx = { t, place: trPlace, eventName: s => TownI18n.eventName(lang, s), activity: trAct, journal: s => TownI18n.journal(lang, s) };
const pref = { get(k, d) { try { return localStorage.getItem('atlive-' + k) || d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('atlive-' + k, v); } catch { /* private window */ } } };
const opt = { style: ['cartoon', 'clean', 'pixel'].includes(pref.get('style')) ? pref.get('style') : 'pixel', labels: pref.get('labels', '1') === '1', grid: pref.get('grid', '0') === '1' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const iso = (x, y) => [(x - y) * 32, (x + y) * 16 - (W.elev ? W.elev(x, y) : 0)]; // a spot on the ground, hills and bridges included, in world pixels

// ---------- the town, as last heard from the server ----------
$('loading').textContent = t('app.loading');
let plan, town = null; // { tick, residents, journal }
try {
  const r = await fetch(API + '/plan'); if (!r.ok) throw new Error('the server answered ' + r.status);
  plan = await r.json();
} catch (e) { $('loading').textContent = /404/.test(e.message) ? t('app.noTown', { slug: SLUG }) : t('app.loadErr', { msg: e.message }); return; }
Engine.setOutlines(opt.style !== 'clean');
const hasRails = !!(plan.railLines && plan.railLines.length);
const W = Engine.createWorld(plan, { noStaticResidents: true, noStaticTrains: hasRails });
const movers = Movers.create(plan);
const name = plan.shortName || plan.name || SLUG;
$('townName').textContent = trPlace(name); document.title = t('app.title', { town: trPlace(name) });

const seen = new Map(); // resident id -> { x, y: where it is drawn, way: tiles still to walk, t0, face: -1 left, 0, 1 right, look: the three ways to draw it }
const WALK_MS = 1050; // a minute's walk is drawn over the second until the next update arrives
let logRev = 0, diaryRev = 0, tickAt = performance.now(), lastTrains = [], lastSavedTick = 0;
const initialSeenTick = Away.readSeen(SLUG);
let awayChecked = false;
function walkTo(r, i, jump) {
  let v = seen.get(r.id); if (!v) { const p = Engine.findPreset(r.name, r.species, i); v = { x: r.x, y: r.y, face: 0, preset: p, look: { '-1': { ...p, look: -1 }, 0: p, 1: { ...p, look: 1 } } }; seen.set(r.id, v); jump = true; }
  v.way = [];
  if (jump || Math.hypot(r.x - v.x, r.y - v.y) > 40) { v.x = r.x; v.y = r.y; return; }
  const pts = [[v.x, v.y], ...(r.trail.length ? r.trail : [[r.x, r.y]])]; let d = 0;
  v.way = pts.map((p, j) => { if (j) d += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]); return [p[0], p[1], d]; });
  if (d < 0.01) v.way = []; v.t0 = performance.now();
}
function moveResidents(now) {
  for (const v of seen.values()) {
    if (!v.way || !v.way.length) continue;
    const w = v.way, end = w[w.length - 1], f = Math.min(1, (now - v.t0) / WALK_MS), at = end[2] * f; let i = 1; while (i < w.length - 1 && w[i][2] < at) i++;
    const a = w[i - 1], b = w[i], k = b[2] > a[2] ? clamp((at - a[2]) / (b[2] - a[2]), 0, 1) : 1; v.x = a[0] + (b[0] - a[0]) * k; v.y = a[1] + (b[1] - a[1]) * k; v.face = Math.sign((b[0] - b[1]) - (a[0] - a[1])) || v.face; // where they are going
    if (f >= 1) v.way = [];
  }
}
function hear(m) {
  if (m.type === 'snapshot') {
    const prevTick = town ? town.tick : null;
    const fresh = !town || Math.abs(m.snapshot.tick - town.tick) > 12;
    town = { tick: m.snapshot.tick, residents: m.snapshot.residents, journal: m.snapshot.journal.slice(), weather: m.snapshot.weather || null, event: m.snapshot.event || null, diaries: m.snapshot.diaries || {} };
    tickAt = performance.now(); diaryRev++; logRev++;
    town.residents.forEach((r, i) => walkTo(r, i, fresh));
    if (prevTick != null && town.tick - prevTick >= AWAY_MIN_TICKS && typeof checkAway === 'function') checkAway(prevTick, town.tick);
  }
  else if (m.type === 'diff' && town) {
    town.tick = m.tick; town.residents = m.residents; town.weather = m.weather || null; town.event = m.event || null;
    tickAt = performance.now();
    if (m.diaries) { town.diaries = m.diaries; diaryRev++; }
    if (m.newJournal.length) { town.journal = town.journal.concat(m.newJournal).slice(-800); logRev++; }
    town.residents.forEach((r, i) => walkTo(r, i, false));
    if (town.tick - lastSavedTick >= 10) { lastSavedTick = town.tick; Away.writeSeen(SLUG, town.tick); }
  }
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
let base = null, bctx = null, basePieces = [];
const bases = new Map(); // one per drawing style, so that switching back is instant
function useBase() {
  let b = bases.get(opt.style);
  if (!b) {
    const c = document.createElement('canvas'); c.width = Math.ceil(WW * BS); c.height = Math.ceil(WH * BS);
    b = { c, g: c.getContext('2d'), pieces: [] }; b.g.fillStyle = opt.style === 'pixel' ? '#A8CCFF' : '#BFD9E6';
    const any = bases.values().next().value; if (any) b.g.drawImage(any.c, 0, 0); // the other style stands in until this one is drawn
    bases.set(opt.style, b); base = b.c; bctx = b.g; baseFlat(b); return;
  }
  base = b.c; bctx = b.g; basePieces = b.pieces;
}

// 8-bit drawing is plain JavaScript and slow (about 100 ms a tile), so a worker does it. Without workers the page draws the tiles itself.
let worker = null, workerUp = false, jobs = 0; const waiting = new Map(), WORKER_JOBS = 2;
try {
  worker = new Worker('/pixel-worker.js'); worker.postMessage({ plan });
  worker.onerror = () => { worker = null; workerUp = false; jobs = 0; waiting.clear(); if (opt.style === 'pixel') { bases.delete('pixel'); useBase(); } if (!lights) lights = Atmosphere.collect(W, TownLens); };
  worker.onmessage = ({ data: d }) => {
    if (d.ready) { workerUp = true; return; }
    if (d.lights) { const back = a => a.map(x => ({ ...x, o: W.OBJ[x.o] })); lights = { windows: back(d.lights.windows), lamps: back(d.lights.lamps) }; return; }
    const done = waiting.get(d.id); waiting.delete(d.id); jobs--; if (done) done(new ImageData(new Uint8ClampedArray(d.buf), d.w, d.h));
  };
} catch { worker = null; }
let jobId = 0, lights = null;
if (!worker) lights = Atmosphere.collect(W, TownLens);
function pixelJob(w, h, m, box, mode, fine, done) { const id = ++jobId; jobs++; waiting.set(id, done); worker.postMessage({ id, w, h, m, box, mode, fine }); }

function baseFlat(b) {
  if (opt.style === 'pixel' && worker) { const g = b.g; pixelJob(base.width, base.height, [BS, BS, -WX0 * BS, -WY0 * BS], [WX0, WY0, WX1, WY1], 1, true, im => g.putImageData(im, 0, 0)); basePieces = b.pieces = []; return; }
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
  basePieces = b.pieces = [];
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
const EMPTY = 1, isTile = v => typeof v === 'object';

function isEmpty(x0, y0, x1, y1) {
  const c = [[x0 - 40, y0 - SKIRT], [x1 + 40, y0 - SKIRT], [x0 - 40, y1 + RISE], [x1 + 40, y1 + RISE]]
    .map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  return c.every(p => p[0] < 0) || c.every(p => p[1] < 0) || c.every(p => p[0] > W.COLS) || c.every(p => p[1] > W.ROWS);
}

const PENDING = 2; // on its way from the worker
function makeTile(L, i, j, key) {
  const s = T / L, x0 = WX0 + i * s, y0 = WY0 + j * s;
  if (isEmpty(x0, y0, x0 + s, y0 + s)) return EMPTY;
  if (opt.style === 'pixel' && worker) {
    pixelJob(T, T, [L, L, -x0 * L, -y0 * L], [x0, y0, x0 + s, y0 + s], L <= 0.25 ? 1 : 0, true, im => {
      if (cache.get(key) !== PENDING) return; const c = pool.pop() || document.createElement('canvas'); if (c.width !== T) { c.width = T; c.height = T; }
      c.getContext('2d').putImageData(im, 0, 0); cache.set(key, c);
    });
    return PENDING;
  }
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
    if (isTile(v) && pool.length < 16) pool.push(v);
  }
}


// ---------- camera: the one thing a viewer can move ----------
const offX = () => (edge.l - edge.r) / 2, offY = () => (edge.t - edge.b) / 2; // from the middle of the window to the middle of the visible map
const fitZoom = () => Math.min((vw - edge.l - edge.r) / WW, (vh - edge.t - edge.b) / WH), zmin = () => fitZoom() * 0.9;
const wxAt = px => (px - vw / 2) / cam.z + cam.x, wyAt = py => (py - vh / 2) / cam.z + cam.y;
const toScreen = (wx, wy) => [(wx - cam.x) * cam.z + vw / 2, (wy - cam.y) * cam.z + vh / 2];
const ease = f => f * f * (3 - 2 * f), mixLog = (a, b, e) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e);
function keepIn() { cam.z = clamp(cam.z, zmin(), ZMAX); cam.x = clamp(cam.x, WX0 - edge.l / cam.z, WX1 + edge.r / cam.z); cam.y = clamp(cam.y, WY0, WY1 + edge.b / cam.z); }
function setView(x, y) { cam.anim = null; cam.x = x; cam.y = y; keepIn(); moving = performance.now(); }
function zoomAt(px, py, f) {
  if (cam.chase) { cam.chase.t0 = -1e9; cam.z = clamp(cam.z * f, zmin(), ZMAX); cam.chase.z = cam.z; moving = performance.now(); return; }
  const wx = wxAt(px), wy = wyAt(py); cam.z = clamp(cam.z * f, zmin(), ZMAX); cam.x = wx - (px - vw / 2) / cam.z; cam.y = wy - (py - vh / 2) / cam.z; keepIn(); moving = performance.now();
}
function flyTo(wx, wy, z, dur) {
  const put = e => { cam.z = e.z; cam.x = e.x - offX() / e.z; cam.y = e.y - offY() / e.z; keepIn(); };
  if (reduce) { cam.anim = null; put({ x: wx, y: wy, z }); return; }
  const a = { x: cam.x + offX() / cam.z, y: cam.y + offY() / cam.z, z: cam.z }, t0 = performance.now();
  cam.anim = now => { const f = clamp((now - t0) / dur, 0, 1), e = ease(f); put({ x: a.x + (wx - a.x) * e, y: a.y + (wy - a.y) * e, z: mixLog(a.z, z, e) }); moving = now; if (f >= 1) cam.anim = null; };
}
function zoomBy(f) {
  const z = clamp(cam.z * f, zmin(), ZMAX);
  if (cam.chase) Object.assign(cam.chase, { z, from: { x: cam.x, y: cam.y, z: cam.z }, t0: performance.now(), dur: 260 }); else flyTo(cam.x + offX() / cam.z, cam.y + offY() / cam.z, z, 260);
}
function chase(id) { cam.anim = null; cam.chase = id ? { id, z: cam.z < 0.45 ? 0.85 : cam.z, from: { x: cam.x, y: cam.y, z: cam.z }, t0: performance.now(), dur: reduce ? 1 : 900 } : null; }
const director = Director.create({ autoStart: true });
function syncDirectorUI() {
  const btn = $('watchBtn'), cap = $('directorCap'), txt = $('directorText');
  if (btn) btn.setAttribute('aria-pressed', String(director.active));
  const show = director.active && director.current && !(UI && UI.following);
  if (cap) cap.hidden = !show;
  if (show && txt && txt.textContent !== director.current.caption) txt.textContent = director.current.caption;
}
function stopDirector() {
  if (!director.stop()) return false;
  cam.anim = null;
  syncDirectorUI();
  if (UI) UI.render();
  return true;
}
const directorView = () => ({ vw, vh, edge, zmin: zmin(), zmax: ZMAX });
const directorSnap = trains => ({
  tick: town.tick,
  residents: town.residents,
  journal: town.journal,
  event: town.event,
  trains,
  zones: plan.zones,
  lotScale: plan.lotScale || 3,
  spotOf: r => spotOf(r, seen.get(r.id) || r),
  iso,
  isHidden: r => { const v = seen.get(r.id); return v ? hidden(r, v) : r.state === 'asleep'; },
  areaAt,
  i18n: i18nCtx,
});
let lastFrame = 0;
function moveCam(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.1); lastFrame = now;
  if (director.active && !(UI && UI.following) && !cam.chase && town) {
    const res = director.step(now, directorSnap(lastTrains), directorView());
    if (res) {
      syncDirectorUI();
      if (res.switched) { flyTo(res.target.cx, res.target.cy, res.target.z, 1200); }
      else if (!cam.anim) {
        const k = 1 - Math.exp(-dt * 5);
        cam.x += (res.target.x - cam.x) * k;
        cam.y += (res.target.y - cam.y) * k;
        cam.z += (res.target.z - cam.z) * (k * 0.5);
        keepIn();
      }
    }
  }
  if (cam.anim) { cam.anim(now); return; }
  const c = cam.chase, v = c && seen.get(c.id); if (!v) return;
  const p = iso(...spotOf(byId(c.id), v)), at = z => [p[0] - offX() / z, p[1] - 24 - offY() / z], f = (now - c.t0) / c.dur;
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
const fontD = () => lang === 'ja' ? "Fredoka, 'Noto Sans JP', 'Noto Sans SC', 'Trebuchet MS', sans-serif" : "Fredoka, 'Noto Sans SC', 'Noto Sans JP', 'Trebuchet MS', sans-serif";
const fontB = () => lang === 'ja' ? "Inter, 'Noto Sans JP', 'Noto Sans SC', system-ui, sans-serif" : "Inter, 'Noto Sans SC', 'Noto Sans JP', system-ui, sans-serif";
function pill(s, x, y, bg, fg, size, bold, placed) {
  ctx.font = `${bold ? 600 : 500} ${size}px ${fontD()}`; const w = ctx.measureText(s).width + 14, h = size + 8, bx = x - w / 2, by = y - h / 2;
  if (placed) { if (placed.some(q => bx < q[0] + q[2] + 4 && q[0] < bx + w + 4 && by < q[1] + q[3] + 3 && q[1] < by + h + 3)) return; placed.push([bx, by, w, h]); }
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y + 0.5);
}
const MARKED = W.zones.some(z => z.mark); // landmarks: the only zones named when the whole map is in view
const LABELS = [
  ...W.REGIONS.map(r => ({ text: r.name, x: r.x, y: r.y, min: 0, plain: true, pri: r.big ? 0 : 3 })),
  ...W.zones.filter(z => z.t !== 'emp' && z.label).sort((a, b) => b.W * b.H - a.W * a.H).map(z => ({ text: z.label, x: z.X + z.W / 2, y: z.Y + z.H / 2, min: MARKED && !z.mark ? 0.14 : 0, pri: z.mark ? 0.5 : 1 })),
  ...W.STREETS.map(s => ({ text: s.name, x: s.x, y: s.y, min: 0.3, plain: true, pri: 4 })),
].sort((a, b) => a.pri - b.pri);
function drawLabels(placed) { // names of places, where no resident's name or words are
  const f = UI.following && seen.get(UI.following);
  if (f && f.sx != null) placed.push([f.sx - 30, f.sy - 50 * cam.z, 60, 90 * cam.z]); // never cover the one being followed
  for (const l of LABELS) {
    if (cam.z < l.min) continue; const q = toScreen(...iso(l.x, l.y)); if (q[0] < -80 || q[1] < -20 || q[0] > vw + 80 || q[1] > vh + 20) continue;
    const label = trPlace(l.text);
    if (!l.plain) { pill(label, q[0], q[1], 'rgba(44,35,56,.84)', '#FFFFFF', cam.z >= 0.4 ? 12 : 11, true, placed); continue; }
    ctx.font = `600 ${l.pri ? 12 : 15}px ${fontD()}`; const w = ctx.measureText(label).width + 8, b = [q[0] - w / 2, q[1] - 10, w, 20];
    if (placed.some(p => b[0] < p[0] + p[2] + 4 && p[0] < b[0] + w + 4 && b[1] < p[1] + p[3] + 3 && p[1] < b[1] + 23)) continue; placed.push(b);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,253,246,.92)'; ctx.strokeText(label, q[0], q[1]); ctx.fillStyle = '#3B2F45'; ctx.fillText(label, q[0], q[1]);
  }
}
const WIDE_RE = /[⺀-꓏가-힯豈-﫿︰-﹏＀-￯]/;
function wrap(s, n) {
  const out = []; let line = '', lw = 0;
  for (const w of String(s).split(' ')) {
    const bits = WIDE_RE.test(w) ? (w.match(/[⺀-꓏豈-﫿＀-￯]|[^⺀-꓏豈-﫿＀-￯]+/g) || []) : [w];
    bits.forEach((b, i) => {
      const sep = i === 0 && line ? ' ' : '', bw = [...b].reduce((a, ch) => a + (WIDE_RE.test(ch) ? 2 : 1), 0);
      if (line && lw + sep.length + bw > n) { out.push(line); line = b; lw = bw; } else { line += sep + b; lw += sep.length + bw; }
    });
  }
  if (line) out.push(line); if (out.length > 4) { out.length = 4; out[3] += '…'; } return out;
}
/** Where a resident is shown: a sleeper at their house, everybody else where they stand. The camera follows exactly this. */
function spotOf(r, v) { return r && r.state === 'asleep' && homeOf.has(r.id) ? mid(homeOf.get(r.id)).map(n => n + 0.5) : [v.x + 0.5, v.y + 0.5]; }
const stage = Stage.create(W, { pixelArt: window.PixelArt }), tagAt = { last: new Map(), panels: [], at: -1e9 };
const levelFor = k => { const l = opt.style === 'pixel' ? PIXEL_LEVELS : LEVELS; return l.find(q => q >= k * 0.8) || l[l.length - 1]; }; // the scale of the map tiles in use
function drawActors(trains) {
  const fid = UI.following, tags = [], ghosts = [], k = cam.z * dpr, px = opt.style === 'pixel';
  const items = town.residents.map(r => { const v = seen.get(r.id); return { kind: 'res', r, v, depth: v.x + v.y }; });
  for (const tr of trains) for (const car of tr.cars) items.push({ kind: 'car', tr, car, depth: car.cx + car.cy });
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) {
    if (it.kind === 'car') {
      const { car } = it, w = iso(car.cx, car.cy), p = toScreen(w[0], w[1]);
      if (p[0] < -140 || p[1] < -140 || p[0] > vw + 140 || p[1] > vh + 140) continue;
      if (cam.z < 0.2) {
        ctx.fillStyle = car.kind === 'enoden' ? '#3F7F5A' : '#3C6FB4';
        ctx.strokeStyle = '#2C2338'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        continue;
      }
      const sp = px && Engine.getTrainSprite8Bit(car.v, car.w, car.h);
      const d = stage.dress({ id: 'tr:' + car.id, x: car.cx, y: car.cy, w: car.w, h: car.h, box: Movers.CAR_BOX, k, L: levelFor(k), style: opt.style, key: car.v + (opt.style === 'clean' ? '|c' : '') }, g => {
        if (sp) { g.imageSmoothingEnabled = false; g.drawImage(sp.canvas, -sp.anchorX * 2, -sp.anchorY * 2, sp.w * 2, sp.h * 2); }
        else Engine.drawTrainVector(g, car.v, car.w, car.h, false);
      });
      const X = Math.round((d.x0 - cam.x) * k + cv.width / 2), Y = Math.round((d.y0 - cam.y) * k + cv.height / 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(d.c, X, Y); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      continue;
    }
    const { r, v } = it, inn = hidden(r, v), at = spotOf(r, v), w = iso(...at), p = toScreen(w[0], w[1]), me = r.id === fid; v.sx = null;
    if (p[0] < -90 || p[1] < -110 || p[0] > vw + 90 || p[1] > vh + 90) continue;
    if (cam.z < 0.2) { ctx.beginPath(); ctx.arc(p[0], p[1], me ? 7 : 5, 0, Math.PI * 2); ctx.fillStyle = me ? '#F2C14E' : r.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2C2338'; ctx.stroke(); v.sx = p[0]; v.sy = p[1]; if (me) tags.push({ r, x: p[0], y: p[1] - 8, body: 16 }); continue; }
    if (inn) { if (me) { v.sx = p[0]; v.sy = p[1] - 24 * cam.z; tags.push({ r, x: p[0], y: p[1] - 34 * cam.z, body: 34 * cam.z, inn }); } continue; }
    const walks = v.way && v.way.length, face = walks ? v.face : r.face || 0, hop = walks && !px && !reduce ? Math.abs(Math.sin(lastFrame / 110)) * 2 : 0, look = v.look[face], sp = px && Engine.getResidentSprite8Bit(look);
    const d = stage.dress({ id: r.id, x: at[0], y: at[1], k, L: levelFor(k), style: opt.style, key: face + '|' + hop.toFixed(2) + (me ? '|me' : ''), ghost: me }, g => {
      if (me) { g.beginPath(); g.ellipse(0, 0, 17, 8.5, 0, 0, Math.PI * 2); g.strokeStyle = '#F2C14E'; g.lineWidth = Math.max(2 / cam.z, 3.5); g.stroke(); }
      if (sp) { g.imageSmoothingEnabled = false; g.drawImage(sp.canvas, -sp.anchorX * 2, -sp.anchorY * 2, sp.w * 2, sp.h * 2); } else { g.translate(0, -hop); Engine.drawResidentVector(g, look, 0, 0); }
    });
    const X = Math.round((d.x0 - cam.x) * k + cv.width / 2), Y = Math.round((d.y0 - cam.y) * k + cv.height / 2); // whole pixels of the screen, like the tiles of the map
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(d.c, X, Y); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (d.ghost) ghosts.push([d.ghost, X, Y]);
    v.sx = p[0]; v.sy = p[1] - 28 * cam.z; tags.push({ r, x: p[0], y: p[1] - 52 * cam.z, body: 56 * cam.z });
  }
  return {
    ghosts: () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.85; for (const [c, x, y] of ghosts) ctx.drawImage(c, x, y); ctx.globalAlpha = 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); },
    tags: () => layTags(tags, fid),
  };
}
/** Finds a place for every name and speech bubble first; then they can be drawn in any order. */
function layTags(tags, fid) {
  const now = lastFrame, items = [], words = new Map(), other = fid && (byId(fid) || {}).withId; // whoever the followed one talks with matters as much
  if (now - tagAt.at > 500) { tagAt.at = now; tagAt.panels = [...document.querySelectorAll('.hud .sheet')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ x: r.left, y: r.top, w: r.width, h: r.height })); }
  const walls = tagAt.panels.slice(), bounds = { l: edge.l + 6, t: edge.t + 6, r: vw - edge.r - 6, b: vh - edge.b + 20 };
  for (const t of tags) {
    if (t.x < bounds.l - 6 || t.x > bounds.r + 6 || t.y + t.body < bounds.t || t.y > bounds.b) continue; // under a panel: no words from nobody
    const { r } = t, me = r.id === fid, says = r.bubble && !t.inn && cam.z >= 0.35; if (!t.inn && cam.z >= 0.28) walls.push({ x: t.x - 11 * cam.z, y: t.y, w: 22 * cam.z, h: t.body * 0.8, of: 'n:' + r.id }); // nobody's face is written over
    if (cam.z < 0.28 && !me) continue;
    const text = t.inn ? TownI18n.t(lang, 'app.inside', { name: r.name, act: lang === 'en' ? low(r.activity) : trAct(r.activity) }) : r.name, size = me ? 12 : 10.5; ctx.font = `${me ? 600 : 500} ${size}px ${fontD()}`; const id = 'n:' + r.id;
    words.set(id, { text, size, me }); items.push({ id, kind: 'name', x: t.x, y: t.y, w: Math.ceil(ctx.measureText(text).width) + 14, h: size + 8, body: t.body, pri: me ? 0 : says ? 1 : 4, must: me });
    if (!says) continue; const lines = wrap(TownI18n.bubble(lang, r.bubble.text), 28); ctx.font = `500 12px ${fontB()}`; let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width);
    words.set('b:' + r.id, { lines, x: t.x, y: t.y }); items.push({ id: 'b:' + r.id, kind: 'bubble', x: t.x, y: t.y - 4 - size - 8, w: Math.ceil(bw) + 16, h: lines.length * 15 + 9, body: t.body + 4 + size + 8, pri: me ? 2 : r.id === other ? 2.5 : 3, must: me || r.id === other });
  }
  const got = Stage.place(items, { bounds, walls, last: tagAt.last }); tagAt.last = got;
  return {
    boxes: [...[...got.values()], ...tags.filter(t => !t.inn && cam.z >= 0.28).map(t => ({ x: t.x - 12 * cam.z, y: t.y, w: 24 * cam.z, h: t.body }))].map(b => [b.x, b.y, b.w, b.h]),
    draw() {
      for (const [id, b] of got) { // bubbles, each with a tail that points at the speaker
        if (b.kind !== 'bubble') continue; const w = words.get(id), cx = clamp(w.x, b.x + 10, b.x + b.w - 10), below = b.y > w.y, side = b.y + b.h > w.y - 2 && !below;
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3B2F45'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.stroke();
        ctx.beginPath(); if (side) { const l = b.x > w.x, x = l ? b.x : b.x + b.w, y = b.y + b.h / 2; ctx.moveTo(x, y - 4); ctx.lineTo(x + (l ? -6 : 6), y); ctx.lineTo(x, y + 4); } else { const y = below ? b.y : b.y + b.h, dy = below ? -6 : 6; ctx.moveTo(cx - 5, y); ctx.lineTo(cx + clamp(w.x - cx, -8, 8), y + dy); ctx.lineTo(cx + 5, y); } ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2C2338'; ctx.font = `500 12px ${fontB()}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; w.lines.forEach((l, i) => ctx.fillText(l, b.x + 8, b.y + 12 + i * 15));
      }
      for (const [id, b] of got) if (b.kind === 'name') { const w = words.get(id); pill(w.text, b.x + b.w / 2, b.y + b.h / 2, w.me ? '#F2C14E' : 'rgba(255,255,255,.94)', '#2C2338', w.size, w.me); }
    },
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
const nightAmt = () => Atmosphere.nightAt(town.tick % 1440);
// ---------- which windows are lit: exactly what the tooltips say ----------
const TIMER_OFF = o => 1320 + o.s % 5 * 15; // an empty home has a lamp on a timer, off between 10 and 11 PM
const timer = o => { const m = town.tick % 1440; return m >= 1080 && m < TIMER_OFF(o) ? TIMER_OFF(o) : null; };
let litTick = -1, litBy = null;
function litNow() { // per building and minute: 2 all windows, 1 a few, 0 none
  if (litTick === town.tick) return litBy; litTick = town.tick;
  const homes = new Map(); for (const r of town.residents) { const h = homeOf.get(r.id); if (h) homes.set(h, Math.max(homes.get(h) || 0, r.state === 'home' ? 2 : 0)); }
  const level = new Map(), of = o => { const e = TownLens.entry(o); return e.beh === 'home' ? homes.has(o) ? homes.get(o) : timer(o) != null ? 1 : 0 : e.beh === 'open' ? (isOpen(o) ? 2 : 0) : e.beh === 'always' ? 2 : e.beh === 'beacon' ? 2 : 0; };
  litBy = w => { let l = level.get(w.o); if (l === undefined) { l = of(w.o); level.set(w.o, l); } return l === 2 ? (w.n * 7 + w.o.i) % 5 > 0 : l === 1 && (w.n + w.o.i) % 3 === 0; };
  return litBy;
}
function draw(now) {
  const k = cam.z * dpr, cw = cv.width, chh = cv.height, isPixel = opt.style === 'pixel', sky = isPixel ? '#A8CCFF' : '#BFD9E6';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = sky; ctx.fillRect(0, 0, cw, chh);
  const dx = wx => (wx - cam.x) * k + cw / 2;
  const dy = wy => (wy - cam.y) * k + chh / 2;
  ctx.imageSmoothingEnabled = !isPixel;
  ctx.drawImage(base, dx(WX0), dy(WY0), WW * k, WH * k);

  wanted = []; const sk = opt.style[1]; // tiles of all styles share the cache: 'a'rtoon, 'l'ean, 'i'xel
  if (k > BS * 1.25) {
    const L = levelFor(k);
    const s = T / L;
    const x0 = wxAt(0), x1 = wxAt(vw), y0 = wyAt(0), y1 = wyAt(vh);
    const i0 = Math.max(0, Math.floor((x0 - WX0) / s));
    const i1 = Math.min(Math.ceil(WW / s) - 1, Math.floor((x1 - WX0) / s));
    const j0 = Math.max(0, Math.floor((y0 - WY0) / s));
    const j1 = Math.min(Math.ceil(WH / s) - 1, Math.floor((y1 - WY0) / s));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const key = sk + L + ':' + i + ':' + j;
        const t = touch(key); // tile
        const X = Math.round(dx(WX0 + i * s));
        const Y = Math.round(dy(WY0 + j * s));
        const X1 = Math.round(dx(WX0 + (i + 1) * s));
        const Y1 = Math.round(dy(WY0 + (j + 1) * s));
        if (t === EMPTY) continue;
        if (t && t !== PENDING) { ctx.drawImage(t, X, Y, X1 - X, Y1 - Y); continue; }
        if (!t) wanted.push([L, i, j, key, Math.hypot(WX0 + (i + 0.5) * s - cam.x, WY0 + (j + 0.5) * s - cam.y)]);
        const pL = L / 2, pk2 = sk + pL + ':' + (i >> 1) + ':' + (j >> 1), pt = cache.get(pk2);
        if (pt && isTile(pt)) {
          ctx.drawImage(pt, (i & 1) * T / 2, (j & 1) * T / 2, T / 2, T / 2, X, Y, X1 - X, Y1 - Y);
        } else {
          const cL = L * 2;
          for (let b = 0; b < 2; b++) {
            for (let a = 0; a < 2; a++) {
              const ct = cache.get(sk + cL + ':' + (i * 2 + a) + ':' + (j * 2 + b));
              if (ct && isTile(ct)) {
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
  const ho = UI.hover && UI.hover.object, ht = UI.hover && UI.hover.train;
  if (ho) { // around an object; along the two front walls of a building
    const q = TownLens.footprint(ho).map(p => toScreen(p[0], p[1])); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
    if (TownLens.isBuilding(ho)) { ctx.moveTo(...q[3]); ctx.lineTo(...q[2]); ctx.lineTo(...q[1]); } else { q.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); }
    ctx.lineWidth = 5; ctx.strokeStyle = '#2C2338'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  }
  if (ht) {
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const car of ht.cars) {
      const z = W.elev ? W.elev(car.cx, car.cy) : 0;
      const q = TownLens.footprint({ x: car.x, y: car.y, w: car.w, h: car.h, z }).map(p => toScreen(p[0], p[1]));
      ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath();
      ctx.lineWidth = 4.5; ctx.strokeStyle = '#2C2338'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    }
  }
  const late = drawActors(lastTrains), nt = nightAmt();
  const dark = TownLens.isDark(town.tick % 1440), view = { z: cam.z, vw, vh, x0: wxAt(0), y0: wyAt(0), x1: wxAt(vw), y1: wyAt(vh), sx: wx => (wx - cam.x) * cam.z + vw / 2, sy: wy => (wy - cam.y) * cam.z + vh / 2, style: opt.style, night: nt, glow: dark ? 0.45 + 0.55 * nt : 0, still: reduce };
  Atmosphere.light(ctx, view, town.tick % 1440, town.weather && town.weather.kind);
  if (dark && lights) Atmosphere.night(ctx, view, lights, litNow());
  if (town.weather) Atmosphere.weather(ctx, view, town.weather.kind, now);
  late.ghosts(); const tags = late.tags(); if (opt.labels) drawLabels(tags.boxes); tags.draw();

  const mw = mini.width, mh = mini.height, fid = UI.following;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.imageSmoothingEnabled = !isPixel; mctx.fillStyle = sky; mctx.fillRect(0, 0, mw, mh); mctx.drawImage(base, 0, 0, mw, mh);
  const r = [(wxAt(edge.l) - WX0) / WW * mw, (wyAt(edge.t) - WY0) / WH * mh, (vw - edge.l - edge.r) / cam.z / WW * mw, (vh - edge.t - edge.b) / cam.z / WH * mh];
  mctx.lineWidth = 3.5 * dpr; mctx.strokeStyle = '#3B2F45'; mctx.strokeRect(...r); mctx.lineWidth = 1.5 * dpr; mctx.strokeStyle = '#FFFFFF'; mctx.strokeRect(...r);
  for (const tr of lastTrains) { const w = iso(tr.cx, tr.cy); mctx.beginPath(); mctx.arc((w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh, 3.2 * dpr, 0, Math.PI * 2); mctx.fillStyle = tr.kind === 'enoden' ? '#3F7F5A' : '#3C6FB4'; mctx.fill(); mctx.lineWidth = 1.2 * dpr; mctx.strokeStyle = '#FFFFFF'; mctx.stroke(); }
  for (const p of town.residents.slice().sort((a, b) => (a.id === fid) - (b.id === fid))) { const v = seen.get(p.id), w = iso(...spotOf(p, v)), me = p.id === fid; mctx.beginPath(); mctx.arc((w[0] - WX0) / WW * mw, (w[1] - WY0) / WH * mh, (me ? 5.5 : 3.6) * dpr, 0, Math.PI * 2); mctx.fillStyle = me ? '#F2C14E' : p.color; mctx.fill(); mctx.lineWidth = 1.4 * dpr; mctx.strokeStyle = '#2C2338'; mctx.stroke(); }
}

// ---------- what the observer interface reads ----------
const low = s => s.charAt(0).toLowerCase() + s.slice(1), up = s => s.charAt(0).toUpperCase() + s.slice(1);
const time = m => TownI18n.time(lang, m);
const dayOf = tick => Math.floor(tick / 1440) + 1, GROUP = { activity: 'day', gossip: 'talk', chat: 'talk', event: 'news' };
const person = r => ({ name: r.name, act: lang === 'en' ? low(r.activity) : trAct(r.activity), still: r.state !== 'walk' }), byId = id => town.residents.find(r => r.id === id);
const whereIs = r => trPlace(atHome(r) ? zoneById.get(r.homeZoneId).label : areaAt(r.x, r.y));
const lens = () => ({
  lang, minute: town.tick % 1440, time,
  title: o => { if (signed.has(o)) return trPlace(signed.get(o).label); const own = town.residents.filter(r => homeOf.get(r.id) === o); return own.length ? t('app.homeOf', { names: own.map(r => r.name).join(t('app.and')) }) : null; },
  place: o => trPlace(areaAt(...mid(o))),
  here: o => town.residents.filter(r => buildingOf(r) === o).map(person),
  near: o => town.residents.filter(r => { const v = seen.get(r.id); return !hidden(r, v) && TownLens.distTo(o, v.x, v.y) <= 1.5; }).map(person),
  tenants: o => town.residents.filter(r => homeOf.get(r.id) === o).map(r => ({ name: r.name, home: atHome(r), asleep: r.state === 'asleep' })),
  last: o => { const z = signed.get(o); if (z) for (let i = town.journal.length - 1; i >= 0; i--) { const e = town.journal[i]; if (e.zoneId === z.id && e.ids[0]) return { name: byId(e.ids[0]).name, time: time(e.tick) }; } return null; },
  weather: town.weather && town.weather.kind, timer,
  news: () => { for (let i = town.journal.length - 1; i >= 0; i--) if (GROUP[town.journal[i].kind] !== 'day') return TownI18n.journal(lang, town.journal[i].text); return ''; },
});
function hit(px, py) {
  let best = null, bd = 1e9;
  for (const r of town.residents) { const v = seen.get(r.id); if (v.sx == null) continue; const near = Math.abs(px - v.sx) < 60 * cam.z + 9 && Math.abs(py - v.sy) < 60 * cam.z + 9; if (near && r.id !== UI.following && cam.z >= 0.2 && stage.covered(r.id)) continue; const rx = Math.max(9, 17 * cam.z), ry = Math.max(9, 34 * cam.z), dx = Math.abs(px - v.sx) / rx, dy = Math.abs(py - v.sy) / ry; const d = dx + dy - (r.id === UI.following ? 2 : 0); if (dx <= 1 && dy <= 1 && d < bd) { bd = d; best = r; } } // of several in reach, the one being followed
  if (best) {
    const moodText = best.mood ? TownI18n.mood(lang, best.mood) : '';
    const thoughtText = best.thought && best.state !== 'talk' ? TownI18n.thought(lang, best.thought, best.mind) : '';
    return { resident: best.id, model: { key: 'r:' + best.id, building: false, name: best.name, type: TownI18n.species(lang, best.species), category: lang === 'en' ? up(best.role) : TownI18n.role(lang, best.role), place: whereIs(best), tone: best.state === 'talk' ? 'busy' : best.state === 'walk' ? 'idle' : 'on', status: trAct(best.activity), peopleLabel: '', people: [], note: [moodText && (best.sheltered ? t('app.keepingDry', { mood: moodText }) : moodText), thoughtText ? `“${thoughtText}”` : ''].filter(Boolean).join('\n') } };
  }
  const wx = wxAt(px), wy = wyAt(py);
  for (const tr of lastTrains) {
    for (const car of tr.cars) {
      const z = W.elev ? W.elev(car.cx, car.cy) : 0, topY = (car.x + car.y) * 16 - z - 52;
      const box = { x: car.x, y: car.y, w: car.w, h: car.h, z, bb: [0, topY, 0, 0] };
      if (TownLens.inPrism(box, wx, wy)) return { train: tr, model: movers.tooltip(tr, trPlace(areaAt(car.cx, car.cy)), i18nCtx) };
    }
  }
  const o = TownLens.pick(W, wx, wy, cam.z); return o ? { object: o, model: TownLens.describe(o, lens()) } : null;
}
function portrait(c, id) {
  const g = c.getContext('2d'), w = c.width, h = c.height, v = seen.get(id), sp = opt.style === 'pixel' && Engine.getResidentSprite8Bit(v.preset); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); c.className = sp ? 'pixelated' : '';
  if (sp) { const k = Math.max(1, Math.floor(h / 30)); g.imageSmoothingEnabled = false; g.drawImage(sp.canvas, Math.round(w / 2 - sp.anchorX * k), Math.round(h * 0.94 - sp.anchorY * k), sp.w * k, sp.h * k); }
  else { const k = h / 59; g.setTransform(k, 0, 0, k, w / 2, h * 0.94); Engine.drawResidentVector(g, v.preset, 0, 0); }
}
const source = {
  t, canvas: cv, mini,
  clock: () => {
    const m = town.tick % 1440, w = town.weather, e = town.event, at = e && zoneById.get(e.zoneId);
    const evName = e ? TownI18n.eventName(lang, e.name) : '', atName = at ? trPlace(at.label) : '';
    return { text: TownI18n.clockText(lang, dayOf(town.tick), town.tick), minute: m, day: dayOf(town.tick),
      sky: w && { kind: w.kind === 'sunny' && TownLens.isDark(m) ? 'night' : w.kind, label: TownI18n.weatherLabel(lang, w.label), note: t('app.until', { t: time(w.until) }) },
      event: e && at ? (e.off ? t('app.eventOff', { name: evName }) : town.tick >= e.from ? t('app.eventAt', { name: evName, place: atName }) : t('app.eventNext', { t: time(e.from), name: evName, place: atName })) : '' };
  },
  roster: () => town.residents.map(r => ({ id: r.id, name: r.name, role: TownI18n.role(lang, r.role), color: r.color, state: r.state, act: trAct(r.activity), place: whereIs(r) })),
  detail: id => { const r = byId(id); return { name: r.name, sub: `${TownI18n.species(lang, r.species)} · ${TownI18n.role(lang, r.role)}`, act: trAct(r.activity), mind: TownI18n.thought(lang, r.thought || '', r.mind), mood: TownI18n.mood(lang, r.mood), moodKey: r.mood, source: r.mind, friends: (r.friends || []).map(f => ({ name: byId(f.id).name, tier: TownI18n.tier(lang, f.tier), v: f.v, color: byId(f.id).color })), needs: [['app.need.hunger', 'hunger'], ['app.need.energy', 'energy'], ['app.need.social', 'social'], ['app.need.fun', 'fun']].map(([labelKey, k]) => ({ label: t(labelKey), v: r.needs[k] })),
    facts: [[t('app.fact.where'), whereIs(r)], [t('app.fact.home'), trPlace(zoneById.get(r.homeZoneId).label)], [t('app.fact.works'), `${trPlace(zoneById.get(r.workZoneId).label)}, ${t('app.hours', { from: time(r.workFrom * 60), to: time(r.workTo * 60) })}`], [t('app.fact.coins'), String(r.coins)], [t('app.fact.heard'), r.heard ? TownI18n.fact(lang, r.heard) : t('app.fact.none')]] }; },
  log: id => ({ rev: logRev + '|' + lang, list: town.journal.filter(e => !id || e.ids.includes(id)).map(e => ({ t: e.tick, k: e.kind, group: GROUP[e.kind] || 'day', color: (byId(id || e.ids[0]) || {}).color, text: () => TownI18n.journal(lang, e.text), src: e.lines && e.src, lines: e.lines && e.lines.map(l => ({ name: (byId(l.id) || { name: '' }).name, text: l.text })) })) }),
  diary: id => (town.diaries[id] || []).map(d => ({ day: d.day, text: TownI18n.diary(lang, d.text, d.src), src: d.src })), diaryRev: () => diaryRev + '|' + lang, time, dayOf, portrait, look: () => opt.style, hit,
  cam: { pan: (dx, dy) => setView(cam.x - dx / cam.z, cam.y - dy / cam.z), zoomAt, zoom: zoomBy, fit: () => flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom(), 600), halt: () => { cam.anim = null; }, mini: (fx, fy) => setView(WX0 + fx * WW - offX() / cam.z, WY0 + fy * WH - offY() / cam.z) },
  onFollow: id => { if (id) stopDirector(); chase(id); syncDirectorUI(); },
  onInteract: () => { stopDirector(); },
  onEscape: () => { let used = false; if ($('awayCard') && !$('awayCard').hidden) { hideAway(); used = true; } if (stopDirector()) used = true; return used; },
  isDirecting: () => director.active,
  onLayout: () => { const was = edge; edge = UI ? UI.insets() : edge; resize(); if (!cam.chase) { cam.x += ((was.l - was.r) - (edge.l - edge.r)) / 2 / cam.z; keepIn(); } },
};

// ---------- B4: "While you were away" catch-up card ----------
let lastAwayRaw = null;
function hideAway() { const c = $('awayCard'); if (c) c.hidden = true; lastAwayRaw = null; }
function renderAwayCard() {
  if (!lastAwayRaw) return;
  const { entries, fromTick, toTick } = lastAwayRaw;
  const summary = Away.summarize(entries, fromTick, toTick, { minTicks: AWAY_MIN_TICKS, lang });
  if (!summary) return;
  const card = $('awayCard'), list = $('awayList'), closer = $('awayCloser');
  $('awayElapsed').textContent = summary.elapsedLabel;
  list.textContent = '';
  for (const e of summary.highlights) {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.className = 'away-item';
    const meta = document.createElement('span'); meta.className = 'away-meta';
    const z = e.zoneId && zoneById.get(e.zoneId);
    meta.textContent = `${t('ob.day', { n: e.day })} · ${time(e.tick)}` + (z ? ` · ${trPlace(z.label)}` : '');
    const tx = document.createElement('span'); tx.textContent = TownI18n.journal(lang, e.text);
    b.append(meta, tx);
    b.addEventListener('click', () => focusHighlight(e));
    li.append(b); list.append(li);
  }
  closer.textContent = '';
  if (summary.closer.length) {
    const lb = document.createElement('b'); lb.textContent = t('app.awayCloser');
    closer.append(lb);
    for (const c of summary.closer) {
      const chip = document.createElement('span'); chip.className = 'away-chip';
      const pairText = c.names.includes(' & ') ? c.names.split(' & ').join(t('app.and')) : c.names;
      chip.textContent = `${pairText} · ${t('app.tierPl.' + c.tier)}`;
      closer.append(chip);
    }
    closer.hidden = false;
  } else {
    closer.hidden = true;
  }
  card.hidden = false;
}
function focusHighlight(entry) {
  stopDirector();
  if (UI) UI.release();
  let pt = null;
  if (entry.zoneId && zoneById.has(entry.zoneId)) {
    const z = zoneById.get(entry.zoneId);
    pt = iso(z.X + z.W / 2, z.Y + z.H / 2);
  } else if (entry.ids && entry.ids.length) {
    const r = byId(entry.ids[0]), v = r && seen.get(r.id);
    if (r && v) pt = iso(...spotOf(r, v));
  }
  if (!pt) {
    const z = W.zones.find(q => q.label === 'Kamakura Station' || q.label === 'Komachi-dori Shops') || W.zones[0];
    if (z) pt = iso(z.X + z.W / 2, z.Y + z.H / 2);
  }
  if (pt) flyTo(pt[0], pt[1] - 20, Math.min(ZMAX, Math.max(0.75, cam.z)), 850);
}
async function checkAway(fromTick, toTick) {
  if (fromTick == null || toTick - fromTick < AWAY_MIN_TICKS) return;
  try {
    const res = await fetch(API + '/chronicle?limit=100');
    if (!res.ok) return;
    const data = await res.json();
    const entries = data.entries || [];
    if (!Away.summarize(entries, fromTick, toTick, { minTicks: AWAY_MIN_TICKS, lang })) return;
    lastAwayRaw = { entries, fromTick, toTick };
    renderAwayCard();
  } catch { /* ignore transient network failure */ }
}

// ---------- connection ----------
function setLive(on) { $('live').className = 'live' + (on ? '' : ' down'); $('liveText').textContent = t(on ? 'ob.live' : 'ob.offline'); }
let first; const ready = new Promise(ok => { first = ok; });
TownLine.open({ url: (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + API + '/ws', hear, live: on => { setLive(on); if (on) first(); } });
await ready;

// ---------- start ----------
settleHomes(); resize();
function applyLang(nextLang, persist) {
  lang = TownI18n.LANGS.includes(nextLang) ? nextLang : 'en';
  if (persist) TownI18n.save(lang);
  TownI18n.ensureFont(lang);
  document.documentElement.lang = TownI18n.HTML_LANG[lang] || 'en';
  $('townName').textContent = trPlace(name);
  document.title = t('app.title', { town: trPlace(name) });
  for (const [attr, set] of [['data-i18n', (e, s) => { e.textContent = s; }], ['data-i18n-aria', (e, s) => e.setAttribute('aria-label', s)], ['data-i18n-title', (e, s) => e.setAttribute('title', s)]]) {
    for (const e of document.querySelectorAll(`[${attr}]`)) set(e, t(e.getAttribute(attr)));
  }
  for (const [id, code] of [['langEn', 'en'], ['langJa', 'ja'], ['langZh', 'zh']]) {
    const b = $(id);
    if (b) b.setAttribute('aria-pressed', String(lang === code));
  }
  setLive(!$('live').className.includes('down'));
  if (UI) { UI.refresh(); UI.layout(); }
  if (director.active && town) {
    director.step(performance.now(), directorSnap(lastTrains), directorView());
    syncDirectorUI();
  }
  if (lastAwayRaw) renderAwayCard();
}
applyLang(lang, false);
setLive(true);
UI = ObserverUI.create(source);
UI.layout(); edge = UI.insets();
for (const [id, code] of [['langEn', 'en'], ['langJa', 'ja'], ['langZh', 'zh']]) {
  const b = $(id);
  if (b) b.addEventListener('click', () => applyLang(code, true));
}
lastTrains = movers.trainsAt(town.tick, 0);
{ // B1 + B2: Smart opening shot (frames an awake resident immediately; Auto-Director starts automatically)
  const open = director.step(performance.now(), directorSnap(lastTrains), directorView(), { opening: true });
  if (open) { cam.z = open.target.z; cam.x = open.target.x; cam.y = open.target.y; keepIn(); syncDirectorUI(); }
  else {
    const n = {}; for (const r of town.residents) n[r.workZoneId] = (n[r.workZoneId] || 0) + (zoneById.get(r.workZoneId).t === 'com' ? 1.5 : 1) + (zoneById.get(r.workZoneId).mark ? 1 : 0);
    const z = zoneById.get(Object.keys(n).sort((a, b) => n[b] - n[a])[0]), c = iso(z.X + z.W / 2, z.Y + z.H / 2); cam.x = c[0] - offX() / cam.z; cam.y = c[1] - offY() / cam.z; keepIn();
  }
}
$('watchBtn').addEventListener('click', () => {
  if (director.active) { stopDirector(); return; }
  if (UI.following) UI.follow(null);
  director.start(performance.now());
  const open = director.step(performance.now(), directorSnap(lastTrains), directorView());
  if (open) flyTo(open.target.cx, open.target.cy, open.target.z, 1000);
  syncDirectorUI(); UI.render();
});
$('awayClose').addEventListener('click', hideAway);
if (!awayChecked) { awayChecked = true; Away.writeSeen(SLUG, town.tick); lastSavedTick = town.tick; checkAway(initialSeenTick, town.tick); }
window.addEventListener('pagehide', () => { if (town) Away.writeSeen(SLUG, town.tick); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && town) Away.writeSeen(SLUG, town.tick); });
function setStyle(s) {
  opt.style = s; pref.set('style', s); Engine.setOutlines(s !== 'clean'); cv.className = mini.className = s === 'pixel' ? 'pixelated' : '';
  for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', String(b.dataset.style === s));
  useBase(); UI.refresh();
}
for (const b of document.querySelectorAll('[data-style]')) b.addEventListener('click', () => setStyle(b.dataset.style));
for (const k of ['labels', 'grid']) {
  const b = $(k + 'Btn'), sync = () => b.setAttribute('aria-pressed', String(opt[k])); sync();
  b.addEventListener('click', () => { opt[k] = !opt[k]; pref.set(k, opt[k] ? '1' : '0'); sync(); });
}
setStyle(opt.style); $('loading').remove();

function frame() {
  requestAnimationFrame(frame); const now = performance.now();
  const frac = reduce ? 0 : clamp((now - tickAt) / 1000, 0, 0.999);
  lastTrains = movers.trainsAt(town.tick, frac);
  moveResidents(now); moveCam(now); draw(now);
  UI.hoverTick(now, cam.x.toFixed(1) + cam.y.toFixed(1) + cam.z.toFixed(3)); UI.zoomText(Math.round(cam.z * 100) + '%');
  const busy = now - moving < 120, budget = busy ? 7 : 14;
  while (wanted.length && performance.now() - now < budget && !(opt.style === 'pixel' && worker && (!workerUp || jobs >= WORKER_JOBS))) { const [L, i, j, key] = wanted.shift(); if (!cache.has(key)) { cache.set(key, makeTile(L, i, j, key)); trim(); } }
  if (!wanted.length && !busy && basePieces.length && performance.now() - now < budget) basePiece();
}
requestAnimationFrame(frame);
})();
