/* Stack Town through a cat's eyes: a first-person WebGL2 renderer for the same town as stack-core.js.
 *
 * stack-core.js bakes each model into flat sprites for one fixed tilt, which cannot give a perspective view. Here the
 * same voxel models become meshes and the same painted ground becomes textures:
 *
 *   ground   the height field, two quads per tile side, one draw per 16x16-tile chunk. A coarse texture covers the
 *            whole map; chunks near the cat get a 16-texel-per-tile one, painted a few tiles per frame.
 *   objects  one mesh per model and detail level (whole voxels, 2x and 4x blocks), drawn instanced. Meshes are made
 *            when first needed, nearest first, within a few ms per frame.
 *   finish   colour and depth go to a buffer, then one pass draws the sky and the ink outline the town always has.
 *
 * Units: voxels (V per tile), x east, y south, z up, as in stack-walk.js.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});
const { V, SUN, CAT, abgr } = ST;

const CHUNK = 16, NEAR = 0.8, FAR = 5000, TAN = Math.tan(33 * Math.PI / 180); // half of the vertical field of view
const VIEW = 110 * V;                                     // objects end here, well into the haze
const FINE = 34 * V, FINE_T = 16, COARSE_T = 4, FINE_MAX = 40;
const LAMPS = 8;
const LOD = [15 * V, 36 * V];                             // whole voxels up to here, 2x blocks up to there, then 4x

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uR, uU, uF; uniform vec4 uLens;              // camera axes; 1/(tan*aspect), 1/tan, depth scale, depth offset
uniform float uNight, uTime; uniform vec3 uHaze, uTint;
uniform vec4 uLamp[${LAMPS}];
vec4 toClip(vec3 p) { float z = dot(p, uF); return vec4(dot(p, uR) * uLens.x, dot(p, uU) * uLens.y, z * uLens.z + uLens.w, z); }
vec3 finish(vec3 c, vec3 p, float self) {                 // daylight, lamps and haze; p is relative to the eye
  vec3 light = uTint;
  if (uNight > 0.01) for (int i = 0; i < ${LAMPS}; i++) { float d = length(uLamp[i].xyz - p) / 62.0; light += vec3(1.0, 0.74, 0.4) * (uLamp[i].w * uNight * max(0.0, 1.0 - d) * max(0.0, 1.0 - d)); }
  vec3 lit = c * mix(min(light, vec3(1.25)), vec3(1.0), self);
  float d = length(p), h = 1.0 - exp(-pow(d / ${(78 * V).toFixed(1)}, 2.2));
  return mix(lit, uHaze, h);
}`;
const GROUND_VS = COMMON + `
layout(location=0) in vec3 aPos; uniform vec3 uEye; uniform vec4 uRect; out vec3 vP; out vec2 vT; out vec2 vW;
void main() { vP = aPos - uEye; vW = aPos.xy; vT = (aPos.xy - uRect.xy) / uRect.zw; gl_Position = toClip(vP); }`;
const GROUND_FS = COMMON + `
in vec3 vP; in vec2 vT; in vec2 vW; uniform sampler2D uTex; uniform float uSea; uniform vec4 uFeet[12]; out vec4 o;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  vec4 t = uSea > 0.5 ? vec4(0.247, 0.565, 0.824, 0.0) : texture(uTex, vT); vec3 c = t.rgb;
  float far = length(vP), wet = 1.0 - t.a;
  if (wet > 0.5 && far < 900.0) {                         // small square glints that come and go
    vec2 q = floor(vW / vec2(5.0, 2.0)); float g = sin(uTime * 1.3 + h2(q) * 40.0);
    c += 0.13 * step(0.93, g) * (1.0 - far / 900.0); c *= 1.0 + 0.03 * sin(uTime * 0.9 + vW.y * 0.09 + vW.x * 0.03);
  }
  for (int i = 0; i < 12; i++) if (uFeet[i].w > 0.0) { vec3 d = vP - uFeet[i].xyz; if (abs(d.z) < 6.0 && length(d.xy) < uFeet[i].w) c *= 0.74; }
  o = vec4(finish(c, vP, 0.0), 1.0);
}`;
const OBJ_VS = COMMON + `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aCol; layout(location=2) in vec4 aAt;
uniform vec3 uMid; uniform float uScale, uGlow; out vec3 vP; out vec4 vC; out float vK;
void main() {
  vec3 l = (aPos.xyz / ${ST.MESH_FIX}.0 - uMid) * uScale; float c = cos(aAt.w), s = sin(aAt.w);
  vP = aAt.xyz + vec3(l.x * c - l.y * s, l.x * s + l.y * c, l.z);
  int side = int(aPos.w + 0.5); vec3 n = vec3(0.0); n[side / 2] = side % 2 == 1 ? 1.0 : -1.0; n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  vK = (0.86 + 0.17 * n.z + 0.15 * dot(n.xy, vec2(${SUN.x}, ${SUN.y}))) * mix(0.84, 1.0, clamp(l.z / 9.0, 0.0, 1.0));
  vC = vec4(aCol.rgb, max(aCol.a, uGlow * step(0.72, aCol.r) * step(0.6, aCol.g))); gl_Position = toClip(vP);
}`;
const OBJ_FS = COMMON + `
in vec3 vP; in vec4 vC; in float vK; out vec4 o;
void main() { float self = vC.a * uNight; o = vec4(finish(mix(vC.rgb * vK, vec3(1.0, 0.82, 0.48), self * 0.85), vP, self), 1.0); }`;
const POST_VS = `#version 300 es
out vec2 vN; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vN = p * 2.0 - 1.0; gl_Position = vec4(vN, 0.0, 1.0); }`;
const POST_FS = COMMON + `
in vec2 vN; uniform sampler2D uCol, uDep; uniform vec3 uZen; uniform vec2 uEyeXY, uInv; out vec4 o;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float near(ivec2 p) { return uInv.x - texelFetch(uDep, clamp(p, ivec2(0), textureSize(uDep, 0) - 1), 0).r * uInv.y; }   // 1 / distance
vec3 sky() {
  vec3 d = normalize(uF + uR * vN.x / uLens.x + uU * vN.y / uLens.y);
  vec3 c = mix(uHaze, uZen, smoothstep(0.0, 0.55, d.z));
  if (d.z > 0.02) {
    vec2 q = d.xy / d.z;
    vec2 cell = floor(q * 9.0 + uEyeXY * 0.0016 + uTime * 0.02);
    float n = n2(cell * 0.16) * 0.65 + n2(cell * 0.43 + 7.0) * 0.35;
    c = mix(c, mix(vec3(1.0), uHaze, 0.25) * mix(vec3(1.0), uTint, 0.8), step(0.6, n) * 0.8 * smoothstep(0.05, 0.25, d.z));
    vec2 st = floor(vec2(atan(d.y, d.x) * 90.0, d.z * 110.0)); if (uNight > 0.3 && n < 0.6) c += step(0.992, h2(st)) * uNight * 0.75;
  }
  return c;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float raw = texelFetch(uDep, p, 0).r, c = near(p); bool isSky = raw >= 1.0;
  vec3 col = isSky ? sky() : texelFetch(uCol, p, 0).rgb;
  // 1/distance is linear across any flat surface on screen, so what is left after a second difference is an edge
  float l = near(p - ivec2(1, 0)), r = near(p + ivec2(1, 0)), u = near(p + ivec2(0, 1)), d = near(p - ivec2(0, 1)), top = max(max(l, r), max(u, d));
  float bend = max(l + r - 2.0 * c, u + d - 2.0 * c), ink = step(0.14 * c + 0.00006, bend) * step(c, top);
  ink *= 1.0 - smoothstep(${(26 * V).toFixed(1)}, ${(70 * V).toFixed(1)}, 1.0 / max(top, 1e-5));
  o = vec4(mix(col, vec3(0.231, 0.184, 0.271) * mix(1.0, 0.5, uNight), ink * 0.85), 1.0);
}`;

const SKY = [ // hour, haze at the horizon, sky overhead, colour of the light
  [0, '#27305C', '#0E1433', '#6570A8'], [4.8, '#2E3664', '#131A3E', '#6772A8'], [6, '#F0B79A', '#7C93CC', '#D9BFC4'], [7.6, '#D2E6EE', '#78B4E4', '#FFFAF0'],
  [16.5, '#CFE5EC', '#70AEE2', '#FFFDF6'], [18.3, '#F5B784', '#7D83BE', '#F3C8A8'], [20, '#3C3F70', '#1A2149', '#757CAE'], [24, '#27305C', '#0E1433', '#6570A8'],
];
const rgb = h => ST.rgbOf(abgr(h)).map(v => v / 255);
function skyAt(hour) {
  let i = 1; while (i < SKY.length - 1 && SKY[i][0] < hour) i++;
  const a = SKY[i - 1], b = SKY[i], t = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map(k => { const p = rgb(a[k]), q = rgb(b[k]); return p.map((v, j) => v + (q[j] - v) * t); });
}

// window panes glow at night
const PANES = new Set(['#BFE3F5', '#EAF7FC', '#FFF6E0'].map(c => abgr(c)));
const paneGlow = c => (PANES.has(c) ? 255 : 0);
const isLamp = key => /^k:(lamp|toro)/.test(key);

function CatView(renderer) {
  this.r = renderer; this.space = new ST.VoxelSpace(renderer); this.body = new ST.CatBody(this.space);
  this.cv = document.createElement('canvas');
  this.meshes = new Map(); this.fine = new Map(); this.want = []; this.quads = 0; this.stats = {};
  this.inst = new Float32Array(4 * 4096);
  this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
  this.cv.addEventListener('webglcontextrestored', () => { try { this.init(); } catch (err) { console.error(err); } });
  this.ok = false;
  const gl = this.gl = this.cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser has no WebGL2');
  this.init();
}
const P = CatView.prototype;

P.init = function () {
  const gl = this.gl;
  this.meshes.clear(); this.fine.clear(); this.quads = 0; this.fbo = null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  this.pGround = program(GROUND_VS, GROUND_FS); this.pObj = program(OBJ_VS, OBJ_FS); this.pPost = program(POST_VS, POST_FS);
  this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  this.ibo = gl.createBuffer(); this.ibuf = gl.createBuffer(); this.noVao = gl.createVertexArray();
  this.buildGround();
  this.paws = this.upload(ST.meshVolume(pawVolume()), pawVolume());
  this.ok = true;
};

// ---------------------------------------------------------------- ground
P.buildGround = function () {
  const gl = this.gl, G = this.r.ground, C = G.C, R = G.R, SUB = 2;
  this.chunks = [];
  const n = CHUNK * SUB, idx = new Uint16Array(n * n * 6); let k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.set([a, a + 1, a + n + 2, a, a + n + 2, a + n + 1], k); k += 6; }
  const ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const strip = (data, elements) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); if (elements) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); return vao; };
  for (let cy = 0; cy < Math.ceil(R / CHUNK); cy++) for (let cx = 0; cx < Math.ceil(C / CHUNK); cx++) {
    const pos = new Float32Array((n + 1) * (n + 1) * 3); let p = 0, lo = 1e9, hi = -1e9;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = Math.min(C, cx * CHUNK + i / SUB), y = Math.min(R, cy * CHUNK + j / SUB), z = G.heightAt(x, y);
      pos[p++] = x * V; pos[p++] = y * V; pos[p++] = z; if (z < lo) lo = z; if (z > hi) hi = z;
    }
    const S = CHUNK * V;
    this.chunks.push({ cx, cy, vao: strip(pos, true), n: idx.length, mid: [(cx + 0.5) * S, (cy + 0.5) * S, (lo + hi) / 2], rad: Math.hypot(S / 2, S / 2, (hi - lo) / 2) });
  }
  const F = 5200, X = C * V, Y = R * V; // open sea all round, up to the edge of the map
  const box = (x0, y0, x1, y1) => [x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0];
  this.sea = strip(new Float32Array([...box(-F, -F, X + F, 0), ...box(-F, Y, X + F, Y + F), ...box(-F, 0, 0, Y), ...box(X, 0, X + F, Y)]), false);
  const data = new Uint32Array(C * COARSE_T * R * COARSE_T);
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) this.paintTile(data, C * COARSE_T, x, y, x, y, COARSE_T);
  this.coarse = this.texture(data, C * COARSE_T, R * COARSE_T);
};
/** Paint map tile (x, y) at tile position (ox, oy) of a texture that is `stride` texels wide. Alpha 0 marks water. */
P.paintTile = function (out, stride, ox, oy, x, y, T) {
  const G = this.r.ground, i = y * G.C + x, kind = G.kn[G.g[i]], base = G.base[i], keep = G.W.WATERK.has(G.g[i]) ? 0xFFFFFF : 0xFFFFFFFF;
  for (let v = 0; v < T; v++) for (let u = 0; u < T; u++) {
    const fu = (u + 0.5) / T, fv = (v + 0.5) / T;
    let c = ST.paintGround(G, kind, i, x, y, fu, fv, T, base);
    const s = G.shadow && G.shadow(x + fu, y + fv); if (s) c = ST.shadeDark(c, s);
    out[(oy * T + v) * stride + ox * T + u] = (c & keep) >>> 0;
  }
};
P.texture = function (data, w, h) {
  const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer)); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return t;
};
/** Paint sharp ground near the cat, nearest chunk first, until `until`. */
P.paintNear = function (until) {
  const b = this.body, G = this.r.ground, side = CHUNK * FINE_T;
  const dist = c => Math.hypot(Math.max(0, Math.abs(c.mid[0] - b.x) - CHUNK * V / 2), Math.max(0, Math.abs(c.mid[1] - b.y) - CHUNK * V / 2));
  while (performance.now() < until) {
    let best = null, bd = FINE; for (const c of this.chunks) { const f = this.fine.get(c); if (f && f.tex) continue; const d = dist(c); if (d < bd) { bd = d; best = c; } }
    if (!best) return;
    let f = this.fine.get(best); if (!f) { f = { data: new Uint32Array(side * side), at: 0, tex: null }; this.fine.set(best, f); }
    while (f.at < CHUNK * CHUNK && performance.now() < until) {
      const tx = f.at % CHUNK, ty = (f.at / CHUNK) | 0, x = best.cx * CHUNK + tx, y = best.cy * CHUNK + ty; f.at++;
      if (x < G.C && y < G.R) this.paintTile(f.data, side, tx, ty, x, y, FINE_T);
    }
    if (f.at < CHUNK * CHUNK) return;
    f.tex = this.texture(f.data, side, side); f.data = null;
    if (this.fine.size > FINE_MAX) { const [c, old] = [...this.fine].sort((p, q) => dist(q[0]) - dist(p[0]))[0]; if (old.tex) this.gl.deleteTexture(old.tex); this.fine.delete(c); }
  }
};

