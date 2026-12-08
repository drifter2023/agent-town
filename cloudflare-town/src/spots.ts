import type { TownPlan } from './types.ts';
import { POSTS } from './life.ts';

/**
 * Where people stand. Every zone gets up to 16 spots, spread out and next to what they are for: the end of the pier, a market stall,
 * a shop front, a bench, the court before a shrine. They are worked out from the map as it is, so the map itself does not change
 * (a changed map would start the town again at day 1), and they are the same after every restart.
 */
export interface Spot { x: number; y: number; tags: string[]; face: -1 | 0 | 1; open: boolean } // face: towards its object, on the screen. open: no building hides it from the viewer
export const MAX_SPOTS = 16;

// [object, tags, how far in front of it people stand]. The first match counts. A shop also gets the name on its sign: 'shop:bakery'.
const USES: Array<[RegExp, string, number]> = [
  [/^shop\|(\w+)/, 'shop shop:$1', 3], [/^k?market\||^z:market-tent|^p:fruitstand|^z:farm-stand|^z:seafood-shack|^p:icecream|^z:tiki-bar/, 'stall', 1],
  [/^(house|block|beachhouse)\|/, 'door', 1], [/^(hall|stage|buddha|bell|pagoda|torii|gate)\|/, 'court', 2], [/^teahouse\||^z:gazebo|^z:bandstand/, 'tea court', 1],
  [/^school\|/, 'school front', 1], [/^library\|/, 'library front', 1], [/^b:hospital|^z:hospital-sign|^z:recovery-garden/, 'hospital front', 1], [/^b:postoffice|^p:postbox/, 'post front', 1],
  [/^(cityhall|station|halt|boathouse|kura|lighthouse)\||^b:/, 'front', 1],
  [/^z:(climbing|seesaw|sandbox|basketball|bleachers)|^p:(swing|slide|goal)/, 'play', 1],
  [/^p:(bench|cafetable|deckchair)|^z:picnic-table|^parasol\|/, 'seat', 1],
  [/^z:(net-rack|harbor-crane|crate-stack|containers|workshop|forklift|rowboat|canoe|swan-boat|surf-rack)|^p:(barrel|crate|tent)|^z:camp/, 'gear', 1],
  [/^(hydra|tea|great)\||^tree\|niwaki|^z:(garden|topiary|sunflowers|pumpkins)|^n:flowerbed/, 'garden', 1], [/^z:(grand-fountain|statue|flag-plaza|street-clock|trail-sign)|^toro\||^fox\||^lamp\|jp/, 'sight', 1],
];
// How far a thing reaches up, in pixels, for those that could hide a person standing behind them
const TALL: Array<[RegExp, number]> = [[/^shop|^house|^kura|^teahouse|^bell|^halt|^library|^beachhouse/, 84], [/^hall|^buddha|^cityhall|^block|^lighthouse/, 160], [/^pagoda/, 250], [/^gate|^stage|^station|^school|^boathouse|^market|^b:/, 105], [/^great/, 110], [/^tree\|(?!palm|niwaki)/, 72], [/^z:(gazebo|bandstand|workshop|harbor-crane|market-tent|containers)/, 64]];

const unrle = (rle: number[], out: { [i: number]: number; length: number }): void => { let p = 0; for (let i = 0; i < rle.length; i += 2) for (let k = 0; k < rle[i + 1] && p < out.length; k++) out[p++] = rle[i]; };

