// Headless check of the Agent Town prototype. Usage: node harness.js [none|valid|garbage|denied]
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const mode = process.argv[2] || 'none';
const html = fs.readFileSync(path.join(__dirname, '..', 'agent-town-prototype.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));

const drawn = []; // every text painted on a canvas
function ctx2d() { const t = {}; return new Proxy(t, { get(o, k) { if (k === 'fillText') return s => { drawn.push(String(s)); }; if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1 }); if (k === 'measureText') return () => ({ width: 40 }); if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(16) }); if (k in o) return o[k]; return () => {}; }, set(o, k, v) { o[k] = v; return true; } }); }
class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.listeners = {}; this.hidden = false; this.value = ''; this._text = ''; this.className = ''; this.attrs = {}; this.width = 300; this.height = 150; this.clientWidth = 0; this.clientHeight = 0; this.scrollTop = 0; this.scrollHeight = 0; }
  set textContent(v) { this._text = v; this.children = []; } get textContent() { return this._text; }
  append(...k) { this.children.push(...k); } appendChild(k) { this.children.push(k); }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  setAttribute(k, v) { this.attrs[k] = v; } getAttribute(k) { return this.attrs[k]; }
  getContext() { return this._c || (this._c = ctx2d()); } getBoundingClientRect() { return { left: 0, top: 0, width: 760, height: 500 }; } focus() {} remove() {} scrollIntoView() {}
}
const els = {}, store = new Map();
let calls = 0, prompts = [];
const sampleValid = async (input) => {
  calls++; const p = input[0].content; prompts.push(p);
  const nw = (p.match(/new wish:\n<heard>"([^"]*)"/) || [])[1] || '';
  if (/beach/i.test(nw)) return { text: '{"thought": "The sea!", "say": "Yes, the beach.", "action": {"type": "stay", "target": ""}, "wish": {"accept": true, "kind": "visit", "target": "beach"}}' };
  if (/save/i.test(nw)) return { text: '{"thought": "Coins.", "say": "I will save.", "action": {"type": "stay", "target": ""}, "wish": {"accept": true, "kind": "save", "target": "", "amount": 200}}' };
  if (/steal/i.test(nw)) return { text: '{"thought": "Hm.", "say": "Sure, why not.", "action": {"type": "stay", "target": ""}, "wish": {"accept": true, "kind": "open", "target": ""}}' };
  if (p.includes('"wish":')) return { text: 'Sure. {"thought": "Tom seems steady. Worth a try.", "say": "I will go and find Tom.", "action": {"type": "talk_to", "target": "Tom"}, "wish": {"accept": true, "kind": "befriend", "target": "Tom"}}' };
  if (p.includes('"reply"')) return { text: '{"thought": "Be friendly.", "say": "Hello! Lovely to meet you.", "action": {"type": "reply", "target": ""}}' };
  if (p.includes('whispers privately')) return { text: '{"thought": "The beach sounds nice.", "say": "All right, the beach it is.", "action": {"type": "go_to", "target": "beach"}}' };
  return { text: '{"thought": "A walk in the park after work.", "say": "", "action": {"type": "go_to", "target": "the park"}}' };
};
const sampleGarbage = async () => { calls++; return { text: calls % 2 ? 'I think I will just wander about, thanks!' : '{"thought": "x", "action": {"type": "fly_away", "target": "moon"}}' }; };
const sampleDenied = async () => { calls++; const e = new Error('no'); e.code = 'not_granted'; throw e; };
const sample = { valid: sampleValid, garbage: sampleGarbage, denied: sampleDenied }[mode];
global.window = { devicePixelRatio: 1, innerWidth: 1200, addEventListener() {}, claude: sample ? { use: async () => sample } : undefined };
global.document = { getElementById: id => els[id] || (els[id] = new El(id)), createElement: t => new El(t), createTextNode: t => ({ text: t }), addEventListener() {}, hidden: false };
// static labels: the elements in the page's HTML that carry data-i18n attributes
const i18nEls = (html.slice(0, html.indexOf('<script>')).match(/<[a-z0-9]+\b[^>]*\bdata-i18n[^>]*>/g) || []).map(tag => {
  const attrs = {}; tag.replace(/([a-z0-9-]+)="([^"]*)"/g, (m, k, v) => { attrs[k] = v; return m; });
  const e = attrs.id ? document.getElementById(attrs.id) : new El('static'); Object.assign(e.attrs, attrs); return e;
});
document.querySelectorAll = sel => { const a = sel.replace(/[\[\]]/g, ''); return i18nEls.filter(e => e.attrs[a] != null); };
global.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
global.requestAnimationFrame = () => 0;

