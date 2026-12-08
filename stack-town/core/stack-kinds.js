/* Stack Town object resolver & procedural voxel builders. No DOM.
 *
 * Resolves every placed object on the Kamakura map (all 125 objKinds + decks + forest trees +
 * residents) to a model spec. If a real carved model exists in ModelBank (built from
 * stack-town/models/ via the sprite-stacking skill), it is used first; otherwise a clean,
 * footprint-matched procedural voxel stack in Kamakura's palette stands in.
 *
 * Every volume uses odd (w, l) dimensions so rotation centres on a whole voxel with zero wobble.
 */
(function (root) {
'use strict';
const ST = root.StackTown || (root.StackTown = {});
const { V, HK, abgr, shade, mix, hash } = ST;

const odd = n => { const k = Math.max(3, Math.round(n)); return (k & 1) ? k : k + 1; };
const rngOf = seed => {
  let a = (Math.imul((seed | 0) + 1, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

// ---------------------------------------------------------------- voxel canvas helper
function Vol(w, l, n, vpt) {
  this.w = odd(w); this.l = odd(l); this.n = Math.max(1, Math.round(n));
  this.vpt = vpt || V;
  this.col = new Uint32Array(this.w * this.l * this.n);
}
Vol.prototype.set = function (x, y, z, c) {
  if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.l || z >= this.n) return;
  this.col[(z * this.l + y) * this.w + x] = c;
};
Vol.prototype.box = function (x0, y0, z0, x1, y1, z1, c) {
  const xa = Math.max(0, Math.floor(x0)), xb = Math.min(this.w, Math.ceil(x1));
  const ya = Math.max(0, Math.floor(y0)), yb = Math.min(this.l, Math.ceil(y1));
  const za = Math.max(0, Math.floor(z0)), zb = Math.min(this.n, Math.ceil(z1));
  for (let z = za; z < zb; z++) {
    const zo = z * this.l * this.w;
    for (let y = ya; y < yb; y++) this.col.fill(c, zo + y * this.w + xa, zo + y * this.w + xb);
  }
};
Vol.prototype.ell = function (cx, cy, cz, rx, ry, rz, c) {
  const xa = Math.max(0, Math.floor(cx - rx)), xb = Math.min(this.w - 1, Math.ceil(cx + rx));
  const ya = Math.max(0, Math.floor(cy - ry)), yb = Math.min(this.l - 1, Math.ceil(cy + ry));
  const za = Math.max(0, Math.floor(cz - rz)), zb = Math.min(this.n - 1, Math.ceil(cz + rz));
  for (let z = za; z <= zb; z++) {
    const dz = (z - cz) / Math.max(0.5, rz), dz2 = dz * dz;
    if (dz2 > 1) continue;
    const zo = z * this.l * this.w;
    for (let y = ya; y <= yb; y++) {
      const dy = (y - cy) / Math.max(0.5, ry), dy2 = dy * dy + dz2;
      if (dy2 > 1) continue;
      for (let x = xa; x <= xb; x++) {
        const dx = (x - cx) / Math.max(0.5, rx);
        if (dx * dx + dy2 <= 1) this.col[zo + y * this.w + x] = c;
      }
    }
  }
};
Vol.prototype.cyl = function (cx, cy, z0, z1, r, c) {
  const xa = Math.max(0, Math.floor(cx - r)), xb = Math.min(this.w - 1, Math.ceil(cx + r));
  const ya = Math.max(0, Math.floor(cy - r)), yb = Math.min(this.l - 1, Math.ceil(cy + r));
  const za = Math.max(0, Math.floor(z0)), zb = Math.min(this.n, Math.ceil(z1));
  const r2 = r * r;
  for (let z = za; z < zb; z++) {
    const zo = z * this.l * this.w;
    for (let y = ya; y <= yb; y++) {
      const dy = y - cy;
      for (let x = xa; x <= xb; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) this.col[zo + y * this.w + x] = c;
      }
    }
  }
};
Vol.prototype.cone = function (cx, cy, z0, z1, r0, r1, c) {
  const za = Math.max(0, Math.floor(z0)), zb = Math.min(this.n, Math.ceil(z1)), h = Math.max(1, zb - za);
  for (let z = za; z < zb; z++) {
    const t = (z - za) / h, r = r0 + (r1 - r0) * t;
    if (r < 0.3) continue;
    this.cyl(cx, cy, z, z + 1, r, c);
  }
};
Vol.prototype.gableRoof = function (x0, y0, x1, y1, z0, rh, col, wallCol, alongX) {
  const edge = shade(col, 0.74), ridge = shade(col, 0.86), stripe = shade(col, 0.9);
  for (let dz = 0; dz < rh; dz++) {
    const t = dz / Math.max(1, rh - 1), c = dz === 0 ? edge : dz === rh - 1 ? ridge : (dz % 3 === 0 ? stripe : col);
    if (alongX) {
      const span = (y1 - y0) / 2, ins = Math.floor(t * Math.max(0, span - 1.5));
      this.box(x0, y0 + ins, z0 + dz, x1, y1 - ins, z0 + dz + 1, c);
      if (wallCol && dz > 0 && y1 - y0 - 2 * ins > 4) {
        this.box(x0 + 1, y0 + ins + 2, z0 + dz, x0 + 2, y1 - ins - 2, z0 + dz + 1, wallCol);
        this.box(x1 - 2, y0 + ins + 2, z0 + dz, x1 - 1, y1 - ins - 2, z0 + dz + 1, wallCol);
      }
    } else {
      const span = (x1 - x0) / 2, ins = Math.floor(t * Math.max(0, span - 1.5));
      this.box(x0 + ins, y0, z0 + dz, x1 - ins, y1, z0 + dz + 1, c);
      if (wallCol && dz > 0 && x1 - x0 - 2 * ins > 4) {
        this.box(x0 + ins + 2, y0 + 1, z0 + dz, x1 - ins - 2, y0 + 2, z0 + dz + 1, wallCol);
        this.box(x0 + ins + 2, y1 - 2, z0 + dz, x1 - ins - 2, y1 - 1, z0 + dz + 1, wallCol);
      }
    }
  }
};
Vol.prototype.hipRoof = function (x0, y0, x1, y1, z0, rh, col, kick) {
  const edge = shade(col, 0.72), ridge = shade(col, 0.85), stripe = shade(col, 0.9);
  const w = x1 - x0, l = y1 - y0, m = Math.min(w, l) / 2 - 1.5;
  for (let dz = 0; dz < rh; dz++) {
    const t = dz / Math.max(1, rh - 1), curve = kick ? Math.pow(t, 0.78) : t;
    const ins = Math.floor(curve * Math.max(0, m));
    const c = dz === 0 ? edge : dz === rh - 1 ? ridge : (dz % 3 === 0 ? stripe : col);
    this.box(x0 + ins, y0 + ins, z0 + dz, x1 - ins, y1 - ins, z0 + dz + 1, c);
  }
};

// ---------------------------------------------------------------- palettes (matching kamakura-kit.js)
const INK = abgr('#3B2F45');
const WHITE = abgr('#FFFFFF');
const GLASS = abgr('#BFE3F5');
const GLINT = abgr('#EAF7FC');
const SHOJI = abgr('#FFF6E0');
const KOSHI = abgr('#4A382F');
const VERM = abgr('#E2503A');
const VERMD = abgr('#B93A2C');
const SLATE = abgr('#6E7B92');
const COPPER = abgr('#6FAE9A');
const TIMBER = abgr('#8A5F42');
const PLASTER = abgr('#FBF3E2');
const STONE = abgr('#C9C4BA');
const GOLD = abgr('#F2C14E');
const BRONZE = abgr('#5B8E7D');

const HOUSE_STY = {
  old: { wall: ['#8E6748', '#A47A55', '#7A5842'], up: ['#F3E8D2', '#EADBC0'], roof: ['#7C899F', '#6C7890', '#8C7A70'], win: 'koshi' },
  garden: { wall: ['#FFF4E2', '#F7E7CC', '#EEF0E4'], up: ['#FFF9EE', '#F4E5CB'], roof: ['#B9705A', '#CC8560', '#7893A6'], win: 'glass' },
  sea: { wall: ['#FFFFFF', '#F4FAFA', '#FFF7EC'], up: ['#FFFFFF', '#FFF9F0'], roof: ['#4FA9B8', '#F08A70', '#5D9FD0'], win: 'glass' },
  hill: { wall: ['#B98E66', '#E7D6B8', '#A67A54'], up: ['#F1E4CA', '#E6D3B0'], roof: ['#6E9A7C', '#5F8A74', '#8AA67A'], win: 'shoji' },
  modern: { wall: ['#FFFFFF', '#ECEFF2', '#DFE3E8'], up: ['#C8A078', '#5E6776', '#FFFFFF'], roof: ['#C9CFD8', '#DADFE5'], win: 'glass' },
};

const SHOP_STY = {
  bakery: { wall: '#FFD9C9', roof: '#BE7C4E', awn: ['#F58FAD', '#FFFFFF'], noren: '#C87846' },
  coffee: { wall: '#FFF5E6', roof: '#6C7890', awn: ['#4FAA7C', '#FFFFFF'], noren: '#5A4236' },
  matcha: { wall: '#F4F2E4', roof: '#5F7C6A', awn: ['#68A357', '#FFFFFF'], noren: '#4E8248' },
  tea: { wall: '#F2E7D0', roof: '#6E7B92', awn: ['#769E6B', '#FFF8E8'], noren: '#4E7D54' },
  dango: { wall: '#FFF1DC', roof: '#7C899F', awn: ['#E2503A', '#FFFFFF'], noren: '#D95A4A' },
  gelato: { wall: '#FFF5F7', roof: '#6FB3E8', awn: ['#F28BB0', '#FFFFFF'], noren: '#6FB3E8' },
  bento: { wall: '#FBEBD6', roof: '#7A6858', awn: ['#E89048', '#FFFFFF'], noren: '#3D4F7A' },
  flowers: { wall: '#F4F7EA', roof: '#C47864', awn: ['#88C46E', '#FFFFFF'], noren: '#E888A8' },
  records: { wall: '#E8EEF5', roof: '#4E5A70', awn: ['#4D8BD6', '#F7CF5A'], noren: '#3D4F7A' },
  books: { wall: '#F3E5CE', roof: '#7A5844', awn: ['#7C5A40', '#FFF6E0'], noren: '#5E4638' },
  crafts: { wall: '#EFE4D2', roof: '#6C7890', awn: ['#C9784E', '#FFF6E0'], noren: '#3F6A8A' },
  ramen: { wall: '#F7E7CE', roof: '#6C7890', awn: ['#E2503A', '#FFF6E0'], noren: '#D94436' },
};

const BLOCK_COL = {
  white: '#F4F5F7', peach: '#FAD7C2', mint: '#D4EFE0', sky: '#D4E7F5', cream: '#F7EEDB', brick: '#D69A82', hotel: '#F2E5D2', ward: '#F4F8FA',
};

const TREE_PAL = {
  oak: ['#5AA052', '#73BA64', '#468240'],
  sakura: ['#F7B2C8', '#FBD0DE', '#E490AE'],
  maple: ['#E66D42', '#F49650', '#C44D32'],
  pine: ['#437E52', '#5A9B64', '#336240'],
  cedar: ['#3A724E', '#4F8D62', '#2B563A'],
  willow: ['#74B86A', '#92D07E', '#589852'],
  olive: ['#7FA062', '#9BB87A', '#62804A'],
  bamboo: ['#69B258', '#87CC6E', '#4C8E40'],
  ginkgo: ['#F2C94E', '#FCE07A', '#D6A634'],
  niwaki: ['#4D8C54', '#68AA68', '#396E40'],
};

const SKIN = { Light: '#FBE0CB', Warm: '#F2C9A5', Tan: '#D9A177', Deep: '#A8714E' };
const HAIR = { Black: '#2E2633', Brown: '#7A4A2E', Chestnut: '#A0522D', Blonde: '#E8C46A', Pink: '#F28BB0', 'Blue-gray': '#6F86A8', White: '#ECE8F2' };
const OUTFIT = { Coral: '#F2836B', Mint: '#6CC9A0', Sky: '#6FB3E8', Lilac: '#B59AE6', Sun: '#F7CF5A', Navy: '#3D4F7A', Rose: '#F28BB0', Forest: '#4E8A5C' };
const FUR = { Cream: '#F6E3C5', Ginger: '#F2A049', Red: '#D9643E', Golden: '#F2C96B', Brown: '#A9744B', Cocoa: '#7A5238', Gray: '#A7A9B8', Charcoal: '#4A4656', White: '#FAF7F2', Pink: '#F7B5CB', Mint: '#9EDDBE', Sky: '#9CCBEE' };

function paintWindows(vol, x0, x1, yFront, yBack, z0, z1, winCol, count) {
  const span = x1 - x0;
  const n = Math.max(1, count || Math.floor(span / 8));
  for (let i = 0; i < n; i++) {
    const cx = Math.round(x0 + (i + 0.5) * span / n);
    const hw = Math.max(1, Math.min(2, Math.floor(span / (n * 3))));
    vol.box(cx - hw, yFront, z0, cx + hw + 1, yFront + 1, z1, winCol);
    if (z1 - z0 >= 3) vol.set(cx - hw, yFront, z1 - 1, GLINT);
    if (yBack >= 0) vol.box(cx - hw, yBack, z0, cx + hw + 1, yBack + 1, z1, winCol);
  }
}

// ---------------------------------------------------------------- procedural builders
function buildHouse(vpt, wt, ht, style, seed) {
  const r = rngOf(seed), st = HOUSE_STY[style] || HOUSE_STY.garden;
  const vw = odd(wt * vpt), vl = odd(ht * vpt);
  const two = style === 'modern' ? r() < 0.78 : r() < 0.58;
  const z1 = Math.round(vpt * 0.92), z2 = two ? Math.round(vpt * 0.72) : 0, rh = style === 'modern' ? 3 : Math.round(vpt * 0.72);
  const baseH = style === 'hill' ? 3 : 2;
  const vol = new Vol(vw, vl, baseH + z1 + z2 + rh + 2, vpt);
  const wall = abgr(pick(r, st.wall)), up = abgr(pick(r, st.up)), roof = abgr(pick(r, st.roof));
  const winC = st.win === 'shoji' ? SHOJI : st.win === 'koshi' ? KOSHI : GLASS;
  const doorC = abgr(style === 'sea' ? '#3F8FA6' : style === 'old' ? '#7A5236' : '#A0603E');
  const m = 2, x0 = m, x1 = vol.w - m, y0 = m, y1 = vol.l - m;
  // stone foundation
  vol.box(x0 - 1, y0 - 1, 0, x1 + 1, y1 + 1, baseH, STONE);
  // ground floor
  vol.box(x0, y0, baseH, x1, y1, baseH + z1, wall);
  // front door (+y)
  const dx = Math.floor((x0 + x1) / 2);
  vol.box(dx - 2, y1 - 1, baseH, dx + 2, y1, baseH + Math.min(z1 - 2, 10), doorC);
  paintWindows(vol, x0 + 2, x1 - 2, y1 - 1, y0, baseH + 4, baseH + Math.min(z1 - 2, 9), winC, Math.max(2, Math.round(wt)));
  // side windows
  for (let sy = y0 + 4; sy < y1 - 4; sy += 9) {
    vol.box(x0, sy, baseH + 4, x0 + 1, sy + 4, baseH + Math.min(z1 - 2, 9), winC);
    vol.box(x1 - 1, sy, baseH + 4, x1, sy + 4, baseH + Math.min(z1 - 2, 9), winC);
  }
  let zt = baseH + z1;
  if (two) {
    // eave band between floors
    vol.box(x0 - 1, y0 - 1, zt - 1, x1 + 1, y1 + 1, zt + 1, shade(roof, 0.85));
    vol.box(x0, y0, zt + 1, x1, y1, zt + z2, up);
    paintWindows(vol, x0 + 2, x1 - 2, y1 - 1, y0, zt + 3, zt + z2 - 2, winC, Math.max(2, Math.round(wt)));
    zt += z2;
  }
  if (style === 'modern') {
    vol.box(x0 - 1, y0 - 1, zt, x1 + 1, y1 + 1, zt + 2, roof);
    vol.box(x0 + 1, y0 + 1, zt + 1, x1 - 1, y1 - 1, zt + 2, shade(roof, 0.86));
  } else if (style === 'hill' || r() < 0.35) {
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, zt, rh, roof, style === 'old');
  } else {
    vol.gableRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, zt, rh, roof, two ? up : wall, vol.w >= vol.l);
  }
  return vol;
}

function buildShop(vpt, wt, ht, sub, seed) {
  const st = SHOP_STY[sub] || SHOP_STY.coffee;
  const vw = odd(wt * vpt), vl = odd(ht * vpt);
  const z1 = Math.round(vpt * 1.0), z2 = Math.round(vpt * 0.72), rh = Math.round(vpt * 0.65);
  const vol = new Vol(vw, vl, z1 + z2 + rh + 4, vpt);
  const wall = abgr(st.wall), roof = abgr(st.roof), awnA = abgr(st.awn[0]), awnB = abgr(st.awn[1]), nor = abgr(st.noren);
  const x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 3;
  vol.box(x0, y0, 0, x1, y1, 2, STONE);
  vol.box(x0, y0, 2, x1, y1, z1, wall);
  // big storefront window & door on +y
  vol.box(x0 + 3, y1 - 1, 4, x1 - 7, y1, z1 - 3, GLASS);
  vol.box(x1 - 6, y1 - 1, 2, x1 - 2, y1, z1 - 3, abgr('#7A5236'));
  // striped awning projecting forward (+y)
  for (let x = x0 + 1; x < x1 - 1; x++) {
    const c = (((x - x0) >> 1) & 1) ? awnB : awnA;
    vol.box(x, y1, z1 - 3, x + 1, y1 + 2, z1 - 1, c);
    vol.box(x, y1 + 1, z1 - 4, x + 1, y1 + 3, z1 - 2, shade(c, 0.92));
  }
  // noren accent under awning
  vol.box(x1 - 6, y1, z1 - 5, x1 - 2, y1 + 1, z1 - 3, nor);
  // sign board above awning
  vol.box(x0 + 3, y1 - 1, z1, x1 - 3, y1 + 1, z1 + 3, shade(awnA, 0.9));
  // upper storey
  vol.box(x0, y0, z1, x1, y1, z1 + z2, mix(wall, WHITE, 0.25));
  paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, z1 + 4, z1 + z2 - 2, GLASS, Math.max(2, Math.round(wt)));
  vol.gableRoof(x0 - 1, y0 - 1, x1 + 1, y1 + 1, z1 + z2, rh, roof, wall, vol.w >= vol.l);
  return vol;
}

