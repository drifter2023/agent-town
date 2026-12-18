// Headless check of Agent Town, observer edition. Usage: node harness.js [none|valid|garbage|denied]
// The page moves at 1 town minute per real second; only these tests step it faster, by calling advance() on the test hook.
const crypto = require('crypto'), { html, body, js, boot, checker } = require('./dom.js');
const mode = process.argv[2] || 'none', assert = checker();
let calls = 0, prompts = [];
const sampleValid = async input => {
  calls++; const p = input[0].content; prompts.push(p);
  if (p.includes('"reply"')) return { text: 'Sure. {"thought": "Be friendly.", "say": "Hello! Lovely to meet you.", "action": {"type": "reply", "target": ""}}' };
  return { text: '{"thought": "A walk in the park after work.", "say": "", "action": {"type": "go_to", "target": "the park"}}' };
};
const sampleGarbage = async () => { calls++; return { text: calls % 2 ? 'I think I will just wander about, thanks!' : '{"thought": "x", "action": {"type": "fly_away", "target": "moon"}}' }; };
const sampleDenied = async () => { calls++; const e = new Error('no'); e.code = 'not_granted'; throw e; };
const sample = { valid: sampleValid, garbage: sampleGarbage, denied: sampleDenied }[mode];
const yieldNow = () => new Promise(r => setImmediate(r));

