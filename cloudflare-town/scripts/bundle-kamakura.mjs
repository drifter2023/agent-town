#!/usr/bin/env node
/**
 * Strips heavy 2D SVG vectors from maps/<slug>/plan.json and writes a compact
 * runtime plan module into cloudflare-town/src/default-plan.ts (~45 KB).
 *
 * Usage: node scripts/bundle-kamakura.mjs [slug]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const slug = process.argv[2] || 'kamakura';
const planPath = path.resolve(__dirname, `../../maps/${slug}/plan.json`);
const outPath = path.resolve(__dirname, '../src/default-plan.ts');

const raw = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const compact = {
  slug: raw.slug,
  name: raw.name,
  shortName: raw.shortName,
  region: raw.region,
  archetype: raw.archetype,
  bbox: raw.bbox,
  cols: 240,
  rows: 168,
  lotScale: 3,
  gridRle: raw.gridRle,
  regRle: raw.regRle,
  zones: raw.zones.map((z, i) => ({
    id: `z${i}`,
    t: z.t,
    x: z.x,
    y: z.y,
    w: z.w,
    h: z.h,
    label: z.label,
    owner: z.owner || null,
    style: z.style || null,
    kind: z.kind || z.t,
    use: z.use || '',
  })),
  regions: raw.regions || [],
  streets: raw.streets || [],
};

const content = `// Auto-generated from maps/${slug}/plan.json by scripts/bundle-kamakura.mjs\nimport type { TownPlan } from './types.ts';\n\nexport const DEFAULT_PLAN: TownPlan = ${JSON.stringify(compact)};\n`;
fs.writeFileSync(outPath, content);
console.log(`Bundled ${slug} plan -> ${outPath} (${content.length} bytes, ${compact.zones.length} zones)`);
