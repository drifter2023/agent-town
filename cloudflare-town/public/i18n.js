// English / Simplified Chinese / Japanese translations for Agent Town (Kamakura live viewer).
// Client-only, read-only: translates UI chrome, map places, roles, moods, weather, events, activities, trains,
// Auto-Director captions, and the "While you were away" catch-up card without touching the simulation.
const TownI18n = (() => {
'use strict';

const LANGS = ['en', 'zh', 'ja'];
const HTML_LANG = { en: 'en', zh: 'zh-CN', ja: 'ja' };
const BTN_LABEL = { en: '文A EN', zh: '文A 中文', ja: '文A 日本語' };
const LANG_NAME = { en: 'English', zh: '中文', ja: '日本語' };
const FONT_URL = {
  zh: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap',
  ja: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700&display=swap',
};
const STORE_KEY = 'atlive-lang';

const UI = {
  en: {
    'app.title': '{town} · Agent Town',
    'app.loading': 'Opening the town…',
    'app.noTown': 'There is no town called “{slug}”.',
    'app.loadErr': 'The town could not be opened: {msg}. Reload the page to try again.',
    'app.watch': 'Watch for me',
    'app.watchTitle': 'Auto-Director: automatically follow lively moments in town',
    'app.grid': 'Grid',
    'app.style.cartoon': 'Cartoon',
    'app.style.clean': 'Clean',
    'app.style.pixel': '8-bit',
    'app.styleAria': 'Drawing style',
    'app.langTitle': 'Switch language (EN / 中文 / 日本語)',
    'app.langAria': 'Language: {name}. Click to switch.',
    'app.awayTitle': 'While you were away',
    'app.awayDismiss': 'Dismiss',
    'app.awayCloser': 'Who grew closer:',
    'app.until': 'until {t}',
    'app.eventOff': '{name} called off, rain',
    'app.eventAt': '{name} at {place}',
    'app.eventNext': '{t}: {name} at {place}',
    'app.inside': '{name} is inside: {act}',
    'app.keepingDry': '{mood}, keeping dry',
    'app.homeOf': '{names}\'s home',
    'app.and': ' and ',
    'app.emptyLot': 'Empty lot',
    'app.hours': '{from} to {to}',
    'app.need.hunger': 'Food',
    'app.need.energy': 'Energy',
    'app.need.social': 'Company',
    'app.need.fun': 'Fun',
    'app.fact.where': 'Where',
    'app.fact.home': 'Home',
    'app.fact.works': 'Works at',
    'app.fact.coins': 'Coins',
    'app.fact.heard': 'Last heard',
    'app.fact.none': 'Nothing yet',
    'app.dir.event': '{name} at {place} · {n} residents',
    'app.dir.aiTalk': '{a} & {b} chatting (AI){where}',
    'app.dir.talk': '{a} & {b} talking{where}',
    'app.dir.at': ' at {place}',
    'app.dir.trainStop': '{train} stopped at {station}',
    'app.dir.trainArr': '{train} arriving at {station}',
    'app.dir.res': '{name} · {act}',
    'app.dir.night': 'Quiet night at {place}',
    'app.tr.enoden': 'Enoden train',
    'app.tr.jr': 'JR Yokosuka Line train',
    'app.tr.local': '2-car local',
    'app.tr.express': '4-car express',
    'app.tr.cat': 'Transport',
    'app.tr.stopped': 'Stopped at {station}',
    'app.tr.arriving': 'Arriving at {station} · bound for {dest}',
    'app.tr.bound': 'Bound for {dest}',
    'app.tr.next': 'Next stop: {station}',
    'app.tr.sched': 'In service 5:00 AM – 12:00 AM · every {n} min',
    'app.tier.Acquaintance': 'Acquaintance',
    'app.tier.Friend': 'Friend',
    'app.tier.Close friend': 'Close friend',
    'app.tierPl.Friend': 'Friends',
    'app.tierPl.Close friend': 'Close friends',
  },
  zh: {
    'app.title': '{town} · 代理小镇',
    'app.loading': '正在打开小镇…',
    'app.noTown': '没有名为“{slug}”的小镇。',
    'app.loadErr': '无法打开小镇：{msg}。请刷新页面重试。',
    'app.watch': '自动导览',
    'app.watchTitle': '自动导览：自动跟随镇上热闹的瞬间',
    'app.grid': '网格',
    'app.style.cartoon': '卡通',
    'app.style.clean': '简洁',
    'app.style.pixel': '8位像素',
    'app.styleAria': '画风',
    'app.langTitle': '切换语言（EN / 中文 / 日本語）',
    'app.langAria': '当前语言：{name}，点击切换。',
    'app.awayTitle': '你离开的这段时间',
    'app.awayDismiss': '关闭',
    'app.awayCloser': '关系更近了：',
    'app.until': '持续到 {t}',
    'app.eventOff': '{name}因雨取消',
    'app.eventAt': '{place} · {name}',
    'app.eventNext': '{t}：{place} · {name}',
    'app.inside': '{name}在室内：{act}',
    'app.keepingDry': '{mood}，正在躲雨',
    'app.homeOf': '{names}的家',
    'app.and': '和',
    'app.emptyLot': '空地',
    'app.hours': '{from} 至 {to}',
    'app.need.hunger': '饱食',
    'app.need.energy': '精力',
    'app.need.social': '社交',
    'app.need.fun': '心情',
    'app.fact.where': '地点',
    'app.fact.home': '住处',
    'app.fact.works': '工作地',
    'app.fact.coins': '金币',
    'app.fact.heard': '最近听说',
    'app.fact.none': '还没有',
    'app.dir.event': '{place}的{name} · {n}位居民',
    'app.dir.aiTalk': '{a}与{b}正在聊天（AI）{where}',
    'app.dir.talk': '{a}与{b}正在交谈{where}',
    'app.dir.at': ' · {place}',
    'app.dir.trainStop': '{train}停靠在{station}',
    'app.dir.trainArr': '{train}即将到达{station}',
    'app.dir.res': '{name} · {act}',
    'app.dir.night': '{place}的静谧夜晚',
    'app.tr.enoden': '江之电列车',
    'app.tr.jr': 'JR横须贺线列车',
    'app.tr.local': '2节编组区间车',
    'app.tr.express': '4节编组快车',
    'app.tr.cat': '交通',
    'app.tr.stopped': '停靠在{station}',
    'app.tr.arriving': '即将进站：{station} · 开往{dest}',
    'app.tr.bound': '开往{dest}',
    'app.tr.next': '下一站：{station}',
    'app.tr.sched': '运营时间 5:00 – 24:00 · 每{n}分钟一班',
    'app.tier.Acquaintance': '点头之交',
    'app.tier.Friend': '朋友',
    'app.tier.Close friend': '好友',
    'app.tierPl.Friend': '朋友',
    'app.tierPl.Close friend': '挚友',
  },
  ja: {
    'app.title': '{town} · エージェントタウン',
    'app.loading': '街を開いています…',
    'app.noTown': '「{slug}」という街は見つかりません。',
    'app.loadErr': '街を開けませんでした：{msg}。ページを再読み込みしてください。',
    'app.watch': 'おまかせ観覧',
    'app.watchTitle': 'オートディレクター：街のにぎやかな瞬間を自動で追いかけます',
    'app.grid': 'グリッド',
    'app.style.cartoon': 'カートゥーン',
    'app.style.clean': 'クリーン',
    'app.style.pixel': '8ビット',
    'app.styleAria': '描画スタイル',
    'app.langTitle': '言語を切替（EN / 中文 / 日本語）',
    'app.langAria': '言語：{name}（クリックで切替）',
    'app.awayTitle': '留守中の出来事',
    'app.awayDismiss': '閉じる',
    'app.awayCloser': '仲が深まった住民：',
    'app.until': '{t}まで',
    'app.eventOff': '{name}（雨天中止）',
    'app.eventAt': '{place}：{name}',
    'app.eventNext': '{t}〜 {place}：{name}',
    'app.inside': '{name}は室内：{act}',
    'app.keepingDry': '{mood}・雨宿り中',
    'app.homeOf': '{names}の家',
    'app.and': 'と',
    'app.emptyLot': '空き地',
    'app.hours': '{from}〜{to}',
    'app.need.hunger': '空腹',
    'app.need.energy': '体力',
    'app.need.social': '交流',
    'app.need.fun': '楽しさ',
    'app.fact.where': '現在地',
    'app.fact.home': '自宅',
    'app.fact.works': '職場',
    'app.fact.coins': '所持金',
    'app.fact.heard': '最近聞いた話',
    'app.fact.none': 'まだありません',
    'app.dir.event': '{place}の{name}・住民{n}人',
    'app.dir.aiTalk': '{a}と{b}が会話中（AI）{where}',
    'app.dir.talk': '{a}と{b}が会話中{where}',
    'app.dir.at': '（{place}）',
    'app.dir.trainStop': '{train}が{station}に停車中',
    'app.dir.trainArr': '{train}が{station}に到着中',
    'app.dir.res': '{name}・{act}',
    'app.dir.night': '{place}の静かな夜',
    'app.tr.enoden': '江ノ電',
    'app.tr.jr': 'JR横須賀線',
    'app.tr.local': '2両編成・普通',
    'app.tr.express': '4両編成・快速',
    'app.tr.cat': '交通',
    'app.tr.stopped': '{station}に停車中',
    'app.tr.arriving': '{station}に到着中・{dest}行き',
    'app.tr.bound': '{dest}行き',
    'app.tr.next': '次の停車駅：{station}',
    'app.tr.sched': '運行時間 5:00〜24:00・{n}分間隔',
    'app.tier.Acquaintance': '知り合い',
    'app.tier.Friend': '友だち',
    'app.tier.Close friend': '親友',
    'app.tierPl.Friend': '友だち',
    'app.tierPl.Close friend': '親友',
  },
};

// All Kamakura zones, regions, streets, destinations & terrain types: [zh, ja]
const PLACES = {
  'Kamakura': ['镰仓', '鎌倉'],
  'Enoshima': ['江之岛', '江ノ島'],
  'Zushi': ['逗子', '逗子'],
  'Tokyo': ['东京', '東京'],
  'Tsurugaoka Hachimangu': ['鹤冈八幡宫', '鶴岡八幡宮'],
  'Jufukuji Temple': ['寿福寺', '寿福寺'],
  'Genjiyama Park': ['源氏山公园', '源氏山公園'],
  'Sasuke Inari Shrine': ['佐助稻荷神社', '佐助稲荷神社'],
  'Kamakura Lake Park': ['镰仓湖公园', '鎌倉湖公園'],
  'Tenen Campground': ['天园露营地', '天園キャンプ場'],
  'Sasuke Hillside Homes': ['佐助山坡住宅', '佐助の山手住宅'],
  'Ogigayatsu Homes': ['扇谷住宅区', '扇ガ谷住宅'],
  'Kamakura City Hall': ['镰仓市役所', '鎌倉市役所'],
  'Kamakura Library': ['镰仓图书馆', '鎌倉図書館'],
  'Komachi-dori Shops': ['小町通商店街', '小町通り'],
  'Yukinoshita Cafés': ['雪之下咖啡街', '雪ノ下カフェ通り'],
  'Nikaido Garden Homes': ['二阶堂花园住宅', '二階堂ガーデン住宅'],
  'Jomyoji Tea Garden': ['净妙寺茶园', '浄妙寺茶園'],
  'Hokokuji Bamboo Temple': ['报国寺竹林', '報国寺（竹の寺）'],
  'Great Buddha of Kamakura': ['镰仓大佛', '鎌倉大仏'],
  'Onari Elementary School': ['御成小学', '御成小学校'],
  'Onari-dori Cafés': ['御成通咖啡街', '御成通りカフェ'],
  'Kamakura Station': ['镰仓站', '鎌倉駅'],
  'Station Square Shops': ['站前广场商店', '駅前商店街'],
  'Wakamiya Oji Shops': ['若宫大路商店', '若宮大路商店街'],
  'Omachi Old Town': ['大町老街', '大町の古街'],
  'Nameri Riverside Homes': ['滑川河畔住宅', '滑川沿い住宅'],
  'Myohonji Temple': ['妙本寺', '妙本寺'],
  'Hase-dera Temple': ['长谷寺', '長谷寺'],
  'Hase Garden Houses': ['长谷花园住宅', '長谷ガーデン住宅'],
  'Kamakura Central Hospital': ['镰仓中央医院', '鎌倉中央病院'],
  'Wadazuka Row Houses': ['和田冢联排住宅', '和田塚長屋'],
  'Yuigahama Market': ['由比滨市场', '由比ヶ浜マーケット'],
  'Police Station': ['警察署', '警察署'],
  'Post Office': ['邮局', '郵便局'],
  'Fire Station': ['消防署', '消防署'],
  'Omachi Apartments': ['大町公寓', '大町アパート'],
  'East Ridge Cottages': ['东岭小屋', '東尾根コテージ'],
  'Riverside Lot': ['河畔空地', '川沿いの空き地'],
  'Zaimokuza Rice Fields': ['材木座稻田', '材木座の田園'],
  'Inamuragasaki Cape Houses': ['稻村崎海角住宅', '稲村ヶ崎の住宅'],
  'Cape Lot West': ['海角西空地', '岬の空き地（西）'],
  'Cape Lot East': ['海角东空地', '岬の空き地（東）'],
  'Hase Station': ['长谷站', '長谷駅'],
  'Hase Lot': ['长谷空地', '長谷の空き地'],
  'Yuigahama Cottages': ['由比滨小屋', '由比ヶ浜コテージ'],
  'Yuigahama Station': ['由比滨站', '由比ヶ浜駅'],
  'Town Green Lot': ['小镇绿地', '町の緑地'],
  'Yuigahama Beach Park': ['由比滨海滨公园', '由比ヶ浜海浜公園'],
  'Bayview Apartments': ['海湾公寓', 'ベイビューアパート'],
  'Yuigahama Beach Hotel': ['由比滨海滨酒店', '由比ヶ浜ビーチホテル'],
  'Surf Street': ['冲浪街', 'サーフ通り'],
  'Zaimokuza Seaside Villas': ['材木座海滨别墅', '材木座シーサイドヴィラ'],
  'Komyoji Temple': ['光明寺', '光明寺'],
  'South Beach Houses': ['南海滩住宅', '南ビーチ住宅'],
  'Harbor Boatyard': ['港口船厂', '港の造船所'],
  'Harbor Fish Market': ['海港鱼市', '漁港マーケット'],
  'Zaimokuza Harbor': ['材木座港', '材木座港'],
  'Yuigahama Beach': ['由比滨海滩', '由比ヶ浜'],
  'Zaimokuza Beach': ['材木座海滩', '材木座海岸'],
  'Benten Island': ['弁天岛', '弁天島'],
  'Mt. Fuji': ['富士山', '富士山'],
  'Kamakura Alps': ['镰仓阿尔卑斯山', '鎌倉アルプス'],
  'Kamakura Lake': ['镰仓湖', '鎌倉湖'],
  'Yuigahama Bay': ['由比滨湾', '由比ヶ浜湾'],
  'Nameri River': ['滑川', '滑川'],
  'Inamuragasaki Cape': ['稻村崎', '稲村ヶ崎'],
  'Zaimokuza Woods': ['材木座树林', '材木座の森'],
  'Kinubari Hills': ['衣张山', '衣張山'],
  'Sasuke Hills': ['佐助丘陵', '佐助の丘'],
  'Wakamiya-ōji': ['若宫大路', '若宮大路'],
  'Yuigahama-dori': ['由比滨通', '由比ヶ浜通り'],
  'Route 134': ['134号国道', '国道134号'],
  'Enoden Line': ['江之电', '江ノ電'],
  'JR Yokosuka Line': ['JR横须贺线', 'JR横須賀線'],
  'Meadow': ['草地', '草地'],
  'Rocky slopes': ['岩坡', '岩場'],
  'Pond': ['池塘', '池'],
  'Beach': ['海滩', '砂浜'],
  'Dunes': ['沙丘', '砂丘'],
  'Woods': ['树林', '森'],
  'Fields': ['田野', '田畑'],
  'Garden': ['花园', '庭園'],
  'Street': ['街道', '通り'],
  'Railway': ['铁路', '線路'],
  'Footpath': ['步道', '小道'],
  'Open ground': ['空地', '空き地'],
  'Empty lot': ['空地', '空き地'],
};

const ROLES = {
  'baker': ['面包师', 'パン職人'],
  'mail carrier': ['邮递员', '郵便配達員'],
  'shop clerk': ['店员', '店員'],
  'grocer': ['蔬果商', '八百屋'],
  'barista': ['咖啡师', 'バリスタ'],
  'teacher': ['教师', '先生'],
  'nurse': ['护士', '看護師'],
  'student': ['学生', '生徒'],
  'fisher': ['渔夫', '漁師'],
  'gardener': ['园丁', '庭師'],
};

const SPECIES = {
  'Human': ['人类', '人間'],
  'Shiba dog': ['柴犬', '柴犬'],
  'Cat': ['猫', 'ネコ'],
  'Red panda': ['小熊猫', 'レッサーパンダ'],
  'Owl': ['猫头鹰', 'フクロウ'],
  'Hamster': ['仓鼠', 'ハムスター'],
  'Rabbit': ['兔子', 'ウサギ'],
};

const MOODS = {
  'Content': ['惬意', '穏やか'],
  'Cheerful': ['开心', 'ご機嫌'],
  'Focused': ['专注', '集中'],
  'Tired': ['疲倦', 'お疲れ'],
  'Hungry': ['饥饿', 'お腹ぺこぺこ'],
  'Lonely': ['孤单', 'さみしい'],
  'Inspired': ['灵感满满', 'ひらめき'],
};

const WEATHER_LBL = {
  'Sunny': ['晴朗', '晴れ'],
  'Clear night': ['晴夜', '快晴の夜'],
  'Sea breeze': ['海风', '海風'],
  'Overcast': ['多云', 'くもり'],
  'Light rain': ['小雨', '小雨'],
  'Sakura drift': ['樱花飘落', '桜吹雪'],
};

const EVENTS = {
  'Morning fish auction': ['早市鱼拍', '朝の魚せり'],
  'Archery at the shrine': ['神社流镝马', '鶴岡八幡宮の流鏑馬'],
  'Matcha in the bamboo': ['竹林抹茶会', '竹林の抹茶会'],
  'Lantern evening': ['提灯之夜', '提灯ナイト'],
  'Story hour': ['故事时光', 'おはなし会'],
  'Beach clean-up': ['海滩净滩活动', 'ビーチクリーン'],
  'Tea tasting': ['新茶品鉴会', '新茶の試飲会'],
  'Windsurf race': ['帆板比赛', 'ウインドサーフィン大会'],
  'Fireworks over the bay': ['海湾烟花', '由比ヶ浜の花火'],
  'Bon dance': ['盂兰盆舞', '盆踊り'],
};

const TASKS = {
  'Kneading the morning dough': ['揉晨间面团', '朝のパン生地をこね中'],
  'Baking melon pan': ['烤菠萝包', 'メロンパンを焼いています'],
  'Filling the bread shelves': ['摆满面包架', 'パンを棚に並べています'],
  'Serving fresh bread': ['供应新鲜面包', '焼きたてパンを販売中'],
  'Sorting the mail': ['分拣信件', '郵便物を仕分け中'],
  'Delivering letters': ['派送信件', '手紙を配達中'],
  'Delivering parcels': ['派送包裹', '小包を配達中'],
  'Minding the craft shop': ['看守工艺品店', '工芸品店の店番中'],
  'Wrapping a souvenir': ['包装伴手礼', 'お土産を包装中'],
  'Dusting the shelves': ['擦拭货架', '棚の掃除中'],
  'Napping behind the till': ['在收银台后打盹', 'レジの裏でうたた寝中'],
  'Stacking Kamakura vegetables': ['码放镰仓蔬菜', '鎌倉野菜を陳列中'],
  'Weighing tomatoes': ['称重番茄', 'トマトを計量中'],
  'Calling out the specials': ['吆喝今日特价', '本日のおすすめを案内中'],
  'Counting the till': ['清点收银台', 'レジの精算中'],
  'Pulling espresso': ['萃取浓缩咖啡', 'エスプレッソを抽出中'],
  'Pouring a leaf into a latte': ['做拿铁拉花', 'ラテアートを描いています'],
  'Wiping down the counter': ['擦拭吧台', 'カウンターを拭き掃除中'],
  'Roasting a new blend': ['烘焙新拼配豆', '新しいブレンドを焙煎中'],
  'Teaching arithmetic': ['教算术课', '算数を教えています'],
  'Reading a story to the class': ['给全班读故事', 'クラスで読み聞かせ中'],
  'Marking homework': ['批改作业', '宿題を丸つけ中'],
  'Teaching the history of Kamakura': ['讲授镰仓历史', '鎌倉の歴史を授業中'],
  'Checking on the patients': ['巡视病人', '患者さんの様子を確認中'],
  'Changing a bandage': ['更换绷带', '包帯を交換中'],
  'Updating the charts': ['更新病历', 'カルテを記入中'],
  'Handing out medicine': ['分发药品', '薬を配っています'],
  'Learning arithmetic': ['学习算术', '算数を勉強中'],
  'Drawing in the back row': ['在后排画画', '後ろの席でお絵かき中'],
  'Playing at recess': ['课间玩耍', '休み時間に遊んでいます'],
  'Practising kanji': ['练习汉字', '漢字を練習中'],
  'Fishing off the pier': ['在码头钓鱼', '桟橋で釣り中'],
  'Casting a line': ['抛竿钓鱼', '釣り糸を垂らしています'],
  'Mending nets': ['修补渔网', '漁網を修理中'],
  'Selling the catch': ['售卖渔获', 'とれたての魚を販売中'],
  'Raking the gravel': ['耙理砂砾庭院', '枯山水の砂紋を整え中'],
  'Pruning the azaleas': ['修剪杜鹃花', 'ツツジを剪定中'],
  'Watering the moss': ['给青苔浇水', '苔に水やり中'],
  'Trimming the tea bushes': ['修剪茶树', '茶の木を手入れ中'],
};

const idxOf = lang => (lang === 'zh' ? 0 : lang === 'ja' ? 1 : -1);
const pick2 = (table, lang, s) => {
  const i = idxOf(lang);
  if (i < 0 || !s) return s;
  const hit = table[s];
  return hit ? hit[i] : s;
};

function normLang(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (s.startsWith('ja')) return 'ja';
  if (s.startsWith('zh')) return 'zh';
  if (s.startsWith('en')) return 'en';
  return null;
}

function detect(store, navLang, search) {
  try {
    const raw = search != null ? search : (typeof location !== 'undefined' ? location.search : '');
    const m = String(raw || '').match(/(?:^|[?&])lang=([a-z-]+)/i);
    const fromUrl = normLang(m && m[1]);
    if (fromUrl) return fromUrl;
  } catch {}
  try {
    const s = store || (typeof localStorage !== 'undefined' ? localStorage : null);
    const saved = s && normLang(s.getItem(STORE_KEY));
    if (saved) return saved;
  } catch {}
  const nav = navLang != null ? navLang : (typeof navigator !== 'undefined' ? navigator.language : 'en');
  return normLang(nav) || 'en';
}

function save(lang, store) {
  try {
    const s = store || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (s && LANGS.includes(lang)) s.setItem(STORE_KEY, lang);
  } catch {}
}

function next(lang) {
  const i = LANGS.indexOf(lang);
  return LANGS[(i + 1) % LANGS.length];
}

function t(lang, key, vars) {
  const l = LANGS.includes(lang) ? lang : 'en';
  const ob = typeof OBSERVER_STR !== 'undefined' ? OBSERVER_STR : null;
  let str = (UI[l] && UI[l][key]) || (ob && ob[l] && ob[l][key]) || (UI.en && UI.en[key]) || (ob && ob.en && ob.en[key]) || key;
  if (vars) str = String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return str;
}

const place = (lang, name) => pick2(PLACES, lang, name);
const role = (lang, name) => pick2(ROLES, lang, name);
const species = (lang, name) => pick2(SPECIES, lang, name);
const mood = (lang, name) => pick2(MOODS, lang, name);
const weatherLabel = (lang, name) => pick2(WEATHER_LBL, lang, name);
const eventName = (lang, name) => pick2(EVENTS, lang, name);
const tier = (lang, name) => t(lang, 'app.tier.' + name) || name;

function time(lang, tick) {
  const m = ((Math.floor(tick) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  if (lang === 'ja') return `${h}:${mm}`;
  const h12 = ((h + 11) % 12) + 1;
  if (lang === 'zh') return `${h < 12 ? '上午' : '下午'}${h12}:${mm}`;
  return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

function clockText(lang, day, tick) {
  const tm = time(lang, tick);
  if (lang === 'zh') return `第${day}天 ${tm}`;
  if (lang === 'ja') return `${day}日目 ${tm}`;
  return `Day ${day}, ${tm}`;
}

function activity(lang, act) {
  if (lang === 'en' || !act) return act || '';
  const i = idxOf(lang);
  let m;
  if ((m = act.match(/^Talking with (.+)$/))) return i === 0 ? `正在和${m[1]}聊天` : `${m[1]}とおしゃべり中`;
  if ((m = act.match(/^Walking to (.+)$/))) return i === 0 ? `正前往${place(lang, m[1])}` : `${place(lang, m[1])}へ向かっています`;
  if ((m = act.match(/^Visiting (.+)$/))) return i === 0 ? `正在逛${place(lang, m[1])}` : `${place(lang, m[1])}を訪れています`;
  if ((m = act.match(/^Sleeping at (.+)$/))) return i === 0 ? `正在${place(lang, m[1])}睡觉` : `${place(lang, m[1])}で就寝中`;
  if ((m = act.match(/^Resting at (.+)$/))) return i === 0 ? `正在${place(lang, m[1])}休息` : `${place(lang, m[1])}で休憩中`;
  if ((m = act.match(/^Waking up at (.+)$/))) return i === 0 ? `刚在${place(lang, m[1])}醒来` : `${place(lang, m[1])}で起床中`;
  if ((m = act.match(/^Finishing up at (.+)$/))) return i === 0 ? `正在${place(lang, m[1])}收尾工作` : `${place(lang, m[1])}で仕事を片付け中`;
  if ((m = act.match(/^Sheltering from the rain at (.+)$/))) return i === 0 ? `在${place(lang, m[1])}躲雨` : `${place(lang, m[1])}で雨宿り中`;
  if ((m = act.match(/^Looking for another place near (.+)$/))) return i === 0 ? `在${place(lang, m[1])}附近找别的地方` : `${place(lang, m[1])}の近くで別の場所を探し中`;
  if ((m = act.match(/^Enjoying the (.+) at (.+)$/))) {
    const ev = Object.keys(EVENTS).find(k => k.toLowerCase() === m[1].toLowerCase());
    const evTr = ev ? eventName(lang, ev) : m[1];
    return i === 0 ? `在${place(lang, m[2])}参加${evTr}` : `${place(lang, m[2])}で${evTr}を満喫中`;
  }
  if (act === 'Looking around') return i === 0 ? '四处看看' : '辺りを見回しています';
  if ((m = act.match(/^(.+) at (.+)$/)) && TASKS[m[1]]) {
    const taskTr = TASKS[m[1]][i], plTr = place(lang, m[2]);
    return i === 0 ? `在${plTr}${taskTr}` : `${plTr}で${taskTr}`;
  }
  return act;
}

function journal(lang, text) {
  if (lang === 'en' || !text) return text || '';
  const i = idxOf(lang);
  let m;
  if ((m = text.match(/^Morning breaks over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}迎来了清晨。` : `${place(lang, m[1])}に朝が訪れました。`;
  if ((m = text.match(/^The streetlights are on in (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}的街灯亮了起来。` : `${place(lang, m[1])}の街灯が灯りました。`;
  if ((m = text.match(/^The sky clears over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}的天空放晴了。` : `${place(lang, m[1])}の空が晴れました。`;
  if ((m = text.match(/^Clouds gather over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}上空云层聚集。` : `${place(lang, m[1])}に雲が広がってきました。`;
  if (text === 'A sea breeze comes in from Yuigahama Bay.') return i === 0 ? '海风从由比滨湾吹来。' : '由比ヶ浜湾から海風が吹いてきました。';
  if (text === 'A light rain starts to fall.') return i === 0 ? '下起了小雨。' : '小雨が降り始めました。';
  if (text === 'Cherry petals drift through the streets.') return i === 0 ? '樱花花瓣飘过街道。' : '桜の花びらが街に舞っています。';
  if ((m = text.match(/^(.+) and (.+) are now close friends\.$/))) return i === 0 ? `${m[1]}和${m[2]}成为了挚友。` : `${m[1]}と${m[2]}は親友になりました。`;
  if ((m = text.match(/^(.+) and (.+) are now friends\.$/))) return i === 0 ? `${m[1]}和${m[2]}成为了朋友。` : `${m[1]}と${m[2]}は友だちになりました。`;
  if ((m = text.match(/^(.+) went to bed at (.+)\.$/))) return i === 0 ? `${m[1]}在${place(lang, m[2])}入睡了。` : `${m[1]}は${place(lang, m[2])}で眠りにつきました。`;
  if ((m = text.match(/^(.+) went to bed\.$/))) return i === 0 ? `${m[1]}睡觉了。` : `${m[1]}は眠りにつきました。`;
  if ((m = text.match(/^(.+) woke up\.$/))) return i === 0 ? `${m[1]}醒来了。` : `${m[1]}は目を覚ましました。`;
  if ((m = text.match(/^(.+) came home to (.+)\.$/))) return i === 0 ? `${m[1]}回到了${place(lang, m[2])}。` : `${m[1]}は${place(lang, m[2])}へ帰宅しました。`;
  if ((m = text.match(/^(.+) ate at home\.$/))) return i === 0 ? `${m[1]}在家吃了饭。` : `${m[1]}は家で食事をしました。`;
  if ((m = text.match(/^(.+) had a bite to eat at (.+) for (\d+) coins\.$/))) return i === 0 ? `${m[1]}在${place(lang, m[2])}吃了点东西（花了${m[3]}金币）。` : `${m[1]}は${place(lang, m[2])}で食事をしました（${m[3]}コイン）。`;
  if ((m = text.match(/^(.+) bought a little something at (.+)\.$/))) return i === 0 ? `${m[1]}在${place(lang, m[2])}买了点小东西。` : `${m[1]}は${place(lang, m[2])}でちょっとした買い物をしました。`;
  if ((m = text.match(/^(.+) is visiting (.+)\.$/))) return i === 0 ? `${m[1]}来到了${place(lang, m[2])}。` : `${m[1]}は${place(lang, m[2])}を訪れています。`;
  if ((m = text.match(/^(.+) finished work at (.+)\.$/))) return i === 0 ? `${m[1]}结束了在${place(lang, m[2])}的工作。` : `${m[1]}は${place(lang, m[2])}での仕事を終えました。`;
  if ((m = text.match(/^(.+) is waiting out the rain at (.+)\.$/))) return i === 0 ? `${m[1]}在${place(lang, m[2])}躲雨。` : `${m[1]}は${place(lang, m[2])}で雨宿りしています。`;
  if ((m = text.match(/^(.+) found (.+) closed\.$/))) return i === 0 ? `${m[1]}发现${place(lang, m[2])}关门了。` : `${m[1]}は${place(lang, m[2])}が閉まっているのに気づきました。`;
  if ((m = text.match(/^(.+) joined the (.+) at (.+)\.$/))) {
    const ev = Object.keys(EVENTS).find(k => k.toLowerCase() === m[2].toLowerCase());
    const evTr = ev ? eventName(lang, ev) : m[2];
    return i === 0 ? `${m[1]}参加了${place(lang, m[3])}的${evTr}。` : `${m[1]}は${place(lang, m[3])}の${evTr}に参加しました。`;
  }
  if ((m = text.match(/^(.+) is (.+) at (.+)\.$/))) {
    const taskCap = m[2].charAt(0).toUpperCase() + m[2].slice(1);
    if (TASKS[taskCap]) return i === 0 ? `${m[1]}正在${place(lang, m[3])}${TASKS[taskCap][0]}。` : `${m[1]}は${place(lang, m[3])}で${TASKS[taskCap][1]}。`;
  }
  return text;
}

const loadedFonts = new Set();
function ensureFont(lang) {
  if (typeof document === 'undefined' || !FONT_URL[lang] || loadedFonts.has(lang)) return;
  loadedFonts.add(lang);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_URL[lang];
  document.head.appendChild(link);
}

return {
  LANGS, HTML_LANG, BTN_LABEL, LANG_NAME, STORE_KEY, UI, PLACES,
  detect, save, next, t, place, role, species, mood, weatherLabel, eventName, tier, time, clockText, activity, journal, ensureFont,
};
})();
if (typeof window !== 'undefined') window.TownI18n = TownI18n;
