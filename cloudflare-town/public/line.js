// The one WebSocket to the town. It listens; a ping is the only thing it ever sends.
//   TownLine.open({ url, hear(message), live(on), page? }) -> { sleeping, tries }
// If the line breaks it is opened again after 3 to 6 seconds, then after longer and longer pauses of up to a minute, with some chance in each
// of them: after an outage the viewers come back one by one instead of all at once. A page that nobody has looked at for five minutes
// hangs up, so a forgotten tab does not keep the town running at full speed, and calls again the moment somebody looks.
const TownLine = (() => {
'use strict';
const SLEEP_MS = 5 * 60_000, STEADY_MS = 10_000, PING = '{"type":"ping"}';
/** How long to wait before try number n + 1. `chance` is 0..1. */
function wait(n, chance) { const lo = Math.min(30_000, 3000 * 2 ** Math.min(n, 10)), hi = Math.min(60_000, 2 * lo); return Math.round(lo + (hi - lo) * chance); }
function open({ url, hear, live, page = window }) {
  const doc = page.document, now = () => page.performance.now(); let ws = null, tries = 0, again = 0, sleep = 0, asleep = false;
  const hidden = () => doc.visibilityState === 'hidden';
  function connect() {
    page.clearTimeout(again); again = 0; if (ws || asleep) return;
    const s = ws = new page.WebSocket(url); let heardAt = now(), steady = 0;
    // an update is due every second: if none has come for a while, the line is dead even if the browser has not noticed
    const watch = page.setInterval(() => { const quiet = now() - heardAt; if (quiet > 15_000) drop(); else if (quiet > 4000 && s.readyState === 1) s.send(PING); }, 4000);
    const drop = () => { if (ws !== s) return; ws = null; page.clearInterval(watch); page.clearTimeout(steady); try { s.close(); } catch { /* already closed */ } live(false); if (!asleep) again = page.setTimeout(connect, wait(tries++, page.Math.random())); };
    s.onopen = () => { heardAt = now(); steady = page.setTimeout(() => { tries = 0; }, STEADY_MS); }; // a line that breaks at once does not start the count again
    s.onmessage = e => { if (ws !== s) return; heardAt = now(); let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); if (m.type === 'snapshot') live(true); };
    s.onclose = s.onerror = drop; s.hangUp = drop;
  }
  function look() {
    page.clearTimeout(sleep); sleep = 0;
    if (hidden()) { sleep = page.setTimeout(() => { sleep = 0; if (!hidden()) return; asleep = true; page.clearTimeout(again); again = 0; if (ws) ws.hangUp(); }, SLEEP_MS); return; }
    if (asleep || !ws) { asleep = false; tries = 0; connect(); }
  }
  doc.addEventListener('visibilitychange', look); page.addEventListener('online', () => { if (!ws && !hidden()) { tries = 0; connect(); } });
  live(false); connect(); if (hidden()) look();
  return { get sleeping() { return asleep; }, get tries() { return tries; } };
}
return { open, wait };
})();
if (typeof window !== 'undefined') window.TownLine = TownLine;
