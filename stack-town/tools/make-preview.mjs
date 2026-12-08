#!/usr/bin/env node
/** Build an offline interactive preview of Kamakura 3D (stack-town/preview.html)
 * that runs directly from a plain static file server with zero Cloudflare Worker needed.
 * Uses cloudflare-town/src/sim.ts in Node to record 180 live ticks of Kamakura residents
 * and plays them back at 1 real second = 10 town seconds (6000 ms per town minute) through the exact cloudflare-town/public/ app.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PLAN } from '../../cloudflare-town/src/default-plan.ts';
import { TownGrid } from '../../cloudflare-town/src/map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, createInitialState, stepSimulation, viewResidents } from '../../cloudflare-town/src/sim.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

const grid = new TownGrid(DEFAULT_PLAN);
const sim = createInitialState(DEFAULT_PLAN, grid);
// Advance to 9:00 AM (daytime, everyone awake and active around Kamakura)
while (sim.tick < 540) stepSimulation(sim, DEFAULT_PLAN, grid);

const initialSnapshot = {
  tick: sim.tick,
  realMsPerGameMinute: REAL_MS_PER_GAME_MINUTE,
  residents: viewResidents(sim),
  journal: sim.journal.slice(-200),
};
const diffs = [];
for (let i = 0; i < 120; i++) {
  const prevLen = sim.journal.length;
  stepSimulation(sim, DEFAULT_PLAN, grid);
  diffs.push({
    tick: sim.tick,
    residents: viewResidents(sim),
    newJournal: sim.journal.slice(prevLen),
  });
}

const offlineJs = `/* Auto-generated offline playback shim for Kamakura 3D preview (read-only simulation replay). */
window.OFFLINE_TOWN = (() => {
  const plan = ${JSON.stringify(DEFAULT_PLAN)};
  const snapshot = ${JSON.stringify(initialSnapshot)};
  const diffs = ${JSON.stringify(diffs)};
  return {
    plan,
    connect(onMsg, setLive) {
      let idx = 0;
      setTimeout(() => {
        onMsg({ type: 'snapshot', snapshot });
        setLive(true);
        setInterval(() => {
          const d = diffs[idx % diffs.length];
          idx++;
          onMsg({ type: 'diff', tick: d.tick, residents: d.residents, newJournal: idx <= diffs.length ? d.newJournal : [] });
        }, ${REAL_MS_PER_GAME_MINUTE});
      }, 20);
    },
  };
})();
`;

const pubDir = path.join(repoRoot, 'cloudflare-town', 'public');
const previewDataPath = path.join(repoRoot, 'stack-town', 'preview-data.js');
fs.writeFileSync(previewDataPath, offlineJs);

// Write stack-town/preview.html referencing cloudflare-town/public assets via relative paths
const indexHtml = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf8');
const previewHtml = indexHtml
  .replace('href="/styles.css"', 'href="../cloudflare-town/public/styles.css"')
  .replace('<script src="/engine.js"></script>', '<script src="./preview-data.js"></script>\n<script src="../cloudflare-town/public/engine.js"></script>')
  .replace('src="/stack-models-data.js"', 'src="../cloudflare-town/public/stack-models-data.js"')
  .replace('src="/stack-engine.js"', 'src="../cloudflare-town/public/stack-engine.js"')
  .replace('src="/observer.js"', 'src="../cloudflare-town/public/observer.js"')
  .replace('src="/app.js"', 'src="../cloudflare-town/public/app.js"');

const previewPath = path.join(repoRoot, 'stack-town', 'preview.html');
fs.writeFileSync(previewPath, previewHtml);
console.log(`Built ${path.relative(repoRoot, previewPath)} and ${path.relative(repoRoot, previewDataPath)} (${(offlineJs.length / 1024).toFixed(1)} KiB)`);
