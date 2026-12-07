'use strict';
/**
 * Flat SVG terrain for hand-designed towns: traces areas of the 240x168 tile grid into smooth outlines and tints the hills
 * by height. Returns SVG markup in the coordinates of the zone map (C pixels per lot).
 */
const COLS = 240, ROWS = 168, S = 3;
const NAMES = require('./tile-names.js');
const unrle = (a, n, A) => { const o = new A(n); let p = 0; for (let i = 0; i < a.length; i += 2) for (let k = 0; k < a[i + 1] && p < n; k++) o[p++] = a[i]; return o; };

/** Outlines of a mask as closed loops of grid corners, land on the right-hand side. */
function trace(inside, w, h) {
  const next = new Map(), key = (x, y) => y * (w + 1) + x, add = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!inside(x, y)) continue; const at = (a, b) => a >= 0 && b >= 0 && a < w && b < h && inside(a, b); if (!at(x, y - 1)) add(key(x, y), key(x + 1, y)); if (!at(x + 1, y)) add(key(x + 1, y), key(x + 1, y + 1)); if (!at(x, y + 1)) add(key(x + 1, y + 1), key(x, y + 1)); if (!at(x - 1, y)) add(key(x, y + 1), key(x, y)); }
  const loops = []; for (const start of next.keys()) while (next.get(start).length) { const loop = []; let c = start; do { loop.push([c % (w + 1), Math.floor(c / (w + 1))]); c = next.get(c).pop(); } while (c !== start && next.get(c) && next.get(c).length); loops.push(loop); }
  return loops.map(l => l.filter((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return (b[0] - a[0]) * (p[1] - a[1]) !== (b[1] - a[1]) * (p[0] - a[0]); }));
}
/** Cut every corner, by at most .9 tiles: stair steps turn into gentle curves, long straight edges stay straight. */
function soften(l) {
  return l.flatMap((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], q = o => { const n = Math.hypot(o[0] - p[0], o[1] - p[1]), t = Math.min(.5, .9 / n); return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; }; return [q(a), q(b)]; });
}
function designedTerrain(plan, C) {
  const N = COLS * ROWS, G = unrle(plan.gridRle, N, Uint8Array), REG = unrle(plan.regRle, N, Uint8Array), dh = unrle(plan.hgt, (COLS + 1) * (ROWS + 1), Int16Array), H = new Float32Array(dh.length); let v = 0; dh.forEach((d, i) => { v += d; H[i] = v * plan.hgtUnit; });
  const k = C / S, f = n => +(n * k).toFixed(1), d = (loops, hard) => loops.filter(l => l.length > 3).map(l => 'M' + (hard ? l : soften(l)).map(([x, y]) => f(x) + ',' + f(y)).join('L') + 'Z').join('');
  const area = (names, min) => { const set = new Set(names.map(n => NAMES.indexOf(n))); return d(trace((x, y) => set.has(G[y * COLS + x]), COLS, ROWS).filter(l => l.length >= (min || 4))); };
  const reg = (ids, hard) => d(trace((x, y) => ids.includes(REG[y * COLS + x]), COLS, ROWS), hard), P = (dd, fill, extra) => dd ? `<path d="${dd}" fill="${fill}" fill-rule="evenodd" ${extra || 'stroke="none"'}/>` : '';
  const woods = ['forest', 'forestp', 'f-cedar', 'f-sakura', 'f-maple', 'f-bamboo'], out = [];
  out.push(P(area(woods), '#A8D99A', 'stroke-width=".9"'), P(area(['f-cedar'], 8), '#8CC48C'), P(area(['f-sakura'], 6), '#F3C6D6'), P(area(['f-maple'], 6), '#F0B27C'), P(area(['f-bamboo'], 6), '#C6DD8C'), P(area(woods), 'url(#p-forest)', 'stroke="none" opacity=".55"'));
  out.push(P(area(['rock', 'rockp', 'alpine']), '#CFC7CE', 'stroke-width=".9"'), P(area(['snow']), '#FFFFFF', 'stroke-width=".9"'));
  for (const z of [120, 200, 300, 420, 600, 800, 1000, 1200]) out.push(P(d(trace((x, y) => H[y * (COLS + 1) + x] >= z, COLS, ROWS).filter(l => l.length > 6)), '#5B4A7A', 'fill-opacity=".055" stroke="#5B4A7A" stroke-opacity=".28" stroke-width=".7"'));
  const sand = area(['sand', 'sandp']); out.push(P(sand, '#FBEBBE'), P(sand, 'url(#p-sand)'));
  const sea = d(trace((x, y) => REG[y * COLS + x] === 4 || ((y > 140 && [NAMES.indexOf('bridge-y'), NAMES.indexOf('bridge')].includes(G[y * COLS + x]))), COLS, ROWS)); out.push(P(sea, '#A6DBF0', 'stroke-width="1.2"'), P(sea, 'url(#p-wave)'), P(reg([2, 3]), '#A6DBF0', 'stroke-width="1.1"'));
  const roads = d(trace((x, y) => REG[y * COLS + x] === 10, COLS, ROWS), true); out.push(P(roads, '#FFFAEC', 'stroke-width="1.2"'), P(reg([12], true), '#EAD9B4', 'stroke-width=".5" stroke-opacity=".4"'));
  const piers = d(plan.decks.filter(q => /wood|red|stone/.test(plan.deckKinds[q[2]])).map(([x, y]) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]), true); out.push(P(piers, '#D7AC78'));
  const R = (pts) => { const q = 'M' + pts.map(([x, y]) => f(x) + ',' + f(y)).join('L'); return `<path d="${q}" fill="none" stroke-width="4.6"/><path d="${q}" fill="none" stroke="#FFFDF6" stroke-width="2.4" stroke-dasharray="6 5"/>`; };
  (plan.railLines || []).forEach(l => out.push(R(l)));
  return out.join('\n');
}
module.exports = { designedTerrain, trace, soften };