(async () => {
  const page = boot({ claude: sample ? { use: async () => sample } : undefined }), { T, els, store, drawn } = page;
  await yieldNow(); await yieldNow();
  const S = () => T.S, txt = id => els[id].textContent, run = async n => { for (let i = 0; i < n; i++) { T.advance(1); if (sample) await yieldNow(); } };

  // ---------- observer only ----------
  assert(S() && S().tick === 360 && txt('clock') === 'Day 1, 6:00 AM', 'the town runs as soon as the page opens: no start screen, no resident to take over');
  const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]), controls = [...body.matchAll(/<(button|input|select|textarea|form)\b[^>]*>/g)];
  const view = ['langEn', 'langJa', 'langZh', 'freeCam', 'tabTown', 'tabWho', 'more', 'chaseStop', 'openRoster', 'openBook', 'zoomOut', 'zoomIn', 'zoomFit', 'labelsBtn', 'pixelBtn', 'hidePanels'];
  const buttons = controls.map(m => (m[0].match(/\bid="([^"]+)"/) || [])[1]);
  assert(controls.every(m => m[1] === 'button') && buttons.length === view.length && buttons.every(b => view.includes(b)), `the only controls on the page are ${buttons.length} view buttons: ${buttons.join(', ')}`);
  assert(!ids.some(i => /speed|pause|play|skip|wish|whisper|talk|reset|begin|slider|recap|start/i.test(i)), 'no time, wish, whisper, talk, skip or reset elements');
  const game = js.slice(js.indexOf('const TownLens')), gone = ['doWhisper', 'addWish', 'doTalk', 'runRecap', 'fastForward', 'nightMult', 'S.speed', 'setSpeed', 'beginGame', 'sliders', 'realMsPerMin'].filter(w => game.includes(w));
  assert(gone.length === 0, 'no owner or time-control code is left in the built page' + (gone.length ? ': ' + gone.join(', ') : ''));
  const bare = boot({ hook: false });
  assert(Object.keys(bare.window).every(k => !/agentTown|AGENT_TOWN/i.test(k)), 'an ordinary page exposes no hook to the simulation: ' + Object.keys(bare.window).filter(k => !['devicePixelRatio', 'innerWidth', 'innerHeight', 'addEventListener', 'claude'].includes(k)).join(', '));
  { // press every key and every button: the town must not notice
    const strip = s => { s = T.snapshot(); delete s.savedAt; delete s.zoom; delete s.lang; return JSON.stringify(s); }, before = strip();
    for (const k of [' ', 'Enter', 'p', 'P', 's', 'r', '1', '2', '3', '.', ',', '>', '<', '+', '-', '0', 'h', 'h', 'ArrowLeft', 'ArrowUp', 'Escape']) page.key(k);
    for (const b of [...buttons, ...buttons]) if (!['langEn', 'langJa', 'langZh'].includes(b)) els[b].fire('click');
    els.map.fire('pointerdown', { pointerId: 1, clientX: 500, clientY: 400, button: 0 }); els.map.fire('pointermove', { pointerId: 1, clientX: 560, clientY: 430 }); els.map.fire('pointerup', { pointerId: 1, clientX: 560, clientY: 430 });
    els.map.fire('wheel', { deltaY: -200, deltaMode: 0, clientX: 600, clientY: 400 });
    T.UI.follow('hana'); T.UI.follow(null);
    assert(strip() === before && S().tick === 360, 'keys, buttons, dragging, zooming and following change nothing in the simulation');
  }

  // ---------- one town minute = one real second ----------
  assert(T.REAL_MS_PER_TOWN_MINUTE === 1000, 'the pace is a constant: 1000 real ms per town minute');
  {
    const p = boot(), t0 = p.T.S.t; p.frame(16); const a = p.T.S.t; let ms = 0;
    for (let i = 0; i < 600; i++) { const d = [16.7, 16.7, 33, 8, 120][i % 5]; p.frame(d); ms += d; }
    assert(a === t0 && Math.abs((p.T.S.t - a) - ms / 1000) < 1e-6, `uneven frames: ${(ms / 1000).toFixed(2)} real seconds moved the town ${(p.T.S.t - a).toFixed(2)} minutes`);
    const b = p.T.S.t; p.frame(45000); assert(Math.abs(p.T.S.t - b - 45) < 1e-6, 'a 45 s stall is made up minute by minute, so the clock stays on real time');
    const c = p.T.S.t, beat = p.timers.find(x => x.ms === 1000); for (let i = 0; i < 30; i++) { p.clock.now += 1000; beat.f(); }
    assert(Math.abs(p.T.S.t - c - 30) < 1e-6, 'a background tab (no frames, only the 1 s timer) keeps the same pace');
    const d = p.T.S.t; p.frame(3 * 3600 * 1000); assert(p.T.S.t === d, 'after hours of sleep the town goes on from where it was: no fast-forward');
    while (p.T.S.tick % 1440 !== 180) p.T.advance(1);
    const allIn = p.T.IDS.every(id => p.T.S.res[id].inside); p.frame(16); const n = p.T.S.t; for (let i = 0; i < 100; i++) p.frame(100);
    assert(allIn && Math.abs(p.T.S.t - n - 10) < 1e-6, 'at 3 AM with everyone asleep indoors, 10 real seconds are still 10 town minutes');
    p.T.save(); const sv = JSON.parse(p.store.get(p.T.KEY)); sv.savedAt -= 5 * 3600 * 1000; const q = boot({ stored: { [p.T.KEY]: JSON.stringify(sv) } }); q.frame(16);
    assert(q.T.S.tick === sv.tick, 'reopening the page five hours later resumes at the saved minute, without skipping or a recap');
  }

  // ---------- the world ----------
  assert(T.COLS === 240 && T.ROWS === 168 && T.World.OBJ.every(o => o.t !== 'r'), 'world is 240x168 with 0 static decorative residents');
  const anchor = [121, 100], badTiles = []; let spots = 0;
  const checkSpot = (label, pt) => { spots++; if (!T.walkable(pt[0], pt[1]) || T.findPath(anchor[0], anchor[1], pt[0], pt[1]) === null) badTiles.push(`${label}@(${pt[0]},${pt[1]})`); };
  for (const id of T.IDS) T.HOMES[T.DEF[id].home].spots.forEach((pt, i) => checkSpot(`home:${id}[${i}]`, pt));
  for (const k of T.PLACE_IDS) T.PLACES[k].spots.forEach((pt, i) => checkSpot(`place:${k}[${i}]`, pt));
  for (const k in T.WORKSPOTS) T.WORKSPOTS[k].forEach((pt, i) => checkSpot(`work:${k}[${i}]`, pt));
  assert(T.walkable(...anchor) && badTiles.length === 0 && spots > 100, `all ${spots} home, place and work spots are walkable and reachable` + (badTiles.length ? '; failed: ' + badTiles.slice(0, 8).join(', ') : ''));

  // ---------- two days on their own ----------
  T.CFG.autoGapMs = 0; T.CFG.aiRealMinCap = 1e9; T.reset();
  const sched = {}; let maxHour = 0, errs = 0, evOut = 0, evN = 0; const cafe = new Set(), cafeObj = T.SITE_OBJ.cafe;
  for (let i = 0; i < 2880; i++) {
    try { T.advance(1); } catch (e) { errs++; console.log('EXC at tick', S().tick, e.stack.split('\n').slice(0, 4).join(' | ')); if (errs > 3) break; }
    if (sample) await yieldNow();
    maxHour = Math.max(maxHour, S().ai.count);
    const mod = S().tick % 1440, day = Math.floor(S().tick / 1440) + 1, hr = Math.floor(mod / 60);
    if (hr >= 17 && hr <= 20) { evOut += T.IDS.filter(id => !S().res[id].inside).length; evN++; }
    if (mod % 30 === 0) { try { T.render(i * 100); } catch (e) { errs++; console.log('RENDER EXC', e.stack.split('\n').slice(0, 3).join(' | ')); } const m = T.inspect(cafeObj); cafe.add(m.status + ' / ' + m.people.map(p => p.name).join('+')); }
    if (day === 2 && [180, 630, 780, 1140].includes(mod)) sched[mod / 60] = T.IDS.map(id => { const r = S().res[id]; return r.act ? r.act.type + (r.act.arrived ? '' : '>') : '-'; });
    for (const id of T.IDS) { const r = S().res[id]; for (const k in r.needs) if (!(r.needs[k] >= 0 && r.needs[k] <= 100)) { errs++; console.log('bad need', id, k, r.needs[k]); } if (!(r.coins >= 0)) { errs++; console.log('bad coins', id); } }
  }
  assert(errs === 0, 'ran 2 town days with no exceptions or bad values; now Day ' + (Math.floor(S().tick / 1440) + 1));
  for (const h in sched) console.log('  hour', h, sched[h].join(','));
  assert(sched[3].every(a => a === 'sleep'), 'everyone asleep at 3 AM');
  const working = sched[10.5].filter(a => a.startsWith('work')).length;
  assert(working >= 8, 'most residents at work at 10:30 AM: ' + working + ' of ' + T.IDS.length);
  assert(sched[19].filter(a => a.startsWith('work')).length <= 2 && sched[19].some(a => /relax|coffee|rest|seek|eat/.test(a)), 'free time in the evening');
  assert(evOut / evN >= 4, 'evening liveliness (hours 17-20, average outdoors >= 4): ' + (evOut / evN).toFixed(2));
  const holders = {}; for (const id of T.IDS) for (const f in S().res[id].facts) (holders[f] = holders[f] || []).push([id, S().res[id].facts[f]]);
  const H = Object.values(holders), spread = H.filter(h => h.some(x => x[1].depth >= 1)), deep = H.filter(h => h.some(x => x[1].depth >= 2)), drift = H.filter(h => new Set(h.map(x => x[1].text)).size > 1), partial = H.filter(h => h.length < T.IDS.length).length;
  assert(spread.length > 0, `gossip spread: ${spread.length} facts were passed on, ${deep.length} reached a third hand, ${drift.length} changed on the way`);
  assert(partial > 0, `no shared knowledge: ${partial} of ${H.length} facts are known to only some residents`);

  // ---------- following residents ----------
  T.render(1);
  const rows = els.people.children.map(li => li.children[0]);
  assert(rows.length === T.IDS.length && T.IDS.every((id, i) => rows[i].textContent.includes(T.dispName(id)) && rows[i].children[1].children[1].textContent && rows[i].children[1].children[2].textContent), `the residents panel lists all ${rows.length} with what each is doing and where: ${rows[0].children[1].children.map(c => c.textContent).join(' | ')}`);
  await run(600); page.frame(16);
  const centre = id => { const r = S().res[id], p = T.P(r.fx + 0.5, r.fy + 0.5), q = T.toScreen(p[0], p[1] - 24), e = T.UI.insets(); return Math.hypot(q[0] - (1280 + e.l - e.r) / 2, q[1] - (800 + e.t - e.b) / 2); };
  const click = id => { els.people.children[T.IDS.indexOf(id)].children[0].fire('click'); };
  click('mei'); const far = centre('mei'), path = []; for (let i = 0; i < 70; i++) { const b = T.cam.x; page.frame(16); path.push(Math.abs(T.cam.x - b)); }
  assert(T.UI.following === 'mei' && far > 60 && centre('mei') < 12 && Math.max(...path) < far * 0.2 / Math.min(1, T.cam.z), `clicking a resident glides the camera over (${Math.round(far)} px away to ${centre('mei').toFixed(1)} px, no jump)`);
  assert(!els.chase.hidden && /Mei/.test(txt('chaseName')) && els.people.children[T.IDS.indexOf('mei')].children[0].attrs['aria-pressed'] === 'true', 'the dock and the list show who is being followed: ' + txt('chaseName') + ', ' + txt('chaseAct'));
  let worst = 0; for (let i = 0; i < 1500; i++) { page.frame(40); worst = Math.max(worst, centre('mei')); } assert(worst < 120, `the camera stays with the resident for a minute of walking and working (never more than ${Math.round(worst)} px off)`);
  const meiPast = T.S.res.mei.hist.length; assert(!els.who.hidden && /Right now/.test(txt('who')) && meiPast > 10 && els.events.children.length > 10, `while following: what Mei does now, and ${meiPast} entries of what Mei did before: ${els.events.children.slice(1, 4).map(l => l.textContent).join(' | ')}`);
  const meiEvents = txt('events'); click('tom'); for (let i = 0; i < 70; i++) page.frame(16);
  assert(T.UI.following === 'tom' && centre('tom') < 12 && txt('events') !== meiEvents && /Tom/.test(txt('who')), 'switching straight to another resident moves the camera and the history');
  click('tom'); const fx = T.cam.x; for (let i = 0; i < 60; i++) page.frame(100);
  assert(T.UI.following === null && T.cam.x === fx && els.chase.hidden && els.who.hidden, 'clicking again stops following: the camera is free and stays put');
  click('hana'); page.key('Escape'); assert(T.UI.following === null, 'Esc also stops following');
  click('hana'); for (let i = 0; i < 70; i++) page.frame(16); els.map.fire('pointerdown', { pointerId: 1, clientX: 500, clientY: 400, button: 0 }); els.map.fire('pointermove', { pointerId: 1, clientX: 560, clientY: 430 }); els.map.fire('pointerup', { pointerId: 1, clientX: 560, clientY: 430 }); T.UI.render();
  assert(T.UI.following === null && T.UI.reading === 'hana' && !els.who.hidden, 'dragging the map frees the camera but keeps the page being read');
  els.tabTown.fire('click'); assert(els.who.hidden && S().log.length > 50 && els.events.children.length > 40 && !els.more.hidden, `town history: ${S().log.length} entries, newest first, with more on request`);
  const n0 = els.events.children.length; els.more.fire('click'); assert(els.events.children.length > n0, 'earlier entries can be opened: ' + n0 + ' to ' + els.events.children.length);
  assert(T.IDS.every(id => S().res[id].diary.length >= 2), 'every resident writes a nightly diary page: ' + S().res.mei.diary.length + ' for Mei');

  // ---------- tooltips ----------
  const L = T.TownLens, objs = T.World.OBJ, first = k => objs.find(o => L.keyOf(o) === k), uncat = [...new Set(objs.filter(o => !L.entry(o)).map(L.keyOf))];
  assert(uncat.length === 0, `all ${objs.length} buildings and objects on the map have a name and a type` + (uncat.length ? ', except ' + uncat.slice(0, 8).join(', ') : ''));
  const thin = objs.map(T.inspect).filter(m => !m.name || !m.type || !m.category || !m.place || !m.status || /undefined|\{|area\./.test(JSON.stringify(m).replace(/[{}]/g, c => (c === '{' ? '' : ''))));
  assert(thin.length === 0, 'every one says what it is, its category, its area and its current status' + (thin.length ? ': ' + JSON.stringify(thin[0]) : ''));
  assert(Object.keys(T.SITE_OBJ).length === 9 + Object.keys(T.HOMES).length, 'every workplace and home of the simulation is tied to its own building: ' + Object.keys(T.SITE_OBJ).join(', '));
  assert(cafe.size >= 4 && [...cafe].some(s => /Open/.test(s)) && [...cafe].some(s => /Closed/.test(s)) && [...cafe].some(s => / \/ \w/.test(s)), `the café's tooltip follows the simulation: ${cafe.size} different states in two days, such as "${[...cafe].find(s => / \/ \w/.test(s))}"`);
  T.reset(); const at = async m => { while (S().tick % 1440 !== m) await run(1); };
  const home = T.SITE_OBJ[T.DEF.mei.home]; await at(400); const h1 = T.inspect(home); await at(630); const h2 = T.inspect(home); await at(1430); const h3 = T.inspect(home);
  assert(h1.people.length > 0 && new Set([h1, h2, h3].map(m => m.status + JSON.stringify(m.people))).size >= 2 && /sleep/i.test(h3.status), `a home knows who lives there and who is in: ${h2.name}: "${h2.status}" at 10:30, "${h3.status}" at 23:50`);
  const lamp = objs.find(o => L.entry(o).beh === 'lamp'), seat = objs.find(o => L.entry(o).beh === 'seat'); const l3 = T.inspect(lamp).status; await at(720); const l1 = T.inspect(lamp).status;
  assert(lamp && l1 !== l3, `objects change too: ${T.inspect(lamp).name}: "${l1}" at noon, "${l3}" at night`);
  { const r = S().res.mei, keep = { fx: r.fx, fy: r.fy, inside: r.inside, act: r.act }, free = T.inspect(seat); Object.assign(r, { fx: seat.x, fy: seat.y, inside: false, act: { type: 'relax', arrived: true, place: 'park' } }); const used = T.inspect(seat); Object.assign(r, keep); assert(free.status !== used.status && /Mei/.test(used.status), `${free.name}: "${free.status}", then "${used.status}" when Mei sits there`); }
  // hit-testing across pan and zoom: a point on a building's front wall finds that building
  let hits = 0, tries = 0; T.UI.follow(null);
  for (const id in T.SITE_OBJ) for (const z of [0.4, 0.85, 1.4]) {
    const o = T.SITE_OBJ[id], p = T.P(o.x + o.w - 0.5, o.y + o.h - 0.3); T.cam.z = z; T.cam.x = p[0] + 37; T.cam.y = p[1] - 21; page.frame(1);
    const q = T.toScreen(p[0], p[1] - 10), h = T.hitTest(q[0], q[1]); tries++; if (h && (h.object === o || h.resident)) hits++; else if (h && h.object && h.object.s > o.s) hits++; // something really stands in front
  }
  assert(hits === tries, `hit-testing finds the building under the cursor at three zoom levels: ${hits} of ${tries}`);
  { const o = cafeObj, p = T.P(o.x + o.w - 0.5, o.y + o.h - 0.3); T.cam.z = 1; T.cam.x = p[0]; T.cam.y = p[1]; page.frame(1); const q = T.toScreen(p[0] - 30, p[1] - 60); // well above the heads of whoever is having lunch there
    els.map.fire('pointermove', { pointerId: 9, pointerType: 'mouse', clientX: q[0], clientY: q[1] }); page.frame(16);
    const shown = !els.tip.hidden && txt('tip'); els.map.fire('pointerleave', { pointerType: 'mouse' }); page.frame(16); assert(shown && /Café|Cafe/.test(shown) && els.tip.hidden, 'pointing at the café opens its tooltip and leaving the map closes it: ' + shown); }
  let outside = 0; for (let x = 0; x <= 1280; x += 40) for (let y = 0; y <= 800; y += 40) { const [a, b] = T.ObserverUI.placeTip(x, y, 280, 190, 1280, 800); if (a < 0 || b < 0 || a + 280 > 1280 || b + 190 > 800) outside++; if (x > a && x < a + 280 && y > b && y < b + 190) outside++; }
  assert(outside === 0, 'a tooltip never leaves the window and never sits under the cursor');

  // ---------- the AI brain, when there is one ----------
  const r = S().res.mei, menu = T.menuFor(r, 'plan');
  assert(T.validateBrain(r, 'plan', 'ok {"thought":"t","say":"","action":{"type":"go_to","target":"Beach"}}', menu).action.target === 'beach', 'valid JSON action passes');
  assert(['not json at all', '{"action":{"type":"teleport"}}', '{"action":{"type":"go_to","target":"moon"}}', '{"action":{"type":"talk_to","target":"Nobody"}}'].every(x => T.validateBrain(r, 'plan', x, menu) === null), 'garbage, unknown actions and unknown targets are rejected');
  const v = T.validateBrain(r, 'plan', '{"thought":"' + 'x'.repeat(500) + '","say":"<b>hi</b>\\n there","action":{"type":"stay"}}', menu);
  assert(v && v.thought.length === 200 && !/[<>\n]/.test(v.say), 'lengths are capped and markup is stripped');
  console.log('AI summary:', JSON.stringify({ mode, state: T.AI.state, sampleCalls: calls, ok: T.AI.ok, bad: T.AI.bad, fallbacks: T.AI.fallbacks, maxPerTownHour: maxHour }));
  const ai = T.IDS.filter(id => S().res[id].brain.ai);
  assert(ai.length === 4 && maxHour <= T.CFG.aiHourCap, '4 residents can use an AI brain and calls never exceeded the cap per town hour (max ' + maxHour + ')');
  const plain = () => T.AI.state === 'off' && T.pureMode() && T.IDS.every(id => { const st = T.brainStatus(S().res[id]); return st.color === true && !st.live; });
  if (mode === 'none') assert(calls === 0 && plain(), 'no AI: nothing called, everyone in colour, the routine brain did everything');
  if (mode === 'valid') {
    assert(T.AI.ok > 0 && T.AI.bad === 0 && prompts.length > 0, 'valid answers accepted: ' + T.AI.ok);
    assert(T.IDS.some(id => S().res[id].hist.some(e => e.k === 'mind')), 'AI thoughts appear in the residents\' history');
    assert(ai.some(id => T.brainStatus(S().res[id]).color), 'AI residents with a recent good call show in colour');
    assert(prompts.every(p => !/whispers|wish|owner|visitor/i.test(p)), 'no prompt mentions an owner, a wish or a visitor');
  }
  if (mode === 'garbage') assert(T.AI.ok === 0 && T.AI.bad > 0 && T.AI.fallbacks > 0 && ai.every(id => !T.brainStatus(S().res[id]).color), 'garbage answers all rejected, the routine brain took over: bad ' + T.AI.bad + ', fallbacks ' + T.AI.fallbacks);
  if (mode === 'denied') assert(calls >= 1 && calls <= 2 && plain(), 'permission denied: AI switches off after ' + calls + ' call(s) and the town carries on in colour');

  // ---------- languages ----------
  const ST = T.STR, enKeys = Object.keys(ST.en), CJK = /[⺀-鿿ぁ-ヿ]/, holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const lg of ['zh', 'ja']) {
    const missing = enKeys.filter(k => !(k in ST[lg])), extra = Object.keys(ST[lg]).filter(k => !(k in ST.en)), uneven = enKeys.filter(k => k in ST[lg] && holes(ST.en[k]) !== holes(ST[lg][k]));
    assert(missing.length === 0 && extra.length === 0, `every English string has a ${lg} one: ${enKeys.length} keys` + (missing.length + extra.length ? ', check ' + [...missing, ...extra].slice(0, 8).join(', ') : ''));
    assert(uneven.length === 0, `English and ${lg} strings use the same placeholders` + (uneven.length ? ': ' + uneven.slice(0, 8).join(', ') : ''));
  }
  const LS = L.STR; assert(Object.keys(LS.en).sort().join() === Object.keys(LS.zh).sort().join() && Object.keys(LS.en).sort().join() === Object.keys(LS.ja).sort().join() && Object.keys(LS.en).every(k => holes(LS.en[k]) === holes(LS.zh[k]) && holes(LS.en[k]) === holes(LS.ja[k])), `tooltip strings match in all three languages too: ${Object.keys(LS.en).length} keys`);
  const stat = page.tags.flatMap(e => ['data-i18n', 'data-i18n-aria', 'data-i18n-title'].map(a => e.attrs[a]).filter(Boolean));
  assert(stat.length > 20 && stat.every(k => k in ST.en), `static page labels all point at real strings: ${stat.length}`);
  const pr = () => T.buildPrompt(r, 'plan', {}).text; assert(pr().includes('Reply in English.'), 'English interface: plans are asked for in English');
  await run(1440); T.UI.follow('mei'); T.render(2); const evEn = els.events.children.length, tick = S().tick; drawn.length = 0;
  T.setLang('zh'); T.render(3);
  const allow = new Set(['Agent', 'Town', 'AGENT', 'TOWN', 'AI', 'EN', 'ATM', 'Claude']), latin = s => [...new Set((s.match(/[A-Za-z]{2,}/g) || []).filter(w => !allow.has(w)))];
  const aiSaid = ['Be friendly.', 'Hello! Lovely to meet you.', 'A walk in the park after work.'], cut = s => aiSaid.reduce((a, x) => a.split(x).join(''), s); // what the test AI answers, in English
  assert(T.lang === 'zh' && store.get('agent-town-lang') === 'zh' && S().tick === tick && /^第\d+天 (上午|下午)\d{1,2}:\d\d$/.test(txt('clock')) && els.events.children.length === evEn, 'one switch to Chinese leaves the town untouched: ' + txt('clock'));
  for (const id of T.IDS) { T.UI.follow(id); const left = latin(cut(page.seen())); if (left.length) assert(false, 'Chinese: English left on ' + id + '\'s page: ' + left.slice(0, 12).join(' ')); }
  els.tabTown.fire('click'); els.more.fire('click'); els.more.fire('click'); const townZh = cut(page.seen());
  assert(latin(townZh).length === 0 && CJK.test(townZh), 'history written while in English now reads in Chinese, for every resident and the town' + (latin(townZh).length ? ': ' + latin(townZh).slice(0, 12).join(' ') : ''));
  await run(300); T.render(4); const signs = latin(cut(drawn.join('\n'))); assert(signs.length === 0 && CJK.test(drawn.join('')), 'Chinese: map labels, signs and speech bubbles are in Chinese' + (signs.length ? ': ' + signs.slice(0, 12).join(' ') : ''));
  const tipZh = [...new Set(objs.flatMap(o => latin(cut(JSON.stringify(Object.values(T.inspect(o)).slice(2))))))].filter(w => !['idle', 'on', 'off', 'busy', 'name', 'act', 'still', 'true', 'false'].includes(w));
  assert(tipZh.length === 0, 'Chinese: every building and object tooltip is in Chinese' + (tipZh.length ? ': ' + tipZh.slice(0, 12).join(' ') : '')); console.log('  zh café:', JSON.stringify(T.inspect(cafeObj)));
  assert(pr().includes('Reply in Simplified Chinese.'), 'Chinese interface: plans are asked for in Simplified Chinese');
  T.setLang('ja'); T.render(5);
  assert(T.lang === 'ja' && store.get('agent-town-lang') === 'ja' && /^\d+日目 (午前|午後)\d{1,2}:\d\d$/.test(txt('clock')), 'switch to Japanese works cleanly: ' + txt('clock'));
  const townJa = cut(page.seen());
  assert(latin(townJa).length === 0 && CJK.test(townJa), 'Japanese: town history and panels have no English left over' + (latin(townJa).length ? ': ' + latin(townJa).slice(0, 12).join(' ') : ''));
  const tipJa = [...new Set(objs.flatMap(o => latin(cut(JSON.stringify(Object.values(T.inspect(o)).slice(2))))))].filter(w => !['idle', 'on', 'off', 'busy', 'name', 'act', 'still', 'true', 'false'].includes(w));
  assert(tipJa.length === 0, 'Japanese: every building and object tooltip is in Japanese' + (tipJa.length ? ': ' + tipJa.slice(0, 12).join(' ') : ''));
  assert(pr().includes('Reply in Japanese.'), 'Japanese interface: plans are asked for in Japanese');
  T.setLang('en'); T.render(6); const back = page.seen().replace(/日本語|中文/g, '').match(/[一-鿿ぁ-ヿ]+/g) || [];
  assert(T.lang === 'en' && /^Day \d+, \d{1,2}:\d\d (AM|PM)$/.test(txt('clock')) && back.length === 0, 'and back to English with nothing left over: ' + txt('clock') + (back.length ? ' ' + back.slice(0, 8).join(' ') : ''));

  // ---------- 8-bit look, determinism ----------
  let px = 0; try { els.pixelBtn.fire('click'); if (!T.pixel) px++; for (let i = 0; i < 60; i++) { T.advance(1); T.render(10000 + i * 100); } T.UI.follow('tom'); T.render(1); els.pixelBtn.fire('click'); if (T.pixel) px++; } catch (e) { px++; console.log('PIXEL EXC', e.stack.split('\n').slice(0, 4).join(' | ')); }
  assert(px === 0, '8-bit look: on, 60 minutes of drawing, off, with no exceptions');
  if (mode === 'none') {
    const hash = step => { const p = boot(); for (let t = 0; t < 2880; t += step) p.T.advance(step); const s = p.T.snapshot(); delete s.savedAt; return crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex'); };
    const a = hash(1), b = hash(1); assert(a === b, 'two separate runs of two days are identical: ' + a.slice(0, 12));
  }
  console.log(process.exitCode ? 'RESULT: FAILURES' : 'RESULT: ALL PASSED');
})().catch(e => { console.log('HARNESS CRASH', e.stack); process.exitCode = 1; });
