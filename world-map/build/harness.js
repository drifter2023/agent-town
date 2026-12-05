const fs = require('fs'), stub = require('./stubctx.js');
global.window = global; global.document = { createElement: () => ({ width: 0, height: 0, getContext: () => stub() }) };
const zk = (process.env.ZK || fs.existsSync(__dirname + '/../../zone-kit/zone-elements.js')) ? fs.readFileSync(__dirname + '/../../zone-kit/zone-elements.js', 'utf8') : '';
const src = fs.readFileSync(__dirname + '/kitcore.js', 'utf8') + '\n' + zk + '\n' + fs.readFileSync(__dirname + '/world.js', 'utf8') + '\nreturn { World, setOut: v => { OUT = v; } };';
let t0 = Date.now(); const { World: W, setOut } = new Function(src)(); console.log('build ms', Date.now() - t0, 'tiles', W.COLS, 'x', W.ROWS, 'chunks', W.CW, 'x', W.CR, 'objects', W.OBJ.length, JSON.stringify(W.counts), 'zoneKit', W.zoneKit);
const empty = W.zones.filter(z => !z.count); console.log('zones', W.zones.length, 'without content:', empty.map(z => z.label).join(', ') || 'none'); console.log('min zone count', Math.min(...W.zones.map(z => z.count)), W.zones.map(z => z.label.slice(0, 8) + ':' + z.count).join(' '));
const kinds = {}; W.G.forEach(k => kinds[W.KN[k]] = (kinds[W.KN[k]] || 0) + 1); console.log(JSON.stringify(kinds));
for (const out of [true, false]) { setOut(out); for (const mode of [0, 1]) { const c = stub(); let n = 0, tiles = 0; t0 = Date.now();
  const X0 = -W.ROWS * 32, X1 = W.COLS * 32, Y0 = -320, Y1 = (W.COLS + W.ROWS) * 16 + 40, T = 512;
  for (let y = Y0; y < Y1; y += T) for (let x = X0; x < X1; x += T) { n += W.render(c, x, y, x + T, y + T, mode); tiles++; }
  console.log('OUT', out, 'mode', mode, 'raster tiles', tiles, 'object draws', n, 'canvas ops', c.n.ops, 'ms', Date.now() - t0); } }
// per 16x16 chunk
setOut(true); { const c = stub(); t0 = Date.now(); let worst = 0; for (let cy = 0; cy < W.CR; cy++) for (let cx = 0; cx < W.CW; cx++) { const t1 = Date.now(); const x = cx * 16, y = cy * 16; W.render(c, (x - y - 16) * 32, (x + y) * 16 - 200, (x + 16 - y) * 32, (x + y + 32) * 16, 0); worst = Math.max(worst, Date.now() - t1); } console.log('all', W.CW * W.CR, 'chunks ms', Date.now() - t0, 'worst chunk ms', worst); }
