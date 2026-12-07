// A tiny stand-in for the browser, shared by harness.js and lang-start.js. It runs the built page's own script.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'agent-town-prototype.html'), 'utf8');
const body = html.slice(0, html.indexOf('<script>')), js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

function boot(o = {}) {
  const drawn = [], els = {}, store = new Map(Object.entries(o.stored || {})), winOn = {}, docOn = {}, timers = [];
  const ctx2d = () => new Proxy({}, { get(q, k) { if (k === 'fillText') return s => { drawn.push(String(s)); }; if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1 }); if (k === 'measureText') return () => ({ width: 40 }); if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(16) }); if (k in q) return q[k]; return () => {}; }, set(q, k, v) { q[k] = v; return true; } });
  class El {
    constructor(tag) { Object.assign(this, { tagName: tag, children: [], style: { setProperty() {} }, listeners: {}, hidden: false, _text: '', className: '', attrs: {}, width: 300, height: 150, clientWidth: 0, clientHeight: 0, scrollTop: 0, scrollHeight: 0, offsetWidth: 240, offsetHeight: 120 }); }
    set textContent(v) { this._text = String(v); this.children = []; } get textContent() { return this._text + this.children.map(c => (typeof c === 'string' ? c : c.textContent)).join(''); }
    append(...k) { this.children.push(...k); } appendChild(k) { this.children.push(k); }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    fire(t, e) { for (const f of this.listeners[t] || []) f(Object.assign({ type: t, target: this, preventDefault() {} }, e)); }
    setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; } closest() { return null; } setPointerCapture() {} remove() {}
    getContext() { return this._c || (this._c = ctx2d()); } getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 800 }; }
  }
  const head = new El('head'), root = new El('html');
  const document = { getElementById: id => els[id] || (els[id] = new El(id)), createElement: t => new El(t), querySelector: () => null, addEventListener: (t, f) => { (docOn[t] = docOn[t] || []).push(f); }, hidden: false, head, documentElement: root, title: '' };
  // every element of the page's HTML that has an id or a translated label
  const tags = (body.slice(body.indexOf('</style>')).match(/<[a-z0-9]+\b[^>]*\b(?:id|data-i18n[a-z-]*)="[^>]*>/g) || []).map(tag => {
    const a = {}; tag.replace(/([a-z0-9-]+)="([^"]*)"/g, (m, k, v) => { a[k] = v; return m; });
    const e = a.id ? document.getElementById(a.id) : new El('static'); Object.assign(e.attrs, a); if (/\shidden[\s>]/.test(tag)) e.hidden = true; return e;
  });
  document.querySelectorAll = sel => tags.filter(e => e.attrs[sel.replace(/[\[\]]/g, '')] != null);
  const T = {}, window = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800, addEventListener: (t, f) => { (winOn[t] = winOn[t] || []).push(f); }, claude: o.claude };
  if (o.hook !== false) window.__AGENT_TOWN_TEST__ = T; // the page fills this in only because it is here
  const clock = { now: 1000 }; // the page's performance.now(), moved by the tests
  const localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  let raf = null;
  const sandbox = { window, document, localStorage, navigator: { language: o.lang || 'en-US' }, requestAnimationFrame: f => { raf = f; return 1; }, setInterval: (f, ms) => { timers.push({ f, ms }); return timers.length; }, console, setTimeout, clearTimeout, AbortController, performance: { now: () => clock.now } };
  vm.runInNewContext(js, sandbox, { filename: 'page.js' });
  const frame = ms => { clock.now += ms; const f = raf; raf = null; f(clock.now); };
  const key = k => { for (const f of winOn.keydown || []) f({ key: k, target: root, preventDefault() {} }); };
  const seen = (...only) => { // the text a viewer can see: everything that is not inside a hidden element
    const out = [], walk = n => { if (n == null || n.hidden) return; if (typeof n === 'string') { out.push(n); return; } if (n._text) out.push(n._text); for (const a of ['aria-label', 'title']) if (n.attrs[a]) out.push(n.attrs[a]); n.children.forEach(walk); };
    (only.length ? only : new Set([...Object.values(els), ...tags])).forEach(walk); return out.join('\n');
  };
  return { T, window, document, els, store, head, root, tags, drawn, timers, clock, frame, key, seen, winOn, docOn };
}
function checker() { return (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; }; }
module.exports = { html, body, js, boot, checker };
