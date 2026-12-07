'use strict';
/**
 * Writes the files of one town: plan.json, the flat zone map (HTML and SVG) and the isometric world map (HTML).
 * Shared by towns projected from OpenStreetMap (plan.svgVectors) and hand-designed towns (plan.hgt).
 */
const fs = require('fs');
const path = require('path');
const { designedTerrain } = require('./trace-terrain.js');

const REPO = path.resolve(__dirname, '../..');
const LW = 80, LH = 56;

function writePages(town, plan, outDir) {
const slug = town.slug, { zones, regions, streets } = plan;
const vec = plan.svgVectors || { woods: [], parks: [], beaches: [], waters: [], coast: [], rivers: [], mainRoads: [], localRoads: [], rails: [] };
const designed = plan.designed ? designedTerrain(plan, 20) : '';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'plan.json'), JSON.stringify(plan));

// ---------- 2D zone map (<slug>-zone-map.html, .svg) ----------
const C = 20, W = LW * C, H = LH * C, INK = '#4A4358';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const px = v => +(v * C).toFixed(1);
const polyD = pts => pts.length < 2 ? '' : 'M' + pts.map(([x, y]) => `${px(x)},${px(y)}`).join('L') + 'Z';
const lineD = pts => pts.length < 2 ? '' : 'M' + pts.map(([x, y]) => `${px(x)},${px(y)}`).join('L');

const TMETA = {
  com: { name: 'Commercial', fill: '#FFCF9C' }, res: { name: 'Residential', fill: '#FFEE9E' },
  civ: { name: 'Civic and services', fill: '#D8C6F4' }, inf: { name: 'Infrastructure', fill: '#C9D2DE' },
  grn: { name: 'Green and leisure', fill: '#A9E090' }, ind: { name: 'Industry', fill: '#EBB09A' },
  emp: { name: 'Empty lot', fill: '#FFFDF6' },
};

// Sea polygon along south coast (if south coastline exists)
let seaSvg = '';
if (vec.coast.length && town.coastEdge === 'south') {
  const cpts = vec.coast.flat().sort((a, b) => a[0] - b[0]);
  if (cpts.length >= 2) {
    const seaPts = [[-2, 60], [cpts[0][0], cpts[0][1]], ...cpts, [cpts[cpts.length - 1][0], 60]];
    seaSvg = `<path d="${polyD(seaPts)}" fill="#A6DBF0" stroke="${INK}" stroke-width="1.2"/><path d="${polyD(seaPts)}" fill="url(#p-wave)" stroke="none"/>`;
  }
}