function buildBlock(vpt, wt, ht, colKey, floors, isWard) {
  const vw = odd(wt * vpt), vl = odd(ht * vpt), fl = Math.max(2, Math.min(7, floors || 4));
  const fh = Math.round(vpt * 0.62), H = 2 + fl * fh + 6;
  const vol = new Vol(vw, vl, H, vpt);
  const wall = abgr(isWard ? '#F4F8FA' : (BLOCK_COL[colKey] || '#F4F5F7'));
  const trim = shade(wall, 0.84), roof = abgr('#CFD5DE'), x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 2;
  vol.box(x0, y0, 0, x1, y1, 2, STONE);
  vol.box(x0, y0, 2, x1, y1, 2 + fl * fh, wall);
  for (let f = 0; f < fl; f++) {
    const z0 = 2 + f * fh;
    vol.box(x0 - 1, y0 - 1, z0, x1 + 1, y1 + 1, z0 + 1, trim);
    if (f > 0) paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, z0 + 2, z0 + fh - 2, GLASS, Math.max(2, Math.round(wt * 1.3)));
    else {
      const mx = (x0 + x1) >> 1;
      vol.box(mx - 3, y1 - 1, z0 + 1, mx + 3, y1, z0 + fh - 1, GLASS);
      vol.box(mx - 4, y1, z0 + fh - 2, mx + 4, y1 + 2, z0 + fh - 1, isWard ? VERM : SLATE);
    }
  }
  const zt = 2 + fl * fh;
  vol.box(x0, y0, zt, x1, y1, zt + 3, trim);
  vol.box(x0 + 2, y0 + 2, zt + 1, x1 - 2, y1 - 2, zt + 3, roof);
  vol.box(x0 + 4, y0 + 4, zt + 3, Math.min(x1 - 4, x0 + 12), Math.min(y1 - 4, y0 + 10), zt + 6, shade(roof, 0.85));
  if (isWard) {
    const mx = (x0 + x1) >> 1, rz = zt - 4;
    vol.box(mx - 1, y1 - 1, rz - 2, mx + 2, y1, rz + 3, VERM);
    vol.box(mx - 3, y1 - 1, rz, mx + 4, y1, rz + 1, VERM);
  }
  return vol;
}

