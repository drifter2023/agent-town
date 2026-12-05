// counting stub of CanvasRenderingContext2D
module.exports = function stub() { const n = { ops: 0 }; const f = () => { n.ops++; };
  const c = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '', textAlign: '', textBaseline: '', globalAlpha: 1, n,
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }), measureText: t => ({ width: t.length * 6 }) };
  ['save', 'restore', 'setTransform', 'translate', 'scale', 'rotate', 'transform', 'clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'ellipse', 'arc', 'fill', 'stroke', 'fillRect', 'strokeRect', 'setLineDash', 'fillText', 'strokeText', 'putImageData', 'drawImage', 'clip', 'rect'].forEach(k => c[k] = f);
  return c; };
