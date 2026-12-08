/* Stack Town browser view adapter.
 *
 * Wraps StackTown.Renderer + ModelBank + Kinds for canvas blitting, orbit/pan/zoom/pitch,
 * resident heading & walk cycle, 3D picking, projected overlays, and minimap frustum.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});

function StackView(opts) {
  this.W = opts.W;
  this.keyOf = opts.keyOf;
  this.bank = new ST.ModelBank(ST.MODELS || {});
  this.kinds = new ST.Kinds();
  this.renderer = new ST.Renderer({
    W: opts.W,
    bank: this.bank,
    kinds: this.kinds,
    keyOf: opts.keyOf,
    sky: opts.sky || '#BFD9E6',
    pmin: opts.pmin || 2,
  });
  this.bufCv = document.createElement('canvas');
  this.bufCtx = this.bufCv.getContext('2d');
  this.imgData = null;
  this.cam = {
    cx: opts.W.COLS / 2,
    cy: opts.W.ROWS / 2,
    cz: 0,
    yaw: Math.PI / 4,      // 45 deg = Kamakura's isometric corner
    zoom: 1.8,             // device px per world voxel
    pitch: 'town',
  };
  this.rotAnim = null;
  this.resState = new Map(); // id -> { phi, dist, x, y }
}

StackView.prototype.registerResidents = function (residents, findPreset) {
  residents.forEach((r, i) => {
    const preset = findPreset(r.name, r.species, i);
    this.kinds.registerResident(r.id, preset);
  });
};

StackView.prototype.groundZ = function (tx, ty) {
  const W = this.W;
  const x = Math.max(0, Math.min(W.COLS - 0.01, tx));
  const y = Math.max(0, Math.min(W.ROWS - 0.01, ty));
  return (W.elev ? W.elev(x, y) : 0) * ST.HK;
};

StackView.prototype.setCenter = function (tx, ty) {
  this.cam.cx = Math.max(0, Math.min(this.W.COLS, tx));
  this.cam.cy = Math.max(0, Math.min(this.W.ROWS, ty));
  this.cam.cz = this.groundZ(this.cam.cx, this.cam.cy);
};

// Convert 2D app zoom (cam.z) to 3D device px per voxel so framing matches across 2D <-> 3D
StackView.prototype.zoomFrom2D = function (z2d, dpr) {
  return z2d * (dpr || 1) * (64 / (ST.V * Math.SQRT2));
};

StackView.prototype.panScreen = function (dxCss, dyCss, dpr) {
  const b = this.renderer.b;
  if (!b) return;
  const k = (dpr || 1) / (b.P * b.vs * ST.V);
  const dRX = -dxCss * k;
  const dRY = -dyCss * k / b.sq;
  const dtx = dRX * b.c + dRY * b.s;
  const dty = -dRX * b.s + dRY * b.c;
  this.setCenter(this.cam.cx + dtx, this.cam.cy + dty);
};

StackView.prototype.rotateBy = function (dYaw, animate) {
  if (!animate) {
    this.rotAnim = null;
    this.cam.yaw += dYaw;
    return;
  }
  const from = this.cam.yaw;
  const to = (this.rotAnim ? this.rotAnim.to : from) + dYaw;
  const t0 = performance.now(), dur = 220;
  this.rotAnim = {
    to,
    step: now => {
      const f = Math.min(1, (now - t0) / dur);
      const e = f * f * (3 - 2 * f);
      this.cam.yaw = from + (to - from) * e;
      if (f >= 1) this.rotAnim = null;
    },
  };
};

StackView.prototype.resetYaw = function (animate) {
  const target = Math.PI / 4;
  let diff = ((target - this.cam.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  this.rotateBy(diff, animate);
};

StackView.prototype.togglePitch = function () {
  this.cam.pitch = this.cam.pitch === 'town' ? 'steep' : 'town';
  return this.cam.pitch;
};

StackView.prototype.tick = function (now) {
  if (this.rotAnim) this.rotAnim.step(now);
};

StackView.prototype.buildDyn = function (residents, seen, hiddenFn, now) {
  const dyn = [];
  for (const r of residents) {
    const v = seen.get(r.id);
    if (!v || hiddenFn(r, v)) continue;
    let rs = this.resState.get(r.id);
    if (!rs) {
      rs = { x: v.x, y: v.y, phi: 0, dist: 0 };
      this.resState.set(r.id, rs);
    }
    const dx = v.x - rs.x, dy = v.y - rs.y, step = Math.hypot(dx, dy);
    if (step > 0.002 && step < 5) {
      rs.phi = Math.atan2(-dx, dy);
      rs.dist += step;
    }
    rs.x = v.x; rs.y = v.y;
    const walking = !!(v.way && v.way.length);
    const frame = walking ? (Math.floor(rs.dist * 3.2 + now * 0.004) & 3) : 0;
    const x = v.x + 0.5, y = v.y + 0.5;
    dyn.push({
      id: r.id,
      r,
      v,
      key: r.id,
      mid: 'r:' + r.id,
      x,
      y,
      z: this.groundZ(x, y),
      phi: rs.phi,
      frame,
    });
  }
  return dyn;
};

StackView.prototype.render = function (ctx, cw, ch, dpr, dyn, hoverTarget, offXCss, offYCss) {
  // Adjust camera centre by panel inset offset so the focal point lands in the visible map area
  const cam = this.cam;
  const effCam = { cx: cam.cx, cy: cam.cy, cz: cam.cz, yaw: cam.yaw, zoom: cam.zoom, pitch: cam.pitch };
  const b = this.renderer.setCamera(effCam, cw, ch);
  if (offXCss || offYCss) {
    // Shift camera in world space so (cam.cx, cam.cy) appears shifted by (offXCss, offYCss)
    const k = dpr / (b.P * b.vs * ST.V);
    const dRX = -offXCss * k, dRY = -offYCss * k / b.sq;
    effCam.cx = cam.cx + dRX * b.c + dRY * b.s;
    effCam.cy = cam.cy - dRX * b.s + dRY * b.c;
    effCam.cz = cam.cz;
    this.renderer.setCamera(effCam, cw, ch);
  }
  const buf = this.renderer.b;
  const fb = this.renderer.frame(dyn, hoverTarget);

  if (this.bufCv.width !== buf.BW || this.bufCv.height !== buf.BH) {
    this.bufCv.width = buf.BW;
    this.bufCv.height = buf.BH;
    this.imgData = this.bufCtx.createImageData(buf.BW, buf.BH);
  }
  new Uint32Array(this.imgData.data.buffer).set(fb);
  this.bufCtx.putImageData(this.imgData, 0, 0);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const dx = Math.round((0 - buf.camX) * buf.P + buf.CW / 2);
  const dy = Math.round((0 - buf.camY) * buf.P + buf.CH / 2);
  ctx.drawImage(this.bufCv, dx, dy, Math.round(buf.BW * buf.P), Math.round(buf.BH * buf.P));
  this.lastDyn = dyn;
  return buf;
};

StackView.prototype.projectCss = function (tx, ty, tzVoxels, dpr) {
  const p = this.renderer.project(tx, ty, tzVoxels);
  return [p[0] / dpr, p[1] / dpr, p[2]];
};

StackView.prototype.unprojectTile = function (pxCss, pyCss, dpr, zVoxels) {
  return this.renderer.unproject(pxCss * dpr, pyCss * dpr, zVoxels == null ? this.cam.cz : zVoxels);
};

StackView.prototype.pickCss = function (pxCss, pyCss, dpr) {
  const hit = this.renderer.pick(pxCss * dpr, pyCss * dpr, 2);
  if (!hit) return null;
  if (hit.dyn != null && this.lastDyn && this.lastDyn[hit.dyn]) {
    return { resident: this.lastDyn[hit.dyn].id, dynIndex: hit.dyn };
  }
  if (hit.inst) return { object: hit.inst.o, instId: hit.inst.id };
  return null;
};

ST.StackView = StackView;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
