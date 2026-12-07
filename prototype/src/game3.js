
// ---------- drawing: scalable 1/8 base + 512x512 LRU raster-tile cache, 8-bit mode, camera & minimap ----------
const cv = $('cv'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini && mini.getContext ? mini.getContext('2d') : null;
const worldStage = $('worldStage');
const WX0 = -ROWS * 32 - 64, WX1 = COLS * 32 + 64, WY0 = -340, WY1 = (COLS + ROWS) * 16 + 64, WORLD_W = WX1 - WX0, WORLD_H = WY1 - WY0;
const TILE_SZ = 512, LEVELS = [0.25, 0.5, 1, 2], PIXEL_LEVELS = [0.25, 0.5], BS = 0.125, ZMAX = 1.4, DEFAULT_ZOOM = 0.85;
const PIXEL_KEY = 'agent-town-pixel', PX_SCALE = 0.5;
const getPA = () => (typeof PixelArt !== 'undefined' ? PixelArt : (typeof window !== 'undefined' && window.PixelArt) || null);
const perfNow = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let pixelMode = false, pixelRingCv = null;
let view = { w: 760, h: 500, k: 1 };
let cam = { x: 0, y: 0, z: DEFAULT_ZOOM, follow: true, anim: null, init: false };
let moving = 0;
const sprites = {}, occCache = new Map(), ui = { pub: null, sig: {}, starter: 'mei', resetArmed: 0 };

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
  if (mini) { mini.className = pixelMode ? 'mini pixelated' : 'mini'; if (mini.style) mini.style.imageRendering = pixelMode ? 'pixelated' : ''; }
  ctx.imageSmoothingEnabled = !pixelMode;
}
function setPixel(on, remember) {
  if (!getPA()) { pixelMode = false; applyPixelUI(); return; }
  pixelMode = !!on;
  if (remember !== false) { try { localStorage.setItem(PIXEL_KEY, pixelMode ? '1' : '0'); } catch (e) {} }
  invalidatePixelCaches();
  applyPixelUI();
  rebuildGround();
  if (S) { draw(perfNow()); uiDirty = true; }
  else showStart();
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

// --- camera helpers ---
function fitZoom() { return Math.min(view.w / WORLD_W, view.h / WORLD_H); }
function zmin() { return Math.min(0.08, fitZoom() * 0.9); }
function clampCam() {
  cam.z = clamp(cam.z, zmin(), ZMAX);
  cam.x = clamp(cam.x, WX0, WX1);
  cam.y = clamp(cam.y, WY0, WY1);
  if (S) S.zoom = cam.z;
}
const wxAt = px => (px - view.w / 2) / cam.z + cam.x;
const wyAt = py => (py - view.h / 2) / cam.z + cam.y;
function setView(x, y, z, follow) {
  cam.anim = null;
  cam.x = x; cam.y = y;
  if (z != null) cam.z = z;
  if (follow != null) cam.follow = !!follow;
  clampCam();
  moving = perfNow();
  syncFollowBtn();
}
function zoomAt(px, py, factor) {
  const wx = wxAt(px), wy = wyAt(py);
  cam.z = clamp(cam.z * factor, zmin(), ZMAX);
  cam.x = wx - (px - view.w / 2) / cam.z;
  cam.y = wy - (py - view.h / 2) / cam.z;
  clampCam();
  moving = perfNow();
}
function flyTo(x, y, z, followAfter) {
  if (reduceMotion()) { setView(x, y, z, followAfter); return; }
  const a = { x: cam.x, y: cam.y, z: cam.z }, t0 = perfNow(), dur = 320;
  cam.anim = now => {
    const f = Math.min(1, (now - t0) / dur), e = f * f * (3 - 2 * f);
    cam.x = a.x + (x - a.x) * e;
    cam.y = a.y + (y - a.y) * e;
    cam.z = Math.exp(Math.log(Math.max(0.01, a.z)) + (Math.log(Math.max(0.01, z)) - Math.log(Math.max(0.01, a.z))) * e);
    clampCam();
    moving = now;
    if (f >= 1) { cam.anim = null; if (followAfter != null) { cam.follow = !!followAfter; syncFollowBtn(); } }
  };
}
function recenter(resetZoom) {
  if (!S) return;
  const me = owner(), tp = P(me.fx + 0.5, me.fy + 0.5);
  const targetZ = (resetZoom || cam.z < 0.45) ? DEFAULT_ZOOM : cam.z;
  cam.follow = true;
  syncFollowBtn();
  flyTo(tp[0], tp[1] - 24, targetZ, true);
}
function fitWorld() {
  cam.follow = false;
  syncFollowBtn();
  flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom(), false);
}
function syncFollowBtn() {
  const b = $('followBtn');
  if (b) b.setAttribute('aria-pressed', String(!!cam.follow));
}

