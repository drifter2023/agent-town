// Draws 8-bit tiles, and finds the windows and lamps, away from the page's own thread. A tile takes about 100 ms; here it costs no frame.
// in:  { plan } once, then { id, w, h, m: [a, d, e, f], box: [x0, y0, x1, y1], mode, fine }    out: { ready } | { lights } | { id, w, h, buf }
self.window = self;
importScripts('/engine.js', '/observer.js', '/atmosphere.js');
let W = null;
self.onmessage = ({ data: d }) => {
  if (d.plan) {
    W = self.AgentTownEngine.createWorld(d.plan, { noStaticResidents: true, noStaticTrains: !!(d.plan && d.plan.railLines && d.plan.railLines.length) }); self.AgentTownEngine.setOutlines(true); self.postMessage({ ready: true });
    const l = Atmosphere.collect(W, TownLens); // objects travel as their index in W.OBJ, which is the same on both sides
    self.postMessage({ lights: { windows: l.windows.map(w => ({ ...w, o: w.o.i })), lamps: l.lamps.map(a => ({ ...a, o: a.o.i })) } });
    return;
  }
  const c = self.PixelArt.createPixelCtx(d.w, d.h, { palette: 'nes', dither: d.fine, outline: d.fine });
  c.setTransform(d.m[0], 0, 0, d.m[1], d.m[2], d.m[3]); W.render(c, ...d.box, d.mode);
  const buf = c.getBuffer(); self.postMessage({ id: d.id, w: d.w, h: d.h, buf: buf.buffer }, [buf.buffer]);
};
