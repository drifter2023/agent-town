// ---------- viewer: raster-tile cache per zoom level, pan and zoom, overlays ----------
(() => {
const W = World, $ = id => document.getElementById(id);
const stage = $('stage'), cv = $('map'), ctx = cv.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d'), statusEl = $('status');
const elev = W.elev || (() => 0), RISE = Math.max(340, (W.MAXH || 0) + 130); // maps with terrain height export elev, pick and BOUNDS
const [WX0, WY0, WX1, WY1] = W.BOUNDS || [-W.ROWS * 32 - 64, -340, W.COLS * 32 + 64, (W.COLS + W.ROWS) * 16 + 64], WW = WX1 - WX0, WH = WY1 - WY0;
const T = 512, LEVELS = [.25, .5, 1, 2], PIXEL_LEVELS = [.25, .5], BS = .125, ZMAX = 2;
const store = {
  get(k, d) { try { const v = localStorage.getItem('atwm-' + k); return v == null ? d : v === '1'; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('atwm-' + k, v ? '1' : '0'); } catch (e) { /* storage may be blocked */ } },
  getStr(k, d) { try { const v = localStorage.getItem('atwm-' + k); return v == null ? d : v; } catch (e) { return d; } },
  setStr(k, v) { try { localStorage.setItem('atwm-' + k, v); } catch (e) { /* storage may be blocked */ } },
};
const _savedStyle = store.getStr('style', null);
const _initStyle = (_savedStyle === 'cartoon' || _savedStyle === 'clean' || _savedStyle === 'pixel') ? _savedStyle : (store.get('cartoon', true) ? 'cartoon' : 'clean');
const opt = { labels: store.get('labels', true), grid: store.get('grid', false), style: _initStyle };
OUT = opt.style !== 'clean';
const _origResident = resident;
resident = function (c, o, cx, cy) {
  if (c && c._isPixelCtx && window.PixelArt) {
    const t = c.getTransform ? c.getTransform() : null;
    const sc = (t && isFinite(t.a)) ? Math.sqrt(Math.abs(t.a * t.d - t.b * t.c)) : 0.5;
    if (sc >= 0.45) { window.PixelArt.drawResident8Bit(c, o, cx, cy, 0.5); return; }
    const pal = c.getPalette ? c.getPalette() : window.PixelArt.PALETTES.nes;
    const sprite = window.PixelArt.buildResidentSprite8Bit(o, pal, 0.5);
    const px = Math.round(t.a * cx + t.c * cy + t.e), py = Math.round(t.b * cx + t.d * cy + t.f);
    const buf = c.getBuffer(), Wp = c.width, Hp = c.height, g = sprite.grid, ratio = sc / 0.5;
    const dstW = Math.max(1, Math.round(g.w * ratio)), dstH = Math.max(1, Math.round(g.h * ratio));
    const x0 = px - Math.round(sprite.anchorX * ratio), y0 = py - Math.round(sprite.anchorY * ratio);
    for (let dy = 0; dy < dstH; dy++) {
      const sy = y0 + dy; if (sy < 0 || sy >= Hp) continue;
      const gy = Math.min(g.h - 1, Math.floor(dy / ratio));
      for (let dx = 0; dx < dstW; dx++) {
        const sx = x0 + dx; if (sx < 0 || sx >= Wp) continue;
        const col = g.cells[gy * g.w + Math.min(g.w - 1, Math.floor(dx / ratio))];
        if (!col) continue;
        const idx = (sy * Wp + sx) << 2;
        buf[idx] = col[0]; buf[idx + 1] = col[1]; buf[idx + 2] = col[2]; buf[idx + 3] = 255;
      }
    }
    return;
  }
  _origResident(c, o, cx, cy);
};
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let dpr = 1, vw = 300, vh = 300, zmin = .03, view = { x: (WX0 + WX1) / 2, y: (WY0 + WY1) / 2, z: .1 }, colors = {}, sel = null, dirty = true, moving = 0, hoverTile = null;

// --- base layer: the whole map at 1/8 scale; flat first, then detailed in idle slices. Also feeds the minimap.
const base = document.createElement('canvas'); base.width = Math.ceil(WW * BS); base.height = Math.ceil(WH * BS); const bctx = base.getContext('2d');
let basePieces = [], baseTotal = 0;
function baseFlat() {
  bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, base.width, base.height);
  if (opt.style === 'pixel' && window.PixelArt) {
    const pctx = window.PixelArt.createPixelCtx(base.width, base.height, { palette: 'nes', dither: false, outline: false });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(pctx, WX0, WY0, WX1, WY1, 2);
    pctx.blitTo(base, 1);
  } else {
    bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS);
    W.render(bctx, WX0, WY0, WX1, WY1, 2);
  }
  basePieces = []; const nx = 8, ny = 5;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px0 = Math.round(base.width * i / nx), px1 = Math.round(base.width * (i + 1) / nx);
    const py0 = Math.round(base.height * j / ny), py1 = Math.round(base.height * (j + 1) / ny);
    basePieces.push([WX0 + px0 / BS, WY0 + py0 / BS, WX0 + px1 / BS, WY0 + py1 / BS, px0, py0, px1, py1]);
  }
  const cx = view.x, cy = view.y; basePieces.sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - cx, (a[1] + a[3]) / 2 - cy) - Math.hypot((b[0] + b[2]) / 2 - cx, (b[1] + b[3]) / 2 - cy)); baseTotal = basePieces.length;
}
function basePiece() {
  const p = basePieces.shift(); if (!p) return;
  if (opt.style === 'pixel' && window.PixelArt) {
    const px0 = p[4], py0 = p[5], pw = p[6] - px0, ph = p[7] - py0;
    if (pw <= 0 || ph <= 0) return;
    const pctx = window.PixelArt.createPixelCtx(pw, ph, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(BS, 0, 0, BS, -WX0 * BS - px0, -WY0 * BS - py0);
    W.render(pctx, p[0], p[1], p[2], p[3], 1);
    const img = bctx.createImageData(pw, ph); img.data.set(pctx.getBuffer()); bctx.putImageData(img, px0, py0);
    return;
  }
  bctx.save(); bctx.setTransform(BS, 0, 0, BS, -WX0 * BS, -WY0 * BS); bctx.beginPath(); bctx.rect(p[0], p[1], p[2] - p[0], p[3] - p[1]); bctx.clip(); W.render(bctx, p[0], p[1], p[2], p[3], 1); bctx.restore();
}

// --- raster tiles
const cache = new Map(), pool = []; let wanted = [], cap = 60;
const EMPTY = 1, SKIRT = W.BOUNDS ? 140 : 20;
function isEmpty(x0, y0, x1, y1) { const c = [[x0 - 40, y0 - SKIRT], [x1 + 40, y0 - SKIRT], [x0 - 40, y1 + RISE], [x1 + 40, y1 + RISE]].map(([sx, sy]) => [sx / 64 + sy / 32, sy / 32 - sx / 64]);
  return c.every(p => p[0] < 0) || c.every(p => p[1] < 0) || c.every(p => p[0] > W.COLS) || c.every(p => p[1] > W.ROWS); }
function makeTile(L, i, j) { const s = T / L, x0 = WX0 + i * s, y0 = WY0 + j * s; if (isEmpty(x0, y0, x0 + s, y0 + s)) return EMPTY;
  const c = pool.pop() || document.createElement('canvas'); if (c.width !== T) { c.width = T; c.height = T; }
  if (opt.style === 'pixel' && window.PixelArt) {
    const pctx = window.PixelArt.createPixelCtx(T, T, { palette: 'nes', dither: true, outline: true });
    pctx.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
    W.render(pctx, x0, y0, x0 + s, y0 + s, L <= .25 ? 1 : 0);
    pctx.blitTo(c, 1);
    return c;
  }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, T, T); g.setTransform(L, 0, 0, L, -x0 * L, -y0 * L);
  W.render(g, x0, y0, x0 + s, y0 + s, L <= .25 ? 1 : 0); return c; }
