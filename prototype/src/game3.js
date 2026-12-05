
// ---------- drawing: the kit's diorama, camera on your resident ----------
const cv = $('cv'), ctx = cv.getContext('2d');
const ZOOMS = [0.5, 0.7, 1, 1.4];
const GB = { x0: -ROWS * 32 - 24, y0: -24, w: (COLS + ROWS) * 32 + 48, h: (COLS + ROWS) * 16 + 84 };
let view = { w: 760, h: 500, k: 1 }, cam = null, groundCv = null;
const STATICS = [], sprites = {}, ui = { pub: null, sig: {}, starter: 'mei', resetArmed: 0 };
function buildStatics() {
  const B = id => BLD.find(b => b.id === id), cottage = B('cottage');
  for (const id in HOMES) { const h = HOMES[id], b = h.kind ? B(h.kind) : Object.assign({}, cottage, h.mod || {}); h.top = bTop(b); STATICS.push({ d: h.x + b.w + b.h - 0.6, x: h.x + 1, y: 1, f: c => building(c, b, h.x, 0) }); }
  SHOPS.forEach(([, kind, x, y]) => { let b = B(kind); if (kind === 'supermarket') b = Object.assign({}, b, { sign: 'GROCERY' }); STATICS.push({ d: x + y + b.w + b.h - 0.6, x: x + 1, y: y + 1, f: c => building(c, b, x, y) }); });
  const hut = B('beachhut'); STATICS.push({ d: 22 + 15 + 1.4, x: 22, y: 15, f: c => building(c, hut, 22, 15) });
  PROPS.forEach(([x, y, k]) => STATICS.push({ d: x + y + (['swing', 'slide', 'noticeboard', 'fountain', 'lifeguard'].includes(k) ? 0.6 : 0.5), x, y, f: c => prop(c, k, x, y) }));
  PLANTS.forEach(([x, y, k]) => STATICS.push({ d: x + y + 0.6, x, y, f: c => nature(c, k, x, y) }));
  [[6, 10, 'ducklings'], [11, 16, 'crab'], [14, 18, 'seagull'], [12, 11, 'butterflies'], [21, 2, 'pigeons']].forEach(([x, y, k]) => STATICS.push({ d: x + y + 0.5, x, y, f: c => animal(c, k, x, y) }));
}
function buildGround() {
  const s = (typeof window !== 'undefined' && window.innerWidth < 700) ? 1.5 : 2;
  groundCv = document.createElement('canvas'); groundCv.width = Math.ceil(GB.w * s); groundCv.height = Math.ceil(GB.h * s);
  const g = groundCv.getContext('2d'); g.setTransform(s, 0, 0, s, -GB.x0 * s, -GB.y0 * s);
  const a = P(0, ROWS), b = P(COLS, ROWS), c = P(COLS, 0), BASE = 22;
  poly(g, [a, b, U(b, -BASE), U(a, -BASE)], '#C99B6B', 1.4); poly(g, [b, c, U(c, -BASE), U(b, -BASE)], '#A97C50', 1.4);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const k = tiles[y][x]; if (k === 'lily') nature(g, 'lilypads', x, y); else tile(g, k, x, y); }
  g.save(); const pl = P(COLS * 0.3, ROWS); g.translate(pl[0], pl[1] + 6); g.transform(1, 0.5, 0, 1, 0, 0); rr(g, -58, 0, 116, 12, 3, '#F2C14E', 1); g.fillStyle = '#4A3516'; g.font = '700 8px ' + FONT_D; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('map.sign'), 0, 6.5); g.restore();
}
function resize() {
  const w = cv.clientWidth || 760, h = cv.clientHeight || 500, k = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  view = { w, h, k };
}
function spriteFor(r, color, s) {
  const ss = Math.min(4, Math.max(1, Math.ceil(s * 2) / 2)), key = (color ? 'c' : 'g') + ss; let sp = sprites[r.id];
  if (sp && sp.key === key) return sp.cv;
  const c = (sp && sp.cv) || document.createElement('canvas'); c.width = Math.ceil(GW * ss); c.height = Math.ceil(GH * ss);
  const g = c.getContext('2d'); g.setTransform(ss, 0, 0, ss, 0, 0); g.clearRect(0, 0, GW, GH);
  resident(g, Object.assign({}, DEF[r.id].look, { online: color }), GX, GY);
  sprites[r.id] = { key, cv: c }; return c;
}
function nightAmt() { const h = S.t % 1440 / 60; return h >= 18 ? Math.min(1, (h - 18) / 3) : h < 5 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : 0; }
function pill(text, x, y, bg, fg, size, bold) {
  ctx.font = `${bold ? 700 : 600} ${size}px ${bold ? FONT_D : FONT_B}`; const w = ctx.measureText(text).width + 12, hh = size + 7;
  ctx.fillStyle = bg; ctx.beginPath(); const r = hh / 2, l = x - w / 2, t = y - hh / 2; ctx.moveTo(l + r, t); ctx.arcTo(l + w, t, l + w, t + hh, r); ctx.arcTo(l + w, t + hh, l, t + hh, r); ctx.arcTo(l, t + hh, l, t, r); ctx.arcTo(l, t, l + w, t, r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5); return w;
}
function wrapText(text, n) { // up to 3 lines of about n letters; Chinese has no spaces, so it may break between any two characters
  const out = []; let cur = '', cw = 0;
  for (const word of String(text).split(' ')) {
    const bits = hasCJK(word) ? (word.match(/[⺀-꓏豈-﫿＀-￯]|[^⺀-꓏豈-﫿＀-￯]+/g) || []) : [word];
    bits.forEach((b, i) => { const sep = i === 0 && cur ? ' ' : '', w = wlen(b); if (cur && cw + sep.length + w > n) { out.push(cur); cur = b; cw = w; } else { cur += sep + b; cw += sep.length + w; } });
  }
  if (cur) out.push(cur); return out.slice(0, 3);
}
function draw(now) {
  resize(); const { w, h, k } = view, z = ZOOMS[S.zoom] || 0.7, me = owner(), s = k * z;
  const tp = P(me.fx + 0.5, me.fy + 0.5); if (!cam) cam = [tp[0], tp[1] - 24]; cam[0] += (tp[0] - cam[0]) * 0.14; cam[1] += (tp[1] - 24 - cam[1]) * 0.14;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#BFD9E6'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(s, 0, 0, s, w * k / 2 - cam[0] * s, h * k / 2 - cam[1] * s);
  if (groundCv) ctx.drawImage(groundCv, GB.x0, GB.y0, GB.w, GB.h);
  if (S.rings && !me.inside) {
    const ring = (R, fill, stroke, dash, lw) => { ctx.beginPath(); ctx.ellipse(tp[0], tp[1], R * 32 * Math.SQRT2, R * 16 * Math.SQRT2, 0, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.setLineDash(dash); ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.setLineDash([]); };
    ring(14 * hearOf(me) / 10, null, 'rgba(60,90,160,.35)', [3, 7], 1.5); ring(talkRange(me), 'rgba(90,140,230,.08)', 'rgba(50,90,190,.8)', [8, 6], 2); ring(sightOf(me), 'rgba(255,220,90,.14)', 'rgba(200,140,20,.9)', [], 2);
  }
  const hw = w / 2 / z + 150, hh = h / 2 / z + 170, objs = [];
  for (const o of STATICS) { const p = P(o.x + 0.5, o.y + 0.5); if (Math.abs(p[0] - cam[0]) < hw && Math.abs(p[1] - cam[1]) < hh) objs.push(o); }
  const shown = [];
  for (const r of all()) {
    if (r.inside) { r._sx = -999; continue; }
    const p = P(r.fx + 0.5, r.fy + 0.5); if (Math.abs(p[0] - cam[0]) > hw || Math.abs(p[1] - cam[1]) > hh) { r._sx = -999; continue; }
    const color = brainStatus(r).color, bob = r.path.length && !r.conv ? Math.abs(Math.sin(now / 110 + r.x)) * 2 : 0;
    objs.push({ d: r.fx + r.fy + 1.2, f: c => { if (r === me) { c.beginPath(); c.ellipse(p[0], p[1], 15, 7.5, 0, 0, Math.PI * 2); c.strokeStyle = '#F2C14E'; c.lineWidth = 2.5; c.stroke(); } c.drawImage(spriteFor(r, color, s), p[0] - GX, p[1] - GY - bob, GW, GH); } });
    shown.push([r, p, color]);
  }
  objs.sort((a, b) => a.d - b.d); for (const o of objs) o.f(ctx);
  const nt = nightAmt(); if (nt > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(24,30,78,${0.4 * nt})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const toS = (wx, wy) => [(wx - cam[0]) * z + w / 2, (wy - cam[1]) * z + h / 2];
  for (const id of PLACE_IDS) { const L = PLACES[id].lab, p = P(L[0], L[1]), q = toS(p[0], p[1] - L[2]); pill(t('lab.' + id), q[0], q[1], 'rgba(32,36,33,.78)', '#FFFFFF', 12, true); }
  for (const id in HOMES) { const hm = HOMES[id], names = IDS.filter(r => DEF[r].home === id).map(r => dispName(r)), p = P(hm.x + 1, 2), q = toS(p[0], p[1] - hm.top - 8); pill(names.length > 2 ? t('map.apartments') : names.length === 2 ? t('map.two', { a: names[0], b: names[1] }) : t('map.home', { name: names[0] }), q[0], q[1], 'rgba(255,255,255,.85)', '#202421', 10.5, false); }
  { const p = P(22, 3.5), q = toS(p[0], p[1]); pill(t('pl.street'), q[0], q[1], 'rgba(32,36,33,.5)', '#FFFFFF', 10.5, true); }
  const nowMs = Date.now();
  for (const [r, p, color] of shown) {
    const q = toS(p[0], p[1] - 64); r._sx = q[0]; r._sy = q[1] + 34 * z;
    const txt = (color ? '● ' : '') + dispName(r.id);
    pill(txt, q[0], q[1], r === me ? '#F2C14E' : 'rgba(255,255,255,.92)', '#202421', 10.5, false);
    if (r.bubble && r.bubble.until > nowMs) { const said = rv(r.bubble.line), lines = wrapText(r.bubble.lv === 2 ? clip(said, 90) : r.bubble.lv === 1 ? clip(garble(said), 60) : '…', 28); ctx.font = '500 11px ' + FONT_B; let bw = 0; for (const l of lines) bw = Math.max(bw, ctx.measureText(l).width); bw += 14; const bh = lines.length * 14 + 8, bx = clamp(q[0] - bw / 2, 4, Math.max(4, w - bw - 4)), by = q[1] - 14 - bh;
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3B2F45'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#202421'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, bx + 7, by + 11 + i * 14)); }
  }
  if (me.inside) { const q = toS(tp[0], tp[1] - 30); pill(t('map.inside', { name: N(me.id), act: actMsg(me) }), clamp(q[0], 90, Math.max(90, w - 90)), q[1], '#F2C14E', '#202421', 11, false); }
}

