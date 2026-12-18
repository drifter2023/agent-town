
// ---------- drawing: scalable 1/8 base + 512x512 LRU raster-tile cache, 8-bit mode, camera & minimap ----------
const cv = $('map'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini && mini.getContext ? mini.getContext('2d') : null;
const WX0 = -ROWS * 32 - 64, WX1 = COLS * 32 + 64, WY0 = -340, WY1 = (COLS + ROWS) * 16 + 64, WORLD_W = WX1 - WX0, WORLD_H = WY1 - WY0;
const TILE_SZ = 512, LEVELS = [0.25, 0.5, 1, 2], PIXEL_LEVELS = [0.25, 0.5], BS = 0.125, ZMAX = 1.4, DEFAULT_ZOOM = 0.85;
const PIXEL_KEY = 'agent-town-pixel', PX_SCALE = 0.5;
const getPA = () => (typeof PixelArt !== 'undefined' ? PixelArt : (typeof window !== 'undefined' && window.PixelArt) || null);
const perfNow = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let pixelMode = false, pixelRingCv = null;
let view = { w: 760, h: 500, k: 1 };
let cam = { x: 0, y: 0, z: DEFAULT_ZOOM, anim: null, chase: null, init: false };
let labelsOn = true, UI = null;
let moving = 0;
const sprites = {}, occCache = new Map();

function initialPixel() {
  try { return localStorage.getItem(PIXEL_KEY) === '1'; } catch (e) { return false; }
}
function canBlit(g) {
  try { const p = g && g.createImageData && g.createImageData(1, 1); return !!(p && p.data); } catch (e) { return false; }
}
function pixelToCanvas(pctx, canvas, scale) {
  const s = scale || 1, c = canvas || document.createElement('canvas');
  const outW = Math.round(pctx.width * s), outH = Math.round(pctx.height * s);
  c.width = outW; c.height = outH;
  const g = c.getContext('2d');
  if (g) g.imageSmoothingEnabled = false;
  if (canBlit(g)) { try { pctx.blitTo(c, s); } catch (e) {} }
  return c;
}
function getPixelRing() {
  if (pixelRingCv) return pixelRingCv;
  const PA = getPA();
  const pctx = PA.createPixelCtx(20, 12, { palette: 'nes', dither: false, outline: true, cleanCorners: true });
  pctx.setTransform(PX_SCALE, 0, 0, PX_SCALE, 10, 6);
  pctx.beginPath(); pctx.ellipse(0, 0, 15, 7.5, 0, 0, Math.PI * 2); pctx.strokeStyle = '#F2C14E'; pctx.lineWidth = 2.5; pctx.stroke();
  pixelRingCv = pixelToCanvas(pctx, null, 1);
  return pixelRingCv;
}
function clearOccCache() { occCache.clear(); }
function invalidatePixelCaches() {
  for (const k in sprites) delete sprites[k];
  clearOccCache();
  pixelRingCv = null;
  const PA = getPA();
  if (PA && PA.clearResidentCache) PA.clearResidentCache();
}
function applyPixelUI() {
  const btn = $('pixelBtn'), pa = !!getPA();
  if (btn) { btn.hidden = !pa; btn.setAttribute('aria-pressed', String(pixelMode)); }
  cv.className = pixelMode ? 'pixelated' : '';
  if (cv.style) cv.style.imageRendering = pixelMode ? 'pixelated' : '';
  if (mini) { mini.className = pixelMode ? 'pixelated' : ''; if (mini.style) mini.style.imageRendering = pixelMode ? 'pixelated' : ''; }
  ctx.imageSmoothingEnabled = !pixelMode;
}
function setPixel(on, remember) {
  if (!getPA()) { pixelMode = false; applyPixelUI(); return; }
  pixelMode = !!on;
  if (remember !== false) { try { localStorage.setItem(PIXEL_KEY, pixelMode ? '1' : '0'); } catch (e) {} }
  invalidatePixelCaches();
  applyPixelUI();
  rebuildGround();
  if (S && UI) { draw(perfNow()); UI.refresh(); }
}

// --- 1/8-scale base canvas (whole world silhouette + minimap source, refined in idle slices) ---
const baseCv = document.createElement('canvas');
baseCv.width = Math.ceil(WORLD_W * BS);
baseCv.height = Math.ceil(WORLD_H * BS);
const bctx = baseCv.getContext('2d');
let basePieces = [], baseReady = false;
function baseFlat() {
  baseReady = true;
  if (!bctx) return;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, baseCv.width, baseCv.height);
  const PA = getPA();
  if (pixelMode && PA && canBlit(bctx)) {
    const pctx = PA.createPixelCtx(baseCv.width, baseCv.height, { palette: 'nes', dither: false, outline: false });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(pctx, WX0, WY0, WX1, WY1, 2);
    try { pctx.blitTo(baseCv, 1); } catch (e) {}
  } else {
    bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(bctx, WX0, WY0, WX1, WY1, 2);
  }
  basePieces = [];
  const nx = 8, ny = 5;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px0 = Math.round(baseCv.width * i / nx), px1 = Math.round(baseCv.width * (i + 1) / nx);
    const py0 = Math.round(baseCv.height * j / ny), py1 = Math.round(baseCv.height * (j + 1) / ny);
    basePieces.push([WX0 + px0 / BS, WY0 + py0 / BS, WX0 + px1 / BS, WY0 + py1 / BS, px0, py0, px1, py1]);
  }
  const cx = cam.x, cy = cam.y;
  basePieces.sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - cx, (a[1] + a[3]) / 2 - cy) - Math.hypot((b[0] + b[2]) / 2 - cx, (b[1] + b[3]) / 2 - cy));
}
function basePiece() {
  const p = basePieces.shift(); if (!p || !bctx) return;
  const PA = getPA();
  if (pixelMode && PA && canBlit(bctx)) {
    const px0 = p[4], py0 = p[5], pw = p[6] - px0, ph = p[7] - py0;
    if (pw <= 0 || ph <= 0) return;
    const pctx = PA.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS - px0, -WY0 * BS - py0);
    W.render(pctx, p[0], p[1], p[2], p[3], 1);
    try { const img = bctx.createImageData(pw, ph); img.data.set(pctx.getBuffer()); bctx.putImageData(img, px0, py0); } catch (e) {}
    return;
  }
  bctx.save();
  bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
  bctx.beginPath(); bctx.rect(p[0], p[1], p[2] - p[0], p[3] - p[1]); bctx.clip();
  W.render(bctx, p[0], p[1], p[2], p[3], 1);
  bctx.restore();
}

