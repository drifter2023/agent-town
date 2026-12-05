
// =====================================================================
// Agent Town prototype v2: world, senses, routine brain, AI brain, owner layer
// =====================================================================
const COLS = 26, ROWS = 20;
const CFG = { realMsPerMin: 12500, aiHourCap: 8, aiRealMinCap: 6, autoGapMs: 15000, aiTimeoutMs: 15000, colorMs: 15 * 60000, pingMs: 10 * 60000, talkCap: 6, walk: 5 };
const KEY = 'agent-town-proto-v2';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clip = (s, n) => { s = String(s || ''); return wlen(s) > n ? cutW(s, n - 1).trimEnd() + '…' : s; }; // lengths count a Chinese character as two letters
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const pad2 = n => String(n).padStart(2, '0');
function fmtTime(m, lang) { m = ((Math.floor(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return t(h < 12 ? 'time.am' : 'time.pm', { h: ((h + 11) % 12) + 1, mm: pad2(mm) }, lang); }
const dayOfTick = t => Math.floor(t / 1440) + 1;
const stamp = (tk, lang) => t('time.stamp', { day: dayOfTick(tk), time: fmtTime(tk, lang) }, lang);

// ---------- map ----------
const tiles = [], solid = [], opaque = [];
const HOMES = {
  h1: { x: 1 }, h2: { x: 4, mod: { wall: '#DDEBFA', roof: '#5B7B9A', door: '#41629A' } }, h3: { x: 7, kind: 'apartments' },
  h4: { x: 10, mod: { wall: '#FFF3D6', roof: '#8C6A4A', door: '#4E8A5C' } }, h5: { x: 13, mod: { wall: '#ECE0F8', roof: '#9A7CCB', door: '#6B4C34' } },
  h6: { x: 16, mod: { wall: '#DDF0E6', roof: '#5E8C6A', door: '#7A5236' } }, h7: { x: 19, mod: { wall: '#FFD9C9', roof: '#BE7C4E', door: '#8E5A3A' } },
};
const SHOPS = [['cafe', 'cafe', 1, 5], ['grocery', 'supermarket', 5, 5], ['school', 'school', 10, 5], ['clinic', 'clinic', 15, 5]];
const PROPS = [ // x, y, kind, blocks walking
  [0, 4, 'streetlight'], [6, 4, 'streetlight'], [13, 4, 'streetlight'], [19, 4, 'streetlight'], [25, 4, 'streetlight'], [22, 2, 'bench'], [24, 2, 'busstop', 1], [23, 4, 'postbox', 1],
  [0, 7, 'cafetable', 1], [3, 7, 'cafetable', 1], [8, 7, 'fruitstand', 1], [13, 7, 'noticeboard', 1], [17, 7, 'bench', 1], [18, 7, 'recycling', 1],
  [13, 10, 'fountain', 1], [16, 9, 'swing', 1], [17, 11, 'slide', 1], [11, 9, 'bench', 1], [15, 12, 'bench', 1], [10, 14, 'signpost', 1],
  [3, 15, 'beachumbrella', 1], [4, 15, 'deckchair', 1], [10, 15, 'lifeguard', 1], [15, 15, 'crate', 1], [9, 18, 'boat'], [20, 19, 'buoy'], [17, 16, 'beachumbrella', 1], [23, 9, 'campfire', 1], [24, 10, 'tent', 1],
];
const PLANTS = [ // x, y, kind (trees and bushes block walking)
  [22, 0, 'tree-round'], [23, 1, 'bush'], [24, 0, 'tree-pine'], [25, 1, 'tree-blossom'], [0, 0, 'bush'], [3, 0, 'flowerbed'], [6, 1, 'bush'], [12, 1, 'flowerbed'], [15, 0, 'bush'], [18, 1, 'flowerbed'],
  [4, 5, 'tree-blossom'], [9, 5, 'tree-round'], [14, 5, 'tree-maple'], [18, 5, 'tree-round'],
  [0, 9, 'tree-round'], [0, 12, 'tree-blossom'], [8, 8, 'tree-maple'], [2, 13, 'reeds'], [1, 9, 'bush'],
  [11, 11, 'flowerbed'], [15, 9, 'flowerbed'], [18, 9, 'tree-round'], [18, 13, 'tree-blossom'], [10, 8, 'tree-round'], [12, 14, 'bush'], [16, 14, 'tree-round'],
  [21, 7, 'tree-pine'], [24, 6, 'tree-pine'], [25, 9, 'tree-round'], [20, 10, 'tree-pine'], [23, 12, 'tree-pine'], [25, 12, 'tree-maple'], [22, 5, 'tree-round'], [22, 11, 'mushrooms'], [21, 13, 'bamboo'], [25, 14, 'rock'],
  [7, 15, 'palm'], [19, 15, 'palm'], [1, 16, 'palm'], [24, 16, 'rock'], [12, 15, 'bush'],
];
function buildMap() {
  for (let y = 0; y < ROWS; y++) {
    tiles[y] = []; solid[y] = []; opaque[y] = [];
    for (let x = 0; x < COLS; x++) {
      let k = ((x * 7 + y * 13) % 11 === 0) ? 'meadow' : 'grass';
      if (y === 2 || y === 4) k = 'sidewalk';
      if (y === 3) k = (x === 3 || x === 12 || x === 21) ? 'crosswalk' : x === 17 ? 'manhole' : 'road-x';
      if ((y === 5 || y === 6) && x <= 17) k = 'grass';
      if (y === 7 && x <= 18) k = 'plaza';
      if (x >= 20 && y >= 5 && y <= 14) k = 'forest';
      if (y === 13 && x >= 1 && x <= 18) k = 'path';
      if (x === 9 && y >= 8 && y <= 14) k = 'path';
      if (x >= 3 && x <= 7 && y >= 9 && y <= 11 && !(x === 3 && y === 9) && !(x === 7 && y === 11)) k = (x === 4 && y === 10) || (x === 6 && y === 9) ? 'lily' : 'water';
      if (y === 15 || y === 16) k = 'sand';
      if (y === 17) k = 'beach'; if (y === 18) k = 'shallow'; if (y === 19) k = 'deep';
      if (x === 14 && y >= 15) k = 'boardwalk';
      tiles[y][x] = k; solid[y][x] = ['water', 'lily', 'shallow', 'deep'].includes(k); opaque[y][x] = false;
    }
  }
  const block = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { solid[j][i] = true; opaque[j][i] = true; } };
  for (const id in HOMES) block(HOMES[id].x, 0, 2, 2);
  SHOPS.forEach(([, kind, x, y]) => block(x, y, kind === 'cafe' || kind === 'clinic' ? 2 : 3, 2));
  block(22, 15, 1, 1);
  PROPS.forEach(([x, y, , s]) => { if (s) solid[y][x] = true; });
  PLANTS.forEach(([x, y, k]) => { if (k.startsWith('tree') || k === 'bush' || k === 'palm' || k === 'rock' || k === 'bamboo') solid[y][x] = true; });
}
buildMap();
const walkable = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !solid[y][x];

// name and label are the English words the AI sees; the player sees t('pl.*'), t('lab.*') and t('at.*')
const PLACES = {
  cafe: { name: 'the cafe', label: 'Cafe', keys: ['cafe', 'café', 'coffee shop', '咖啡馆', '咖啡店', '咖啡厅'], spots: [[1, 8], [2, 8], [0, 8], [3, 8], [4, 8]], lab: [2, 7, 78] },
  grocery: { name: 'the grocery shop', label: 'Grocery shop', keys: ['grocery', 'shop', 'market', 'store', '杂货店', '商店', '超市', '小卖部'], spots: [[7, 8], [5, 8], [6, 8], [7, 7]], lab: [6.5, 7, 80] },
  school: { name: 'the school', label: 'School', keys: ['school', '学校'], spots: [[12, 7], [12, 8], [11, 8], [10, 8]], lab: [11.5, 7, 118] },
  clinic: { name: 'the clinic', label: 'Clinic', keys: ['clinic', 'doctor', 'nurse', '诊所', '医生', '护士'], spots: [[16, 7], [16, 8], [15, 8]], lab: [16, 7, 86] },
  park: { name: 'the park', label: 'Park', keys: ['park', 'swing', 'playground', 'fountain', '公园', '秋千', '游乐场', '喷泉'], spots: [[12, 10], [14, 10], [13, 11], [11, 10], [15, 11], [16, 10], [14, 12], [16, 12]], lab: [14, 11.5, 44] },
  pond: { name: 'the pond', label: 'Pond', keys: ['pond', 'lake', '池塘', '湖'], spots: [[2, 10], [5, 12], [8, 10], [5, 8], [8, 9], [3, 12]], lab: [5.5, 10.5, 8] },
  beach: { name: 'the beach', label: 'Beach', keys: ['beach', 'sea', 'seaside', 'ocean', 'shore', '海滩', '海边', '沙滩', '大海', '看海'], spots: [[5, 16], [6, 16], [9, 16], [12, 16], [16, 15], [18, 16], [14, 17], [2, 16]], lab: [9, 17, 4] },
  grove: { name: 'the grove', label: 'Grove', keys: ['grove', 'forest', 'woods', '小树林', '树林', '森林'], spots: [[22, 9], [23, 10], [21, 12], [24, 8], [22, 8]], lab: [23, 10.5, 70] },
};
const PLACE_IDS = Object.keys(PLACES);
const WORKSPOTS = { cafe: [[1, 7], [2, 7]], grocery: [[5, 7], [6, 7]], school: [[10, 7], [11, 7]], student: [[12, 7], [12, 8]], clinic: [[15, 7]], pond: [[2, 10], [2, 11]], park: [[11, 12], [14, 9]], round: [[4, 7], [9, 7], [14, 7], [17, 8], [10, 4], [4, 4], [16, 4]] };
function regionOf(x, y) {
  if (y <= 4) return 'street';
  if (y <= 7) return x <= 3 ? 'cafe' : x <= 8 ? 'grocery' : x <= 13 ? 'school' : x <= 18 ? 'clinic' : 'grove';
  if (y <= 14) return x >= 19 ? 'grove' : x <= 8 ? 'pond' : 'park';
  return 'beach';
}
const knownRegion = id => (id === 'street' || id === 'home' || PLACES[id] ? id : 'town');
const regionName = (id, lang) => t('pl.' + knownRegion(id), null, lang);
const atText = (id, lang) => t('at.' + knownRegion(id), null, lang);

// ---------- residents ----------
const DEFS = [
  { id: 'mei', name: 'Mei', starter: 1, look: { species: 'human', skin: 'Warm', hair: 'Bun', hairColor: 'Black', outfit: 'Apron', color: 'Coral', acc: 'None' }, kind: 'a human baker', species: 'Human', desc: 'a woman in a coral apron',
    bio: 'Warm, thrifty and a little shy. Bakes for the cafe in the mornings and dreams of a bakery of her own.', voice: 'gentle and a little shy', hi: 'Oh, hello.', tics: ['The first loaves came out well today.', 'I keep counting my coins. Old habit.'],
    pers: { social: .45, thrifty: .8, ambitious: .7, adventurous: .3, agree: .75 }, home: 'h1', job: { place: 'cafe', spots: 'cafe', role: 'baker', from: 7, to: 14, wage: 11 }, wake: 360, bed: 1320 },
  { id: 'biscuit', name: 'Biscuit', starter: 1, look: { species: 'dog', fur: 'Cream', pattern: 'Patch', outfit: 'T-shirt', color: 'Navy', acc: 'Cap' }, kind: 'a shiba dog who carries the mail', species: 'Shiba dog', desc: 'a small dog in a navy mail cap',
    bio: 'Cheerful, nosy and always on the move. Carries the mail around town and hears everything.', voice: 'bouncy and eager', hi: 'Hi hi hi!', tics: ['I smelled fresh bread three streets away!', 'So many letters today. I love letters.'],
    pers: { social: .9, thrifty: .3, ambitious: .4, adventurous: .8, agree: .8 }, home: 'h3', job: { place: 'street', spots: 'round', role: 'mail carrier', from: 8, to: 14, wage: 9 }, wake: 350, bed: 1300, hear: 14 },
  { id: 'mochi', name: 'Mochi', starter: 1, look: { species: 'cat', outfit: 'Sweater', color: 'Rose', acc: 'Bell collar' }, kind: 'a cat who works at the grocery shop', species: 'Cat', desc: 'a ginger cat in a rose sweater',
    bio: 'Calm, proud and curious at night. Minds the grocery till and naps whenever nobody is looking.', voice: 'dry and unhurried', hi: 'Mm. Hello.', tics: ['I was having a perfectly good nap.', 'The sunny spot by the till is mine.'],
    pers: { social: .35, thrifty: .5, ambitious: .3, adventurous: .6, agree: .4 }, home: 'h7', job: { place: 'grocery', spots: 'grocery', role: 'clerk', from: 10, to: 17, wage: 9 }, wake: 420, bed: 1380, night: 1 },
  { id: 'tom', name: 'Tom', look: { species: 'human', skin: 'Light', hair: 'Short', hairColor: 'Brown', outfit: 'Overalls', color: 'Sun', acc: 'Cap' }, kind: 'a human grocer', species: 'Human', desc: 'a man in overalls and a cap',
    bio: 'Runs the grocery shop. Dry humor, careful with money, loyal once he trusts someone.', voice: 'dry and plain-spoken', hi: 'Morning.', tics: ['Apples are good this week. Not that anyone asks.', 'The shop won\'t run itself.'],
    pers: { social: .5, thrifty: .8, ambitious: .5, adventurous: .2, agree: .5 }, home: 'h2', job: { place: 'grocery', spots: 'grocery', role: 'grocer', from: 8, to: 16, wage: 12 }, wake: 370, bed: 1310 },
  { id: 'momo', name: 'Momo', look: { species: 'redpanda', outfit: 'Little vest', color: 'Forest', acc: 'Bandana' }, kind: 'a red panda barista', species: 'Red panda', desc: 'a red panda in a green vest',
    bio: 'The cafe barista. Chatty, kind and proud of every cup.', voice: 'bright and chatty', hi: 'Hey there!', tics: ['Try the plum tea, it is my best yet.', 'I know everyone\'s usual order by heart.'],
    pers: { social: .8, thrifty: .4, ambitious: .5, adventurous: .5, agree: .8 }, home: 'h3', job: { place: 'cafe', spots: 'cafe', role: 'barista', from: 9, to: 17, wage: 10 }, wake: 400, bed: 1330 },
  { id: 'hoot', name: 'Prof. Hoot', look: { species: 'owl', outfit: 'Sweater', color: 'Navy', acc: 'Glasses', age: 'Elder' }, kind: 'an old owl who teaches at the school', species: 'Owl', desc: 'an old owl in glasses',
    bio: 'The school teacher. Patient, precise and fond of long words. Sees very well in the dark.', voice: 'slow and scholarly', hi: 'Good day.', tics: ['A tidy mind is a tidy day, I always say.', 'The children were lively this morning.'],
    pers: { social: .5, thrifty: .6, ambitious: .6, adventurous: .3, agree: .7 }, home: 'h4', job: { place: 'school', spots: 'school', role: 'teacher', from: 8, to: 15, wage: 12 }, wake: 380, bed: 1350, sight: 8, night: 1 },
  { id: 'ines', name: 'Ines', look: { species: 'human', skin: 'Light', hair: 'Bob', hairColor: 'Chestnut', outfit: 'Nurse', color: 'Rose', acc: 'Earrings' }, kind: 'a human nurse', species: 'Human', desc: 'a nurse with a chestnut bob',
    bio: 'The clinic nurse. Brisk, caring and always telling people to drink more water.', voice: 'brisk and caring', hi: 'Hello, dear.', tics: ['Are you drinking enough water?', 'Quiet day at the clinic, which is how I like it.'],
    pers: { social: .6, thrifty: .5, ambitious: .7, adventurous: .4, agree: .8 }, home: 'h3', job: { place: 'clinic', spots: 'clinic', role: 'nurse', from: 8, to: 16, wage: 13 }, wake: 365, bed: 1320 },
  { id: 'nibbles', name: 'Nibbles', look: { species: 'hamster', outfit: 'School uniform', color: 'Rose', acc: 'Backpack', age: 'Kid' }, kind: 'a young hamster who goes to the school', species: 'Hamster', desc: 'a small hamster with a backpack',
    bio: 'A school kid. Curious about everything, spends pocket money at once and asks a lot of questions.', voice: 'fast and excited', hi: 'Hi!', tics: ['Did you know owls can turn their heads almost all the way round?', 'I want to go on the swings!'],
    pers: { social: .8, thrifty: .2, ambitious: .3, adventurous: .9, agree: .6 }, home: 'h4', job: { place: 'school', spots: 'student', role: 'student', from: 8, to: 14, wage: 2 }, wake: 390, bed: 1250, sight: 5, coins: 25, rent: 0 },
  { id: 'walt', name: 'Walt', look: { species: 'human', skin: 'Tan', hair: 'Bald', hairColor: 'White', outfit: 'Fisher', color: 'Sky', acc: 'None', age: 'Elder' }, kind: 'an old human fisher', species: 'Human', desc: 'an old man in a fishing hat',
    bio: 'An old fisher. Quiet, patient, and a bit hard of hearing. Sells his catch to the cafe.', voice: 'gruff and brief', hi: 'Hm. Hello.', tics: ['Fish bite best before the town wakes up.', 'Eh? Speak up a little.'],
    pers: { social: .3, thrifty: .7, ambitious: .2, adventurous: .5, agree: .5 }, home: 'h5', job: { place: 'pond', spots: 'pond', role: 'fisher', from: 7, to: 12, wage: 8 }, wake: 345, bed: 1290, hear: 7 },
  { id: 'hana', name: 'Hana', look: { species: 'rabbit', outfit: 'Dress', color: 'Lilac', acc: 'Flower crown' }, kind: 'a rabbit who tends the park gardens', species: 'Rabbit', desc: 'a white rabbit with a flower crown',
    bio: 'The park gardener. Gentle, generous and easily startled. Knows every flower by name.', voice: 'soft and kind', hi: 'Oh! Hello.', tics: ['The tulips by the fountain opened today.', 'I jump at every loud noise, I can\'t help it.'],
    pers: { social: .6, thrifty: .5, ambitious: .5, adventurous: .6, agree: .9 }, home: 'h6', job: { place: 'park', spots: 'park', role: 'gardener', from: 9, to: 15, wage: 9 }, wake: 375, bed: 1325, hear: 12 },
];
const DEF = {}; DEFS.forEach(d => { DEF[d.id] = d; });
const IDS = DEFS.map(d => d.id);
DEFS.forEach(d => { // persona text for the string table: English from DEFS above, Chinese from ZH_RES in i18n.js
  const z = ZH_RES[d.id] || {}; d.zh = z.name || d.name;
  for (const f of ['species', 'kind', 'desc', 'bio', 'hi']) { STR.en[`r.${d.id}.${f}`] = d[f]; if (z[f]) STR.zh[`r.${d.id}.${f}`] = z[f]; }
  d.tics.forEach((s, i) => { STR.en[`r.${d.id}.tic${i}`] = s; if (z.tics && z.tics[i]) STR.zh[`r.${d.id}.tic${i}`] = z.tics[i]; });
});
// the name shown to the player: a name the player chose stays as typed, a default name follows the language
function dispName(id, lang) { const d = DEF[id], r = S && S.res[id]; if (!d) return String(id); if (r && r.name !== d.name) return r.name; return (lang || LANG) === 'zh' ? d.zh : d.name; }
const AI_EXTRA = ['tom', 'hana', 'hoot']; // besides the player's resident
const homeSpots = d => { const x = HOMES[d.home].x; return [[x, 2], [x + 1, 2], [x + 2, 2]]; };

// ---------- state ----------
let S = null, FF = false, uiDirty = true;
function rnd() { let t = (S.rng = (S.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pickR = a => a[Math.floor(rnd() * a.length)];
function freshState(meId, name) {
  const s = { v: 2, rng: 20261111, tick: 360, t: 360, meId, res: {}, convs: [], cseq: 0, pair: {}, wishes: [], wseq: 0, journal: [], jseq: 0, thoughts: [], diary: [], whisperLog: [], talkLog: [], talkStamps: {},
    sliders: null, speed: 10, aiOn: true, zoom: 1, rings: false, fseq: 0, seeds: [], ai: { hour: -1, count: 0 }, bond: 0.5, nudge: null, today: { did: [], met: [], acts: [], coins0: 0 }, savedAt: 0 };
  DEFS.forEach((d, i) => {
    const sp = homeSpots(d)[IDS.filter(o => DEF[o].home === d.home).indexOf(d.id) % 3];
    s.res[d.id] = { id: d.id, name: d.name, x: sp[0], y: sp[1], fx: sp[0], fy: sp[1], path: [], inside: true, needs: { hunger: 58, energy: 86, social: 62, fun: 60 },
      coins: d.coins != null ? d.coins : 100, food: 3, act: null, conv: null, know: {}, rel: {}, mem: [], facts: {}, day: { lunch: 0 }, hint: null,
      brain: { ai: d.id === meId || (AI_EXTRA.includes(d.id) && d.id !== meId), lastOk: 0, fails: 0, planDay: 0, nextTry: 0 } };
  });
  // make sure 4 residents are AI-connected even when the player picked one of the usual three
  if (AI_EXTRA.includes(meId)) s.res.momo.brain.ai = true;
  const me = s.res[meId]; if (name) me.name = name;
  s.sliders = { social: DEF[meId].pers.social, thrifty: DEF[meId].pers.thrifty, ambitious: DEF[meId].pers.ambitious, adventurous: DEF[meId].pers.adventurous };
  s.today.coins0 = me.coins;
  return s;
}
const owner = () => S.res[S.meId];
const all = () => IDS.map(id => S.res[id]);
const hourNow = () => (S.tick % 1440) / 60;
function eff(r, trait) {
  const p = DEF[r.id].pers[trait];
  if (r.id !== S.meId || trait === 'agree') return p;
  let v = 0.7 * p + 0.3 * S.sliders[trait];
  if (trait === 'thrifty' && hasIntent(r, 'save')) v = Math.min(1, v + 0.25);
  return v;
}
const asleep = r => !!(r.act && r.act.type === 'sleep' && r.act.arrived);
const sightOf = r => { const d = DEF[r.id], h = hourNow(); const light = (h >= 22 || h < 6) ? (d.night || 0.5) : (h >= 18 ? Math.max(0.8, d.night || 0) : 1); return (d.sight || 6) * light; };
const hearOf = r => DEF[r.id].hear || 10;
const talkRange = r => 6 * hearOf(r) / 10;
function moodKey(r) {
  const n = r.needs; if (asleep(r)) return 'asleep';
  if (n.hunger < 25) return 'hungry'; if (n.energy < 20) return 'sleepy'; if (n.social < 22) return 'lonely';
  const a = (n.hunger + n.energy + n.social + n.fun) / 4; return a >= 70 ? 'cheerful' : a >= 52 ? 'content' : a >= 38 ? 'low' : 'worn';
}
const moodOf = (r, lang) => t('mood.' + moodKey(r), null, lang);
const relOf = (r, id) => r.rel[id] || (r.rel[id] = { fam: 0, warm: 0 });
const knowOf = (r, id) => r.know[id] || (r.know[id] = { met: false, seenAt: null, seenT: -9999, doing: '', noteT: -9999 });
const nameV = (viewer, o) => o.id === 'visitor' ? M('visitorWith', { name: N(owner().id) }) : (viewer.know[o.id] && viewer.know[o.id].met) ? N(o.id) : M('r.' + o.id + '.desc'); // how viewer would call o
const nameFor = (viewer, o, lang) => rv(nameV(viewer, o), lang);
const isFriend = (r, id) => { const q = r.rel[id]; return !!q && q.fam >= 40 && q.warm >= 15; };
const relKey = q => !q || q.fam < 1 ? 'rel.stranger' : q.fam >= 40 && q.warm >= 15 ? 'rel.friend' : q.fam >= 20 ? 'rel.well' : 'rel.acq';
const relWord = (q, lang) => t(relKey(q), null, lang);

// ---------- memory, facts, journal ----------
// Each stored item keeps its message (m) for display in either language, and an English text for the AI prompts.
function addMem(r, msg, imp, src, about, depth) {
  r.mem.push({ t: S.tick, text: clip(rv(msg, 'en'), 150), m: isM(msg) ? msg : undefined, imp, src, about: about || null, depth: depth || 0 });
  if (r.mem.length > 40) { let k = 0, best = 1e9; for (let i = 0; i < r.mem.length - 8; i++) { const m = r.mem[i], v = m.imp * 300 + m.t; if (v < best) { best = v; k = i; } } r.mem.splice(k, 1); }
}
function jr(k, msg, who) { // the owner's journal: only what its resident did, saw, heard or was told. "who" is a resident id
  const text = clip(rv(msg, 'en'), 220);
  S.journal.push({ s: ++S.jseq, t: S.tick, k, text, m: isM(msg) ? msg : undefined, who: who || null });
  if (S.journal.length > 160) S.journal.splice(0, S.journal.length - 160);
  if (k === 'did' && !S.today.did.includes(text)) S.today.did.push(text);
  if (k === 'met' && who && !S.today.met.includes(who)) S.today.met.push(who);
  uiDirty = true;
}
function pushThought(x, ai) { // x: a message from the routine brain, or plain text from the AI
  const text = clip(rv(x, 'en'), 200); if (!text) return;
  const last = S.thoughts[0]; if (last && last.text === text) return;
  S.thoughts.unshift({ t: S.tick, text, m: isM(x) ? x : undefined, ai: !!ai }); S.thoughts = S.thoughts.slice(0, 30); uiDirty = true;
}
const newFact = (msg, about, imp) => ({ id: 'f' + (++S.fseq), text: rv(msg, 'en'), m: isM(msg) ? msg : undefined, about: about || null, imp });
const OTHER_PLACE = { park: 'beach', beach: 'pond', pond: 'park', cafe: 'grocery', grocery: 'cafe', grove: 'park' };
const driftNum = n => { const v = +n; return String(rnd() < 0.5 ? v * 10 : Math.max(1, v + (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * Math.max(2, v / 3))))); };
function driftText(text) { // retellings drift: a number changes, or a place gets mixed up (plain text, either language)
  if (/\d+/.test(text)) return text.replace(/\d+/, driftNum);
  for (const lang of ['en', 'zh']) for (const k in OTHER_PLACE) { const a = regionName(k, lang); if (text.includes(a)) return text.replace(a, regionName(OTHER_PLACE[k], lang)); }
  return text;
}
function driftMsg(m) { // the same drift on a stored message: change its number, or swap its place
  const out = JSON.parse(JSON.stringify(m)), v = out.v || {};
  if (/\d+/.test(rv(m, 'en'))) {
    for (const k in v) if (typeof v[k] === 'number') { v[k] = +driftNum(v[k]); return out; }
    for (const k in v) if (typeof v[k] === 'string' && /\d+/.test(v[k])) { v[k] = v[k].replace(/\d+/, driftNum); return out; }
    return out;
  }
  for (const k in v) if (v[k] && typeof v[k] === 'object' && OTHER_PLACE[v[k].pl]) { v[k].pl = OTHER_PLACE[v[k].pl]; return out; }
  for (const k in v) if (typeof v[k] === 'string') { const d = driftText(v[k]); if (d !== v[k]) { v[k] = d; return out; } }
  return out;
}
function learnFact(r, f, depth, from, how, forceDrift) {
  const have = r.facts[f.id];
  if (have) { if (depth < have.depth) { have.depth = depth; have.text = f.text; have.m = f.m; } return false; }
  let text = f.text, m = f.m;
  if (forceDrift || (depth >= 2 && rnd() < 0.4)) { if (m) { m = driftMsg(m); text = rv(m, 'en'); } else text = driftText(text); }
  r.facts[f.id] = { text, m, about: f.about, imp: f.imp, depth, from: from || null, t: S.tick, told: [] };
  const ids = Object.keys(r.facts); if (ids.length > 24) { ids.sort((a, b) => r.facts[a].t - r.facts[b].t); delete r.facts[ids[0]]; }
  const src = depth === 0 ? 'saw' : how || 'told', F = m || text;
  addMem(r, depth === 0 ? M('mem.sawThat', { fact: F }) : M('mem.saidThat', { who: from && S.res[from] ? nameV(r, S.res[from]) : M(from === 'visitor' ? 'aVisitor' : 'someone'), fact: F }), f.imp, src, f.about, depth);
  if (r.id === S.meId) jr(depth === 0 ? 'saw' : 'heard', M(depth === 0 ? 'j.noticed' : how === 'overheard' ? 'j.overheard' : 'j.wasTold', { name: N(r.id), fact: F }));
  return true;
}
function witness(r, f) { // an action in the open: everyone with a clear view learns it first-hand
  learnFact(r, f, 0, null);
  for (const o of all()) if (o !== r && canSee(o, r)) learnFact(o, f, 0, null);
}

// ---------- geometry: paths, sight, hearing ----------
function findPath(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  if (!walkable(tx, ty)) return null;
  const prev = new Int16Array(COLS * ROWS).fill(-1), q = [sy * COLS + sx]; prev[sy * COLS + sx] = sy * COLS + sx;
  for (let qi = 0; qi < q.length; qi++) {
    const k = q[qi], x = k % COLS, y = (k - x) / COLS;
    if (x === tx && y === ty) { const out = []; let c = k; while (c !== sy * COLS + sx) { out.unshift([c % COLS, Math.floor(c / COLS)]); c = prev[c]; } return out; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (walkable(nx, ny) && prev[ny * COLS + nx] < 0) { prev[ny * COLS + nx] = k; q.push(ny * COLS + nx); } }
  }
  return null;
}
function wallsBetween(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)); let walls = 0, inWall = false;
  for (let i = 1; i < n; i++) { const x = Math.round(x0 + dx * i / n), y = Math.round(y0 + dy * i / n); const o = opaque[y][x]; if (o && !inWall) walls++; inWall = o; }
  return walls;
}
const distRes = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function canSee(viewer, o) {
  if (viewer === o || viewer.inside || o.inside || asleep(viewer)) return false;
  return distRes(viewer, o) <= sightOf(viewer) && wallsBetween(viewer.x, viewer.y, o.x, o.y) === 0;
}
function clarity(listener, sx, sy, loud) {
  const d = Math.hypot(listener.x - sx, listener.y - sy) + 4 * wallsBetween(sx, sy, listener.x, listener.y) + (listener.inside ? 4 : 0);
  return 1 - d / (loud * hearOf(listener) / 10);
}
function garble(text) { // a half-heard line: only some of the words come through
  text = String(text);
  if (!hasCJK(text)) return text.split(/\s+/).map((w, i) => (i % 3 === 1 ? w : '…')).join(' ').replace(/(… )+/g, '… ');
  return (text.match(/[⺀-鿿豈-﫿]{1,2}|[^\s⺀-鿿豈-﫿]+/g) || []).map((w, i) => (i % 3 === 1 ? w : '…')).join('').replace(/…+/g, '…');
}

// ---------- speech: every spoken line is an event others may hear ----------
function speak(sp, line, loud, to, factEntry, factId) { // line: a message, or plain text when the player or the AI wrote it
  const me = owner();
  if (!FF && sp.id !== 'visitor') {
    const c = sp === me ? 1 : asleep(me) ? 0 : clarity(me, sp.x, sp.y, loud);
    sp.bubble = { line, lv: c > 0.6 ? 2 : c > 0.3 ? 1 : 0, until: Date.now() + 5200 }; // drawn in the language that is on at the time
  }
  for (const o of all()) {
    if (o === sp || (asleep(o) && loud < 14)) continue;
    const direct = !!to && o.id === to.id;
    const c = direct ? 1 : clarity(o, sp.x, sp.y, loud);
    if (c <= 0) continue;
    const who = nameV(o, sp), toName = to ? (to.id === o.id ? M('p.me') : nameV(o, to)) : M('p.someone');
    const f = factEntry ? { id: factId, text: factEntry.text, m: factEntry.m, about: factEntry.about, imp: factEntry.imp } : null;
    if (direct) {
      if (sp.id === 'visitor') addMem(o, M('mem.visitorSaid', { name: N(me.id), line: Q(line, 90) }), 4, 'told', me.id, 1);
      if (f) learnFact(o, f, factEntry.depth + 1, sp.id, 'told');
      if (o === me && sp.id !== 'visitor') jr('heard', M('j.line', { who, line: Q(line, 140) }));
    } else if (c > 0.6) {
      if (f || sp.id === 'visitor') addMem(o, M('mem.overheard', { who, to: toName, line: Q(line, 80) }), 2, 'heard', sp.id === 'visitor' ? me.id : sp.id, 1);
      if (f && f.about !== o.id) learnFact(o, f, factEntry.depth + 1, sp.id, 'overheard');
      if (o === me) jr('heard', M('j.overheardSay', { who, to: toName, line: Q(line, 120) }));
    } else if (c > 0.3) {
      if (f && rnd() < 0.5 && f.about !== o.id) learnFact(o, f, factEntry.depth + 1, sp.id, 'overheard', true);
      else if (o === me) jr('heard', M('j.caught', { who, line: { x: line, g: 1, c: 80 } }));
    } else if (o === me && S.tick - (S.faintT || -99) > 45) { S.faintT = S.tick; jr('heard', M('j.faint', { at: { at: regionOf(sp.x, sp.y) } })); }
  }
}

// ---------- needs and actions ----------
function actMsg(r) { // what a resident is doing, as a message
  const a = r.act; if (!a) return M('act.thinking');
  if (!a.arrived) return a.type === 'seek' ? M('act.seek', { who: N(a.target) }) : a.place === 'home' ? M('act.goHome') : a.type === 'work' ? M('act.goWork') : M('act.walkTo', { place: { pl: a.place } });
  if (a.type === 'work') { const j = DEF[r.id].job; return j.role === 'student' ? M('act.class') : j.role === 'mail carrier' ? M('act.mail') : j.role === 'fisher' ? M('act.fish') : M('act.work', { role: M('role.' + j.role), at: { at: j.place } }); }
  if (a.type === 'relax') return M(STR.en['act.relax.' + a.place] ? 'act.relax.' + a.place : 'act.out');
  if (a.type === 'seek') return M('act.seek', { who: N(a.target) });
  return STR.en['act.' + a.type] ? M('act.' + a.type) : a.type;
}
const actLabel = (r, lang) => rv(actMsg(r), lang);
function spotTaken(r, s) { for (const o of all()) { if (o === r) continue; if ((o.x === s[0] && o.y === s[1] && !o.inside && !o.path.length) || (o.act && o.act.spot && o.act.spot[0] === s[0] && o.act.spot[1] === s[1] && !o.inside && o.act.place !== 'home')) return true; } return false; }
function pickSpot(r, place, type) {
  const d = DEF[r.id];
  if (place === 'home') return homeSpots(d)[IDS.filter(o => DEF[o].home === d.home).indexOf(r.id) % 3];
  let list = type === 'work' ? WORKSPOTS[d.job.spots] : (PLACES[place] || PLACES.park).spots;
  if (type === 'work' && d.job.spots === 'round') return list[Math.floor(S.tick / 45 + 3) % list.length];
  const start = Math.floor(rnd() * list.length);
  for (let i = 0; i < list.length; i++) { const s = list[(start + i) % list.length]; if (!spotTaken(r, s)) return s; }
  const s = list[start]; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]) { const c = [s[0] + dx, s[1] + dy]; if (walkable(c[0], c[1]) && !spotTaken(r, c)) return c; }
  return s;
}
function setAct(r, type, o, why) {
  const a = Object.assign({ type, arrived: false, place: 'home' }, o);
  if (!a.spot) a.spot = pickSpot(r, a.place, type);
  r.inside = false; r.act = a;
  r.path = findPath(r.x, r.y, a.spot[0], a.spot[1]) || [];
  if (r.id === S.meId && why) pushThought(why, false);
  if (r.x === a.spot[0] && r.y === a.spot[1]) arrive(r);
  return true;
}
function arrive(r) {
  const a = r.act; a.arrived = true; r.path = [];
  a.until = a.end != null ? Math.max(S.tick + 3, a.end) : S.tick + (a.dur || 30);
  const me = r.id === S.meId;
  if (a.type === 'sleep' || a.type === 'eat_home' || a.type === 'rest') r.inside = true;
  if (a.type === 'eat_home') { if (r.food > 0) { r.food--; a.full = 1; } }
  if (a.type === 'eat_cafe') { if (r.coins >= 8) { r.coins -= 8; a.full = 1; noteBuy(r, 'meal'); } else { r.act = null; return; } }
  if (a.type === 'coffee') { if (r.coins >= 3) { r.coins -= 3; r.needs.energy = clamp(r.needs.energy + 10, 0, 100); noteBuy(r, 'coffee'); } else { r.act = null; return; } }
  if (a.type === 'shop') { if (r.coins >= 12) { r.coins -= 12; r.food += 3; noteBuy(r, 'food'); if (rnd() < 0.5) witness(r, newFact(M('f.bought', { name: N(r.id), n: 3 }), r.id, 2)); } else { r.act = null; return; } }
  if (me && a.type !== 'seek') { const am = actMsg(r), en = rv(am, 'en'), acts = S.today.acts || (S.today.acts = []); if (!acts.some(x => rv(x, 'en') === en)) acts.push(am); jr('did', M('j.is', { name: N(r.id), act: am })); }
}
function noteBuy(r, what) { if (r.id === S.meId) S.lastBuy = { what, t: S.tick }; }
function tickNeeds(r) {
  const n = r.needs, sl = asleep(r);
  n.hunger -= (sl ? 2 : 6) / 60; if (!sl) { n.energy -= 5 / 60; n.social -= 3 / 60 * (0.6 + 0.8 * eff(r, 'social')); n.fun -= 3 / 60; }
  const a = r.act;
  if (a && a.arrived && !r.conv) {
    if (a.type === 'sleep') n.energy += 11.5 / 60;
    else if (a.type === 'work') { r.coins += DEF[r.id].job.wage / 60; n.fun -= 1 / 60; if (a.extra && r.id === S.meId) S.extraWork = (S.extraWork || 0) + 1; if (DEF[r.id].job.role === 'fisher' && S.tick % 60 === 0 && rnd() < 0.4) witness(r, newFact(M('f.fish', { name: N(r.id), n: 20 + Math.floor(rnd() * 30) }), r.id, 4)); }
    else if (a.type === 'eat_home') n.hunger += (a.full ? 2.9 : 1.3);
    else if (a.type === 'eat_cafe') { n.hunger += 2.3; n.fun += 0.3; n.social += 0.15; }
    else if (a.type === 'coffee') { n.social += 0.25; n.fun += 0.3; }
    else if (a.type === 'relax') { n.fun += (a.place === 'beach' ? 0.5 : 0.4); n.energy -= 1 / 60; }
    else if (a.type === 'rest') { n.energy += 9 / 60; n.fun += 5 / 60; }
  }
  for (const k in n) n[k] = clamp(n[k], 0, 100);
}
function tickAct(r) {
  const a = r.act; if (!a || r.conv) return;
  if (!a.arrived) {
    if (!r.path.length) { if (r.x === a.spot[0] && r.y === a.spot[1]) arrive(r); else { r.path = findPath(r.x, r.y, a.spot[0], a.spot[1]) || []; if (!r.path.length) r.act = null; } }
    return;
  }
  if (a.type === 'seek') { const o = S.res[a.target]; if (!o.inside && canSee(r, o) && distRes(r, o) > 2 && (a.reps || 0) < 4) { const sp = nearTile(r, o); if (sp) { const reps = (a.reps || 0) + 1; setAct(r, 'seek', { target: a.target, place: a.place, spot: sp, dur: 20, reps }); return; } } }
  if (a.type === 'sleep' && !a.nap && r.needs.energy >= 99 && S.tick >= a.until - 30) { r.act = null; return; }
  if (S.tick >= a.until) r.act = null;
}
function nearTile(r, o) { let best = null, bd = 1e9; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = o.x + dx, y = o.y + dy; if (!walkable(x, y) || spotTaken(r, [x, y])) continue; const d = Math.abs(x - r.x) + Math.abs(y - r.y); if (d < bd) { bd = d; best = [x, y]; } } return best; }
function stepEntity(e, s) {
  while (s > 0 && e.path.length) {
    const [tx, ty] = e.path[0], dx = tx - e.fx, dy = ty - e.fy, d = Math.hypot(dx, dy);
    if (d <= s) { e.fx = tx; e.fy = ty; e.x = tx; e.y = ty; e.path.shift(); s -= d; } else { e.fx += dx / d * s; e.fy += dy / d * s; s = 0; }
  }
}