// ---------- owner panel ----------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function fill(node, kids) { node.textContent = ''; for (const kd of kids) node.append(kd); }
function once(key, val, fn) { if (ui.sig[key] !== val) { ui.sig[key] = val; fn(); } }
function renderLog(node, list) { fill(node, list.map(m => { const d = el('div', 'msg ' + m.k), who = m.wm ? rv(m.wm) : m.who; if (who) d.append(el('span', 'who', who)); d.append(el('span', null, show(m))); return d; })); node.scrollTop = node.scrollHeight; }
function renderWishes() {
  const me = owner(), box = $('wishList'), kids = [];
  if (!S.wishes.length) kids.push(el('p', 'note', t('wish.none')));
  for (const w of S.wishes) {
    const d = el('div', 'wish'), top = el('div', 'row split'); top.append(el('strong', null, w.text));
    top.append(el('span', 'chip' + (w.status === 'declined' || w.status === 'let go' ? ' warn' : w.status === 'accepted' || w.status === 'done' ? '' : ' gray'), t('ws.' + w.status, { name: N(me.id) }))); d.append(top);
    const ans = w.am ? rv(w.am) : w.answer; if (ans) d.append(el('q', null, ans));
    if (w.status === 'accepted') { if (w.kind !== 'open') { const b = el('div', 'bar'), i = el('i'); i.style.width = Math.round(w.p * 100) + '%'; b.append(i); d.append(b); } const note = w.nm ? rv(w.nm) : w.note; if (note) d.append(el('span', 'note', note)); }
    const rm = el('button', 'btn ghost small', t(w.status === 'accepted' || w.status === 'new' || w.status === 'considering' ? 'wish.takeBack' : 'wish.clear')); rm.type = 'button';
    rm.addEventListener('click', () => { S.wishes = S.wishes.filter(x => x !== w); if (w.status === 'accepted') jr('wish', M('j.tookBack', { text: w.text })); uiDirty = true; ui.sig.wish = null; save(); });
    const rw = el('div', 'row'); rw.append(rm); d.append(rw); kids.push(d);
  }
  fill(box, kids);
  const full = S.wishes.filter(w => ['new', 'considering', 'accepted'].includes(w.status)).length >= 3; $('wishAdd').disabled = full; $('wishInput').disabled = full; $('wishInput').placeholder = t(full ? 'wish.phFull' : 'wish.ph');
}
function renderPub() {
  const card = $('pubCard'); if (!ui.pub || !S) { card.hidden = true; return; }
  const o = S.res[ui.pub], me = owner(), meN = N(me.id), d = DEF[o.id], st = brainStatus(o), k = me.know[o.id], kids = [];
  card.hidden = false; $('pubName').textContent = dispName(o.id);
  kids.push(el('p', null, t('pub.head', { species: M('r.' + o.id + '.species'), mood: moodOf(o) })));
  const row = el('p'); row.append(el('span', 'chip' + (st.color ? '' : ' gray'), t(st.color ? 'ui.inColor' : 'ui.bw')), document.createTextNode(' ' + st.why)); kids.push(row);
  kids.push(el('h3', null, o === me ? t('pub.yours') : t('pub.knows', { name: meN })));
  const ul = el('ul');
  if (o === me) ul.append(el('li', null, t('j.is', { name: meN, act: actMsg(me) })));
  else if (!k) ul.append(el('li', null, t('pub.nothing', { name: meN })));
  else {
    ul.append(el('li', null, k.met ? t('pub.met', { name: meN }) : t('pub.notMet', { name: meN, desc: M('r.' + o.id + '.desc') })));
    if (k.seenAt) ul.append(el('li', null, t('pub.lastSeen', { at: { at: k.seenAt }, st: { st: k.seenT }, doing: k.doing })));
    ul.append(el('li', null, t('pub.thinks', { name: meN, rel: M(relKey(me.rel[o.id])) })));
    for (const id in me.facts) { const f = me.facts[id]; if (f.about === o.id) ul.append(el('li', null, t('pub.fact', { fact: { x: f.m || f.text, cap: 1 }, src: M('pub.src' + Math.min(2, f.depth)) }))); }
    me.mem.filter(m => m.about === o.id).slice(-3).forEach(m => ul.append(el('li', null, t('pub.mem', { st: { st: m.t }, text: m.m || m.text }))));
  }
  kids.push(ul); fill($('pubBody'), kids);
}
function showRecap(rc) { // rc holds messages, so the open recap follows a language switch
  const kids = [], meN = N(owner().id), hrs = rc.mins / 60; ui.recap = rc;
  $('recapTitle').textContent = rc.titleM ? rv(rc.titleM) : rc.title;
  if (rc.mins < 1) kids.push(el('p', null, t('rc.moment', { doing: rc.doingM })));
  else {
    kids.push(el('p', 'note', t('rc.went', { dur: hrs >= 1 ? M('rc.hours', { n: Math.round(hrs * 10) / 10 }) : M('rc.mins', { n: rc.mins }), from: { st: rc.from }, to: { st: rc.to } })));
    const ul = el('ul');
    if (rc.didE.length) rc.didE.forEach(e => ul.append(el('li', null, show(e)))); else ul.append(el('li', null, rv(rc.doingM)));
    ul.append(el('li', null, rc.metIds.length ? t('rc.talked', { name: meN, list: { list: metList(rc.metIds) } }) : t('rc.talkedNone', { name: meN })));
    rc.newsE.forEach(e => ul.append(el('li', null, show(e))));
    const dc = rc.coins[1] - rc.coins[0]; ul.append(el('li', null, t(dc > 0 ? 'rc.coinsUp' : dc < 0 ? 'rc.coinsDown' : 'rc.coinsSame', { a: rc.coins[0], b: rc.coins[1], d: Math.abs(dc) })));
    rc.rel.forEach(q => ul.append(el('li', null, t('rc.closer', { name: N(q.id), d: q.d, word: M(q.wk) }))));
    if (!rc.rel.length) ul.append(el('li', null, t('rc.noRel')));
    rc.wishes.forEach(q => ul.append(el('li', null, t('rc.wish', { text: q.text, line: q.lm || q.line }))));
    if (!rc.wishes.length) ul.append(el('li', null, t('rc.noWishes')));
    kids.push(ul);
  }
  fill($('recapBody'), kids); $('recapCard').hidden = false;
}
const BARS = ['hunger', 'energy', 'social', 'fun'];
function renderUI() {
  const me = owner(), meN = N(me.id), st = brainStatus(me);
  $('clock').textContent = stamp(S.tick);
  $('where').textContent = t('ui.where', { name: meN, act: actMsg(me) });
  once('me', `${dispName(me.id)}|${actLabel(me)}|${moodOf(me)}|${st.why}|${Math.floor(me.coins)}|${me.food}|${BARS.map(b => Math.round(me.needs[b])).join()}`, () => {
    $('meName').textContent = dispName(me.id); $('meBrain').textContent = t(st.color ? 'ui.inColor' : 'ui.bw'); $('meBrain').className = 'chip' + (st.color ? '' : ' gray');
    $('meDoing').textContent = t('me.doing', { species: M('r.' + me.id + '.species'), role: M('role.' + DEF[me.id].job.role), act: { x: actMsg(me), cap: 1 }, mood: moodOf(me), coins: Math.floor(me.coins), food: me.food });
    $('meBrainWhy').textContent = st.why;
    const kids = []; for (const key of BARS) { const v = Math.round(me.needs[key]); const b = el('div', 'bar' + (v < 30 ? ' low' : '')), i = el('i'); i.style.width = v + '%'; b.append(i); kids.push(el('span', null, t('bar.' + key)), b, el('span', null, String(v))); }
    fill($('bars'), kids);
  });
  once('wish', JSON.stringify(S.wishes.map(w => [w.id, w.status, Math.round(w.p * 100), w.note, w.answer])) + asleep(me), renderWishes);
  once('feed', S.jseq, () => fill($('feed'), S.journal.slice(-40).reverse().map(e => { const li = el('li'); li.append(el('time', null, stamp(e.t)), el('span', null, show(e))); return li; })));
  once('th', S.thoughts.length + '|' + (S.thoughts[0] ? S.thoughts[0].t + S.thoughts[0].text : ''), () => fill($('thoughts'), S.thoughts.length ? S.thoughts.map(e => { const li = el('li'); li.append(el('time', null, t('thm.meta', { st: { st: e.t }, kind: M(e.ai ? 'thm.ai' : 'thm.routine') })), el('span', null, show(e))); return li; }) : [el('li', 'note', t('thm.none'))]));
  once('diary', S.diary.length, () => fill($('diary'), S.diary.length ? S.diary.map(e => { const li = el('li'); li.append(el('time', null, t('time.day', { day: e.day })), el('span', null, e.parts ? e.parts.map(p => rv(p)).join(t('sep.sent')) : e.text)); return li; }) : [el('li', 'note', t('diary.none'))]));
  once('wl', S.whisperLog.length + '|' + (S.whisperLog.length ? S.whisperLog[S.whisperLog.length - 1].text : ''), () => renderLog($('whisperLog'), S.whisperLog));
  once('tl', S.talkLog.length + '|' + (S.talkLog.length ? S.talkLog[S.talkLog.length - 1].text : ''), () => renderLog($('talkLog'), S.talkLog));
  const near = talkTargets();
  once('near', near.map(o => o.id + o.name).join(), () => { const sel = $('talkSel'), cur = sel.value; fill(sel, near.length ? near.map(o => { const op = el('option', null, dispName(o.id)); op.value = o.id; return op; }) : [el('option', null, asleep(me) ? t('talk.asleep', { name: meN }) : t('talk.nobody'))]); if (near.some(o => o.id === cur)) sel.value = cur; $('talkSend').disabled = !near.length; $('talkInput').disabled = !near.length; });
  const tid = $('talkSel').value; $('talkCount').textContent = S.res[tid] && near.length ? t('talk.count', { n: Math.max(0, talkLeft(tid)), cap: CFG.talkCap, name: N(tid) }) : '';
  const hr = Math.floor(S.tick / 60); $('aiCount').textContent = t('ai.count', { n: S.ai.hour === hr ? S.ai.count : 0, cap: CFG.aiHourCap });
  $('aiNote').textContent = AI.state === 'checking' ? t('ai.checking') : AI.state !== 'ready' ? (AI.note ? rv(AI.note) : t('ai.unavailable')) : !S.aiOn ? t('ai.switchedOff') : (AI.note ? rv(AI.note) : t('ai.onFor', { list: { list: all().filter(r => r.brain.ai).map(r => N(r.id)) } }));
  $('aiToggle').textContent = t(S.aiOn ? 'ai.on' : 'ai.off'); $('aiToggle').setAttribute('aria-pressed', String(!!S.aiOn));
  for (const v of [1, 10, 60]) $('sp' + v).setAttribute('aria-pressed', String(S.speed === v));
  $('ringsBtn').setAttribute('aria-pressed', String(!!S.rings)); $('ringsNote').hidden = !S.rings;
  if (ui.pub) once('pub', ui.pub + '|' + Math.floor(S.tick / 5) + brainStatus(S.res[ui.pub]).why, renderPub);
}