const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };
const yieldNow = () => new Promise(r => setImmediate(r));

(async () => {
  vm.runInThisContext(js, { filename: 'page.js' });
  const T = window.__agentTown; await yieldNow(); await yieldNow();
  assert(els.startCard.hidden === false && T.S === null, 'no save: start screen shown, 3 starters: ' + els.starters.children.length);
  // 240x168 world & full reachability check
  assert(T.COLS === 240 && T.ROWS === 168 && T.World.OBJ.every(o => o.t !== 'r'), 'world is 240x168 with 0 static decorative residents');
  const anchor = [121, 100], badTiles = [];
  assert(T.walkable(anchor[0], anchor[1]), 'Main Avenue / Central Park anchor tile (121,100) is walkable');
  const checkSpot = (label, pt) => {
    if (!T.walkable(pt[0], pt[1]) || T.findPath(anchor[0], anchor[1], pt[0], pt[1]) === null) badTiles.push(`${label}@(${pt[0]},${pt[1]})`);
  };
  let checkedSpots = 0;
  for (const id of T.IDS) { const hm = T.HOMES[T.DEF[id].home]; hm.spots.forEach((pt, idx) => { checkedSpots++; checkSpot(`home:${id}[${idx}]`, pt); }); }
  for (const k of T.PLACE_IDS) T.PLACES[k].spots.forEach((pt, idx) => { checkedSpots++; checkSpot(`place:${k}[${idx}]`, pt); });
  for (const k in T.WORKSPOTS) T.WORKSPOTS[k].forEach((pt, idx) => { checkedSpots++; checkSpot(`work:${k}[${idx}]`, pt); });
  assert(badTiles.length === 0 && checkedSpots > 100, `all ${checkedSpots} home doorsteps, PLACES spots (${T.PLACE_IDS.length} POIs) and WORKSPOTS are walkable & reachable via A*` + (badTiles.length ? '; failed: ' + badTiles.slice(0, 8).join(', ') : ''));
  console.log('AI state:', T.AI.state);
  T.CFG.autoGapMs = 0; T.CFG.aiRealMinCap = 1e9;
  T.beginGame('mei', 'Mei');
  const S = () => T.S, me = () => T.owner();
  T.addWish('Make friends with Tom'); T.addWish('Save 200 coins'); T.addWish('Visit the beach');
  assert(T.addWish('A fourth wish') === null, 'a fourth active wish is refused');
  const sched = {}, hourCalls = {}; let maxHour = 0, errs = 0, evOut = 0, evN = 0, nightMultOk = true, sawNightFast = false, sawDayNormal = false;
  const check = h => { sched[h] = T.IDS.map(id => { const r = S().res[id]; return r.act ? r.act.type + (r.act.arrived ? '' : '>') : '-'; }); };
  for (let i = 0; i < 2880; i++) {
    try { T.advance(1); } catch (e) { errs++; console.log('EXC at tick', S().tick, e.stack.split('\n').slice(0, 4).join(' | ')); if (errs > 3) break; }
    if (sample) await yieldNow();
    maxHour = Math.max(maxHour, S().ai.count);
    const mod = S().tick % 1440, day = Math.floor(S().tick / 1440) + 1, hr = Math.floor(mod / 60);
    if (hr >= 17 && hr <= 20) { evOut += T.IDS.filter(id => !S().res[id].inside).length; evN++; }
    const allIn = T.IDS.every(id => S().res[id].inside);
    if (T.nightMult() !== (allIn && S().speed < 60 ? 6 : 1)) nightMultOk = false;
    if (T.nightMult() === 6) sawNightFast = true;
    if (T.nightMult() === 1 && !allIn) sawDayNormal = true;
    if (mod % 30 === 0) { try { window.__agentTownRender && window.__agentTownRender(i * 100); } catch (e) { errs++; console.log('RENDER EXC', e.stack.split('\n').slice(0, 3).join(' | ')); } }
    if (day === 2 && [180, 630, 780, 1140].includes(mod)) check(mod / 60);
    for (const id of T.IDS) { const r = S().res[id]; for (const k in r.needs) if (!(r.needs[k] >= 0 && r.needs[k] <= 100)) { errs++; console.log('bad need', id, k, r.needs[k]); } if (!(r.coins >= 0)) { errs++; console.log('bad coins', id); } }
  }
  assert(errs === 0, 'ran 2 game days with no exceptions or bad values; now ' + `Day ${Math.floor(S().tick / 1440) + 1}`);
  console.log('schedule day 2  ids:', T.IDS.join(','));
  for (const h in sched) console.log('  hour', h, sched[h].join(','));
  assert(sched[3].every(a => a === 'sleep'), 'everyone asleep at 3 AM');
  assert(sched[10.5].filter(a => a.startsWith('work')).length >= 8, 'most residents at work at 10:30 AM: ' + sched[10.5].filter(a => a.startsWith('work')).length + ' of 10');
  assert(sched[19].filter(a => a.startsWith('work')).length <= 2 && sched[19].some(a => /relax|coffee|rest|seek|eat/.test(a)), 'free time in the evening');
  // gossip
  const holders = {}; for (const id of T.IDS) for (const f in S().res[id].facts) (holders[f] = holders[f] || []).push([id, S().res[id].facts[f]]);
  const spread = Object.values(holders).filter(h => h.some(x => x[1].depth >= 1)), deep = Object.values(holders).filter(h => h.some(x => x[1].depth >= 2));
  const drift = Object.values(holders).filter(h => new Set(h.map(x => x[1].text)).size > 1);
  assert(spread.length > 0, `gossip spread: ${spread.length} facts were passed on, ${deep.length} reached a third hand, ${drift.length} changed on the way`);
  if (drift[0]) console.log('  drift example:', [...new Set(drift[0].map(x => x[1].text))].join('  ->  '));
  const partial = Object.values(holders).filter(h => h.length < T.IDS.length).length;
  assert(partial > 0, `no shared knowledge: ${partial} of ${Object.keys(holders).length} facts are known to only some residents`);
  // wishes
  for (const w of S().wishes) console.log('  wish:', JSON.stringify({ text: w.text, status: w.status, kind: w.kind, p: +w.p.toFixed(2), note: w.note, answer: w.answer }));
  const fw = S().wishes.find(w => /Tom/.test(w.text));
  assert(fw && (fw.status === 'done' || (fw.status === 'accepted' && fw.p > 0)), 'wish "Make friends with Tom" made progress; Mei->Tom ' + JSON.stringify(me().rel.tom));
  assert(S().wishes.find(w => /beach/.test(w.text)).status === 'done', 'wish "Visit the beach" was fulfilled');
  assert(S().diary.length >= 2, 'nightly diary written: ' + S().diary.length + ' entries'); console.log('  diary:', S().diary[0].text);
  console.log('  thoughts:', S().thoughts.slice(0, 3).map(t => (t.ai ? '[AI] ' : '[routine] ') + t.text).join(' / '));
  // forbidden wish and whisper
  S().wishes = S().wishes.filter(w => w.status !== 'done').slice(0, 1); const bad = T.addWish('Steal coins from Tom');
  // recap via skip
  const rc = T.runRecap(60, 'One game hour later');
  assert(rc.mins === 60 && els.recapCard.hidden === false && Array.isArray(rc.did) && rc.wishes.length > 0, 'skip ahead builds a recap: ' + JSON.stringify({ did: rc.did.length, met: rc.met, coins: rc.coins, rel: rc.rel.length, wishes: rc.wishes.map(w => w.line) }));
  console.log('  forbidden wish ->', bad.status, '|', bad.answer);
  assert(bad.status === 'declined', 'a wish about stealing is declined, even if the AI says yes');
  // reload with elapsed time
  const snap = T.snapshot(); snap.savedAt = Date.now() - 3 * 3600 * 1000; const before = snap.tick;
  assert(T.restore(JSON.parse(JSON.stringify(snap))), 'saved state restores');
  const rc2 = T.runRecap(Math.min(1440, Math.floor((Date.now() - T.S.savedAt) / T.CFG.realMsPerMin)), 'While you were away');
  assert(T.S.tick - before === 864 && rc2.mins === 864, 'return after 3 real hours fast-forwards 864 game minutes and recaps: met ' + JSON.stringify(rc2.met) + ', coins ' + rc2.coins.join(' to '));
  // talk limit
  let guard = 0; while (!T.talkTargets().length && guard++ < 1440) { T.advance(1); if (sample) await yieldNow(); }
  const tgt = T.talkTargets()[0]; assert(!!tgt, 'someone within hearing range to talk to: ' + (tgt && tgt.name) + ' at ' + T.S.tick);
  if (tgt) {
    const res = []; for (let i = 0; i < 8; i++) res.push(await T.doTalk(tgt.id, i === 0 ? 'Hello! Any news?' : 'Where is Tom?'));
    console.log('  talk results:', res.join(','), '| log:', T.S.talkLog.slice(-4).map(m => m.text).join(' / '));
    assert(res.slice(0, 6).every(x => x === 'reply' || x === 'ignored') && res[6] === 'limit' && res[7] === 'limit', '6 lines per game hour, then blocked');
    assert(Object.values(tgt.facts).some(f => /visitor with Mei/.test(f.text)) && tgt.mem.some(m => /visitor/.test(m.text)), 'the player line is stored as quoted speech the listener may pass on');
  }
  // whisper (ensure a fresh game hour if the talk-limit test above used up the hourly AI cap)
  if (T.S.ai.count >= T.CFG.aiHourCap) { T.advance(60); if (sample) await yieldNow(); }
  guard = 0; while ((T.asleep(me()) || me().conv) && guard++ < 1440) T.advance(1);
  await T.doWhisper('Please go to the beach today'); console.log('  whisper log:', T.S.whisperLog.slice(-2).map(m => m.text).join(' / '));
  assert(T.S.whisperLog.length >= 2 && T.S.whisperLog[T.S.whisperLog.length - 1].text.length > 1, 'whisper gets an answer');
  // validation unit checks
  const r = me(), menu = T.menuFor(r, 'plan');
  assert(T.validateBrain(r, 'plan', 'ok {"thought":"t","say":"","action":{"type":"go_to","target":"Beach"}}', menu).action.target === 'beach', 'valid JSON action passes');
  assert(T.validateBrain(r, 'plan', 'not json at all', menu) === null && T.validateBrain(r, 'plan', '{"action":{"type":"teleport"}}', menu) === null && T.validateBrain(r, 'plan', '{"action":{"type":"go_to","target":"moon"}}', menu) === null && T.validateBrain(r, 'plan', '{"action":{"type":"talk_to","target":"Nobody"}}', menu) === null, 'garbage, unknown actions and unknown targets are rejected');
  const v = T.validateBrain(r, 'plan', '{"thought":"' + 'x'.repeat(500) + '","say":"<b>hi</b>\\n there","action":{"type":"stay"}}', menu);
  assert(v && v.thought.length === 200 && !/[<>\n]/.test(v.say), 'lengths are capped and markup is stripped');
  // AI-mode summary
  console.log('AI summary:', JSON.stringify({ mode, state: T.AI.state, sampleCalls: calls, ok: T.AI.ok, bad: T.AI.bad, fallbacks: T.AI.fallbacks, maxPerGameHour: maxHour, note: T.AI.note }));
  const ai = T.IDS.filter(id => T.S.res[id].brain.ai);
  console.log('  AI-connected:', ai.map(id => `${id}:${T.brainStatus(T.S.res[id]).color ? 'color' : 'gray'} (${T.brainStatus(T.S.res[id]).why})`).join(' | '));
  assert(ai.length === 4 && ai.includes('mei'), '4 residents are AI-connected, including the player\'s');
  assert(maxHour <= T.CFG.aiHourCap, 'AI calls never exceeded the cap per game hour (max ' + maxHour + ')');
  if (mode === 'none') {
    window.__agentTownRender(999);
    assert(calls === 0 && T.AI.state === 'off' && T.pureMode() && T.IDS.every(id => { const st = T.brainStatus(T.S.res[id]); return st.color === true && !st.live; }), 'no AI: nothing called, pure mode draws everyone in color (not live), routine brain did everything');
    assert(els.aiBox.hidden === true && els.pureNote.hidden === false, 'pure mode hides AI box and shows pure-mode note');
    assert(els.pixelBtn.hidden === false, 'no dead controls: 8-bit button is visible when PixelArt is loaded');
    const evAvg = evOut / evN;
    assert(evAvg >= 4, 'evening liveliness (hours 17-20 avg outdoors >= 4): ' + evAvg.toFixed(2));
    assert(nightMultOk && sawNightFast && sawDayNormal, 'night multiplier engages (6x) only when everyone is inside and speed < 60');
  }
  if (mode === 'valid') {
    assert(T.AI.ok > 0 && T.AI.bad === 0, 'valid answers accepted: ' + T.AI.ok);
    assert(T.S.thoughts.some(t => t.ai), 'AI thoughts reach the owner');
    assert(fw.answer === 'I will go and find Tom.' && fw.kind === 'befriend' && fw.target === 'tom', 'the AI answered the wish and its plan was validated');
    assert(prompts.every(p => !/Make friends with Tom/.test(p.replace(/<heard>[\s\S]*?<\/heard>/g, ''))), 'player text only appears inside quoted <heard> blocks');
    assert(ai.some(id => T.brainStatus(T.S.res[id]).color), 'AI residents with a recent good call show in color');
    assert(/All right, the beach/.test(T.S.whisperLog[T.S.whisperLog.length - 1].text) && me().act && me().act.place === 'beach', 'whisper: AI reply used and its action applied');
  }
  if (mode === 'garbage') {
    assert(T.AI.ok === 0 && T.AI.bad > 0 && T.AI.fallbacks > 0, 'garbage answers all rejected, routine brain took over: bad ' + T.AI.bad + ', fallbacks ' + T.AI.fallbacks);
    assert(fw.status !== 'considering' && fw.status !== 'new' && fw.kind === 'befriend', 'the wish was still handled by keyword rules');
    assert(ai.every(id => !T.brainStatus(T.S.res[id]).color), 'failing AI residents turn gray');
  }
  if (mode === 'denied') {
    window.__agentTownRender(999);
    assert(T.AI.state === 'off' && calls >= 1 && calls <= 2, 'permission denied: AI switches off after ' + calls + ' call(s), game carries on');
    assert(T.pureMode() && T.IDS.every(id => { const st = T.brainStatus(T.S.res[id]); return st.color === true && !st.live; }) && els.aiBox.hidden === true && els.pureNote.hidden === false, 'permission denied falls back to pure mode: everyone in color (not live), AI box hidden, pure note shown');
  }
  // ---------- languages ----------
  const ST = T.STR, enKeys = Object.keys(ST.en), CJK = /[⺀-鿿]/, holes = s => (s.match(/\{\w+\}/g) || []).sort().join();
  const missing = enKeys.filter(k => !(k in ST.zh)), extra = Object.keys(ST.zh).filter(k => !(k in ST.en)), uneven = enKeys.filter(k => k in ST.zh && k !== 'rc.coinsSame' && holes(ST.en[k]) !== holes(ST.zh[k]));
  assert(missing.length === 0 && extra.length === 0, `every English string has a Chinese one: ${enKeys.length} keys` + (missing.length ? ', missing ' + missing.slice(0, 8).join(', ') : '') + (extra.length ? ', only in zh ' + extra.slice(0, 8).join(', ') : ''));
  assert(uneven.length === 0, 'English and Chinese strings use the same placeholders' + (uneven.length ? ': ' + uneven.slice(0, 8).join(', ') : ''));
  const untranslated = enKeys.filter(k => ST.zh[k] === ST.en[k] && /[A-Za-z]{3}/.test(ST.en[k])); console.log('  same text in both languages:', untranslated.join(', ') || '(none)');
  const statKeys = i18nEls.flatMap(e => ['data-i18n', 'data-i18n-aria', 'data-i18n-ph', 'data-i18n-title'].map(a => e.attrs[a]).filter(Boolean));
  assert(statKeys.length > 40 && statKeys.every(k => k in ST.en), `static page labels all point at real strings: ${statKeys.length}`);
  assert(T.lang === 'en' && T.t('time.stamp', { day: 3, time: T.t('time.am', { h: 9, mm: '30' }) }) === 'Day 3, 9:30 AM' && T.t('no.such.key') === 'no.such.key', 'default language is English here; time reads "Day 3, 9:30 AM"');
  // (d) the prompt asks for the right reply language
  const pr = (kind, text) => T.buildPrompt(me(), kind, { text }).text, ZH = 'Reply in Simplified Chinese.', EN = 'Reply in English.';
  assert(pr('whisper', '今天去海边走走吧').includes(ZH) && pr('whisper', 'Go to the beach today').includes(EN) && pr('talk', '你好！').includes(ZH) && pr('talk', 'Hello!').includes(EN) && pr('plan').includes(EN), 'English interface: a Chinese message is answered in Chinese, an English one in English, plans in English');
  assert(/at most 80 characters/.test(pr('whisper', '你好')) && /at most 160 characters/.test(pr('whisper', 'hi')) && /"thought"[\s\S]*"say"[\s\S]*"action"/.test(pr('whisper', '你好')) && /go_to, with target one of: cafe/.test(pr('whisper', '你好')), 'the prompt keeps English JSON keys and menu, and halves the length limit for Chinese');
  // switch to Chinese mid-game: what is already in the feed, thoughts and diary is shown in Chinese
  const visible = () => { const out = [], skip = new Set(); if (els.startCard.hidden) { skip.add(els.starters); skip.add(els.startName); } if (els.recapCard.hidden) { skip.add(els.recapBody); skip.add(els.recapTitle); } if (els.pubCard.hidden) { skip.add(els.pubBody); skip.add(els.pubName); }
    const walk = n => { if (n == null || skip.has(n)) return; if (typeof n === 'string') { out.push(n); return; } if (!(n instanceof El)) { if (n.text != null) out.push(String(n.text)); return; } if (n._text) out.push(String(n._text)); for (const a of ['aria-label', 'placeholder', 'title']) if (n.attrs[a]) out.push(n.attrs[a]); if (n.placeholder) out.push(n.placeholder); n.children.forEach(walk); };
    new Set([...Object.values(els), ...i18nEls]).forEach(walk); return out.join('\n'); };
  const textOf = n => { const out = []; const walk = x => { if (x == null) return; if (typeof x === 'string') out.push(x); else if (!(x instanceof El)) { if (x.text != null) out.push(String(x.text)); } else { if (x._text) out.push(String(x._text)); x.children.forEach(walk); } }; walk(n); return out.join('\n'); };
  window.__agentTownRender(1); const feedEn = textOf(els.feed), tickBefore = T.S.tick;
  T.setLang('zh'); window.__agentTownRender(2);
  const feedZh = textOf(els.feed), strip = s => s.replace(/"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’/g, '""');
  assert(T.lang === 'zh' && store.get('agent-town-lang') === 'zh' && T.snapshot().lang === 'zh' && T.S.tick === tickBefore, 'one switch to Chinese: saved under its own key and in the save, game state untouched');
  assert(/^第\d+天 (上午|下午)\d{1,2}:\d\d$/.test(els.clock._text), 'Chinese clock: ' + els.clock._text);
  const feedLeft = (strip(feedZh).match(/[A-Za-z]{3,}/g) || []);
  assert(CJK.test(feedZh) && feedLeft.length === 0, 'feed entries written while in English now read in Chinese' + (feedLeft.length ? ', left over: ' + [...new Set(feedLeft)].slice(0, 12).join(' ') : '')); console.log('  feed before:', feedEn.split('\n').slice(0, 2).join(' '), '| after:', feedZh.split('\n').slice(0, 2).join(' '));
  assert(textOf(els.diary).includes('今天') || textOf(els.diary).includes('平平静静'), 'the diary written earlier reads in Chinese: ' + textOf(els.diary).split('\n')[1]);
  // a fresh game played in Chinese
  drawn.length = 0; prompts = [];
  T.beginGame('mei', '小美'); T.S.wishes = [];
  const wz = [T.addWish('和汤姆交朋友'), T.addWish('存够200金币'), T.addWish('去海滩看看')];
  for (let i = 0; i < 17 * 60; i++) { T.advance(1); if (sample) await yieldNow(); if (i % 30 === 0) window.__agentTownRender(i * 100); }
  if (mode !== 'valid') assert(wz[0].kind === 'befriend' && wz[0].target === 'tom' && wz[1].kind === 'save' && wz[1].amount === 200 && wz[2].kind === 'visit' && wz[2].target === 'beach', 'Chinese wishes are understood by the keyword rules: ' + wz.map(w => w.kind + (w.target ? ':' + w.target : '')).join(', '));
  guard = 0; while (T.asleep(me()) && guard++ < 1440) T.advance(1);
  await T.doWhisper('你今天过得怎么样？');
  guard = 0; while (!T.talkTargets().length && guard++ < 1440) { T.advance(1); if (sample) await yieldNow(); }
  const tz = T.talkTargets()[0]; if (tz) { await T.doTalk(tz.id, '你好！最近有什么新鲜事吗？'); await T.doTalk(tz.id, '汤姆在哪里？'); T.showPub(tz.id); }
  T.runRecap(60, { k: 'rc.title.hour' }); window.__agentTownRender(5);
  const aiSaid = ['The sea!', 'Yes, the beach.', 'Coins.', 'I will save.', 'Hm.', 'Sure, why not.', 'Tom seems steady. Worth a try.', 'I will go and find Tom.', 'Be friendly.', 'Hello! Lovely to meet you.', 'The beach sounds nice.', 'All right, the beach it is.', 'A walk in the park after work.']; // what the test AI answers, in English
  const zhText = aiSaid.reduce((a, x) => a.split(x).join(''), visible()), frag = [];
  for (const k of enKeys) { if (ST.zh[k] === ST.en[k]) continue; for (const part of ST.en[k].split(/\{\w+\}/)) { const f = part.trim(); if (f.length >= 6 && /[A-Za-z]{3}/.test(f) && zhText.includes(f)) frag.push(k + ' "' + f + '"'); } }
  assert(frag.length === 0, 'Chinese mode after 17 game hours, whisper, talk, resident card and recap: no English sentence from the string table is on screen' + (frag.length ? ': ' + frag.slice(0, 6).join('; ') : ''));
  const allow = new Set(['Agent', 'Town', 'AGENT', 'TOWN', 'AI', 'EN', 'Claude']), latin = s => [...new Set((s.match(/[A-Za-z]{2,}/g) || []).filter(w => !allow.has(w)))];
  if (mode !== 'valid') { // with the test AI switched on, its English answers are on screen and that is expected
    assert(latin(zhText).length === 0, 'Chinese mode: no English words on the page besides proper nouns' + (latin(zhText).length ? ': ' + latin(zhText).slice(0, 20).join(' ') : ''));
    assert(latin(drawn.join('\n')).length === 0 && CJK.test(drawn.join('')), 'Chinese mode: map labels and signs are in Chinese' + (latin(drawn.join('\n')).length ? ': ' + latin(drawn.join('\n')).slice(0, 20).join(' ') : ''));
  } else assert(prompts.length > 0 && prompts.every(p => p.includes(ZH)), 'Chinese interface: every AI prompt asks for Simplified Chinese (' + prompts.length + ' prompts)');
  assert(pr('whisper', 'Go to the beach today').includes(EN) && pr('whisper', '去海边').includes(ZH) && pr('plan').includes(ZH) && !pr('plan').includes(EN), 'Chinese interface: an English message is answered in English, a Chinese one and plans in Chinese');
  console.log('  zh sample | where:', els.where._text, '| me:', els.meDoing._text); console.log('  zh feed:', textOf(els.feed).split('\n').slice(0, 8).join(' ')); console.log('  zh thoughts:', T.S.thoughts.slice(0, 3).map(x => x.m ? T.t(x.m.k, x.m.v) : x.text).join(' / '));
  console.log('  zh whisper:', textOf(els.whisperLog).split('\n').join(' ')); console.log('  zh talk:', textOf(els.talkLog).split('\n').join(' ')); console.log('  zh recap:', textOf(els.recapBody).split('\n').join(' ')); console.log('  zh card:', textOf(els.pubBody).split('\n').join(' ')); console.log('  zh wishes:', textOf(els.wishList).split('\n').join(' '));
  console.log('  zh map:', [...new Set(drawn)].slice(0, 30).join(' | '));
  // wish length: 120 letters, or 60 Chinese characters
  T.S.wishes = []; const longZh = T.addWish('心'.repeat(100)); T.S.wishes = []; const longEn = T.addWish('a'.repeat(200)); T.S.wishes = [];
  assert(longZh.text.length === 60 && longEn.text.length === 120 && T.wlen('小美 Mei') === 8, 'a wish is cut at 120 letters or 60 Chinese characters');
  // (c) and back to English
  T.setLang('en'); window.__agentTownRender(6);
  const typed = ['和汤姆交朋友', '存够200金币', '去海滩看看', '你今天过得怎么样？', '你好！最近有什么新鲜事吗？', '汤姆在哪里？', '中文'];
  const enText = visible(), enLeft = typed.reduce((a, x) => a.split(x).join(''), strip(enText)).match(/[\u4E00-\u9FFF]+/g) || [];
  assert(T.lang === 'en' && store.get('agent-town-lang') === 'en' && /^Day \d+, \d{1,2}:\d\d (AM|PM)$/.test(els.clock._text) && / coins, /.test(els.meDoing._text) && els.meName._text === 'Mei', 'back to English: clock ' + els.clock._text + ', resident ' + els.meName._text);
  assert(enLeft.length === 0, 'back to English: nothing but the player\'s own words stays in Chinese' + (enLeft.length ? ': ' + [...new Set(enLeft)].slice(0, 12).join(' ') : ''));
  T.beginGame('biscuit', 'Lucky'); T.setLang('zh'); const nz = [T.dispName('biscuit'), T.dispName('tom')]; T.setLang('en');
  assert(nz[0] === 'Lucky' && nz[1] === '汤姆' && T.dispName('biscuit') === 'Lucky' && T.dispName('tom') === 'Tom', 'a name the player typed stays as typed in both languages; default names follow the language');
  console.log('  en again | feed:', textOf(els.feed).split('\n').slice(0, 6).join(' '));
  // 8-bit smoke test
  let pxErr = 0;
  try {
    T.setPixel(true);
    assert(T.pixel === true, '8-bit smoke test: pixel mode enabled');
    for (let i = 0; i < 60; i++) { T.advance(1); window.__agentTownRender(10000 + i * 100); }
    T.setPixel(false);
    assert(T.pixel === false, '8-bit smoke test: pixel mode disabled');
  } catch (e) { pxErr++; console.log('PIXEL EXC', e.stack.split('\n').slice(0, 4).join(' | ')); }
  assert(pxErr === 0, '8-bit smoke test: 60 ticks + renders completed with 0 exceptions');
  if (mode === 'none') {
    // 2-day fastForward determinism hash check
    const runHash = () => {
      T.beginGame('mei', 'Mei');
      T.fastForward(2880);
      const sn = T.snapshot();
      delete sn.savedAt;
      return crypto.createHash('sha256').update(JSON.stringify(sn)).digest('hex');
    };
    const h1 = runHash(), h2 = runHash();
    assert(h1 === h2 && h1.length === 64, '2-day fastForward determinism hash matches: ' + h1.slice(0, 12));
    // night speed-up guard at 60x
    T.beginGame('mei', 'Mei');
    T.fastForward(1440 - 390 + 180); // 3:00 AM day 2, everyone asleep inside
    T.S.speed = 10; const m10 = T.nightMult();
    T.S.speed = 60; const m60 = T.nightMult();
    assert(T.IDS.every(id => T.S.res[id].inside) && m10 === 6 && m60 === 1, 'night multiplier is 6x at 10x speed and 1x at 60x speed when everyone is inside');
  }
  console.log(process.exitCode ? 'RESULT: FAILURES' : 'RESULT: ALL PASSED');
})().catch(e => { console.log('HARNESS CRASH', e.stack); process.exitCode = 1; });
