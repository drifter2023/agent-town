// ---------- public interface ----------
function hash(id, x, y) { let h = 2166136261; const s = id + ':' + x + ':' + y; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const root = typeof window !== 'undefined' ? window : globalThis;
root.ZoneKit = {
  list: LIST, zones: ZONES,
  draw(c, id, x, y, opts) {
    const e = Object.prototype.hasOwnProperty.call(FN, id) ? FN[id] : null; if (!e || !c) return;
    x = +x || 0; y = +y || 0; const seed = opts && opts.seed != null ? (+opts.seed || 0) + hash(id, 0, 0) : hash(id, x, y), ctr = P(x + e.w / 2, y + e.h / 2);
    c.save(); try { e.fn(c, x, y, ctr[0], ctr[1], rng(seed), opts || {}); } finally { c.restore(); }
  },
};
})();