// ---------------------------------------------------------------- meshes
P.upload = function (m, vol) {
  const gl = this.gl;
  if (m.n > this.quads) { // one list of corners serves every mesh
    this.quads = Math.max(m.n, this.quads * 2, 16384); const idx = new Uint32Array(this.quads * 6);
    for (let q = 0; q < this.quads; q++) { const a = q * 4, o = q * 6; idx[o] = a; idx[o + 1] = a + 1; idx[o + 2] = a + 2; idx[o + 3] = a; idx[o + 4] = a + 2; idx[o + 5] = a + 3; }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.col, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.enableVertexAttribArray(2); gl.vertexAttribDivisor(2, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bindVertexArray(null);
  return { vao, n: m.n, mid: [vol.ox != null ? vol.ox : vol.w / 2, vol.oy != null ? vol.oy : vol.l / 2, 0], k: V / (vol.vpt || V), at: [] };
};
/** The mesh of a model at a detail level (0 finest); if it is not made yet, ask for it and return another level or null. */
P.mesh = function (mid, frame, lod, d) {
  const key = mid + '|' + frame; let e = this.meshes.get(key);
  if (!e) { e = { mid, frame, lod: [null, null, null], none: false, d: [1e9, 1e9, 1e9] }; this.meshes.set(key, e); }
  if (e.none) return null;
  if (e.lod[lod]) return e.lod[lod];
  if (e.d[lod] === 1e9) this.want.push([e, lod]);
  if (d < e.d[lod]) e.d[lod] = d;
  return e.lod[lod + 1] || e.lod[lod + 2] || e.lod[lod - 1] || e.lod[lod - 2] || null;
};
P.buildWanted = function (until) {
  this.want.sort((a, b) => a[0].d[a[1]] - b[0].d[b[1]]);
  for (const [e, lod] of this.want) {
    if (performance.now() < until) {
      let vol = this.r.bank.volume(e.mid, e.frame, this.r.kinds);
      if (!vol) e.none = true;
      else { for (let i = 0; i < lod; i++) vol = ST.halveVolume(vol); e.lod[lod] = this.upload(ST.meshVolume(vol, lod ? null : paneGlow), vol); }
    }
    e.d[lod] = 1e9;
  }
  this.stats.waiting = this.want.length; this.want.length = 0;
};

// The cat's own front legs, pointing away from the eye: ginger stripes and white socks.
function pawVolume() {
  const v = new ST.Vol(7, 25, 6, V * 3.4), fur = abgr('#F2A049'), dark = abgr('#D07F33'), white = abgr('#FFF8EC'), toe = abgr('#D9C6B6');
  v.box(1, 0, 0, 6, 21, 5, fur); v.box(2, 0, 5, 5, 20, 6, fur);
  for (const y of [3, 7, 11]) v.box(1, y, 2, 6, y + 2, 6, dark);
  v.box(1, 15, 0, 6, 25, 5, white); v.box(0, 18, 0, 7, 24, 4, white); v.box(1, 18, 4, 6, 23, 6, white); v.box(2, 15, 5, 5, 18, 6, white);
  for (const x of [2, 4]) v.box(x, 22, 2, x + 1, 25, 6, toe);
  return v;
}

// ---------------------------------------------------------------- one frame
P.resize = function (w, h) {
  const gl = this.gl; if (this.fbo && this.w === w && this.h === h) return;
  this.w = this.cv.width = w; this.h = this.cv.height = h;
  if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tCol); gl.deleteTexture(this.tDep); }
  const tex = (inner, fmt, type) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  this.tCol = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); this.tDep = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
  this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tCol, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tDep, 0);
};
P.setCamera = function (w, h, calm) {
  const b = this.body, ch = Math.cos(b.heading), sh = Math.sin(b.heading), cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), bob = calm ? 0 : Math.sin(b.stride * 0.32) * 0.28 * Math.min(1, Math.hypot(b.vx, b.vy) / CAT.walk);
  this.eye = [b.x, b.y, b.eyeZ + bob];
  this.R = [-sh, ch, 0]; this.F = [ch * cp, sh * cp, sp]; this.U = [-ch * sp, -sh * sp, cp];
  this.lens = [h / w / TAN, 1 / TAN, (FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR)];
  // the side planes of the view, for leaving out what is not in it
  const tx = TAN * w / h, nx = Math.hypot(1, tx), ny = Math.hypot(1, TAN); this.cull = [tx, nx, TAN, ny];
};
P.sees = function (x, y, z, r) { // a ball, relative to the eye
  const { F, R, U, cull: [tx, nx, ty, ny] } = this, f = x * F[0] + y * F[1] + z * F[2]; if (f < -r) return false;
  return Math.abs(x * R[0] + y * R[1]) - f * tx < r * nx && Math.abs(x * U[0] + y * U[1] + z * U[2]) - f * ty < r * ny;
};
/** Where a point (voxels) lands on a w x h screen: [x, y, distance], or null if it is behind the eye. */
P.project = function (x, y, z, w, h) {
  const dx = x - this.eye[0], dy = y - this.eye[1], dz = z - this.eye[2], d = dx * this.F[0] + dy * this.F[1] + dz * this.F[2]; if (d < 1) return null;
  return [w / 2 + (dx * this.R[0] + dy * this.R[1]) / d * this.lens[0] * w / 2, h / 2 - (dx * this.U[0] + dy * this.U[1] + dz * this.U[2]) / d * this.lens[1] * h / 2, d];
};
P.uniforms = function (p, env) {
  const gl = this.gl, u = p.u; gl.useProgram(p.p);
  gl.uniform3fv(u.uR, this.R); gl.uniform3fv(u.uU, this.U); gl.uniform3fv(u.uF, this.F); gl.uniform4fv(u.uLens, this.lens);
  gl.uniform1f(u.uNight, env.night); if (u.uTime) gl.uniform1f(u.uTime, env.time); gl.uniform3fv(u.uHaze, env.haze); gl.uniform3fv(u.uTint, env.tint); if (u.uLamp) gl.uniform4fv(u.uLamp, env.lamps);
};
/** Draw the town. dyn: residents as in Renderer.frame. opt: { hour, now (ms), calm, budget (ms for meshes and ground) }. The picture is in this.cv. */
P.draw = function (w, h, dyn, opt) {
  const gl = this.gl; if (!this.ok || gl.isContextLost()) return false;
  this.resize(w, h); this.setCamera(w, h, opt.calm);
  const t0 = performance.now(), [ex, ey, ez] = this.eye, [haze, zen, tint] = skyAt(opt.hour);
  const night = opt.hour >= 20 || opt.hour < 5 ? 1 : opt.hour >= 18 ? (opt.hour - 18) / 2 : opt.hour < 6.5 ? (6.5 - opt.hour) / 1.5 : 0;

  // what is in view, by mesh
  const groups = new Set(), near = []; let count = 0;
  const put = (m, s, x, y, z, phi) => { if (!m) return; m.at.push(x, y, z, phi); m.glow = s && isLamp(s.key) ? 1 : 0; groups.add(m); count++; };
  for (const b of this.r.buckets) {
    const S = CHUNK * V, dx = (b.x0 + CHUNK / 2) * V - ex, dy = (b.y0 + CHUNK / 2) * V - ey, rad = Math.hypot(S / 2, S / 2) + b.rmax;
    if (Math.hypot(dx, dy) - rad > VIEW) continue;
    const lit = night > 0 && Math.hypot(dx, dy) < 500;
    if (!lit && !this.sees(dx, dy, (b.zlo + b.zhi) / 2 - ez, rad + (b.zhi - b.zlo) / 2)) continue;
    for (const s of b.items) {
      const x = s.cx * V - ex, y = s.cy * V - ey, z = s.z0 - ez, d = Math.hypot(x, y, z);
      if (lit && d < 420 && isLamp(s.key)) near.push([d, x, y, z + Math.min(22, s.top * 0.8)]);
      const size = Math.max(s.rad, s.top / 2); if (d > VIEW || d > size * 110) continue;
      if (!this.sees(x, y, z + s.top / 2, s.rad + s.top / 2 + 4)) continue;
      const dd = d - s.rad;
      put(this.mesh(s.mid, 0, dd < LOD[0] ? 0 : dd < LOD[1] ? 1 : 2, dd), s, x, y, z, s.phi);
    }
  }
  const feet = new Float32Array(48); let nf = 0;
  for (const r of dyn) {
    const x = r.x * V - ex, y = r.y * V - ey, z = r.z - ez, d = Math.hypot(x, y); if (d > VIEW * 0.8 || !this.sees(x, y, z + 12, 24)) continue;
    put(this.mesh(r.mid, r.frame || 0, d < LOD[0] * 1.6 ? 0 : 1, d * 0.5), null, x, y, z, r.phi); if (nf < 12) feet.set([x, y, z, 5.5], nf++ * 4);
  }
  near.sort((a, b) => a[0] - b[0]); const lamps = new Float32Array(LAMPS * 4); near.slice(0, LAMPS).forEach((l, i) => lamps.set([l[1], l[2], l[3], Math.min(1, (420 - l[0]) / 120)], i * 4));
  const env = { night, time: (opt.now / 1000) % 10000, haze, tint, lamps };

  gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthRange(0, 1); gl.disable(gl.CULL_FACE);
  gl.clearColor(haze[0], haze[1], haze[2], 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // objects first: they hide much of the ground
  const p = this.pObj; this.uniforms(p, env); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
  if (count * 4 + 8 > this.inst.length) this.inst = new Float32Array(count * 8);
  let o = 0; for (const m of groups) { m.off = o * 4; m.cnt = m.at.length / 4; this.inst.set(m.at, o); o += m.at.length; m.at.length = 0; }
  const pawOff = o * 4, go = Math.min(1, Math.hypot(this.body.vx, this.body.vy) / CAT.walk), air = this.body.onGround ? 0 : 1, sw = opt.calm ? 0 : Math.sin(this.body.stride * 0.16) * go * (1 - air), drop = -4.3 - Math.max(0, this.body.pitch) * 4 + air * 0.8 + go * 0.25;
  this.inst.set([-1.9, 2 + sw * 1.1 + air, drop + Math.max(0, sw) * 0.6, 0, 1.9, 2 - sw * 1.1 + air, drop + Math.max(0, -sw) * 0.6, 0], o);
  gl.bufferData(gl.ARRAY_BUFFER, this.inst.subarray(0, o + 8), gl.DYNAMIC_DRAW);
  let tris = 0;
  const drawMesh = (m, off, n) => { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, off); gl.uniform3fv(p.u.uMid, m.mid); gl.uniform1f(p.u.uScale, m.k); gl.uniform1f(p.u.uGlow, m.glow || 0); gl.drawElementsInstanced(gl.TRIANGLES, m.n * 6, gl.UNSIGNED_INT, 0, n); tris += m.n * 2 * n; };
  for (const m of groups) drawMesh(m, m.off, m.cnt);
  gl.uniform3f(p.u.uR, 1, 0, 0); gl.uniform3f(p.u.uF, 0, 1, 0); gl.uniform3f(p.u.uU, 0, 0, 1); gl.depthRange(0, 0.3); // the paws are always in front
  drawMesh(this.paws, pawOff, 2); gl.depthRange(0, 1);

  const g = this.pGround; this.uniforms(g, env); gl.uniform3fv(g.u.uEye, this.eye); gl.uniform4fv(g.u.uFeet, feet); gl.uniform1i(g.u.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(g.u.uSea, 0);
  const G = this.r.ground, S = CHUNK * V;
  for (const c of this.chunks) {
    if (!this.sees(c.mid[0] - ex, c.mid[1] - ey, c.mid[2] - ez, c.rad)) continue;
    const f = this.fine.get(c), t = f && f.tex; gl.bindTexture(gl.TEXTURE_2D, t || this.coarse);
    if (t) gl.uniform4f(g.u.uRect, c.cx * S, c.cy * S, S, S); else gl.uniform4f(g.u.uRect, 0, 0, G.C * V, G.R * V);
    gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_SHORT, 0); tris += c.n / 3;
  }
  gl.uniform1f(g.u.uSea, 1); gl.bindVertexArray(this.sea); gl.drawArrays(gl.TRIANGLES, 0, 24);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
  const q = this.pPost; this.uniforms(q, env); gl.uniform3fv(q.u.uZen, zen); gl.uniform2f(q.u.uEyeXY, ex, ey); gl.uniform2f(q.u.uInv, 1 / NEAR, 1 / NEAR - 1 / FAR);
  gl.uniform1i(q.u.uCol, 0); gl.uniform1i(q.u.uDep, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tDep); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tCol);
  gl.bindVertexArray(this.noVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);

  const t1 = performance.now(), ms = opt.budget || 5; this.buildWanted(t1 + ms); this.paintNear(Math.max(t1 + ms, performance.now() + 1.5));
  Object.assign(this.stats, { drawMs: t1 - t0, objects: count, meshes: groups.size, tris });
  return true;
};
/** What the cat is looking at: { inst } or null. */
P.lookingAt = function (far) { const h = this.space.ray(this.eye[0], this.eye[1], this.eye[2], this.F[0], this.F[1], this.F[2], far, true); return h && h.inst ? h : null; };
/** Can the cat see this point (voxels)? Leaves do not count. */
P.canSee = function (x, y, z) { const d = [x - this.eye[0], y - this.eye[1], z - this.eye[2]], n = Math.hypot(...d); return !this.space.ray(...this.eye, d[0] / n, d[1] / n, d[2] / n, n - 4, false); };

ST.CatView = CatView;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