function buildHall(vpt, wt, ht, variant) {
  const isShrine = /shrine/.test(variant), isBrown = /brown/.test(variant);
  const vw = odd(wt * vpt), vl = odd(ht * vpt);
  const pod = 5, wallH = Math.round(vpt * 1.15), rh = Math.round(vpt * 1.25);
  const vol = new Vol(vw, vl, pod + wallH + rh + 3, vpt);
  const x0 = 4, x1 = vol.w - 4, y0 = 4, y1 = vol.l - 4;
  const colWall = isShrine ? VERM : isBrown ? TIMBER : PLASTER;
  const colRoof = isShrine ? COPPER : SLATE;
  // stone podium + front steps
  vol.box(x0 - 2, y0 - 2, 0, x1 + 2, y1 + 2, pod, STONE);
  const mx = (x0 + x1) >> 1;
  vol.box(mx - 6, y1 + 1, 0, mx + 7, y1 + 4, pod - 1, shade(STONE, 1.06));
  vol.box(x0, y0, pod, x1, y1, pod + wallH, colWall);
  // pillars & shoji/open front
  vol.box(mx - 7, y1 - 1, pod + 1, mx + 8, y1, pod + wallH - 3, isShrine ? abgr('#4A2820') : SHOJI);
  for (let px = x0 + 1; px < x1; px += Math.max(6, Math.round((x1 - x0) / 5))) {
    vol.box(px, y1 - 1, pod, px + 2, y1 + 1, pod + wallH, isShrine ? VERM : TIMBER);
  }
  // sweeping irimoya roof
  vol.hipRoof(x0 - 4, y0 - 4, x1 + 4, y1 + 4, pod + wallH, rh, colRoof, true);
  // gold ridge ornaments
  vol.box(x0 + 6, (y0 + y1) >> 1, pod + wallH + rh - 1, x0 + 9, ((y0 + y1) >> 1) + 2, pod + wallH + rh + 2, GOLD);
  vol.box(x1 - 9, (y0 + y1) >> 1, pod + wallH + rh - 1, x1 - 6, ((y0 + y1) >> 1) + 2, pod + wallH + rh + 2, GOLD);
  return vol;
}

function buildPagoda(vpt, wt, ht, variant) {
  const red = /red/.test(variant);
  const vw = odd(wt * vpt), vl = odd(ht * vpt), tiers = 3;
  const vol = new Vol(vw, vl, Math.round(vpt * 4.4), vpt);
  const cx = vol.w >> 1, cy = vol.l >> 1, col = red ? VERM : PLASTER, roof = SLATE;
  vol.box(cx - 14, cy - 14, 0, cx + 15, cy + 15, 4, STONE);
  let z = 4;
  for (let t = 0; t < tiers; t++) {
    const bw = Math.max(5, 11 - t * 2), rw = bw + 6;
    vol.box(cx - bw, cy - bw, z, cx + bw + 1, cy + bw + 1, z + 10, col);
    vol.box(cx - 2, cy + bw, z + 2, cx + 3, cy + bw + 1, z + 8, TIMBER);
    z += 10;
    vol.hipRoof(cx - rw, cy - rw, cx + rw + 1, cy + rw + 1, z, 7, roof, true);
    z += 6;
  }
  // spire (sorin)
  vol.box(cx - 1, cy - 1, z, cx + 2, cy + 2, vol.n - 1, GOLD);
  return vol;
}

function buildBuddha(vpt, wt, ht) {
  const vw = odd(wt * vpt), vl = odd(ht * vpt);
  const vol = new Vol(vw, vl, Math.round(vpt * 3.1), vpt);
  const cx = vol.w >> 1, cy = vol.l >> 1, brL = shade(BRONZE, 1.1), brD = shade(BRONZE, 0.82);
  // stone base & lotus pedestal
  vol.box(cx - 18, cy - 16, 0, cx + 19, cy + 17, 7, STONE);
  vol.ell(cx, cy, 9, 15, 13, 3.5, brD);
  // crossed legs / knees
  vol.ell(cx, cy + 2, 13, 14, 11, 5, BRONZE);
  // torso & draped robe
  vol.ell(cx, cy, 23, 10, 8, 10, BRONZE);
  vol.ell(cx - 1, cy + 2, 21, 7, 6, 7, brL);
  // folded hands in lap
  vol.ell(cx, cy + 7, 16, 5, 3, 3, brL);
  // head & ushnisha
  vol.ell(cx, cy + 1, 37, 6.5, 6, 7, BRONZE);
  vol.ell(cx, cy, 44, 3.2, 3, 2.5, brD);
  return vol;
}

function buildTorii(vpt, wt, ht, variant) {
  const stone = /stone/.test(variant);
  const vw = odd(Math.max(1.2, wt) * vpt), vl = odd(Math.max(0.8, ht) * vpt);
  const H = Math.round(Math.min(3.2, 1.4 + wt * 0.25) * vpt);
  const vol = new Vol(vw, vl, H, vpt);
  const col = stone ? STONE : VERM, topCol = stone ? shade(STONE, 0.82) : INK, foot = stone ? shade(STONE, 0.78) : INK;
  const cy = vol.l >> 1, span = Math.max(6, Math.floor((vol.w - 6) * 0.38)), cx = vol.w >> 1;
  const pr = Math.max(1, Math.min(2, Math.round(wt * 0.4)));
  // two pillars
  for (const px of [cx - span, cx + span]) {
    vol.box(px - pr - 1, cy - pr - 1, 0, px + pr + 2, cy + pr + 2, 4, foot);
    vol.box(px - pr, cy - pr, 4, px + pr + 1, cy + pr + 1, H - 5, col);
  }
  // lower lintel (nuki)
  vol.box(cx - span - 4, cy - 1, H - 10, cx + span + 5, cy + 2, H - 7, col);
  // centre tablet
  vol.box(cx - 2, cy - 1, H - 8, cx + 3, cy + 2, H - 4, foot);
  // upper curved lintel (kasagi)
  vol.box(cx - span - 6, cy - 2, H - 5, cx + span + 7, cy + 3, H - 2, col);
  vol.box(cx - span - 7, cy - 2, H - 2, cx + span + 8, cy + 3, H, topCol);
  return vol;
}

