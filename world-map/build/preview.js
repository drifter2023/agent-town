const fs = require('fs'), svgctx = require('./svgctx.js'), { Resvg } = require('../../zone-map/build/node_modules/@resvg/resvg-js');
global.window = global; global.document = { createElement: () => ({ width: 0, height: 0, getContext: () => svgctx([]) }) };
const zk = (process.env.ZK || fs.existsSync(__dirname + '/../../zone-kit/zone-elements.js')) ? fs.readFileSync(__dirname + '/../../zone-kit/zone-elements.js', 'utf8') : '';
const { World: W, setOut } = new Function(fs.readFileSync(__dirname + '/kitcore.js', 'utf8') + '\n' + zk + '\n' + fs.readFileSync(__dirname + '/world.js', 'utf8') + '\nreturn { World, setOut: v => { OUT = v; } };')();
// name, tile centre x, y, view width px, height px, scale, mode, OUT
const shots = { over: [120, 84, 13200, 6900, .125, 1], town: [136, 100, 2400, 1500, .7, 0], harbor: [200, 108, 2000, 1250, .8, 0], desert: [40, 125, 2400, 1500, .7, 0], mount: [80, 20, 2400, 1500, .7, 0], park: [121, 109, 1300, 800, 1.3, 0], civic: [140, 80, 1700, 1050, 1, 0], south: [125, 145, 2200, 1300, .75, 0], farm: [50, 75, 2400, 1500, .7, 0], lake: [125, 45, 2400, 1500, .7, 0], beach: [200, 80, 1600, 1000, 1, 0], sports: [97, 127, 1300, 800, 1.2, 0], west: [100, 85, 1700, 1050, 1, 0], east: [170, 115, 1700, 1050, 1, 0] };
const outDir = __dirname + '/prev'; fs.mkdirSync(outDir, { recursive: true });
for (const name of process.argv.slice(2)) { const a = name.split(':'), [tx, ty, w, h, s, mode] = shots[a[0]]; setOut(a[1] !== 'clean'); const cx = (tx - ty) * 32, cy = (tx + ty) * 16, x0 = cx - w / 2, y0 = cy - h / 2, out = [], c = svgctx(out);
  c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); const t0 = Date.now(); W.render(c, x0, y0, x0 + w, y0 + h, mode);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * s)}" height="${Math.round(h * s)}" viewBox="0 0 ${Math.round(w * s)} ${Math.round(h * s)}"><rect width="100%" height="100%" fill="#DDEFF7"/>${out.join('')}</svg>`;
  const png = new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng(); fs.writeFileSync(`${outDir}/${a.join('-')}.png`, png); console.log(name, out.length, 'els', (svg.length / 1e6).toFixed(1), 'MB', Date.now() - t0, 'ms'); }