// ---------- intentions: wishes and whispered nudges ----------
function intents(r) { if (r.id !== S.meId) return []; const out = S.wishes.filter(w => w.status === 'accepted'); if (S.nudge && S.nudge.until > S.tick) out.push(S.nudge); return out; }
const hasIntent = (r, kind) => r.id === S.meId && S && (S.wishes.some(w => w.status === 'accepted' && w.kind === kind) || !!(S.nudge && S.nudge.until > S.tick && S.nudge.kind === kind));
const avoids = (r, target) => intents(r).some(w => w.kind === 'avoid' && w.target === target);

// ---------- routine brain: principles, schedule, utility ----------
const cafeOpen = () => hourNow() >= 8 && hourNow() < 20.5;
const grocOpen = () => hourNow() >= 8 && hourNow() < 17.5;
function nextAt(minOfDay) { const mod = S.tick % 1440; let d = (minOfDay - mod + 1440) % 1440; if (d === 0) d = 1440; return S.tick + d; }
function decide(r) {
  const d = DEF[r.id], mod = S.tick % 1440, n = r.needs, h = mod / 60, j = d.job;
  if (mod >= d.bed || mod < d.wake) return setAct(r, 'sleep', { place: 'home', end: nextAt(d.wake) }, M('th.bed'));
  if (n.energy < 10) return setAct(r, 'sleep', { place: 'home', dur: 90, nap: 1 }, M('th.nap'));
  if (n.hunger < 30) return eat(r, M('th.hungry'));
  const extra = hasIntent(r, 'work') || (eff(r, 'ambitious') > 0.72 && (dayOfTick(S.tick) + r.id.length) % 2 === 0);
  const to = j.to + (extra && j.wage > 2 ? 2 : 0);
  if (h >= j.from && h < to) {
    if (n.hunger < 50 && h >= 11.5 && h < 13.5 && !r.day.lunch) { r.day.lunch = 1; return eat(r, M('th.lunch')); }
    const dayStart = S.tick - mod;
    return setAct(r, 'work', { place: j.place, end: Math.min(dayStart + to * 60, S.tick + (j.spots === 'round' ? 45 : 60)), extra: h >= j.to ? 1 : 0 }, h >= j.to ? M('th.extra') : M('th.work', { role: M('role.' + j.role) }));
  }
  if (n.hunger < 55) return eat(r, M('th.eat'));
  if (r.hint && !r.hint.used && r.hint.day === dayOfTick(S.tick)) { r.hint.used = true; if (tryAction(r, r.hint.action, M('th.planned'))) return true; }
  return freeChoice(r);
}
function eat(r, why) {
  const thr = eff(r, 'thrifty');
  if (cafeOpen() && r.coins >= 23 && !hasIntent(r, 'save') && !avoids(r, 'cafe') && rnd() < (1 - thr) * 0.7 + 0.08) return setAct(r, 'eat_cafe', { place: 'cafe', dur: 28 }, M('th.join', { a: why, b: M('th.cafeGood') }));
  if (r.food <= 0 && grocOpen() && r.coins >= 12 && !avoids(r, 'grocery')) return setAct(r, 'shop', { place: 'grocery', dur: 6 }, M('th.cupboard'));
  return setAct(r, 'eat_home', { place: 'home', dur: 22 }, M('th.join', { a: why, b: M('th.eatHome') }));
}
const relax = (r, place, why) => setAct(r, 'relax', { place, dur: 40 + Math.floor(rnd() * 30) }, why);
function seek(r, id, why) {
  const o = S.res[id], k = r.know[id]; let place = k && k.seenAt && S.tick - k.seenT < 600 ? k.seenAt : pickR(['cafe', 'grocery', 'park', 'school']);
  if (place === 'street' || place === 'home') place = 'cafe';
  const sp = canSee(r, o) ? nearTile(r, o) : null;
  return setAct(r, 'seek', { target: id, place, spot: sp || undefined, dur: 25 }, why);
}
function freeChoice(r) {
  const n = r.needs, U = v => Math.pow((100 - v) / 100, 2), h = hourNow();
  const soc = eff(r, 'social'), thr = eff(r, 'thrifty'), amb = eff(r, 'ambitious'), adv = eff(r, 'adventurous');
  const its = intents(r), opts = [], j = DEF[r.id].job;
  const add = (score, place, fn, why) => opts.push({ score, place, fn, why });
  add(U(n.fun) * 60 + 8, 'park', () => relax(r, 'park'), M('th.park'));
  add(U(n.fun) * 50 + 6 + (r.id === 'walt' ? 8 : 0), 'pond', () => relax(r, 'pond'), M('th.pond'));
  add(U(n.fun) * 55 + adv * 22 - 6, 'beach', () => relax(r, 'beach'), M('th.beach'));
  add(U(n.fun) * 35 + adv * 30 - 10, 'grove', () => relax(r, 'grove'), M('th.grove'));
  if (cafeOpen() && r.coins >= 13) add(U(n.social) * 70 + soc * 18 - thr * 22 + 4 - (hasIntent(r, 'save') ? 40 : 0), 'cafe', () => setAct(r, 'coffee', { place: 'cafe', dur: 30 }), M('th.coffee'));
  add(U(n.energy) * 55 + (h >= 20.5 ? 14 : 0), 'home', () => setAct(r, 'rest', { place: 'home', dur: 45 }), M('th.quiet'));
  if (r.food < 2 && grocOpen() && r.coins >= 12) add(34 + thr * 10, 'grocery', () => setAct(r, 'shop', { place: 'grocery', dur: 6 }), M('th.lowFood'));
  let best = null; for (const id in r.rel) { const q = r.rel[id], k = r.know[id]; if (q.warm >= 8 && k && S.tick - k.seenT < 360 && !avoids(r, id) && (!best || q.warm > r.rel[best].warm)) best = id; }
  if (best) add(U(n.social) * 60 + soc * 15 + 4, r.know[best].seenAt, () => seek(r, best), M('th.see', { who: N(best) }));
  if (j.wage > 2 && h >= j.to && h < 19) add(amb * 30 - 14 + (hasIntent(r, 'work') ? 45 : 0), j.place, () => setAct(r, 'work', { place: j.place, end: S.tick + 60, extra: 1 }), M('th.extraHour'));
  for (const w of its) {
    if (w.kind === 'befriend' && S.tick - (w.tried || -999) > 50) add(48, null, () => { w.tried = S.tick; return seek(r, w.target); }, M('th.wishSeek', { who: N(w.target) }));
    if (w.kind === 'visit') add(62, w.target, () => relax(r, w.target), M('th.wishVisit', { place: { pl: w.target } }));
    if (w.kind === 'buy' && (w.target === 'cafe' ? cafeOpen() && r.coins >= 13 : grocOpen() && r.coins >= 12)) add(58, w.target, () => w.target === 'cafe' ? setAct(r, 'coffee', { place: 'cafe', dur: 30 }) : setAct(r, 'shop', { place: 'grocery', dur: 6 }), M('th.wishBuy'));
  }
  for (const o of opts) {
    o.score += rnd() * 8;
    if (o.place && o.place !== 'home') { const s = (PLACES[o.place] || PLACES.park).spots[0]; o.score -= (Math.abs(s[0] - r.x) + Math.abs(s[1] - r.y)) * 0.4; if (h >= 20) o.score -= 12; }
    for (const w of its) if (w.kind === 'avoid') { if (o.place === w.target) o.score -= 100; const k = r.know[w.target]; if (k && k.seenAt === o.place && S.tick - k.seenT < 240) o.score -= 45; }
  }
  opts.sort((a, b) => b.score - a.score);
  for (const o of opts) { const ok = o.fn(); if (ok) { if (r.id === S.meId) pushThought(o.why, false); return true; } }
  return setAct(r, 'rest', { place: 'home', dur: 30 });
}
// one action from the fixed menu, checked again against the world before it starts
function tryAction(r, action, why) {
  if (!action || asleep(r) || r.conv) return false;
  const t = action.type, g = action.target, j = DEF[r.id].job;
  if (t === 'stay') return true;
  if (t === 'go_to' && PLACES[g]) { if (g === 'cafe' && cafeOpen() && r.coins >= 13) return setAct(r, 'coffee', { place: 'cafe', dur: 35 }, why); return relax(r, g, why); }
  if (t === 'talk_to' && S.res[g] && g !== r.id) return seek(r, g, why);
  if (t === 'eat_home') return setAct(r, 'eat_home', { place: 'home', dur: 22 }, why);
  if (t === 'eat_cafe') return cafeOpen() && r.coins >= 8 ? setAct(r, 'eat_cafe', { place: 'cafe', dur: 28 }, why) : false;
  if (t === 'buy_food') return grocOpen() && r.coins >= 12 ? setAct(r, 'shop', { place: 'grocery', dur: 6 }, why) : false;
  if (t === 'work') { const h = hourNow(); return h >= j.from - 1 && h < 20 ? setAct(r, 'work', { place: j.place, end: S.tick + 60, extra: h >= j.to ? 1 : 0 }, why) : false; }
  if (t === 'rest_home') return setAct(r, 'rest', { place: 'home', dur: 45 }, why);
  return false;
}

