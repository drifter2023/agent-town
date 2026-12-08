// Where the residents stand in the picture. The map is drawn once and kept as image tiles, so everybody who lives in it is painted on top
// of it. This file cuts away what stands in front of them, and finds room for their names and words.
//   Stage.create(W, opts)  -> { blockers(x, y), dress(...), covered(...) }   depth: who and what is in front
//   Stage.place(items, opts) -> Map(id -> { x, y, w, h, i })                 names and speech bubbles that never lie on each other
const Stage = (() => {
'use strict';
const C = 256, E = 1e-4, HALF = 0.15; // half the width of a resident, in tiles
const BOX = [-38, -84, 38, 16]; // what a resident can cover, in world pixels around the feet, hats and the ring of the followed one included
const ART = 2; // one pixel of 8-bit art = 2 world pixels

/** Does b hide a? The same rule by which the map itself is painted (see "paint order" in diorama-runtime.js). */
const behind = (a, b) => a.x + a.w <= b.x + E || a.y + a.h <= b.y + E;
const FLAT = new Set(['deck', 'platform', 'helipad', 'flowerbed']); // somebody on it stands on it, not in it
function inFront(o, r) {
  const a = behind(r, o), b = behind(o, r), e = 0.02, dx = o.x + o.w / 2 - r.x - r.w / 2, dy = o.y + o.h / 2 - r.y - r.h / 2; if (a !== b) return a;
  if (a) return dx + dy > e; // side by side
  return !FLAT.has(o.kit || o.k || o.id) && (o.w > o.h ? dy > e : o.h > o.w ? dx > e : dx + dy > e); // walking through a gate or under an awning: before its middle, or past it
}

function create(W, { pixelArt = null, make = () => document.createElement('canvas'), room = 9e6 } = {}) {
  const grid = new Map(), [WX0, WY0] = W.BOUNDS || [0, 0];
  for (const o of W.OBJ) { if (o.skip) continue; for (let j = Math.floor(o.bb[1] / C); j <= Math.floor(o.bb[3] / C); j++) for (let i = Math.floor(o.bb[0] / C); i <= Math.floor(o.bb[2] / C); i++) { const k = i * 100003 + j, a = grid.get(k); if (a) a.push(o); else grid.set(k, [o]); } }
  const feet = (x, y) => [(x - y) * 32, (x + y) * 16 - (W.elev ? W.elev(x, y) : 0)];

  /** Everything in front of somebody (or a mover with footprint w x h) whose center is at x, y (in tiles): { objects, tiles } */
  function blockers(x, y, opts) {
    const rw = opts && opts.w ? opts.w : 2 * HALF, rh = opts && opts.h ? opts.h : 2 * HALF, bx = opts && opts.box ? opts.box : BOX;
    const r = { x: x - rw / 2, y: y - rh / 2, w: rw, h: rh }, [wx, wy] = feet(x, y), b = [wx + bx[0], wy + bx[1], wx + bx[2], wy + bx[3]], seen = new Set(), objects = [], tiles = [];
    for (let j = Math.floor(b[1] / C); j <= Math.floor(b[3] / C); j++) for (let i = Math.floor(b[0] / C); i <= Math.floor(b[2] / C); i++) for (const o of grid.get(i * 100003 + j) || []) {
      if (seen.has(o) || o.bb[0] >= b[2] || o.bb[2] <= b[0] || o.bb[1] >= b[3] || o.bb[3] <= b[1]) continue; seen.add(o); if (inFront(o, r)) objects.push(o);
    }
    if (W.H) { // a hill: ground that lies nearer and is higher than the one they stand on. Flat ground hides nobody
      const V = W.COLS + 1, H = W.H, z = W.elev(x, y), d = Math.floor(x) + Math.floor(y), far = Math.ceil(((W.MAXH || 0) - z) / 16) + 1;
      for (let s = d + 2; s <= d + far; s++) for (let q = Math.floor((s + b[0] / 32) / 2) - 1; q <= Math.ceil((s + b[2] / 32) / 2); q++) {
        const p = s - q, i = p * V + q; if (q < 0 || p < 0 || q >= W.COLS || p >= W.ROWS || Math.max(H[i], H[i + 1], H[i + V], H[i + V + 1]) <= z + 3) continue;
        const c = [[(q - p) * 32, s * 16 - H[i]], [(q + 1 - p) * 32, s * 16 + 16 - H[i + 1]], [(q - p) * 32, s * 16 + 32 - H[i + V + 1]], [(q - p - 1) * 32, s * 16 + 16 - H[i + V]]], ys = c.map(e => e[1]);
        if (Math.min(...ys) < wy - 2 && Math.max(...ys) > b[1] && c[1][0] > b[0] && c[3][0] < b[2]) tiles.push(c);
      }
    }
    return { objects, tiles };
  }

  // ---------- silhouettes: every object is drawn once per scale, and kept ----------
  const shapes = new Map(); let held = 0;
  function silhouette(o, L, style) {
    const key = style[1] + L + ':' + o.i, hit = shapes.get(key); if (hit) { shapes.delete(key); shapes.set(key, hit); return hit; }
    const px = style === 'pixel', u = 1 / L, snap = px ? u : 1 / L, x0 = WX0 + Math.floor((o.bb[0] - WX0) / snap) * snap, y0 = WY0 + Math.floor((o.bb[1] - WY0) / snap) * snap, w = Math.max(1, Math.ceil((o.bb[2] - x0) * L) + 1), h = Math.max(1, Math.ceil((o.bb[3] - y0) * L) + 1), c = make(); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: !px }); let im;
    if (px) { const p = pixelArt.createPixelCtx(w, h, { palette: 'nes', dither: true, outline: true, skipShadows: true }); p.setTransform(L, 0, 0, L, -x0 * L, -y0 * L); W.drawObj(p, o, L <= 0.25); im = g.createImageData(w, h); im.data.set(p.getBuffer()); }
    else { g.setTransform(L, 0, 0, L, -x0 * L, -y0 * L); W.drawObj(g, o, L <= 0.25); g.setTransform(1, 0, 0, 1, 0, 0); im = g.getImageData(0, 0, w, h); }
    const d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = px ? (d[i] ? 255 : 0) : d[i] <= 110 ? 0 : d[i] >= 235 ? 255 : (d[i] - 110) * 2; // a shadow on the ground hides nobody
    g.putImageData(im, 0, 0); const s = { c, x0, y0, w: w / L, h: h / L, n: w * h }; shapes.set(key, s); held += s.n;
    while (held > room && shapes.size > 1) { const [k, old] = shapes.entries().next().value; shapes.delete(k); held -= old.n; }
    return s;
  }

  const pool = { mask: null, tint: null }, kept = new Map(); // what each resident looked like last: drawn again only if something has changed
  const clear = (c, w, h) => { const g = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); } return g; };
  /**
   * The picture of one resident without the parts that something in front hides.
   *   v: { id, x, y (tiles), k: device pixels per world pixel, L: scale of the map tiles, style, key, ghost: also return the hidden part, as an outline }
   *   paint(g): draws the resident with the feet at 0, 0, in world pixels
   * -> { c, ghost, x0, y0 (world pixels), hidden: is anything in front }
   */
  function dress(v, paint) {
    const bx = v.box || BOX;
    const key = [v.x.toFixed(3), v.y.toFixed(3), v.k, v.L, v.style, v.key, v.ghost ? 1 : 0, v.w || '', v.h || ''].join('|'), was = kept.get(v.id); if (was && was.key === key) return was;
    const [wx, wy] = feet(v.x, v.y), k = v.k, px = v.style === 'pixel', x0 = wx + bx[0], y0 = wy + bx[1], w = Math.ceil((bx[2] - bx[0]) * k), h = Math.ceil((bx[3] - bx[1]) * k);
    const now = was || { c: make(), ghost: null, g2: null }; now.key = key; now.x0 = x0; now.y0 = y0; now.sum = null;
    const g = clear(now.c, w, h); g.imageSmoothingEnabled = !px; g.setTransform(k, 0, 0, k, -bx[0] * k, -bx[1] * k); paint(g); g.setTransform(1, 0, 0, 1, 0, 0);
    const { objects, tiles } = blockers(v.x, v.y, v.w || v.h || v.box ? { w: v.w, h: v.h, box: bx } : null); now.ghost = null; now.hidden = objects.length + tiles.length > 0; if (!now.hidden) { kept.set(v.id, now); return now; }
    const m = clear(pool.mask ||= make(), w, h); m.imageSmoothingEnabled = !px;
    for (const o of objects) { const s = silhouette(o, v.L, v.style), X = Math.round((s.x0 - x0) * k), Y = Math.round((s.y0 - y0) * k); m.drawImage(s.c, X, Y, Math.round((s.x0 + s.w - x0) * k) - X, Math.round((s.y0 + s.h - y0) * k) - Y); }
    if (tiles.length) { m.beginPath(); for (const c of tiles) c.forEach((p, i) => { const X = (p[0] - x0) * k, Y = (p[1] - y0) * k; if (i) m.lineTo(X, Y); else m.moveTo(X, Y); }); m.fillStyle = m.strokeStyle = '#000'; m.lineWidth = 1; m.fill(); m.stroke(); }
    if (v.ghost) { // an outline where the wall is, so that the one who is followed is never lost
      const t = clear(pool.tint ||= make(), w, h); t.drawImage(now.c, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#F2C14E'; t.fillRect(0, 0, w, h);
      const q = clear(now.g2 ||= make(), w, h), e = Math.max(1, Math.round(1.6 * k)); q.imageSmoothingEnabled = false; for (const [a, b] of [[-e, 0], [e, 0], [0, -e], [0, e]]) q.drawImage(pool.tint, a, b);
      q.globalCompositeOperation = 'destination-out'; q.drawImage(pool.tint, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 0.22; q.drawImage(pool.tint, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(pool.mask, 0, 0); now.ghost = now.g2;
      now.sum = null;
    }
    g.globalCompositeOperation = 'destination-out'; g.drawImage(pool.mask, 0, 0); g.globalCompositeOperation = 'source-over'; kept.set(v.id, now); return now;
  }
  /** Is so little left of this resident that pointing there means the wall in front? */
  function covered(id) {
    const n = kept.get(id); if (!n || !n.hidden) return false; if (n.sum == null) { const c = n.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 127) s++; n.sum = s * 4 / (c.width * c.height); }
    return n.sum < 0.02;
  }
  return { blockers, silhouette, dress, covered, feet, get held() { return held; } };
}

// ---------- names and words ----------
const hits = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
/** Where a box may go, best place first: over the head, then around it, then higher and further out. (x, y) is the top of the head, `body` the height below it. */
function options(it) {
  const { x, y, w, h, body } = it, g = 4, up = y - h - g, out = [[x - w / 2, up]];
  if (it.kind === 'name') { out.push([x - w / 2, y + body + g], [x + 13, y - 2], [x - 13 - w, y - 2], [x - w / 2 + 22, up - 8], [x - w / 2 - 22, up - 8]); if (it.must) for (const q of [1, 2, 3, 4]) out.push([x - w / 2, up - q * (h + 5)], [x - w / 2, y + body + g + q * (h + 5)]); return out; }
  for (const dx of [-0.3, 0.3]) out.push([x - w / 2 + dx * w, up]);
  for (const r of [1, 2, 3, 4, 5]) for (const dx of [0, -0.32, 0.32, -0.5, 0.5]) out.push([x - w / 2 + dx * w, up - r * 17]);
  for (const s of [1, -1]) for (const dy of [0, 22, -22]) out.push([s > 0 ? x + 20 : x - 20 - w, y + body / 2 - h / 2 + dy]);
  for (const dx of [0, -0.4, 0.4]) out.push([x - w / 2 + dx * w, y + body + 22], [x - w / 2 + dx * w, y + body + 44]);
  return out;
}
/**
 * items: [{ id, kind: 'name' | 'bubble', x, y, w, h, body, pri, must }], the lowest pri is placed first
 * opts:  { bounds: { l, t, r, b }, walls: [boxes that are taken: panels, heads], last: the Map returned for the frame before }
 * A box stays where it was as long as there is room, so nothing jumps back and forth. What has no room is left out, unless it must be shown.
 */
function place(items, { bounds, walls = [], last = null, margin = 3 }) {
  const taken = walls.slice(), out = new Map(), ok = (b, it, m) => b.x >= bounds.l && b.y >= bounds.t && b.x + b.w <= bounds.r && b.y + b.h <= bounds.b && !taken.some(q => q.of !== it.id && hits(b, q, m));
  for (const it of items.slice().sort((a, b) => a.pri - b.pri || (a.id < b.id ? -1 : 1))) {
    const list = options(it), box = i => { const b = { x: list[i][0], y: list[i][1], w: it.w, h: it.h, i }; if (it.kind === 'bubble') b.x = Math.max(bounds.l, Math.min(bounds.r - b.w, b.x)); return b; }, was = last && last.get(it.id); let got = null;
    if (ok(box(0), it, was && was.i ? margin + 7 : margin)) got = box(0); else if (was && was.i < list.length && ok(box(was.i), it, margin)) got = box(was.i);
    for (let i = 1; !got && i < list.length; i++) if (ok(box(i), it, margin)) got = box(i);
    if (!got && it.must) { const b = box(0); b.x = Math.max(bounds.l, Math.min(bounds.r - b.w, b.x)); b.y = Math.max(bounds.t, Math.min(bounds.b - b.h, b.y)); if (!taken.some(q => q.of !== it.id && hits(b, q, 0))) got = b; }
    if (got) { got.kind = it.kind; out.set(it.id, got); taken.push(got); }
  }
  return out;
}
return { create, place, options, inFront, behind, BOX, ART };
})();
if (typeof window !== 'undefined') window.Stage = Stage;