/** `ground`: 0 nobody stands here (road, rails, water, walls), 1 fine, 2 on planks over the water, 3 at the water's edge. */
export function findSpots(plan: TownPlan, cols: number, rows: number, ground: Uint8Array): Spot[][] {
  const n = cols * rows, L = plan.lotScale || 3, occ = new Uint8Array(n), tall = new Uint8Array(n), bulk = new Uint8Array(n), near = new Map<number, Array<[string, number]>>(); // tile -> [tag, face]
  const hgt = new Float32Array((cols + 1) * (rows + 1));
  if (plan.hgt) { const d = new Int16Array(hgt.length); unrle(plan.hgt, d); let v = 0; for (let i = 0; i < d.length; i++) { v += d[i]; hgt[i] = v * (plan.hgtUnit || 4); } }
  const O = plan.objs ?? [];
  for (let p = 0; p < O.length; p += 7) {
    const [, x, y, w, h] = O.slice(p, p + 5), key = `${plan.objKinds![O[p]]}|${plan.objVars![O[p + 5]]}`, up = TALL.find(t => t[0].test(key))?.[1] ?? 0;
    const x0 = Math.floor(x + 0.001), y0 = Math.floor(y + 0.001), x1 = Math.ceil(x + w - 0.001), y1 = Math.ceil(y + h - 0.001);
    for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) if (a >= 0 && b >= 0 && a < cols && b < rows) { const i = b * cols + a; occ[i] = 1; if (up > tall[i]) tall[i] = up; if (up > 72 || /^(teahouse|beachhouse|market)/.test(key)) bulk[i] = 1; }
    const use = USES.find(u => u[0].test(key)); if (!use) continue;
    const tags = use[1].replace('$1', key.match(use[0])![1] ?? '').split(' '), east = /\/e(\/|$)/.test(key), far = use[2];
    const put = (a: number, b: number) => { if (a < 0 || b < 0 || a >= cols || b >= rows) return; const i = b * cols + a, face = Math.sign((x + w / 2 - y - h / 2) - (a - b)); let l = near.get(i); if (!l) near.set(i, l = []); for (const t of tags) l.push([t, face]); };
    for (let k = 0; k < far; k++) { // the two sides that the viewer sees, the one with the door first
      if (!east) for (let a = x0; a < x1; a++) put(a, y1 + k);
      if (east || !/^(shop|house)/.test(key)) for (let b = y0; b < y1; b++) put(x1 + k, b);
    }
  }
  const at = (x: number, y: number) => hgt[y * (cols + 1) + x];
  /** How many of the things in front would cover somebody standing here. */
  const cover = (x: number, y: number): number => {
    let c = 0; const z = at(x, y);
    for (let k = 1; k <= 7; k++) for (const [a, b] of [[x + k, y + k], [x + k, y + k - 1], [x + k - 1, y + k]]) {
      if (a >= cols || b >= rows) continue;
      const i = b * cols + a, rise = at(a, b) - z, up = tall[i] + rise, side = a - x !== b - y; if (up <= 32 * k - (side ? 16 : 0) - 4) continue;
      c += bulk[i] ? (side ? 2 : 4) : tall[i] && !side ? 1 : rise > 32 * k ? 3 : 0;
    }
    return c;
  };
  return plan.zones.map(z => {
    const x0 = z.x * L, y0 = z.y * L, x1 = Math.min(cols, (z.x + z.w) * L), y1 = Math.min(rows, (z.y + z.h) * L), list: Array<Spot & { v: number }> = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * cols + x; if (!ground[i] || occ[i]) continue;
      const by = near.get(i) ?? [], tags = [...new Set(by.map(t => t[0]))], hid = cover(x, y);
      if (ground[i] === 2) { // out over the water, as far from the land as a pier leads
        let land = false; for (let b = Math.max(0, y - 5); b <= Math.min(rows - 1, y + 5) && !land; b++) for (let a = Math.max(0, x - 5); a <= Math.min(cols - 1, x + 5); a++) if (ground[b * cols + a] & 1) { land = true; break; }
        tags.push('pier'); if (!land) tags.push('end');
      }
      if (ground[i] === 3) tags.push('shore');
      const first = by.find(t => t[1]);
      list.push({ x, y, tags, face: (first ? first[1] : 0) as Spot['face'], open: hid < 2, v: (tags.length ? 3 : 0) + (tags.includes('end') ? 3 : 0) - hid * 1.5 - (y === y0 || x === x0 || y === y1 - 1 || x === x1 - 1 ? 0.6 : 0) });
    }
    const out: Spot[] = [], used = new Map<string, number>(), must = Object.values(POSTS).filter(p => p.work === z.label || p.stops?.includes(z.label)).flatMap(p => [p.spots[0], p.spots[0]]); // whoever works here finds room at their work
    while (out.length < MAX_SPOTS) { // the best one left: useful, in view, far from the others, and of a kind that is still rare here
      let best = -1, top = -1e9; const job = must.pop();
      list.forEach((s, i) => {
        if (job && !s.tags.includes(job)) return;
        let d = 9; for (const o of out) d = Math.min(d, Math.max(Math.abs(o.x - s.x), Math.abs(o.y - s.y))); if (d < 2) return;
        const rare = s.tags.length ? Math.max(...s.tags.map(t => 3 / (1 + (used.get(t) ?? 0)))) : 0, v = s.v + rare + Math.min(d, 7) * 0.7; if (v > top) { top = v; best = i; }
      });
      if (best < 0 && job) continue;
      if (best < 0 || out.length >= 8 && top < 1) break;
      const { v: _v, ...s } = list[best]; out.push(s); for (const t of s.tags) used.set(t, (used.get(t) ?? 0) + 1);
    }
    return out;
  });
}