// ---------- perception: each resident on its own ----------
function perceive(r) {
  if (asleep(r) || r.inside) return;
  const me = r.id === S.meId, here = regionOf(r.x, r.y);
  for (const o of all()) {
    if (o === r || !canSee(r, o)) continue;
    const k = knowOf(r, o.id), place = regionOf(o.x, o.y), first = k.seenAt === null;
    const changed = k.seenAt !== place; k.seenAt = place; k.seenT = S.tick; k.doing = actMsg(o);
    if (first) addMem(r, M('mem.sawFirst', { who: nameV(r, o), at: { at: place } }), 2, 'saw', o.id);
    if (me && (first || (changed && S.tick - k.noteT > 40))) { k.noteT = S.tick; jr('saw', M('j.saw', { name: N(r.id), who: nameV(r, o), at: { at: place }, doing: k.doing })); }
  }
  for (const sd of S.seeds) if (sd.place === here && S.tick < sd.until && !r.facts[sd.id]) learnFact(r, sd, 0, null);
}

// ---------- conversations and gossip ----------
// Routine lines are messages, so a line already spoken can be shown in either language.
const timeHi = () => { const h = hourNow(); return M(h < 11 ? 'hi.morning' : h < 17 ? 'hi.day' : 'hi.evening'); };
const ticsOf = id => DEF[id].tics.map((s, i) => M('r.' + id + '.tic' + i));
function greetLine(sp, li, first, turn) {
  const hi = M('r.' + sp.id + '.hi');
  if (first) return M(turn === 0 ? 'say.meet0' : 'say.meet1', { hi, name: N(sp.id) });
  return turn === 0 ? M('say.hiName', { hi: timeHi(), name: N(li.id) }) : pickR([M('say.goodToSee', { hi, name: N(li.id) }), M('say.howDay', { hi: timeHi() }), M('say.hoping', { hi })]);
}
function smallTalk(sp) {
  const n = sp.needs, o = ticsOf(sp.id);
  if (n.hunger < 40) o.push(M('say.hungry'));
  if (n.energy < 35) o.push(M('say.tired'));
  o.push(M(hourNow() < 12 ? 'say.morning' : hourNow() < 18 ? 'say.afternoon' : 'say.evening'));
  return pickR(o);
}
function pickFact(sp, li) {
  if (rnd() > 0.55 + 0.4 * eff(sp, 'social')) return null;
  let best = null, bs = -1e9;
  for (const id in sp.facts) { const f = sp.facts[id]; if (f.told.includes(li.id) || f.about === li.id || f.from === li.id || S.tick - f.t > 2880) continue; const s = f.imp * 2 - f.depth - (S.tick - f.t) / 240; if (s > bs) { bs = s; best = id; } }
  return best;
}
function factLine(sp, f) {
  if (!f.m) { // a fact from an older save, kept as English text
    if (f.depth === 0) return f.about === sp.id ? `Guess what. ${cap1(f.text.replace(new RegExp('^' + escRe(sp.name) + ' '), 'I '))}.` : `I saw it myself: ${f.text}.`;
    return `Did you hear? ${f.from === 'visitor' ? 'A visitor' : f.from && S.res[f.from] ? S.res[f.from].name : 'Someone'} told me that ${f.text}.`;
  }
  if (f.depth === 0) return f.about === sp.id ? M('say.guess', { fact: { k: STR.en[f.m.k + '.me'] ? f.m.k + '.me' : f.m.k, v: f.m.v, cap: 1 } }) : M('say.sawIt', { fact: f.m });
  return M('say.didYouHear', { from: f.from === 'visitor' ? M('aVisitor') : f.from && S.res[f.from] ? N(f.from) : M('someone'), fact: f.m });
}
function meet(a, b) { // a learns who b is
  const k = knowOf(a, b.id); if (k.met) return; k.met = true;
  addMem(a, M('mem.met', { name: N(b.id), kind: M('r.' + b.id + '.kind') }), 5, 'did', b.id);
  if (a.id === S.meId) jr('met', M('j.met', { a: N(a.id), b: N(b.id), kind: M('r.' + b.id + '.kind') }), b.id);
}
function ignoreChance(b, a) { if (avoids(b, a.id)) return 1; return clamp(0.06 + (DEF[b.id].look.species === 'cat' ? 0.16 : 0) + (0.5 - DEF[b.id].pers.agree) * 0.2 - relOf(b, a.id).warm / 200, 0, 0.6); }
function tryStartTalks() {
  const order = all().slice().sort(() => rnd() - 0.5);
  for (const a of order) {
    if (a.conv || a.inside || asleep(a) || !a.act || a.act.type === 'sleep') continue;
    for (const b of order) {
      if (b === a || b.conv || b.inside || asleep(b) || (b.act && b.act.type === 'sleep')) continue;
      if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) > 2 || wallsBetween(a.x, a.y, b.x, b.y)) continue;
      if (avoids(a, b.id)) continue;
      const key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id, last = S.pair[key] != null ? S.pair[key] : -999;
      const forced = (a.act.type === 'seek' && a.act.target === b.id) || intents(a).some(w => w.kind === 'befriend' && w.target === b.id);
      if (S.tick - last < (forced ? 20 : 45)) continue;
      const first = !(a.know[b.id] && a.know[b.id].met);
      if (!forced && rnd() > 0.16 * (0.5 + eff(a, 'social')) * (first ? 2 : 1)) continue;
      S.pair[key] = S.tick;
      if (rnd() < ignoreChance(b, a)) {
        speak(a, greetLine(a, b, first, 0), 6, b); if (first) meet(b, a);
        relOf(a, b.id).warm -= 1; addMem(a, M('mem.noAnswer', { who: nameV(a, b) }), 3, 'did', b.id);
        if (a.id === S.meId) jr('did', M('j.helloNoAnswer', { name: N(a.id), who: nameV(a, b) }));
        if (b.id === S.meId) jr('did', M('j.choseNot', { name: N(b.id), who: nameV(b, a) }));
        break;
      }
      const c = { id: ++S.cseq, a: a.id, b: b.id, turn: 0, max: 3 + Math.floor(rnd() * 3), first };
      S.convs.push(c); a.conv = b.conv = c.id; a.path = []; b.path = [];
      if (first && !FF) for (const [x, y] of [[a, b], [b, a]]) if (x.brain.ai) aiMeet(x, y, c.id);
      break;
    }
  }
}
function convTick() {
  for (const c of S.convs.slice()) {
    const a = S.res[c.a], b = S.res[c.b], sp = c.turn % 2 === 0 ? a : b, li = sp === a ? b : a;
    let line, fid = null;
    if (sp.pendingSay && sp.pendingSay.conv === c.id) { line = sp.pendingSay.text; sp.pendingSay = null; }
    else if (c.turn < 2) line = greetLine(sp, li, c.first, c.turn);
    else { fid = pickFact(sp, li); line = fid ? factLine(sp, sp.facts[fid]) : smallTalk(sp); }
    if (c.turn < 2 && c.first) meet(li, sp);
    if (fid) sp.facts[fid].told.push(li.id);
    speak(sp, line, 6, li, fid ? sp.facts[fid] : null, fid);
    if (sp.id === S.meId) jr('did', M('j.line', { who: N(sp.id), line: Q(line, 140) }));
    c.turn++;
    if (c.turn >= c.max || a.needs.energy < 8 || b.needs.energy < 8) endConv(c);
  }
}
function endConv(c) {
  S.convs = S.convs.filter(x => x !== c);
  const a = S.res[c.a], b = S.res[c.b];
  for (const [x, y] of [[a, b], [b, a]]) {
    x.conv = null; meet(x, y);
    const q = relOf(x, y.id), was = isFriend(x, y.id);
    q.fam = clamp(q.fam + (c.first ? 12 : 7), 0, 100); q.warm = clamp(q.warm + 2 + DEF[y.id].pers.agree * 3, -100, 100);
    x.needs.social = clamp(x.needs.social + 18, 0, 100);
    addMem(x, M('mem.talked', { name: N(y.id), at: { at: regionOf(x.x, x.y) } }), 3, 'did', y.id);
    if (x.id === S.meId) jr('met', M('j.talked', { a: N(x.id), b: N(y.id), at: { at: regionOf(x.x, x.y) } }), y.id);
    if (!was && isFriend(x, y.id) && x.id < y.id) { const f = newFact(M('f.friends', { a: N(a.id), b: N(b.id) }), null, 5); learnFact(a, f, 0, null); learnFact(b, f, 0, null); }
    if (x.act && !x.act.arrived) x.path = findPath(x.x, x.y, x.act.spot[0], x.act.spot[1]) || [];
    if (x.act && x.act.type === 'seek' && x.act.target === y.id) x.act = null;
  }
  S.pair[a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id] = S.tick;
}

