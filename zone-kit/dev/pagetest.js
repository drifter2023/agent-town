// run the page script against a stub DOM to catch runtime errors in gallery code
const fs = require('fs'), D = __dirname;
let depth = 0, calls = 0; const noop = () => {};
const ctx = new Proxy({ save() { depth++; }, restore() { depth--; } }, { get: (t, k) => k in t ? t[k] : (calls++, noop), set: () => true });
const els = {}, L = [];
function el(tag) { return { tag, children: [], setAttribute: noop, append(...c) { this.children.push(...c); }, addEventListener(ev, fn) { L.push([this, fn]); }, getContext: () => ctx, width: 0, height: 0 }; }
global.window = {}; global.document = { createElement: el, getElementById: id => els[id] || (els[id] = Object.assign(el('div'), { id })), fonts: null };
eval(fs.readFileSync(D + '/page-script.js', 'utf8'));
const cards = els.zones.children.reduce((n, s) => n + s.children[2].children.length, 0);
L.forEach(([e, fn]) => fn());
console.log('page ran: sections', els.zones.children.length, 'cards', cards, 'nav links', els.zoneNav.children.length, 'save/restore depth', depth, 'ctx calls', calls);