// --- 512x512 LRU raster-tile cache ---
const tileCache = new Map(), tilePool = [], TILE_EMPTY = 1;
let wantedTiles = [], tileCap = 64;
function isEmptyTile(x0, y0, x1, y1) {
  const c = [[x0 - 40, y0 - 20], [x1 + 40, y0 - 20], [x0 - 40, y1 + 340], [x1 + 40, y1 + 340]].map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  return c.every(p => p[0] < 0) || c.every(p => p[1] < 0) || c.every(p => p[0] > COLS) || c.every(p => p[1] > ROWS);
}
function makeTile(L, i, j) {
  const s = TILE_SZ / L, x0 = WX0 + i * s, y0 = WY0 + j * s;
  if (isEmptyTile(x0, y0, x0 + s, y0 + s)) return TILE_EMPTY;
  const c = tilePool.pop() || document.createElement('canvas');
  if (c.width !== TILE_SZ || c.height !== TILE_SZ) { c.width = TILE_SZ; c.height = TILE_SZ; }
  const PA = getPA();
  if (pixelMode && PA) {
    const pctx = PA.createPixelCtx(TILE_SZ, TILE_SZ, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
    W.render(pctx, x0, y0, x0 + s, y0 + s, L <= 0.25 ? 1 : 0);
    const g = c.getContext('2d'); if (g) g.imageSmoothingEnabled = false;
    if (canBlit(g)) { try { pctx.blitTo(c, 1); } catch (e) {} }
    return c;
  }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, TILE_SZ, TILE_SZ);
  g.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
  W.render(g, x0, y0, x0 + s, y0 + s, L <= 0.25 ? 1 : 0);
  return c;
}
function touchTile(key) {
  const v = tileCache.get(key);
  if (v !== undefined) { tileCache.delete(key); tileCache.set(key, v); }
  return v;
}
function trimTiles() {
  while (tileCache.size > tileCap) {
    const k = tileCache.keys().next().value, v = tileCache.get(k);
    tileCache.delete(k);
    if (v !== TILE_EMPTY && tilePool.length < 16) tilePool.push(v);
  }
}
function clearTiles() {
  tileCache.forEach(v => { if (v !== TILE_EMPTY && tilePool.length < 16) tilePool.push(v); });
  tileCache.clear();
  wantedTiles = [];
}
function rebuildGround() {
  clearTiles();
  clearOccCache();
  try { baseFlat(); } catch (e) {}
}
function workTiles(now) {
  const busy = now - moving < 120, budget = busy ? 6 : 12, t0 = perfNow();
  while (wantedTiles.length && perfNow() - t0 < budget) {
    const [L, i, j, key] = wantedTiles.shift();
    if (!tileCache.has(key)) { tileCache.set(key, makeTile(L, i, j)); trimTiles(); }
  }
  if (!wantedTiles.length && !busy && basePieces.length && perfNow() - t0 < budget) {
    basePiece();
  }
}