// ---------- wishes ----------
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findResident(low, notId) { // by English name, or by Chinese display name
  for (const id of IDS) {
    if (id === notId) continue; const nm = S.res[id].name.toLowerCase(), short = nm.replace(/^prof\.?\s*/, ''), zh = DEF[id].zh;
    if (new RegExp('(^|[^a-z])' + escRe(short) + '([^a-z]|$)').test(low) || low.includes(nm) || low.includes(zh) || low.includes(zh.replace(/教授$/, ''))) return id;
  }
  return null;
}
function findPlace(low) { for (const id of PLACE_IDS) if (PLACES[id].keys.some(k => low.includes(k))) return id; if (/\b(fish|fishing)\b/.test(low) || /钓鱼/.test(low)) return 'pond'; return null; }
function parseWish(text) { // keyword rules, in English and in Chinese
  const low = String(text).toLowerCase(), who = findResident(low, S.meId), place = findPlace(low), has = (en, zh) => en.test(low) || zh.test(low);
  if (has(/\b(steal|rob|hit|hurt|fight|kill|punch|attack|bully|break into)\b/, /偷|抢劫|抢走|抢钱|打人|打架|打他|打她|打它|伤害|杀|揍|攻击|欺负|闯进|闯入/)) return { kind: 'forbidden' };
  if (has(/\b(avoid|stay away|keep away|don'?t talk|do not talk|stop talking|ignore|keep (your|a) distance)\b/, /避开|躲开|躲着|远离|离.{1,8}远|别理|不要理|不理|(别|不要)(再)?(跟|和|同).{1,8}(说话|聊)|保持距离/) && (who || place)) return { kind: 'avoid', target: who || place };
  if (who && has(/\b(befriend|friends?|get to know|be nice|be kind|meet|talk|say hi|say hello|greet|chat|visit|find|see)\b/, /朋友|认识|友好|好一点|见见|见面|见个面|聊|说话|打招呼|问好|问候|拜访|找|看看|看望/)) return { kind: 'befriend', target: who, sub: has(/\b(befriend|friends?|get to know)\b/, /朋友|认识/) ? 'friend' : 'meet' };
  if (has(/\b(save|saving|savings|spend less|put (coins|money) aside)\b/, /存|攒|省钱|节省|少花|储蓄/)) { const m = low.match(/(\d{2,5})/); return { kind: 'save', amount: m ? +m[1] : 0 }; }
  if (has(/\b(buy|purchase|order|pick up|get (some|a|an|me))\b/, /买|订一|点一|带一|捎/)) return { kind: 'buy', target: has(/\b(coffee|cake|tea|meal|lunch|dinner)\b/, /咖啡|蛋糕|茶|饭|午餐|晚餐/) || place === 'cafe' ? 'cafe' : 'grocery' };
  if (place && has(/\b(visit|go|walk|see|explore|spend|stop by|swim|trip|sit|relax|fish|fishing)\b/, /去|逛|走|看|探索|玩|游泳|坐|放松|钓鱼|散步|待/)) return { kind: 'visit', target: place };
  if (has(/\b(work|job|shift|earn|overtime)\b/, /工作|上班|加班|打工|赚钱|挣钱|干活/)) return { kind: 'work' };
  if (place) return { kind: 'visit', target: place };
  return { kind: 'open' };
}
function wishWeight(r, p) {
  let conflict = 0;
  if (p.kind === 'forbidden') conflict = 3;
  if (p.kind === 'avoid' && S.res[p.target] && relOf(r, p.target).warm > 30) conflict = 1.6;
  if (p.kind === 'befriend' && relOf(r, p.target).warm < -10) conflict = 1.4;
  if (p.kind === 'work' && (eff(r, 'ambitious') < 0.35 || r.needs.energy < 20)) conflict = 1.2;
  if (p.kind === 'save' && eff(r, 'thrifty') < 0.3) conflict = 1.2;
  return 0.5 + 0.2 * DEF[r.id].pers.agree + 0.2 * S.bond - 0.4 * conflict;
}
function wishAnswer(r, p, yes) { // the routine brain's answer, as a message
  const T = p.target && S.res[p.target] ? N(p.target) : p.target ? { pl: p.target, cap: 1 } : '';
  if (!yes) return p.kind === 'forbidden' ? M('wa.no.forbidden') : p.kind === 'avoid' ? M('wa.no.avoid', { T }) : p.kind === 'befriend' ? M('wa.no.befriend', { T }) : p.kind === 'work' ? M('wa.no.work') : p.kind === 'save' ? M('wa.no.save') : M('wa.no.other');
  if (p.kind === 'befriend') return M(eff(r, 'social') < 0.5 ? 'wa.befriendShy' : 'wa.befriend', { T });
  if (p.kind === 'visit') return M('wa.visit', { T });
  if (p.kind === 'avoid') return M('wa.avoid', { T });
  if (p.kind === 'save') return M('wa.save', { n: p.amount });
  if (p.kind === 'work') return M('wa.work');
  if (p.kind === 'buy') return M('wa.buy');
  return M('wa.open');
}
function settleWish(w, p, yes, answer, thought) {
  const r = owner();
  if (p.kind === 'save' && !p.amount) p.amount = Math.ceil((r.coins + 60) / 10) * 10;
  const A = answer || wishAnswer(r, p, yes); // an AI answer is plain text and stays as written
  Object.assign(w, { kind: p.kind === 'forbidden' ? 'open' : p.kind, target: p.target || null, amount: p.amount || 0, sub: p.sub || null, status: yes ? 'accepted' : 'declined', answer: rv(A, 'en'), am: isM(A) ? A : null, since: S.tick, lastP: S.tick, p: 0, base: Math.floor(r.coins), extra0: S.extraWork || 0 });
  if (yes) { addMem(r, M('mem.wishYes', { text: w.text }), 8, 'wish'); jr('wish', M('j.wishYes', { name: N(r.id), text: w.text })); if (w.kind === 'save') learnFact(r, newFact(M('f.saving', { name: N(r.id), n: w.amount }), r.id, 3), 0, null); }
  else { addMem(r, M('mem.wishNo', { text: w.text }), 5, 'wish'); jr('wish', M('j.wishNo', { name: N(r.id), text: w.text })); }
  if (thought) pushThought(thought, true);
  uiDirty = true;
}
function considerWish(w) { // routine brain: keyword rules plus the weight formula
  const r = owner(), p = parseWish(w.text), yes = wishWeight(r, p) >= 0.25;
  settleWish(w, p, yes, null, null);
}
function addWish(text) {
  text = cutW(String(text || '').replace(/\s+/g, ' ').trim(), 120); // 120 letters, or 60 Chinese characters
  if (!text) return null;
  if (S.wishes.filter(w => ['new', 'considering', 'accepted'].includes(w.status)).length >= 3) return null;
  const w = { id: ++S.wseq, text, status: 'new', answer: '', kind: null, target: null, p: 0, note: '', t0: S.tick };
  S.wishes.unshift(w); S.wishes = S.wishes.slice(0, 8); uiDirty = true; return w;
}
function updateWishes() {
  const r = owner();
  for (const w of S.wishes) {
    if (w.status === 'new' && !asleep(r)) { w.status = 'considering'; if (FF || !aiUsable() || !r.brain.ai) considerWish(w); else aiWish(r, w); continue; }
    if (w.status !== 'accepted') continue;
    let p = w.p, done = false, nm = null;
    if (w.kind === 'befriend') { const q = relOf(r, w.target); if (w.sub === 'meet') { p = q.fam > 0 ? 1 : 0; done = q.fam > 0; } else { p = Math.min(1, q.fam / 40 * 0.8 + Math.max(0, q.warm) / 15 * 0.2); done = isFriend(r, w.target); } nm = q.fam ? M('wn.sees', { name: N(r.id), who: N(w.target), rel: M(relKey(q)) }) : M('wn.notTalked', { name: N(r.id), who: N(w.target) }); }
    else if (w.kind === 'save') { p = clamp((r.coins - w.base) / Math.max(1, w.amount - w.base), 0, 1); done = r.coins >= w.amount; nm = M('wn.coins', { a: Math.floor(r.coins), b: w.amount }); }
    else if (w.kind === 'visit') { done = !!(r.act && r.act.arrived && r.act.place === w.target && r.act.type !== 'work'); p = done ? 1 : 0; nm = done ? null : M('wn.waitFree'); }
    else if (w.kind === 'avoid') { p = clamp((S.tick - w.since) / 1440, 0, 1); done = p >= 1; nm = M('wn.distance'); }
    else if (w.kind === 'work') { p = clamp(((S.extraWork || 0) - w.extra0) / 120, 0, 1); done = p >= 1; nm = M('wn.work', { n: Math.floor(p * 120) }); }
    else if (w.kind === 'buy') { done = !!(S.lastBuy && S.lastBuy.t > w.since && (w.target === 'cafe' ? S.lastBuy.what !== 'food' : S.lastBuy.what === 'food')); p = done ? 1 : 0; nm = done ? null : M('wn.waitShop'); }
    else nm = M('wn.open', { name: N(r.id) });
    const note = nm ? rv(nm, 'en') : '';
    if (p > w.p + 0.001) w.lastP = S.tick;
    if (Math.abs(p - w.p) > 0.004 || note !== w.note) uiDirty = true;
    w.p = p; w.note = note; w.nm = nm;
    if (done) { w.status = 'done'; w.p = 1; S.bond = clamp(S.bond + 0.06, 0, 1); addMem(r, M('mem.wishDone', { text: w.text }), 7, 'wish'); jr('wish', M('j.wishDone', { text: w.text })); }
    else if (S.tick - w.lastP > (w.kind === 'open' ? 2880 : w.kind === 'save' ? 8640 : 4320)) { w.status = 'let go'; w.am = M('wa.letGo'); w.answer = rv(w.am, 'en'); addMem(r, M('mem.wishLetGo', { text: w.text }), 4, 'wish'); jr('wish', M('j.wishLetGo', { name: N(r.id), text: w.text })); }
  }
}

// ---------- whisper and talk (routine answers; the AI brain may answer instead) ----------
function routineWhisper(r, text) { // returns a message
  const p = parseWish(text), low = text.toLowerCase();
  if (p.kind === 'forbidden') return M('w.no');
  if (/how are you|how do you feel|are you ok|你好吗|你还好吗|你(今天|最近|现在)?(过得|感觉)?怎么样|你感觉/.test(low)) return M('w.feel', { mood: M('mood.' + moodKey(r)), more: M(r.needs.hunger < 40 ? 'w.bitHungry' : r.needs.energy < 40 ? 'w.bitTired' : 'w.fine') });
  if (/what are you doing|what.?s up|where are you|在干嘛|在干什么|在做什么|在忙什么|你在哪/.test(low)) return M('w.doing', { act: actMsg(r) });
  if (/who.*(know|met|friend)|认识谁|认识了谁|认识哪些|哪些朋友|什么朋友/.test(low)) { const m = IDS.filter(id => r.know[id] && r.know[id].met); return m.length ? M('w.know', { list: { list: m.map(N) } }) : M('w.knowNone'); }
  if (p.kind !== 'open') {
    if (wishWeight(r, p) - 0.05 < 0.25) return wishAnswer(r, p, false);
    if (p.kind === 'save' && !p.amount) p.amount = Math.ceil((r.coins + 40) / 10) * 10;
    S.nudge = { kind: p.kind, target: p.target || null, amount: p.amount || 0, until: S.tick + 180, tried: -999, nudge: 1 };
    return p.kind === 'visit' ? M('w.visit', { place: { pl: p.target, cap: 1 } }) : p.kind === 'befriend' ? M('w.befriend', { who: N(p.target) }) : p.kind === 'avoid' ? M('w.avoid') : M('w.ok');
  }
  return pickR([M('w.hear'), M('w.think'), M('w.thanks')]);
}
function routineTalkReply(o, text) { // returns a message, or null when the resident ignores the visitor
  const low = text.toLowerCase(), d = DEF[o.id], me = owner();
  if (o.conv || rnd() < clamp(0.1 + (d.look.species === 'cat' ? 0.2 : 0) + (o.act && o.act.type === 'work' ? 0.08 : 0) - d.pers.agree * 0.1, 0, 0.6)) return null;
  const who = findResident(low, o.id);
  if ((/\bwhere\b/.test(low) || /哪里|哪儿|在哪/.test(low)) && who) { const k = o.know[who]; return k && k.seenAt ? M('tk.lastSaw', { who: k.met ? N(who) : M('tk.someoneLike'), at: { at: k.seenAt }, time: { tm: k.seenT } }) : M('tk.notSeen'); }
  if (/\b(news|heard|gossip|what.?s new|happening)\b/.test(low) || /新闻|消息|八卦|新鲜事|听说|有什么事/.test(low)) { let best = null; for (const id in o.facts) { const f = o.facts[id]; if (f.about !== o.id && (!best || f.imp * 2 - f.depth > best.imp * 2 - best.depth)) best = f; } return best ? factLine(o, best) : M('tk.quiet'); }
  if (/how are you|how.?s it going|how do you do|你好吗|你还好吗|最近怎么样|过得怎么样/.test(low)) return M('tk.mood', { mood: { k: 'mood.' + moodKey(o), cap: 1 } });
  if (who === me.id || low.includes(me.name.toLowerCase()) || low.includes(dispName(me.id, 'zh').toLowerCase())) { const q = o.rel[me.id]; return q && q.fam > 0 ? M('tk.aboutKnown', { name: N(me.id), more: M(q.warm > 10 ? 'tk.like' : 'tk.talkedLittle') }) : M('tk.aboutUnknown', { name: N(me.id) }); }
  if (/\b(hi|hello|hey|good (morning|evening|afternoon))\b/.test(low) || /你好|您好|嗨|哈喽|早上好|下午好|晚上好|早安/.test(low)) return M('tk.hi', { hi: M('r.' + o.id + '.hi'), name: N(me.id) });
  if (/[?？]$/.test(text.trim())) return pickR([M('tk.q1'), M('tk.q2'), M('tk.q3')]);
  return pickR([...ticsOf(o.id), M('tk.isThatSo'), M('tk.iSee')]);
}
function talkTargets() {
  const me = owner(); if (asleep(me) || me.inside) return [];
  return all().filter(o => o !== me && !o.inside && !asleep(o) && distRes(me, o) <= talkRange(me));
}
const talkLeft = id => { const st = (S.talkStamps[id] || []).filter(t => S.tick - t < 60); S.talkStamps[id] = st; return CFG.talkCap - st.length; };
