// English / Simplified Chinese / Japanese translations for Agent Town (Kamakura live viewer).
// Client-only, read-only: translates UI chrome, map places, roles, moods, weather, events, activities, trains,
// Auto-Director captions, and the "While you were away" catch-up card without touching the simulation.
const TownI18n = (() => {
'use strict';

const LANGS = ['en', 'ja', 'zh'];
const HTML_LANG = { en: 'en', ja: 'ja', zh: 'zh-CN' };
const BTN_LABEL = { en: 'EN', ja: '日本語', zh: '中文' };
const LANG_NAME = { en: 'English', ja: '日本語', zh: '中文' };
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
    'app.langTitle': 'Switch language (EN / 日本語 / 中文)',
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
    'app.langTitle': '切换语言（EN / 日本語 / 中文）',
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
    'app.langTitle': '言語を切替（EN / 日本語 / 中文）',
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
  'an empty lot': ['空地', '空き地'],
  'home': ['家', '自宅'],
  'Kamakura (Station – Yuigahama)': ['镰仓（车站—由比滨）', '鎌倉（鎌倉駅〜由比ヶ浜）'],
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
  'Cloudy night': ['多云之夜', '曇りの夜'],
  'Light rain': ['小雨', '小雨'],
  'Sakura drift': ['樱花飘落', '桜吹雪'],
};

const WEATHER_SUM = {
  'sunny': ['晴朗', '晴れ'],
  'sea breeze': ['海风', '海風'],
  'overcast': ['多云', 'くもり'],
  'light rain': ['小雨', '小雨'],
  'sakura drift': ['樱花飘落', '桜吹雪'],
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

const EVENT_TEXT = {
  'The morning fish auction opens at the Harbor Fish Market.': ['海港鱼市的早市鱼拍开场了。', '漁港マーケットで朝の魚せりが始まりました。'],
  'Riders practise yabusame archery at Tsurugaoka Hachimangu.': ['骑手们在鹤冈八幡宫演练流镝马射箭。', '鶴岡八幡宮で流鏑馬の稽古が始まりました。'],
  'Hokokuji serves matcha in the bamboo grove this afternoon.': ['今天下午报国寺在竹林中奉上抹茶。', '今日の午後、報国寺の竹林で抹茶が振る舞われています。'],
  'Lantern evening begins on Komachi-dori.': ['小町通的提灯之夜开始了。', '小町通りで提灯ナイトが始まりました。'],
  'Story hour starts at the Kamakura Library.': ['镰仓图书馆的故事时光开始了。', '鎌倉図書館でおはなし会が始まりました。'],
  'Neighbours meet for a clean-up on Yuigahama Beach.': ['街坊们在由比滨海滩集合开展净滩活动。', '住民たちが由比ヶ浜でビーチクリーンを始めました。'],
  'The first harvest is poured at the Jomyoji Tea Garden.': ['净妙寺茶园正在冲泡今年的新茶。', '浄妙寺茶園で今年の新茶が振る舞われています。'],
  'Sails line up for a race off Zaimokuza Beach.': ['材木座海滩外海的帆板正排开阵势准备比赛。', '材木座海岸の沖でウインドサーフィン大会の帆が並びました。'],
  'Fireworks go up over Yuigahama Bay.': ['由比滨湾上空绽放起烟花。', '由比ヶ浜湾の夜空に花火が上がりました。'],
  'Drums call everyone to the Bon dance at Yuigahama Beach Park.': ['鼓声响起，大家齐聚由比滨海滨公园跳起盂兰盆舞。', '太鼓の音が響き、由比ヶ浜海浜公園で盆踊りが始まりました。'],
};

const EVENT_MEMORIES = {
  'The whitebait at the auction sold out in ten minutes.': ['鱼拍上的银鱼十分钟就卖光了。', '朝の魚せりのしらすは10分で売り切れたそうです。'],
  'A rider at Hachimangu hit all three targets.': ['八幡宫的一位骑手三箭全中靶心。', '鶴岡八幡宮の騎手が3つの的すべてを射抜いたそうです。'],
  'The matcha at Hokokuji tastes better than any in town.': ['报国寺的抹茶比镇上别处的都香醇。', '報国寺の抹茶は街一番のおいしさだそうです。'],
  'Komachi-dori was all red lanterns last time.': ['上次提灯之夜，小町通挂满了红灯笼。', '前回の小町通りは赤い提灯でいっぱいだったそうです。'],
  'The library ghost story still gives everyone shivers.': ['图书馆的鬼故事至今让大家毛骨悚然。', '図書館の怪談はいまもみんなを震え上がらせています。'],
  'Somebody found a glass float during the beach clean-up.': ['有人在净滩时捡到一个玻璃浮球。', 'ビーチクリーンでガラスの浮き玉を見つけた人がいるそうです。'],
  'The first harvest at Jomyoji is sweet this year.': ['今年净妙寺头采的新茶格外清甜。', '今年の浄妙寺の新茶はとても甘いそうです。'],
  'A hamster-sized board nearly won the windsurf race.': ['一块仓鼠大小的帆板差点赢了帆板比赛。', 'ハムスターサイズのボードがウインドサーフィン大会で優勝しかけたそうです。'],
  'The last firework over the bay was shaped like a fish.': ['海湾最后一朵烟花绽放成了鱼的形状。', '湾の最後の花火は魚の形だったそうです。'],
  'Even the shy ones danced at the beach park.': ['连平时害羞的人也在海滨公园跳起舞来。', '恥ずかしがり屋のみんなも海浜公園で踊っていたそうです。'],
};

const TOPICS = {
  'the weather': ['天气', '天気'],
  'work': ['工作', '仕事'],
  'a long day': ['漫长的一天', '長い一日'],
  'some news': ['新鲜事', 'ちょっとした知らせ'],
  'melon pan': ['菠萝包', 'メロンパン'],
  'the old oven': ['老烤炉', '古いオーブン'],
  'walnut rolls': ['核桃卷', 'くるみロール'],
  'a postcard with no name': ['一张无名明信片', '差出人のない葉書'],
  'shortcuts': ['近路', '近道'],
  'the longest round': ['最长的一趟送信路线', '一番長い配達ルート'],
  'naps': ['打盹', 'お昼寝'],
  'the craft shop': ['工艺品店', '工芸品店'],
  'windowsills': ['窗台', '窓辺'],
  'tomatoes': ['番茄', 'トマト'],
  'the price of radish': ['萝卜的价格', '大根の値段'],
  'a bad wheel': ['坏了的车轮', '調子の悪い車輪'],
  'a new blend': ['新拼配咖啡豆', '新しいブレンド'],
  'latte art': ['拿铁拉花', 'ラテアート'],
  'old records': ['老唱片', '古いレコード'],
  'homework': ['家庭作业', '宿題'],
  'old Kamakura': ['旧日镰仓', '昔の鎌倉'],
  'lost spectacles': ['弄丢的眼镜', 'なくした眼鏡'],
  'the ward': ['病房', '病棟'],
  'sitting down': ['歇歇脚', 'ひと休み'],
  'first aid': ['急救课', '応急手当'],
  'a kite in a tree': ['挂在树上的风筝', '木に引っかかった凧'],
  'kanji': ['汉字', '漢字'],
  'sunflower seeds': ['瓜子', 'ひまわりの種'],
  'the one that got away': ['跑掉的那条大鱼', '逃がした大物'],
  'the tide': ['潮汐', '潮の満ち引き'],
  'old nets': ['旧渔网', '古い漁網'],
  'hydrangeas': ['绣球花', 'あじさい'],
  'moss': ['青苔', '苔'],
  'a snail': ['一只蜗牛', 'カタツムリ'],
};

const ROUTINE_THOUGHTS = {
  'A new day. Let us see what it brings.': ['新的一天，看看会有什么新鲜事吧。', '新しい一日。どんなことがあるかな。'],
  'My feet say it is time to go home.': ['双脚在说该回家歇着了。', 'もう足が帰ろうって言ってる。'],
  'One more hour, then my own pillow.': ['再撑一小时，就能躺上自己的枕头了。', 'あと一時間したら自分の枕だ。'],
  'Something warm to eat would fix everything.': ['吃点热乎的，什么烦恼都能解决。', '温かいものを食べたら全部解決しそう。'],
  'I can smell grilled squid from here. Or I am imagining it.': ['我好像闻到了烤鱿鱼的香味，也许是错觉吧。', 'ここから焼きイカの匂いがする。気のせいかな。'],
  'It would be nice to run into someone.': ['要是能碰见谁聊两句就好了。', '誰かにばったり会えたらいいな。'],
  'So many doors, and nobody to say hello to.': ['这么多扇门，却没人打声招呼。', 'こんなに家があるのに、挨拶する相手がいないな。'],
  'I should remember this feeling.': ['该把此刻的感觉记下来。', 'この気持ち、忘れないでおこう。'],
  'Steady hands, one thing after another.': ['稳住双手，一件事接一件事来。', '手を止めず、ひとつずつ丁寧に。'],
  'If I do this well now, the afternoon is easy.': ['现在把活儿做好，下午就轻松了。', '今しっかりやっておけば、午後は楽になる。'],
  'Today is going rather well.': ['今天过得还挺顺心的。', '今日はなかなかいい調子だ。'],
  'I could hum all the way home.': ['开心得能一路哼着歌回家。', '鼻歌を歌いながら帰れそう。'],
  'Nothing to hurry for.': ['没什么好赶的。', '急ぐこともないね。'],
  'So many stars tonight.': ['今晚的星星真多啊。', '今夜は星がたくさん出ているな。'],
  'The moon has the whole street to itself.': ['整条街都沐浴在月色里。', '通りじゅうを月が独り占めしている。'],
  'What a sky. You can see Mt. Fuji.': ['多好的晴空，连富士山都看得见。', 'いい空だな。富士山まで見える。'],
  'Even the cats have moved into the shade.': ['连猫都躲进阴凉处了。', '猫まで日陰に引っ込んだよ。'],
  'I should sit in the sun for a minute.': ['该在太阳底下坐一会儿。', 'ちょっと日なたでひと息つこうかな。'],
  'The wind smells of salt today.': ['今天的风里带着海盐的气息。', '今日の風は潮の香りがする。'],
  'That wind will have my hat one day.': ['早晚有一天这风会把我的帽子吹跑。', 'いつかあの風に帽子を持っていかれそうだ。'],
  'Somebody will be chasing laundry now.': ['现在肯定有人在追被风吹跑的衣服。', '今ごろ誰かが洗濯物を追いかけているだろうな。'],
  'Grey sky, soft light. I do not mind it.': ['灰蒙蒙的天，柔和的光，我倒不介意。', '曇り空の柔らかな光、悪くないな。'],
  'It could rain. It could also not.': ['可能会下雨，也可能不下。', '降りそうだし、降らなそうでもある。'],
  'Good thing I am under a roof.': ['幸好现在在屋檐下。', '屋根の下にいてよかった。'],
  'The rain sounds nice from in here.': ['在屋里听雨声真舒服。', '中から聞く雨音は心地いいな。'],
  'I should have brought an umbrella.': ['早知道该带把伞的。', '傘を持ってくればよかった。'],
  'My shoes will need a day to dry.': ['这双鞋得晾上一天才能干。', '靴が乾くのに一日かかりそうだ。'],
  'There is a petal on my head again.': ['头上又落了一片樱花瓣。', 'また頭に花びらが乗ってる。'],
  'One petal landed on my nose. That must be luck.': ['一片花瓣落在鼻尖上，准是好运气。', '花びらが鼻先にふわり。いいことありそう。'],
  'If the crust cracks once more I will call it a pattern.': ['要是面包皮再裂一次，我就干脆叫它花纹。', 'また焼き目が割れたら、そういう模様ってことにしよう。'],
  'Tom still owes me a crate of lemons.': ['汤姆还欠我一箱柠檬呢。', 'トムからレモンの木箱をまだ受け取ってないな。'],
  'Somebody should invent a quieter rolling pin.': ['真该有人发明一根安静点的擀面杖。', 'もっと静かな麺棒を誰か発明してくれないかな。'],
  'Left paw, right paw, next door.': ['左爪右爪，下一家！', '左足、右足、お次の家へ！'],
  'That postcard has to belong to somebody.': ['那张明信片肯定是谁家的。', 'あの葉書、きっと誰かのものに違いない。'],
  'I could smell that this one came from the seaside.': ['一闻就知道这封信是从海边寄来的。', 'この手紙、海辺から来た匂いがするぞ。'],
  'This spot is warm. I was here first.': ['这儿真暖和，是我先占的。', 'ここ暖かい。私が先だったのに。'],
  'If I blink slowly, the day goes slower too.': ['慢慢眨眨眼，时间也会跟着慢下来。', 'ゆっくりまばたきすれば、一日もゆっくり進む。'],
  'Paper cranes. Who keeps buying paper cranes?': ['千纸鹤……到底是谁老来买千纸鹤？', '折り鶴か。誰があんなに買っていくんだろう。'],
  'Count the crates, then count them again.': ['把货箱数一遍，再数一遍。', '木箱を数えて、もう一度数え直そう。'],
  'That cart wheel will see another spring.': ['那只推车轮子还能撑到明年春天。', 'あの荷車の車輪、もうひと春は持つさ。'],
  'The early radish gets the good basket.': ['早来的萝卜才能摆进好篮子。', '朝一番の大根はいいカゴに並べるんだ。'],
  'Toast and rain. That is how the blend should taste.': ['烤吐司和细雨，新拼配就该是这个味道。', 'トーストと雨。新しいブレンドはそんな味にしたい。'],
  'I can still hear that record skipping.': ['耳边好像还能听见那张唱片跳针的声音。', 'あのレコードの針飛び、まだ耳に残ってる。'],
  'Somewhere there is a cup that does not drip.': ['世上总该有一个不挂杯的杯子吧。', 'どこかには垂れないカップがあるはず。'],
  'One good question is worth three answers.': ['一个好问题胜过三个答案。', '良い問いひとつは三つの答えに値する。'],
  'I must not mark homework after nine again.': ['晚上九点以后可不能再批作业了。', '九時過ぎてから宿題を見るのはもうやめよう。'],
  'On the old maps this street lies a little to the left.': ['古地图上，这条街要稍微偏左一点。', '古地図ではこの通りはもう少し左にあったはずだ。'],
  'Shoulders down. Breathe out. Good advice, nurse.': ['沉肩、呼气——护士自己的建议真不错。', '肩の力を抜いて深呼吸。いい助言だな、私。'],
  'I said four minutes of rest, and I meant it.': ['说了休息四分钟，就得真歇满四分钟。', '四分休むと決めたんだから、ちゃんと休もう。'],
  'Nobody has fainted all day. Suspicious.': ['一整天没人晕倒，倒让人有点意外。', '今日は誰も倒れていないな。かえって不思議だ。'],
  'The kite is still up there. I just know it.': ['风筝肯定还在树上，我就知道！', '凧はまだ木の上にあるはず。絶対そうだよ。'],
  'Eleven seeds left. Ten. Nine.': ['还剩十一颗瓜子，十颗，九颗。', '種はあと十一粒。十、九。'],
  'What if the sea is only a very big puddle?': ['要是大海其实只是一个超大水洼呢？', '海ってすごく大きな水たまりだったりして？'],
  'It was this big. Nobody believes me.': ['足足有这么大，可惜没人信我。', 'こんなくらい大きかったんだ。誰も信じないがな。'],
  'Knot, pull, knot, pull.': ['打结、拉紧，打结、拉紧。', '結んで引いて、結んで引いて。'],
  'The gulls know something.': ['海鸥们肯定知道些什么。', 'カモメたちは何か知ってるな。'],
  'The snail made it to the wall. Good for the snail.': ['那只蜗牛爬到墙边了，真厉害。', 'カタツムリ、塀までたどり着いたんだね。えらいな。'],
  'Blue or pink? Let the hydrangeas decide.': ['开蓝色还是粉色，交给绣球花自己决定吧。', '青にするかピンクにするか、あじさいにお任せ。'],
  'Moss never hurries, and look at it.': ['青苔从不着急，你瞧它长得多好。', '苔は急がないのに、こんなにきれい。'],
};

const DIARY_ENDINGS = {
  'I would have liked to say more.': ['真希望能多聊几句。', 'もう少し話せたらよかったな。'],
  'The house is very quiet now.': ['家里现在格外安静。', '今は家の中がとても静かだ。'],
  'I am still smiling about it.': ['现在想起来嘴角还带着笑。', '思い出すとまだ笑顔になる。'],
  'I will remember that one.': ['这件事我会记在心里。', 'これはきっと忘れない。'],
  'I was glad to be part of it.': ['很高兴能参与其中。', '参加できてよかった。'],
  'I stood there longer than I had planned.': ['在那里驻足得比原计划久得多。', '予定よりずっと長くそこに立ち止まっていた。'],
  'My feet are asleep already.': ['双脚早就困得抬不起来了。', 'もう足が先に眠ってしまいそう。'],
  'I will think about it tomorrow.': ['明天再细想吧。', '続きはまた明日考えよう。'],
  'I laughed all the way home.': ['回家的路上一路都在笑。', '帰り道はずっと笑っていた。'],
  'I must tell that to somebody.': ['得把这事讲给别人听才行。', '誰かにも話さなくちゃ。'],
  'That was enough for one day.': ['这样的一天已经很充实了。', '一日としてはそれで十分だ。'],
  'Nothing else needs to happen tonight.': ['今晚不需要再发生别的事了。', '今夜はもう何も起きなくていい。'],
  'Tomorrow I want to know more.': ['明天想了解更多。', '明日はもっと知りたいな。'],
  'I have an idea for tomorrow.': ['明天有个新主意。', '明日に向けていい考えが浮かんだ。'],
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

function findEvent(raw) {
  const low = String(raw || '').toLowerCase();
  return Object.keys(EVENTS).find(k => k.toLowerCase() === low) || null;
}

function topic(lang, raw) {
  if (lang === 'en' || !raw) return raw || '';
  const i = idxOf(lang);
  if (TOPICS[raw]) return TOPICS[raw][i];
  const m = raw.match(/^the (.+)$/i);
  if (m) {
    const ev = findEvent(m[1]);
    if (ev) return eventName(lang, ev);
  }
  return raw;
}

function fact(lang, text) {
  if (lang === 'en' || !text) return text || '';
  const i = idxOf(lang);
  const pre = text.match(/^Someone mentioned: (.+)$/);
  if (pre) {
    const inner = fact(lang, pre[1]);
    return i === 0 ? `听说：${inner}` : `噂によると：${inner}`;
  }
  if (EVENT_MEMORIES[text]) return EVENT_MEMORIES[text][i];
  const m = text.match(/^(.+) works as a (.+) at (.+)\.$/);
  if (m) {
    const rl = role(lang, m[2]), pl = place(lang, m[3]);
    return i === 0 ? `${m[1]}在${pl}当${rl}。` : `${m[1]}は${pl}で${rl}として働いています。`;
  }
  return text;
}

function thought(lang, text, src) {
  if (lang === 'en' || !text || src === 'ai') return text || '';
  const i = idxOf(lang);
  if (ROUTINE_THOUGHTS[text]) return ROUTINE_THOUGHTS[text][i];
  let m;
  if ((m = text.match(/^I have not talked with (.+) for a while\.$/))) return i === 0 ? `好久没和${m[1]}聊过天了。` : `${m[1]}としばらく話していないな。`;
  if ((m = text.match(/^(.+) would like it here\.$/))) return i === 0 ? `${m[1]}肯定会喜欢这里的。` : `${m[1]}もここを気に入るだろうな。`;
  if ((m = text.match(/^(.+) gives me ideas\.$/))) return i === 0 ? `${place(lang, m[1])}总能给我带来灵感。` : `${place(lang, m[1])}にいるとアイデアが浮かぶ。`;
  if ((m = text.match(/^(.+) is just right at this hour\.$/))) return i === 0 ? `这个钟点的${place(lang, m[1])}刚刚好。` : `この時間の${place(lang, m[1])}はちょうどいい。`;
  return text;
}

function diary(lang, text, src) {
  if (lang === 'en' || !text || src === 'ai') return text || '';
  const i = idxOf(lang);
  let body = text, endTr = '';
  for (const [enEnd, pair] of Object.entries(DIARY_ENDINGS)) {
    if (text.endsWith(' ' + enEnd)) {
      body = text.slice(0, -(enEnd.length + 1));
      endTr = pair[i];
      break;
    }
  }
  let m;
  if ((m = body.match(/^I was there for the (.+)\.$/))) {
    const ev = findEvent(m[1]), evTr = ev ? eventName(lang, ev) : m[1];
    return (i === 0 ? `我参加了${evTr}。` : `${evTr}に行ってきた。`) + endTr;
  }
  if ((m = body.match(/^I sat for a while at (.+) and talked to nobody\.$/))) {
    return (i === 0 ? `在${place(lang, m[1])}坐了一会儿，没和谁说话。` : `${place(lang, m[1])}でしばらく過ごし、誰とも話さなかった。`) + endTr;
  }
  if (body === 'Rain on the roof, and I have not said a word to anyone.') {
    return (i === 0 ? '雨点敲在屋顶上，一整天没和谁说过一句话。' : '屋根に雨が降り、誰とも言葉を交わさなかった。') + endTr;
  }
  if (body === 'It was only work and home today.') {
    return (i === 0 ? '今天只是上班、回家两点一线。' : '今日は仕事と家を行き来しただけだった。') + endTr;
  }
  if ((m = body.match(/^I told (.+): "(.+)"$/))) {
    const q = fact(lang, m[2]);
    return (i === 0 ? `我告诉${m[1]}：“${q}”` : `${m[1]}に「${q}」と話した。`) + endTr;
  }
  if ((m = body.match(/^(.+) said(?: at (.+))?: "(.+)"$/))) {
    const q = fact(lang, m[3]);
    const at = m[2] ? place(lang, m[2]) : '';
    return (i === 0
      ? (at ? `${m[1]}在${at}说：“${q}”` : `${m[1]}说：“${q}”`)
      : (at ? `${m[1]}が${at}で「${q}」と言っていた。` : `${m[1]}が「${q}」と言っていた。`)) + endTr;
  }
  return endTr ? body + ' ' + endTr : text;
}

function bubble(lang, text) {
  if (lang === 'en' || !text) return text || '';
  const i = idxOf(lang);
  if (text === 'Home cooking is the best.') return i === 0 ? '还是家里的饭最香。' : 'やっぱり手料理がいちばん。';
  const m = text.match(/^Grabbing a bite at (.+)!$/);
  if (m) return i === 0 ? `在${place(lang, m[1])}吃点东西！` : `${place(lang, m[1])}でひと休み！`;
  return text;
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
    const ev = findEvent(m[1]);
    const evTr = ev ? eventName(lang, ev) : m[1];
    return i === 0 ? `在${place(lang, m[2])}参加${evTr}` : `${place(lang, m[2])}で${evTr}を満喫中`;
  }
  if (act === 'Looking around') return i === 0 ? '四处看看' : '辺りを見回しています';
  if ((m = act.match(/^Working as the (.+) at (.+)$/))) {
    return i === 0 ? `在${place(lang, m[2])}当${role(lang, m[1])}` : `${place(lang, m[2])}で${role(lang, m[1])}として勤務中`;
  }
  if ((m = act.match(/^(.+) at (.+)$/)) && TASKS[m[1]]) {
    const taskTr = TASKS[m[1]][i], plTr = place(lang, m[2]);
    return i === 0 ? `在${plTr}${taskTr}` : `${plTr}で${taskTr}`;
  }
  return act;
}

function journal(lang, text) {
  if (lang === 'en' || !text) return text || '';
  const i = idxOf(lang);
  if (EVENT_TEXT[text]) return EVENT_TEXT[text][i];
  let m;
  if ((m = text.match(/^Morning breaks over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}迎来了清晨。` : `${place(lang, m[1])}に朝が訪れました。`;
  if ((m = text.match(/^The streetlights are on in (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}的街灯亮了起来。` : `${place(lang, m[1])}の街灯が灯りました。`;
  if ((m = text.match(/^The sky clears over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}的天空放晴了。` : `${place(lang, m[1])}の空が晴れました。`;
  if ((m = text.match(/^Clouds gather over (.+)\.$/))) return i === 0 ? `${place(lang, m[1])}上空云层聚集。` : `${place(lang, m[1])}に雲が広がってきました。`;
  if (text === 'A sea breeze comes in from Yuigahama Bay.') return i === 0 ? '海风从由比滨湾吹来。' : '由比ヶ浜湾から海風が吹いてきました。';
  if (text === 'A light rain starts to fall.') return i === 0 ? '下起了小雨。' : '小雨が降り始めました。';
  if (text === 'Cherry petals drift through the streets.') return i === 0 ? '樱花花瓣飘过街道。' : '桜の花びらが街に舞っています。';
  if ((m = text.match(/^The (.+) (?:is|are) called off because of the rain\.$/))) {
    const ev = findEvent(m[1]), evTr = ev ? eventName(lang, ev) : m[1];
    return i === 0 ? `${evTr}因雨取消了。` : `${evTr}は雨のため中止になりました。`;
  }
  if ((m = text.match(/^(.+) at (.+) was called off because of the rain\.$/))) {
    const ev = findEvent(m[1]), evTr = ev ? eventName(lang, ev) : m[1];
    return i === 0 ? `${place(lang, m[2])}的${evTr}因雨取消。` : `${place(lang, m[2])}の${evTr}は雨のため中止になりました。`;
  }
  if ((m = text.match(/^(.+) at (.+) \((\d+) attended: (.+)\)\.$/))) {
    const ev = findEvent(m[1]), evTr = ev ? eventName(lang, ev) : m[1];
    const who = m[4].split(', ').join(i === 0 ? '、' : '・');
    return i === 0 ? `${place(lang, m[2])}的${evTr}（${m[3]}人参加：${who}）。` : `${place(lang, m[2])}の${evTr}（${m[3]}人参加：${who}）。`;
  }
  if ((m = text.match(/^(.+) at (.+) wrapped up quietly\.$/))) {
    const ev = findEvent(m[1]), evTr = ev ? eventName(lang, ev) : m[1];
    return i === 0 ? `${place(lang, m[2])}的${evTr}悄然落幕。` : `${place(lang, m[2])}の${evTr}は静かに幕を閉じました。`;
  }
  if ((m = text.match(/^Day (\d+): (.+)\.$/))) {
    const parts = m[2].split(' · ').map((part, idx) => {
      if (idx === 0) return part.split(', ').map(w => (WEATHER_SUM[w] ? WEATHER_SUM[w][i] : w)).join(i === 0 ? '、' : '・');
      let pm;
      if ((pm = part.match(/^(\d+) conversations$/))) return i === 0 ? `${pm[1]}次交谈` : `会話${pm[1]}件`;
      if ((pm = part.match(/^Closer: (.+)$/))) {
        const items = pm[1].split(', ').map(item => {
          const bm = item.match(/^(.+) \((close friends|friends)\)$/);
          if (!bm) return item;
          const trTier = bm[2] === 'close friends' ? t(lang, 'app.tierPl.Close friend') : t(lang, 'app.tierPl.Friend');
          return `${bm[1]}（${trTier}）`;
        });
        return (i === 0 ? '关系拉近：' : '親交深まる：') + items.join(i === 0 ? '、' : '・');
      }
      return part.split(' & ').map(evPart => {
        const em = evPart.match(/^(.+?) \((rained out|\d+)\)$/);
        if (em) {
          const ev = findEvent(em[1]), evTr = ev ? eventName(lang, ev) : em[1];
          return em[2] === 'rained out'
            ? (i === 0 ? `${evTr}（雨天取消）` : `${evTr}（雨天中止）`)
            : (i === 0 ? `${evTr}（${em[2]}人）` : `${evTr}（${em[2]}人）`);
        }
        const ev = findEvent(evPart);
        return ev ? eventName(lang, ev) : evPart;
      }).join(i === 0 ? '、' : '・');
    });
    return (i === 0 ? `第${m[1]}天：` : `${m[1]}日目：`) + parts.join(' · ') + '。';
  }
  if ((m = text.match(/^(.+) and (.+) are now close friends\.$/))) return i === 0 ? `${m[1]}和${m[2]}成为了挚友。` : `${m[1]}と${m[2]}は親友になりました。`;
  if ((m = text.match(/^(.+) and (.+) are now friends\.$/))) return i === 0 ? `${m[1]}和${m[2]}成为了朋友。` : `${m[1]}と${m[2]}は友だちになりました。`;
  if ((m = text.match(/^(.+) told (.+?)(?: at (.+))?: "(.+)"$/))) {
    const f = fact(lang, m[4]), pl = m[3] ? place(lang, m[3]) : '';
    return i === 0
      ? (pl ? `${m[1]}在${pl}告诉${m[2]}：“${f}”` : `${m[1]}告诉${m[2]}：“${f}”`)
      : (pl ? `${m[1]}が${pl}で${m[2]}に伝えました：「${f}」` : `${m[1]}が${m[2]}に伝えました：「${f}」`);
  }
  if ((m = text.match(/^(.+) and (.+) talked about (.+?)(?: at (.+))?\.$/))) {
    const tp = topic(lang, m[3]), pl = m[4] ? place(lang, m[4]) : '';
    return i === 0
      ? (pl ? `${m[1]}和${m[2]}在${pl}聊起了${tp}。` : `${m[1]}和${m[2]}聊起了${tp}。`)
      : (pl ? `${m[1]}と${m[2]}が${pl}で${tp}について話しました。` : `${m[1]}と${m[2]}が${tp}について話しました。`);
  }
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
    const ev = findEvent(m[2]);
    const evTr = ev ? eventName(lang, ev) : m[2];
    return i === 0 ? `${m[1]}参加了${place(lang, m[3])}的${evTr}。` : `${m[1]}は${place(lang, m[3])}の${evTr}に参加しました。`;
  }
  if ((m = text.match(/^(.+) is working as the (.+) at (.+)\.$/))) {
    return i === 0 ? `${m[1]}正在${place(lang, m[3])}当${role(lang, m[2])}。` : `${m[1]}は${place(lang, m[3])}で${role(lang, m[2])}として働いています。`;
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
  LANGS, HTML_LANG, BTN_LABEL, LANG_NAME, STORE_KEY, UI, PLACES, WEATHER_LBL, EVENTS, EVENT_TEXT, EVENT_MEMORIES, TOPICS, ROUTINE_THOUGHTS, DIARY_ENDINGS,
  detect, save, next, t, place, role, species, mood, weatherLabel, eventName, tier, time, clockText, topic, fact, thought, diary, bubble, activity, journal, ensureFont,
};
})();
if (typeof window !== 'undefined') window.TownI18n = TownI18n;
