// =====================================================================
// Observer interface: residents to follow, history, tooltips and camera input.
// Shared by prototype/ and cloudflare-town/. It only reads from the app; the app object A has no way to change the town.
//
// A = {
//   t(key, vars), canvas, mini,
//   clock()      -> { text, minute, day, sky?: { kind, label, note }, event? }   sky and event are lines of the time plate, left out if absent
//   roster()     -> [{ id, name, role, color, state, act, place }]      state: asleep | home | work | walk | talk | out
//   detail(id)   -> { name, sub, act, mind, needs: [{ label, v }], facts: [[label, value]], mood?, source?: 'ai' | 'routine' (who found the words in `mind`), friends?: [{ name, tier, v, color }] }
//   log(id|null) -> { rev, list: [{ t, k, group, color, text(), lines?: [{ name, text }], src?: 'ai' }] }     oldest first; group: day | talk | news
//   diary(id)    -> [{ day, text, src?: 'ai' }]   (diaryRev, if given, changes whenever a page does)
//   time(tick)   -> '2:41 PM', dayOf(tick) -> 3
//   portrait(canvas, id), look() -> a string that changes when portraits must be redrawn
//   hit(px, py)  -> { resident: id, model } | { object, model } | null
//   cam: { pan(dx, dy), zoomAt(px, py, f), zoom(f), fit(), mini(fx, fy), halt() }
//   onFollow(id|null), onLayout()
// }
// =====================================================================
const ObserverUI = (() => {
const $$ = id => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function put(node, kids) { node.textContent = ''; for (const k of kids) if (k) node.append(k); }
function text(node, s) { if (node.textContent !== s) node.textContent = s; }
const press = (b, on) => b.setAttribute('aria-pressed', String(!!on));

// Where a tooltip of size w x h goes for a cursor at (px, py): beside the cursor, flipped at an edge, always fully on screen.
function placeTip(px, py, w, h, vw, vh) {
  const gap = 16, m = 8;
  let x = px + gap, y = py + gap;
  if (x + w > vw - m) x = px - gap - w;
  if (y + h > vh - m) y = py - gap - h;
  return [Math.round(Math.max(m, Math.min(x, vw - w - m))), Math.round(Math.max(m, Math.min(y, vh - h - m)))];
}

function create(A) {
  const t = A.t, cv = A.canvas, mini = A.mini, hud = $$('hud');
  const st = { follow: null, read: null, tab: 'town', filter: 'all', limit: 80, bare: false, phone: null, hover: null, sig: {}, rows: new Map() };
  const once = (k, v, f) => { if (st.sig[k] !== v) { st.sig[k] = v; f(); } };
  const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width:900px)').matches;

  // ---------- following ----------
  function follow(id) { // pick, switch, or (null) go back to the free camera
    if (id && A.onInteract) A.onInteract('follow');
    st.follow = id; st.read = id; st.tab = id ? 'who' : 'town'; st.limit = 80; st.sig.book = null;
    const s = $$('bookScroll'); if (s) s.scrollTop = 0;
    A.onFollow(id); render();
  }
  function release() { // the viewer moved the map: let go of the camera, keep the page they are reading
    if (A.onInteract) A.onInteract('move');
    if (!st.follow) return; st.follow = null; A.onFollow(null); render();
  }

  // ---------- residents ----------
  function renderRoster(list) {
    const box = $$('people'), ids = list.map(r => r.id).join();
    once('people', ids, () => {
      st.rows.clear();
      put(box, list.map(r => {
        const li = el('li'), b = el('button', 'person'), c = el('canvas'), body = el('span'), top = el('span', 'top'), name = el('b'), role = el('span', 'role'), tag = el('span', 'st'), act = el('div', 'act'), at = el('div', 'at');
        b.type = 'button'; c.width = 76; c.height = 94; top.append(name, role, tag); body.append(top, act, at); b.append(c, body); li.append(b);
        b.addEventListener('click', () => follow(st.follow === r.id ? null : r.id));
        st.rows.set(r.id, { b, c, name, role, tag, act, at }); return li;
      }));
      st.sig.look = null;
    });
    once('look', A.look(), () => { for (const r of list) A.portrait(st.rows.get(r.id).c, r.id); });
    const n = { work: 0, out: 0, home: 0 };
    for (const r of list) {
      const w = st.rows.get(r.id), on = st.follow === r.id;
      text(w.name, r.name); text(w.role, r.role); text(w.act, r.act); text(w.at, r.place); text(w.tag, t('ob.st.' + r.state));
      w.tag.className = 'st ' + r.state; w.b.className = 'person' + (!on && st.read === r.id ? ' read' : ''); press(w.b, on);
      w.b.setAttribute('title', t(on ? 'ob.unfollowRow' : 'ob.followRow', { name: r.name }));
      n[r.state === 'work' ? 'work' : r.state === 'home' || r.state === 'asleep' ? 'home' : 'out']++;
    }
    text($$('tally'), t('ob.tally', n));
    const directing = !!(A.isDirecting && A.isDirecting());
    press($$('freeCam'), !st.follow && !directing); text($$('freeNote'), st.follow || directing ? '' : t('ob.freeOn'));
    const f = st.follow && list.find(r => r.id === st.follow), ch = $$('chase'); ch.hidden = !f;
    if (f) { text($$('chaseName'), t('ob.following', { name: f.name })); text($$('chaseAct'), f.act); $$('chaseDot').style.background = f.color; text($$('chaseStop'), t('ob.stop')); }
  }

  // ---------- history ----------
  const GROUPS = ['all', 'day', 'talk', 'news'];
  function renderBook(list) {
    const who = st.read && list.find(r => r.id === st.read), mine = !!who && st.tab === 'who', tw = $$('tabWho');
    tw.hidden = !who; if (who) text(tw, who.name); press($$('tabTown'), !mine); press(tw, mine);
    $$('who').hidden = !mine;
    if (mine) renderWho(who);
    once('filters', t('ob.f.all') + st.filter, () => put($$('filters'), GROUPS.map(g => { const b = el('button', null, t('ob.f.' + g)); b.type = 'button'; press(b, st.filter === g); b.addEventListener('click', () => { st.filter = g; st.limit = 80; render(); }); return b; })));
    const id = mine ? who.id : null, log = A.log(id), today = A.clock().day;
    const aiTag = () => { const n = el('span', 'src ai', t('ob.mind.ai')); n.setAttribute('title', t('ob.mindTitle.ai')); return n; }; // only beside words that came from it
    once('book', [id, st.filter, st.limit, log.rev, today, A.diaryRev ? A.diaryRev() : '', t('ob.none')].join('|'), () => {
      const sc = $$('bookScroll'), before = sc.scrollHeight, at = sc.scrollTop;
      const all = log.list.filter(e => st.filter === 'all' || e.group === st.filter), kids = [], diary = {}; let day = null, n = 0;
      if (mine) for (const d of A.diary(id)) diary[d.day] = d;
      for (let i = all.length - 1; i >= 0 && n < st.limit; i--, n++) {
        const e = all[i], d = A.dayOf(e.t);
        if (d !== day) {
          day = d; kids.push(el('li', 'when', t(d === today ? 'ob.today' : 'ob.day', { n: d })));
          if (diary[d] && st.filter === 'all') { const q = el('li', 'diary'); q.append(el('b', null, t('ob.diary')), el('span', null, diary[d].text)); if (diary[d].src === 'ai') q.append(aiTag()); kids.push(q); }
        }
        const li = el('li', 'ev ' + e.group + (e.k === 'mind' ? ' mind' : '')), dot = el('i'); if (e.color) dot.style.background = e.color;
        const body = el('div'); body.append(el('span', null, e.text()));
        if (mine && e.lines && e.lines.length) { const d = el('div', 'said'); for (const l of e.lines) { const p = el('p'); p.append(el('b', null, l.name), ' ', l.text); d.append(p); } if (e.src === 'ai') d.append(aiTag()); body.append(d); } // on a resident's own page: what was said
        li.append(el('time', null, A.time(e.t)), dot, body); kids.push(li);
      }
      if (!n) kids.push(el('li', 'empty', t('ob.none')));
      put($$('events'), kids); $$('more').hidden = all.length <= n;
      if (at > 24) sc.scrollTop = at + (sc.scrollHeight - before); // new entries arrive on top: keep the reader's place
    });
  }
  function renderWho(r) {
    const box = $$('who'), d = A.detail(r.id);
    once('whoShape', [r.id, A.look(), t('ob.now'), st.follow === r.id, d.facts.length, d.friends ? d.friends.length : -1].join('|'), () => {
      const head = el('div', 'who-head'), c = el('canvas'), tx = el('div'), h = el('h3'), sub = el('p'); c.width = 192; c.height = 240; A.portrait(c, r.id); tx.append(h, sub);
      if (st.follow !== r.id) { const b = el('button', 'again', t('ob.again')); b.type = 'button'; b.addEventListener('click', () => follow(r.id)); tx.append(b); }
      head.append(c, tx);
      const now = el('section', 'nowbox'), doing = el('p', 'doing'), mind = el('p', 'mind'); const tags = el('div', 'tags'), mood = el('span', 'mood'), src = el('span', 'src'); tags.append(mood, src);
      now.append(el('h4', null, t('ob.now')), doing, mind, tags);
      const pals = d.friends ? el('div', 'pals') : null, bonds = (d.friends || []).map(() => { const w = el('div', 'pal'), n = el('b'), k = el('span'), tr = el('div'), i = el('i'); tr.append(i); w.append(n, k, tr); pals.append(w); return { n, k, i }; });
      if (pals) { pals.prepend(el('h4', null, t('ob.friends'))); if (!bonds.length) pals.append(el('p', null, t('ob.noFriends'))); }
      const needs = el('div', 'needs'), bars = d.needs.map(() => { const w = el('div', 'need'), l = el('span'), lb = el('span'), v = el('b'), tr = el('div'), i = el('i'); l.append(lb, v); tr.append(i); w.append(l, tr); needs.append(w); return { w, lb, v, i }; });
      const facts = el('dl', 'facts'), vals = d.facts.map(() => { const a = el('dt'), b = el('dd'); facts.append(a, b); return [a, b]; });
      put(box, [head, now, needs, pals, facts, el('h4', 'past', t('ob.before'))]); st.who = { h, sub, doing, mind, bars, vals, mood, src, tags, bonds };
    });
    const w = st.who; text(w.h, d.name); text(w.sub, d.sub); text(w.doing, d.act); text(w.mind, d.mind ? t('ob.mind') + ': ' + d.mind : ''); w.mind.hidden = !d.mind;
    w.tags.hidden = !d.mood && !d.source; text(w.mood, d.mood || ''); w.mood.className = 'mood ' + String(d.moodKey || d.mood || '').toLowerCase(); w.mood.hidden = !d.mood;
    w.src.hidden = !d.source; if (d.source) { text(w.src, t('ob.mind.' + d.source)); w.src.className = 'src ' + d.source; w.src.setAttribute('title', t('ob.mindTitle.' + d.source)); }
    (d.friends || []).forEach((f, i) => { const b = w.bonds[i]; if (!b) return; text(b.n, f.name); text(b.k, f.tier); b.i.style.width = f.v + '%'; b.i.style.background = f.color; });
    d.needs.forEach((n, i) => { const b = w.bars[i], v = Math.round(n.v); text(b.lb, n.label); text(b.v, String(v)); b.i.style.width = v + '%'; b.w.className = 'need' + (v < 30 ? ' low' : ''); });
    d.facts.forEach((f, i) => { if (w.vals[i]) { text(w.vals[i][0], f[0]); text(w.vals[i][1], f[1]); } });
  }
  function renderClock() {
    const c = A.clock(); text($$('clock'), c.text); $$('dayNow').style.left = (c.minute / 14.4).toFixed(2) + '%';
    const s = $$('sky'), h = $$('happening'); s.hidden = !c.sky; h.hidden = !c.event;
    if (c.sky) { $$('skyIcon').className = c.sky.kind; text($$('skyName'), c.sky.label); text($$('skyNote'), c.sky.note || ''); }
    if (c.event) text(h, c.event);
  }
  function render() { renderClock(); const list = A.roster(); renderRoster(list); renderBook(list); }
  function refresh() { st.sig = {}; render(); if (st.hover) drawTip(true); } // after a language or look change

  // ---------- tooltip ----------
  const tip = $$('tip'); let ptr = null, hoverAt = 0, camSig = '', tipSig = '';
  function drawTip(force) {
    const h = st.hover; if (!h || !ptr) { if (!tip.hidden) tip.hidden = true; tipSig = ''; return; }
    const m = h.model, sig = JSON.stringify(m);
    if (force || sig !== tipSig) {
      tipSig = sig;
      const kids = [el('strong', null, m.name), el('div', 'what', [m.type, m.category, m.place].filter((x, i, a) => x && x !== m.name && a.indexOf(x) === i).join(' · '))];
      const s = el('div', 'state ' + m.tone); s.append(el('i'), el('span', null, m.status)); kids.push(s);
      if (m.people.length) { const ul = el('ul'); for (const p of m.people.slice(0, 5)) { const li = el('li'); li.append(el('b', null, p.name), el('span', null, p.act ? ' · ' + p.act : '')); ul.append(li); } if (m.people.length > 5) ul.append(el('li', null, '+' + (m.people.length - 5))); kids.push(el('span', 'label', m.peopleLabel), ul); }
      if (m.note) kids.push(el('p', 'note', m.note));
      put(tip, kids);
    }
    tip.hidden = false;
    const w = tip.offsetWidth || 240, hh = tip.offsetHeight || 90, [x, y] = placeTip(ptr.x, ptr.y, w, hh, window.innerWidth, window.innerHeight);
    tip.style.transform = `translate(${x}px,${y}px)`;
  }
  function hoverTick(now, view) { // called every frame; works only when the cursor, the camera or the town has moved on
    if (!ptr || pts.size && !ptr.pin) { if (st.hover) { st.hover = null; drawTip(); cursor(); } return; }
    const moved = ptr.dirty || (view !== camSig && now - hoverAt > 60);
    if (!moved && now - hoverAt < 300) return;
    hoverAt = now; camSig = view; ptr.dirty = false;
    st.hover = A.hit(ptr.lx, ptr.ly); drawTip(); cursor();
  }
  function cursor() { cv.className = [cv.className.includes('pixelated') ? 'pixelated' : '', pts.size ? 'drag' : st.hover ? (st.hover.resident ? 'on-person' : 'over') : ''].filter(Boolean).join(' '); }

  // ---------- camera input: the only thing a viewer can move is the view ----------
  const pts = new Map(); let tap = null, pinch = 0;
  const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const point = (e, pin) => { const p = local(e); ptr = { x: e.clientX, y: e.clientY, lx: p[0], ly: p[1], dirty: true, pin: !!pin }; };
  const spread = () => { const a = [...pts.values()]; return { d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, x: (a[0][0] + a[1][0]) / 2, y: (a[0][1] + a[1][1]) / 2 }; };
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return; const p = local(e); pts.set(e.pointerId, p); ptr = null; A.cam.halt();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    tap = pts.size === 1 ? { x: p[0], y: p[1], far: false } : null; if (pts.size === 2) pinch = spread().d; cursor();
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType !== 'touch') point(e); return; }
    const p = local(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) { if (tap && !tap.far && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) { tap.far = true; release(); } if (!tap || tap.far) A.cam.pan(p[0] - o[0], p[1] - o[1]); }
    else if (pts.size === 2) { release(); const s = spread(); A.cam.pan((p[0] - o[0]) / 2, (p[1] - o[1]) / 2); A.cam.zoomAt(s.x, s.y, s.d / pinch); pinch = s.d; }
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (tap && !tap.far && e.type === 'pointerup') { const h = A.hit(tap.x, tap.y); if (h && h.resident) follow(h.resident); else if (e.pointerType === 'touch') { point(e, true); if (!h) ptr = null; } }
    if (e.pointerType !== 'touch' && e.type === 'pointerup') point(e);
    tap = null; cursor();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', e => { if (!pts.size && e.pointerType !== 'touch') ptr = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); const p = local(e), d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; if (A.onInteract) A.onInteract('zoom'); A.cam.halt(); A.cam.zoomAt(p[0], p[1], Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0018))); if (ptr) ptr.dirty = true; }, { passive: false });
  let miniDown = false;
  const miniGo = e => { const r = mini.getBoundingClientRect(); release(); A.cam.halt(); A.cam.mini(Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))), Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)))); };
  mini.addEventListener('pointerdown', e => { miniDown = true; try { mini.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ } miniGo(e); });
  mini.addEventListener('pointermove', e => { if (miniDown) miniGo(e); });
  ['pointerup', 'pointercancel'].forEach(n => mini.addEventListener(n, () => { miniDown = false; }));
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, step = 90, inList = e.target && e.target.closest && e.target.closest('.scroll,.people');
    if (k === 'Escape') { const used = A.onEscape ? A.onEscape() : false; if (!st.follow && !st.read && !used) return; if (st.follow || st.read) follow(null); }
    else if (k === 'h' || k === 'H') setBare(!st.bare);
    else if (/^Arrow/.test(k) && !inList) { release(); A.cam.halt(); A.cam.pan(k === 'ArrowLeft' ? step : k === 'ArrowRight' ? -step : 0, k === 'ArrowUp' ? step : k === 'ArrowDown' ? -step : 0); }
    else if (k === '+' || k === '=') { if (A.onInteract) A.onInteract('zoom'); A.cam.zoom(1.4); }
    else if (k === '-' || k === '_') { if (A.onInteract) A.onInteract('zoom'); A.cam.zoom(1 / 1.4); }
    else if (k === '0') { release(); A.cam.fit(); }
    else return;
    if (e.preventDefault) e.preventDefault();
  });

  // ---------- panels ----------
  function layout() {
    hud.className = 'hud' + (st.bare ? ' bare' : '') + (st.phone ? ' show-' + st.phone : '');
    press($$('hidePanels'), st.bare); text($$('hidePanels'), t(st.bare ? 'ob.show' : 'ob.hide'));
    press($$('openRoster'), st.phone === 'roster'); press($$('openBook'), st.phone === 'book');
    const bar = $$('zoomIn').closest && $$('zoomIn').closest('.bar'); if (bar && hud.style.setProperty) hud.style.setProperty('--dock', bar.offsetHeight + 'px');
    A.onLayout();
  }
  function setBare(v) { st.bare = v; layout(); }
  const openSheet = n => { st.phone = st.phone === n ? null : n; layout(); };
  function insets() { // screen edges covered by panels, so the camera can centre on what is actually visible
    if (isPhone()) return { l: 0, r: 0, t: 70, b: st.phone ? Math.round(window.innerHeight * 0.42) + 70 : 60 };
    const w = (q, d) => { const n = document.querySelector && document.querySelector(q), r = n && n.getBoundingClientRect && n.getBoundingClientRect(); return r && r.width ? r.width + 12 : d; };
    return st.bare ? { l: 0, r: 0, t: 0, b: 60 } : { l: w('.side.left', 0), r: w('.side.right', 0), t: 0, b: 60 };
  }
  $$('freeCam').addEventListener('click', () => { if (A.onInteract) A.onInteract('free'); follow(null); });
  $$('chaseStop').addEventListener('click', () => follow(null));
  $$('tabTown').addEventListener('click', () => { st.tab = 'town'; st.limit = 80; render(); $$('bookScroll').scrollTop = 0; });
  $$('tabWho').addEventListener('click', () => { st.tab = 'who'; st.limit = 80; render(); $$('bookScroll').scrollTop = 0; });
  $$('more').addEventListener('click', () => { const s = $$('bookScroll'), at = s.scrollTop; st.limit += 120; st.sig.book = null; s.scrollTop = 0; render(); s.scrollTop = at; });
  $$('zoomIn').addEventListener('click', () => { if (A.onInteract) A.onInteract('zoom'); A.cam.zoom(1.4); });
  $$('zoomOut').addEventListener('click', () => { if (A.onInteract) A.onInteract('zoom'); A.cam.zoom(1 / 1.4); });
  $$('zoomFit').addEventListener('click', () => { release(); A.cam.fit(); });
  $$('hidePanels').addEventListener('click', () => setBare(!st.bare));
  $$('openRoster').addEventListener('click', () => openSheet('roster'));
  $$('openBook').addEventListener('click', () => openSheet('book'));
  window.addEventListener('resize', layout);

  return { render, refresh, renderClock, layout, follow, release, hoverTick, insets, zoomText: s => text($$('zoomPct'), s),
    get following() { return st.follow; }, get reading() { return st.read; }, get hover() { return st.hover; } };
}
return { create, placeTip };
})();
