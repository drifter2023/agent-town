// stub-canvas harness: draws every element with OUT on/off, checks exceptions, save/restore balance, bounds; optional sheet dump for rasterising
const fs = require('fs'), path = require('path'), ZK_DIR = path.resolve(__dirname, '..'), KIT = path.resolve(__dirname, '../../art-kit/agent-town-kit.html');
const kit = fs.readFileSync(KIT, 'utf8').split('\n');
const a = kit.findIndex(l => l.startsWith('const TW')), b = kit.findIndex(l => l.startsWith('// ---------- residents'));
const core = kit.slice(a, b).join('\n'), zone = fs.readFileSync(ZK_DIR + '/zone-elements.js', 'utf8');
if (process.argv.includes('--core')) fs.writeFileSync(ZK_DIR + '/dev/kit-core.js', core);
const win = {};
const api = new Function('window', 'document', core + '\n' + zone + '\nreturn { setOUT(v) { OUT = v; }, tile, building, nature, prop, ZoneKit: window.ZoneKit };')(win, {});
function col(v) { let m; if ((m = /^rgba?\(([^)]+)\)/.exec(v))) { const p = m[1].split(',').map(Number); return [`rgb(${p[0] | 0},${p[1] | 0},${p[2] | 0})`, p[3] == null ? 1 : p[3]]; } if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error('bad colour ' + v); return [v, 1]; }
function ctx(out, st) {
  let M = [1, 0, 0, 1, 0, 0], stack = [], d = [], cur = null;
  const T = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const mul = (a, b, c2, d2, e, f) => { M = [M[0] * a + M[2] * b, M[1] * a + M[3] * b, M[0] * c2 + M[2] * d2, M[1] * c2 + M[3] * d2, M[0] * e + M[2] * f + M[4], M[1] * e + M[3] * f + M[5]]; };
  const sc = () => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2]));
  const chk = (...v) => { if (v.some(n => typeof n !== 'number' || !isFinite(n))) throw new Error('non-finite coordinate'); };
  const mv = (x, y) => { chk(x, y); const p = T(x, y); d.push({ p: [+p[0].toFixed(2), +p[1].toFixed(2)], z: 0 }); cur = [x, y]; };
  const ln = (x, y) => { chk(x, y); if (!cur) return mv(x, y); const p = T(x, y); d[d.length - 1].p.push(+p[0].toFixed(2), +p[1].toFixed(2)); cur = [x, y]; };
  const bb = (pad) => d.forEach(s => { for (let i = 0; i < s.p.length; i += 2) { st.x0 = Math.min(st.x0, s.p[i] - pad); st.x1 = Math.max(st.x1, s.p[i] + pad); st.y0 = Math.min(st.y0, s.p[i + 1] - pad); st.y1 = Math.max(st.y1, s.p[i + 1] + pad); } });
  const c = { fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '', textAlign: 'left', textBaseline: 'alphabetic',
    save() { st.depth++; st.saves++; stack.push(M.slice()); }, restore() { st.depth--; if (st.depth < 0) throw new Error('restore without save'); M = stack.pop(); },
    setTransform(a, b, c2, d2, e, f) { M = [a, b, c2, d2, e, f]; }, translate(x, y) { chk(x, y); mul(1, 0, 0, 1, x, y); }, scale(x, y) { mul(x, 0, 0, y, 0, 0); }, rotate(a) { chk(a); mul(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0); }, transform(a, b, c2, d2, e, f) { mul(a, b, c2, d2, e, f); },
    setLineDash() {}, beginPath() { d = []; cur = null; }, closePath() { if (d.length) d[d.length - 1].z = 1; }, moveTo: mv, lineTo: ln,
    quadraticCurveTo(qx, qy, x, y) { chk(qx, qy, x, y); const [x0, y0] = cur || [qx, qy]; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; ln(u * u * x0 + 2 * u * t * qx + t * t * x, u * u * y0 + 2 * u * t * qy + t * t * y); } },
    arcTo(x1, y1, x2, y2, r) { chk(x1, y1, x2, y2, r); if (r < 0) throw new Error('negative radius'); const [x0, y0] = cur; const a = Math.hypot(x0 - x1, y0 - y1) || 1, b = Math.hypot(x2 - x1, y2 - y1) || 1; const p = [x1 + (x0 - x1) / a * r, y1 + (y0 - y1) / a * r], q = [x1 + (x2 - x1) / b * r, y1 + (y2 - y1) / b * r]; ln(p[0], p[1]); this.quadraticCurveTo(x1, y1, q[0], q[1]); },
    ellipse(x, y, rx, ry, rot, a0, a1, ccw) { chk(x, y, rx, ry, rot, a0, a1); if (rx < 0 || ry < 0) throw new Error('negative radius'); if (ccw) throw new Error('ccw not supported by harness'); if (a1 < a0) a1 += 2 * Math.PI; if (a1 - a0 > 2 * Math.PI) a1 = a0 + 2 * Math.PI; const n = 28; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; const px = x + ex * Math.cos(rot) - ey * Math.sin(rot), py = y + ex * Math.sin(rot) + ey * Math.cos(rot); (i === 0 && !cur) ? mv(px, py) : ln(px, py); } },
    arc(x, y, r, a0, a1) { this.ellipse(x, y, r, r, 0, a0, a1); },
    fill() { const [f, o] = col(this.fillStyle); if (o > .3) bb(0); out.push({ t: 'f', s: JSON.parse(JSON.stringify(d)), c: f, o, eo: 0 }); },
    stroke() { const [f, o] = col(this.strokeStyle); chk(this.lineWidth); if (o > .3) bb(this.lineWidth * sc() / 2); out.push({ t: 's', s: JSON.parse(JSON.stringify(d)), c: f, o, w: +(this.lineWidth * sc()).toFixed(2), dash: 0 }); },
    fillRect(x, y, w, h) { const sd = d, scur = cur; d = []; cur = null; mv(x, y); ln(x + w, y); ln(x + w, y + h); ln(x, y + h); d[0].z = 1; this.fill(); d = sd; cur = scur; },
    fillText(t, x, y) { chk(x, y); const size = parseFloat(/(\d+(\.\d+)?)px/.exec(this.font)[1]); const [f] = col(this.fillStyle); const p = T(x, y); out.push({ t: 't', p, c: f, size: size * sc(), text: String(t) }); },
  };
  return c;
}
const ZK = api.ZoneKit, problems = [], notes = [];
const zonesWanted = ['mountains', 'lake', 'river', 'seaside', 'desert', 'woods', 'farmland', 'park', 'commercial', 'residential', 'school', 'hospital', 'civic', 'infrastructure', 'industry', 'forsale'];
const ids = new Set();
ZK.list.forEach(e => { if (ids.has(e.id)) problems.push('duplicate id ' + e.id); ids.add(e.id); if (!zonesWanted.includes(e.zone)) problems.push('bad zone ' + e.zone); if (!(ZK.zones[e.zone] || []).includes(e.id)) problems.push('not in zones map: ' + e.id); });
let draws = 0;
for (const e of ZK.list) for (const OUT of [true, false]) for (const [x, y, opts] of [[0, 0, undefined], [0, 0, { seed: 7 }], [5, 3, { seed: 12345 }], [2, 9, null]]) {
  api.setOUT(OUT); const st = { depth: 0, saves: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }, out = [], c = ctx(out, st); const before = JSON.stringify([c.lineWidth, c.font]);
  try { ZK.draw(c, e.id, x, y, opts); draws++; } catch (err) { problems.push(`${e.id} OUT=${OUT} threw: ${err.message}`); continue; }
  if (st.depth !== 0) problems.push(`${e.id}: unbalanced save/restore (${st.depth})`);
  if (!out.length) problems.push(`${e.id}: drew nothing`);
  if (x === 0 && y === 0 && !opts && OUT) {
    const lim = { x0: -e.h * 32, x1: e.w * 32, y1: (e.w + e.h) * 16 }, tol = 3.5, top = (e.w + e.h) * 8 - st.y0;
    if (st.x0 < lim.x0 - tol || st.x1 > lim.x1 + tol || st.y1 > lim.y1 + tol) problems.push(`${e.id}: outside footprint column x[${st.x0.toFixed(1)},${st.x1.toFixed(1)}] y1 ${st.y1.toFixed(1)} vs x[${lim.x0},${lim.x1}] y1 ${lim.y1}`);
    if (top > e.H + 1 || top < e.H - 12) notes.push(`${e.id}: H ${e.H} but drawn top ${top.toFixed(0)}`);
    e._top = top;
  }
}
// unknown ids, odd input
for (const bad of ['nope', '', undefined, null, 'constructor', '__proto__', 'toString']) { const st = { depth: 0, saves: 0, x0: 0, x1: 0, y0: 0, y1: 0 }, out = []; try { ZK.draw(ctx(out, st), bad, 0, 0); if (out.length) problems.push('unknown id drew something: ' + bad); } catch (err) { problems.push('unknown id threw: ' + bad + ' ' + err.message); } }
const per = {}; ZK.list.forEach(e => per[e.zone] = (per[e.zone] || 0) + 1);
zonesWanted.forEach(z => { if (!(per[z] >= 5 && per[z] <= 10)) problems.push(`zone ${z} has ${per[z] || 0} elements`); });
console.log('counts', JSON.stringify(per), 'total', ZK.list.length, 'draw calls', draws);
if (notes.length) console.log('NOTES\n' + notes.join('\n'));
console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'ALL CHECKS PASSED');
// sheets
if (process.argv.includes('--sheets')) {
  const clean = process.argv.includes('--clean'); api.setOUT(!clean);
  const outDir = ZK_DIR + '/dev/sheets'; fs.mkdirSync(outDir, { recursive: true });
  const LW = 180, LH = 150, only = process.argv.find(a => a.startsWith('--zone=')), per = 15;
  for (const z of zonesWanted) {
    if (only && only.slice(7) !== z) continue;
    const els = ZK.list.filter(e => e.zone === z); if (!els.length) continue; const items = els.map((e, i) => {
      const out = [], st = { depth: 0, saves: 0, x0: 0, x1: 0, y0: 0, y1: 0 }, c = ctx(out, st);
      const [x0, y0, x1, y1] = [-e.h * 32, -e.H, e.w * 32, (e.w + e.h) * 16 + 4], sc = Math.min((LW - 24) / (x1 - x0), (LH - 22) / (y1 - y0), 2.4);
      const tx = LW / 2 - sc * (x0 + x1) / 2, ty = LH / 2 - sc * (y0 + y1) / 2 + 2; c.setTransform(2 * sc, 0, 0, 2 * sc, 2 * tx, 2 * ty);
      for (let j = 0; j < e.h; j++) for (let k = 0; k < e.w; k++) api.tile(c, e.g || 'grass', k, j);
      ZK.draw(c, e.id, 0, 0); return { x: (i % 5) * 360, y: Math.floor(i / 5) * 300, ops: out };
    });
    fs.writeFileSync(`${outDir}/${z}${clean ? '-clean' : ''}.json`, JSON.stringify({ W: 5 * 360, H: Math.ceil(els.length / 5) * 300, bg: '#E7F3E0', items }));
  }
}
process.exitCode = problems.length ? 1 : 0;
if (process.argv.includes('--tops')) fs.writeFileSync(ZK_DIR + '/dev/tops.json', JSON.stringify(Object.fromEntries(ZK.list.map(e => [e.id, e._top]))));
