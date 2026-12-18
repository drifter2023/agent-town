// First-load language checks for Agent Town: node lang-start.js
// Each case opens the page from scratch with a different browser language, saved choice and saved town.
const fs = require('fs'), path = require('path'), { boot, checker } = require('./dom.js');
const assert = checker(), open = (lang, stored) => boot({ lang, stored });
const fontLinks = p => p.head.children.filter(c => c.tagName === 'link').map(c => c.href), text = (p, id) => p.els[id].textContent;
let p = open('zh-CN');
assert(p.T.lang === 'zh' && text(p, 'clock') === '第1天 上午6:00' && /小美/.test(text(p, 'people')) && /面包师/.test(text(p, 'people')), 'a Chinese browser opens in Chinese, with the town already running: ' + text(p, 'clock'));
assert(p.root.lang === 'zh-CN' && fontLinks(p).length === 1 && /^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+SC/.test(fontLinks(p)[0]) && p.els.langZh.attrs['aria-pressed'] === 'true' && p.els.langEn.attrs['aria-pressed'] === 'false', 'Chinese loads Noto Sans SC from fonts.googleapis.com and marks 中文 as active');
p.els.langEn.fire('click');
assert(text(p, 'clock') === 'Day 1, 6:00 AM' && /Mei/.test(text(p, 'people')) && p.store.get('agent-town-lang') === 'en' && fontLinks(p).length === 1 && p.els.langEn.attrs['aria-pressed'] === 'true', 'the language buttons switch the page and the choice is saved');
p = open('en-US');
assert(p.T.lang === 'en' && text(p, 'clock') === 'Day 1, 6:00 AM' && fontLinks(p).length === 0 && p.root.lang === 'en', 'any other browser language opens in English and does not fetch the Chinese font');
p.T.setLang('zh'); p.T.setLang('en'); p.T.setLang('zh');
assert(fontLinks(p).length === 1 && p.tags.every(e => !e.attrs['data-i18n'] || /[一-鿿]/.test(e.textContent) || e.attrs['data-i18n'] === 'ob.town.name'), 'the font is fetched once, on the first switch to Chinese; every static label turned Chinese');
p = open('zh-TW', { 'agent-town-lang': 'en' });
assert(p.T.lang === 'en', 'a saved choice wins over the browser language');
p = open('en-US'); p.T.setLang('zh'); for (let i = 0; i < 120; i++) p.T.advance(1); p.T.save();
const save = p.store.get('agent-town-proto-v2');
let q = open('en-US', { 'agent-town-proto-v2': save });
assert(q.T.lang === 'zh' && q.T.S.tick === 480 && text(q, 'clock') === '第1天 上午8:00', 'a saved town carries its language when the separate key is missing: ' + text(q, 'clock'));
q = open('en-US', { 'agent-town-proto-v2': save, 'agent-town-lang': 'en' });
assert(q.T.lang === 'en' && text(q, 'clock') === 'Day 1, 8:00 AM', 'the saved choice wins over the language inside the save: ' + q.seen(q.els.events).replace(/\n/g, ' ').slice(0, 90));
// a save from the playable edition (v2, with an owner, wishes and whispers)
const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'old-save.json'), 'utf8'));
q = open('zh-CN', { 'agent-town-proto-v2': JSON.stringify(old) });
assert(q.T.S.tick === old.tick && q.T.S.v === 3 && !('meId' in q.T.S) && !('wishes' in q.T.S) && !('speed' in q.T.S), 'a save from the playable edition loads at the very minute it was left, without its owner, wishes or speed');
let err = 0; try { for (let i = 0; i < 1500; i++) q.T.advance(1); q.T.UI.follow('tom'); q.T.setLang('en'); q.T.setLang('zh'); } catch (e) { err++; console.log(e.stack.split('\n').slice(0, 4).join(' | ')); }
assert(err === 0 && q.T.IDS.every(id => q.T.S.res[id].diary.length > 0), 'the old town keeps running for a day in Chinese with no errors; Tom\'s diary: ' + q.T.S.res.tom.diary.length + ' page(s)');
p = open('ja-JP');
assert(p.T.lang === 'ja' && text(p, 'clock') === '1日目 午前6:00' && /メイ/.test(text(p, 'people')) && /パン職人/.test(text(p, 'people')), 'a Japanese browser opens in Japanese: ' + text(p, 'clock'));
assert(p.root.lang === 'ja' && fontLinks(p).length === 1 && /^https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans\+JP/.test(fontLinks(p)[0]) && p.els.langJa.attrs['aria-pressed'] === 'true' && p.els.langEn.attrs['aria-pressed'] === 'false', 'Japanese loads Noto Sans JP and marks 日本語 as active');
p.els.langZh.fire('click');
assert(p.T.lang === 'zh' && p.store.get('agent-town-lang') === 'zh' && p.els.langZh.attrs['aria-pressed'] === 'true', 'panel switcher changes from Japanese to Chinese and saves');
p.els.langJa.fire('click');
assert(p.T.lang === 'ja' && p.store.get('agent-town-lang') === 'ja' && p.els.langJa.attrs['aria-pressed'] === 'true', 'panel switcher changes back to Japanese and saves');
console.log(process.exitCode ? 'RESULT: FAILURES' : 'RESULT: ALL PASSED');
