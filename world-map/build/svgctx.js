// records canvas calls as SVG markup (enough of the 2D API for the kit) so previews can be rendered without a browser
module.exports = function svgctx(out) {
  let M = [1, 0, 0, 1, 0, 0], st = [], d = '', cur = null, dash = [];
  const r = v => +v.toFixed(2), mul = (a, b, c2, d2, e, f) => { M = [M[0] * a + M[2] * b, M[1] * a + M[3] * b, M[0] * c2 + M[2] * d2, M[1] * c2 + M[3] * d2, M[0] * e + M[2] * f + M[4], M[1] * e + M[3] * f + M[5]]; };
  const tf = () => `transform="matrix(${M.map(v => +v.toFixed(4)).join(' ')})"`;
  const col = v => { const m = /^rgba\(([^)]+)\)/.exec(v); if (m) { const p = m[1].split(',').map(Number); return [`rgb(${p[0] | 0},${p[1] | 0},${p[2] | 0})`, p[3]]; } return [v, 1]; };
  const c = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1,
    save() { st.push([M.slice(), c.globalAlpha]); }, restore() { const s = st.pop(); if (s) { M = s[0]; c.globalAlpha = s[1]; } },
    setTransform(a, b, c2, d2, e, f) { M = [a, b, c2, d2, e, f]; }, getTransform() { return { a: M[0], b: M[1], c: M[2], d: M[3], e: M[4], f: M[5] }; },
    translate(x, y) { mul(1, 0, 0, 1, x, y); }, scale(x, y) { mul(x, 0, 0, y, 0, 0); }, rotate(a) { mul(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0); }, transform(a, b, c2, d2, e, f) { mul(a, b, c2, d2, e, f); },
    clearRect() {}, clip() {}, rect(x, y, w, h) { d += `M${r(x)},${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`; cur = [x, y]; }, beginPath() { d = ''; cur = null; }, closePath() { if (d) d += 'Z'; },
    moveTo(x, y) { d += `M${r(x)},${r(y)}`; cur = [x, y]; }, lineTo(x, y) { if (!cur) return c.moveTo(x, y); d += `L${r(x)},${r(y)}`; cur = [x, y]; },
    quadraticCurveTo(qx, qy, x, y) { if (!cur) c.moveTo(qx, qy); d += `Q${r(qx)},${r(qy)} ${r(x)},${r(y)}`; cur = [x, y]; },
    bezierCurveTo(a, b, e, f, x, y) { if (!cur) c.moveTo(a, b); d += `C${r(a)},${r(b)} ${r(e)},${r(f)} ${r(x)},${r(y)}`; cur = [x, y]; },
    arcTo(x1, y1, x2, y2, rad) { const [x0, y0] = cur || [x1, y1], a = Math.hypot(x0 - x1, y0 - y1) || 1, b = Math.hypot(x2 - x1, y2 - y1) || 1, k = Math.min(rad, a, b); c.lineTo(x1 + (x0 - x1) / a * k, y1 + (y0 - y1) / a * k); c.quadraticCurveTo(x1, y1, x1 + (x2 - x1) / b * k, y1 + (y2 - y1) / b * k); },
    ellipse(x, y, rx, ry, rot, a0, a1) { const pt = a => { const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; return [x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)]; }; let span = a1 - a0; if (span < 0) span += 2 * Math.PI; if (span > 2 * Math.PI) span = 2 * Math.PI;
      const p0 = pt(a0); cur ? c.lineTo(p0[0], p0[1]) : c.moveTo(p0[0], p0[1]); const n = span > Math.PI + 1e-6 ? 2 : 1; for (let i = 1; i <= n; i++) { const p = pt(a0 + span * i / n); d += `A${r(rx)},${r(ry)} ${r(rot * 180 / Math.PI)} 0 1 ${r(p[0])},${r(p[1])}`; cur = p; } },
    arc(x, y, rad, a0, a1) { c.ellipse(x, y, rad, rad, 0, a0, a1); },
    fill() { if (!d) return; const [f, o] = col(c.fillStyle); if (o === 0) return; out.push(`<path d="${d}" ${tf()} fill="${f}"${o * c.globalAlpha < 1 ? ` fill-opacity="${r(o * c.globalAlpha)}"` : ''}/>`); },
    stroke() { if (!d) return; const [f, o] = col(c.strokeStyle); out.push(`<path d="${d}" ${tf()} fill="none" stroke="${f}" stroke-width="${r(c.lineWidth)}" stroke-linecap="${c.lineCap}" stroke-linejoin="${c.lineJoin}"${o * c.globalAlpha < 1 ? ` stroke-opacity="${r(o * c.globalAlpha)}"` : ''}${dash.length ? ` stroke-dasharray="${dash.join(' ')}"` : ''}/>`); },
    fillRect(x, y, w, h) { const [f, o] = col(c.fillStyle); out.push(`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" ${tf()} fill="${f}"${o < 1 ? ` fill-opacity="${o}"` : ''}/>`); },
    strokeRect() {}, setLineDash(a) { dash = a; },
    fillText(t, x, y) { const size = parseFloat(/(\d+(\.\d+)?)px/.exec(c.font)[1]), [f] = col(c.fillStyle); out.push(`<text x="${r(x)}" y="${r(y + size * .35)}" ${tf()} font-size="${size}" font-family="DejaVu Sans" font-weight="bold" text-anchor="${c.textAlign === 'center' ? 'middle' : c.textAlign === 'right' ? 'end' : 'start'}" fill="${f}">${String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`); },
    measureText: t => ({ width: t.length * 6 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData() {}, drawImage() {} };
  return c; };
