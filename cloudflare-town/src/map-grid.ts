import type { TownPlan, ZoneDef } from './types.ts';
import { findSpots, type Spot } from './spots.ts';

// Tile vocabulary aligned with maps/scripts/tile-names.js (append only: plans store tile indexes)
export const TILE_NAMES = [
  'grass', 'meadow', 'sidewalk', 'road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction',
  'manhole', 'plaza', 'dirt', 'water', 'lake', 'path', 'gravel', 'sand', 'sandp', 'shallow',
  'deep', 'boardwalk', 'bridge', 'bridge-y', 'desert', 'dune', 'snow', 'rock', 'rockp',
  'forest', 'forestp', 'farmland', 'wheat', 'rail-x', 'xing', 'pitch', 'tarmac', 'lawn', 'track', 'walk',
  'rail-y', 'xing-y', 'rail-ne', 'rail-nw', 'rail-z', 'stone', 'stairs', 'stairs-x', 'wall', 'moss', 'zen', 'paddy',
  'lane', 'promenade', 'f-sakura', 'f-maple', 'f-bamboo', 'f-cedar', 'alpine', 'path-x', 'track-x',
] as const;

const tiles = (...names: Array<(typeof TILE_NAMES)[number]>) => new Set<number>(names.map(n => TILE_NAMES.indexOf(n)));
const SOLID_TILES = tiles('water', 'lake', 'shallow', 'deep', 'wall');
const FAST_TILES = tiles('sidewalk', 'plaza', 'path', 'path-x', 'gravel', 'boardwalk', 'bridge', 'bridge-y', 'walk', 'stone', 'stairs', 'stairs-x', 'lane', 'promenade', 'track', 'track-x');
const ROAD_TILES = tiles('road-x', 'road-y', 'crosswalk', 'crosswalk-y', 'junction', 'manhole', 'tarmac');
const RAIL_TILES = tiles('rail-x', 'xing', 'rail-y', 'xing-y', 'rail-ne', 'rail-nw', 'rail-z');
const PLANK_TILES = tiles('boardwalk', 'bridge', 'bridge-y'), WET_TILES = tiles('water', 'lake', 'shallow', 'deep');
const OPAQUE_TILES = tiles('rock', 'rockp', 'forest', 'forestp', 'f-sakura', 'f-maple', 'f-bamboo', 'f-cedar');

function decodeRle(rle: number[], out: Uint8Array): void {
  let p = 0;
  for (let i = 0; i < rle.length; i += 2) {
    const v = rle[i];
    const cnt = rle[i + 1];
    for (let k = 0; k < cnt && p < out.length; k++) out[p++] = v;
  }
}

export class TownGrid {
  readonly cols: number;
  readonly rows: number;
  readonly lotScale: number;
  readonly lotW: number;
  readonly lotH: number;
  readonly tile: Uint8Array;
  readonly reg: Uint8Array;
  readonly walkable: Uint8Array;
  readonly opaque: Uint8Array;
  readonly cost: Uint8Array; // scaled x10 (10 = 1.0)
  readonly zoneIdx: Int16Array;
  // Coarse 80x56 lot walkability & average cost for fast 2-level A*
  readonly lotWalkable: Uint8Array;
  readonly lotCost: Uint8Array;
  readonly zones: ZoneDef[];
  /** Places to stand, per zone in the order of the plan (spots.ts). */
  readonly spots: Spot[][];