function touch(key) { const v = cache.get(key); if (v !== undefined) { cache.delete(key); cache.set(key, v); } return v; }
function trim() { while (cache.size > cap) { const k = cache.keys().next().value, v = cache.get(k); cache.delete(k); if (v !== EMPTY && pool.length < 12) pool.push(v); } }
function clearTiles() { cache.forEach(v => { if (v !== EMPTY && pool.length < 12) pool.push(v); }); cache.clear(); }

// --- view helpers
const sx = wx => (wx - view.x) * view.z + vw / 2, sy = wy => (wy - view.y) * view.z + vh / 2;
const wxAt = px => (px - vw / 2) / view.z + view.x, wyAt = py => (py - vh / 2) / view.z + view.y;
const tileAt = (px, py) => { const x = wxAt(px), y = wyAt(py); return W.pick ? W.pick(x, y) : [Math.floor(x / 64 + y / 32), Math.floor(y / 32 - x / 64)]; };
const tp = (tx, ty) => [sx((tx - ty) * 32), sy((tx + ty) * 16 - elev(tx, ty))];
/** straight grid line from a to b, following the ground when the map has height */
const ground = (ax, ay, bx, by) => { if (!W.elev) return [tp(ax, ay), tp(bx, by)]; const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), p = []; for (let i = 0; i <= n; i++) p.push(tp(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)); return p; };
function clamp() { view.z = Math.max(zmin, Math.min(ZMAX, view.z)); view.x = Math.max(WX0, Math.min(WX1, view.x)); view.y = Math.max(WY0, Math.min(WY1, view.y)); }
function fitZoom() { return Math.min(vw / WW, vh / WH); }
let whole = true; // still showing the whole map, so keep it fitted when the stage changes size
function setView(x, y, z) { whole = false; view.x = x; view.y = y; if (z) view.z = z; clamp(); dirty = true; moving = performance.now(); }
function zoomAt(px, py, f) { whole = false; const wx = wxAt(px), wy = wyAt(py); view.z = Math.max(zmin, Math.min(ZMAX, view.z * f)); view.x = wx - (px - vw / 2) / view.z; view.y = wy - (py - vh / 2) / view.z; clamp(); dirty = true; moving = performance.now(); }
let anim = null;
function flyTo(x, y, z) { whole = false; if (reduce) return setView(x, y, z); const a = { x: view.x, y: view.y, z: view.z }, t0 = performance.now(), dur = 380; anim = now => { const t = Math.min(1, (now - t0) / dur), e = t * t * (3 - 2 * t); view.x = a.x + (x - a.x) * e; view.y = a.y + (y - a.y) * e; view.z = Math.exp(Math.log(a.z) + (Math.log(z) - Math.log(a.z)) * e); clamp(); dirty = true; moving = now; if (t >= 1) anim = null; }; }
function readColors() { const s = getComputedStyle(document.documentElement), g = k => s.getPropertyValue(k).trim(); colors = { sky: g('--sky') || '#DDEFF7', pill: g('--pill') || '#FFFDF6', pillFg: g('--pill-fg') || '#2A2433', grid: g('--grid') || 'rgba(59,47,69,.34)', sel: g('--sel') || '#6A4FC9', ink: g('--ink') || '#3B2F45' }; dirty = true; }
function resize() { const r = stage.getBoundingClientRect(); vw = Math.max(50, r.width); vh = Math.max(50, r.height); dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const mw = mini.clientWidth || 184, mh = Math.round(mw * WH / WW); mini.style.height = mh + 'px'; mini.width = Math.round(mw * dpr); mini.height = Math.round(mh * dpr);
  zmin = fitZoom() * .9; if (whole) { view.x = (WX0 + WX1) / 2; view.y = (WY0 + WY1) / 2; view.z = fitZoom(); } clamp(); cap = Math.max(48, Math.min(160, Math.ceil((cv.width / T + 2) * (cv.height / T + 2) * 2.5))); dirty = true; }