function resize() {
  const w = cv.clientWidth || 760, h = cv.clientHeight || 500, k = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  view = { w, h, k };
  if (mini) {
    const mw = mini.clientWidth || 176, mh = Math.max(40, Math.round(mw * WORLD_H / WORLD_W));
    if (mini.style) mini.style.height = mh + 'px';
    const bw = Math.round(mw * k), bh = Math.round(mh * k);
    if (mini.width !== bw || mini.height !== bh) { mini.width = bw; mini.height = bh; }
  }
  tileCap = Math.max(48, Math.min(160, Math.ceil((cv.width / TILE_SZ + 2) * (cv.height / TILE_SZ + 2) * 2.5)));
  clampCam();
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
const nightMult = () => (S && all().every(r => r.inside) && S.speed < 60) ? 6 : 1;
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
  const mw = mini.width, mh = mini.height, k = view.k;
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.imageSmoothingEnabled = !pixelMode;
  mctx.fillStyle = pixelMode ? '#A8CCFF' : '#BFD9E6';
  mctx.fillRect(0, 0, mw, mh);
  if (baseReady) mctx.drawImage(baseCv, 0, 0, mw, mh);
  const me = owner();
  for (const r of all()) {
    const p = P(r.fx + 0.5, r.fy + 0.5);
    const mx = (p[0] - WX0) / WORLD_W * mw, my = (p[1] - WY0) / WORLD_H * mh;
    const isMe = r === me, rad = (isMe ? 3.5 : 2.1) * k;
    mctx.beginPath(); mctx.arc(mx, my, rad, 0, Math.PI * 2);
    mctx.fillStyle = isMe ? '#F2C14E' : (r.inside ? 'rgba(255,255,255,.65)' : '#E2564B');
    mctx.fill();
    mctx.lineWidth = (isMe ? 1.4 : 0.9) * k;
    mctx.strokeStyle = isMe ? '#202421' : '#FFFFFF';
    mctx.stroke();
  }
  const rx = (wxAt(0) - WX0) / WORLD_W * mw, ry = (wyAt(0) - WY0) / WORLD_H * mh;
  const rw = (view.w / cam.z) / WORLD_W * mw, rh = (view.h / cam.z) / WORLD_H * mh;
  mctx.lineWidth = 2 * k; mctx.strokeStyle = '#FFFFFF'; mctx.strokeRect(rx, ry, rw, rh);
  mctx.lineWidth = 1 * k; mctx.strokeStyle = '#E2564B'; mctx.strokeRect(rx, ry, rw, rh);
}

