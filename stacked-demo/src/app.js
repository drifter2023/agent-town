/* Page shell: decode the inlined strips, run the frame loop, and the view controls.
 * Observer only: every control here moves the camera. Nothing changes the town. */
(function () {
  'use strict';
  const D = window.STACK_DATA, Core = window.StackCore;
  const cv = document.getElementById('view'), ctx = cv.getContext('2d');
  const art = document.createElement('canvas'), actx = art.getContext('2d');
  const $ = id => document.getElementById(id);
  const TOWN = Math.PI / 4;                       // the town's own isometric corner
  const st = { theta: TOWN, pitch: D.defaultPitch, zoom: null, spin: false, keys: new Set() };
  let scene = null, view = null, img = null, last = 0;

  function decode(uri) {
    return new Promise((ok, fail) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        ok(g.getImageData(0, 0, im.width, im.height).data);
      };
      im.onerror = () => fail(new Error('could not decode a strip'));
      im.src = uri;
    });
  }

  async function load() {
    const strips = {};
    await Promise.all(Object.entries(D.meta).map(async ([name, meta]) => {
      const [c, n] = await Promise.all([decode(D.images[name].col), decode(D.images[name].nrm)]);
      strips[name] = Core.unpack(meta, c, n);
    }));
    scene = Core.buildScene(D.layout, strips);
    setPitch(st.pitch);
  }

  function setPitch(p) {
    st.pitch = p;
    const P = Core.PITCHES[p];
    view = Core.makeView(scene, { theta: st.theta, squash: P.squash, spacing: P.spacing });
    art.width = view.W; art.height = view.H;
    img = actx.createImageData(view.W, view.H);
    $('p-town').setAttribute('aria-pressed', p === 'town');
    $('p-steep').setAttribute('aria-pressed', p === 'steep');
  }

  // whole device pixels per art pixel; null = fit the window
  function fitZoom() {
    const dpr = window.devicePixelRatio || 1;
    return Math.max(1, Math.floor(Math.min(cv.width / view.W, (cv.height - 60 * dpr) / view.H) * 0.98));
  }
  function zoomBy(k) {
    if (!view) return;
    const z = st.zoom || fitZoom();
    st.zoom = Math.max(1, Math.min(24, z + k));
  }

  function turn(rad) { st.theta = ((st.theta + rad) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); }

  function frame(t) {
    requestAnimationFrame(frame);
    if (!scene) return;
    const dt = Math.min(0.1, last ? (t - last) / 1000 : 0); last = t;
    if (st.spin) turn(-dt * 0.21);
    if (st.keys.has('left')) turn(dt * 1.6);
    if (st.keys.has('right')) turn(-dt * 1.6);
    // the resident's walk is tied to the wall clock, like the town's own time
    Core.placeResident(scene, (Date.now() / 1000) * D.layout.resident.speed);
    Core.setTheta(view, st.theta);
    const out = Core.renderFrame(scene, view);
    new Uint32Array(img.data.buffer).set(out);
    actx.putImageData(img, 0, 0);

    const dpr = window.devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const k = st.zoom || fitZoom();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    const dx = Math.round((w - view.W * k) / 2), dy = Math.round((h - view.H * k) / 2 - 20 * dpr);
    ctx.drawImage(art, 0, 0, view.W, view.H, dx, dy, view.W * k, view.H * k);

    // dial: 0 deg is the town's view; the needle points to the back of the block (north)
    let deg = Math.round(((TOWN - st.theta) * 180 / Math.PI % 360 + 360) % 360);
    if (deg === 360) deg = 0;
    const label = deg + '°';
    if ($('deg').textContent !== label) $('deg').textContent = label;
    const nx = Math.sin(st.theta), ny = -Math.cos(st.theta) * view.sq;
    $('needle').setAttribute('transform', `rotate(${(Math.atan2(nx, -ny) * 180 / Math.PI).toFixed(1)})`);
  }

  // ---- input: drag to turn, wheel or pinch to zoom, keys, buttons
  const ptrs = new Map();
  let pinch0 = 0, zoom0 = 0;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.classList.add('drag');
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = st.zoom || fitZoom(); }
  });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    if (ptrs.size === 1) turn(-(e.clientX - p.x) * Math.PI / 300);
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; st.zoom = Math.max(1, Math.min(24, Math.round(zoom0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch0))); }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!ptrs.size) cv.classList.remove('drag'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let wheel = 0;
  cv.addEventListener('wheel', e => { e.preventDefault(); wheel += e.deltaY; if (Math.abs(wheel) > 60) { zoomBy(wheel < 0 ? 1 : -1); wheel = 0; } }, { passive: false });

  const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (KEYMAP[e.key]) { st.keys.add(KEYMAP[e.key]); e.preventDefault(); return; }
    if (e.key === '+' || e.key === '=') zoomBy(1);
    else if (e.key === '-' || e.key === '_') zoomBy(-1);
    else if (e.key === 'p' || e.key === 'P') { if (scene) setPitch(st.pitch === 'town' ? 'steep' : 'town'); }
    else if (e.key === 'Home' || e.key === '0') { st.theta = TOWN; st.zoom = null; }
  });
  window.addEventListener('keyup', e => { if (KEYMAP[e.key]) st.keys.delete(KEYMAP[e.key]); });
  window.addEventListener('blur', () => st.keys.clear());

  $('left').onclick = () => turn(Math.PI / 12);
  $('right').onclick = () => turn(-Math.PI / 12);
  $('home').onclick = () => { st.theta = TOWN; st.zoom = null; };
  $('spin').onclick = () => { st.spin = !st.spin; $('spin').setAttribute('aria-pressed', st.spin); };
  $('p-town').onclick = () => scene && setPitch('town');
  $('p-steep').onclick = () => scene && setPitch('steep');
  $('in').onclick = () => zoomBy(1);
  $('out').onclick = () => zoomBy(-1);

  requestAnimationFrame(frame);
  load().catch(err => {
    const p = $('about'); p.textContent = 'The block could not be drawn: ' + err.message; p.className = 'err';
    console.error(err);
  });
})();
