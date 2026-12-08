/* Sprite-stack block renderer. Pure functions, no DOM: the page and test/render.js both use it.
 *
 * Every piece (ground slab, buildings, trees, the resident) is a strip of top-down slices. Each
 * frame draws every slice of every piece into one 1x art-pixel buffer by inverse mapping
 * (screen pixel -> world -> slice pixel, nearest, symmetric centres), with a per-pixel depth test,
 * so pieces never need sorting and a resident behind a building is hidden pixel by pixel.
 * One ink outline is traced over the finished buffer, never per slice, then the page scales the
 * buffer up by a whole number.
 *
 * World: x right, y toward the road (front), z up, 1 unit = 1 voxel = 1 art pixel.
 * Camera: `theta` turns the block; theta = 45deg is the town's own isometric corner.
 * Screen: sx = RX, sy = RY * squash - Z * spacing, where (RX, RY) is the ground point turned by theta.
 */
(function (root) {
  'use strict';

  const INK = 0xFF452F3B;                // #3B2F45 as little-endian ABGR
  const SUN = { x: -0.6, y: 0.8 };       // toward the sun, on the ground (front-left, like kitcore's lit L face)
  const SHADOW_LEN = 0.5;                // shadow length per unit of height
  const SHADOW_RGB = [40, 30, 60], SHADOW_A = 0.26; // kitcore shadow(): rgba(40,30,60,.22)

  const PITCHES = {
    town: { squash: 0.5, spacing: Math.sqrt(3) / 2, label: '2:1 town' },     // TW 64 x TH 32, 30 deg
    steep: { squash: 0.7, spacing: Math.sqrt(1 - 0.49), label: 'Steep' },     // 44.4 deg
  };

  // ---------------------------------------------------------------- strips
  // meta: {w, l, n, frames}; rgba/nrm: Uint8(Clamped)Array of the strip image (w*n*frames x l)
  function unpack(meta, rgba, nrm) {
    const { w, l, n } = meta, frames = meta.frames || 1, SW = w * n * frames;
    if (rgba.length !== SW * l * 4) throw new Error('strip size does not match its slice count');
    const out = [];
    for (let f = 0; f < frames; f++) {
      const N = w * l * n, col = new Uint32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
      for (let z = 0; z < n; z++) for (let y = 0; y < l; y++) for (let x = 0; x < w; x++) {
        const s = (y * SW + (f * n + z) * w + x) * 4, i = (z * l + y) * w + x;
        if (rgba[s + 3] < 128) continue;
        col[i] = ((255 << 24) | (rgba[s + 2] << 16) | (rgba[s + 1] << 8) | rgba[s]) >>> 0;
        nx[i] = nrm[s] / 127.5 - 1; ny[i] = nrm[s + 1] / 127.5 - 1; nz[i] = nrm[s + 2] / 127.5 - 1;
      }
      out.push({ w, l, n, col, nx, ny, nz });
    }
    return out;
  }

  // Light a frame for a heading phi (world-locked sun, so faces keep their light as the block turns).
  // Flat colours are kitcore's lit colours: tops 1.0, the sunny front wall ~.98, the far side ~.81
  // (kitcore draws its right face at shade .84).
  function light(fr, phi, out) {
    const c = Math.cos(phi), s = Math.sin(phi), N = fr.col.length;
    out = out || new Uint32Array(N);
    for (let i = 0; i < N; i++) {
      const v = fr.col[i];
      if (!v) { out[i] = 0; continue; }
      const wx = fr.nx[i] * c - fr.ny[i] * s, wy = fr.nx[i] * s + fr.ny[i] * c;
      let k = 0.88 + 0.12 * fr.nz[i] + 0.12 * (wx * SUN.x + wy * SUN.y);
      k = k < 0.6 ? 0.6 : k > 1.06 ? 1.06 : k;
      const r = Math.min(255, (v & 255) * k), g = Math.min(255, ((v >>> 8) & 255) * k), b = Math.min(255, ((v >>> 16) & 255) * k);
      out[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
    return out;
  }

  function darken(v) {
    const t = SHADOW_A, r = (v & 255) * (1 - t) + SHADOW_RGB[0] * t, g = ((v >>> 8) & 255) * (1 - t) + SHADOW_RGB[1] * t, b = ((v >>> 16) & 255) * (1 - t) + SHADOW_RGB[2] * t;
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  // ---------------------------------------------------------------- scene
  // strips: {name: [frames...]} from unpack(); layout: layout.json
  function buildScene(layout, strips) {
    const G = strips.ground[0], base = layout.ground.slab + 1;   // objects stand on the top slice
    const ground = { name: 'ground', id: 1, fr: G, cx: (G.w - 1) / 2, cy: (G.l - 1) / 2, z0: 0, phi: 0 };
    ground.lit = light(G, 0);
    const statics = layout.objects.map((o, i) => {
      const fr = strips[o.stack][0];
      const inst = { name: o.id, id: 2 + i, fr, cx: o.x + (fr.w - 1) / 2, cy: o.y + (fr.l - 1) / 2, z0: base, phi: 0 };
      inst.lit = light(fr, 0);
      return inst;
    });
    const R = layout.resident, rf = strips[R.stack];
    const resident = { name: R.id, id: 2 + statics.length, frames: rf, fr: rf[0], cx: 0, cy: 0, z0: base, phi: 0, frame: 0, lit: new Uint32Array(rf[0].col.length), litKey: '' };
    resident.voxels = rf.map(voxelList);
    // static shadows, baked into the ground's top slice
    const top = (G.n - 1) * G.w * G.l;
    const mask = new Uint8Array(G.w * G.l);
    statics.forEach(o => stampShadow(mask, G, voxelList(o.fr), o.cx, o.cy, 0));
    for (let i = 0; i < mask.length; i++) if (mask[i]) ground.lit[top + i] = darken(ground.lit[top + i]);
    const maxZ = Math.max(G.n, ...statics.map(o => o.z0 + o.fr.n), resident.z0 + rf[0].n);
    return { layout, ground, statics, resident, maxZ, groundTop: top, rmask: new Uint8Array(G.w * G.l), rcells: [] };
  }

  // solid voxels as [dx, dy, z] relative to the slice centre
  function voxelList(fr) {
    const out = [], hw = (fr.w - 1) / 2, hl = (fr.l - 1) / 2;
    for (let z = 0; z < fr.n; z++) for (let y = 0; y < fr.l; y++) for (let x = 0; x < fr.w; x++) {
      if (fr.col[(z * fr.l + y) * fr.w + x]) out.push(x - hw, y - hl, z);
    }
    return out;
  }

  // project voxels away from the sun onto the ground grid
  function stampShadow(mask, G, vox, cx, cy, phi, cells) {
    const c = Math.cos(phi), s = Math.sin(phi), sx = -SUN.x * SHADOW_LEN, sy = -SUN.y * SHADOW_LEN;
    for (let i = 0; i < vox.length; i += 3) {
      const dx = vox[i], dy = vox[i + 1], z = vox[i + 2] + 0.5;
      const X = Math.round(cx + dx * c - dy * s + sx * z), Y = Math.round(cy + dx * s + dy * c + sy * z);
      if (X < 0 || Y < 0 || X >= G.w || Y >= G.l) continue;
      const k = Y * G.w + X;
      if (!mask[k]) { mask[k] = 1; if (cells) cells.push(k); }
    }
  }

  // ---------------------------------------------------------------- the resident's walk
  // A rounded rectangle, the same one make_stacks.py paints as the garden path.
  function loopPath(lp) {
    const { x0, x1, y0, y1, r } = lp, Lx = x1 - x0 - 2 * r, Ly = y1 - y0 - 2 * r, A = Math.PI / 2 * r;
    const segs = [
      { len: Lx, p: [x0 + r, y1], d: [1, 0] }, { len: A, c: [x1 - r, y1 - r], a: Math.PI / 2 },
      { len: Ly, p: [x1, y1 - r], d: [0, -1] }, { len: A, c: [x1 - r, y0 + r], a: 0 },
      { len: Lx, p: [x1 - r, y0], d: [-1, 0] }, { len: A, c: [x0 + r, y0 + r], a: -Math.PI / 2 },
      { len: Ly, p: [x0, y0 + r], d: [0, 1] }, { len: A, c: [x0 + r, y1 - r], a: -Math.PI },
    ];
    const total = segs.reduce((t, s) => t + s.len, 0);
    return {
      total,
      at(dist) {
        let s = ((dist % total) + total) % total;
        for (const g of segs) {
          if (s <= g.len) {
            if (g.d) return { x: g.p[0] + g.d[0] * s, y: g.p[1] + g.d[1] * s, tx: g.d[0], ty: g.d[1] };
            const a = g.a - s / r;
            return { x: g.c[0] + r * Math.cos(a), y: g.c[1] + r * Math.sin(a), tx: Math.sin(a), ty: -Math.cos(a) };
          }
          s -= g.len;
        }
        return this.at(0);
      },
    };
  }

  // place the resident `dist` voxels along the loop; front (+y in its strip) faces the way it walks
  function placeResident(scene, dist) {
    const R = scene.resident, L = scene.layout.resident;
    scene.path = scene.path || loopPath(scene.layout.loop);
    const p = scene.path.at(dist);
    R.cx = p.x; R.cy = p.y;
    R.phi = Math.atan2(-p.tx, p.ty);                  // = atan2(vy, vx) - PI/2 (skill, Heading)
    R.frame = Math.floor(dist / L.stride) % R.frames.length;
    R.fr = R.frames[R.frame];
    const key = R.frame + ':' + R.phi.toFixed(3);
    if (key !== R.litKey) { light(R.fr, R.phi, R.lit); R.litKey = key; }
    // its shadow on the ground grid
    const m = scene.rmask; scene.rcells.forEach(k => { m[k] = 0; }); scene.rcells.length = 0;
    stampShadow(m, scene.ground.fr, R.voxels[R.frame], R.cx, R.cy, R.phi, scene.rcells);
  }

  // ---------------------------------------------------------------- view and buffers
  function makeView(scene, cam) {
    const G = scene.ground.fr, sq = cam.squash, sp = cam.spacing;
    const rad = Math.hypot(G.w, G.l) / 2 + 2;         // turn-invariant, so the buffer never resizes mid-drag
    const pad = 3;
    const W = Math.ceil(2 * rad) + 2 * pad, H = Math.ceil(2 * rad * sq + scene.maxZ * sp) + 2 * pad;
    const N = W * H;
    return {
      W, H, sq, sp, theta: cam.theta, c: Math.cos(cam.theta), s: Math.sin(cam.theta),
      Cx: scene.ground.cx, Cy: scene.ground.cy,
      OX: Math.round(W / 2), OY: Math.round(pad + scene.maxZ * sp + rad * sq),
      col: new Uint32Array(N), dep: new Float32Array(N), id: new Uint8Array(N), gix: new Int32Array(N),
      sCol: new Uint32Array(N), sDep: new Float32Array(N), sId: new Uint8Array(N), sGix: new Int32Array(N),
      out: new Uint32Array(N), staticKey: '',
    };
  }

  function setTheta(v, theta) { v.theta = theta; v.c = Math.cos(theta); v.s = Math.sin(theta); }

  function clear(v) { v.col.fill(0); v.dep.fill(-Infinity); v.id.fill(0); v.gix.fill(-1); }

  // Draw one piece. Depth = distance toward the camera along the view ray (bigger is nearer).
  function drawInst(v, inst, groundTop) {
    const fr = inst.fr, lit = inst.lit, w = fr.w, l = fr.l, hw = (w - 1) / 2, hl = (l - 1) / 2;
    const cp = Math.cos(inst.phi), sp_ = Math.sin(inst.phi), c = v.c, s = v.s, SQ = v.sq, SP = v.sp;
    const K = SP * SP / SQ + SQ, DY = SP / SQ;
    // offsets of the piece centre from the world centre, in turned coordinates
    const ox = inst.cx - v.Cx, oy = inst.cy - v.Cy;
    const pRX = ox * c - oy * s, pRY = ox * s + oy * c;
    const rh = Math.hypot(w, l) / 2 + 1;              // bounding circle of a slice
    // d(local)/d(RX), d(local)/d(RY): world = R(-theta)(RX, RY); local = R(-phi)(world)
    const dXdRX = c, dYdRX = -s, dXdRY = s, dYdRY = c;
    const lxRX = dXdRX * cp + dYdRX * sp_, lyRX = -dXdRX * sp_ + dYdRX * cp;
    const lxRY = dXdRY * cp + dYdRY * sp_, lyRY = -dXdRY * sp_ + dYdRY * cp;
    const W = v.W, H = v.H, col = v.col, dep = v.dep, id = v.id, gix = v.gix, me = inst.id;
    for (let z = 0; z < fr.n; z++) {
      const Z = inst.z0 + z, zo = z * l * w, isTop = groundTop >= 0 && z === fr.n - 1;
      const sx0 = v.OX + pRX, sy0 = v.OY + pRY * SQ - Z * SP;   // screen of the slice centre
      const xa = Math.max(0, Math.floor(sx0 - rh)), xb = Math.min(W - 1, Math.ceil(sx0 + rh));
      const ya = Math.max(0, Math.floor(sy0 - rh * SQ)), yb = Math.min(H - 1, Math.ceil(sy0 + rh * SQ));
      for (let py = ya; py <= yb; py++) {
        const dRY = (py - sy0) / SQ, depth = (py - v.OY) * DY + Z * K, row = py * W;
        let dRX = xa - sx0;
        let lx = dRX * lxRX + dRY * lxRY + hw, ly = dRX * lyRX + dRY * lyRY + hl;
        for (let px = xa; px <= xb; px++, lx += lxRX, ly += lyRX) {
          const ix = Math.floor(lx + 0.5), iy = Math.floor(ly + 0.5);
          if (ix < 0 || iy < 0 || ix >= w || iy >= l) continue;
          const vi = zo + iy * w + ix, val = lit[vi];
          if (!val) continue;
          const p = row + px;
          if (depth <= dep[p]) continue;
          dep[p] = depth; col[p] = val; id[p] = me; gix[p] = isTop ? iy * w + ix : -1;
        }
      }
    }
  }

  // Static pieces (ground, buildings, trees) only change when the camera does: draw them once.
  function renderStatic(scene, v) {
    clear(v);
    drawInst(v, scene.ground, 0);
    scene.statics.forEach(o => drawInst(v, o, -1));
    v.sCol.set(v.col); v.sDep.set(v.dep); v.sId.set(v.id); v.sGix.set(v.gix);
  }

  // One frame: cached statics + the resident and its shadow, then the ink outline.
  function renderFrame(scene, v, opts) {
    const key = v.theta + '|' + v.sq;
    if (v.staticKey !== key) { renderStatic(scene, v); v.staticKey = key; }
    v.col.set(v.sCol); v.dep.set(v.sDep); v.id.set(v.sId); v.gix.set(v.sGix);
    const m = scene.rmask, col = v.col, gix = v.gix;
    if (scene.rcells.length) for (let p = 0; p < col.length; p++) { const g = gix[p]; if (g >= 0 && m[g]) col[p] = darken(col[p]); }
    if (!opts || opts.resident !== false) drawInst(v, scene.resident, -1);
    outline(v, opts && opts.crease);
    return v.out;
  }

  // Ink where a nearer piece starts: silhouettes and contact lines; the farther pixel takes the ink.
  // Inside one piece there is no ink (slices land on whole rows, so a plain wall already steps 1 or
  // 2 slices per row and any depth threshold stripes it); the strips carry their own edge colours.
  // `crease` (depth units) turns inner creases back on for experiments.
  function outline(v, crease) {
    const W = v.W, H = v.H, col = v.col, dep = v.dep, id = v.id, out = v.out, T = crease || Infinity;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x, a = id[p];
      let ink = false;
      for (let k = 0; k < 4 && !ink; k++) {
        const qx = k === 0 ? x - 1 : k === 1 ? x + 1 : x, qy = k === 2 ? y - 1 : k === 3 ? y + 1 : y;
        if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
        const q = qy * W + qx, b = id[q];
        if (!b) continue;
        if (!a) ink = true;
        else if (b !== a ? dep[q] > dep[p] + 0.05 : dep[q] > dep[p] + T) ink = true;
      }
      out[p] = ink ? INK : col[p];
    }
  }

  const api = { unpack, light, buildScene, makeView, setTheta, renderFrame, placeResident, loopPath, PITCHES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StackCore = api;
})(typeof self !== 'undefined' ? self : this);