// --- drawing
const LABELS = (() => { const a = []; W.REGIONS.forEach(r => a.push({ text: r.name, x: r.x, y: r.y, region: true, pri: r.big ? 0 : 3 }));
  W.zones.slice().sort((p, q) => q.W * q.H - p.W * p.H).forEach(z => a.push({ text: z.t === 'emp' ? z.owner : z.label, x: z.X + z.W / 2, y: z.Y + z.H / 2, zone: z, pri: z.t === 'emp' ? 5 : z.mark ? .5 : 1 }));
  W.STREETS.forEach(s => a.push({ text: s.name, x: s.x, y: s.y, street: true, pri: 4 })); return a.sort((p, q) => p.pri - q.pri); })();
const widths = new Map(), MARKED = W.zones.some(z => z.mark);
function drawLabels() {
  const placed = [], f1 = '600 12px Fredoka, "Trebuchet MS", sans-serif', f2 = '700 15px Fredoka, "Trebuchet MS", sans-serif', f3 = '500 11px Fredoka, "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const l of LABELS) { if (l.street && view.z < .3) continue; if (l.zone && MARKED && view.z < .14 && !l.zone.mark) continue; if (l.zone && l.zone.t === 'emp' && view.z < .22) continue;
    const p = tp(l.x, l.y); if (p[0] < -60 || p[1] < -20 || p[0] > vw + 60 || p[1] > vh + 20) continue; const font = l.region ? (l.pri === 0 ? f2 : f1) : l.street ? f3 : f1, key = font + l.text; ctx.font = font;
    let w = widths.get(key); if (w == null) { w = ctx.measureText(l.text).width; widths.set(key, w); } const h = l.region && l.pri === 0 ? 20 : 18, pad = l.region || l.street ? 4 : 9, bw = w + pad * 2, x = p[0] - bw / 2, y = p[1] - h / 2;
    if (placed.some(q => x < q[0] + q[2] + 4 && q[0] < x + bw + 4 && y < q[1] + q[3] + 3 && q[1] < y + h + 3)) continue; placed.push([x, y, bw, h]);
    if (l.region || l.street) { ctx.lineWidth = 3.5; ctx.strokeStyle = l.street ? 'rgba(255,253,246,.85)' : 'rgba(255,253,246,.92)'; ctx.strokeText(l.text, p[0], p[1]); ctx.fillStyle = l.street ? '#5A5266' : '#3B2F45'; ctx.fillText(l.text, p[0], p[1]); }
    else { ctx.beginPath(); const r = h / 2; ctx.moveTo(x + r, y); ctx.arcTo(x + bw, y, x + bw, y + h, r); ctx.arcTo(x + bw, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + bw, y, r); ctx.closePath(); ctx.fillStyle = colors.pill; ctx.globalAlpha = .94; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = 1.2; ctx.strokeStyle = l.zone.col; ctx.stroke(); ctx.lineWidth = .8; ctx.strokeStyle = colors.ink; ctx.stroke(); ctx.fillStyle = colors.pillFg; ctx.fillText(l.text, p[0], p[1] + .5); } }
}
function drawGrid() {
  const step = view.z >= .45 ? 1 : view.z >= .12 ? W.S : 0; ctx.lineCap = 'butt';
  const seg = (a, b) => { if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > vw || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) > vh) return; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };
  const run = p => { for (let i = 1; i < p.length; i++) seg(p[i - 1], p[i]); };
  const pass = (st, lw, alpha, skip) => { ctx.beginPath(); for (let x = 0; x <= W.COLS; x += st) if (!skip || x % skip) run(ground(x, 0, x, W.ROWS)); for (let y = 0; y <= W.ROWS; y += st) if (!skip || y % skip) run(ground(0, y, W.COLS, y)); ctx.globalAlpha = alpha; ctx.lineWidth = lw; ctx.strokeStyle = colors.grid; ctx.stroke(); ctx.globalAlpha = 1; };
  if (step) pass(step, 1, step === 1 ? .55 : .4, 0); pass(W.CH, view.z >= .3 ? 2 : 1.4, 1, 0);
}
function drawSel() { if (!sel || !sel.zone) return; const z = sel.zone, X1 = z.X + z.W, Y1 = z.Y + z.H, p = [].concat(ground(z.X, z.Y, X1, z.Y), ground(X1, z.Y, X1, Y1), ground(X1, Y1, z.X, Y1), ground(z.X, Y1, z.X, z.Y)); ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = colors.sel; ctx.stroke(); }
function draw() {
  const k = view.z * dpr, cw = cv.width, chh = cv.height, isPixel = opt.style === 'pixel'; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = colors.sky; ctx.fillRect(0, 0, cw, chh);
  const dx = wx => (wx - view.x) * k + cw / 2, dy = wy => (wy - view.y) * k + chh / 2; ctx.imageSmoothingEnabled = !isPixel;
  ctx.drawImage(base, dx(WX0), dy(WY0), WW * k, WH * k);
  wanted = [];
  if (k > BS * 1.25) { const lvls = isPixel ? PIXEL_LEVELS : LEVELS, L = lvls.find(l => l >= k * .8) || lvls[lvls.length - 1], s = T / L, x0 = wxAt(0), x1 = wxAt(vw), y0 = wyAt(0), y1 = wyAt(vh);
    const i0 = Math.max(0, Math.floor((x0 - WX0) / s)), i1 = Math.min(Math.ceil(WW / s) - 1, Math.floor((x1 - WX0) / s)), j0 = Math.max(0, Math.floor((y0 - WY0) / s)), j1 = Math.min(Math.ceil(WH / s) - 1, Math.floor((y1 - WY0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const key = L + ':' + i + ':' + j, t = touch(key), X = Math.round(dx(WX0 + i * s)), Y = Math.round(dy(WY0 + j * s)), X1 = Math.round(dx(WX0 + (i + 1) * s)), Y1 = Math.round(dy(WY0 + (j + 1) * s));
      if (t === EMPTY) continue; if (t) { ctx.drawImage(t, X, Y, X1 - X, Y1 - Y); continue; }
      wanted.push([L, i, j, key, Math.hypot(WX0 + (i + .5) * s - view.x, WY0 + (j + .5) * s - view.y)]);
      const pL = L / 2, pk2 = pL + ':' + (i >> 1) + ':' + (j >> 1), pt = cache.get(pk2); if (pt && pt !== EMPTY) ctx.drawImage(pt, (i & 1) * T / 2, (j & 1) * T / 2, T / 2, T / 2, X, Y, X1 - X, Y1 - Y);
      else { const cL = L * 2; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const ct = cache.get(cL + ':' + (i * 2 + a) + ':' + (j * 2 + b)); if (ct && ct !== EMPTY) { const hx = Math.round(X + (X1 - X) * a / 2), hy = Math.round(Y + (Y1 - Y) * b / 2); ctx.drawImage(ct, hx, hy, Math.round(X + (X1 - X) * (a + 1) / 2) - hx, Math.round(Y + (Y1 - Y) * (b + 1) / 2) - hy); } } } }
    wanted.sort((a, b) => a[4] - b[4]); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (opt.grid) drawGrid(); drawSel(); if (opt.labels) drawLabels();
  // minimap
  const mw = mini.width, mh = mini.height; mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.imageSmoothingEnabled = !isPixel; mctx.fillStyle = colors.sky; mctx.fillRect(0, 0, mw, mh); mctx.drawImage(base, 0, 0, mw, mh);
  const rx = (wxAt(0) - WX0) / WW * mw, ry = (wyAt(0) - WY0) / WH * mh, rw = vw / view.z / WW * mw, rh = vh / view.z / WH * mh; mctx.lineWidth = 2 * dpr; mctx.strokeStyle = '#FFFFFF'; mctx.strokeRect(rx, ry, rw, rh); mctx.lineWidth = dpr; mctx.strokeStyle = '#E2564B'; mctx.strokeRect(rx, ry, rw, rh);
  $('zPct').textContent = Math.round(view.z * 100) + '%';
}
function status() { const parts = []; if (basePieces.length) parts.push('Drawing the map ' + Math.round(100 * (1 - basePieces.length / baseTotal)) + '%'); else if (wanted.length) parts.push('Drawing detail'); if (hoverTile && W.info(hoverTile[0], hoverTile[1])) parts.push('tile ' + hoverTile[0] + ', ' + hoverTile[1] + ' · chunk ' + Math.floor(hoverTile[0] / W.CH) + ', ' + Math.floor(hoverTile[1] / W.CH)); const s = parts.join(' · '); if (statusEl.textContent !== s) statusEl.textContent = s; }
function frame(now) {
  if (anim) anim(now);
  if (dirty) { dirty = false; draw(); }
  const busy = now - moving < 120, budget = busy ? 7 : 14, t0 = performance.now(); let did = false;
  while (wanted.length && performance.now() - t0 < budget) { const [L, i, j, key] = wanted.shift(); if (!cache.has(key)) { cache.set(key, makeTile(L, i, j)); trim(); did = true; } }
  if (!wanted.length && !busy && basePieces.length && performance.now() - t0 < budget) { basePiece(); did = true; }
  if (did) dirty = true; status(); requestAnimationFrame(frame);
}

// --- selection card and index
function select(s) { sel = s; const card = $('card'); if (!s) { card.hidden = true; dirty = true; return; }
  const z = s.zone; $('cardSw').style.background = z ? z.col : s.type === 'Terrain' ? '#A3DA7E' : '#B9B2A6'; $('cardSw').className = 'sw' + (z && z.t === 'emp' ? ' sw-dash' : ''); $('cardKind').textContent = z ? z.type : s.type; $('cardName').textContent = z ? z.label : s.name;
  $('cardOwn').textContent = z && z.owner ? z.owner : ''; $('cardOwn').hidden = !(z && z.owner); $('cardUse').textContent = z ? z.use : s.use;
  $('cardMeta').textContent = z ? z.w + ' x ' + z.h + ' lots · ' + z.W + ' x ' + z.H + ' tiles · ' + z.count + ' things placed' : s.tile ? 'tile ' + s.tile[0] + ', ' + s.tile[1] + ' · chunk ' + Math.floor(s.tile[0] / W.CH) + ', ' + Math.floor(s.tile[1] / W.CH) : ''; card.hidden = false; dirty = true; }
function goZone(z) { const cx = (z.X + z.W / 2 - z.Y - z.H / 2) * 32, cy = (z.X + z.W / 2 + z.Y + z.H / 2) * 16 - elev(z.X + z.W / 2, z.Y + z.H / 2); flyTo(cx, cy - 20, Math.max(.5, Math.min(1.1, Math.min(vw, vh) / ((z.W + z.H) * 42)))); select({ zone: z }); try { stage.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { /* older browsers */ } }
(() => { const idx = $('index'); Object.keys(W.TYPES).forEach(t => { const g = document.createElement('div'); g.className = 'group'; const h = document.createElement('h3'), sw = document.createElement('span'); sw.className = 'sw' + (t === 'emp' ? ' sw-dash' : ''); sw.style.background = W.TCOL[t]; h.append(sw, document.createTextNode(W.TYPES[t])); const chips = document.createElement('div'); chips.className = 'chips';
    W.zones.filter(z => z.t === t).forEach(z => { const b = document.createElement('button'); b.type = 'button'; b.textContent = z.t === 'emp' ? z.label + ' · ' + z.owner : z.owner && z.label === 'House lot' ? z.label + ' · ' + z.owner.replace('Owned by ', '') : z.label; b.addEventListener('click', () => goZone(z)); chips.append(b); }); g.append(h, chips); idx.append(g); });
  $('nZones').textContent = W.zones.length + ' zones';
  const facts = [['Map size', W.COLS + ' x ' + W.ROWS + ' tiles'], ['Chunks', W.CW + ' x ' + W.CR + ' of ' + W.CH + ' x ' + W.CH], ['Scale', W.S + ' tiles per lot'], ['Buildings', String((W.counts.b || 0))], ['Trees and plants', String(W.counts.n || 0)], ['Street objects', String((W.counts.p || 0) + (W.counts.c || 0) + (W.counts.z || 0))], ['Residents and animals', String((W.counts.r || 0) + (W.counts.a || 0))]];
  facts.forEach(([k, v]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; d.append(dt, dd); $('facts').append(d); }); })();

// --- input
const pts = new Map(); let tap = null, pinch = null;
const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
stage.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.card, .mini')) return; if (e.button > 0) return; const p = local(e); pts.set(e.pointerId, p); try { stage.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ } anim = null;
  if (pts.size === 1) tap = { x: p[0], y: p[1], t: performance.now(), ok: true }; else { tap = null; const a = [...pts.values()]; pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1 }; } stage.classList.add('drag'); });