// --- camera: the one thing a viewer can move ---
const insets = () => (UI ? UI.insets() : { l: 0, r: 0, t: 0, b: 0 });
let edge = { l: 0, r: 0, t: 0, b: 0 }; // screen edges covered by panels, refreshed when the layout changes
const offX = () => (edge.l - edge.r) / 2, offY = () => (edge.t - edge.b) / 2; // from the middle of the window to the middle of the visible map
function fitZoom() { return Math.min((view.w - edge.l - edge.r) / WORLD_W, (view.h - edge.t - edge.b) / WORLD_H); }
function zmin() { return Math.max(0.02, Math.min(0.08, fitZoom() * 0.9)); }
function clampCam() {
  cam.z = clamp(cam.z, zmin(), ZMAX);
  cam.x = clamp(cam.x, WX0 - edge.l / cam.z, WX1 + edge.r / cam.z);
  cam.y = clamp(cam.y, WY0, WY1 + edge.b / cam.z);
  if (S) S.zoom = cam.z;
}
const wxAt = px => (px - view.w / 2) / cam.z + cam.x;
const wyAt = py => (py - view.h / 2) / cam.z + cam.y;
const toScreen = (wx, wy) => [(wx - cam.x) * cam.z + view.w / 2, (wy - cam.y) * cam.z + view.h / 2];
const ease = f => f * f * (3 - 2 * f), mixLog = (a, b, e) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e);
function setView(x, y, z) { cam.anim = null; cam.x = x; cam.y = y; if (z != null) cam.z = z; clampCam(); moving = perfNow(); }
function zoomAt(px, py, factor) {
  const wx = wxAt(px), wy = wyAt(py);
  cam.z = clamp(cam.z * factor, zmin(), ZMAX);
  cam.x = wx - (px - view.w / 2) / cam.z; cam.y = wy - (py - view.h / 2) / cam.z;
  clampCam(); moving = perfNow();
}
function flyTo(wx, wy, z, dur) { // glide until (wx, wy) sits in the middle of the visible map
  const put = e => { cam.z = e.z; cam.x = e.x - offX() / e.z; cam.y = e.y - offY() / e.z; clampCam(); };
  if (reduceMotion()) { cam.anim = null; put({ x: wx, y: wy, z }); return; }
  const a = { x: cam.x + offX() / cam.z, y: cam.y + offY() / cam.z, z: cam.z }, t0 = perfNow();
  cam.anim = now => { const f = Math.min(1, (now - t0) / (dur || 420)), e = ease(Math.max(0, f)); put({ x: a.x + (wx - a.x) * e, y: a.y + (wy - a.y) * e, z: mixLog(a.z, z, e) }); moving = now; if (f >= 1) cam.anim = null; };
}
function zoomBy(f) { const z = clamp(cam.z * f, zmin(), ZMAX); if (cam.chase) { cam.chase.z = z; cam.chase.from = { x: cam.x, y: cam.y, z: cam.z }; cam.chase.t0 = perfNow(); cam.chase.dur = 260; } else flyTo(cam.x + offX() / cam.z, cam.y + offY() / cam.z, z, 260); }
function fitWorld() { flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom(), 600); }
function chase(id) { // follow a resident: glide over first, then keep it in the middle
  cam.anim = null;
  cam.chase = id ? { id, z: cam.z < 0.6 ? DEFAULT_ZOOM : cam.z, from: { x: cam.x, y: cam.y, z: cam.z }, t0: perfNow(), dur: reduceMotion() ? 1 : 900 } : null;
}
let lastDraw = 0;
function moveCam(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastDraw) / 1000)); lastDraw = now;
  if (cam.anim) { cam.anim(now); return; }
  const c = cam.chase; if (!c) return;
  const r = S.res[c.id], p = P(r.fx + 0.5, r.fy + 0.5), at = z => [p[0] - offX() / z, p[1] - 24 - offY() / z], f = (now - c.t0) / c.dur;
  if (f < 1) { const e = ease(Math.max(0, f)), z = mixLog(c.from.z, c.z, e), q = at(z); cam.z = z; cam.x = c.from.x + (q[0] - c.from.x) * e; cam.y = c.from.y + (q[1] - c.from.y) * e; moving = now; }
  else { const k = 1 - Math.exp(-dt * 9), q = at(cam.z); cam.x += (q[0] - cam.x) * k; cam.y += (q[1] - cam.y) * k; }
  clampCam();
}

function resize() {
  const w = cv.clientWidth || 1280, h = cv.clientHeight || 800, k = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  view = { w, h, k };
  if (mini) {
    const mw = mini.clientWidth || 320, mh = Math.max(40, Math.round(mw * WORLD_H / WORLD_W));
    if (mini.style) mini.style.height = mh + 'px';
    const bw = Math.round(mw * k), bh = Math.round(mh * k);
    if (mini.width !== bw || mini.height !== bh) { mini.width = bw; mini.height = bh; }
  }
  tileCap = Math.max(64, Math.min(200, Math.ceil((cv.width / TILE_SZ + 2) * (cv.height / TILE_SZ + 2) * 2.5)));
}

function spriteFor(r, color, s) {
  const PA = getPA();
  if (pixelMode && PA) {
    const key = 'px|' + (color ? 'c' : 'g'); let sp = sprites[r.id];
    if (sp && sp.key === key) return sp.cv;
    const pw = Math.round(GW * PX_SCALE), ph = Math.round(GH * PX_SCALE);
    const pctx = PA.createPixelCtx(pw, ph, { palette: 'nes', dither: false, outline: false });
    pctx.setTransform(PX_SCALE, 0, 0, PX_SCALE, 0, 0);
    PA.drawResident8Bit(pctx, Object.assign({}, DEF[r.id].look, { online: color }), GX, GY, PX_SCALE);
    const c = pixelToCanvas(pctx, sp && sp.cv, 1);
    sprites[r.id] = { key, cv: c }; return c;
  }
  const ss = Math.min(4, Math.max(1, Math.ceil(s * 2) / 2)), key = (color ? 'c' : 'g') + ss; let sp = sprites[r.id];
  if (sp && sp.key === key) return sp.cv;
  const c = (sp && sp.cv) || document.createElement('canvas'); c.width = Math.ceil(GW * ss); c.height = Math.ceil(GH * ss);
  const g = c.getContext('2d'); g.setTransform(ss, 0, 0, ss, 0, 0); g.clearRect(0, 0, GW, GH);
  resident(g, Object.assign({}, DEF[r.id].look, { online: color }), GX, GY);
  sprites[r.id] = { key, cv: c }; return c;
}
function bakePixelOcc(o) {
  const key = o.i + '|' + LANG;
  let sp = occCache.get(key);
  if (sp) { occCache.delete(key); occCache.set(key, sp); return sp; }
  const PA = getPA();
  const x0 = Math.floor(o.bb[0]), y0 = Math.floor(o.bb[1]), w = Math.max(4, Math.ceil(o.bb[2] - x0)), h = Math.max(4, Math.ceil(o.bb[3] - y0));
  const pw = Math.max(2, Math.round(w * PX_SCALE)), ph = Math.max(2, Math.round(h * PX_SCALE));
  const pctx = PA.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true, cleanCorners: true });
  pctx.setTransform(PX_SCALE, 0, 0, PX_SCALE, -x0 * PX_SCALE, -y0 * PX_SCALE);
  W.drawObj(pctx, o);
  sp = { cv: pixelToCanvas(pctx, null, 1), x0, y0, w, h };
  occCache.set(key, sp);
  if (occCache.size > 64) occCache.delete(occCache.keys().next().value);
  return sp;
}

