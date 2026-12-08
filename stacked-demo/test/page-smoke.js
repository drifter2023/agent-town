#!/usr/bin/env node
/* Run the built page's three inline scripts (data, renderer, app shell) in Node against a small
 * fake DOM, drive the controls, and fail on any thrown error. Not a browser: it checks the page's
 * JavaScript runs and reaches the canvas, not how Chrome or Safari paint it.
 *
 *   node stacked-demo/test/page-smoke.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const html = fs.readFileSync(path.join(__dirname, '..', 'agent-town-stacked-block.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (scripts.length !== 3) throw new Error('expected 3 inline scripts, found ' + scripts.length);

// PNG decode for the fake Image (same codec idea as render.js, RGBA only)
function decodePNG(buf) {
  let p = 8, w = 0, h = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), t = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[9] !== 6) throw new Error('RGBA only'); } if (t === 'IDAT') idat.push(d); p += 12 + len; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), s = w * 4, px = new Uint8ClampedArray(h * s);
  for (let y = 0; y < h; y++) { const f = raw[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= 4 ? px[y * s + x - 4] : 0, b = y ? px[(y - 1) * s + x] : 0, c = x >= 4 && y ? px[(y - 1) * s + x - 4] : 0; let v = raw[y * (s + 1) + 1 + x]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } px[y * s + x] = v & 255; } }
  return { w, h, px };
}

const errors = [], draws = []; let lastImg = null;
let rafQ = [];
function ctx2d(cv) {
  let pixels = null;
  return {
    imageSmoothingEnabled: true,
    drawImage(src, ...a) { if (src && src.__png) pixels = src.__png.px; else draws.push({ w: a[6], h: a[7], from: src }); },
    getImageData(x, y, w, h) { return { data: pixels || new Uint8ClampedArray(w * h * 4) }; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData(img) { lastImg = img; },
    clearRect() {},
  };
}
function el(tag) {
  const e = { tagName: tag, width: 300, height: 150, clientWidth: 1280, clientHeight: 800, attrs: {}, listeners: {}, classList: { add() {}, remove() {} }, textContent: '', className: '' };
  e.getContext = () => (e.__ctx = e.__ctx || ctx2d(e));
  e.setAttribute = (k, v) => { e.attrs[k] = String(v); };
  e.addEventListener = (t, f) => { (e.listeners[t] = e.listeners[t] || []).push(f); };
  e.setPointerCapture = () => {};
  e.fire = (t, ev) => (e.listeners[t] || []).forEach(f => f(Object.assign({ preventDefault() {}, pointerId: 1 }, ev)));
  return e;
}
const ids = {};
const document = { getElementById: id => (ids[id] = ids[id] || el(id === 'view' ? 'canvas' : 'div')), createElement: el };
const win = el('window');
class FakeImage { set src(u) { this.__png = decodePNG(Buffer.from(u.split(',')[1], 'base64')); this.width = this.__png.w; this.height = this.__png.h; setTimeout(() => this.onload && this.onload(), 0); } }
const sandbox = {
  document, Image: FakeImage, console: { log() {}, warn() {}, error: (...a) => errors.push(a.join(' ')) },
  requestAnimationFrame: f => rafQ.push(f), setTimeout, Date, Math, Promise, Uint8Array, Uint32Array, Uint8ClampedArray, Int32Array, Float32Array, Map, Set, Error, JSON, Object, Number, String, Array,
};
// the page's window is the global object, as in a browser
Object.assign(sandbox, { devicePixelRatio: 2, addEventListener: win.addEventListener, fire: win.fire });
sandbox.self = sandbox; sandbox.window = sandbox;
vm.createContext(sandbox);
// the data script assigns window.STACK_DATA; the core attaches StackCore to self
scripts.forEach((s, i) => { try { vm.runInContext(s, sandbox, { filename: 'inline-' + i + '.js' }); } catch (e) { errors.push('script ' + i + ': ' + e.stack); } });
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }

let t = 0;
const tick = n => { for (let i = 0; i < n; i++) { const q = rafQ; rafQ = []; t += 16.7; q.forEach(f => { try { f(t); } catch (e) { errors.push('frame: ' + e.stack); } }); } };
setTimeout(() => {
  tick(3);
  const view = ids.view, out = lastImg;
  const lit = out ? out.data.reduce((n, v, i) => n + (i % 4 === 3 && v ? 1 : 0), 0) : 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) errors.push(m); };
  ok(lit > 10000, `frame drawn into the art buffer (${lit} opaque px)`);
  ok(draws.length > 0 && draws[draws.length - 1].w > 0, `buffer scaled onto the screen canvas (${draws.length} draws, last ${draws.length && draws[draws.length - 1].w}px wide)`);
  ok(ids['p-town'].attrs['aria-pressed'] === 'true', 'default pitch is 2:1 town');
  // controls: drag, buttons, keys, wheel, pitch
  const deg0 = ids.deg.textContent;
  view.fire('pointerdown', { clientX: 100, clientY: 100 }); view.fire('pointermove', { clientX: 160, clientY: 100 }); view.fire('pointerup', {});
  tick(1);
  ok(ids.deg.textContent !== deg0, `drag turns the block (${deg0} -> ${ids.deg.textContent})`);
  ids.right.onclick(); ids.left.onclick(); ids.home.onclick(); tick(1);
  ok(ids.deg.textContent === '0°', 'Town view resets to 0°');
  ids['p-steep'].onclick(); tick(2);
  ok(ids['p-steep'].attrs['aria-pressed'] === 'true', 'steep pitch switches');
  ids.in.onclick(); ids.out.onclick(); ids.spin.onclick(); tick(5); ids.spin.onclick();
  ok(ids.deg.textContent !== '0°', `auto-turn turns (${ids.deg.textContent})`);
  sandbox.fire('keydown', { key: 'ArrowLeft' }); tick(10); sandbox.fire('keyup', { key: 'ArrowLeft' });
  sandbox.fire('keydown', { key: 'p' }); sandbox.fire('keydown', { key: '+' }); sandbox.fire('keydown', { key: 'Home' }); tick(2);
  view.fire('wheel', { deltaY: -120 }); tick(1);
  ok(errors.length === 0, 'no errors: ' + (errors.join('\n') || 'none'));
  process.exit(errors.length ? 1 : 0);
}, 200);