function buildGate(vpt, wt, ht, variant) {
  const vw = odd(wt * vpt), vl = odd(ht * vpt), low = /low/.test(variant);
  const H = low ? Math.round(vpt * 2.1) : Math.round(vpt * 2.9);
  const vol = new Vol(vw, vl, H, vpt);
  const x0 = 3, x1 = vol.w - 3, y0 = 3, y1 = vol.l - 3, mx = (x0 + x1) >> 1;
  // left & right piers leaving open passage in centre
  const gap = Math.max(6, Math.round((x1 - x0) * 0.24));
  vol.box(x0, y0, 0, mx - gap, y1, 14, TIMBER);
  vol.box(mx + gap, y0, 0, x1, y1, 14, TIMBER);
  vol.box(x0, y0, 12, x1, y1, 16, TIMBER);
  if (!low) {
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 16, 6, SLATE, true);
    vol.box(x0 + 4, y0 + 2, 22, x1 - 4, y1 - 2, 30, PLASTER);
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 30, H - 30, SLATE, true);
  } else {
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 16, H - 16, SLATE, true);
  }
  return vol;
}

function buildTree(vpt, kind, seed, scale) {
  const pal = TREE_PAL[kind] || TREE_PAL.oak;
  const c0 = abgr(pal[0]), c1 = abgr(pal[1]), c2 = abgr(pal[2]), trunk = abgr(kind === 'bamboo' ? '#589C4E' : '#7A5038');
  const sc = scale || 1, r = rngOf(seed);
  if (kind === 'cedar' || kind === 'pine') {
    const w = odd(Math.round(17 * sc)), h = Math.round((kind === 'cedar' ? 36 : 29) * sc);
    const vol = new Vol(w, w, h, vpt), cx = vol.w >> 1;
    vol.cyl(cx, cx, 0, Math.round(h * 0.35), Math.max(1.2, 1.8 * sc), trunk);
    for (let t = 0; t < 3; t++) {
      const z0 = Math.round(h * (0.2 + t * 0.22)), z1 = Math.round(h * (0.55 + t * 0.22));
      vol.cone(cx, cx, z0, z1, (w * 0.46) * (1 - t * 0.2), 1, t === 2 ? c1 : t === 0 ? c2 : c0);
    }
    return vol;
  }
  if (kind === 'bamboo') {
    const w = odd(13), h = Math.round(32 * sc), vol = new Vol(w, w, h, vpt), cx = vol.w >> 1;
    for (const [dx, dy] of [[-2, -2], [2, -1], [-1, 2], [2, 2]]) {
      vol.box(cx + dx, cx + dy, 0, cx + dx + 2, cx + dy + 2, h - 4, trunk);
      vol.ell(cx + dx, cx + dy, h - 5, 3.2, 3.2, 4, c1);
    }
    return vol;
  }
  const w = odd(Math.round(19 * sc)), h = Math.round(28 * sc);
  const vol = new Vol(w, w, h, vpt), cx = vol.w >> 1, rad = w * 0.42;
  vol.cyl(cx, cx, 0, Math.round(h * 0.46), Math.max(1.4, 2.0 * sc), trunk);
  vol.ell(cx, cx, Math.round(h * 0.62), rad, rad, rad * 0.85, c0);
  vol.ell(cx - 2, cx + 1, Math.round(h * 0.72), rad * 0.75, rad * 0.75, rad * 0.65, c1);
  vol.ell(cx + 2, cx - 2, Math.round(h * 0.56), rad * 0.68, rad * 0.68, rad * 0.55, c2);
  if (r() < 0.5) vol.ell(cx + 1, cx + 2, Math.round(h * 0.76), rad * 0.55, rad * 0.55, rad * 0.48, c1);
  return vol;
}

function buildTrain(vpt, wt, ht, variant) {
  const enoden = /enoden/.test(variant), vw = odd(wt * vpt), vl = odd(ht * vpt);
  const vol = new Vol(vw, vl, 16, vpt);
  const body = abgr(enoden ? '#428A5B' : '#DCE2EA'), stripe = abgr(enoden ? '#F7E9B8' : '#4FA46A');
  const roof = abgr('#9CA4B2'), under = abgr('#484D5C');
  const alongX = vol.w >= vol.l;
  const x0 = alongX ? 2 : 3, x1 = alongX ? vol.w - 2 : vol.w - 3;
  const y0 = alongX ? 3 : 2, y1 = alongX ? vol.l - 3 : vol.l - 2;
  vol.box(x0, y0, 0, x1, y1, 3, under);
  vol.box(x0, y0, 3, x1, y1, 13, body);
  vol.box(x0, y0, 6, x1, y1, 9, stripe);
  vol.box(x0 + 1, y0 + 1, 13, x1 - 1, y1 - 1, 15, roof);
  // windows along length
  if (alongX) {
    for (let x = x0 + 3; x < x1 - 4; x += 6) {
      vol.box(x, y0, 8, x + 4, y0 + 1, 12, GLASS);
      vol.box(x, y1 - 1, 8, x + 4, y1, 12, GLASS);
    }
  } else {
    for (let y = y0 + 3; y < y1 - 4; y += 6) {
      vol.box(x0, y, 8, x0 + 1, y + 4, 12, GLASS);
      vol.box(x1 - 1, y, 8, x1, y + 4, 12, GLASS);
    }
  }
  return vol;
}

function buildVehicle(vpt, wt, ht, kind, seed) {
  const vw = odd(Math.max(1, wt) * vpt), vl = odd(Math.max(1, ht) * vpt);
  const isBus = /bus|fire|ambulance|tractor/.test(kind);
  const vol = new Vol(vw, vl, isBus ? 15 : 11, vpt);
  const r = rngOf(seed);
  const pal = kind === 'fire' ? '#E24438' : kind === 'ambulance' ? '#FFFFFF' : kind === 'school-bus' ? '#F5C443' : kind === 'bus' ? '#589AD6' : kind === 'tractor' ? '#D95638' : pick(r, ['#E86F5C', '#5C9ED6', '#F4C958', '#68B88C', '#FFFFFF', '#A99CE2']);
  const body = abgr(pal), dark = abgr('#3A3848');
  const alongX = vol.w >= vol.l;
  const x0 = alongX ? 2 : 4, x1 = alongX ? vol.w - 2 : vol.w - 4;
  const y0 = alongX ? 4 : 2, y1 = alongX ? vol.l - 4 : vol.l - 2;
  vol.box(x0 + 1, y0, 0, x1 - 1, y1, 2, dark);
  vol.box(x0, y0, 2, x1, y1, isBus ? 12 : 6, body);
  if (isBus) {
    vol.box(x0 + 1, y0, 7, x1 - 1, y1, 11, GLASS);
    vol.box(x0 + 1, y0 + 1, 12, x1 - 1, y1 - 1, 14, shade(body, 0.92));
    if (kind === 'ambulance') vol.box(x0, y0, 5, x1, y1, 7, VERM);
    if (kind === 'fire' || kind === 'ambulance') vol.box((x0 + x1) >> 1 - 1, (y0 + y1) >> 1 - 1, 13, ((x0 + x1) >> 1) + 2, ((y0 + y1) >> 1) + 2, 15, VERM);
  } else {
    const cx0 = alongX ? x0 + 3 : x0 + 1, cx1 = alongX ? x1 - 3 : x1 - 1;
    const cy0 = alongX ? y0 + 1 : y0 + 3, cy1 = alongX ? y1 - 1 : y1 - 3;
    vol.box(cx0, cy0, 6, cx1, cy1, 10, GLASS);
    vol.box(cx0 + 1, cy0 + 1, 9, cx1 - 1, cy1 - 1, 11, body);
  }
  return vol;
}

function buildDeck(vpt, kind, ax, ed, dz, dp) {
  const w = odd(vpt), l = odd(vpt), rise = Math.round(Math.abs(dz || 0));
  const thick = Math.max(3, Math.round(dp || 4));
  const vol = new Vol(w, l, thick + rise + 7, vpt);
  const surf = kind === 'road' ? abgr('#7C8294') : kind === 'rail' ? abgr('#9A6E4C') : kind === 'red' ? VERM : kind === 'stone' ? STONE : abgr('#C99A66');
  const railC = kind === 'red' ? VERM : kind === 'stone' ? shade(STONE, 0.88) : kind === 'road' ? abgr('#E8E4DA') : abgr('#9A6E4C');
  const leg = abgr('#6E5544');
  // pilings
  vol.box(1, 1, 0, 3, 3, thick, leg);
  vol.box(w - 3, 1, 0, w - 1, 3, thick, leg);
  vol.box(1, l - 3, 0, 3, l - 1, thick, leg);
  vol.box(w - 3, l - 3, 0, w - 1, l - 1, thick, leg);
  // sloped deck planks
  for (let i = 0; i < (ax === 'y' ? l : w); i++) {
    const t = i / Math.max(1, (ax === 'y' ? l : w) - 1);
    const z = thick + Math.round((dz >= 0 ? t : 1 - t) * rise);
    if (ax === 'y') {
      vol.box(0, i, z - 2, w, i + 1, z + 1, surf);
      if (!ed || ed.includes('l') || ed === 'both' || ed === '') vol.box(0, i, z + 1, 2, i + 1, z + 5, railC);
      if (!ed || ed.includes('r') || ed === 'both' || ed === '') vol.box(w - 2, i, z + 1, w, i + 1, z + 5, railC);
    } else {
      vol.box(i, 0, z - 2, i + 1, l, z + 1, surf);
      if (!ed || ed.includes('l') || ed === 'both' || ed === '') vol.box(i, 0, z + 1, i + 1, 2, z + 5, railC);
      if (!ed || ed.includes('r') || ed === 'both' || ed === '') vol.box(i, l - 2, z + 1, i + 1, l, z + 5, railC);
    }
  }
  return vol;
}