// ---------- language switch: one tap, no reload, the simulation keeps running ----------
function applyStatic() { // labels written in the page's HTML carry data-i18n attributes
  if (!document.querySelectorAll) return;
  const each = (attr, fn) => { for (const e of Array.from(document.querySelectorAll('[' + attr + ']'))) fn(e, t(e.getAttribute(attr))); };
  each('data-i18n', (e, s) => { e.textContent = s; });
  each('data-i18n-aria', (e, s) => e.setAttribute('aria-label', s));
  each('data-i18n-ph', (e, s) => e.setAttribute('placeholder', s));
  each('data-i18n-title', (e, s) => e.setAttribute('title', s));
}
function rebuildGround() { try { buildGround(); } catch (e) { groundCv = null; } }
function applyLang() { // shows everything again in the current language
  try { document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en'; } catch (e) {}
  try { document.title = t('doc.title'); } catch (e) {}
  applyStatic();
  $('langEn').setAttribute('aria-pressed', String(LANG === 'en')); $('langZh').setAttribute('aria-pressed', String(LANG === 'zh'));
  ui.sig = {}; ui.resetArmed = 0;
  rebuildGround(); // the street sign on the ground is painted once
  if (S) { renderUI(); renderPub(); if (!$('recapCard').hidden && ui.recap) showRecap(ui.recap); }
  else { $('clock').textContent = stamp(360); showStart(); }
  uiDirty = true;
}
function setLang(l, remember) {
  LANG = l === 'zh' ? 'zh' : 'en';
  if (remember !== false) { try { localStorage.setItem(LANG_KEY, LANG); } catch (e) {} }
  if (S) S.lang = LANG;
  if (LANG === 'zh') loadCjkFont(rebuildGround);
  applyLang();
  if (S) save();
}

// ---------- start screen, input, loop ----------
function showStart() {
  $('game').hidden = true; $('startCard').hidden = false; $('recapCard').hidden = true;
  const box = $('starters'); box.textContent = '';
  DEFS.filter(d => d.starter).forEach(d => {
    const b = el('button', 'starter'); b.type = 'button'; b.setAttribute('aria-pressed', String(ui.starter === d.id));
    const c = el('canvas'); c.width = 192; c.height = 240; const g = c.getContext('2d'); g.setTransform(2.4, 0, 0, 2.4, 0, 0); resident(g, d.look, 40, 84);
    b.append(c, el('strong', null, dispName(d.id)), el('span', null, t('ui.starterLine', { species: M('r.' + d.id + '.species'), role: M('role.' + d.job.role) })), el('span', 'note', t('r.' + d.id + '.bio')));
    b.addEventListener('click', () => { ui.starter = d.id; $('startName').value = dispName(d.id); showStart(); });
    box.append(b);
  });
  const cur = $('startName').value, d0 = DEF[ui.starter]; if (!cur || cur === d0.name || cur === d0.zh) $('startName').value = dispName(ui.starter); // an untouched default name follows the language
}
function beginGame(id, name) {
  const nm = cleanText(name, 16); // a default name, in either language, stays the default so that it follows the language
  S = freshState(id, !nm || nm === DEF[id].zh ? DEF[id].name : nm); S.lang = LANG;
  jr('did', M(DEF[id].home === 'h3' ? 'j.movedApt' : 'j.movedCottage', { name: N(id) }));
  enterGame(); save();
}
function enterGame() {
  cam = null; ui.sig = {}; ui.pub = null; for (const k in sprites) delete sprites[k];
  $('startCard').hidden = true; $('game').hidden = false; $('pubCard').hidden = true;
  for (const k of ['Social', 'Thrifty', 'Ambitious', 'Adventurous']) $('sl' + k).value = Math.round(S.sliders[k.toLowerCase()] * 100);
  uiDirty = true;
}
function bindUI() {
  $('beginBtn').addEventListener('click', () => beginGame(ui.starter, $('startName').value));
  $('wishForm').addEventListener('submit', e => { e.preventDefault(); const v = $('wishInput').value; if (addWish(v)) { $('wishInput').value = ''; save(); } });
  $('whisperForm').addEventListener('submit', e => { e.preventDefault(); const v = $('whisperInput').value.trim(); if (!v) return; $('whisperInput').value = ''; doWhisper(v); });
  $('talkForm').addEventListener('submit', e => { e.preventDefault(); const v = $('talkInput').value.trim(), id = $('talkSel').value; if (!v || !S.res[id]) return; $('talkInput').value = ''; doTalk(id, v); });
  for (const k of ['Social', 'Thrifty', 'Ambitious', 'Adventurous']) $('sl' + k).addEventListener('input', e => { S.sliders[k.toLowerCase()] = clamp(+e.target.value / 100, 0, 1); });
  for (const v of [1, 10, 60]) $('sp' + v).addEventListener('click', () => { S.speed = v; uiDirty = true; });
  $('skipBtn').addEventListener('click', () => runRecap(60, M('rc.title.hour')));
  $('langEn').addEventListener('click', () => setLang('en'));
  $('langZh').addEventListener('click', () => setLang('zh'));
  $('aiToggle').addEventListener('click', () => { S.aiOn = !S.aiOn; uiDirty = true; });
  $('resetBtn').addEventListener('click', () => { if (Date.now() - ui.resetArmed < 4000) { ui.resetArmed = 0; $('resetBtn').textContent = t('ui.reset'); try { localStorage.removeItem(KEY); } catch (e) {} S = null; $('startName').value = ''; showStart(); } else { ui.resetArmed = Date.now(); $('resetBtn').textContent = t('ui.resetArm'); } });
  $('zoomIn').addEventListener('click', () => { S.zoom = Math.min(ZOOMS.length - 1, S.zoom + 1); });
  $('zoomOut').addEventListener('click', () => { S.zoom = Math.max(0, S.zoom - 1); });
  $('ringsBtn').addEventListener('click', () => { S.rings = !S.rings; uiDirty = true; });
  $('pubClose').addEventListener('click', () => { ui.pub = null; renderPub(); });
  $('recapClose').addEventListener('click', () => { $('recapCard').hidden = true; });
  cv.addEventListener('click', e => {
    if (!S) return; const rect = cv.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top; let best = null, bd = 34;
    for (const r of all()) { if (r._sx == null || r._sx < -900) continue; const d = Math.hypot(x - r._sx, y - r._sy); if (d < bd) { bd = d; best = r.id; } }
    if (best) { ui.pub = best; ui.sig.pub = null; renderPub(); }
  });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (!S) return;
    if (document.hidden) { hiddenAt = Date.now(); save(); }
    else if (hiddenAt) { const mins = Math.min(1440, Math.floor((Date.now() - hiddenAt) / CFG.realMsPerMin)); hiddenAt = 0; last = performance.now(); if (mins >= 1) runRecap(mins, M('rc.title.away')); }
  });
  window.addEventListener('pagehide', save);
}
let last = 0, saveAcc = 0, uiAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
  if (!S) return;
  advance(dt * 1000 / CFG.realMsPerMin * S.speed);
  draw(now);
  uiAcc += dt; if (uiAcc > 0.3 || (uiDirty && uiAcc > 0.12)) { uiAcc = 0; uiDirty = false; renderUI(); }
  saveAcc += dt; if (saveAcc > 5) { saveAcc = 0; save(); }
}
function start(data) {
  LANG = initialLang();
  buildStatics();
  bindUI();
  let d = data && data.v === 2 ? data : null;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; } }
  let ok = false; try { ok = restore(d); } catch (e) { ok = false; S = null; }
  if (ok) {
    let stored = null; try { stored = localStorage.getItem(LANG_KEY); } catch (e) {}
    if (stored !== 'en' && stored !== 'zh' && (S.lang === 'en' || S.lang === 'zh')) LANG = S.lang; // the choice also travels inside the save
    enterGame(); applyLang();
    const away = S.savedAt ? Math.max(0, Date.now() - S.savedAt) : 0, mins = Math.min(1440, Math.floor(away / CFG.realMsPerMin));
    try { runRecap(mins, M('rc.title.away')); } catch (e) {}
  } else { S = null; applyLang(); }
  if (LANG === 'zh') loadCjkFont(rebuildGround);
  (async () => {
    try { AI.sample = (window.claude && window.claude.use) ? await window.claude.use('sample') : null; } catch (e) { AI.sample = null; }
    AI.state = AI.sample ? 'ready' : 'off'; uiDirty = true;
  })();
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(() => { try { buildGround(); } catch (e) {} });
  requestAnimationFrame(t => { last = t; frame(t); });
}
if (typeof window !== 'undefined') window.__agentTown = { CFG, AI, DEF, IDS, get S() { return S; }, beginGame, advance, fastForward, runRecap, recapSnap, buildRecap, addWish, doWhisper, doTalk, talkTargets, talkLeft, validateBrain, menuFor, parseWish, brainStatus, owner, asleep, isFriend, regionOf, snapshot, restore,
  STR, t, setLang, get lang() { return LANG; }, buildPrompt, dispName, wlen, showPub: id => { ui.pub = id; ui.sig.pub = null; renderPub(); } };
if (typeof window !== 'undefined') window.__agentTownRender = now => { if (S) { draw(now); renderUI(); } };
try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => (S ? snapshot() : {})); } catch (e) {}
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