function draw(now) {
  resize();
  if (!baseReady) baseFlat();
  const { w, h, k } = view, me = owner(), tp = P(me.fx + 0.5, me.fy + 0.5);
  if (!cam.init) {
    cam.x = tp[0]; cam.y = tp[1] - 24;
    cam.z = (typeof S.zoom === 'number' && S.zoom > 0.04 && S.zoom <= ZMAX) ? S.zoom : DEFAULT_ZOOM;
    cam.follow = true; cam.init = true; clampCam(); syncFollowBtn();
  }
  if (cam.anim) cam.anim(now);
  else if (cam.follow) {
    cam.x += (tp[0] - cam.x) * 0.14;
    cam.y += (tp[1] - 24 - cam.y) * 0.14;
    clampCam();
  }
  const z = cam.z, s = k * z, cw = cv.width, chh = cv.height;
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

  // 2. World-space sight/hearing rings + live residents + occluding static objects
  const tx = pixelMode ? Math.round(cw / 2 - cam.x * s) : (cw / 2 - cam.x * s);
  const ty = pixelMode ? Math.round(chh / 2 - cam.y * s) : (chh / 2 - cam.y * s);
  ctx.setTransform(s, 0, 0, s, tx, ty);
  ctx.imageSmoothingEnabled = !pixelMode;
  if (S.rings && !me.inside) {
    const ring = (R, fillC, strokeC, dash, lw) => {
      ctx.beginPath(); ctx.ellipse(tp[0], tp[1], R * 32 * Math.SQRT2, R * 16 * Math.SQRT2, 0, 0, Math.PI * 2);
      if (fillC) { ctx.fillStyle = fillC; ctx.fill(); }
      ctx.setLineDash(dash); ctx.lineWidth = lw; ctx.strokeStyle = strokeC; ctx.stroke(); ctx.setLineDash([]);
    };
    ring(14 * hearOf(me) / 10, null, 'rgba(60,90,160,.35)', [3, 7], 1.5);
    ring(talkRange(me), 'rgba(90,140,230,.08)', 'rgba(50,90,190,.8)', [8, 6], 2);
    ring(sightOf(me), 'rgba(255,220,90,.14)', 'rgba(200,140,20,.9)', [], 2);
  }

  const hw = w / 2 / z + 150, hh = h / 2 / z + 170;
  const shown = [], drawList = [], occSeen = new Set();
  for (const r of all()) {
    if (r.inside) { r._sx = -999; continue; }
    const p = P(r.fx + 0.5, r.fy + 0.5);
    if (Math.abs(p[0] - cam.x) > hw || Math.abs(p[1] - cam.y) > hh) { r._sx = -999; continue; }
    const st = brainStatus(r), color = st.color;
    const rawBob = r.path.length && !r.conv ? Math.abs(Math.sin(now / 110 + r.x)) * 2 : 0;
    const bob = pixelMode ? Math.round(rawBob / 2) * 2 : rawBob;
    const rx = pixelMode ? Math.round(p[0] / 2) * 2 : p[0], ry = pixelMode ? Math.round(p[1] / 2) * 2 : p[1];
    const rd = r.fx + r.fy + 1.2;
    drawList.push({
      d: rd, s: 1e9,
      f: c => {
        if (r === me) {
          if (pixelMode && getPA()) c.drawImage(getPixelRing(), rx - 20, ry - 12, 40, 24);
          else { c.beginPath(); c.ellipse(p[0], p[1], 15, 7.5, 0, 0, Math.PI * 2); c.strokeStyle = '#F2C14E'; c.lineWidth = 2.5; c.stroke(); }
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

  // 4. Screen-space labels, resident pills, speech bubbles
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const toS = (wx, wy) => [(wx - cam.x) * z + w / 2, (wy - cam.y) * z + h / 2];
  const placed = [];
  const labelPlaces = z >= 0.42 ? PLACE_IDS : OVERVIEW_PLACES;
  for (const id of labelPlaces) {
    const L = PLACES[id].lab, p = P(L[0], L[1]), q = toS(p[0], p[1] - L[2]);
    if (q[0] < -60 || q[0] > w + 60 || q[1] < -20 || q[1] > h + 20) continue;
    pill(t('lab.' + id), q[0], q[1], 'rgba(32,36,33,.78)', '#FFFFFF', z >= 0.42 ? 12 : 11, true, placed);
  }
  if (z >= 0.45) {
    for (const id in HOMES) {
      const hm = HOMES[id], names = IDS.filter(r => DEF[r].home === id).map(r => dispName(r));
      const L = hm.lab, p = P(L[0], L[1]), q = toS(p[0], p[1] - L[2]);
      if (q[0] < -60 || q[0] > w + 60 || q[1] < -20 || q[1] > h + 20) continue;
      pill(names.length > 2 ? t('map.apartments') : names.length === 2 ? t('map.two', { a: names[0], b: names[1] }) : t('map.home', { name: names[0] }), q[0], q[1], 'rgba(255,255,255,.88)', '#202421', 10.5, false, placed);
    }
  }
  const nowMs = Date.now();
  for (const [r, p, st] of shown) {
    const q = toS(p[0], p[1] - 64); r._sx = q[0]; r._sy = q[1] + 34 * z;
    if (z >= 0.25 || r === me) {
      const txt = (st.live ? '● ' : '') + dispName(r.id);
      pill(txt, q[0], q[1], r === me ? '#F2C14E' : 'rgba(255,255,255,.92)', '#202421', 10.5, false);
    }
    if (z >= 0.35 && r.bubble && r.bubble.until > nowMs) {
      const said = rv(r.bubble.line), lines = wrapText(r.bubble.lv === 2 ? clip(said, 90) : r.bubble.lv === 1 ? clip(garble(said), 60) : '…', 28);
      ctx.font = '500 11px ' + FONT_B; let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width); bw += 14;
      const bh = lines.length * 14 + 8, bx = clamp(q[0] - bw / 2, 4, Math.max(4, w - bw - 4)), by = q[1] - 14 - bh;
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3B2F45'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#202421'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, bx + 7, by + 11 + i * 14));
    }
  }
  if (me.inside) {
    const q = toS(tp[0], tp[1] - 30);
    pill(t('map.inside', { name: N(me.id), act: actMsg(me) }), clamp(q[0], 90, Math.max(90, w - 90)), clamp(q[1], 24, Math.max(24, h - 58)), '#F2C14E', '#202421', 11, false);
  }
  if (nightMult() > 1) pill(t('ui.nightFast'), w / 2, 22, 'rgba(32,36,33,.82)', '#FFFFFF', 11.5, false);

  // 5. Minimap overlay
  drawMinimap();
}

// ---------- owner panel ----------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function fill(node, kids) { node.textContent = ''; for (const kd of kids) node.append(kd); }
function once(key, val, fn) { if (ui.sig[key] !== val) { ui.sig[key] = val; fn(); } }
function renderLog(node, list) { fill(node, list.map(m => { const d = el('div', 'msg ' + m.k), who = m.wm ? rv(m.wm) : m.who; if (who) d.append(el('span', 'who', who)); d.append(el('span', null, show(m))); return d; })); node.scrollTop = node.scrollHeight; }
function renderWishes() {
  const me = owner(), box = $('wishList'), kids = [];
  if (!S.wishes.length) kids.push(el('p', 'note', t('wish.none')));
  for (const w of S.wishes) {
    const d = el('div', 'wish'), top = el('div', 'row split'); top.append(el('strong', null, w.text));
    top.append(el('span', 'chip' + (w.status === 'declined' || w.status === 'let go' ? ' warn' : w.status === 'accepted' || w.status === 'done' ? '' : ' gray'), t('ws.' + w.status, { name: N(me.id) }))); d.append(top);
    const ans = w.am ? rv(w.am) : w.answer; if (ans) d.append(el('q', null, ans));
    if (w.status === 'accepted') { if (w.kind !== 'open') { const b = el('div', 'bar'), i = el('i'); i.style.width = Math.round(w.p * 100) + '%'; b.append(i); d.append(b); } const note = w.nm ? rv(w.nm) : w.note; if (note) d.append(el('span', 'note', note)); }
    const rm = el('button', 'btn ghost small', t(w.status === 'accepted' || w.status === 'new' || w.status === 'considering' ? 'wish.takeBack' : 'wish.clear')); rm.type = 'button';
    rm.addEventListener('click', () => { S.wishes = S.wishes.filter(x => x !== w); if (w.status === 'accepted') jr('wish', M('j.tookBack', { text: w.text })); uiDirty = true; ui.sig.wish = null; save(); });
    const rw = el('div', 'row'); rw.append(rm); d.append(rw); kids.push(d);
  }
  fill(box, kids);
  const full = S.wishes.filter(w => ['new', 'considering', 'accepted'].includes(w.status)).length >= 3; $('wishAdd').disabled = full; $('wishInput').disabled = full; $('wishInput').placeholder = t(full ? 'wish.phFull' : 'wish.ph');
}
function renderPub() {
  const card = $('pubCard'); if (!ui.pub || !S) { card.hidden = true; return; }
  const o = S.res[ui.pub], me = owner(), meN = N(me.id), st = brainStatus(o), k = me.know[o.id], kids = [];
  card.hidden = false; $('pubName').textContent = dispName(o.id);
  kids.push(el('p', null, t('pub.head', { species: M('r.' + o.id + '.species'), mood: moodOf(o) })));
  const row = el('p'); row.append(el('span', 'chip' + (st.color ? '' : ' gray'), t(st.live ? 'ui.inColor' : pureMode() ? 'ui.routine' : 'ui.bw')), document.createTextNode(' ' + st.why)); kids.push(row);
  kids.push(el('h3', null, o === me ? t('pub.yours') : t('pub.knows', { name: meN })));
  const ul = el('ul');
  if (o === me) ul.append(el('li', null, t('j.is', { name: meN, act: actMsg(me) })));
  else if (!k) ul.append(el('li', null, t('pub.nothing', { name: meN })));
  else {
    ul.append(el('li', null, k.met ? t('pub.met', { name: meN }) : t('pub.notMet', { name: meN, desc: M('r.' + o.id + '.desc') })));
    if (k.seenAt) ul.append(el('li', null, t('pub.lastSeen', { at: { at: k.seenAt }, st: { st: k.seenT }, doing: k.doing })));
    ul.append(el('li', null, t('pub.thinks', { name: meN, rel: M(relKey(me.rel[o.id])) })));
    for (const id in me.facts) { const f = me.facts[id]; if (f.about === o.id) ul.append(el('li', null, t('pub.fact', { fact: { x: f.m || f.text, cap: 1 }, src: M('pub.src' + Math.min(2, f.depth)) }))); }
    me.mem.filter(m => m.about === o.id).slice(-3).forEach(m => ul.append(el('li', null, t('pub.mem', { st: { st: m.t }, text: m.m || m.text }))));
  }
  kids.push(ul); fill($('pubBody'), kids);
}
function showRecap(rc) {
  const kids = [], meN = N(owner().id), hrs = rc.mins / 60; ui.recap = rc;
  $('recapTitle').textContent = rc.titleM ? rv(rc.titleM) : rc.title;
  if (rc.mins < 1) kids.push(el('p', null, t('rc.moment', { doing: rc.doingM })));
  else {
    kids.push(el('p', 'note', t('rc.went', { dur: hrs >= 1 ? M('rc.hours', { n: Math.round(hrs * 10) / 10 }) : M('rc.mins', { n: rc.mins }), from: { st: rc.from }, to: { st: rc.to } })));
    const ul = el('ul');
    if (rc.didE.length) rc.didE.forEach(e => ul.append(el('li', null, show(e)))); else ul.append(el('li', null, rv(rc.doingM)));
    ul.append(el('li', null, rc.metIds.length ? t('rc.talked', { name: meN, list: { list: metList(rc.metIds) } }) : t('rc.talkedNone', { name: meN })));
    rc.newsE.forEach(e => ul.append(el('li', null, show(e))));
    const dc = rc.coins[1] - rc.coins[0]; ul.append(el('li', null, t(dc > 0 ? 'rc.coinsUp' : dc < 0 ? 'rc.coinsDown' : 'rc.coinsSame', { a: rc.coins[0], b: rc.coins[1], d: Math.abs(dc) })));
    rc.rel.forEach(q => ul.append(el('li', null, t('rc.closer', { name: N(q.id), d: q.d, word: M(q.wk) }))));
    if (!rc.rel.length) ul.append(el('li', null, t('rc.noRel')));
    rc.wishes.forEach(q => ul.append(el('li', null, t('rc.wish', { text: q.text, line: q.lm || q.line }))));
    if (!rc.wishes.length) ul.append(el('li', null, t('rc.noWishes')));
    kids.push(ul);
  }
  fill($('recapBody'), kids); $('recapCard').hidden = false;
}
const BARS = ['hunger', 'energy', 'social', 'fun'];
function renderUI() {
  const me = owner(), meN = N(me.id), st = brainStatus(me), pure = AI.state === 'off';
  $('clock').textContent = stamp(S.tick);
  $('where').textContent = t('ui.where', { name: meN, act: actMsg(me) });
  if ($('aiBox')) $('aiBox').hidden = pure;
  if ($('pureNote')) $('pureNote').hidden = !pure;
  once('me', `${dispName(me.id)}|${actLabel(me)}|${moodOf(me)}|${st.color}|${st.live}|${pureMode()}|${st.why}|${Math.floor(me.coins)}|${me.food}|${BARS.map(b => Math.round(me.needs[b])).join()}`, () => {
    $('meName').textContent = dispName(me.id); $('meBrain').textContent = t(st.live ? 'ui.inColor' : pureMode() ? 'ui.routine' : 'ui.bw'); $('meBrain').className = 'chip' + (st.color ? '' : ' gray');
    $('meDoing').textContent = t('me.doing', { species: M('r.' + me.id + '.species'), role: M('role.' + DEF[me.id].job.role), act: { x: actMsg(me), cap: 1 }, mood: moodOf(me), coins: Math.floor(me.coins), food: me.food });
    $('meBrainWhy').textContent = st.why;
    const kids = []; for (const key of BARS) { const v = Math.round(me.needs[key]); const b = el('div', 'bar' + (v < 30 ? ' low' : '')), i = el('i'); i.style.width = v + '%'; b.append(i); kids.push(el('span', null, t('bar.' + key)), b, el('span', null, String(v))); }
    fill($('bars'), kids);
  });
  once('wish', JSON.stringify(S.wishes.map(w => [w.id, w.status, Math.round(w.p * 100), w.note, w.answer])) + asleep(me), renderWishes);
  once('feed', S.jseq, () => fill($('feed'), S.journal.slice(-40).reverse().map(e => { const li = el('li'); li.append(el('time', null, stamp(e.t)), el('span', null, show(e))); return li; })));
  once('th', S.thoughts.length + '|' + (S.thoughts[0] ? S.thoughts[0].t + S.thoughts[0].text : ''), () => fill($('thoughts'), S.thoughts.length ? S.thoughts.map(e => { const li = el('li'); li.append(el('time', null, t('thm.meta', { st: { st: e.t }, kind: M(e.ai ? 'thm.ai' : 'thm.routine') })), el('span', null, show(e))); return li; }) : [el('li', 'note', t('thm.none'))]));
  once('diary', S.diary.length, () => fill($('diary'), S.diary.length ? S.diary.map(e => { const li = el('li'); li.append(el('time', null, t('time.day', { day: e.day })), el('span', null, e.parts ? e.parts.map(p => rv(p)).join(t('sep.sent')) : e.text)); return li; }) : [el('li', 'note', t('diary.none'))]));
  once('wl', S.whisperLog.length + '|' + (S.whisperLog.length ? S.whisperLog[S.whisperLog.length - 1].text : ''), () => renderLog($('whisperLog'), S.whisperLog));
  once('tl', S.talkLog.length + '|' + (S.talkLog.length ? S.talkLog[S.talkLog.length - 1].text : ''), () => renderLog($('talkLog'), S.talkLog));
  const near = talkTargets();
  once('near', near.map(o => o.id + o.name).join(), () => { const sel = $('talkSel'), cur = sel.value; fill(sel, near.length ? near.map(o => { const op = el('option', null, dispName(o.id)); op.value = o.id; return op; }) : [el('option', null, asleep(me) ? t('talk.asleep', { name: meN }) : t('talk.nobody'))]); if (near.some(o => o.id === cur)) sel.value = cur; $('talkSend').disabled = !near.length; $('talkInput').disabled = !near.length; });
  const tid = $('talkSel').value; $('talkCount').textContent = S.res[tid] && near.length ? t('talk.count', { n: Math.max(0, talkLeft(tid)), cap: CFG.talkCap, name: N(tid) }) : '';
  const hr = Math.floor(S.tick / 60); $('aiCount').textContent = t('ai.count', { n: S.ai.hour === hr ? S.ai.count : 0, cap: CFG.aiHourCap });
  $('aiNote').textContent = AI.state === 'checking' ? t('ai.checking') : AI.state !== 'ready' ? (AI.note ? rv(AI.note) : t('ai.unavailable')) : !S.aiOn ? t('ai.switchedOff') : (AI.note ? rv(AI.note) : t('ai.onFor', { list: { list: all().filter(r => r.brain.ai).map(r => N(r.id)) } }));
  $('aiToggle').textContent = t(S.aiOn ? 'ai.on' : 'ai.off'); $('aiToggle').setAttribute('aria-pressed', String(!!S.aiOn));
  for (const v of [1, 10, 60]) $('sp' + v).setAttribute('aria-pressed', String(S.speed === v));
  $('ringsBtn').setAttribute('aria-pressed', String(!!S.rings)); $('ringsNote').hidden = !S.rings;
  syncFollowBtn();
  if (ui.pub) once('pub', ui.pub + '|' + Math.floor(S.tick / 5) + brainStatus(S.res[ui.pub]).why, renderPub);
}

// ---------- language switch: one tap, no reload, the simulation keeps running ----------
function applyStatic() {
  if (!document.querySelectorAll) return;
  const each = (attr, fn) => { for (const e of Array.from(document.querySelectorAll('[' + attr + ']'))) fn(e, t(e.getAttribute(attr))); };
  each('data-i18n', (e, s) => { e.textContent = s; });
  each('data-i18n-aria', (e, s) => e.setAttribute('aria-label', s));
  each('data-i18n-ph', (e, s) => e.setAttribute('placeholder', s));
  each('data-i18n-title', (e, s) => e.setAttribute('title', s));
}
function applyLang() {
  try { document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en'; } catch (e) {}
  try { document.title = t('doc.title'); } catch (e) {}
  applyStatic();
  $('langEn').setAttribute('aria-pressed', String(LANG === 'en')); $('langZh').setAttribute('aria-pressed', String(LANG === 'zh'));
  ui.sig = {}; ui.resetArmed = 0;
  rebuildGround();
  if (S) { renderUI(); renderPub(); if (!$('recapCard').hidden && ui.recap) showRecap(ui.recap); }
  else { $('clock').textContent = stamp(360); showStart(); }
  uiDirty = true;
}
function setLang(l, remember) {
  LANG = l === 'zh' ? 'zh' : 'en';
  if (remember !== false) { try { localStorage.setItem(LANG_KEY, LANG); } catch (e) {} }
  if (S) S.lang = LANG;
  if (LANG === 'zh') loadCjkFont(rebuildGround);
  applyLang();
  if (S) save();
}

// ---------- start screen, input, loop ----------
function showStart() {
  $('game').hidden = true; $('startCard').hidden = false; $('recapCard').hidden = true;
  const box = $('starters'); box.textContent = '';
  DEFS.filter(d => d.starter).forEach(d => {
    const b = el('button', 'starter'); b.type = 'button'; b.setAttribute('aria-pressed', String(ui.starter === d.id));
    const c = el('canvas'); c.width = 192; c.height = 240;
    const PA = getPA();
    if (pixelMode && PA) {
      c.className = 'pixelated'; if (c.style) c.style.imageRendering = 'pixelated';
      const pctx = PA.createPixelCtx(32, 40, { palette: 'nes', dither: false, outline: false });
      pctx.setTransform(PX_SCALE, 0, 0, PX_SCALE, 0, 0);
      PA.drawResident8Bit(pctx, Object.assign({}, d.look, { online: true }), 32, 70, PX_SCALE);
      pixelToCanvas(pctx, c, 6);
    } else {
      const g = c.getContext('2d'); g.setTransform(2.4, 0, 0, 2.4, 0, 0); resident(g, d.look, 40, 84);
    }
    b.append(c, el('strong', null, dispName(d.id)), el('span', null, t('ui.starterLine', { species: M('r.' + d.id + '.species'), role: M('role.' + d.job.role) })), el('span', 'note', t('r.' + d.id + '.bio')));
    b.addEventListener('click', () => { ui.starter = d.id; $('startName').value = dispName(d.id); showStart(); });
    box.append(b);
  });
  const cur = $('startName').value, d0 = DEF[ui.starter]; if (!cur || cur === d0.name || cur === d0.zh) $('startName').value = dispName(ui.starter);
}
function beginGame(id, name) {
  const nm = cleanText(name, 16);
  S = freshState(id, !nm || nm === DEF[id].zh ? DEF[id].name : nm); S.lang = LANG;
  jr('did', M(DEF[id].home === 'h3' ? 'j.movedApt' : 'j.movedCottage', { name: N(id) }));
  enterGame(); save();
}
function enterGame() {
  cam = { x: 0, y: 0, z: DEFAULT_ZOOM, follow: true, anim: null, init: false };
  ui.sig = {}; ui.pub = null; for (const k in sprites) delete sprites[k];
  $('startCard').hidden = true; $('recapCard').hidden = true; $('game').hidden = false; $('pubCard').hidden = true;
  for (const k of ['Social', 'Thrifty', 'Ambitious', 'Adventurous']) $('sl' + k).value = Math.round(S.sliders[k.toLowerCase()] * 100);
  syncFollowBtn();
  uiDirty = true;
}
function pickResidentAt(x, y) {
  if (!S) return;
  let best = null, bd = 34;
  for (const r of all()) {
    if (r._sx == null || r._sx < -900) continue;
    const d = Math.hypot(x - r._sx, y - r._sy);
    if (d < bd) { bd = d; best = r.id; }
  }
  if (best) { ui.pub = best; ui.sig.pub = null; renderPub(); }
}
function bindUI() {
  $('beginBtn').addEventListener('click', () => beginGame(ui.starter, $('startName').value));
  $('wishForm').addEventListener('submit', e => { e.preventDefault(); const v = $('wishInput').value; if (addWish(v)) { $('wishInput').value = ''; save(); } });
  $('whisperForm').addEventListener('submit', e => { e.preventDefault(); const v = $('whisperInput').value.trim(); if (!v) return; $('whisperInput').value = ''; doWhisper(v); });
  $('talkForm').addEventListener('submit', e => { e.preventDefault(); const v = $('talkInput').value.trim(), id = $('talkSel').value; if (!v || !S.res[id]) return; $('talkInput').value = ''; doTalk(id, v); });
  for (const k of ['Social', 'Thrifty', 'Ambitious', 'Adventurous']) $('sl' + k).addEventListener('input', e => { S.sliders[k.toLowerCase()] = clamp(+e.target.value / 100, 0, 1); });
  for (const v of [1, 10, 60]) $('sp' + v).addEventListener('click', () => { S.speed = v; uiDirty = true; });
  $('skipBtn').addEventListener('click', () => runRecap(60, M('rc.title.hour')));
  $('langEn').addEventListener('click', () => setLang('en'));
  $('langZh').addEventListener('click', () => setLang('zh'));
  if ($('pixelBtn')) $('pixelBtn').addEventListener('click', () => setPixel(!pixelMode));
  $('aiToggle').addEventListener('click', () => { S.aiOn = !S.aiOn; uiDirty = true; });
  $('resetBtn').addEventListener('click', () => { if (Date.now() - ui.resetArmed < 4000) { ui.resetArmed = 0; $('resetBtn').textContent = t('ui.reset'); try { localStorage.removeItem(KEY); } catch (e) {} S = null; $('startName').value = ''; showStart(); } else { ui.resetArmed = Date.now(); $('resetBtn').textContent = t('ui.resetArm'); } });
  if ($('followBtn')) $('followBtn').addEventListener('click', () => recenter(true));
  if ($('zoomFit')) $('zoomFit').addEventListener('click', fitWorld);
  $('zoomIn').addEventListener('click', () => flyTo(cam.x, cam.y, clamp(cam.z * 1.4, zmin(), ZMAX)));
  $('zoomOut').addEventListener('click', () => flyTo(cam.x, cam.y, clamp(cam.z / 1.4, zmin(), ZMAX)));
  $('ringsBtn').addEventListener('click', () => { S.rings = !S.rings; uiDirty = true; });
  $('pubClose').addEventListener('click', () => { ui.pub = null; renderPub(); });
  $('recapClose').addEventListener('click', () => { $('recapCard').hidden = true; });

  // Pointer drag/pan, pinch zoom, and tap-to-inspect on main canvas
  const pts = new Map(); let tap = null, pinch = null;
  const localPos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    if (!S || e.button > 0) return;
    const p = localPos(e); pts.set(e.pointerId, p);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    cam.anim = null;
    if (pts.size === 1) tap = { x: p[0], y: p[1], t: perfNow(), ok: true };
    else { tap = null; const a = [...pts.values()]; pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1 }; }
    if (worldStage && worldStage.classList) worldStage.classList.add('drag');
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = localPos(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) {
      if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) tap.ok = false;
      if (!tap || !tap.ok) setView(cam.x - (p[0] - o[0]) / cam.z, cam.y - (p[1] - o[1]) / cam.z, null, false);
    } else if (pts.size === 2 && pinch) {
      const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1;
      const mx = (a[0][0] + a[1][0]) / 2, my = (a[0][1] + a[1][1]) / 2;
      cam.follow = false; syncFollowBtn();
      cam.x -= (p[0] - o[0]) / 2 / cam.z; cam.y -= (p[1] - o[1]) / 2 / cam.z;
      zoomAt(mx, my, d / pinch.d); pinch.d = d;
    }
  });
  const onUp = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId); pinch = null;
    if (!pts.size && worldStage && worldStage.classList) worldStage.classList.remove('drag');
    if (tap && tap.ok && e.type === 'pointerup' && perfNow() - tap.t < 600) pickResidentAt(tap.x, tap.y);
    tap = null;
  };
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('wheel', e => {
    if (!S) return;
    e.preventDefault();
    const p = localPos(e), d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    cam.anim = null;
    zoomAt(p[0], p[1], Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });

  // Clickable & draggable minimap
  if (mini) {
    const miniGo = e => {
      if (!S) return;
      const r = mini.getBoundingClientRect();
      const fx = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      const fy = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
      cam.anim = null;
      setView(WX0 + fx * WORLD_W, WY0 + fy * WORLD_H, null, false);
    };
    let miniDown = false;
    mini.addEventListener('pointerdown', e => {
      miniDown = true;
      try { mini.setPointerCapture(e.pointerId); } catch (err) {}
      miniGo(e);
      if (e.stopPropagation) e.stopPropagation();
    });
    mini.addEventListener('pointermove', e => { if (miniDown) miniGo(e); });
    ['pointerup', 'pointercancel'].forEach(ev => mini.addEventListener(ev, () => { miniDown = false; }));
  }

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!S) return;
    if (document.hidden) { hiddenAt = Date.now(); save(); }
    else if (hiddenAt) { const mins = Math.min(1440, Math.floor((Date.now() - hiddenAt) / CFG.realMsPerMin)); hiddenAt = 0; last = perfNow(); if (mins >= 1) runRecap(mins, M('rc.title.away')); }
  });
  window.addEventListener('pagehide', save);
}
let last = 0, saveAcc = 0, uiAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
  if (!S) return;
  advance(dt * 1000 / CFG.realMsPerMin * S.speed * nightMult());
  workTiles(now);
  draw(now);
  uiAcc += dt; if (uiAcc > 0.3 || (uiDirty && uiAcc > 0.12)) { uiAcc = 0; uiDirty = false; renderUI(); }
  saveAcc += dt; if (saveAcc > 5) { saveAcc = 0; save(); }
}
function start(data) {
  LANG = initialLang();
  pixelMode = !!getPA() && initialPixel();
  applyPixelUI();
  bindUI();
  const forcePure = (() => { try {
    return (typeof location !== 'undefined' && /[?&]brain=routine\b/.test(location.search)) || localStorage.getItem('agent-town-brain') === 'routine';
  } catch (e) { return false; } })();
  (async () => {
    try { AI.sample = (!forcePure && window.claude && window.claude.use) ? await window.claude.use('sample') : null; } catch (e) { AI.sample = null; }
    AI.state = AI.sample ? 'ready' : 'off'; uiDirty = true;
  })();
  let d = data && data.v === 2 ? data : null;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; } }
  let ok = false; try { ok = restore(d); } catch (e) { ok = false; S = null; }
  if (ok) {
    let stored = null; try { stored = localStorage.getItem(LANG_KEY); } catch (e) {}
    if (stored !== 'en' && stored !== 'zh' && (S.lang === 'en' || S.lang === 'zh')) LANG = S.lang;
    enterGame(); applyLang();
    const away = S.savedAt ? Math.max(0, Date.now() - S.savedAt) : 0, mins = Math.min(1440, Math.floor(away / CFG.realMsPerMin));
    try { runRecap(mins, M('rc.title.away')); } catch (e) {}
  } else { S = null; applyLang(); }
  if (LANG === 'zh') loadCjkFont(rebuildGround);
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(() => { try { rebuildGround(); } catch (e) {} });
  requestAnimationFrame(t0 => { last = t0; frame(t0); });
}
if (typeof window !== 'undefined') window.__agentTown = { CFG, AI, DEF, IDS, COLS, ROWS, HOMES, PLACES, PLACE_IDS, WORKSPOTS, World, findPath, walkable, get S() { return S; }, beginGame, advance, fastForward, runRecap, recapSnap, buildRecap, addWish, doWhisper, doTalk, talkTargets, talkLeft, validateBrain, menuFor, parseWish, brainStatus, pureMode, nightMult, owner, asleep, isFriend, regionOf, snapshot, restore,
  STR, t, setLang, get lang() { return LANG; }, setPixel, get pixel() { return pixelMode; }, buildPrompt, dispName, wlen, showPub: id => { ui.pub = id; ui.sig.pub = null; renderPub(); },
  get cam() { return cam; }, fitWorld, recenter, setView, workTiles };
if (typeof window !== 'undefined') window.__agentTownRender = now => { if (S) { draw(now); workTiles(now); draw(now); renderUI(); } };
try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => (S ? snapshot() : {})); } catch (e) {}
const hot = (typeof window !== 'undefined' && window.claude && window.claude.hot) || null;
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