function buildFence(vpt, wt, ht, variant) {
  const vw = odd(Math.max(0.35, wt) * vpt), vl = odd(Math.max(0.35, ht) * vpt);
  const style = variant.split('/')[0];
  const h = style === 'wall' ? 10 : style === 'hedge' ? 9 : 8;
  const vol = new Vol(vw, vl, h, vpt);
  const col = style === 'red' ? VERM : style === 'wall' ? STONE : style === 'bamboo' ? abgr('#B6A468') : style === 'hedge' ? abgr('#57964E') : abgr('#F7F4EC');
  const cap = style === 'wall' ? SLATE : style === 'red' ? VERMD : shade(col, 0.85);
  const alongX = vol.w >= vol.l;
  if (alongX) {
    const cy = vol.l >> 1;
    vol.box(0, cy - 1, 0, vol.w, cy + 2, h - 1, col);
    vol.box(0, cy - 1, h - 1, vol.w, cy + 2, h, cap);
  } else {
    const cx = vol.w >> 1;
    vol.box(cx - 1, 0, 0, cx + 2, vol.l, h - 1, col);
    vol.box(cx - 1, 0, h - 1, cx + 2, vol.l, h, cap);
  }
  return vol;
}

function buildResident(vpt, preset, frame) {
  const vol = new Vol(11, 11, 22, vpt);
  const cx = 5, cy = 5;
  const isAnimal = !!preset.species && preset.species !== 'human';
  const skin = abgr(isAnimal ? (FUR[preset.fur] || '#F2A049') : (SKIN[preset.skin] || '#FBE0CB'));
  const hair = abgr(isAnimal ? (FUR[preset.fur] || '#A9744B') : (HAIR[preset.hairColor] || '#2E2633'));
  const outfit = abgr(OUTFIT[preset.outfitColor] || '#6FB3E8');
  const pants = shade(outfit, 0.62);
  const shoe = abgr('#483834');
  // 4-frame stride offset along +y (front)
  const stride = [0, 1, 0, -1][frame & 3];
  // legs & shoes
  vol.box(cx - 2, cy - 1 + stride, 0, cx, cy + 1 + stride, 2, shoe);
  vol.box(cx + 1, cy - 1 - stride, 0, cx + 3, cy + 1 - stride, 2, shoe);
  vol.box(cx - 2, cy - 1 + stride, 2, cx, cy + 1 + stride, 6, pants);
  vol.box(cx + 1, cy - 1 - stride, 2, cx + 3, cy + 1 - stride, 6, pants);
  // torso
  vol.box(cx - 2, cy - 2, 6, cx + 3, cy + 2, 13, outfit);
  // arms swinging opposite legs
  vol.box(cx - 3, cy - 1 - stride, 7, cx - 2, cy + 1 - stride, 12, outfit);
  vol.box(cx + 3, cy - 1 + stride, 7, cx + 4, cy + 1 + stride, 12, outfit);
  vol.set(cx - 3, cy - stride, 6, skin);
  vol.set(cx + 3, cy + stride, 6, skin);
  // head (front faces +y)
  vol.box(cx - 2, cy - 2, 13, cx + 3, cy + 3, 19, skin);
  // eyes on front face (+y = cy + 2)
  vol.set(cx - 1, cy + 2, 16, INK);
  vol.set(cx + 1, cy + 2, 16, INK);
  // hair / species ears
  if (!isAnimal) {
    vol.box(cx - 3, cy - 3, 18, cx + 4, cy + 3, 21, hair);
    vol.box(cx - 3, cy - 3, 14, cx + 4, cy, 19, hair);
  } else {
    const sp = preset.species;
    if (sp === 'rabbit') {
      vol.box(cx - 2, cy - 1, 19, cx, cy + 1, 22, skin);
      vol.box(cx + 1, cy - 1, 19, cx + 3, cy + 1, 22, skin);
    } else if (sp === 'owl') {
      vol.box(cx - 2, cy + 2, 15, cx + 3, cy + 3, 18, WHITE);
      vol.set(cx - 1, cy + 2, 16, INK); vol.set(cx + 1, cy + 2, 16, INK);
      vol.set(cx, cy + 2, 15, GOLD);
    } else {
      vol.box(cx - 3, cy - 1, 18, cx - 1, cy + 1, 21, hair);
      vol.box(cx + 2, cy - 1, 18, cx + 4, cy + 1, 21, hair);
      // tail on back (-y)
      vol.box(cx - 1, cy - 4, 6, cx + 2, cy - 2, 10, hair);
    }
  }
  return vol;
}

