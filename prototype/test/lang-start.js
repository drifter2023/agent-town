// First-load language checks for the Agent Town prototype: node lang-start.js
// Each case starts the page from scratch with a different browser language, saved choice and saved game.
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'agent-town-prototype.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };
function boot(navLang, stored) {
  const ctx2d = () => new Proxy({}, { get(o, k) { if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1 }); if (k === 'measureText') return () => ({ width: 40 }); if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(16) }); if (k in o) return o[k]; return () => {}; }, set(o, k, v) { o[k] = v; return true; } });
  class El { constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.hidden = false; this.value = ''; this._text = ''; this.attrs = {}; }
    set textContent(v) { this._text = v; this.children = []; } get textContent() { return this._text; }
    append(...k) { this.children.push(...k); } appendChild(k) { this.children.push(k); } addEventListener() {} setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; }
    getContext() { return this._c || (this._c = ctx2d()); } getBoundingClientRect() { return { left: 0, top: 0, width: 760, height: 500 }; } }
  const els = {}, store = new Map(Object.entries(stored || {})), head = new El('head'), root = new El('html');
  const document = { getElementById: id => els[id] || (els[id] = new El(id)), createElement: t => new El(t), createTextNode: t => ({ text: t }), addEventListener() {}, hidden: false, head, documentElement: root, title: '' };
  const tagged = (html.slice(0, html.indexOf('<script>')).match(/<[a-z0-9]+\b[^>]*\bdata-i18n[^>]*>/g) || []).map(tag => { const a = {}; tag.replace(/([a-z0-9-]+)="([^"]*)"/g, (m, k, v) => { a[k] = v; return m; }); const e = a.id ? document.getElementById(a.id) : new El('static'); Object.assign(e.attrs, a); return e; });
  document.querySelectorAll = sel => tagged.filter(e => e.attrs[sel.replace(/[\[\]]/g, '')] != null);
  const window = { devicePixelRatio: 1, innerWidth: 390, addEventListener() {} };
  const localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  vm.runInNewContext(js, { window, document, localStorage, navigator: { language: navLang }, requestAnimationFrame: () => 0, console, setTimeout, clearTimeout, AbortController, performance }, { filename: 'page.js' });
  const text = n => { const out = []; const walk = x => { if (!x) return; if (typeof x === 'string') out.push(x); else { if (x._text) out.push(String(x._text)); if (x.text) out.push(String(x.text)); (x.children || []).forEach(walk); } }; walk(n); return out.join(' '); };
  return { T: window.__agentTown, els, store, head, root, document, text, tagged };
}
const fontLinks = p => p.head.children.filter(c => c.tagName === 'link').map(c => c.href);
let p = boot('zh-CN');
assert(p.T.lang === 'zh' && p.els.clock._text === '第1天 上午6:00' && /小美/.test(p.text(p.els.starters)) && /面包师/.test(p.text(p.els.starters)) && p.els.beginBtn._text === '搬进小镇' && p.els.startName.value === '小美', 'a Chinese browser opens in Chinese on the very first screen: ' + p.els.clock._text + ', ' + p.els.beginBtn._text);
assert(p.root.lang === 'zh-CN' && fontLinks(p).length === 1 && /^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+SC/.test(fontLinks(p)[0]) && p.els.langZh.attrs['aria-pressed'] === 'true' && p.els.langEn.attrs['aria-pressed'] === 'false', 'Chinese loads Noto Sans SC from fonts.googleapis.com and marks 中文 as active');
p.T.setLang('en');
assert(p.els.clock._text === 'Day 1, 6:00 AM' && /Mei/.test(p.text(p.els.starters)) && p.els.beginBtn._text === 'Move in' && p.els.startName.value === 'Mei' && p.store.get('agent-town-lang') === 'en' && fontLinks(p).length === 1 && p.els.langEn.attrs['aria-pressed'] === 'true', 'the toggle works on the resident picker before any game exists, and the choice is saved');
p = boot('en-US');
assert(p.T.lang === 'en' && p.els.clock._text === 'Day 1, 6:00 AM' && fontLinks(p).length === 0 && p.root.lang === 'en', 'any other browser language opens in English and does not fetch the Chinese font');
p.T.setLang('zh'); p.T.setLang('en'); p.T.setLang('zh');
assert(fontLinks(p).length === 1 && p.tagged.every(e => !e.attrs['data-i18n'] || /[一-鿿]/.test(e._text)), 'the font is fetched once, on the first switch to Chinese; every static label turned Chinese');
p = boot('zh-TW', { 'agent-town-lang': 'en' });
assert(p.T.lang === 'en', 'a saved choice wins over the browser language');
p = boot('en-US'); p.T.setLang('zh'); p.T.beginGame('mochi', '麻薯'); p.T.advance(120);
const save = p.store.get('agent-town-proto-v2');
let q = boot('en-US', { 'agent-town-proto-v2': save });
assert(q.T.lang === 'zh' && q.T.S && q.T.S.meId === 'mochi' && /^第\d+天/.test(q.els.clock._text) && q.els.recapCard.hidden === false && /[一-鿿]/.test(q.els.recapTitle._text), 'a saved game carries its language when the separate key is missing: ' + q.els.clock._text + ', recap "' + q.els.recapTitle._text + '"');
q = boot('en-US', { 'agent-town-proto-v2': save, 'agent-town-lang': 'en' });
assert(q.T.lang === 'en' && /^Day \d+/.test(q.els.clock._text) && q.els.meName._text === 'Mochi', 'the saved choice wins over the language inside the save; the same save reads in English: ' + q.text(q.els.feed).slice(0, 90));
const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'old-save.json'), 'utf8'));
q = boot('zh-CN', { 'agent-town-proto-v2': JSON.stringify(old) });
assert(q.T.S && q.T.lang === 'zh' && q.T.S.tick >= old.tick, 'a save made before this change still loads; its English-only entries stay as written: ' + q.text(q.els.feed).slice(-120));
let err = 0; try { for (let i = 0; i < 1500; i++) q.T.advance(1); q.T.runRecap(60, 'x'); q.T.showPub('tom'); q.T.setLang('en'); q.T.setLang('zh'); } catch (e) { err++; console.log(e.stack.split('\n').slice(0, 4).join(' | ')); }
assert(err === 0 && q.T.S.diary.length > 0, 'the old save keeps running for a game day in Chinese with no errors; new diary: ' + q.text(q.els.diary).slice(0, 120));
console.log(process.exitCode ? 'RESULT: FAILURES' : 'RESULT: ALL PASSED');