stage.addEventListener('pointermove', e => { const p = local(e); if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { hoverTile = tileAt(p[0], p[1]); } return; } const o = pts.get(e.pointerId); pts.set(e.pointerId, p);
  if (pts.size === 1) { if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) tap.ok = false; if (!tap || !tap.ok) setView(view.x - (p[0] - o[0]) / view.z, view.y - (p[1] - o[1]) / view.z); }
  else if (pts.size === 2 && pinch) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, mx = (a[0][0] + a[1][0]) / 2, my = (a[0][1] + a[1][1]) / 2; view.x -= (p[0] - o[0]) / 2 / view.z; view.y -= (p[1] - o[1]) / 2 / view.z; zoomAt(mx, my, d / pinch.d); pinch.d = d; } });
const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); pinch = null; if (!pts.size) stage.classList.remove('drag');
  if (tap && tap.ok && e.type === 'pointerup' && performance.now() - tap.t < 600) { const t = tileAt(tap.x, tap.y), s = W.info(t[0], t[1]); if (s) { s.tile = t; select(s); } else select(null); } tap = null; };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('pointerleave', () => { hoverTile = null; });
stage.addEventListener('wheel', e => { e.preventDefault(); const p = local(e), d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; zoomAt(p[0], p[1], Math.exp(-d * (e.ctrlKey ? .01 : .0018))); anim = null; }, { passive: false });
stage.addEventListener('keydown', e => { const s = 90 / view.z, k = e.key; if (k === 'ArrowLeft') setView(view.x - s, view.y); else if (k === 'ArrowRight') setView(view.x + s, view.y); else if (k === 'ArrowUp') setView(view.x, view.y - s); else if (k === 'ArrowDown') setView(view.x, view.y + s); else if (k === '+' || k === '=') zoomAt(vw / 2, vh / 2, 1.3); else if (k === '-' || k === '_') zoomAt(vw / 2, vh / 2, 1 / 1.3); else if (k === '0') fit(); else if (k === 'Escape') select(null); else return; e.preventDefault(); });
const miniGo = e => { const r = mini.getBoundingClientRect(); setView(WX0 + (e.clientX - r.left) / r.width * WW, WY0 + (e.clientY - r.top) / r.height * WH); };
let miniDown = false; mini.addEventListener('pointerdown', e => { miniDown = true; try { mini.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ } anim = null; miniGo(e); e.stopPropagation(); }); mini.addEventListener('pointermove', e => { if (miniDown) miniGo(e); }); ['pointerup', 'pointercancel'].forEach(t => mini.addEventListener(t, () => { miniDown = false; }));
function fit() { flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom()); whole = true; }
const zoomBtn = f => { const z = Math.max(zmin, Math.min(ZMAX, view.z * f)); flyTo(view.x, view.y, z); };
$('zIn').addEventListener('click', () => zoomBtn(1.6)); $('zOut').addEventListener('click', () => zoomBtn(1 / 1.6)); $('zFit').addEventListener('click', fit); $('cardX').addEventListener('click', () => select(null));
const press = (id, v) => $(id).setAttribute('aria-pressed', String(v));
function syncButtons() { press('tLabels', opt.labels); press('tGrid', opt.grid); press('stCartoon', opt.style === 'cartoon'); press('stClean', opt.style === 'clean'); press('stPixel', opt.style === 'pixel'); stage.classList.toggle('pixel', opt.style === 'pixel'); }
$('tLabels').addEventListener('click', () => { opt.labels = !opt.labels; store.set('labels', opt.labels); syncButtons(); dirty = true; });
$('tGrid').addEventListener('click', () => { opt.grid = !opt.grid; store.set('grid', opt.grid); syncButtons(); dirty = true; });
function setStyle(style) { if (opt.style === style) return; opt.style = style; OUT = style !== 'clean'; store.setStr('style', style); store.set('cartoon', style === 'cartoon'); syncButtons(); clearTiles(); baseFlat(); dirty = true; }
$('stCartoon').addEventListener('click', () => setStyle('cartoon')); $('stClean').addEventListener('click', () => setStyle('clean')); $('stPixel').addEventListener('click', () => setStyle('pixel'));

// --- start
readColors(); syncButtons(); resize(); view.x = (WX0 + WX1) / 2; view.y = (WY0 + WY1) / 2; view.z = fitZoom(); baseFlat(); draw(); requestAnimationFrame(frame);
if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
if (typeof matchMedia === 'function') { const mq = matchMedia('(prefers-color-scheme: dark)'), f = () => readColors(); if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }
if (typeof MutationObserver === 'function') new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
if (document.fonts && document.fonts.ready) { const had = document.fonts.check && document.fonts.check('700 9px Fredoka'); document.fonts.ready.then(() => { widths.clear(); if (!had) { clearTiles(); baseFlat(); } dirty = true; }); }
})();