// Generic structured builder for all remaining Kamakura landmarks, civic buildings, nature, and props
function buildGeneric(vpt, kind, wt, ht, variant, seed) {
  const r = rngOf(seed);
  const vw = odd(Math.max(0.7, wt) * vpt), vl = odd(Math.max(0.7, ht) * vpt);
  const cx = vw >> 1, cy = vl >> 1;

  // Civic & special buildings
  if (kind === 'k:cityhall') {
    const vol = new Vol(vw, vl, 44, vpt), x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 2;
    vol.box(x0, y0, 0, x1, y1, 22, abgr('#FFF6E4'));
    paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, 4, 10, GLASS, Math.round(wt));
    paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, 13, 19, GLASS, Math.round(wt));
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 22, 10, abgr('#5E8C7A'), false);
    vol.box(cx - 6, cy - 6, 30, cx + 7, cy + 7, 39, abgr('#FFF8EA'));
    vol.hipRoof(cx - 7, cy - 7, cx + 8, cy + 8, 39, 5, abgr('#5E8C7A'), false);
    return vol;
  }
  if (kind === 'k:library' || kind === 'k:school' || kind === 'k:station' || kind === 'k:halt' || kind === 'k:market') {
    const col = kind === 'k:library' ? '#D9A98A' : kind === 'k:school' ? '#FFF2D8' : kind === 'k:market' ? '#F4E5CA' : '#F4EFE4';
    const rCol = kind === 'k:library' ? '#5E7483' : kind === 'k:school' ? '#B96452' : kind === 'k:market' ? '#5A8C74' : '#4E6B8A';
    const H = kind === 'k:school' ? 34 : 30;
    const vol = new Vol(vw, vl, H, vpt), x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 2;
    vol.box(x0, y0, 0, x1, y1, 2, STONE);
    vol.box(x0, y0, 2, x1, y1, H - 10, abgr(col));
    paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, 6, 12, GLASS, Math.max(2, Math.round(wt * 1.1)));
    vol.gableRoof(x0 - 1, y0 - 1, x1 + 1, y1 + 1, H - 10, 10, abgr(rCol), abgr(col), vol.w >= vol.l);
    return vol;
  }
  if (kind === 'k:lighthouse') {
    const vol = new Vol(vw, vl, 52, vpt);
    vol.box(cx - 8, cy - 8, 0, cx + 9, cy + 9, 5, STONE);
    vol.cone(cx, cy, 5, 40, 6.5, 4.2, WHITE);
    vol.cyl(cx, cy, 18, 25, 5.6, VERM);
    vol.cyl(cx, cy, 38, 41, 5.2, shade(STONE, 0.85));
    vol.cyl(cx, cy, 41, 47, 3.6, abgr('#FFE89A'));
    vol.cone(cx, cy, 47, 52, 4.4, 0.5, VERM);
    return vol;
  }
  if (kind === 'k:kura') {
    const vol = new Vol(vw, vl, 28, vpt);
    vol.box(3, 3, 0, vol.w - 3, vol.l - 3, 8, abgr('#484856'));
    vol.box(3, 3, 8, vol.w - 3, vol.l - 3, 18, WHITE);
    vol.box(cx - 3, vol.l - 4, 2, cx + 4, vol.l - 3, 11, abgr('#3A3642'));
    vol.gableRoof(1, 1, vol.w - 1, vol.l - 1, 18, 10, SLATE, WHITE, true);
    return vol;
  }
  if (kind === 'k:bell' || kind === 'k:stage' || kind === 'k:teahouse' || kind === 'k:boathouse' || kind === 'k:beachhouse') {
    const col = kind === 'k:beachhouse' ? '#FFFFFF' : kind === 'k:teahouse' ? '#EAD9B6' : '#C99A66';
    const rCol = kind === 'k:beachhouse' ? pick(r, ['#58B7C4', '#F2836B', '#F2C14E']) : kind === 'k:teahouse' ? '#C2A067' : '#6E7B92';
    const vol = new Vol(vw, vl, 28, vpt), x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 2;
    vol.box(x0, y0, 0, x1, y1, 4, abgr('#B98C60'));
    if (kind === 'k:bell' || kind === 'k:stage') {
      for (const [px, py] of [[x0 + 1, y0 + 1], [x1 - 3, y0 + 1], [x0 + 1, y1 - 3], [x1 - 3, y1 - 3]]) vol.box(px, py, 4, px + 2, py + 2, 18, TIMBER);
      if (kind === 'k:bell') vol.cyl(cx, cy, 8, 16, 3.2, BRONZE);
    } else {
      vol.box(x0 + 1, y0 + 1, 4, x1 - 1, y1 - 1, 17, abgr(col));
      paintWindows(vol, x0 + 3, x1 - 3, y1 - 2, y0 + 1, 7, 14, SHOJI, 2);
    }
    vol.hipRoof(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 17, 10, abgr(rCol), kind !== 'k:beachhouse');
    return vol;
  }
  if (kind === 'k:platform') {
    const vol = new Vol(vw, vl, 16, vpt);
    vol.box(1, 1, 0, vol.w - 1, vol.l - 1, 5, STONE);
    vol.box(2, 2, 4, vol.w - 2, vol.l - 2, 5, GOLD);
    const alongX = vol.w >= vol.l;
    for (let t = 6; t < (alongX ? vol.w : vol.l) - 6; t += 18) {
      if (alongX) vol.box(t, cy - 1, 5, t + 2, cy + 2, 14, SLATE);
      else vol.box(cx - 1, t, 5, cx + 2, t + 2, 14, SLATE);
    }
    vol.box(2, 2, 14, vol.w - 2, vol.l - 2, 16, abgr('#D4DCE6'));
    return vol;
  }
  if (kind === 'k:tunnel') {
    const vol = new Vol(vw, vl, 24, vpt);
    vol.box(1, 1, 0, vol.w - 1, vol.l - 1, 22, abgr('#8E8A84'));
    vol.box(cx - 6, 0, 0, cx + 7, vol.l, 15, abgr('#2C2836'));
    vol.box(0, 0, 21, vol.w, vol.l, 24, abgr('#5E9852'));
    return vol;
  }
  if (kind.startsWith('b:')) {
    const colMap = { 'b:hospital': ['#F7FAFC', '#E2503A'], 'b:police': ['#E8EEF5', '#3D4F7A'], 'b:postoffice': ['#FBF3E2', '#E2503A'], 'b:firestation': ['#F2D2C4', '#D94436'], 'b:warehouse': ['#D2CCC4', '#6E7B92'] };
    const [wc, rc] = colMap[kind] || ['#F7EEDB', '#B9705A'];
    const vol = new Vol(vw, vl, 32, vpt), x0 = 2, x1 = vol.w - 2, y0 = 2, y1 = vol.l - 2;
    vol.box(x0, y0, 0, x1, y1, 22, abgr(wc));
    paintWindows(vol, x0 + 3, x1 - 3, y1 - 1, y0, 12, 18, GLASS, Math.max(2, Math.round(wt)));
    vol.box(cx - 3, y1 - 1, 0, cx + 4, y1, 10, abgr(rc));
    vol.gableRoof(x0 - 1, y0 - 1, x1 + 1, y1 + 1, 22, 9, abgr(rc), abgr(wc), vol.w >= vol.l);
    return vol;
  }

  // Nature & outdoor props
  if (kind === 'k:hydra') {
    const vol = new Vol(11, 11, 8, vpt), bl = abgr(pick(r, ['#7AAEE8', '#A996E8', '#E89AC2', '#8EC8E8']));
    vol.ell(5, 5, 3, 4.5, 4.5, 3, abgr('#4F8F4E'));
    for (const [dx, dy, dz] of [[-2, 1, 5], [2, -1, 5], [0, 2, 6], [1, 1, 4]]) vol.ell(5 + dx, 5 + dy, dz, 1.8, 1.8, 1.5, bl);
    return vol;
  }
  if (kind === 'k:tea') {
    const vol = new Vol(vw, 9, 6, vpt);
    vol.box(1, 2, 0, vol.w - 1, 7, 4, abgr('#4F9350'));
    vol.box(2, 3, 4, vol.w - 2, 6, 6, abgr('#78BC62'));
    return vol;
  }
  if (kind === 'k:boulder' || kind === 'k:searock') {
    const h = kind === 'k:searock' ? 20 : 9, vol = new Vol(vw, vl, h, vpt);
    vol.ell(cx, cy, h * 0.4, vw * 0.42, vl * 0.42, h * 0.46, abgr('#8F8B96'));
    vol.ell(cx - 1, cy + 1, h * 0.55, vw * 0.28, vl * 0.28, h * 0.35, abgr('#A9A4B0'));
    if (/moss/.test(variant) || kind === 'k:searock') vol.ell(cx, cy, h * 0.72, vw * 0.24, vl * 0.24, 2, abgr('#5E9E52'));
    return vol;
  }
  if (kind === 'k:lotus' || kind === 'k:koi') {
    const vol = new Vol(11, 11, 3, vpt);
    if (kind === 'k:lotus') {
      vol.ell(3, 4, 0, 2.5, 2.5, 0.8, abgr('#6FB868')); vol.ell(7, 7, 0, 2.5, 2.5, 0.8, abgr('#6FB868'));
      vol.set(7, 7, 1, abgr('#F7A8C4')); vol.set(7, 7, 2, GOLD);
    } else {
      vol.box(2, 4, 0, 5, 6, 1, abgr('#F2793A')); vol.box(6, 7, 0, 9, 8, 1, WHITE);
    }
    return vol;
  }
  if (kind === 'k:lamp') {
    const vol = new Vol(7, 7, 22, vpt);
    vol.box(2, 2, 0, 5, 5, 2, abgr('#484654'));
    vol.box(3, 3, 2, 4, 4, 18, abgr('#484654'));
    vol.box(2, 2, 17, 5, 5, 21, abgr('#FFE89A'));
    vol.box(1, 1, 21, 6, 6, 22, abgr('#484654'));
    return vol;
  }
  if (kind === 'k:toro') {
    const red = /red/.test(variant), vol = new Vol(7, 7, 15, vpt);
    const c = red ? VERM : STONE;
    vol.box(2, 2, 0, 5, 5, 2, c); vol.box(3, 3, 2, 4, 4, 9, c);
    vol.box(2, 2, 9, 5, 5, 13, abgr('#FFF1C4'));
    vol.box(1, 1, 13, 6, 6, 15, red ? VERMD : shade(STONE, 0.82));
    return vol;
  }
  if (kind === 'k:fox') {
    const vol = new Vol(7, 7, 14, vpt);
    vol.box(1, 1, 0, 6, 6, 4, STONE);
    vol.box(2, 2, 4, 5, 5, 11, WHITE);
    vol.box(2, 4, 8, 5, 5, 10, VERM);
    vol.set(2, 3, 12, WHITE); vol.set(4, 3, 12, WHITE);
    return vol;
  }
  if (kind === 'k:parasol') {
    const vol = new Vol(13, 13, 14, vpt);
    const c1 = abgr(pick(r, ['#F2836B', '#58B7C4', '#F7CF5A', '#EF7BA4', '#4D8BD6']));
    vol.box(6, 6, 0, 7, 7, 11, abgr('#E9DCC4'));
    vol.cone(6, 6, 9, 14, 5.5, 0.5, c1);
    for (let a = 0; a < 4; a++) vol.box(6, 6 + (a < 2 ? -4 : 1), 10, 7, 6 + (a < 2 ? -1 : 4), 12, WHITE);
    return vol;
  }
  if (kind === 'k:banner' || kind === 'k:strings' || kind === 'z:flagpole') {
    const vol = new Vol(vw, 7, 18, vpt);
    if (kind === 'k:strings') {
      vol.box(1, 3, 0, 3, 4, 16, TIMBER); vol.box(vol.w - 3, 3, 0, vol.w - 1, 4, 16, TIMBER);
      for (let x = 4; x < vol.w - 4; x += 5) vol.box(x, 3, 12, x + 2, 5, 15, (x & 1) ? VERM : abgr('#FFF1C4'));
    } else {
      vol.box(cx, 3, 0, cx + 1, 4, 18, TIMBER);
      vol.box(cx + 1, 3, 8, Math.min(vol.w - 1, cx + 4), 4, 17, kind === 'z:flagpole' ? VERM : abgr(pick(r, ['#E2503A', '#4D8BD6', '#F2C14E'])));
    }
    return vol;
  }
  if (kind === 'k:sail' || kind === 'k:fisher' || kind === 'z:rowboat' || kind === 'z:canoe' || kind === 'z:swan-boat') {
    const vol = new Vol(vw, vl, kind === 'k:sail' ? 24 : 13, vpt);
    const hull = kind === 'z:swan-boat' ? WHITE : kind === 'k:fisher' ? abgr('#5E89B4') : abgr('#C98A54');
    vol.ell(cx, cy, 2, vw * 0.44, vl * 0.34, 2.5, hull);
    if (kind === 'k:sail') {
      vol.box(cx, cy, 3, cx + 1, cy + 1, 22, TIMBER);
      for (let z = 6; z < 21; z++) vol.box(cx + 1, cy, z, Math.min(vw - 1, cx + Math.max(2, (22 - z) >> 1)), cy + 1, z + 1, WHITE);
    } else if (kind === 'k:fisher') {
      vol.box(cx - 2, cy - 2, 4, cx + 3, cy + 2, 10, WHITE);
      vol.box(cx - 2, cy - 2, 10, cx + 3, cy + 2, 11, abgr('#3F6E9C'));
    } else if (kind === 'z:swan-boat') {
      vol.box(cx + 2, cy - 1, 4, cx + 4, cy + 1, 10, WHITE);
      vol.set(cx + 4, cy, 9, abgr('#F28A30'));
    }
    return vol;
  }
  if (kind === 'p:bench' || kind === 'p:deckchair' || kind === 'p:cafetable' || kind === 'z:picnic-table') {
    const vol = new Vol(9, 9, 7, vpt);
    if (kind === 'p:cafetable') {
      vol.box(4, 4, 0, 5, 5, 5, abgr('#484654'));
      vol.cyl(4, 4, 5, 6, 3.2, WHITE);
    } else {
      vol.box(1, 3, 0, 8, 6, 3, abgr('#9E6B46'));
      vol.box(1, 2, 3, 8, 4, 6, abgr('#B98458'));
    }
    return vol;
  }
  if (kind === 'n:flowerbed' || kind === 'n:bush' || kind === 'n:potted' || kind === 'n:hedge' || kind === 'z:sunflowers' || kind === 'z:topiary' || kind === 'z:garden' || kind === 'z:recovery-garden') {
    const h = kind === 'z:topiary' ? 14 : kind === 'z:sunflowers' ? 11 : 7;
    const vol = new Vol(11, 11, h, vpt);
    vol.ell(5, 5, 3, 4.2, 4.2, 2.8, abgr('#5AA052'));
    if (kind === 'n:flowerbed' || kind === 'z:garden' || kind === 'z:recovery-garden') {
      vol.box(1, 1, 0, 10, 10, 2, abgr('#9E6B46'));
      for (const [x, y, c] of [[3, 3, '#F7A8C4'], [7, 4, '#FBE38E'], [5, 7, '#FFFFFF'], [3, 7, '#B79BE8']]) vol.set(x, y, 5, abgr(c));
    } else if (kind === 'z:sunflowers') {
      for (const [x, y] of [[3, 4], [7, 5], [5, 7]]) { vol.box(x, y, 0, x + 1, y + 1, 9, abgr('#4E8E44')); vol.ell(x, y, 9, 1.5, 1.5, 1.2, GOLD); }
    } else if (kind === 'z:topiary') {
      vol.box(3, 3, 0, 8, 8, 3, abgr('#C9784E')); vol.ell(5, 5, 8, 3.6, 3.6, 4.2, abgr('#4F9350'));
    }
    return vol;
  }
  if (kind === 'z:grand-fountain' || kind === 'z:gazebo' || kind === 'z:bandstand') {
    const vol = new Vol(vw, vl, kind === 'z:grand-fountain' ? 16 : 24, vpt);
    if (kind === 'z:grand-fountain') {
      vol.cyl(cx, cy, 0, 4, vw * 0.42, STONE);
      vol.cyl(cx, cy, 2, 4, vw * 0.34, abgr('#7BD4E4'));
      vol.cyl(cx, cy, 4, 12, 2.5, STONE);
      vol.cyl(cx, cy, 11, 15, 3.5, abgr('#C4F0F8'));
    } else {
      vol.cyl(cx, cy, 0, 3, vw * 0.42, abgr('#D8C8AE'));
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vol.box(cx + dx * (cx - 3), cy + dy * (cy - 3), 3, cx + dx * (cx - 3) + 2, cy + dy * (cy - 3) + 2, 14, WHITE);
      vol.cone(cx, cy, 14, 23, vw * 0.46, 1, abgr('#5E8C7A'));
    }
    return vol;
  }
  if (kind === 'p:vending' || kind === 'p:postbox' || kind === 'p:atm' || kind === 'p:ticket' || kind === 'p:busstop' || kind === 'p:sandwich' || kind === 'p:noticeboard' || kind === 'p:forsale' || kind === 'z:street-clock' || kind === 'z:police-box' || kind === 'z:hospital-sign' || kind === 'z:trail-sign') {
    const cMap = { 'p:vending': '#E8EEF5', 'p:postbox': '#E24438', 'p:atm': '#5C9ED6', 'p:ticket': '#6FB3E8', 'p:busstop': '#4D8BD6', 'p:sandwich': '#C98A54', 'p:noticeboard': '#9E6B46', 'p:forsale': '#FFFFFF', 'z:street-clock': '#484654', 'z:police-box': '#E8EEF5', 'z:hospital-sign': '#FFFFFF', 'z:trail-sign': '#8A5F42' };
    const vol = new Vol(7, 7, 13, vpt), col = abgr(cMap[kind] || '#D9C8AE');
    vol.box(2, 2, 0, 5, 5, 11, col);
    if (kind === 'p:vending') vol.box(2, 4, 4, 5, 5, 9, GLASS);
    if (kind === 'z:street-clock') vol.box(2, 2, 10, 5, 5, 13, WHITE);
    return vol;
  }
  if (kind === 'z:market-tent' || kind === 'p:tent' || kind === 'p:fruitstand' || kind === 'p:icecream' || kind === 'z:farm-stand' || kind === 'z:tiki-bar' || kind === 'z:seafood-shack' || kind === 'z:workshop') {
    const vol = new Vol(vw, vl, 16, vpt);
    const roof = abgr(kind === 'p:icecream' ? '#F28BB0' : kind === 'z:tiki-bar' ? '#D9B166' : kind === 'z:workshop' ? '#6E7B92' : pick(r, ['#E2503A', '#4D8BD6', '#4FAA7C', '#F2A049']));
    vol.box(2, 2, 0, vol.w - 2, vol.l - 2, 6, abgr('#C99A66'));
    for (const [px, py] of [[2, 2], [vol.w - 3, 2], [2, vol.l - 3], [vol.w - 3, vol.l - 3]]) vol.box(px, py, 6, px + 1, py + 1, 11, WHITE);
    vol.gableRoof(1, 1, vol.w - 1, vol.l - 1, 11, 5, roof, null, vol.w >= vol.l);
    return vol;
  }
  if (kind === 'z:containers' || kind === 'z:crate-stack' || kind === 'p:crate' || kind === 'p:barrel' || kind === 'p:haybale' || kind === 'z:pumpkins') {
    const vol = new Vol(vw, vl, kind === 'z:containers' ? 14 : 9, vpt);
    const col = abgr(kind === 'z:containers' ? pick(r, ['#4D8BD6', '#E2503A', '#4FAA7C']) : kind === 'p:haybale' ? '#E9C766' : kind === 'z:pumpkins' ? '#E87E32' : '#B98458');
    vol.box(2, 2, 0, vol.w - 2, vol.l - 2, vol.n - 1, col);
    return vol;
  }
  if (kind === 'z:harbor-crane') {
    const vol = new Vol(15, 15, 34, vpt);
    vol.box(5, 5, 0, 10, 10, 26, abgr('#E89A38'));
    vol.box(5, 5, 24, 14, 9, 28, abgr('#E89A38'));
    vol.box(12, 6, 12, 13, 8, 25, abgr('#484654'));
    return vol;
  }

  // Clean recognizable default prop box/silhouette for any remaining small prop (bikes, slides, swings, sandcastle, etc.)
  const h = Math.max(6, Math.min(18, Math.round(Math.max(wt, ht) * 9)));
  const vol = new Vol(vw, vl, h, vpt);
  const col = abgr(pick(r, ['#E2785A', '#58B7C4', '#F2C14E', '#88C46E', '#B59AE6', '#C99A66']));
  vol.box(2, 2, 0, vol.w - 2, vol.l - 2, Math.max(3, h - 3), col);
  vol.box(3, 3, Math.max(3, h - 3), vol.w - 3, vol.l - 3, h, shade(col, 1.12));
  return vol;
}