const woodSvg = vec.woods.map(pts => `<path d="${polyD(pts)}" fill="#A8D99A"/><path d="${polyD(pts)}" fill="url(#p-forest)" stroke="none"/>`).join('\n');
const beachSvg = vec.beaches.map(pts => `<path d="${polyD(pts)}" fill="#FBEBBE"/><path d="${polyD(pts)}" fill="url(#p-sand)" stroke="none"/>`).join('\n');
const waterSvg = vec.waters.map(pts => `<path d="${polyD(pts)}" fill="#A6DBF0"/>`).join('\n');
const riverSvg = vec.rivers.map(r => `<path d="${lineD(r.pts)}" fill="none" stroke="${INK}" stroke-width="${r.major ? 10 : 5.5}" stroke-linecap="round"/><path d="${lineD(r.pts)}" fill="none" stroke="#A6DBF0" stroke-width="${r.major ? 7.6 : 3.8}" stroke-linecap="round"/>`).join('\n');
const localRoadSvg = vec.localRoads.map(pts => `<path d="${lineD(pts)}" stroke="#D6CCB8" stroke-width="2.6"/>`).join('');
const mainRoadUnder = vec.mainRoads.map(r => `<path d="${lineD(r.pts)}" stroke="${INK}" stroke-width="${r.cls === 'primary' ? 11 : 8}"/>`).join('');
const mainRoadOver = vec.mainRoads.map(r => `<path d="${lineD(r.pts)}" stroke="#FFFAEC" stroke-width="${r.cls === 'primary' ? 8.5 : 5.8}"/>`).join('');
const railUnder = vec.rails.map(pts => `<path d="${lineD(pts)}" stroke="${INK}" stroke-width="5.2"/>`).join('');
const railOver = vec.rails.map(pts => `<path d="${lineD(pts)}" stroke="#FFFDF6" stroke-width="2.8" stroke-dasharray="6 5"/>`).join('');
const zoneSvg = zones.map(z => `<rect class="z z-${z.t}" x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');
const gridSvg = zones.map(z => `<rect x="${z.x * C}" y="${z.y * C}" width="${z.w * C}" height="${z.h * C}" rx="3"/>`).join('');

let labelSvg = '', ownerSvg = '';
zones.forEach(z => {
  const words = z.label.split(' ');
  const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [z.label];
  const maxChars = Math.max(...lines.map(s => s.length), z.owner ? z.owner.length * 0.85 : 0);
  const f = Math.max(7, Math.min(12.5, Math.floor(Math.min((z.w * C - 8) / (maxChars * 0.58), (z.h * C - 6) / ((lines.length + (z.owner ? 1 : 0)) * 1.18)) * 2) / 2));
  const of = Math.max(6.5, +(f * 0.82).toFixed(1)), lh = f * 1.12;
  const cx = (z.x + z.w / 2) * C, cy = (z.y + z.h / 2) * C;
  let y = cy - (lines.length * lh + (z.owner ? of * 1.15 : 0)) / 2 + lh * 0.78;
  lines.forEach(s => { labelSvg += `<text x="${cx}" y="${y.toFixed(1)}" font-size="${f}">${esc(s)}</text>`; y += lh; });
  if (z.owner) ownerSvg += `<text x="${cx}" y="${(y - lh + of * 1.15).toFixed(1)}" font-size="${of}">${esc(z.owner)}</text>`;
});
const regionSvg = regions.map(r => `<text x="${px(r.x)}" y="${px(r.y)}" font-size="${r.big ? 22 : 14}"${r.water ? ' class="water"' : ''}>${esc(r.name)}</text>`).join('');
const streetSvg = streets.map(s => `<text x="${px(s.x)}" y="${px(s.y)}">${esc(s.name)}</text>`).join('');

const zoneMapSvg = `<svg id="map" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(town.name)} Zone Map">
<defs>
<pattern id="p-sand" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="4" cy="5" r="1.1" fill="#DDBB70"/><circle cx="13" cy="13" r="1.1" fill="#DDBB70"/></pattern>
<pattern id="p-wave" width="44" height="22" patternUnits="userSpaceOnUse"><path d="M3,7q4,-4 8,0t8,0M25,18q4,-4 8,0t8,0" fill="none" stroke="#6FB6D8" stroke-width="1.2" stroke-linecap="round"/></pattern>
<pattern id="p-forest" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="3.4" fill="#86C27A"/><circle cx="17" cy="16" r="3.4" fill="#86C27A"/></pattern>
<pattern id="p-grid" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".3" stroke-width=".8"/></pattern>
<pattern id="p-grid-wide" width="${C}" height="${C}" patternUnits="userSpaceOnUse"><path d="M${C},0H0V${C}" fill="none" stroke="#4A4358" stroke-opacity=".09" stroke-width=".8"/></pattern>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="14"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="#E2F1CB"/>
<g id="terrain" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round">
${designed}
${woodSvg}
${beachSvg}
${waterSvg}
${seaSvg}
${riverSvg}
</g>
<rect id="gridWide" width="${W}" height="${H}" fill="url(#p-grid-wide)"/>
<g id="localRoads" fill="none" stroke-linecap="round" stroke-linejoin="round">${localRoadSvg}</g>
<g id="rail" fill="none">${railUnder}${railOver}</g>
<g id="roads" fill="none" stroke-linecap="round" stroke-linejoin="round">${mainRoadUnder}${mainRoadOver}</g>
<g id="zones" stroke="${INK}" stroke-width="1.3" fill-opacity=".86">${zoneSvg}</g>
<g id="g-grid" fill="url(#p-grid)">${gridSvg}</g>
<g id="g-streets" class="street">${streetSvg}</g>
<g id="g-regions" class="region">${regionSvg}</g>
<g id="g-labels" class="zl">${labelSvg}</g>
<g id="g-owners" class="own">${ownerSvg}</g>
<g transform="translate(${px(76.6)} ${px(5.2)})"><circle r="24" fill="#FFFDF6" stroke="${INK}" stroke-width="1.3"/><path d="M0,-18L6,0L0,18L-6,0Z" fill="#FFFDF6" stroke="${INK}" stroke-width="1.2"/><path d="M0,-18L6,0H-6Z" fill="#E8826A" stroke="${INK}" stroke-width="1.2"/><text y="-28" class="fx" font-size="13">N</text></g>
</g>
<rect x=".7" y=".7" width="${W - 1.4}" height="${H - 1.4}" rx="14" fill="none" stroke="${INK}" stroke-width="1.4"/>
</svg>`;

const zmCss = fs.readFileSync(path.join(REPO, 'zone-map/build/page.css'), 'utf8');
const zmRuntime = fs.readFileSync(path.join(REPO, 'zone-map/build/runtime.js'), 'utf8');
const cardsHtml = zones.map(z => `<article class="card"><h3><span class="sw${z.t === 'emp' ? ' sw-dash' : ''}" style="background:${TMETA[z.t].fill}"></span>${esc(z.label)}${z.owner ? ` · ${esc(z.owner)}` : ''}</h3><p>${esc(z.use)}</p></article>`).join('\n    ');
const zoneMapHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(town.name)} — Agent Town Zone Map</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${zmCss}${Object.entries(TMETA).map(([k, v]) => `.z-${k}{fill:${v.fill}}`).join('')}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>${esc(town.name)} Zone Map</h1>
      <p class="lede">${plan.designed ? `A designed miniature of ${esc(town.shortName)} on Agent Town's 80×56 lot grid: real places, arranged to be walked.` : `Generated from real OpenStreetMap data (${town.bbox.join(', ')}) onto Agent Town's 80×56 lot grid.`} <a href="${slug}-world-map.html">Open isometric World Map &rarr;</a></p>
    </div>
    <div class="toggle" role="group" aria-label="Map layers">
      <button id="tLabels" type="button" aria-pressed="true">Labels</button>
      <button id="tGrid" type="button" aria-pressed="true">Grid</button>
      <button id="tOwners" type="button" aria-pressed="true">Owners</button>
    </div>
  </header>
  <section aria-label="Map">
    <div class="mapbar">
      <p class="sec-note">1 square = 1 lot (80 × 56 lots). ${plan.designed ? 'Darker tints on the hills show height, up to the snow on Mt. Fuji.' : 'Real coastlines, rivers, woods, streets, and railways projected from OpenStreetMap.'}</p>
      <div class="zoom" role="group" aria-label="Zoom">
        <button id="zOut" type="button" aria-label="Zoom out">&minus;</button>
        <button id="zFit" type="button">Fit</button>
        <button id="zIn" type="button" aria-label="Zoom in">+</button>
        <span id="zPct" class="count" aria-live="polite">100%</span>
      </div>
    </div>
    <div class="paper" id="paper" tabindex="0" role="group" aria-label="Scrollable map">
${zoneMapSvg}
    </div>
  </section>
  <section>
    <div class="sec-head"><h2>Zones</h2><span class="count">${zones.length} zones${plan.designed ? '' : ` from ${plan.osmElementCount} OSM features`}</span></div>
    <div class="grid">
    ${cardsHtml}
    </div>
  </section>
</div>
<script>
${zmRuntime}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, `${slug}-zone-map.html`), zoneMapHtml);
// The standalone SVG has no page around it, so it carries the same label and zone styles itself
const svgCss = 'text{font-family:Fredoka,"Trebuchet MS",sans-serif;text-anchor:middle;paint-order:stroke;stroke-linejoin:round}' + zmCss.split('\n').filter(l => /^\.(zl|own|region|street|fx|z-emp)\b/.test(l)).join('').replace(/var\(--font-body\)/g, 'Inter,sans-serif') + Object.entries(TMETA).map(([k, v]) => `.z-${k}{fill:${v.fill}}`).join('');
fs.writeFileSync(path.join(outDir, `${slug}-zone-map.svg`), zoneMapSvg.replace('<svg ', '<svg width="1600" height="1120" ').replace('<defs>', `<style>${svgCss}</style>\n<defs>`));

// ---------- isometric world map: standalone 240x168 Isometric World Map HTML (<slug>-world-map.html) ----------
const wmDir = path.join(REPO, 'world-map/build');
const pixelEngine = fs.readFileSync(path.join(REPO, 'pixel-art/pixel-engine.js'), 'utf8');
const kitcore = fs.readFileSync(path.join(wmDir, 'kitcore.js'), 'utf8');
const zoneKit = fs.readFileSync(path.join(REPO, 'zone-kit/zone-elements.js'), 'utf8');
const worldRuntime = plan.hgt ? fs.readFileSync(path.join(__dirname, 'kamakura-kit.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'diorama-runtime.js'), 'utf8') : fs.readFileSync(path.join(__dirname, 'world-runtime.js'), 'utf8');
const appJs = fs.readFileSync(path.join(wmDir, 'app.js'), 'utf8');
const pageCss = fs.readFileSync(path.join(wmDir, 'page.css'), 'utf8');
let pageHtml = fs.readFileSync(path.join(wmDir, 'page.html'), 'utf8');
pageHtml = pageHtml
  .replace('<h1>Agent Town World Map</h1>', `<h1>${esc(town.shortName)} — Agent Town World Map</h1>`)
  .replace(
    'The whole town as it looks in the game: every zone of the plan filled in with buildings, streets, nature and a few residents.',
    `${plan.designed ? `A miniature ${esc(town.shortName)} between Mt. Fuji and the sea: the great shrine, temple gardens, Komachi-dori, the Enoden and the beach.` : `Generated from real OpenStreetMap geography of ${esc(town.name)} (${esc(town.region)}).`} Switch between Cartoon, Clean, and NES 8-bit styles. <a href="${slug}-zone-map.html">View 2D Zone Map &rarr;</a>`
  );

// Strip heavy svgVectors from embedded World plan to keep HTML crisp & fast
const worldPlan = Object.assign({}, plan);
delete worldPlan.svgVectors;

const worldScript = `(() => {\n'use strict';\nconst MAP_PLAN = ${JSON.stringify(worldPlan)};\n${pixelEngine}\n${kitcore}\n${zoneKit}\n${worldRuntime}\n${appJs}\n})();`;
if (/<\/script/i.test(worldScript)) throw new Error('worldScript contains closing script tag');

const worldMapHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(town.shortName)} — Agent Town World Map</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${pageCss}</style>
</head>
<body>
${pageHtml}
<script>
${worldScript}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(outDir, `${slug}-world-map.html`), worldMapHtml);

console.log(`Generated ${town.name} (${slug}):`);
console.log(`  zones: ${zones.length} (${['com', 'res', 'civ', 'inf', 'grn', 'ind', 'emp'].map(t => `${t}:${zones.filter(z => z.t === t).length}`).join(' ')})`);
console.log(`  plan.json: ${fs.statSync(path.join(outDir, 'plan.json')).size} bytes`);
console.log(`  ${slug}-zone-map.html: ${zoneMapHtml.length} bytes`);
console.log(`  ${slug}-world-map.html: ${worldMapHtml.length} bytes`);
}

module.exports = { writePages };
