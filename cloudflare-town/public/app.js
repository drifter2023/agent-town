// Live full-screen isometric Agent Town viewer wired to Cloudflare Durable Object WebSocket & REST API.
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const SLUG = new URLSearchParams(location.search).get('town') || 'kamakura';
  const API = '/api/town/' + encodeURIComponent(SLUG);
  const Engine = window.AgentTownEngine;

  const store = {
    getBool(k, d) {
      try { const v = localStorage.getItem('atlive-' + k); return v == null ? d : v === '1'; }
      catch { return d; }
    },
    setBool(k, v) {
      try { localStorage.setItem('atlive-' + k, v ? '1' : '0'); } catch { /* ignore */ }
    },
    getStr(k, d) {
      try { const v = localStorage.getItem('atlive-' + k); return v == null ? d : v; }
      catch { return d; }
    },
    setStr(k, v) {
      try { localStorage.setItem('atlive-' + k, v); } catch { /* ignore */ }
    },
  };

  // --- UI panel visibility state (persisted, light & collapsible) ---
  const isWide = window.innerWidth >= 1040;
  const savedStyle = store.getStr('style', 'pixel');
  const opt = {
    style: (savedStyle === 'cartoon' || savedStyle === 'clean' || savedStyle === 'pixel') ? savedStyle : 'pixel',
    labels: store.getBool('labels', true),
    grid: store.getBool('grid', false),
    showTools: store.getBool('showTools', true),
    showTown: store.getBool('showTown', isWide),
    showMini: store.getBool('showMini', true),
    zen: false,
    tab: store.getStr('tab', 'live'),
  };

  const stage = $('stage');
  const cv = $('map');
  const ctx = cv.getContext('2d');
  const mini = $('mini');
  const mctx = mini.getContext('2d');
  const statusEl = $('status');
  const loadingEl = $('loading');

  let W = null;
  let snapshot = null;
  let liveVis = new Map(); // residentId -> { vx, vy, preset }
  let followId = null;
  let sel = null; // { zone } | { residentId } | { name, type, use, tile }
  let ws = null;
  let wsTimer = null;

  // Panel visibility sync
  function syncPanels() {
    const zen = opt.zen;
    $('zenShow').hidden = !zen;
    $('dockTl').classList.toggle('panel-hidden', zen);
    $('panelTools').classList.toggle('panel-hidden', zen || !opt.showTools);
    $('panelTown').classList.toggle('panel-hidden', zen || !opt.showTown);
    $('panelMini').classList.toggle('panel-hidden', zen || !opt.showMini);
    $('panelTown').classList.toggle('tall', !opt.showMini);

    $('togTools').setAttribute('aria-pressed', String(!zen && opt.showTools));
    $('togTown').setAttribute('aria-pressed', String(!zen && opt.showTown));
    $('togMini').setAttribute('aria-pressed', String(!zen && opt.showMini));

    $('stCartoon').setAttribute('aria-pressed', String(opt.style === 'cartoon'));
    $('stClean').setAttribute('aria-pressed', String(opt.style === 'clean'));
    $('stPixel').setAttribute('aria-pressed', String(opt.style === 'pixel'));
    $('tLabels').setAttribute('aria-pressed', String(opt.labels));
    $('tGrid').setAttribute('aria-pressed', String(opt.grid));
    stage.classList.toggle('pixel', opt.style === 'pixel');
  }

  function syncTabs() {
    const t = opt.tab;
    $('tabLive').setAttribute('aria-pressed', String(t === 'live'));
    $('tabJournal').setAttribute('aria-pressed', String(t === 'journal'));
    $('tabPlaces').setAttribute('aria-pressed', String(t === 'places'));
    $('paneLive').hidden = t !== 'live';
    $('paneJournal').hidden = t !== 'journal';
    $('panePlaces').hidden = t !== 'places';
  }

  $('togTools').onclick = () => { opt.showTools = !opt.showTools; store.setBool('showTools', opt.showTools); syncPanels(); };
  $('closeTools').onclick = () => { opt.showTools = false; store.setBool('showTools', false); syncPanels(); };
  $('togTown').onclick = () => { opt.showTown = !opt.showTown; store.setBool('showTown', opt.showTown); syncPanels(); };
  $('closeTown').onclick = () => { opt.showTown = false; store.setBool('showTown', false); syncPanels(); };
  $('togMini').onclick = () => { opt.showMini = !opt.showMini; store.setBool('showMini', opt.showMini); syncPanels(); };
  $('closeMini').onclick = () => { opt.showMini = false; store.setBool('showMini', false); syncPanels(); };
  $('btnZen').onclick = () => { opt.zen = true; syncPanels(); };
  $('zenShow').onclick = () => { opt.zen = false; syncPanels(); };

  $('tabLive').onclick = () => { opt.tab = 'live'; store.setStr('tab', 'live'); syncTabs(); };
  $('tabJournal').onclick = () => { opt.tab = 'journal'; store.setStr('tab', 'journal'); syncTabs(); };
  $('tabPlaces').onclick = () => { opt.tab = 'places'; store.setStr('tab', 'places'); syncTabs(); };

  syncPanels();
  syncTabs();

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // --- Boot: fetch active town plan & state from Cloudflare Durable Object ---
  async function boot() {
    try {
      const [planRes, stateRes] = await Promise.all([
        fetch(API + '/plan'),
        fetch(API + '/state'),
      ]);
      if (!planRes.ok) throw new Error('Plan HTTP ' + planRes.status);
      const plan = await planRes.json();
      const statePayload = stateRes.ok ? await stateRes.json() : null;

      Engine.setOutlines(opt.style !== 'clean');
      W = Engine.createWorld(plan, { noStaticResidents: true });
      $('townTitle').textContent = plan.shortName || plan.name || SLUG;
      document.title = (plan.shortName || 'Agent Town') + ' — Live World';

      initViewer(plan);
      if (statePayload && statePayload.snapshot) {
        applySnapshot(statePayload.snapshot);
      }
      connectWs();
      loadingEl.classList.add('done');
    } catch (err) {
      loadingEl.textContent = 'Failed to load town: ' + (err && err.message ? err.message : err);
    }
  }

  // --- Viewer engine (full-screen isometric tiled cache + live DO residents) ---
  let viewerApi = null;

  function initViewer(plan) {
    // Maps with terrain height export elev, pick and BOUNDS
    const elev = W.elev || (() => 0), RISE = Math.max(340, (W.MAXH || 0) + 130), SKIRT = W.BOUNDS ? 140 : 20;
    const [WX0, WY0, WX1, WY1] = W.BOUNDS || [-W.ROWS * 32 - 64, -340, W.COLS * 32 + 64, (W.COLS + W.ROWS) * 16 + 64];
    const WW = WX1 - WX0;
    const WH = WY1 - WY0;
    const T = 512;
    const LEVELS = [0.25, 0.5, 1, 2];
    const PIXEL_LEVELS = [0.25, 0.5];
    const BS = 0.125;
    const ZMAX = 2.4;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    let dpr = 1, vw = window.innerWidth, vh = window.innerHeight, zmin = 0.03;
    const view = { x: (WX0 + WX1) / 2, y: (WY0 + WY1) / 2, z: 0.1 };
    let colors = {}, dirty = true, moving = 0, hoverTile = null, anim = null;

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
      const cx = view.x, cy = view.y;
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

    // View math
    const sx = wx => (wx - view.x) * view.z + vw / 2;
    const sy = wy => (wy - view.y) * view.z + vh / 2;
    const wxAt = px => (px - vw / 2) / view.z + view.x;
    const wyAt = py => (py - vh / 2) / view.z + view.y;
    const tileAt = (px, py) => {
      const x = wxAt(px), y = wyAt(py);
      return W.pick ? W.pick(x, y) : [Math.floor(x / 64 + y / 32), Math.floor(y / 32 - x / 64)];
    };
    const isoWorld = (tx, ty) => [(tx - ty) * 32, (tx + ty) * 16 - elev(tx, ty)];
    const tp = (tx, ty) => { const p = isoWorld(tx, ty); return [sx(p[0]), sy(p[1])]; };
    /** points along a straight grid line, following the ground when the map has height */
    const ground = (ax, ay, bx, by) => {
      if (!W.elev) return [tp(ax, ay), tp(bx, by)];
      const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), p = [];
      for (let i = 0; i <= n; i++) p.push(tp(ax + (bx - ax) * i / n, ay + (by - ay) * i / n));
      return p;
    };

    function clamp() {
      view.z = Math.max(zmin, Math.min(ZMAX, view.z));
      view.x = Math.max(WX0, Math.min(WX1, view.x));
      view.y = Math.max(WY0, Math.min(WY1, view.y));
    }
    function fitZoom() { return Math.min(vw / WW, vh / WH); }
    function setView(x, y, z) {
      view.x = x; view.y = y;
      if (z) view.z = z;
      clamp(); dirty = true; moving = performance.now();
    }
    function zoomAt(px, py, f) {
      const wx = wxAt(px), wy = wyAt(py);
      view.z = Math.max(zmin, Math.min(ZMAX, view.z * f));
      view.x = wx - (px - vw / 2) / view.z;
      view.y = wy - (py - vh / 2) / view.z;
      clamp(); dirty = true; moving = performance.now();
    }
    function flyTo(x, y, z) {
      if (reduce) return setView(x, y, z);
      const a = { x: view.x, y: view.y, z: view.z }, t0 = performance.now(), dur = 380;
      anim = now => {
        const t = Math.min(1, (now - t0) / dur), e = t * t * (3 - 2 * t);
        view.x = a.x + (x - a.x) * e;
        view.y = a.y + (y - a.y) * e;
        view.z = Math.exp(Math.log(a.z) + (Math.log(z) - Math.log(a.z)) * e);
        clamp(); dirty = true; moving = now;
        if (t >= 1) anim = null;
      };
    }

    function readColors() {
      const s = getComputedStyle(document.documentElement);
      const g = k => s.getPropertyValue(k).trim();
      colors = {
        sky: g('--sky') || '#ddeff7',
        pill: g('--pill') || '#fffdf6',
        pillFg: g('--pill-fg') || '#2a2433',
        grid: g('--grid') || 'rgba(59,47,69,.34)',
        sel: g('--sel') || '#6a4fc9',
        ink: g('--ink') || '#3b2f45',
      };
      dirty = true;
    }

    function resize() {
      const r = stage.getBoundingClientRect();
      vw = Math.max(50, r.width);
      vh = Math.max(50, r.height);
      dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(vw * dpr);
      cv.height = Math.round(vh * dpr);

      const mw = mini.clientWidth || 184;
      const mh = Math.round(mw * WH / WW);
      mini.style.height = mh + 'px';
      mini.width = Math.round(mw * dpr);
      mini.height = Math.round(mh * dpr);

      const first = zmin === 0.03;
      zmin = fitZoom() * 0.85;
      if (first) {
        // Start comfortably zoomed into central Kamakura so buildings & streets shine immediately
        const initialZ = Math.max(fitZoom() * 2.4, Math.min(0.42, fitZoom() * 3.0));
        view.z = Math.max(fitZoom(), Math.min(0.48, initialZ));
      }
      clamp();
      cap = Math.max(56, Math.min(180, Math.ceil((cv.width / T + 2) * (cv.height / T + 2) * 2.5)));
      dirty = true;
    }

    // Labels
    const LABELS = (() => {
      const a = [];
      W.REGIONS.forEach(r => a.push({ text: r.name, x: r.x, y: r.y, region: true, pri: r.big ? 0 : 3 }));
      W.zones.slice().sort((p, q) => q.W * q.H - p.W * p.H).forEach(z =>
        a.push({ text: z.t === 'emp' ? z.owner : z.label, x: z.X + z.W / 2, y: z.Y + z.H / 2, zone: z, pri: z.t === 'emp' ? 5 : z.mark ? 0.5 : 1 })
      );
      W.STREETS.forEach(s => a.push({ text: s.name, x: s.x, y: s.y, street: true, pri: 4 }));
      return a.sort((p, q) => p.pri - q.pri);
    })();
    const widths = new Map(), MARKED = W.zones.some(z => z.mark);

    function drawLabels() {
      const placed = [];
      const f1 = '600 12px Fredoka, "Trebuchet MS", sans-serif';
      const f2 = '700 15px Fredoka, "Trebuchet MS", sans-serif';
      const f3 = '500 11px Fredoka, "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (const l of LABELS) {
        if (l.street && view.z < 0.3) continue;
        if (l.zone && MARKED && view.z < 0.14 && !l.zone.mark) continue;
        if (l.zone && l.zone.t === 'emp' && view.z < 0.22) continue;
        const p = tp(l.x, l.y);
        if (p[0] < -60 || p[1] < -20 || p[0] > vw + 60 || p[1] > vh + 20) continue;
        const font = l.region ? (l.pri === 0 ? f2 : f1) : l.street ? f3 : f1;
        const key = font + l.text;
        ctx.font = font;
        let w = widths.get(key);
        if (w == null) { w = ctx.measureText(l.text).width; widths.set(key, w); }
        const h = l.region && l.pri === 0 ? 20 : 18;
        const pad = l.region || l.street ? 4 : 9;
        const bw = w + pad * 2, x = p[0] - bw / 2, y = p[1] - h / 2;
        if (placed.some(q => x < q[0] + q[2] + 4 && q[0] < x + bw + 4 && y < q[1] + q[3] + 3 && q[1] < y + h + 3)) continue;
        placed.push([x, y, bw, h]);
        if (l.region || l.street) {
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = l.street ? 'rgba(255,253,246,.85)' : 'rgba(255,253,246,.92)';
          ctx.strokeText(l.text, p[0], p[1]);
          ctx.fillStyle = l.street ? '#5A5266' : '#3B2F45';
          ctx.fillText(l.text, p[0], p[1]);
        } else {
          ctx.beginPath();
          const r = h / 2;
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + bw, y, x + bw, y + h, r);
          ctx.arcTo(x + bw, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.arcTo(x, y, x + bw, y, r);
          ctx.closePath();
          ctx.fillStyle = colors.pill;
          ctx.globalAlpha = 0.92;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = l.zone.col;
          ctx.stroke();
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = colors.ink;
          ctx.stroke();
          ctx.fillStyle = colors.pillFg;
          ctx.fillText(l.text, p[0], p[1] + 0.5);
        }
      }
    }

    function drawGrid() {
      const step = view.z >= 0.45 ? 1 : view.z >= 0.12 ? W.S : 0;
      ctx.lineCap = 'butt';
      const seg = (a, b) => {
        if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > vw || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) > vh) return;
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      };
      const run = p => { for (let i = 1; i < p.length; i++) seg(p[i - 1], p[i]); };
      const pass = (st, lw, alpha) => {
        ctx.beginPath();
        for (let x = 0; x <= W.COLS; x += st) run(ground(x, 0, x, W.ROWS));
        for (let y = 0; y <= W.ROWS; y += st) run(ground(0, y, W.COLS, y));
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.strokeStyle = colors.grid;
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      if (step) pass(step, 1, step === 1 ? 0.55 : 0.4);
      pass(W.CH, view.z >= 0.3 ? 2 : 1.4, 1);
    }

    function drawSel() {
      if (!sel || !sel.zone) return;
      const z = sel.zone;
      const X1 = z.X + z.W, Y1 = z.Y + z.H;
      const p = [].concat(ground(z.X, z.Y, X1, z.Y), ground(X1, z.Y, X1, Y1), ground(X1, Y1, z.X, Y1), ground(z.X, Y1, z.X, z.Y));
      ctx.beginPath();
      p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colors.sel;
      ctx.stroke();
    }

    // Draw live Durable Object residents onto the isometric canvas
    function drawLiveResidents() {
      if (!snapshot || !snapshot.residents || !snapshot.residents.length) return;
      const isPixel = opt.style === 'pixel';
      const sorted = snapshot.residents.slice().sort((a, b) => {
        const va = liveVis.get(a.id) || { vx: a.x, vy: a.y };
        const vb = liveVis.get(b.id) || { vx: b.x, vy: b.y };
        return (va.vx + va.vy) - (vb.vx + vb.vy);
      });

      for (const r of sorted) {
        const vis = liveVis.get(r.id);
        if (!vis) continue;
        const p = tp(vis.vx + 0.5, vis.vy + 0.5);
        if (p[0] < -80 || p[1] < -100 || p[0] > vw + 80 || p[1] > vh + 80) continue;

        const isSel = sel && sel.residentId === r.id;
        // Selection halo ring
        if (isSel) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(p[0], p[1] + 2, Math.max(10, 18 * view.z), Math.max(5, 9 * view.z), 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(106, 79, 201, 0.24)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = colors.sel;
          ctx.stroke();
          ctx.restore();
        }

        if (view.z < 0.16) {
          // Distant overview marker pin
          ctx.beginPath();
          ctx.arc(p[0], p[1], isSel ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fillStyle = '#1d1626';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p[0], p[1], isSel ? 4.8 : 3.5, 0, Math.PI * 2);
          ctx.fillStyle = r.color || '#f2836b';
          ctx.fill();
        } else if (isPixel && window.PixelArt) {
          const sp = Engine.getResidentSprite8Bit(vis.preset);
          if (sp) {
            const scale = Math.max(0.55, view.z / 0.5);
            const dw = Math.round(sp.w * scale);
            const dh = Math.round(sp.h * scale);
            const dx = Math.round(p[0] - sp.anchorX * scale);
            const dy = Math.round(p[1] - sp.anchorY * scale);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(sp.canvas, dx, dy, dw, dh);
          }
        } else {
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.scale(view.z, view.z);
          Engine.drawResidentVector(ctx, vis.preset, 0, 0);
          ctx.restore();
        }

        // Name tag (visible when zoomed in or selected)
        const headY = p[1] - Math.max(16, 48 * view.z);
        if (view.z >= 0.28 || isSel) {
          ctx.save();
          ctx.font = '600 11px Fredoka, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tw = ctx.measureText(r.name).width;
          const bw = tw + 10, bh = 16, bx = p[0] - bw / 2, by = headY - bh;
          ctx.fillStyle = isSel ? colors.sel : 'rgba(255, 253, 248, 0.90)';
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 8);
          ctx.fill();
          ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(59, 47, 69, 0.28)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = isSel ? '#ffffff' : '#262030';
          ctx.fillText(r.name, p[0], by + bh / 2 + 0.5);
          ctx.restore();
        }

        // Speech bubble when resident has an active bubble
        if (r.bubble && r.bubble.text && view.z >= 0.22) {
          ctx.save();
          ctx.font = '500 11px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const txt = r.bubble.text.length > 42 ? r.bubble.text.slice(0, 40) + '…' : r.bubble.text;
          const tw = ctx.measureText(txt).width;
          const bw = tw + 14, bh = 20, bx = p[0] - bw / 2, by = headY - 40;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 9);
          ctx.fill();
          ctx.strokeStyle = 'rgba(59, 47, 69, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#262030';
          ctx.fillText(txt, p[0], by + bh / 2 + 0.5);
          ctx.restore();
        }
      }
    }

    function draw() {
      const k = view.z * dpr, cw = cv.width, chh = cv.height, isPixel = opt.style === 'pixel';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = colors.sky;
      ctx.fillRect(0, 0, cw, chh);

      const dx = wx => (wx - view.x) * k + cw / 2;
      const dy = wy => (wy - view.y) * k + chh / 2;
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
            wanted.push([L, i, j, key, Math.hypot(WX0 + (i + 0.5) * s - view.x, WY0 + (j + 0.5) * s - view.y)]);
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
      drawSel();
      drawLiveResidents();
      if (opt.labels) drawLabels();

      // Minimap + live resident dots
      const mw = mini.width, mh = mini.height;
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.imageSmoothingEnabled = !isPixel;
      mctx.fillStyle = colors.sky;
      mctx.fillRect(0, 0, mw, mh);
      mctx.drawImage(base, 0, 0, mw, mh);
      if (snapshot && snapshot.residents) {
        for (const r of snapshot.residents) {
          const vis = liveVis.get(r.id);
          const tx = vis ? vis.vx : r.x, ty = vis ? vis.vy : r.y;
          const [wx, wy] = isoWorld(tx + 0.5, ty + 0.5);
          const mx = (wx - WX0) / WW * mw, my = (wy - WY0) / WH * mh;
          mctx.beginPath();
          mctx.arc(mx, my, 2.3 * dpr, 0, Math.PI * 2);
          mctx.fillStyle = r.color || '#f2836b';
          mctx.fill();
        }
      }
      const rx = (wxAt(0) - WX0) / WW * mw;
      const ry = (wyAt(0) - WY0) / WH * mh;
      const rw = vw / view.z / WW * mw;
      const rh = vh / view.z / WH * mh;
      mctx.lineWidth = 2 * dpr;
      mctx.strokeStyle = '#FFFFFF';
      mctx.strokeRect(rx, ry, rw, rh);
      mctx.lineWidth = dpr;
      mctx.strokeStyle = '#E2564B';
      mctx.strokeRect(rx, ry, rw, rh);

      $('zPct').textContent = Math.round(view.z * 100) + '%';
    }

    function updateStatus() {
      const parts = [];
      if (basePieces.length) parts.push('Rendering ' + Math.round(100 * (1 - basePieces.length / baseTotal)) + '%');
      else if (wanted.length) parts.push('Sharpening tiles');
      if (hoverTile && W.info(hoverTile[0], hoverTile[1])) {
        parts.push('tile ' + hoverTile[0] + ', ' + hoverTile[1]);
      }
      const s = parts.join(' · ');
      if (statusEl.textContent !== s) statusEl.textContent = s;
    }

    function frame(now) {
      if (anim) anim(now);

      // Smoothly interpolate live resident positions between server ticks
      let movedRes = false;
      if (snapshot && snapshot.residents) {
        for (const r of snapshot.residents) {
          const vis = liveVis.get(r.id);
          if (!vis) continue;
          const dx = r.x - vis.vx, dy = r.y - vis.vy;
          if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
            if (Math.hypot(dx, dy) > 25) { vis.vx = r.x; vis.vy = r.y; }
            else { vis.vx += dx * 0.12; vis.vy += dy * 0.12; }
            movedRes = true;
          }
          if (followId === r.id && !anim) {
            const [wx, wy] = isoWorld(vis.vx + 0.5, vis.vy + 0.5);
            view.x += (wx - view.x) * 0.12;
            view.y += (wy - 20 - view.y) * 0.12;
            clamp();
            movedRes = true;
          }
        }
      }
      if (movedRes) dirty = true;

      if (dirty) { dirty = false; draw(); }
      const busy = now - moving < 120, budget = busy ? 7 : 14, t0 = performance.now();
      let did = false;
      while (wanted.length && performance.now() - t0 < budget) {
        const [L, i, j, key] = wanted.shift();
        if (!cache.has(key)) { cache.set(key, makeTile(L, i, j)); trim(); did = true; }
      }
      if (!wanted.length && !busy && basePieces.length && performance.now() - t0 < budget) {
        basePiece();
        did = true;
      }
      if (did) dirty = true;
      updateStatus();
      requestAnimationFrame(frame);
    }

    function hitResident(px, py) {
      if (!snapshot || !snapshot.residents) return null;
      let best = null, bestD = 26;
      for (const r of snapshot.residents) {
        const vis = liveVis.get(r.id);
        const p = tp((vis ? vis.vx : r.x) + 0.5, (vis ? vis.vy : r.y) + 0.5);
        const d = Math.hypot(px - p[0], py - (p[1] - 14 * Math.min(1.2, view.z)));
        if (d < bestD) { bestD = d; best = r; }
      }
      return best;
    }

    // Input (pan, pinch zoom, click resident/zone, keyboard)
    const pts = new Map();
    let tap = null, pinch = null;
    const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    stage.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const p = local(e);
      pts.set(e.pointerId, p);
      try { stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      anim = null;
      if (pts.size === 1) tap = { x: p[0], y: p[1], t: performance.now(), ok: true };
      else {
        tap = null;
        const a = [...pts.values()];
        pinch = { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1 };
      }
      stage.classList.add('drag');
    });

    stage.addEventListener('pointermove', e => {
      const p = local(e);
      if (!pts.has(e.pointerId)) {
        if (e.pointerType === 'mouse') hoverTile = tileAt(p[0], p[1]);
        return;
      }
      const o = pts.get(e.pointerId);
      pts.set(e.pointerId, p);
      if (pts.size === 1) {
        if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) {
          tap.ok = false;
          followId = null;
        }
        if (!tap || !tap.ok) setView(view.x - (p[0] - o[0]) / view.z, view.y - (p[1] - o[1]) / view.z);
      } else if (pts.size === 2 && pinch) {
        followId = null;
        const a = [...pts.values()];
        const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1;
        const mx = (a[0][0] + a[1][0]) / 2, my = (a[0][1] + a[1][1]) / 2;
        view.x -= (p[0] - o[0]) / 2 / view.z;
        view.y -= (p[1] - o[1]) / 2 / view.z;
        zoomAt(mx, my, d / pinch.d);
        pinch.d = d;
      }
    });

    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      pinch = null;
      if (!pts.size) stage.classList.remove('drag');
      if (tap && tap.ok && e.type === 'pointerup' && performance.now() - tap.t < 600) {
        const hitR = hitResident(tap.x, tap.y);
        if (hitR) {
          selectItem({ residentId: hitR.id });
        } else {
          const t = tileAt(tap.x, tap.y);
          const s = W.info(t[0], t[1]);
          if (s) { s.tile = t; selectItem(s); }
          else selectItem(null);
        }
      }
      tap = null;
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('pointerleave', () => { hoverTile = null; });
    stage.addEventListener('wheel', e => {
      e.preventDefault();
      const p = local(e), d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      zoomAt(p[0], p[1], Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0018)));
      anim = null;
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const s = 90 / view.z, k = e.key;
      if (k === 'h' || k === 'H') { opt.zen = !opt.zen; syncPanels(); e.preventDefault(); return; }
      if (k === 'ArrowLeft') { followId = null; setView(view.x - s, view.y); }
      else if (k === 'ArrowRight') { followId = null; setView(view.x + s, view.y); }
      else if (k === 'ArrowUp') { followId = null; setView(view.x, view.y - s); }
      else if (k === 'ArrowDown') { followId = null; setView(view.x, view.y + s); }
      else if (k === '+' || k === '=') zoomAt(vw / 2, vh / 2, 1.3);
      else if (k === '-' || k === '_') zoomAt(vw / 2, vh / 2, 1 / 1.3);
      else if (k === '0') { followId = null; fit(); }
      else if (k === 'Escape') selectItem(null);
      else return;
      e.preventDefault();
    });

    // Minimap click/drag
    const miniGo = e => {
      followId = null;
      const r = mini.getBoundingClientRect();
      setView(WX0 + (e.clientX - r.left) / r.width * WW, WY0 + (e.clientY - r.top) / r.height * WH);
    };
    let miniDown = false;
    mini.addEventListener('pointerdown', e => {
      miniDown = true;
      try { mini.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      anim = null;
      miniGo(e);
      e.stopPropagation();
    });
    mini.addEventListener('pointermove', e => { if (miniDown) miniGo(e); });
    ['pointerup', 'pointercancel'].forEach(t => mini.addEventListener(t, () => { miniDown = false; }));

    function fit() { flyTo((WX0 + WX1) / 2, (WY0 + WY1) / 2, fitZoom()); }
    function zoomBtn(f) { const z = Math.max(zmin, Math.min(ZMAX, view.z * f)); flyTo(view.x, view.y, z); }

    $('zIn').onclick = () => zoomBtn(1.6);
    $('zOut').onclick = () => zoomBtn(1 / 1.6);
    $('zFit').onclick = () => { followId = null; fit(); };
    $('cardX').onclick = () => selectItem(null);

    $('tLabels').onclick = () => { opt.labels = !opt.labels; store.setBool('labels', opt.labels); syncPanels(); dirty = true; };
    $('tGrid').onclick = () => { opt.grid = !opt.grid; store.setBool('grid', opt.grid); syncPanels(); dirty = true; };

    function setStyle(style) {
      if (opt.style === style) return;
      opt.style = style;
      Engine.setOutlines(style !== 'clean');
      store.setStr('style', style);
      syncPanels();
      clearTiles();
      baseFlat();
      dirty = true;
    }
    $('stCartoon').onclick = () => setStyle('cartoon');
    $('stClean').onclick = () => setStyle('clean');
    $('stPixel').onclick = () => setStyle('pixel');

    function goZone(z) {
      followId = null;
      const cx = (z.X + z.W / 2 - z.Y - z.H / 2) * 32;
      const cy = (z.X + z.W / 2 + z.Y + z.H / 2) * 16 - elev(z.X + z.W / 2, z.Y + z.H / 2);
      flyTo(cx, cy - 20, Math.max(0.55, Math.min(1.15, Math.min(vw, vh) / ((z.W + z.H) * 42))));
      selectItem({ zone: z });
    }

    function goResident(r, shouldFollow) {
      const vis = liveVis.get(r.id);
      const [wx, wy] = isoWorld((vis ? vis.vx : r.x) + 0.5, (vis ? vis.vy : r.y) + 0.5);
      followId = shouldFollow ? r.id : null;
      flyTo(wx, wy - 20, Math.max(view.z, 0.85));
      selectItem({ residentId: r.id });
    }

    // Build Places tab inside floating Town drawer
    (() => {
      const pane = $('panePlaces');
      pane.innerHTML = '';
      Object.keys(W.TYPES).forEach(t => {
        const list = W.zones.filter(z => z.t === t);
        if (!list.length) return;
        const g = document.createElement('div');
        g.className = 'place-group';
        const head = document.createElement('div');
        head.className = 'place-head';
        const sw = document.createElement('span');
        sw.className = 'sw' + (t === 'emp' ? ' sw-dash' : '');
        sw.style.background = W.TCOL[t];
        head.append(sw, document.createTextNode(W.TYPES[t] + ' (' + list.length + ')'));
        const chips = document.createElement('div');
        chips.className = 'chips';
        list.forEach(z => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = z.t === 'emp' ? (z.owner || z.label) : z.label;
          b.onclick = () => goZone(z);
          chips.append(b);
        });
        g.append(head, chips);
        pane.append(g);
      });
    })();

    // Start render loop
    readColors();
    resize();
    // Center camera around town's primary commercial/station heart
    const anchorZone = W.zones.find(z => z.style === 'trainstation' || z.t === 'com') || W.zones[0];
    if (anchorZone) {
      view.x = (anchorZone.X + anchorZone.W / 2 - anchorZone.Y - anchorZone.H / 2) * 32;
      view.y = (anchorZone.X + anchorZone.W / 2 + anchorZone.Y + anchorZone.H / 2) * 16 - elev(anchorZone.X + anchorZone.W / 2, anchorZone.Y + anchorZone.H / 2);
      clamp();
    }
    baseFlat();
    draw();
    requestAnimationFrame(frame);

    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);

    if (typeof matchMedia === 'function') {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      const fn = () => readColors();
      if (mq.addEventListener) mq.addEventListener('change', fn);
      else if (mq.addListener) mq.addListener(fn);
    }

    viewerApi = {
      markDirty() { dirty = true; },
      goZone,
      goResident,
      setFollow(id) { followId = id; dirty = true; },
    };
  }

  // --- Inspector card (resident / zone / terrain) ---
  function selectItem(s) {
    sel = s;
    const card = $('card');
    if (!s) {
      followId = null;
      card.hidden = true;
      if (viewerApi) viewerApi.markDirty();
      renderTownPanel();
      return;
    }

    const needsEl = $('cardNeeds');
    const actsEl = $('cardActions');
    needsEl.hidden = true;
    actsEl.hidden = true;
    actsEl.innerHTML = '';

    if (s.residentId && snapshot) {
      const r = snapshot.residents.find(x => x.id === s.residentId);
      if (!r) { card.hidden = true; return; }
      $('resSelect').value = r.id;
      $('cardSw').style.background = r.color || '#f2836b';
      $('cardSw').className = 'sw';
      $('cardKind').textContent = r.species + ' · ' + r.role;
      $('cardName').textContent = r.name;
      $('cardOwn').textContent = r.activity;
      $('cardOwn').hidden = false;
      $('cardUse').textContent = r.bubble ? '"' + r.bubble.text + '"' : 'Coins: ' + r.coins + 'c · Tile (' + r.x + ', ' + r.y + ')';

      const n = r.needs || { hunger: 75, energy: 80, social: 65, fun: 70 };
      needsEl.innerHTML = [
        ['Hunger', n.hunger],
        ['Energy', n.energy],
        ['Social', n.social],
        ['Fun', n.fun],
      ].map(([label, val]) =>
        '<div class="need-bar"><span>' + label + ' ' + Math.round(val) + '%</span>' +
        '<div class="need-track"><div class="need-fill" style="width:' + Math.max(0, Math.min(100, Math.round(val))) + '%"></div></div></div>'
      ).join('');
      needsEl.hidden = false;
      $('cardMeta').textContent = r.aiOnline ? 'AI brain online' : 'Routine brain · Live DO';

      const btnFollow = document.createElement('button');
      btnFollow.type = 'button';
      btnFollow.className = followId === r.id ? 'active' : '';
      btnFollow.textContent = followId === r.id ? 'Following' : 'Follow';
      btnFollow.onclick = () => {
        followId = followId === r.id ? null : r.id;
        selectItem({ residentId: r.id });
      };
      const btnMsg = document.createElement('button');
      btnMsg.type = 'button';
      btnMsg.textContent = 'Whisper / Talk';
      btnMsg.onclick = () => {
        opt.zen = false;
        opt.showTown = true;
        opt.tab = 'live';
        store.setBool('showTown', true);
        syncPanels();
        syncTabs();
        $('resSelect').value = r.id;
        $('msgInput').focus();
      };
      actsEl.append(btnFollow, btnMsg);
      actsEl.hidden = false;
      card.hidden = false;
    } else {
      const z = s.zone;
      $('cardSw').style.background = z ? z.col : s.type === 'Terrain' ? '#A3DA7E' : '#B9B2A6';
      $('cardSw').className = 'sw' + (z && z.t === 'emp' ? ' sw-dash' : '');
      $('cardKind').textContent = z ? z.type : s.type;
      $('cardName').textContent = z ? z.label : s.name;
      $('cardOwn').textContent = z && z.owner ? z.owner : '';
      $('cardOwn').hidden = !(z && z.owner);
      $('cardUse').textContent = z ? z.use : s.use;
      $('cardMeta').textContent = z
        ? z.w + ' × ' + z.h + ' lots · ' + z.W + ' × ' + z.H + ' tiles · ' + z.count + ' objects'
        : s.tile ? 'tile ' + s.tile[0] + ', ' + s.tile[1] : '';
      card.hidden = false;
    }

    if (viewerApi) viewerApi.markDirty();
    renderTownPanel();
  }

  // --- Durable Object state sync & WebSocket ---
  function syncLiveVis(residents) {
    residents.forEach((r, idx) => {
      const cur = liveVis.get(r.id);
      if (!cur) {
        liveVis.set(r.id, {
          vx: r.x,
          vy: r.y,
          preset: Engine.findPreset(r.name, r.species, idx),
        });
      }
    });
  }

  function renderTownPanel() {
    if (!snapshot) return;
    $('clock').textContent = snapshot.timeStr;

    const selBox = $('resSelect');
    if (!selBox.options.length) {
      for (const r of snapshot.residents) {
        const o = document.createElement('option');
        o.value = r.id;
        o.textContent = r.name + ' (' + r.role + ')';
        selBox.append(o);
      }
    }

    const livePane = $('paneLive');
    livePane.innerHTML = '';
    for (const r of snapshot.residents) {
      const row = document.createElement('div');
      row.className = 'res-row' + (sel && sel.residentId === r.id ? ' selected' : '');
      row.innerHTML =
        '<span class="res-dot" style="background:' + escHtml(r.color || '#f2836b') + '"></span>' +
        '<div class="res-main">' +
          '<div class="res-name">' + escHtml(r.name) + ' <span class="res-role">' + escHtml(r.role) + '</span></div>' +
          '<div class="res-act">' + escHtml(r.activity) + '</div>' +
        '</div>' +
        '<span class="res-coins">' + escHtml(r.coins) + 'c</span>';
      row.onclick = () => {
        $('resSelect').value = r.id;
        if (viewerApi) viewerApi.goResident(r, true);
      };
      livePane.append(row);
    }

    const jPane = $('paneJournal');
    const items = (snapshot.journal || []).slice(-25).reverse();
    jPane.innerHTML = items.length
      ? items.map(j =>
          '<div class="j-item"><span class="j-time">t' + escHtml(j.tick) + '</span><strong>' + escHtml(j.who) + ':</strong> ' + escHtml(j.text) + '</div>'
        ).join('')
      : '<div class="j-item">No events yet.</div>';

    if (sel && sel.residentId) {
      // Refresh live card stats without resetting focus
      const r = snapshot.residents.find(x => x.id === sel.residentId);
      if (r && !$('card').hidden) {
        $('cardOwn').textContent = r.activity;
        $('cardUse').textContent = r.bubble ? '"' + r.bubble.text + '"' : 'Coins: ' + r.coins + 'c · Tile (' + r.x + ', ' + r.y + ')';
      }
    }
  }

  function applySnapshot(snap) {
    snapshot = snap;
    syncLiveVis(snap.residents || []);
    renderTownPanel();
    if (viewerApi) viewerApi.markDirty();
  }

  function connectWs() {
    clearTimeout(wsTimer);
    const dot = $('wsDot');
    dot.className = 'ws-dot';
    dot.title = 'WebSocket connecting…';
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      ws = new WebSocket(proto + '//' + location.host + API + '/ws');
    } catch {
      wsTimer = setTimeout(connectWs, 4000);
      return;
    }
    ws.onopen = () => {
      dot.className = 'ws-dot live';
      dot.title = 'Live WebSocket connected';
    };
    ws.onclose = () => {
      dot.className = 'ws-dot closed';
      dot.title = 'WebSocket disconnected — reconnecting…';
      wsTimer = setTimeout(connectWs, 3500);
    };
    ws.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'snapshot' && msg.snapshot) {
          applySnapshot(msg.snapshot);
        } else if (msg.type === 'diff' && snapshot) {
          snapshot.tick = msg.tick;
          snapshot.day = msg.day;
          snapshot.timeStr = msg.timeStr;
          snapshot.residents = msg.residents;
          snapshot.journal = (snapshot.journal || []).concat(msg.newJournal || []).slice(-40);
          syncLiveVis(snapshot.residents || []);
          renderTownPanel();
          if (viewerApi) viewerApi.markDirty();
        }
      } catch { /* ignore malformed frame */ }
    };
  }

  // REST interactions
  async function postAction(path, body) {
    try {
      await fetch(API + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const res = await fetch(API + '/state');
      if (res.ok) {
        const st = await res.json();
        if (st.snapshot) applySnapshot(st.snapshot);
      }
    } catch { /* ignore */ }
  }

  $('btnTick1').onclick = () => postAction('/tick', { steps: 1 });
  $('btnTick15').onclick = () => postAction('/tick', { steps: 15 });
  $('btnWhisper').onclick = () => {
    const inp = $('msgInput'), text = inp.value.trim();
    if (!text) return;
    postAction('/whisper', { residentId: $('resSelect').value, text });
    inp.value = '';
  };
  $('btnTalk').onclick = () => {
    const inp = $('msgInput'), text = inp.value.trim();
    if (!text) return;
    postAction('/talk', { residentId: $('resSelect').value, text });
    inp.value = '';
  };
  $('btnWish').onclick = () => {
    const inp = $('msgInput'), text = inp.value.trim();
    if (!text) return;
    postAction('/wish', { residentId: $('resSelect').value, text });
    inp.value = '';
  };
  $('msgInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') $('btnWhisper').click();
  });

  boot();
})();