function nightAmt() { const h = S.t % 1440 / 60; return h >= 18 ? Math.min(1, (h - 18) / 3) : h < 5 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : 0; }
function pill(text, x, y, bg, fg, size, bold, placed) {
  ctx.font = `${bold ? 700 : 600} ${size}px ${bold ? FONT_D : FONT_B}`;
  const w = ctx.measureText(text).width + 12, hh = size + 7, l = x - w / 2, top = y - hh / 2;
  if (placed) {
    if (placed.some(q => l < q[0] + q[2] + 4 && q[0] < l + w + 4 && top < q[1] + q[3] + 3 && q[1] < top + hh + 3)) return 0;
    placed.push([l, top, w, hh]);
  }
  ctx.fillStyle = bg; ctx.beginPath(); const r = hh / 2;
  ctx.moveTo(l + r, top); ctx.arcTo(l + w, top, l + w, top + hh, r); ctx.arcTo(l + w, top + hh, l, top + hh, r);
  ctx.arcTo(l, top + hh, l, top, r); ctx.arcTo(l, top, l + w, top, r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5);
  return w;
}
function wrapText(text, n) {
  const out = []; let cur = '', cw = 0;
  for (const word of String(text).split(' ')) {
    const bits = hasCJK(word) ? (word.match(/[⺀-꓏豈-﫿＀-￯]|[^⺀-꓏豈-﫿＀-￯]+/g) || []) : [word];
    bits.forEach((b, i) => { const sep = i === 0 && cur ? ' ' : '', w = wlen(b); if (cur && cw + sep.length + w > n) { out.push(cur); cur = b; cw = w; } else { cur += sep + b; cw += sep.length + w; } });
  }
  if (cur) out.push(cur); return out.slice(0, 3);
}
const OVERVIEW_PLACES = ['park', 'cafe', 'school', 'clinic', 'market', 'townhall', 'harbor', 'beach', 'station', 'lakeside', 'grove', 'sports'];
const hitBB = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function drawMinimap() {
  if (!mini || !mctx) return;
  const mw = mini.width, mh = mini.height, k = view.k, on = UI && UI.following;
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.imageSmoothingEnabled = !pixelMode;
  mctx.fillStyle = pixelMode ? '#A8CCFF' : '#BFD9E6';
  mctx.fillRect(0, 0, mw, mh);
  if (baseReady) mctx.drawImage(baseCv, 0, 0, mw, mh);
  const x0 = wxAt(edge.l), y0 = wyAt(edge.t), rx = (x0 - WX0) / WORLD_W * mw, ry = (y0 - WY0) / WORLD_H * mh;
  const rw = (view.w - edge.l - edge.r) / cam.z / WORLD_W * mw, rh = (view.h - edge.t - edge.b) / cam.z / WORLD_H * mh;
  mctx.lineWidth = 3.5 * k; mctx.strokeStyle = '#3B2F45'; mctx.strokeRect(rx, ry, rw, rh);
  mctx.lineWidth = 1.5 * k; mctx.strokeStyle = '#FFFFFF'; mctx.strokeRect(rx, ry, rw, rh);
  for (const r of all().sort((a, b) => (a.id === on) - (b.id === on))) {
    const p = P(r.fx + 0.5, r.fy + 0.5), mx = (p[0] - WX0) / WORLD_W * mw, my = (p[1] - WY0) / WORLD_H * mh, me = r.id === on;
    mctx.beginPath(); mctx.arc(mx, my, (me ? 5.5 : 3.6) * k, 0, Math.PI * 2);
    mctx.fillStyle = me ? '#F2C14E' : DEF[r.id].color; mctx.fill();
    mctx.lineWidth = 1.4 * k; mctx.strokeStyle = '#2C2338'; mctx.stroke();
  }
}