  constructor(plan: TownPlan) {
    this.cols = plan.cols;
    this.rows = plan.rows;
    this.lotScale = plan.lotScale || 3;
    this.lotW = Math.ceil(this.cols / this.lotScale);
    this.lotH = Math.ceil(this.rows / this.lotScale);
    this.zones = plan.zones;

    const n = this.cols * this.rows;
    this.tile = new Uint8Array(n);
    this.reg = new Uint8Array(n);
    this.walkable = new Uint8Array(n);
    this.opaque = new Uint8Array(n);
    this.cost = new Uint8Array(n);
    this.zoneIdx = new Int16Array(n).fill(-1);

    decodeRle(plan.gridRle, this.tile);
    decodeRle(plan.regRle, this.reg);

    for (let i = 0; i < n; i++) {
      const t = this.tile[i];
      const solid = SOLID_TILES.has(t);
      this.walkable[i] = solid ? 0 : 1;
      this.opaque[i] = OPAQUE_TILES.has(t) ? 1 : 0;
      this.cost[i] = solid ? 255 : FAST_TILES.has(t) ? 10 : ROAD_TILES.has(t) ? 15 : RAIL_TILES.has(t) ? 22 : 13;
    }

    if (plan.solidRle) this.blockBuildings(plan.solidRle);

    // Tag tiles with owning zone index
    this.zones.forEach((z, zi) => {
      const x0 = z.x * this.lotScale;
      const y0 = z.y * this.lotScale;
      const x1 = Math.min(this.cols, (z.x + z.w) * this.lotScale);
      const y1 = Math.min(this.rows, (z.y + z.h) * this.lotScale);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = y * this.cols + x;
          if (this.walkable[idx]) this.zoneIdx[idx] = zi;
        }
      }
    });

    // Build coarse 80x56 lot navigation grid (4,480 nodes)
    const ln = this.lotW * this.lotH;
    this.lotWalkable = new Uint8Array(ln);
    this.lotCost = new Uint8Array(ln);
    for (let ly = 0; ly < this.lotH; ly++) {
      for (let lx = 0; lx < this.lotW; lx++) {
        let ok = 0;
        let sum = 0;
        for (let dy = 0; dy < this.lotScale; dy++) {
          for (let dx = 0; dx < this.lotScale; dx++) {
            const tx = lx * this.lotScale + dx;
            const ty = ly * this.lotScale + dy;
            if (tx < this.cols && ty < this.rows) {
              const i = ty * this.cols + tx;
              if (this.walkable[i]) {
                ok++;
                sum += this.cost[i];
              }
            }
          }
        }
        const li = ly * this.lotW + lx;
        this.lotWalkable[li] = ok >= 2 ? 1 : 0;
        // Crowded lots cost more, so long routes follow streets and lanes instead of squeezing past houses
        this.lotCost[li] = ok > 0 ? Math.round(sum / ok) + (plan.solidRle ? (this.lotScale * this.lotScale - ok) * 3 : 0) : 255;
      }
    }

    const ground = new Uint8Array(n), wet = (i: number) => i >= 0 && i < n && WET_TILES.has(this.tile[i]);
    for (let i = 0; i < n; i++) if (this.walkable[i] && !ROAD_TILES.has(this.tile[i]) && !RAIL_TILES.has(this.tile[i])) ground[i] = PLANK_TILES.has(this.tile[i]) ? 2 : wet(i + 1) || wet(i - 1) || wet(i + this.cols) || wet(i - this.cols) ? 3 : 1;
    this.spots = findSpots(plan, this.cols, this.rows, ground);
  }

  /**
   * Where in a zone somebody stands: at what they came for (`want`, the most important first), in view, and away from the others.
   * `taken` are the tiles where others stand or are on their way to. The same question always gets the same answer.
   */
  spotFor(zone: ZoneDef, want: string[], taken: Array<[number, number]>, luck: (i: number) => number): Spot {
    const all = this.spots[this.zones.indexOf(zone)] ?? []; let best: Spot | null = null, top = -1e9;
    all.forEach((s, i) => {
      const k = want.findIndex(t => s.tags.includes(t)); let v = (k < 0 ? 0 : 12 - 2 * Math.min(k, 4)) + (s.open ? 3 : 0) + luck(i) * 5;
      for (const [x, y] of taken) { const d = Math.max(Math.abs(s.x - x), Math.abs(s.y - y)); v -= d < 1 ? 60 : d < 2 ? 12 : d < 3 ? 3 : 0; }
      if (v > top) { top = v; best = s; }
    });
    if (best) return best;
    const [x, y] = this.zoneWalkableSpot(zone); return { x, y, tags: [], face: 0, open: true };
  }

  /** Buildings cannot be walked through, and neither can pockets of ground that no street leads to. */
  private blockBuildings(solidRle: number[]): void {
    const n = this.cols * this.rows, seen = new Uint8Array(n), solid = new Uint8Array(n), queue = new Int32Array(n);
    decodeRle(solidRle, solid);
    for (let i = 0; i < n; i++) if (solid[i]) { this.walkable[i] = 0; this.cost[i] = 255; }
    let best = 0, bestSize = 0, mark = 0;
    for (let s = 0; s < n && mark < 254; s++) {
      if (seen[s] || !this.walkable[s]) continue;
      mark++;
      let head = 0, tail = 0;
      queue[tail++] = s; seen[s] = mark;
      while (head < tail) {
        const i = queue[head++], x = i % this.cols;
        for (const j of [x > 0 ? i - 1 : -1, x < this.cols - 1 ? i + 1 : -1, i - this.cols, i + this.cols]) {
          if (j >= 0 && j < n && !seen[j] && this.walkable[j]) { seen[j] = mark; queue[tail++] = j; }
        }
      }
      if (tail > bestSize) { bestSize = tail; best = mark; }
    }
    for (let i = 0; i < n; i++) if (this.walkable[i] && seen[i] !== best) { this.walkable[i] = 0; this.cost[i] = 255; }
  }

  /** Total typed-array memory footprint in bytes (useful for DO RAM budgeting). */
  memoryBytes(): number {
    return (
      this.tile.byteLength +
      this.reg.byteLength +
      this.walkable.byteLength +
      this.opaque.byteLength +
      this.cost.byteLength +
      this.zoneIdx.byteLength +
      this.lotWalkable.byteLength +
      this.lotCost.byteLength
    );
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  isWalkable(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.walkable[y * this.cols + x] === 1;
  }

  /** The walkable tile nearest to the middle of a zone. People stand at `spotFor` instead. */
  zoneWalkableSpot(zone: ZoneDef, jitter = 0): [number, number] {
    const cx = Math.floor((zone.x + zone.w / 2) * this.lotScale);
    const cy = Math.floor((zone.y + zone.h / 2) * this.lotScale);
    for (let rad = 0; rad <= Math.max(zone.w, zone.h) * this.lotScale; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue;
          const x = cx + dx + ((jitter % 3) - 1);
          const y = cy + dy + (((jitter >> 1) % 3) - 1);
          if (this.isWalkable(x, y)) return [x, y];
        }
      }
    }
    return [Math.min(this.cols - 1, Math.max(0, cx)), Math.min(this.rows - 1, Math.max(0, cy))];
  }

  /** Bresenham line-of-sight blocked by opaque tiles (forest/rock walls), dimmed at night. */
  canSee(x0: number, y0: number, x1: number, y1: number, range: number, isNight = false): boolean {
    const effRange = isNight ? range * 0.65 : range;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    if (dist > effRange) return false;
    let cx = Math.round(x0), cy = Math.round(y0);
    const tx = Math.round(x1), ty = Math.round(y1);
    const dx = Math.abs(tx - cx), dy = Math.abs(ty - cy);
    const sx = cx < tx ? 1 : -1, sy = cy < ty ? 1 : -1;
    let err = dx - dy;
    let opaqueCount = 0;
    while (cx !== tx || cy !== ty) {
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; cx += sx; }
      if (e2 < dx) { err += dx; cy += sy; }
      if (cx === tx && cy === ty) break;
      if (this.inBounds(cx, cy) && this.opaque[cy * this.cols + cx]) {
        opaqueCount++;
        if (opaqueCount >= 2) return false;
      }
    }
    return true;
  }

  /** Hearing clarity: 2 = clear, 1 = muffled/rumor-drift, 0 = unheard. */
  hearClarity(x0: number, y0: number, x1: number, y1: number, range: number): 0 | 1 | 2 {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    if (dist > range) return 0;
    if (dist <= range * 0.55) return 2;
    return 1;
  }

  /**
   * 2-level hierarchical A*:
   * 1) Fast A* on the 80x56 lot grid (4,480 nodes) -> coarse waypoints in <0.5 ms.
   * 2) Local tile interpolation / short A* between coarse lots so DO CPU stays tiny.
   */
  findPath(sx: number, sy: number, gx: number, gy: number, maxSteps = 900): Array<[number, number]> {
    if (!this.isWalkable(gx, gy)) {
      const fallback = this.nearestWalkable(gx, gy);
      if (!fallback) return [];
      [gx, gy] = fallback;
    }
    if (sx === gx && sy === gy) return [];

    // Short distances: run bounded local tile A* directly
    if (Math.abs(gx - sx) + Math.abs(gy - sy) <= 24) {
      return this.tileAStar(sx, sy, gx, gy, 900);
    }

    // Coarse lot A* on 80x56
    const slx = Math.floor(sx / this.lotScale);
    const sly = Math.floor(sy / this.lotScale);
    const glx = Math.floor(gx / this.lotScale);
    const gly = Math.floor(gy / this.lotScale);
    const lotPath = this.coarseLotAStar(slx, sly, glx, gly);
    if (!lotPath.length) return this.tileAStar(sx, sy, gx, gy, 1500);

    // Expand coarse lot centers into crisp walkable tile steps
    const out: Array<[number, number]> = [];
    let cx = sx, cy = sy;
    for (let i = 0; i < lotPath.length && out.length < maxSteps; i++) {
      const [lx, ly] = lotPath[i];
      const last = i === lotPath.length - 1;
      const [tx, ty] = last ? [gx, gy] : this.lotSpot(lx, ly);
      let stepPts = this.walkLine(cx, cy, tx, ty);
      const end = stepPts.length ? stepPts[stepPts.length - 1] : [cx, cy];
      // A building in the way: go around it, or skip this waypoint and aim for the next one
      if (end[0] !== tx || end[1] !== ty) stepPts = this.tileAStar(cx, cy, tx, ty, last ? 2500 : 220);
      for (const p of stepPts) {
        if (out.length >= maxSteps) break;
        out.push(p);
        cx = p[0];
        cy = p[1];
      }
    }
    if (cx === gx && cy === gy) return out;
    // The coarse route led into a dead end (an inlet, a river without a bridge): search the whole map instead
    return this.tileAStar(sx, sy, gx, gy, this.cols * this.rows).slice(0, maxSteps);
  }

  /** Walkable tile closest to the middle of a lot. */
  private lotSpot(lx: number, ly: number): [number, number] {
    const s = this.lotScale, mx = lx * s + 1, my = ly * s + 1;
    let best: [number, number] = [Math.min(this.cols - 1, mx), Math.min(this.rows - 1, my)], bd = 1e9;
    for (let y = ly * s; y < (ly + 1) * s; y++) for (let x = lx * s; x < (lx + 1) * s; x++) {
      const d = Math.abs(x - mx) + Math.abs(y - my);
      if (d < bd && this.isWalkable(x, y)) { bd = d; best = [x, y]; }
    }
    return best;
  }

  private nearestWalkable(x: number, y: number): [number, number] | null {
    for (let r = 1; r <= 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (this.isWalkable(x + dx, y + dy)) return [x + dx, y + dy];
        }
      }
    }
    return null;
  }

  private walkLine(x0: number, y0: number, x1: number, y1: number): Array<[number, number]> {
    const pts: Array<[number, number]> = [];
    let cx = x0, cy = y0;
    let guard = 0;
    while ((cx !== x1 || cy !== y1) && guard++ < 24) {
      const dx = Math.sign(x1 - cx);
      const dy = Math.sign(y1 - cy);
      let nx = cx, ny = cy;
      if (Math.abs(x1 - cx) >= Math.abs(y1 - cy) && dx !== 0 && this.isWalkable(cx + dx, cy)) {
        nx = cx + dx;
      } else if (dy !== 0 && this.isWalkable(cx, cy + dy)) {
        ny = cy + dy;
      } else if (dx !== 0 && this.isWalkable(cx + dx, cy)) {
        nx = cx + dx;
      } else if (dx !== 0 && dy !== 0 && this.isWalkable(cx + dx, cy + dy)) {
        nx = cx + dx; ny = cy + dy;
      } else {
        break;
      }
      cx = nx; cy = ny;
      pts.push([cx, cy]);
    }
    return pts;
  }

  private coarseLotAStar(sx: number, sy: number, gx: number, gy: number): Array<[number, number]> {
    const W = this.lotW, H = this.lotH, N = W * H;
    const start = sy * W + sx, goal = gy * W + gx;
    const gScore = new Int32Array(N).fill(1e9);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    // Tiny binary min-heap [f, nodeIdx]
    const heapF: number[] = [0];
    const heapN: number[] = [start];
    gScore[start] = 0;

    const push = (f: number, node: number) => {
      let i = heapF.length;
      heapF.push(f); heapN.push(node);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        [heapN[p], heapN[i]] = [heapN[i], heapN[p]];
        i = p;
      }
    };
    const pop = (): number => {
      const top = heapN[0];
      const lf = heapF.pop()!;
      const ln = heapN.pop()!;
      if (heapF.length) {
        heapF[0] = lf; heapN[0] = ln;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heapF.length && heapF[l] < heapF[m]) m = l;
          if (r < heapF.length && heapF[r] < heapF[m]) m = r;
          if (m === i) break;
          [heapF[i], heapF[m]] = [heapF[m], heapF[i]];
          [heapN[i], heapN[m]] = [heapN[m], heapN[i]];
          i = m;
        }
      }
      return top;
    };

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let visited = 0;
    while (heapF.length && visited++ < 3500) {
      const cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) {
        const res: Array<[number, number]> = [];
        let c = cur;
        while (c !== -1 && c !== start) {
          res.push([c % W, Math.floor(c / W)]);
          c = came[c];
        }
        res.reverse();
        return res;
      }
      const cx = cur % W, cy = Math.floor(cur / W);
      const cg = gScore[cur];
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (closed[ni] || (!this.lotWalkable[ni] && ni !== goal)) continue;
        const ng = cg + this.lotCost[ni];
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          came[ni] = cur;
          push(ng + (Math.abs(gx - nx) + Math.abs(gy - ny)) * 10, ni);
        }
      }
    }
    return [];
  }

  private tileAStar(sx: number, sy: number, gx: number, gy: number, budget: number): Array<[number, number]> {
    const W = this.cols, H = this.rows;
    const start = sy * W + sx, goal = gy * W + gx;
    const gMap = new Map<number, number>([[start, 0]]);
    const came = new Map<number, number>();
    const closed = new Set<number>();
    const open: Array<[number, number]> = [[0, start]]; // binary min-heap of [f, tile]
    const push = (e: [number, number]) => {
      let i = open.push(e) - 1;
      for (let p = (i - 1) >> 1; i > 0 && open[p][0] > open[i][0]; i = p, p = (i - 1) >> 1) [open[p], open[i]] = [open[i], open[p]];
    };
    const pop = (): number => {
      const top = open[0][1], end = open.pop()!;
      if (open.length) {
        open[0] = end;
        for (let i = 0; ;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < open.length && open[l][0] < open[m][0]) m = l;
          if (r < open.length && open[r][0] < open[m][0]) m = r;
          if (m === i) break;
          [open[i], open[m]] = [open[m], open[i]];
          i = m;
        }
      }
      return top;
    };
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let visited = 0;
    while (open.length && visited++ < budget) {
      const cur = pop();
      if (closed.has(cur)) continue;
      closed.add(cur);
      if (cur === goal) {
        const res: Array<[number, number]> = [];
        let c: number | undefined = cur;
        while (c !== undefined && c !== start) {
          res.push([c % W, Math.floor(c / W)]);
          c = came.get(c);
        }
        res.reverse();
        return res;
      }
      const cx = cur % W, cy = Math.floor(cur / W);
      const cg = gMap.get(cur) ?? 1e9;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        if (!this.isWalkable(nx, ny)) continue;
        const ni = ny * W + nx;
        if (closed.has(ni)) continue;
        const ng = cg + this.cost[ni];
        if (ng < (gMap.get(ni) ?? 1e9)) {
          gMap.set(ni, ng);
          came.set(ni, cur);
          push([ng + (Math.abs(gx - nx) + Math.abs(gy - ny)) * 10, ni]);
        }
      }
    }
    return [];
  }
}