// ---------------------------------------------------------------- Kinds manager
function Kinds() {
  this.specs = new Map();       // mid -> builder thunk
  this.residentPresets = new Map();
}

Kinds.prototype.registerResident = function (id, preset) {
  const mid = 'r:' + id;
  this.residentPresets.set(mid, preset);
  return mid;
};

Kinds.prototype.resolve = function (o, key, renderer) {
  const bank = renderer.bank;
  const w = o.w || 1, h = o.h || 1;
  let cx = o.x + w / 2, cy = o.y + h / 2;
  let z0 = (o.z || 0) * HK;
  let phi = 0;

  // Match kamakura-kit tree jitter
  if (o.kit === 'tree' && o.j) {
    const r = rngOf(o.s);
    cx += (r() - 0.5) * 0.42;
    cy += (r() - 0.5) * 0.42;
  }

  const v = String(o.v || '');
  const parts = v.split('/');
  let mid = '';
  let top = 24;
  let rad = Math.hypot(w, h) * V * 0.55;
  let shadow = { rx: w * 0.45, ry: h * 0.45, h: 20, box: false };

  // 1. Bridges / decks
  if (o.kit === 'deck') {
    const [dk, ax, ed] = parts;
    const dz = ((o.z1 || 0) - (o.z0 || 0)) * HK;
    const dp = (o.dp || 4) * HK;
    z0 = Math.min(o.z0 || 0, o.z1 || 0) * HK - dp;
    mid = `deck:${dk || 'wood'}:${ax || 'x'}:${ed || ''}:${Math.round(dz)}:${Math.round(dp)}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildDeck(V, dk, ax, ed, dz, dp));
    return { cx, cy, z0, phi: 0, mid, rad: V * 0.75, top: dp + Math.abs(dz) + 8, shadow: null };
  }

  // 2. Check for real carved models in ModelBank first!
  const sizeTag = `${Math.round(w * 10) / 10}x${Math.round(h * 10) / 10}`;
  const swapTag = `${Math.round(h * 10) / 10}x${Math.round(w * 10) / 10}`;
  const kindBase = o.kit ? ('k:' + o.kit) : key;
  const sub = (o.kit === 'torii' && parts.includes('stone')) ? 'stone' : (parts[0] || '');
  const dirEast = parts.includes('e');
  const dirY = parts.includes('y');

  // Heading from variant
  if (dirEast) phi = -Math.PI / 2;
  else if (o.kit === 'car' && dirY) phi = Math.PI / 2;
  else if (o.kit === 'car' || o.kit === 'train' || o.kit === 'platform') phi = 0;

  const candidates = [];
  if (sub) {
    candidates.push(`${kindBase}/${sub}@${sizeTag}`);
    if (swapTag !== sizeTag) candidates.push(`${kindBase}/${sub}@${swapTag}`);
    candidates.push(`${kindBase}/${sub}`);
  }
  candidates.push(`${kindBase}@${sizeTag}`);
  if (swapTag !== sizeTag) candidates.push(`${kindBase}@${swapTag}`);
  if (key && key !== kindBase) candidates.push(key);
  candidates.push(kindBase);

  for (const cand of candidates) {
    if (bank.hasReal(cand)) {
      const m = bank.meta(cand);
      // Only use a fixed-footprint real model if its tile span matches (within 0.6 tiles) or it's marked flexible
      const mw = m.tiles ? m.tiles[0] : m.w / (m.vpt || V);
      const mh = m.tiles ? m.tiles[1] : m.l / (m.vpt || V);
      const matchNormal = Math.abs(mw - w) < 0.65 && Math.abs(mh - h) < 0.65;
      const matchSwap = Math.abs(mw - h) < 0.65 && Math.abs(mh - w) < 0.65;
      if (m.flex || matchNormal || (matchSwap && (dirEast || dirY))) {
        if (matchSwap && !matchNormal) phi = -Math.PI / 2;
        const scaleV = V / (m.vpt || V);
        return {
          cx, cy, z0, phi, mid: cand,
          rad: Math.hypot(m.w, m.l) * 0.5 * scaleV,
          top: m.n * scaleV,
          shadow: m.noShadow ? null : { rx: Math.max(0.3, w * 0.45), ry: Math.max(0.3, h * 0.45), h: m.n * scaleV, box: !!m.boxShadow },
        };
      }
    }
  }

  // 3. Procedural fallbacks keyed compactly so identical shapes share sprites in LRU
  const seedBucket = (o.s || 0) % 4;
  if (o.kit === 'house') {
    const sty = sub || 'garden';
    const bw = dirEast ? h : w, bh = dirEast ? w : h;
    mid = `p:house:${sty}:${bw}x${bh}:${seedBucket}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildHouse(V, bw, bh, sty, seedBucket * 97 + 13));
    top = 42; shadow = { rx: w * 0.46, ry: h * 0.46, h: 32, box: true };
  } else if (o.kit === 'shop') {
    const sty = sub || 'coffee';
    const bw = dirEast ? h : w, bh = dirEast ? w : h;
    mid = `p:shop:${sty}:${bw}x${bh}:${seedBucket}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildShop(V, bw, bh, sty, seedBucket * 71 + 7));
    top = 40; shadow = { rx: w * 0.46, ry: h * 0.46, h: 30, box: true };
  } else if (o.kit === 'block') {
    const col = parts[0] || 'cream', floors = parseInt(parts[2], 10) || 4, isWard = key === 'k:block/ward';
    mid = `p:block:${isWard ? 'ward' : col}:${floors}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildBlock(V, w, h, col, floors, isWard));
    top = floors * 10 + 12; shadow = { rx: w * 0.47, ry: h * 0.47, h: top * 0.8, box: true };
  } else if (o.kit === 'hall') {
    mid = `p:hall:${v}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildHall(V, w, h, v));
    top = 48; shadow = { rx: w * 0.48, ry: h * 0.48, h: 36, box: true };
  } else if (o.kit === 'pagoda') {
    mid = `p:pagoda:${sub}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildPagoda(V, w, h, v));
    top = 72; shadow = { rx: w * 0.44, ry: h * 0.44, h: 60, box: true };
  } else if (o.kit === 'buddha') {
    mid = `p:buddha:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildBuddha(V, w, h));
    top = 52; shadow = { rx: w * 0.42, ry: h * 0.42, h: 42, box: false };
  } else if (o.kit === 'torii') {
    mid = `p:torii:${v}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildTorii(V, w, h, v));
    top = 42; shadow = { rx: w * 0.4, ry: 0.25, h: 32, box: false };
  } else if (o.kit === 'gate') {
    mid = `p:gate:${v}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildGate(V, w, h, v));
    top = 46; shadow = { rx: w * 0.46, ry: h * 0.44, h: 36, box: true };
  } else if (o.kit === 'tree' || o.kit === 'great') {
    const sp = sub || 'oak', sc = o.kit === 'great' ? 1.85 : (o.k || 1);
    const scKey = Math.round(sc * 4);
    mid = `p:tree:${sp}:${scKey}:${seedBucket & 1}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildTree(V, sp, (seedBucket & 1) * 37 + 5, sc));
    top = Math.round(36 * sc); rad = Math.round(12 * sc); shadow = { rx: 0.45 * sc, ry: 0.45 * sc, h: 24 * sc, box: false };
  } else if (o.kit === 'fence') {
    mid = `p:fence:${sub}:${Math.round(w * 4)}x${Math.round(h * 4)}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildFence(V, w, h, v));
    top = 12; shadow = null;
  } else if (o.kit === 'train') {
    mid = `p:train:${v}:${w}x${h}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildTrain(V, w, h, v));
    top = 18; shadow = { rx: w * 0.45, ry: h * 0.45, h: 14, box: true };
  } else if (o.kit === 'car' || kindBase === 'z:ambulance' || kindBase === 'z:fire-engine' || kindBase === 'z:school-bus' || kindBase === 'z:tractor' || kindBase === 'z:forklift') {
    const vk = o.kit === 'car' ? (sub === 'bus' ? 'bus' : 'car') : kindBase.slice(2);
    mid = `p:veh:${vk}:${w}x${h}:${seedBucket}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildVehicle(V, w, h, vk, seedBucket * 53 + 3));
    top = 16; shadow = { rx: w * 0.42, ry: h * 0.42, h: 10, box: true };
  } else {
    mid = `p:gen:${kindBase}:${sub}:${w}x${h}:${seedBucket & 1}`;
    if (!this.specs.has(mid)) this.specs.set(mid, () => buildGeneric(V, kindBase, w, h, v, (seedBucket & 1) * 41 + 9));
    const isSmall = w <= 1 && h <= 1;
    top = isSmall ? 20 : 38;
    shadow = (kindBase === 'k:koi' || kindBase === 'k:lotus') ? null : { rx: w * 0.4, ry: h * 0.4, h: top * 0.7, box: !isSmall };
  }

  return { cx, cy, z0, phi, mid, rad, top, shadow };
};

Kinds.prototype.build = function (mid, frame) {
  if (mid.startsWith('r:')) {
    const preset = this.residentPresets.get(mid) || { species: 'human', skin: 'Light', hairColor: 'Black', outfitColor: 'Coral' };
    return buildResident(V, preset, frame || 0);
  }
  const fn = this.specs.get(mid);
  return fn ? fn(frame || 0) : null;
};

ST.Vol = Vol;
ST.Kinds = Kinds;
if (typeof module !== 'undefined' && module.exports) module.exports = ST;
})(typeof self !== 'undefined' ? self : globalThis);