function draw(now) {
  resize();
  if (!baseReady) baseFlat();
  if (!cam.init) { // the opening view: the middle of town
    cam.init = true; cam.z = (typeof S.zoom === 'number' && S.zoom >= 0.3 && S.zoom <= ZMAX) ? S.zoom : DEFAULT_ZOOM;
    const c = P(126, 92); cam.x = c[0] - offX() / cam.z; cam.y = c[1] - offY() / cam.z; clampCam();
  }
  moveCam(now);
  const { w, h, k } = view, z = cam.z, s = k * z, cw = cv.width, chh = cv.height, fid = UI ? UI.following : null;
  ctx.imageSmoothingEnabled = !pixelMode;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = pixelMode ? '#A8CCFF' : '#BFD9E6';
  ctx.fillRect(0, 0, cw, chh);

  // 1. Base 1/8 layer + 512x512 LRU raster tiles
  const dx = wx => (wx - cam.x) * s + cw / 2, dy = wy => (wy - cam.y) * s + chh / 2;
  ctx.drawImage(baseCv, dx(WX0), dy(WY0), WORLD_W * s, WORLD_H * s);
  wantedTiles = [];
  if (s > BS * 1.25) {
    const lvls = pixelMode ? PIXEL_LEVELS : LEVELS;
    const L = lvls.find(l => l >= s * 0.8) || lvls[lvls.length - 1];
    const span = TILE_SZ / L, x0 = wxAt(0), x1 = wxAt(w), y0 = wyAt(0), y1 = wyAt(h);
    const i0 = Math.max(0, Math.floor((x0 - WX0) / span)), i1 = Math.min(Math.ceil(WORLD_W / span) - 1, Math.floor((x1 - WX0) / span));
    const j0 = Math.max(0, Math.floor((y0 - WY0) / span)), j1 = Math.min(Math.ceil(WORLD_H / span) - 1, Math.floor((y1 - WY0) / span));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const key = (pixelMode ? 'p:' : 'c:') + L + ':' + i + ':' + j;
      const tcv = touchTile(key);
      const X = Math.round(dx(WX0 + i * span)), Y = Math.round(dy(WY0 + j * span));
      const X1 = Math.round(dx(WX0 + (i + 1) * span)), Y1 = Math.round(dy(WY0 + (j + 1) * span));
      if (tcv === TILE_EMPTY) continue;
      if (tcv) { ctx.drawImage(tcv, X, Y, X1 - X, Y1 - Y); continue; }
      wantedTiles.push([L, i, j, key, Math.hypot(WX0 + (i + 0.5) * span - cam.x, WY0 + (j + 0.5) * span - cam.y)]);
      const pL = L / 2, pk = (pixelMode ? 'p:' : 'c:') + pL + ':' + (i >> 1) + ':' + (j >> 1), pt = tileCache.get(pk);
      if (pt && pt !== TILE_EMPTY) ctx.drawImage(pt, (i & 1) * TILE_SZ / 2, (j & 1) * TILE_SZ / 2, TILE_SZ / 2, TILE_SZ / 2, X, Y, X1 - X, Y1 - Y);
      else {
        const cL = L * 2;
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
          const ct = tileCache.get((pixelMode ? 'p:' : 'c:') + cL + ':' + (i * 2 + a) + ':' + (j * 2 + b));
          if (ct && ct !== TILE_EMPTY) {
            const hx = Math.round(X + (X1 - X) * a / 2), hy = Math.round(Y + (Y1 - Y) * b / 2);
            ctx.drawImage(ct, hx, hy, Math.round(X + (X1 - X) * (a + 1) / 2) - hx, Math.round(Y + (Y1 - Y) * (b + 1) / 2) - hy);
          }
        }
      }
    }
    wantedTiles.sort((a, b) => a[4] - b[4]);
  }

  // 2. What the cursor points at, live residents, and the objects that stand in front of them
  const tx = pixelMode ? Math.round(cw / 2 - cam.x * s) : (cw / 2 - cam.x * s);
  const ty = pixelMode ? Math.round(chh / 2 - cam.y * s) : (chh / 2 - cam.y * s);
  ctx.setTransform(s, 0, 0, s, tx, ty);
  ctx.imageSmoothingEnabled = !pixelMode;
  const ho = UI && UI.hover && UI.hover.object;
  if (ho) {
    const q = TownLens.footprint(ho); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); // around an object; along the two front walls of a building
    if (TownLens.isBuilding(ho)) { ctx.moveTo(...q[3]); ctx.lineTo(...q[2]); ctx.lineTo(...q[1]); } else { ctx.moveTo(...q[0]); for (const c of [q[1], q[2], q[3]]) ctx.lineTo(...c); ctx.closePath(); }
    ctx.lineWidth = 5 / z; ctx.strokeStyle = '#2C2338'; ctx.stroke(); ctx.lineWidth = 2.5 / z; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  }
  const hw = w / 2 / z + 150, hh = h / 2 / z + 170;
  const shown = [], drawList = [], occSeen = new Set();
  for (const r of all()) {
    r._sx = -999;
    if (r.inside) continue;
    const p = P(r.fx + 0.5, r.fy + 0.5);
    if (Math.abs(p[0] - cam.x) > hw || Math.abs(p[1] - cam.y) > hh) continue;
    const st = brainStatus(r), color = st.color;
    const rawBob = r.path.length && !r.conv ? Math.abs(Math.sin(now / 110 + r.x)) * 2 : 0;
    const bob = pixelMode ? Math.round(rawBob / 2) * 2 : rawBob;
    const rx = pixelMode ? Math.round(p[0] / 2) * 2 : p[0], ry = pixelMode ? Math.round(p[1] / 2) * 2 : p[1];
    const rd = r.fx + r.fy + 1.2;
    drawList.push({
      d: rd, s: 1e9,
      f: c => {
        if (r.id === fid) {
          if (pixelMode && getPA()) c.drawImage(getPixelRing(), rx - 20, ry - 12, 40, 24);
          else { c.beginPath(); c.ellipse(p[0], p[1], 17, 8.5, 0, 0, Math.PI * 2); c.strokeStyle = '#F2C14E'; c.lineWidth = 3.5; c.stroke(); }
        }
        c.drawImage(spriteFor(r, color, s), rx - GX, ry - GY - bob, GW, GH);
      },
    });
    shown.push([r, p, st]);
    // Check occluding static objects directly in front of this resident
    if (z >= 0.35 && W.drawObj) {
      const rbb = [p[0] - 26, p[1] - 78, p[0] + 26, p[1] + 14];
      for (const ch of W.CHUNKS) {
        if (!ch.objs.length || !hitBB(ch.bb, rbb)) continue;
        for (const o of ch.objs) {
          if (o.d > rd && !occSeen.has(o.i) && hitBB(o.bb, rbb)) {
            occSeen.add(o.i);
            drawList.push({
              d: o.d, s: o.s,
              f: c => {
                if (pixelMode && getPA()) { const sp = bakePixelOcc(o); c.drawImage(sp.cv, sp.x0, sp.y0, sp.w, sp.h); }
                else W.drawObj(c, o);
              },
            });
          }
        }
      }
    }
  }
  drawList.sort((a, b) => a.d - b.d || a.s - b.s);
  for (const item of drawList) item.f(ctx);

  // 3. Night tint overlay
  const nt = nightAmt();
  if (nt > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(24,30,78,${0.4 * nt})`; ctx.fillRect(0, 0, cw, chh); }

  // 4. Screen-space labels, resident names, speech bubbles
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const placed = [], off = q => q[0] < -60 || q[0] > w + 60 || q[1] < -20 || q[1] > h + 20;
  if (labelsOn) {
    for (const id of z >= 0.42 ? PLACE_IDS : OVERVIEW_PLACES) {
      const L = PLACES[id].lab, p = P(L[0], L[1]), q = toScreen(p[0], p[1] - L[2]);
      if (!off(q)) pill(t('lab.' + id), q[0], q[1], 'rgba(44,35,56,.84)', '#FFFFFF', z >= 0.42 ? 12 : 11, true, placed);
    }
    if (z >= 0.45) for (const id in HOMES) {
      const L = HOMES[id].lab, p = P(L[0], L[1]), q = toScreen(p[0], p[1] - L[2]);
      if (!off(q)) pill(homeTitle(id), q[0], q[1], 'rgba(255,255,255,.9)', '#2C2338', 10.5, false, placed);
    }
  }
  const nowMs = Date.now();
  for (const [r, p, st] of shown) {
    const q = toScreen(p[0], p[1] - 64), me = r.id === fid; r._sx = q[0]; r._sy = q[1] + 34 * z;
    if (z < 0.2) { ctx.beginPath(); const c = toScreen(p[0], p[1]); ctx.arc(c[0], c[1], me ? 7 : 5, 0, Math.PI * 2); ctx.fillStyle = me ? '#F2C14E' : DEF[r.id].color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2C2338'; ctx.stroke(); r._sy = c[1]; }
    if (z >= 0.25 || me) pill((st.live ? '● ' : '') + dispName(r.id), q[0], q[1], me ? '#F2C14E' : 'rgba(255,255,255,.94)', '#2C2338', me ? 12 : 10.5, me);
    if (z >= 0.35 && r.bubble && r.bubble.until > nowMs) {
      const lines = wrapText(clip(rv(r.bubble.line), 90), 28);
      ctx.font = '500 12px ' + FONT_B; let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width); bw += 16;
      const bh = lines.length * 15 + 9, bx = clamp(q[0] - bw / 2, 4, Math.max(4, w - bw - 4)), by = q[1] - 14 - bh;
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3B2F45'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2C2338'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 12 + i * 15));
    }
  }
  const f = fid && S.res[fid];
  if (f && f.inside) { const p = P(f.fx + 0.5, f.fy + 0.5), q = toScreen(p[0], p[1] - 30); pill(t('map.inside', { name: N(f.id), act: actMsg(f) }), q[0], q[1], '#F2C14E', '#2C2338', 12, true); }

  // 5. Minimap
  drawMinimap();
}

// ---------- what the observer interface reads (nothing here writes to the town) ----------
const homeTitle = id => { const names = IDS.filter(r => DEF[r].home === id).map(r => dispName(r)); return names.length > 2 ? t('map.apartments') : names.length === 2 ? t('map.two', { a: names[0], b: names[1] }) : t('map.home', { name: names[0] }); };
const cap = s => cap1(String(s));
const areaName = (x, y) => { const i = W.info(clamp(Math.floor(x), 0, COLS - 1), clamp(Math.floor(y), 0, ROWS - 1)); return t('area.' + (i.zone ? i.zone.label : i.name)); };
// each place and home of the simulation stands behind one building on the map
const SITE = new Map(), SITE_OBJ = {};
(() => {
  const kinds = { cafe: 'b:cafe', grocery: 'b:supermarket', school: 'b:school', clinic: 'b:clinic', townhall: 'b:townhall', post: 'b:postoffice', bakery: 'b:bakery', library: 'b:library', station: 'b:trainstation' };
  const nearest = (spot, ok) => { let best = null, bd = 3; for (const o of W.OBJ) if (!SITE.has(o.i) && ok(o)) { const d = TownLens.distTo(o, spot[0], spot[1]); if (d < bd) { bd = d; best = o; } } return best; };
  const bind = (o, v) => { if (o) { SITE.set(o.i, v); SITE_OBJ[v.place || v.home] = o; } };
  for (const id in kinds) bind(nearest(PLACES[id].spots[0], o => TownLens.keyOf(o) === kinds[id]), { place: id });
  for (const id in HOMES) bind(nearest(HOMES[id].spots[0], o => o.t === 'b' && TownLens.entry(o).beh === 'home'), { home: id });
})();
const settled = r => !!(r.conv || (r.act && r.act.arrived));
const asPerson = r => ({ name: dispName(r.id), act: actLabel(r), still: settled(r) });
function buildingOf(r) { // the building a settled resident is at: the one its activity belongs to, else the one it stands against
  if (r.inside) return SITE_OBJ[DEF[r.id].home] || null;
  if (!r.act || !r.act.arrived) return null;
  const own = SITE_OBJ[r.act.place]; if (own && TownLens.distTo(own, r.x, r.y) <= 4) return own;
  let best = null, bd = 1.5; for (const o of W.OBJ) if (TownLens.isBuilding(o) && Math.abs(o.x - r.x) < 8 && Math.abs(o.y - r.y) < 8) { const d = TownLens.distTo(o, r.x, r.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
const groupOf = e => GROUP[e.k] || 'day';
const lensCtx = () => ({
  lang: LANG, minute: S.tick % 1440, time: m => fmtTime(m),
  title: o => { const s = SITE.get(o.i); return s ? (s.place ? t('lab.' + s.place) : homeTitle(s.home)) : null; },
  place: o => areaName(o.x + (o.w - 1) / 2, o.y + (o.h - 1) / 2),
  here: o => all().filter(r => !r.inside && buildingOf(r) === o).map(asPerson),
  near: o => all().filter(r => !r.inside && TownLens.distTo(o, r.fx, r.fy) <= 1.5).map(asPerson),
  tenants: o => { const s = SITE.get(o.i); return s && s.home ? IDS.filter(id => DEF[id].home === s.home).map(id => ({ name: dispName(id), home: S.res[id].inside, asleep: asleep(S.res[id]) })) : []; },
  last: o => { const s = SITE.get(o.i), v = s && s.place && S.visits[s.place]; return v ? { name: dispName(v.id), time: fmtTime(v.t) } : null; },
  news: () => { for (let i = S.log.length - 1; i >= 0; i--) if (groupOf(S.log[i]) === 'news') return show(S.log[i]); return ''; },
});
const inspect = o => TownLens.describe(o, lensCtx());
const stateOf = r => (asleep(r) ? 'asleep' : r.conv ? 'talk' : r.inside ? 'home' : !r.act || !r.act.arrived ? 'walk' : r.act.type === 'work' ? 'work' : 'out');
const whereIs = r => (r.inside ? cap(homeTitle(DEF[r.id].home)) : areaName(r.x, r.y));
const doingNow = r => { if (!r.conv) return cap(actLabel(r)); const c = S.convs.find(x => x.id === r.conv), o = c && (c.a === r.id ? c.b : c.a); return o ? t('act.talk', { who: N(o) }) : cap(actLabel(r)); };
const residentModel = r => ({ key: 'r:' + r.id, building: false, name: dispName(r.id), type: cap(t('r.' + r.id + '.species')), category: cap(t('role.' + DEF[r.id].job.role)), place: whereIs(r), tone: r.conv ? 'busy' : settled(r) ? 'on' : 'idle', status: doingNow(r), peopleLabel: '', people: [], note: '' });
function hitTest(px, py) { // a resident first, then whatever building or object is drawn under the cursor
  if (!S) return null;
  let best = null, bd = 1e9;
  for (const r of all()) {
    if (r._sx == null || r._sx < -900) continue;
    const dx = Math.abs(px - r._sx), dy = Math.abs(py - r._sy), rx = Math.max(9, 17 * cam.z), ry = Math.max(9, 34 * cam.z);
    if (dx <= rx && dy <= ry && dx / rx + dy / ry < bd) { bd = dx / rx + dy / ry; best = r; }
  }
  if (best) return { resident: best.id, model: residentModel(best) };
  const o = TownLens.pick(W, wxAt(px), wyAt(py), cam.z);
  return o ? { object: o, model: inspect(o) } : null;
}
function portrait(c, id) {
  const w = c.width, h = c.height, g = c.getContext('2d'), PA = getPA(), look = Object.assign({}, DEF[id].look, { online: brainStatus(S.res[id]).color });
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  c.className = pixelMode ? 'pixelated' : '';
  if (pixelMode && PA) {
    const pctx = PA.createPixelCtx(32, 40, { palette: 'nes', dither: false, outline: false }); pctx.setTransform(PX_SCALE, 0, 0, PX_SCALE, 0, 0);
    PA.drawResident8Bit(pctx, look, 32, 72, PX_SCALE);
    const small = pixelToCanvas(pctx, null, 1); g.imageSmoothingEnabled = false; g.drawImage(small, 4, 8, 24, 30, 0, 0, w, h);
  } else { const q = h / 59; g.setTransform(q, 0, 0, q, w / 2 - 32 * q, -17 * q); resident(g, look, 32, 72); }
}
const SOURCE = {
  t, canvas: cv, mini,
  clock: () => ({ text: stamp(S.tick), minute: S.t % 1440, day: dayOfTick(S.tick) }),
  roster: () => all().map(r => ({ id: r.id, name: dispName(r.id), role: t('role.' + DEF[r.id].job.role), color: DEF[r.id].color, state: stateOf(r), act: doingNow(r), place: whereIs(r) })),
  detail: id => {
    const r = S.res[id], pals = IDS.filter(o => isFriend(r, o)).map(o => dispName(o)), facts = [[t('ob.where'), whereIs(r)], [t('ob.mood'), cap(moodOf(r))], [t('ob.purse'), String(Math.floor(r.coins))], [t('ob.friends'), pals.length ? pals.join(t('sep.comma')) : t('ob.noFriends')]];
    if (!pureMode()) facts.push([t('ob.brain'), brainStatus(r).why]);
    return { name: dispName(id), sub: cap(t('r.' + id + '.species')) + ' · ' + t('role.' + DEF[id].job.role), act: doingNow(r), mind: r.why && !asleep(r) ? show(r.why) : '', needs: ['hunger', 'energy', 'social', 'fun'].map(k => ({ label: t('bar.' + k), v: r.needs[k] })), facts };
  },
  log: id => {
    const r = id && S.res[id], src = r ? r.hist : S.log;
    return { rev: (r ? r.hseq : S.lseq) + LANG, list: src.map(e => ({ t: e.t, k: e.k, group: groupOf(e), color: DEF[r ? id : e.ids[0]].color, text: () => show(e) })) };
  },
  diary: id => S.res[id].diary.map(d => ({ day: d.day, text: d.parts.map(p => rv(p)).join(t('sep.sent')) })),
  time: tk => fmtTime(tk), dayOf: dayOfTick, portrait, look: () => (pixelMode ? 'px' : 'ink') + all().map(r => +brainStatus(r).color).join(''),
  hit: hitTest,
  cam: {
    pan: (dx, dy) => setView(cam.x - dx / cam.z, cam.y - dy / cam.z), zoomAt: (px, py, f) => { if (cam.chase) { cam.chase.t0 = -1e9; cam.z = clamp(cam.z * f, zmin(), ZMAX); cam.chase.z = cam.z; moving = perfNow(); } else zoomAt(px, py, f); },
    zoom: zoomBy, fit: fitWorld, halt: () => { cam.anim = null; },
    mini: (fx, fy) => setView(WX0 + fx * WORLD_W - offX() / cam.z, WY0 + fy * WORLD_H - offY() / cam.z),
  },
  onFollow: chase, onLayout: () => { const was = edge; edge = insets(); if (cam.init && !cam.chase) { cam.x += ((was.l - was.r) - (edge.l - edge.r)) / 2 / cam.z; clampCam(); } },
};

// ---------- language and look: these change how the town is shown, never how it runs ----------
function applyLang() {
  try { document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : LANG === 'ja' ? 'ja' : 'en'; } catch (e) {}
  try { document.title = t('doc.title'); } catch (e) {}
  const each = (attr, fn) => { for (const e of Array.from(document.querySelectorAll('[' + attr + ']'))) fn(e, t(e.getAttribute(attr))); };
  each('data-i18n', (e, s) => { e.textContent = s; });
  each('data-i18n-aria', (e, s) => e.setAttribute('aria-label', s));
  each('data-i18n-title', (e, s) => e.setAttribute('title', s));
  $('langEn').setAttribute('aria-pressed', String(LANG === 'en'));
  $('langJa').setAttribute('aria-pressed', String(LANG === 'ja'));
  $('langZh').setAttribute('aria-pressed', String(LANG === 'zh'));
  rebuildGround();
  if (UI) { UI.layout(); UI.refresh(); }
}
function setLang(l) {
  LANG = l === 'zh' ? 'zh' : l === 'ja' ? 'ja' : 'en';
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) {}
  if (LANG === 'zh' || LANG === 'ja') loadCjkFont(LANG, rebuildGround);
  applyLang();
}

// ---------- loop ----------
let uiAcc = 0, lastFrame = 0, savedMs = 0, shownTick = -1;
function beat(now) { // the town moves on by exactly the real time that has passed, whether or not a frame was drawn
  liveTick(now);
  if (now - savedMs > 10000) { savedMs = now; save(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const n = perfNow(); beat(n);
  workTiles(n); draw(n);
  UI.hoverTick(n, cam.x.toFixed(1) + cam.y.toFixed(1) + cam.z.toFixed(3));
  UI.zoomText(Math.round(cam.z * 100) + '%');
  uiAcc += n - lastFrame; lastFrame = n;
  if (S.tick !== shownTick || (uiDirty && uiAcc > 150) || uiAcc > 400) { shownTick = S.tick; uiAcc = 0; uiDirty = false; UI.render(); }
}
function start(data) {
  LANG = initialLang();
  pixelMode = !!getPA() && initialPixel();
  let d = data && data.res ? data : null;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; } }
  try { if (!localStorage.getItem(LANG_KEY) && d && (d.lang === 'en' || d.lang === 'ja' || d.lang === 'zh')) LANG = d.lang; } catch (e) {}
  let ok = false; try { ok = restore(d); } catch (e) { ok = false; }
  if (!ok) { S = freshState(); CLOCK.real = null; }
  (async () => {
    try { AI.sample = (window.claude && window.claude.use) ? await window.claude.use('sample') : null; } catch (e) { AI.sample = null; }
    AI.state = AI.sample ? 'ready' : 'off'; uiDirty = true;
  })();
  applyPixelUI();
  UI = ObserverUI.create(SOURCE);
  $('langEn').addEventListener('click', () => setLang('en'));
  $('langJa').addEventListener('click', () => setLang('ja'));
  $('langZh').addEventListener('click', () => setLang('zh'));
  $('pixelBtn').addEventListener('click', () => setPixel(!pixelMode));
  $('labelsBtn').addEventListener('click', () => { labelsOn = !labelsOn; $('labelsBtn').setAttribute('aria-pressed', String(labelsOn)); });
  resize(); applyLang();
  if (LANG === 'zh' || LANG === 'ja') loadCjkFont(LANG, rebuildGround);
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(() => { try { rebuildGround(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  setInterval(() => beat(perfNow()), 1000); // frames stop in a background tab; the town does not
  requestAnimationFrame(frame);
}
// Test hook. It exists only when a test page defines window.__AGENT_TOWN_TEST__ before this script runs; a normal page exposes nothing.
if (typeof window !== 'undefined' && window.__AGENT_TOWN_TEST__) Object.defineProperties(window.__AGENT_TOWN_TEST__, Object.getOwnPropertyDescriptors({ CFG, REAL_MS_PER_TOWN_MINUTE, CLOCK, AI, DEF, DEFS, IDS, COLS, ROWS, HOMES, PLACES, PLACE_IDS, WORKSPOTS, World, TownLens, ObserverUI, SITE, SITE_OBJ, STR, KEY,
  findPath, walkable, regionOf, advance, liveTick, beat, validateBrain, menuFor, brainStatus, pureMode, asleep, isFriend, snapshot, restore, save, buildPrompt, dispName, wlen, t, setLang, setPixel, inspect, hitTest, buildingOf, areaName, toScreen, P,
  reset: () => { S = freshState(); CLOCK.real = null; cam.init = false; UI.follow(null); }, render: now => { draw(now); workTiles(now); draw(now); UI.render(); },
  get S() { return S; }, get UI() { return UI; }, get cam() { return cam; }, get lang() { return LANG; }, get pixel() { return pixelMode; } }));
const hot = (typeof window !== 'undefined' && window.claude && window.claude.hot) || null;
try { hot && hot.snapshot && hot.snapshot(() => (S ? snapshot() : {})); } catch (e) {}
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
