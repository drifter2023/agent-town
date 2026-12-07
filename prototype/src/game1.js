
// =====================================================================
// Agent Town prototype v2: world, senses, routine brain, AI brain, owner layer
// =====================================================================
const W = World, COLS = W.COLS, ROWS = W.ROWS;
const CFG = { realMsPerMin: 12500, aiHourCap: 8, aiRealMinCap: 6, autoGapMs: 15000, aiTimeoutMs: 15000, colorMs: 15 * 60000, pingMs: 10 * 60000, talkCap: 6, walk: 9 };
const KEY = 'agent-town-proto-v2';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clip = (s, n) => { s = String(s || ''); return wlen(s) > n ? cutW(s, n - 1).trimEnd() + '…' : s; }; // lengths count a Chinese character as two letters
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const pad2 = n => String(n).padStart(2, '0');
function fmtTime(m, lang) { m = ((Math.floor(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return t(h < 12 ? 'time.am' : 'time.pm', { h: ((h + 11) % 12) + 1, mm: pad2(mm) }, lang); }
const dayOfTick = t => Math.floor(t / 1440) + 1;
const stamp = (tk, lang) => t('time.stamp', { day: dayOfTick(tk), time: fmtTime(tk, lang) }, lang);

// ---------- map (backed by the 240x168 generated World) ----------
const solid = [], opaque = [], TILE_COST = new Float32Array(COLS * ROWS);
const HOMES = {
  h1: { spots: [[101, 105], [100, 105], [102, 105]], lab: [101, 103.5, 48] }, // Mei's house lot (99,102)
  h2: { spots: [[101, 111], [100, 111], [102, 111]], lab: [101, 109.5, 48] }, // Tom's house lot (99,108)
  h3: { spots: [[99, 83], [100, 83], [98, 83]], lab: [100, 81.5, 96], apt: 1 }, // Maple Apartments (87,69)
  h4: { spots: [[106, 89], [105, 89], [107, 89]], lab: [106, 87.5, 48] }, // Old Town Houses near School (87,87)
  h5: { spots: [[94, 104], [93, 104], [95, 104]], lab: [94, 102.5, 48] }, // Garden Houses — Walt (87,102)
  h6: { spots: [[97, 113], [96, 113], [98, 113]], lab: [97, 111.5, 48] }, // Garden Houses — Hana (87,102)
  h7: { spots: [[114, 122], [115, 122], [113, 122]], lab: [115, 120.5, 48] }, // South Houses — Mochi (111,120)
};
function buildMap() {
  const WATER_K = new Set(['water', 'lake', 'shallow', 'deep']);
  const FAST_K = new Set(['sidewalk', 'crosswalk', 'crosswalk-y', 'plaza', 'gravel', 'boardwalk', 'bridge', 'bridge-y', 'walk', 'dirt']);
  const ROAD_K = new Set(['road-x', 'road-y', 'junction', 'manhole', 'farmland', 'wheat', 'dune', 'desert', 'rock', 'rockp', 'snow']);
  const RAIL_K = new Set(['rail-x', 'xing']);
  const BLOCK_NAT = new Set(['tree-round', 'tree-pine', 'tree-snowpine', 'tree-blossom', 'tree-maple', 'palm', 'bush', 'hedge', 'cactus', 'rock', 'bamboo']);
  const PASS_PROP = new Set(['streetlight', 'hydrant', 'cone', 'signpost', 'sandwich']);
  const PASS_CUS = new Set(['kite', 'windsock']);
  const PASS_ZK = new Set(['stepping-stones', 'flag-plaza', 'street-arch', 'flower-arch', 'school-gate', 'recovery-garden', 'garden', 'basketball-court', 'sandbox', 'sunflowers', 'corn', 'pumpkins', 'survey-stakes', 'trail-sign', 'crossing-gate', 'picket-fence']);
  for (let y = 0; y < ROWS; y++) {
    solid[y] = new Uint8Array(COLS);
    opaque[y] = new Uint8Array(COLS);
    for (let x = 0; x < COLS; x++) {
      const idx = y * COLS + x, k = W.KN[W.G[idx]];
      solid[y][x] = WATER_K.has(k) ? 1 : 0;
      TILE_COST[idx] = FAST_K.has(k) ? 1.0 : RAIL_K.has(k) ? 2.2 : ROAD_K.has(k) ? 1.55 : 1.35;
    }
  }
  const mark = (arr, x, y, w, h) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++)
      if (i >= 0 && j >= 0 && i < COLS && j < ROWS) arr[j][i] = 1;
  };
  for (const o of W.OBJ) {
    if (o.t === 'r' || o.t === 'a') continue;
    if (o.t === 'b') { mark(solid, o.x, o.y, o.w, o.h); mark(opaque, o.x, o.y, o.w, o.h); }
    else if (o.t === 'n') { if (BLOCK_NAT.has(o.k)) mark(solid, o.x, o.y, o.w, o.h); }
    else if (o.t === 'p') { if (!PASS_PROP.has(o.k)) mark(solid, o.x, o.y, o.w, o.h); }
    else if (o.t === 'c') { if (!PASS_CUS.has(o.f)) mark(solid, o.x, o.y, o.w, o.h); }
    else if (o.t === 'z') { if (!PASS_ZK.has(o.id)) mark(solid, o.x, o.y, o.w, o.h); }
  }
}
buildMap();
const walkable = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && !solid[y][x];

// name and label are the English words the AI sees; the player sees t('pl.*'), t('lab.*') and t('at.*')
const PLACES = {
  cafe: { name: 'Downtown Café', label: 'Downtown Café', keys: ['cafe', 'café', 'coffee shop', 'coffee', '咖啡馆', '咖啡店', '咖啡厅'], spots: [[129, 89], [130, 89], [132, 89], [129, 90], [130, 90], [131, 90]], lab: [131, 88, 68] },
  grocery: { name: 'Downtown Market', label: 'Downtown Market', keys: ['grocery', 'supermarket', 'shop', 'store', '杂货店', '超市', '商店', '小卖部'], spots: [[117, 89], [118, 89], [119, 89], [116, 89], [120, 89], [117, 90]], lab: [118.5, 88, 72] },
  school: { name: 'the school', label: 'School', keys: ['school', '学校'], spots: [[112, 72], [113, 72], [114, 72], [111, 72], [113, 73], [114, 73]], lab: [113.5, 71, 86] },
  clinic: { name: 'the clinic', label: 'Clinic', keys: ['clinic', 'doctor', 'nurse', 'hospital', '诊所', '医院', '医生', '护士'], spots: [[148, 104], [147, 104], [150, 104], [148, 105], [149, 105]], lab: [149, 103, 68] },
  park: { name: 'Central Park', label: 'Central Park', keys: ['central park', 'park', 'swing', 'playground', 'fountain', '中央公园', '公园', '秋千', '游乐场', '喷泉'], spots: [[121, 103], [121, 104], [121, 105], [114, 109], [128, 109], [121, 114], [121, 115], [122, 113]], lab: [121, 104, 34] },
  pond: { name: 'Central Park Pond', label: 'Park Pond', keys: ['pond', 'park pond', '池塘', '水塘'], spots: [[118, 106], [121, 106], [124, 106], [117, 107], [126, 108], [116, 109], [127, 109], [118, 112]], lab: [121, 109, 10] },
  beach: { name: 'Sunny Beach', label: 'Sunny Beach', keys: ['sunny beach', 'beach', 'sea', 'seaside', 'ocean', 'shore', '阳光海滩', '海滩', '海边', '沙滩', '大海', '看海'], spots: [[201, 78], [202, 81], [206, 83], [204, 86], [206, 88], [207, 90], [205, 93], [204, 96]], lab: [204, 86, 12] },
  grove: { name: 'Lakeside Grove', label: 'Lakeside Grove', keys: ['lakeside grove', 'whisper woods', 'grove', 'forest', 'woods', '湖畔树林', '小树林', '树林', '森林'], spots: [[89, 39], [97, 41], [88, 44], [97, 46], [92, 49], [98, 51], [96, 36]], lab: [93, 44, 52] },
  townhall: { name: 'Town Hall', label: 'Town Hall', keys: ['town hall', 'townhall', 'city hall', '市政厅', '镇公所'], spots: [[138, 90], [139, 90], [137, 90], [140, 90], [138, 91], [139, 91]], lab: [139.5, 89, 86] },
  post: { name: 'the Post Office', label: 'Post Office', keys: ['post office', 'post', 'mail', '邮局', '邮政'], spots: [[146, 89], [147, 89], [145, 89], [146, 90], [147, 90]], lab: [147, 88, 66] },
  bakery: { name: 'Downtown Bakery', label: 'Bakery', keys: ['downtown bakery', 'bakery', 'bread', 'pastry', '面包店', '烘焙店', '面包房'], spots: [[124, 89], [125, 89], [123, 89], [126, 89], [125, 90]], lab: [125, 88, 68] },
  library: { name: 'the Library', label: 'Library', keys: ['library', 'books', 'bookshop', 'read', '图书馆', '书店'], spots: [[126, 72], [127, 72], [128, 72], [125, 72], [127, 73], [128, 73]], lab: [127.5, 71, 80] },
  market: { name: 'Market Square', label: 'Market Square', keys: ['market square', 'square', 'plaza', 'stalls', '集市广场', '市场广场', '集市', '广场'], spots: [[138, 104], [139, 104], [141, 104], [142, 104], [144, 104], [140, 104]], lab: [141, 108, 22] },
  harbor: { name: 'the Harbor', label: 'Harbor', keys: ['harbor', 'harbour', 'port', 'pier', 'dock', 'lighthouse', '港口', '码头', '灯塔'], spots: [[203, 105], [206, 108], [203, 110], [206, 111], [209, 112], [209, 115], [216, 108]], lab: [205, 111, 44] },
  station: { name: 'the Train Station', label: 'Train Station', keys: ['train station', 'station', 'train', 'railway', '火车站', '车站', '铁路'], spots: [[142, 147], [143, 147], [144, 147], [145, 147], [141, 138], [144, 138]], lab: [144, 145, 72] },
  sports: { name: 'the Sports Field', label: 'Sports Field', keys: ['sports field', 'sports', 'stadium', 'pitch', 'football', 'soccer', 'track', '运动场', '足球场', '球场', '操场'], spots: [[87, 122], [88, 122], [89, 122], [90, 120], [91, 120], [94, 120]], lab: [97, 127, 22] },
  lakeside: { name: 'Lakeside Park', label: 'Lakeside Park', keys: ['lakeside park', 'mirror lake', 'lakeside', 'lake', 'jetty', '湖畔公园', '镜湖', '湖边', '湖'], spots: [[126, 57], [126, 58], [126, 59], [115, 61], [118, 61], [120, 61], [112, 61]], lab: [121, 61, 24] },
};
const PLACE_IDS = Object.keys(PLACES);
const PLACE_KEYS = PLACE_IDS.flatMap(id => PLACES[id].keys.map(k => [k, id])).sort((a, b) => b[0].length - a[0].length);
const WORKSPOTS = {
  cafe: [[130, 89], [129, 89], [131, 90]],
  grocery: [[117, 89], [118, 89], [119, 89]],
  school: [[112, 72], [113, 72]],
  student: [[114, 72], [113, 73]],
  clinic: [[148, 104], [147, 104]],
  pond: [[117, 107], [118, 106], [116, 109]],
  park: [[121, 104], [121, 113], [114, 109]],
  round: [[146, 89], [138, 90], [130, 90], [118, 90], [106, 99], [121, 102], [139, 104], [148, 104]],
};
const ZONE_REGION = {
  'Market Square': 'market', 'School': 'school', 'Clinic': 'clinic', 'Town Hall': 'townhall', 'Post Office': 'post',
  'Library': 'library', 'Harbor': 'harbor', 'Train Station': 'station', 'Sports Field': 'sports', 'Lakeside Park': 'lakeside',
  'Maple Apartments': 'maple_apts', 'Old Town Houses': 'old_town', 'Garden Houses': 'garden_houses', 'House lot': 'home',
  'Bayview Apartments': 'bayview', 'South Houses': 'south_houses', 'Harbor Row Houses': 'harbor_row', 'Seaside Villas': 'seaside_villas',
  'Farm Village': 'farm_village', 'Harbor Street Shops': 'harbor_shops', 'Office Block': 'office_block', 'Station Shops': 'station_shops',
  'Lakeview College': 'college', 'Hospital': 'hospital', 'Police': 'police', 'Fire Station': 'fire_station', 'Bus Depot': 'bus_depot',
  'Solar Field': 'solar_field', 'Wind Farm': 'wind_farm', 'Water Works': 'water_works', 'Waste and Recycling': 'recycling',
  'Airfield': 'airfield', 'Campground': 'campground', 'Cemetery': 'cemetery', 'Workshops': 'workshops', 'Factory': 'factory',
};
function regionOf(x, y) {
  x = clamp(Math.floor(x), 0, COLS - 1); y = clamp(Math.floor(y), 0, ROWS - 1);
  const idx = y * COLS + x, zi = W.ZN[idx];
  if (zi >= 0) {
    const lbl = W.zones[zi].label;
    if (lbl === 'Downtown Shops') {
      if (x >= 128 && y <= 92) return 'cafe';
      if (x >= 123 && x <= 126 && y <= 92) return 'bakery';
      if (x >= 116 && x <= 120 && y <= 92) return 'grocery';
      return 'downtown';
    }
    if (lbl === 'Central Park') {
      return ((x - 121) / 5.5) ** 2 + ((y - 109) / 3.8) ** 2 <= 1.25 ? 'pond' : 'park';
    }
    return ZONE_REGION[lbl] || 'town';
  }
  const r = W.REG[idx];
  if (r === 16 || r === 18) return 'street';
  if (r === 5) return 'beach';
  if (r >= 7 && r <= 10) return 'grove';
  if (r === 2) return 'lakeside';
  if (r === 3) return 'river';
  if (r === 1) return 'mountains';
  if (r === 6) return 'desert';
  if (r === 15) return 'oasis';
  if (r === 11 || r === 12) return 'farmland';
  if (r === 13 || r === 14) return 'hills';
  if (r === 17) return 'station';
  return 'town';
}
const knownRegion = id => (STR.en['pl.' + id] ? id : 'town');
const regionName = (id, lang) => t('pl.' + knownRegion(id), null, lang);
const atText = (id, lang) => t('at.' + knownRegion(id), null, lang);

// ---------- residents ----------
const DEFS = [
  { id: 'mei', name: 'Mei', starter: 1, look: { species: 'human', skin: 'Warm', hair: 'Bun', hairColor: 'Black', outfit: 'Apron', color: 'Coral', acc: 'None' }, kind: 'a human baker', species: 'Human', desc: 'a woman in a coral apron',
    bio: 'Warm, thrifty and a little shy. Bakes for the cafe in the mornings and dreams of a bakery of her own.', voice: 'gentle and a little shy', hi: 'Oh, hello.', tics: ['The first loaves came out well today.', 'I keep counting my coins. Old habit.'],
    pers: { social: .45, thrifty: .8, ambitious: .7, adventurous: .3, agree: .75 }, home: 'h1', job: { place: 'cafe', spots: 'cafe', role: 'baker', from: 7, to: 14, wage: 11 }, wake: 360, bed: 1320 },
  { id: 'biscuit', name: 'Biscuit', starter: 1, look: { species: 'dog', fur: 'Cream', pattern: 'Patch', outfit: 'T-shirt', color: 'Navy', acc: 'Cap' }, kind: 'a shiba dog who carries the mail', species: 'Shiba dog', desc: 'a small dog in a navy mail cap',
    bio: 'Cheerful, nosy and always on the move. Carries the mail around town and hears everything.', voice: 'bouncy and eager', hi: 'Hi hi hi!', tics: ['I smelled fresh bread three streets away!', 'So many letters today. I love letters.'],
    pers: { social: .9, thrifty: .3, ambitious: .4, adventurous: .8, agree: .8 }, home: 'h3', job: { place: 'post', spots: 'round', role: 'mail carrier', from: 8, to: 14, wage: 9 }, wake: 350, bed: 1300, hear: 14 },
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
const homeSpots = d => HOMES[d.home].spots;

// ---------- state ----------
let S = null, FF = false, uiDirty = true;
function rnd() { let t = (S.rng = (S.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pickR = a => a[Math.floor(rnd() * a.length)];
function freshState(meId, name) {
  const s = { v: 2, map: 'world240', rng: 20261111, tick: 360, t: 360, meId, res: {}, convs: [], cseq: 0, pair: {}, wishes: [], wseq: 0, journal: [], jseq: 0, thoughts: [], diary: [], whisperLog: [], talkLog: [], talkStamps: {},
    sliders: null, speed: 10, aiOn: true, zoom: 0.85, rings: false, fseq: 0, seeds: [], ai: { hour: -1, count: 0 }, bond: 0.5, nudge: null, today: { did: [], met: [], acts: [], coins0: 0 }, savedAt: 0 };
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
const OTHER_PLACE = { park: 'beach', beach: 'pond', pond: 'lakeside', cafe: 'bakery', grocery: 'market', grove: 'park', townhall: 'library', post: 'townhall', bakery: 'cafe', library: 'school', market: 'grocery', harbor: 'beach', station: 'harbor', sports: 'park', lakeside: 'pond' };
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

// ---------- geometry: weighted A* paths (Int32Array), sight, hearing ----------
const PF_N = COLS * ROWS;
const pfPrev = new Int32Array(PF_N), pfSeen = new Int32Array(PF_N), pfClosed = new Int32Array(PF_N);
const pfG = new Float32Array(PF_N), pfHeapN = new Int32Array(PF_N), pfHeapF = new Float32Array(PF_N);
let pfStamp = 0;
function findPath(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  if (!walkable(tx, ty)) return null;
  if (++pfStamp > 1e9) { pfSeen.fill(0); pfClosed.fill(0); pfStamp = 1; }
  const st = pfStamp, start = sy * COLS + sx, goal = ty * COLS + tx;
  pfSeen[start] = st; pfPrev[start] = start; pfG[start] = 0;
  let hs = 1; pfHeapN[0] = start; pfHeapF[0] = Math.abs(tx - sx) + Math.abs(ty - sy);
  while (hs > 0) {
    const k = pfHeapN[0];
    hs--;
    if (hs > 0) {
      const ln = pfHeapN[hs], lf = pfHeapF[hs];
      let i = 0;
      while (true) {
        let l = (i << 1) + 1, r = l + 1, sm = i;
        if (l < hs && pfHeapF[l] < lf) sm = l;
        if (r < hs && pfHeapF[r] < (sm === i ? lf : pfHeapF[l])) sm = r;
        if (sm === i) break;
        pfHeapN[i] = pfHeapN[sm]; pfHeapF[i] = pfHeapF[sm]; i = sm;
      }
      pfHeapN[i] = ln; pfHeapF[i] = lf;
    }
    if (pfClosed[k] === st) continue;
    pfClosed[k] = st;
    if (k === goal) {
      const out = []; let c = k;
      while (c !== start) { out.push([c % COLS, (c / COLS) | 0]); c = pfPrev[c]; }
      out.reverse(); return out;
    }
    const x = k % COLS, y = (k / COLS) | 0, gk = pfG[k];
    for (let d = 0; d < 4; d++) {
      const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || solid[ny][nx]) continue;
      const nk = ny * COLS + nx;
      if (pfClosed[nk] === st) continue;
      const ng = gk + TILE_COST[nk];
      if (pfSeen[nk] !== st || ng < pfG[nk]) {
        pfSeen[nk] = st; pfPrev[nk] = k; pfG[nk] = ng;
        const nf = ng + Math.abs(tx - nx) + Math.abs(ty - ny);
        let i = hs++;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (pfHeapF[p] <= nf) break;
          pfHeapN[i] = pfHeapN[p]; pfHeapF[i] = pfHeapF[p]; i = p;
        }
        pfHeapN[i] = nk; pfHeapF[i] = nf;
      }
    }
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
  const o = S.res[id], k = r.know[id]; let place = k && k.seenAt && S.tick - k.seenT < 600 ? k.seenAt : pickR(['cafe', 'grocery', 'park', 'school', 'market']);
  if (!PLACES[place]) place = 'cafe';
  const sp = canSee(r, o) ? nearTile(r, o) : null;
  return setAct(r, 'seek', { target: id, place, spot: sp || undefined, dur: 25 }, why);
}
function freeChoice(r) {
  const n = r.needs, U = v => Math.pow((100 - v) / 100, 2), h = hourNow();
  const soc = eff(r, 'social'), thr = eff(r, 'thrifty'), amb = eff(r, 'ambitious'), adv = eff(r, 'adventurous');
  const its = intents(r), opts = [], j = DEF[r.id].job;
  const add = (score, place, fn, why) => opts.push({ score, place, fn, why });
  add(U(n.fun) * 60 + 10, 'park', () => relax(r, 'park'), M('th.park'));
  add(U(n.fun) * 50 + 6 + (r.id === 'walt' ? 10 : 0), 'pond', () => relax(r, 'pond'), M('th.pond'));
  add(U(n.fun) * 55 + adv * 24 - 2, 'beach', () => relax(r, 'beach'), M('th.beach'));
  add(U(n.fun) * 40 + adv * 28 - 4 + (h >= 18 && h < 21.5 ? 8 * adv : 0), 'grove', () => relax(r, 'grove'), M('th.grove'));
  add(U(n.fun) * 46 + adv * 18, 'lakeside', () => relax(r, 'lakeside'), M('th.lakeside'));
  add(U(n.fun) * 42 + adv * 20 + (r.id === 'walt' ? 8 : 0), 'harbor', () => relax(r, 'harbor'), M('th.harbor'));
  add(U(n.fun) * 44 + soc * 14, 'market', () => relax(r, 'market'), M('th.market'));
  add(U(n.fun) * 38 + (1 - soc) * 14 + (r.id === 'hoot' ? 12 : 0), 'library', () => relax(r, 'library'), M('th.library'));
  add(U(n.fun) * 36 + (r.id === 'mei' ? 10 : 0), 'bakery', () => relax(r, 'bakery'), M('th.bakery'));
  add(U(n.fun) * 38 + adv * 14 + (r.id === 'nibbles' ? 10 : 0), 'sports', () => relax(r, 'sports'), M('th.sports'));
  add(U(n.fun) * 30 + soc * 10, 'townhall', () => relax(r, 'townhall'), M('th.townhall'));
  add(U(n.fun) * 30 + adv * 14, 'station', () => relax(r, 'station'), M('th.station'));
  if (cafeOpen() && r.coins >= 13) add(U(n.social) * 70 + soc * 18 - thr * 22 + 5 - (hasIntent(r, 'save') ? 40 : 0), 'cafe', () => setAct(r, 'coffee', { place: 'cafe', dur: 30 }), M('th.coffee'));
  add(U(n.energy) * 34 - 9 + (h >= 20.5 ? 10 : 0), 'home', () => setAct(r, 'rest', { place: 'home', dur: 45 }), M('th.quiet'));
  if (r.food < 2 && grocOpen() && r.coins >= 12) add(34 + thr * 10, 'grocery', () => setAct(r, 'shop', { place: 'grocery', dur: 6 }), M('th.lowFood'));
  let best = null; for (const id in r.rel) { const q = r.rel[id], k = r.know[id]; if (q.warm >= 8 && k && S.tick - k.seenT < 360 && !avoids(r, id) && (!best || q.warm > r.rel[best].warm)) best = id; }
  if (best) add(U(n.social) * 60 + soc * 15 + 6, r.know[best].seenAt, () => seek(r, best), M('th.see', { who: N(best) }));
  if (j.wage > 2 && h >= j.to && h < 19) add(amb * 30 - 14 + (hasIntent(r, 'work') ? 45 : 0), j.place, () => setAct(r, 'work', { place: j.place, end: S.tick + 60, extra: 1 }), M('th.extraHour'));
  for (const w of its) {
    if (w.kind === 'befriend' && S.tick - (w.tried || -999) > 50) add(48, null, () => { w.tried = S.tick; return seek(r, w.target); }, M('th.wishSeek', { who: N(w.target) }));
    if (w.kind === 'visit') add(62, w.target, () => relax(r, w.target), M('th.wishVisit', { place: { pl: w.target } }));
    if (w.kind === 'buy' && (w.target === 'cafe' ? cafeOpen() && r.coins >= 13 : grocOpen() && r.coins >= 12)) add(58, w.target, () => w.target === 'cafe' ? setAct(r, 'coffee', { place: 'cafe', dur: 30 }) : setAct(r, 'shop', { place: 'grocery', dur: 6 }), M('th.wishBuy'));
  }
  for (const o of opts) {
    o.score += rnd() * 8;
    if (o.place && o.place !== 'home') { const s = (PLACES[o.place] || PLACES.park).spots[0]; o.score -= Math.min(18, (Math.abs(s[0] - r.x) + Math.abs(s[1] - r.y)) * 0.08); if (h >= 20) o.score -= 6; }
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
function findPlace(low) { for (const [k, id] of PLACE_KEYS) if (low.includes(k)) return id; if (/\b(fish|fishing)\b/.test(low) || /钓鱼/.test(low)) return 'pond'; return null; }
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
