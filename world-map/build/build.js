const fs = require('fs'), d = __dirname, rd = f => fs.readFileSync(d + '/' + f, 'utf8');
const ready = fs.existsSync(d + '/../../zone-kit/zone-elements.js'), zk = ready ? fs.readFileSync(d + '/../../zone-kit/zone-elements.js', 'utf8') : '';
const pe = fs.readFileSync(d + '/../../pixel-art/pixel-engine.js', 'utf8');
const script = `(() => {\n'use strict';\n// ---------- art kit core (copied from agent-town-kit.html) ----------\n${rd('kitcore.js')}\n// ---------- 8-bit pixel engine (pixel-art/pixel-engine.js) ----------\n${pe}\n${zk ? '// ---------- zone elements (zonekit/zone-elements.js) ----------\n' + zk + '\n' : ''}${rd('world.js')}\n${rd('app.js')}\n})();`;
if (/<\/script/i.test(script)) throw new Error('script contains a closing script tag');
const html = `<title>Agent Town World Map</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
<style>
${rd('page.css')}</style>

${rd('page.html')}
<script>
${script}
</script>
`;
fs.writeFileSync(d + '/../agent-town-world-map.html', html); fs.writeFileSync(d + '/page-script.js', script);
console.log('wrote', html.length, 'bytes, zonekit', ready);
