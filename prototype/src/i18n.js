
// =====================================================================
// Languages: English, Japanese, and Simplified Chinese.
// Every visible string lives in STR and is read through t(key, vars).
// The simulation stores messages as { k: key, v: vars } so that the history and the
// diaries can be read again in the other language. Text the AI wrote is stored as
// plain text and stays as written.
// =====================================================================
const LANG_KEY = 'agent-town-lang';
let LANG = 'en';
const STR = {
  en: {
    // ----- time, lists -----
    'time.am': '{h}:{mm} AM', 'time.pm': '{h}:{mm} PM', 'time.stamp': 'Day {day}, {time}', 'time.day': 'Day {day}',
    'sep.comma': ', ', 'sep.and': ' and ', 'sep.then': ', then ', 'sep.sent': ' ',
    // ----- page, top bar, start screen -----
    'doc.title': 'Agent Town',
    // ----- map -----
    'map.apartments': 'Maple Apartments', 'map.two': 'Home of {a} and {b}', 'map.home': "{name}'s home", 'map.inside': '{name} is inside, {act}',
    'sign.ARCADE': 'ARCADE', 'sign.ATM': 'ATM', 'sign.BAKERY': 'BAKERY', 'sign.BEACH': 'BEACH', 'sign.BOOK CAFÉ': 'BOOK CAFÉ', 'sign.BOOKS': 'BOOKS',
    'sign.BUS': 'BUS', 'sign.BUS DEPOT': 'BUS DEPOT', 'sign.CAFÉ': 'CAFÉ', 'sign.CARGO': 'CARGO', 'sign.CINEMA': 'CINEMA', 'sign.CLUB': 'CLUB',
    'sign.COLLEGE': 'COLLEGE', 'sign.DORM': 'DORM', 'sign.EMERGENCY': 'EMERGENCY', 'sign.ER': 'ER', 'sign.FACTORY': 'FACTORY', 'sign.FARM': 'FARM',
    'sign.FIRE': 'FIRE', 'sign.FISH': 'FISH', 'sign.FLOWERS': 'FLOWERS', 'sign.FOR SALE': 'FOR SALE', 'sign.GARAGE': 'GARAGE', 'sign.GROCERY': 'GROCERY',
    'sign.GYM': 'GYM', 'sign.HALL': 'HALL', 'sign.HANGAR': 'HANGAR', 'sign.HARBOR': 'HARBOR', 'sign.HOSPITAL': 'HOSPITAL', 'sign.LAB': 'LAB',
    'sign.LAKE': 'LAKE', 'sign.LIBRARY': 'LIBRARY', 'sign.MARKET': 'MARKET', 'sign.MARKET HALL': 'MARKET HALL', 'sign.METAL': 'METAL', 'sign.MUSEUM': 'MUSEUM',
    'sign.NEWS': 'NEWS', 'sign.NOODLES': 'NOODLES', 'sign.OPEN': 'OPEN', 'sign.PAINT': 'PAINT', 'sign.PARK': 'PARK', 'sign.PEAK': 'PEAK',
    'sign.PETS': 'PETS', 'sign.PLAT 1': 'PLAT 1', 'sign.POLICE': 'POLICE', 'sign.POST': 'POST', 'sign.PRINT': 'PRINT', 'sign.RECYCLE': 'RECYCLE',
    'sign.REX': 'REX', 'sign.SCHOOL': 'SCHOOL', 'sign.SEAFOOD': 'SEAFOOD', 'sign.SHOPS': 'SHOPS', 'sign.SITE OFFICE': 'SITE OFFICE', 'sign.SOLD': 'SOLD',
    'sign.SORTING': 'SORTING', 'sign.STATION': 'STATION', 'sign.STUDY CAFÉ': 'STUDY CAFÉ', 'sign.TACOS': 'TACOS', 'sign.TEL': 'TEL', 'sign.TICKETS': 'TICKETS',
    'sign.TOOLS': 'TOOLS', 'sign.TOWN': 'TOWN', 'sign.VET': 'VET', 'sign.WATER': 'WATER', 'sign.WOOD': 'WOOD', 'sign.WORKS': 'WORKS',
    // ----- town time card -----
    'bs.none': 'Routine brain only. It has no AI connection.', 'bs.checking': 'Checking the AI connection.',
    'bs.failed': 'Its last AI calls failed, so it runs on the routine brain for now.',
    'bs.waiting': 'Waiting for its first AI thought.', 'bs.stale': 'No AI thought for a while. It will check in again soon.',
    'bs.pure': 'Runs on its routine brain: its own schedule, needs and habits.',
    'bs.ok': 'AI connected. It thinks for itself at important moments.',
    'ui.inColor': 'In color', 'ui.routine': 'Routine brain', 'ui.bw': 'Black and white',
    // ----- feed, owner panel -----
    'bar.hunger': 'Food', 'bar.energy': 'Energy', 'bar.social': 'Company', 'bar.fun': 'Fun',
    // ----- places -----
    // ----- every zone, street and landscape on the map (tooltips) -----
    'area.Pine Mountains': 'Pine Mountains', 'area.Pass Road': 'Pass Road', 'area.Meadow': 'Meadow', 'area.Gull Bay': 'Gull Bay', 'area.Fern Forest': 'Fern Forest', 'area.Campground': 'Campground',
    'area.Mirror Lake': 'Mirror Lake', 'area.Windy Hill': 'Windy Hill', 'area.Lakeside Grove': 'Lakeside Grove', 'area.Whisper Woods': 'Whisper Woods', 'area.Green Acres': 'Green Acres', 'area.Silver River': 'Silver River',
    'area.Lake Street': 'Lake Street', 'area.Lakeside Park': 'Lakeside Park', 'area.Water Works': 'Water Works', 'area.Ring Road': 'Ring Road', 'area.Sunny Beach': 'Sunny Beach', 'area.Maple Apartments': 'Maple Apartments',
    'area.School Street': 'School Street', 'area.School': 'School', 'area.Library': 'Library', 'area.Lakeview College': 'Lakeview College', 'area.Market Street': 'Market Street', 'area.Hospital': 'Hospital',
    'area.Empty lot': 'Empty lot', 'area.Seaside Villas': 'Seaside Villas', 'area.Coast Road': 'Coast Road', 'area.Cemetery': 'Cemetery', 'area.Orchard Street': 'Orchard Street', 'area.Farm Village': 'Farm Village',
    'area.Old Town Houses': 'Old Town Houses', 'area.Downtown Shops': 'Downtown Shops', 'area.Town Hall': 'Town Hall', 'area.Post Office': 'Post Office', 'area.Police': 'Police', 'area.Office Block': 'Office Block',
    'area.Bus Depot': 'Bus Depot', 'area.Farm plot': 'Farm plot', 'area.Fire Station': 'Fire Station', 'area.Main Avenue': 'Main Avenue', 'area.Sunset Desert': 'Sunset Desert', 'area.Desert Road': 'Desert Road',
    'area.Garden Houses': 'Garden Houses', 'area.House lot': 'House lot', 'area.Central Park': 'Central Park', 'area.Market Square': 'Market Square', 'area.Clinic': 'Clinic', 'area.Bayview Apartments': 'Bayview Apartments',
    'area.Harbor Street Shops': 'Harbor Street Shops', 'area.Harbor': 'Harbor', 'area.Wind Farm': 'Wind Farm', 'area.Solar Field': 'Solar Field', 'area.Park Street': 'Park Street', 'area.Sports Field': 'Sports Field',
    'area.South Houses': 'South Houses', 'area.Station Shops': 'Station Shops', 'area.Harbor Row Houses': 'Harbor Row Houses', 'area.Open Sea': 'Open Sea', 'area.Shell Beach': 'Shell Beach', 'area.Waste and Recycling': 'Waste and Recycling',
    'area.Workshops': 'Workshops', 'area.Train Station': 'Train Station', 'area.Factory': 'Factory', 'area.Oasis': 'Oasis', 'area.Sand Line railway': 'Sand Line railway', 'area.South Fields': 'South Fields',
    'area.Kite Hill Woods': 'Kite Hill Woods', 'area.Airfield': 'Airfield', 'area.Kite Hill': 'Kite Hill',
    'pl.cafe': 'Downtown Café', 'pl.grocery': 'Downtown Market', 'pl.school': 'the school', 'pl.clinic': 'the clinic',
    'pl.park': 'Central Park', 'pl.pond': 'Central Park Pond', 'pl.beach': 'Sunny Beach', 'pl.grove': 'Lakeside Grove',
    'pl.townhall': 'Town Hall', 'pl.post': 'the Post Office', 'pl.bakery': 'Downtown Bakery', 'pl.library': 'the Library',
    'pl.market': 'Market Square', 'pl.harbor': 'the Harbor', 'pl.station': 'the Train Station', 'pl.sports': 'the Sports Field', 'pl.lakeside': 'Lakeside Park',
    'pl.street': 'Main Avenue', 'pl.home': 'home', 'pl.town': 'town',
    'pl.downtown': 'Downtown Shops', 'pl.maple_apts': 'Maple Apartments', 'pl.old_town': 'Old Town Houses', 'pl.garden_houses': 'Garden Houses',
    'pl.bayview': 'Bayview Apartments', 'pl.south_houses': 'South Houses', 'pl.harbor_row': 'Harbor Row Houses', 'pl.seaside_villas': 'Seaside Villas',
    'pl.farm_village': 'Farm Village', 'pl.harbor_shops': 'Harbor Street Shops', 'pl.office_block': 'Office Block', 'pl.station_shops': 'Station Shops',
    'pl.college': 'Lakeview College', 'pl.hospital': 'the Hospital', 'pl.police': 'the Police Station', 'pl.fire_station': 'the Fire Station',
    'pl.bus_depot': 'the Bus Depot', 'pl.solar_field': 'Solar Field', 'pl.wind_farm': 'Wind Farm', 'pl.water_works': 'Water Works',
    'pl.recycling': 'Waste and Recycling', 'pl.airfield': 'the Airfield', 'pl.campground': 'Campground', 'pl.cemetery': 'the Cemetery',
    'pl.workshops': 'Workshops', 'pl.factory': 'the Factory', 'pl.river': 'Silver River', 'pl.mountains': 'Pine Mountains',
    'pl.desert': 'Sunset Desert', 'pl.oasis': 'the Oasis', 'pl.farmland': 'Green Acres', 'pl.hills': 'the hills',
    'lab.cafe': 'Downtown Café', 'lab.grocery': 'Downtown Market', 'lab.school': 'School', 'lab.clinic': 'Clinic',
    'lab.park': 'Central Park', 'lab.pond': 'Park Pond', 'lab.beach': 'Sunny Beach', 'lab.grove': 'Lakeside Grove',
    'lab.townhall': 'Town Hall', 'lab.post': 'Post Office', 'lab.bakery': 'Bakery', 'lab.library': 'Library',
    'lab.market': 'Market Square', 'lab.harbor': 'Harbor', 'lab.station': 'Train Station', 'lab.sports': 'Sports Field', 'lab.lakeside': 'Lakeside Park',
    'at.cafe': 'at Downtown Café', 'at.grocery': 'at Downtown Market', 'at.school': 'at the school', 'at.clinic': 'at the clinic',
    'at.park': 'in Central Park', 'at.pond': 'by Central Park Pond', 'at.beach': 'on Sunny Beach', 'at.grove': 'in Lakeside Grove',
    'at.townhall': 'at Town Hall', 'at.post': 'at the Post Office', 'at.bakery': 'at Downtown Bakery', 'at.library': 'at the Library',
    'at.market': 'at Market Square', 'at.harbor': 'at the Harbor', 'at.station': 'at the Train Station', 'at.sports': 'at the Sports Field', 'at.lakeside': 'at Lakeside Park',
    'at.street': 'on Main Avenue', 'at.home': 'at home', 'at.town': 'in town',
    'at.downtown': 'at Downtown Shops', 'at.maple_apts': 'at Maple Apartments', 'at.old_town': 'in Old Town Houses', 'at.garden_houses': 'in Garden Houses',
    'at.bayview': 'at Bayview Apartments', 'at.south_houses': 'in South Houses', 'at.harbor_row': 'in Harbor Row Houses', 'at.seaside_villas': 'at Seaside Villas',
    'at.farm_village': 'at Farm Village', 'at.harbor_shops': 'at Harbor Street Shops', 'at.office_block': 'at the Office Block', 'at.station_shops': 'at Station Shops',
    'at.college': 'at Lakeview College', 'at.hospital': 'at the Hospital', 'at.police': 'at the Police Station', 'at.fire_station': 'at the Fire Station',
    'at.bus_depot': 'at the Bus Depot', 'at.solar_field': 'at Solar Field', 'at.wind_farm': 'at Wind Farm', 'at.water_works': 'at Water Works',
    'at.recycling': 'at Waste and Recycling', 'at.airfield': 'at the Airfield', 'at.campground': 'at the Campground', 'at.cemetery': 'at the Cemetery',
    'at.workshops': 'at the Workshops', 'at.factory': 'at the Factory', 'at.river': 'by Silver River', 'at.mountains': 'in Pine Mountains',
    'at.desert': 'in Sunset Desert', 'at.oasis': 'at the Oasis', 'at.farmland': 'in Green Acres', 'at.hills': 'in the hills',
    // ----- moods, relationships, jobs -----
    'mood.asleep': 'asleep', 'mood.hungry': 'hungry', 'mood.sleepy': 'sleepy', 'mood.lonely': 'lonely', 'mood.cheerful': 'cheerful', 'mood.content': 'content', 'mood.low': 'a bit low', 'mood.worn': 'worn out',
    'rel.stranger': 'a stranger', 'rel.friend': 'a friend', 'rel.well': 'someone it knows fairly well', 'rel.acq': 'an acquaintance',
    'role.baker': 'baker', 'role.mail carrier': 'mail carrier', 'role.clerk': 'clerk', 'role.grocer': 'grocer', 'role.barista': 'barista', 'role.teacher': 'teacher', 'role.nurse': 'nurse', 'role.student': 'student', 'role.fisher': 'fisher', 'role.gardener': 'gardener',
    'someone': 'Someone', 'p.someone': 'someone',
    // ----- what a resident is doing -----
    'act.thinking': 'thinking about what to do', 'act.seek': 'looking for {who}', 'act.goHome': 'heading home', 'act.goWork': 'heading to work', 'act.walkTo': 'walking to {place}',
    'act.class': 'in class at the school', 'act.mail': 'delivering the mail', 'act.fish': 'fishing at the pond', 'act.work': 'working as the {role} {at}', 'act.out': 'out and about', 'act.talk': 'Talking with {who}',
    'act.sleep': 'sleeping at home', 'act.eat_home': 'eating at home', 'act.eat_cafe': 'having a meal at the cafe', 'act.coffee': 'having coffee at the cafe', 'act.shop': 'buying food at the grocery shop', 'act.rest': 'resting at home',
    'act.relax.park': 'relaxing in Central Park', 'act.relax.pond': 'sitting by Central Park Pond', 'act.relax.beach': 'walking on Sunny Beach', 'act.relax.grove': 'exploring Lakeside Grove',
    'act.relax.cafe': 'hanging around Downtown Café', 'act.relax.grocery': 'looking around Downtown Market', 'act.relax.school': 'looking around the school', 'act.relax.clinic': 'stopping by the clinic',
    'act.relax.townhall': 'visiting Town Hall plaza', 'act.relax.post': 'stopping by the Post Office', 'act.relax.bakery': 'smelling fresh bread at Downtown Bakery', 'act.relax.library': 'reading quietly at the Library',
    'act.relax.market': 'browsing stalls at Market Square', 'act.relax.harbor': 'watching boats at the Harbor', 'act.relax.station': 'watching trains at the Train Station', 'act.relax.sports': 'stretching out at the Sports Field', 'act.relax.lakeside': 'strolling by Mirror Lake',
    // ----- live feed (journal) -----
    'j.is': '{name} is {act}.', 'j.fact': '{fact}.', 'j.told': '{a} told {b} that {fact}.', 'j.metTalked': '{a} and {b} met for the first time and talked {at}.', 'j.line': '{who}: "{line}"',
    'j.noticed': '{name} noticed that {fact}.', 'j.overheard': '{name} overheard that {fact}.', 'j.wasTold': '{name} was told that {fact}.',
    'j.met': '{a} met {b}, {kind}.', 'j.talked': '{a} talked with {b} {at}.',
    'j.helloNoAnswer': '{name} said hello to {who}, who did not answer.', 'j.choseNot': '{name} chose not to answer {who}.',
    'j.rent': '{name} paid {n} coins of rent.',
    // ----- memories (shown on a resident's card; also given to the AI in English) -----
    'mem.sawThat': 'I saw that {fact}.', 'mem.saidThat': '{who} said that {fact}.', 'mem.overheard': 'Overheard {who} say to {to}: "{line}"',
    'mem.sawFirst': 'Saw {who} {at} for the first time.', 'mem.met': 'Met {name}, {kind}.', 'mem.noAnswer': '{who} did not answer my hello.', 'mem.talked': 'Talked with {name} {at}.',
    // ----- facts that travel as gossip (".me" is the first-person form) -----
    'f.bought': "{name} bought {n} meals' worth of food at the grocery shop", 'f.bought.me': "I bought {n} meals' worth of food at the grocery shop",
    'f.fish': '{name} caught a {n} cm fish at the pond', 'f.fish.me': 'I caught a {n} cm fish at the pond',
    'f.friends': '{a} and {b} have become good friends',
    'seed.scarf': 'someone left a red scarf on a bench in {place}', 'seed.cake': 'the cafe has a new plum cake for {n} coins', 'seed.bottle': 'a bottle with a letter inside washed up on {place}',
    'seed.ducklings': 'there are {n} ducklings on the pond', 'seed.apples': 'apples are {n} coins cheaper at the grocery shop this week', 'seed.lantern': 'the school is planning a lantern evening in {n} days',
    'seed.checkups': 'the clinic gives free check-ups this week', 'seed.nest': 'there is a nest with {n} eggs in the grove',
    // ----- routine brain: thoughts -----
    'th.bed': 'It is late. Time for bed.', 'th.nap': 'I can hardly keep my eyes open. A nap first.', 'th.hungry': 'I am really hungry. Food comes first.', 'th.lunch': 'Lunch break.',
    'th.extra': 'A bit of extra work today.', 'th.work': 'Time for work. I am the {role}.', 'th.eat': 'I should eat something.', 'th.planned': 'I planned this for my free time.',
    'th.join': '{a} {b}', 'th.cafeGood': 'The cafe sounds good.', 'th.cupboard': 'The cupboard is empty. Grocery shop first.', 'th.eatHome': 'I will eat at home.',
    'th.park': 'Some time in Central Park would do me good.', 'th.pond': 'I feel like sitting by the pond.', 'th.beach': 'I want to see the sea at Sunny Beach.', 'th.grove': 'I wonder what is in Lakeside Grove today.',
    'th.townhall': 'Let me see what notices are up at Town Hall.', 'th.post': 'I should check the Post Office.', 'th.bakery': 'The bakery smells wonderful from here.', 'th.library': 'A quiet read at the Library sounds lovely.',
    'th.market': 'Market Square should be lively right now.', 'th.harbor': 'I would love to watch the boats at the Harbor.', 'th.station': 'I feel like strolling down to the Train Station.', 'th.sports': 'Fresh air at the Sports Field sounds great.', 'th.lakeside': 'A walk along Mirror Lake would clear my head.',
    'th.coffee': 'A coffee, and maybe some company.', 'th.quiet': 'I need a quiet hour at home.', 'th.lowFood': 'I am low on food at home.', 'th.see': 'I would like to see {who}.', 'th.extraHour': 'I could put in an extra hour of work.',
    // ----- routine brain: spoken lines -----
    'hi.morning': 'Good morning', 'hi.day': 'Hello', 'hi.evening': 'Good evening',
    'say.meet0': "{hi} I don't think we've met. I'm {name}.", 'say.meet1': "{hi} Nice to meet you. I'm {name}.", 'say.hiName': '{hi}, {name}!',
    'say.goodToSee': '{hi} Good to see you, {name}.', 'say.howDay': '{hi}. How is your day going?', 'say.hoping': '{hi} I was hoping to run into you.',
    'say.hungry': "I am getting hungry. I can't think about much else.", 'say.tired': 'I am ready for bed, to be honest.',
    'say.morning': "Lovely morning, isn't it?", 'say.afternoon': 'The afternoon is flying by.', 'say.evening': 'What a calm evening.',
    'say.guess': 'Guess what. {fact}.', 'say.sawIt': 'I saw it myself: {fact}.', 'say.didYouHear': 'Did you hear? {from} told me that {fact}.',
    // ----- diary -----
    'd.today': 'Today I was {list}.', 'd.quiet': 'A quiet day.', 'd.talked': 'I talked with {list}.', 'd.coins': 'I have {n} coins.', 'd.coinsUp': 'I have {n} coins (up {d} today).', 'd.coinsDown': 'I have {n} coins (down {d} today).',
    'd.news': 'News of the day: {fact}.', 'd.feel': 'I feel {mood}.',
  },
  zh: {
    'time.am': '上午{h}:{mm}', 'time.pm': '下午{h}:{mm}', 'time.stamp': '第{day}天 {time}', 'time.day': '第{day}天',
    'sep.comma': '、', 'sep.and': '、', 'sep.then': '，然后', 'sep.sent': '',
    'doc.title': 'Agent Town 原型',
    'map.apartments': '枫叶公寓', 'map.two': '{a}和{b}的家', 'map.home': '{name}的家', 'map.inside': '{name}在屋里，{act}',
    'sign.ARCADE': '电玩', 'sign.ATM': '取款机', 'sign.BAKERY': '面包店', 'sign.BEACH': '海滩', 'sign.BOOK CAFÉ': '书咖', 'sign.BOOKS': '书店',
    'sign.BUS': '公交', 'sign.BUS DEPOT': '公交站', 'sign.CAFÉ': '咖啡馆', 'sign.CARGO': '货运', 'sign.CINEMA': '影院', 'sign.CLUB': '俱乐部',
    'sign.COLLEGE': '学院', 'sign.DORM': '宿舍', 'sign.EMERGENCY': '急诊', 'sign.ER': '急诊', 'sign.FACTORY': '工厂', 'sign.FARM': '农场',
    'sign.FIRE': '消防', 'sign.FISH': '鱼市', 'sign.FLOWERS': '花店', 'sign.FOR SALE': '出售', 'sign.GARAGE': '修车', 'sign.GROCERY': '杂货店',
    'sign.GYM': '健身', 'sign.HALL': '礼堂', 'sign.HANGAR': '机库', 'sign.HARBOR': '港口', 'sign.HOSPITAL': '医院', 'sign.LAB': '实验室',
    'sign.LAKE': '湖畔', 'sign.LIBRARY': '图书馆', 'sign.MARKET': '超市', 'sign.MARKET HALL': '集市大厅', 'sign.METAL': '金工', 'sign.MUSEUM': '博物馆',
    'sign.NEWS': '报亭', 'sign.NOODLES': '面馆', 'sign.OPEN': '营业', 'sign.PAINT': '画坊', 'sign.PARK': '公园', 'sign.PEAK': '山峰',
    'sign.PETS': '宠物店', 'sign.PLAT 1': '一号站台', 'sign.POLICE': '警局', 'sign.POST': '邮局', 'sign.PRINT': '印刷', 'sign.RECYCLE': '回收站',
    'sign.REX': '小旺', 'sign.SCHOOL': '学校', 'sign.SEAFOOD': '海鲜', 'sign.SHOPS': '商店', 'sign.SITE OFFICE': '工地办', 'sign.SOLD': '已售',
    'sign.SORTING': '分拣', 'sign.STATION': '车站', 'sign.STUDY CAFÉ': '自习咖', 'sign.TACOS': '卷饼', 'sign.TEL': '电话亭', 'sign.TICKETS': '售票',
    'sign.TOOLS': '五金', 'sign.TOWN': '小镇', 'sign.VET': '兽医', 'sign.WATER': '水厂', 'sign.WOOD': '木工', 'sign.WORKS': '工坊',
    'bs.none': '只有日常脑，没有 AI 连接。', 'bs.checking': '正在检查 AI 连接。',
    'bs.failed': '它最近几次 AI 调用都失败了，暂时靠日常脑生活。',
    'bs.waiting': '正在等它的第一次 AI 思考。', 'bs.stale': '有一阵子没有 AI 思考了，它很快会再试一次。',
    'bs.pure': '靠日常脑生活：按自己的作息、需求和习惯行事。',
    'bs.ok': 'AI 已连接。到了重要时刻，它会自己思考。',
    'ui.inColor': '彩色', 'ui.routine': '日常脑', 'ui.bw': '黑白',
    'bar.hunger': '饱腹', 'bar.energy': '精力', 'bar.social': '陪伴', 'bar.fun': '乐趣',
    // ----- every zone, street and landscape on the map (tooltips) -----
    'area.Pine Mountains': '松林雪山', 'area.Pass Road': '山口路', 'area.Meadow': '草甸', 'area.Gull Bay': '海鸥湾', 'area.Fern Forest': '蕨林', 'area.Campground': '山林营地',
    'area.Mirror Lake': '镜湖', 'area.Windy Hill': '风之丘', 'area.Lakeside Grove': '湖畔树林', 'area.Whisper Woods': '低语森林', 'area.Green Acres': '青禾农田', 'area.Silver River': '银溪',
    'area.Lake Street': '湖街', 'area.Lakeside Park': '湖畔公园', 'area.Water Works': '水厂', 'area.Ring Road': '环路', 'area.Sunny Beach': '阳光海滩', 'area.Maple Apartments': '枫叶公寓',
    'area.School Street': '学校街', 'area.School': '学校', 'area.Library': '图书馆', 'area.Lakeview College': '湖景学院', 'area.Market Street': '集市街', 'area.Hospital': '医院',
    'area.Empty lot': '空地', 'area.Seaside Villas': '海滨别墅', 'area.Coast Road': '海岸路', 'area.Cemetery': '墓园', 'area.Orchard Street': '果园街', 'area.Farm Village': '农庄村',
    'area.Old Town Houses': '老城住宅区', 'area.Downtown Shops': '市中心商店街', 'area.Town Hall': '市政厅', 'area.Post Office': '邮局', 'area.Police': '警察局', 'area.Office Block': '办公区',
    'area.Bus Depot': '公交总站', 'area.Farm plot': '农用地', 'area.Fire Station': '消防站', 'area.Main Avenue': '主大道', 'area.Sunset Desert': '日落沙漠', 'area.Desert Road': '沙漠路',
    'area.Garden Houses': '花园住宅区', 'area.House lot': '住宅地块', 'area.Central Park': '中央公园', 'area.Market Square': '集市广场', 'area.Clinic': '诊所', 'area.Bayview Apartments': '海湾公寓',
    'area.Harbor Street Shops': '港街商铺', 'area.Harbor': '港口', 'area.Wind Farm': '风力发电场', 'area.Solar Field': '光伏发电场', 'area.Park Street': '公园街', 'area.Sports Field': '运动场',
    'area.South Houses': '南区住宅', 'area.Station Shops': '车站商铺', 'area.Harbor Row Houses': '港畔排屋', 'area.Open Sea': '外海', 'area.Shell Beach': '贝壳海滩', 'area.Waste and Recycling': '回收站',
    'area.Workshops': '工坊区', 'area.Train Station': '火车站', 'area.Factory': '工厂', 'area.Oasis': '沙漠绿洲', 'area.Sand Line railway': '沙线铁路', 'area.South Fields': '南部田野',
    'area.Kite Hill Woods': '风筝山树林', 'area.Airfield': '小型机场', 'area.Kite Hill': '风筝山',
    'pl.cafe': '市中心咖啡馆', 'pl.grocery': '市中心超市', 'pl.school': '学校', 'pl.clinic': '诊所',
    'pl.park': '中央公园', 'pl.pond': '中央公园池塘', 'pl.beach': '阳光海滩', 'pl.grove': '湖畔树林',
    'pl.townhall': '市政厅', 'pl.post': '邮局', 'pl.bakery': '市中心面包店', 'pl.library': '图书馆',
    'pl.market': '集市广场', 'pl.harbor': '港口', 'pl.station': '火车站', 'pl.sports': '运动场', 'pl.lakeside': '湖畔公园',
    'pl.street': '主大道', 'pl.home': '家', 'pl.town': '镇上',
    'pl.downtown': '市中心商店街', 'pl.maple_apts': '枫叶公寓', 'pl.old_town': '老城住宅区', 'pl.garden_houses': '花园住宅区',
    'pl.bayview': '海湾公寓', 'pl.south_houses': '南区住宅', 'pl.harbor_row': '港畔排屋', 'pl.seaside_villas': '海滨别墅',
    'pl.farm_village': '农庄村', 'pl.harbor_shops': '港街商铺', 'pl.office_block': '办公区', 'pl.station_shops': '车站商铺',
    'pl.college': '湖景学院', 'pl.hospital': '医院', 'pl.police': '警察局', 'pl.fire_station': '消防站',
    'pl.bus_depot': '公交总站', 'pl.solar_field': '光伏发电场', 'pl.wind_farm': '风力发电场', 'pl.water_works': '水厂',
    'pl.recycling': '回收站', 'pl.airfield': '小型机场', 'pl.campground': '山林营地', 'pl.cemetery': '墓园',
    'pl.workshops': '工坊区', 'pl.factory': '工厂', 'pl.river': '银溪', 'pl.mountains': '松林雪山',
    'pl.desert': '日落沙漠', 'pl.oasis': '沙漠绿洲', 'pl.farmland': '青禾农田', 'pl.hills': '山丘',
    'lab.cafe': '咖啡馆', 'lab.grocery': '超市', 'lab.school': '学校', 'lab.clinic': '诊所',
    'lab.park': '中央公园', 'lab.pond': '公园池塘', 'lab.beach': '阳光海滩', 'lab.grove': '湖畔树林',
    'lab.townhall': '市政厅', 'lab.post': '邮局', 'lab.bakery': '面包店', 'lab.library': '图书馆',
    'lab.market': '集市广场', 'lab.harbor': '港口', 'lab.station': '火车站', 'lab.sports': '运动场', 'lab.lakeside': '湖畔公园',
    'at.cafe': '在市中心咖啡馆', 'at.grocery': '在市中心超市', 'at.school': '在学校', 'at.clinic': '在诊所',
    'at.park': '在中央公园', 'at.pond': '在公园池塘边', 'at.beach': '在阳光海滩', 'at.grove': '在湖畔树林',
    'at.townhall': '在市政厅', 'at.post': '在邮局', 'at.bakery': '在市中心面包店', 'at.library': '在图书馆',
    'at.market': '在集市广场', 'at.harbor': '在港口', 'at.station': '在火车站', 'at.sports': '在运动场', 'at.lakeside': '在湖畔公园',
    'at.street': '在主大道', 'at.home': '在家', 'at.town': '在镇上',
    'at.downtown': '在市中心商店街', 'at.maple_apts': '在枫叶公寓', 'at.old_town': '在老城住宅区', 'at.garden_houses': '在花园住宅区',
    'at.bayview': '在海湾公寓', 'at.south_houses': '在南区住宅', 'at.harbor_row': '在港畔排屋', 'at.seaside_villas': '在海滨别墅',
    'at.farm_village': '在农庄村', 'at.harbor_shops': '在港街商铺', 'at.office_block': '在办公区', 'at.station_shops': '在车站商铺',
    'at.college': '在湖景学院', 'at.hospital': '在医院', 'at.police': '在警察局', 'at.fire_station': '在消防站',
    'at.bus_depot': '在公交总站', 'at.solar_field': '在光伏发电场', 'at.wind_farm': '在风力发电场', 'at.water_works': '在水厂',
    'at.recycling': '在回收站', 'at.airfield': '在小型机场', 'at.campground': '在山林营地', 'at.cemetery': '在墓园',
    'at.workshops': '在工坊区', 'at.factory': '在工厂', 'at.river': '在银溪边', 'at.mountains': '在松林雪山',
    'at.desert': '在日落沙漠', 'at.oasis': '在沙漠绿洲', 'at.farmland': '在青禾农田', 'at.hills': '在山丘上',
    'mood.asleep': '睡着了', 'mood.hungry': '肚子饿', 'mood.sleepy': '犯困', 'mood.lonely': '有点孤单', 'mood.cheerful': '很开心', 'mood.content': '挺满足', 'mood.low': '有点低落', 'mood.worn': '累坏了',
    'rel.stranger': '陌生人', 'rel.friend': '朋友', 'rel.well': '挺熟的人', 'rel.acq': '点头之交',
    'role.baker': '面包师', 'role.mail carrier': '邮递员', 'role.clerk': '店员', 'role.grocer': '杂货店老板', 'role.barista': '咖啡师', 'role.teacher': '老师', 'role.nurse': '护士', 'role.student': '学生', 'role.fisher': '渔夫', 'role.gardener': '园丁',
    'someone': '有人', 'p.someone': '别人',
    // 动作短语都能接在“正”后面，例如“小美正在家睡觉”
    'act.thinking': '在想接下来做什么', 'act.seek': '在找{who}', 'act.goHome': '往家走', 'act.goWork': '在去上班的路上', 'act.walkTo': '往{place}走',
    'act.class': '在学校上课', 'act.mail': '在送信', 'act.fish': '在池塘钓鱼', 'act.work': '{at}当{role}', 'act.out': '在外面转悠', 'act.talk': '正在和{who}聊天',
    'act.sleep': '在家睡觉', 'act.eat_home': '在家吃饭', 'act.eat_cafe': '在咖啡馆吃饭', 'act.coffee': '在咖啡馆喝咖啡', 'act.shop': '在杂货店买吃的', 'act.rest': '在家休息',
    'act.relax.park': '在中央公园放松', 'act.relax.pond': '坐在公园池塘边', 'act.relax.beach': '在阳光海滩散步', 'act.relax.grove': '在湖畔树林探险',
    'act.relax.cafe': '在市中心咖啡馆附近闲逛', 'act.relax.grocery': '在市中心超市里逛逛', 'act.relax.school': '在学校转转', 'act.relax.clinic': '顺路去诊所看看',
    'act.relax.townhall': '在市政厅广场转转', 'act.relax.post': '顺路去邮局看看', 'act.relax.bakery': '在面包店门口闻着面包香', 'act.relax.library': '在图书馆安静看书',
    'act.relax.market': '在集市广场逛摊位', 'act.relax.harbor': '在港口看船', 'act.relax.station': '在火车站看火车', 'act.relax.sports': '在运动场活动筋骨', 'act.relax.lakeside': '在镜湖边散步',
    'j.is': '{name}正{act}。', 'j.fact': '{fact}。', 'j.told': '{a}告诉{b}：{fact}。', 'j.metTalked': '{a}和{b}第一次见面，{at}聊了聊。', 'j.line': '{who}：“{line}”',
    'j.noticed': '{name}注意到：{fact}。', 'j.overheard': '{name}无意中听到：{fact}。', 'j.wasTold': '{name}听说：{fact}。',
    'j.met': '{a}认识了{b}，{kind}。', 'j.talked': '{a}{at}和{b}聊了聊。',
    'j.helloNoAnswer': '{name}向{who}打了招呼，对方没有回应。', 'j.choseNot': '{name}没有理会{who}。',
    'j.rent': '{name}交了 {n} 金币房租。',
    'mem.sawThat': '我亲眼看到：{fact}。', 'mem.saidThat': '{who}说：{fact}。', 'mem.overheard': '无意中听到{who}对{to}说：“{line}”',
    'mem.sawFirst': '第一次{at}见到{who}。', 'mem.met': '认识了{name}，{kind}。', 'mem.noAnswer': '我打了招呼，{who}没有回应。', 'mem.talked': '{at}和{name}聊了聊。',
    'f.bought': '{name}在杂货店买了 {n} 顿饭的食材', 'f.bought.me': '我在杂货店买了 {n} 顿饭的食材',
    'f.fish': '{name}在池塘钓到一条 {n} 厘米的鱼', 'f.fish.me': '我在池塘钓到一条 {n} 厘米的鱼',
    'f.friends': '{a}和{b}成了好朋友',
    'seed.scarf': '有人把一条红围巾落在{place}的长椅上了', 'seed.cake': '咖啡馆新出了梅子蛋糕，{n} 金币一块', 'seed.bottle': '有个装着信的瓶子漂到了{place}',
    'seed.ducklings': '池塘里来了 {n} 只小鸭子', 'seed.apples': '这周杂货店的苹果便宜了 {n} 金币', 'seed.lantern': '学校打算 {n} 天后办一场灯笼晚会',
    'seed.checkups': '诊所这周免费体检', 'seed.nest': '小树林里有个鸟窝，里面有 {n} 颗蛋',
    'th.bed': '不早了，该睡觉啦。', 'th.nap': '眼睛都快睁不开了，先打个盹吧。', 'th.hungry': '真的好饿，先吃饭要紧。', 'th.lunch': '午休时间到。',
    'th.extra': '今天多干一会儿吧。', 'th.work': '该上班了。我可是{role}。', 'th.eat': '该吃点东西了。', 'th.planned': '这是我早就想好空闲时要做的事。',
    'th.join': '{a}{b}', 'th.cafeGood': '去咖啡馆吃好像不错。', 'th.cupboard': '家里没吃的了，先去趟杂货店。', 'th.eatHome': '就在家吃吧。',
    'th.park': '去中央公园待一会儿，对我有好处。', 'th.pond': '想去公园池塘边坐坐。', 'th.beach': '我想去阳光海滩看看海。', 'th.grove': '不知道湖畔树林今天有什么新鲜事。',
    'th.townhall': '去市政厅看看有什么新告示吧。', 'th.post': '顺路去邮局看看吧。', 'th.bakery': '隔着老远就闻到面包店的香气了。', 'th.library': '去图书馆安静看会儿书挺不错的。',
    'th.market': '集市广场这会儿肯定很热闹。', 'th.harbor': '想去港口看看海和渔船。', 'th.station': '想去火车站附近走走。', 'th.sports': '去运动场透透气也不错。', 'th.lakeside': '沿镜湖散散步会很舒服。',
    'th.coffee': '喝杯咖啡，说不定还能找人聊聊天。', 'th.quiet': '我需要在家安静待一会儿。', 'th.lowFood': '家里吃的不多了。', 'th.see': '想去见见{who}。', 'th.extraHour': '我可以再多干一个小时。',
    'hi.morning': '早上好', 'hi.day': '你好', 'hi.evening': '晚上好',
    'say.meet0': '{hi}我们好像还没见过吧？我叫{name}。', 'say.meet1': '{hi}很高兴认识你，我叫{name}。', 'say.hiName': '{hi}，{name}！',
    'say.goodToSee': '{hi}见到你真好，{name}。', 'say.howDay': '{hi}。今天过得怎么样？', 'say.hoping': '{hi}我正想着能不能碰到你呢。',
    'say.hungry': '我有点饿了，满脑子都是吃的。', 'say.tired': '说实话，我只想回去睡觉了。',
    'say.morning': '今天早上天气真好，是吧？', 'say.afternoon': '下午过得可真快。', 'say.evening': '今晚真安静啊。',
    'say.guess': '你猜怎么着？{fact}。', 'say.sawIt': '我亲眼看到的：{fact}。', 'say.didYouHear': '你听说了吗？{from}告诉我，{fact}。',
    'd.today': '今天我{list}。', 'd.quiet': '平平静静的一天。', 'd.talked': '我和{list}聊了天。', 'd.coins': '我现在有 {n} 金币。', 'd.coinsUp': '我现在有 {n} 金币（今天多了 {d}）。', 'd.coinsDown': '我现在有 {n} 金币（今天少了 {d}）。',
    'd.news': '今天的新鲜事：{fact}。', 'd.feel': '我现在{mood}。',
  },
  ja: {
    'time.am': '午前{h}:{mm}', 'time.pm': '午後{h}:{mm}', 'time.stamp': '{day}日目 {time}', 'time.day': '{day}日目',
    'sep.comma': '・', 'sep.and': 'と', 'sep.then': '、それから', 'sep.sent': '',
    'doc.title': 'Agent Town プロトタイプ',
    'map.apartments': 'メープルアパート', 'map.two': '{a}と{b}の家', 'map.home': '{name}の家', 'map.inside': '{name}は室内で{act}',
    'sign.ARCADE': 'ゲーム', 'sign.ATM': 'ATM', 'sign.BAKERY': 'パン屋', 'sign.BEACH': 'ビーチ', 'sign.BOOK CAFÉ': 'ブックカフェ', 'sign.BOOKS': '書店',
    'sign.BUS': 'バス', 'sign.BUS DEPOT': 'バス車庫', 'sign.CAFÉ': 'カフェ', 'sign.CARGO': '貨物', 'sign.CINEMA': '映画館', 'sign.CLUB': 'クラブ',
    'sign.COLLEGE': '学院', 'sign.DORM': '寮', 'sign.EMERGENCY': '救急', 'sign.ER': '救急', 'sign.FACTORY': '工場', 'sign.FARM': '農場',
    'sign.FIRE': '消防', 'sign.FISH': '魚市場', 'sign.FLOWERS': '花屋', 'sign.FOR SALE': '売地', 'sign.GARAGE': '整備', 'sign.GROCERY': '食料品',
    'sign.GYM': 'ジム', 'sign.HALL': 'ホール', 'sign.HANGAR': '格納庫', 'sign.HARBOR': '港', 'sign.HOSPITAL': '病院', 'sign.LAB': '研究室',
    'sign.LAKE': '湖畔', 'sign.LIBRARY': '図書館', 'sign.MARKET': 'スーパー', 'sign.MARKET HALL': '市場ホール', 'sign.METAL': '金工', 'sign.MUSEUM': '博物館',
    'sign.NEWS': '売店', 'sign.NOODLES': '麺処', 'sign.OPEN': '営業中', 'sign.PAINT': '画材', 'sign.PARK': '公園', 'sign.PEAK': '山頂',
    'sign.PETS': 'ペット', 'sign.PLAT 1': '1番線', 'sign.POLICE': '警察', 'sign.POST': '郵便局', 'sign.PRINT': '印刷', 'sign.RECYCLE': 'リサイクル',
    'sign.REX': 'レックス', 'sign.SCHOOL': '学校', 'sign.SEAFOOD': '海鮮', 'sign.SHOPS': '商店街', 'sign.SITE OFFICE': '現場事務所', 'sign.SOLD': '売却済',
    'sign.SORTING': '仕分け', 'sign.STATION': '駅', 'sign.STUDY CAFÉ': '勉強カフェ', 'sign.TACOS': 'タコス', 'sign.TEL': '電話', 'sign.TICKETS': '切符',
    'sign.TOOLS': '工具', 'sign.TOWN': 'タウン', 'sign.VET': '動物病院', 'sign.WATER': '浄水場', 'sign.WOOD': '木工', 'sign.WORKS': '工房',
    'bs.none': '日常ルーチンのみ。AIには接続していません。', 'bs.checking': 'AI接続を確認中。',
    'bs.failed': '直近のAI応答に失敗したため、いまは日常ルーチンで動いています。',
    'bs.waiting': '最初のAI思考を待っています。', 'bs.stale': 'しばらくAI思考がありません。まもなく再試行します。',
    'bs.pure': '日常ルーチンで生活しています：自分の予定・欲求・習慣に従います。',
    'bs.ok': 'AI接続済み。大切な瞬間に自分で考えます。',
    'ui.inColor': 'カラー', 'ui.routine': '日常ルーチン', 'ui.bw': 'モノクロ',
    'bar.hunger': '空腹', 'bar.energy': '体力', 'bar.social': '交流', 'bar.fun': '楽しさ',
    'area.Pine Mountains': '松林の山並み', 'area.Pass Road': '峠道', 'area.Meadow': '草原', 'area.Gull Bay': 'カモメ湾', 'area.Fern Forest': 'シダの森', 'area.Campground': 'キャンプ場',
    'area.Mirror Lake': '鏡湖', 'area.Windy Hill': '風の丘', 'area.Lakeside Grove': '湖畔の林', 'area.Whisper Woods': 'ささやきの森', 'area.Green Acres': '緑の農地', 'area.Silver River': '銀川',
    'area.Lake Street': '湖通り', 'area.Lakeside Park': '湖畔公園', 'area.Water Works': '浄水場', 'area.Ring Road': '環状道路', 'area.Sunny Beach': 'ひだまり海岸', 'area.Maple Apartments': 'メープルアパート',
    'area.School Street': '学校通り', 'area.School': '学校', 'area.Library': '図書館', 'area.Lakeview College': 'レイクビュー学院', 'area.Market Street': '市場通り', 'area.Hospital': '病院',
    'area.Empty lot': '空き地', 'area.Seaside Villas': '海辺の別荘地', 'area.Coast Road': '海岸道路', 'area.Cemetery': '墓地', 'area.Orchard Street': '果樹園通り', 'area.Farm Village': '農村',
    'area.Old Town Houses': '旧市街の住宅', 'area.Downtown Shops': '中心商店街', 'area.Town Hall': '町役場', 'area.Post Office': '郵便局', 'area.Police': '警察署', 'area.Office Block': 'オフィス街',
    'area.Bus Depot': 'バスターミナル', 'area.Farm plot': '農地', 'area.Fire Station': '消防署', 'area.Main Avenue': '大通り', 'area.Sunset Desert': '夕焼け砂漠', 'area.Desert Road': '砂漠道路',
    'area.Garden Houses': '庭園住宅', 'area.House lot': '住宅用地', 'area.Central Park': '中央公園', 'area.Market Square': '市場広場', 'area.Clinic': '診療所', 'area.Bayview Apartments': 'ベイビューアパート',
    'area.Harbor Street Shops': '港通り商店街', 'area.Harbor': '港', 'area.Wind Farm': '風力発電所', 'area.Solar Field': '太陽光発電所', 'area.Park Street': '公園通り', 'area.Sports Field': '運動場',
    'area.South Houses': '南住宅街', 'area.Station Shops': '駅前商店', 'area.Harbor Row Houses': '港畔の長屋', 'area.Open Sea': '外海', 'area.Shell Beach': '貝殻海岸', 'area.Waste and Recycling': 'リサイクル場',
    'area.Workshops': '工房街', 'area.Train Station': '駅', 'area.Factory': '工場', 'area.Oasis': 'オアシス', 'area.Sand Line railway': '砂線鉄道', 'area.South Fields': '南の畑',
    'area.Kite Hill Woods': '凧の丘の森', 'area.Airfield': '飛行場', 'area.Kite Hill': '凧の丘',
    'pl.cafe': '街のカフェ', 'pl.grocery': '街のスーパー', 'pl.school': '学校', 'pl.clinic': '診療所',
    'pl.park': '中央公園', 'pl.pond': '中央公園の池', 'pl.beach': 'ひだまり海岸', 'pl.grove': '湖畔の林',
    'pl.townhall': '町役場', 'pl.post': '郵便局', 'pl.bakery': '街のパン屋', 'pl.library': '図書館',
    'pl.market': '市場広場', 'pl.harbor': '港', 'pl.station': '駅', 'pl.sports': '運動場', 'pl.lakeside': '湖畔公園',
    'pl.street': '大通り', 'pl.home': '自宅', 'pl.town': '街',
    'pl.downtown': '中心商店街', 'pl.maple_apts': 'メープルアパート', 'pl.old_town': '旧市街の住宅', 'pl.garden_houses': '庭園住宅',
    'pl.bayview': 'ベイビューアパート', 'pl.south_houses': '南住宅街', 'pl.harbor_row': '港畔の長屋', 'pl.seaside_villas': '海辺の別荘地',
    'pl.farm_village': '農村', 'pl.harbor_shops': '港通り商店街', 'pl.office_block': 'オフィス街', 'pl.station_shops': '駅前商店',
    'pl.college': 'レイクビュー学院', 'pl.hospital': '病院', 'pl.police': '警察署', 'pl.fire_station': '消防署',
    'pl.bus_depot': 'バスターミナル', 'pl.solar_field': '太陽光発電所', 'pl.wind_farm': '風力発電所', 'pl.water_works': '浄水場',
    'pl.recycling': 'リサイクル場', 'pl.airfield': '飛行場', 'pl.campground': 'キャンプ場', 'pl.cemetery': '墓地',
    'pl.workshops': '工房街', 'pl.factory': '工場', 'pl.river': '銀川', 'pl.mountains': '松林の山並み',
    'pl.desert': '夕焼け砂漠', 'pl.oasis': 'オアシス', 'pl.farmland': '緑の農地', 'pl.hills': '丘',
    'lab.cafe': 'カフェ', 'lab.grocery': 'スーパー', 'lab.school': '学校', 'lab.clinic': '診療所',
    'lab.park': '中央公園', 'lab.pond': '公園の池', 'lab.beach': 'ひだまり海岸', 'lab.grove': '湖畔の林',
    'lab.townhall': '町役場', 'lab.post': '郵便局', 'lab.bakery': 'パン屋', 'lab.library': '図書館',
    'lab.market': '市場広場', 'lab.harbor': '港', 'lab.station': '駅', 'lab.sports': '運動場', 'lab.lakeside': '湖畔公園',
    'at.cafe': '街のカフェで', 'at.grocery': '街のスーパーで', 'at.school': '学校で', 'at.clinic': '診療所で',
    'at.park': '中央公園で', 'at.pond': '中央公園の池のほとりで', 'at.beach': 'ひだまり海岸で', 'at.grove': '湖畔の林で',
    'at.townhall': '町役場で', 'at.post': '郵便局で', 'at.bakery': '街のパン屋で', 'at.library': '図書館で',
    'at.market': '市場広場で', 'at.harbor': '港で', 'at.station': '駅で', 'at.sports': '運動場で', 'at.lakeside': '湖畔公園で',
    'at.street': '大通りで', 'at.home': '自宅で', 'at.town': '街で',
    'at.downtown': '中心商店街で', 'at.maple_apts': 'メープルアパートで', 'at.old_town': '旧市街の住宅で', 'at.garden_houses': '庭園住宅で',
    'at.bayview': 'ベイビューアパートで', 'at.south_houses': '南住宅街で', 'at.harbor_row': '港畔の長屋で', 'at.seaside_villas': '海辺の別荘地で',
    'at.farm_village': '農村で', 'at.harbor_shops': '港通り商店街で', 'at.office_block': 'オフィス街で', 'at.station_shops': '駅前商店で',
    'at.college': 'レイクビュー学院で', 'at.hospital': '病院で', 'at.police': '警察署で', 'at.fire_station': '消防署で',
    'at.bus_depot': 'バスターミナルで', 'at.solar_field': '太陽光発電所で', 'at.wind_farm': '風力発電所で', 'at.water_works': '浄水場で',
    'at.recycling': 'リサイクル場で', 'at.airfield': '飛行場で', 'at.campground': 'キャンプ場で', 'at.cemetery': '墓地で',
    'at.workshops': '工房街で', 'at.factory': '工場で', 'at.river': '銀川のほとりで', 'at.mountains': '松林の山並みで',
    'at.desert': '夕焼け砂漠で', 'at.oasis': 'オアシスで', 'at.farmland': '緑の農地で', 'at.hills': '丘で',
    'mood.asleep': '就寝中', 'mood.hungry': 'お腹ぺこぺこ', 'mood.sleepy': '眠い', 'mood.lonely': '少しさみしい', 'mood.cheerful': 'ご機嫌', 'mood.content': '穏やか', 'mood.low': '少ししょんぼり', 'mood.worn': 'くたくた',
    'rel.stranger': '初対面の人', 'rel.friend': '友だち', 'rel.well': '顔なじみ', 'rel.acq': '知り合い',
    'role.baker': 'パン職人', 'role.mail carrier': '郵便配達員', 'role.clerk': '店員', 'role.grocer': '八百屋', 'role.barista': 'バリスタ', 'role.teacher': '先生', 'role.nurse': '看護師', 'role.student': '生徒', 'role.fisher': '漁師', 'role.gardener': '庭師',
    'someone': '誰か', 'p.someone': '誰か',
    'act.thinking': '次の行動を考え中', 'act.seek': '{who}を探し中', 'act.goHome': '帰宅中', 'act.goWork': '出勤中', 'act.walkTo': '{place}へ移動中',
    'act.class': '学校で授業中', 'act.mail': '郵便配達中', 'act.fish': '池で釣り中', 'act.work': '{at}{role}の仕事中', 'act.out': '街をぶらぶら中', 'act.talk': '{who}とおしゃべり中',
    'act.sleep': '自宅で就寝中', 'act.eat_home': '自宅で食事中', 'act.eat_cafe': 'カフェで食事中', 'act.coffee': 'カフェでコーヒー中', 'act.shop': 'スーパーで買い物中', 'act.rest': '自宅で休憩中',
    'act.relax.park': '中央公園でのんびり中', 'act.relax.pond': '公園の池のほとりでひと休み中', 'act.relax.beach': 'ひだまり海岸を散歩中', 'act.relax.grove': '湖畔の林を散策中',
    'act.relax.cafe': '街のカフェでくつろぎ中', 'act.relax.grocery': '街のスーパーをぶら見中', 'act.relax.school': '学校を見て回り中', 'act.relax.clinic': '診療所に立ち寄り中',
    'act.relax.townhall': '町役場広場を散策中', 'act.relax.post': '郵便局に立ち寄り中', 'act.relax.bakery': 'パン屋の香りを楽しんでいます', 'act.relax.library': '図書館で静かに読書中',
    'act.relax.market': '市場広場の露店を見て回り中', 'act.relax.harbor': '港で船を眺め中', 'act.relax.station': '駅で列車を眺め中', 'act.relax.sports': '運動場でストレッチ中', 'act.relax.lakeside': '鏡湖のほとりを散歩中',
    'j.is': '{name}は{act}。', 'j.fact': '{fact}。', 'j.told': '{a}が{b}に伝えました：「{fact}」。', 'j.metTalked': '{a}と{b}が初めて出会い、{at}おしゃべりしました。', 'j.line': '{who}：「{line}」',
    'j.noticed': '{name}は気づきました：{fact}。', 'j.overheard': '{name}は小耳に挟みました：{fact}。', 'j.wasTold': '{name}は聞きました：{fact}。',
    'j.met': '{a}は{kind}の{b}と知り合いました。', 'j.talked': '{a}は{at}{b}と話しました。',
    'j.helloNoAnswer': '{name}は{who}に挨拶しましたが、返事はありませんでした。', 'j.choseNot': '{name}は{who}に返事をしませんでした。',
    'j.rent': '{name}は家賃として{n}コイン払いました。',
    'mem.sawThat': '自分の目で見ました：{fact}。', 'mem.saidThat': '{who}が言っていました：{fact}。', 'mem.overheard': '{who}が{to}に言うのを聞きました：「{line}」',
    'mem.sawFirst': '{at}初めて{who}を見かけました。', 'mem.met': '{kind}の{name}と出会いました。', 'mem.noAnswer': '挨拶したけれど、{who}は返事をしてくれませんでした。', 'mem.talked': '{at}{name}と話しました。',
    'f.bought': '{name}はスーパーで{n}食分の食料を買いました', 'f.bought.me': 'スーパーで{n}食分の食料を買いました',
    'f.fish': '{name}は池で{n}センチの魚を釣りました', 'f.fish.me': '池で{n}センチの魚を釣りました',
    'f.friends': '{a}と{b}は仲良しになりました',
    'seed.scarf': '誰かが{place}のベンチに赤いマフラーを忘れたそうです', 'seed.cake': 'カフェに新作の梅ケーキが出たそうです（{n}コイン）', 'seed.bottle': '手紙の入った瓶が{place}に流れ着いたそうです',
    'seed.ducklings': '池にカモのヒナが{n}羽いるそうです', 'seed.apples': '今週スーパーのリンゴが{n}コイン安いそうです', 'seed.lantern': '学校が{n}日後に提灯の夕べを計画しているそうです',
    'seed.checkups': '診療所で今週無料の健康診断をしているそうです', 'seed.nest': '林に卵が{n}個入った鳥の巣があるそうです',
    'th.bed': 'もう遅い。寝る時間だ。', 'th.nap': '目が閉じてしまいそう。まずひと眠りしよう。', 'th.hungry': 'すごくお腹が空いた。まずはごはん。', 'th.lunch': 'お昼休みだ。',
    'th.extra': '今日はもう少し仕事を頑張ろう。', 'th.work': '仕事の時間だ。私は{role}だからね。', 'th.eat': '何か食べようかな。', 'th.planned': '空き時間にしようと決めていたことだ。',
    'th.join': '{a}{b}', 'th.cafeGood': 'カフェで食べるのもよさそう。', 'th.cupboard': '戸棚が空っぽだ。先にスーパーへ行こう。', 'th.eatHome': '家で食べよう。',
    'th.park': '中央公園でのんびりしたら気分転換になりそう。', 'th.pond': '池のほとりで座って過ごしたいな。', 'th.beach': 'ひだまり海岸で海を見たいな。', 'th.grove': '湖畔の林に今日何かあるかな。',
    'th.townhall': '町役場の掲示板を見てこよう。', 'th.post': '郵便局に寄ってみようかな。', 'th.bakery': 'ここからでもパン屋のいい香りがする。', 'th.library': '図書館で静かに本を読むのもいいな。',
    'th.market': '市場広場はいま賑やかだろうな。', 'th.harbor': '港で船を眺めたいな。', 'th.station': '駅まで散歩してみようかな。', 'th.sports': '運動場で新鮮な空気を吸いたいな。', 'th.lakeside': '鏡湖のほとりを歩けば頭もすっきりするはず。',
    'th.coffee': 'コーヒーを飲んで、誰かと話せたらいいな。', 'th.quiet': '家で静かに過ごす時間が必要だ。', 'th.lowFood': '家の食料が少なくなってきた。', 'th.see': '{who}に会いたいな。', 'th.extraHour': 'もう一時間だけ働こうかな。',
    'hi.morning': 'おはようございます', 'hi.day': 'こんにちは', 'hi.evening': 'こんばんは',
    'say.meet0': '{hi}、はじめましてですよね？私は{name}です。', 'say.meet1': '{hi}、お会いできてうれしいです。{name}といいます。', 'say.hiName': '{hi}、{name}！',
    'say.goodToSee': '{hi}、会えてうれしいよ、{name}。', 'say.howDay': '{hi}。今日はどんな一日ですか？', 'say.hoping': '{hi}、会えるといいなと思っていたんです。',
    'say.hungry': 'お腹が空いてきて、他のことが考えられないよ。', 'say.tired': '正直なところ、もう寝たい気分です。',
    'say.morning': '気持ちのいい朝ですね。', 'say.afternoon': '午後はあっという間ですね。', 'say.evening': '穏やかな夜ですね。',
    'say.guess': '聞いてください。{fact}。', 'say.sawIt': '自分で見たんです：{fact}。', 'say.didYouHear': '聞きましたか？{from}が教えてくれたんですけど、{fact}。',
    'd.today': '今日は{list}をして過ごした。', 'd.quiet': '静かな一日だった。', 'd.talked': '{list}とおしゃべりした。', 'd.coins': '所持金は{n}コイン。', 'd.coinsUp': '所持金は{n}コイン（今日は+{d}）。', 'd.coinsDown': '所持金は{n}コイン（今日は-{d}）。',
    'd.news': '今日のニュース：{fact}。', 'd.feel': '今の気分は{mood}。',
  },
};
// Chinese and Japanese display names and personas. The English ones sit with each resident in DEFS (game1.js) and are copied into STR.en there.
Object.assign(STR.en, OBSERVER_STR.en); Object.assign(STR.zh, OBSERVER_STR.zh); Object.assign(STR.ja, OBSERVER_STR.ja); // the shared observer interface (observer-kit/strings.js)
const ZH_RES = {
  mei: { name: '小美', species: '人类', kind: '一位人类面包师', desc: '一位系着珊瑚色围裙的女士', bio: '温暖、节俭，还有一点害羞。每天早上为咖啡馆烤面包，梦想着开一家自己的面包店。', hi: '哦，你好呀。', tics: ['今天第一炉面包烤得不错。', '我老是数自己的金币，老习惯了。'] },
  biscuit: { name: '饼干', species: '柴犬', kind: '一只负责送信的柴犬', desc: '一只戴着藏青色邮差帽的小狗', bio: '开朗、爱打听，一刻也闲不住。满镇子送信，什么消息都听得到。', hi: '嗨嗨嗨！', tics: ['隔着三条街我就闻到刚出炉的面包啦！', '今天的信好多。我最喜欢信了。'] },
  mochi: { name: '麻薯', species: '猫', kind: '一只在杂货店上班的猫', desc: '一只穿着玫瑰色毛衣的橘猫', bio: '沉稳，有点小傲气，一到晚上就特别好奇。负责杂货店的收银，没人注意时就打个盹。', hi: '嗯。你好。', tics: ['我刚才睡得正香呢。', '收银台边那块晒得到太阳的地方是我的。'] },
  tom: { name: '汤姆', species: '人类', kind: '一位人类杂货店老板', desc: '一位穿背带裤、戴帽子的男士', bio: '经营杂货店。冷幽默，花钱谨慎，一旦信任谁就很讲义气。', hi: '哟，你好。', tics: ['这周的苹果不错。虽然也没人问。', '店可不会自己开张。'] },
  momo: { name: '桃桃', species: '小熊猫', kind: '一只当咖啡师的小熊猫', desc: '一只穿绿色马甲的小熊猫', bio: '咖啡馆的咖啡师。爱聊天，心肠好，每一杯都做得很用心。', hi: '嘿，你好呀！', tics: ['尝尝梅子茶吧，是我目前做得最好的一款。', '每个人常点什么，我都记在心里。'] },
  hoot: { name: '呼呼教授', species: '猫头鹰', kind: '一只在学校教书的老猫头鹰', desc: '一只戴眼镜的老猫头鹰', bio: '学校的老师。耐心、严谨，喜欢用文绉绉的词。夜里视力特别好。', hi: '日安。', tics: ['我常说，心里整洁，一天才过得整洁。', '今天早上孩子们可真活泼。'] },
  ines: { name: '伊内丝', species: '人类', kind: '一位人类护士', desc: '一位留着栗色短发的护士', bio: '诊所的护士。干练又体贴，总是叮嘱大家多喝水。', hi: '你好呀，亲爱的。', tics: ['你今天水喝够了吗？', '诊所今天很清静，我就喜欢这样。'] },
  nibbles: { name: '小豆丁', species: '仓鼠', kind: '一只在学校上学的小仓鼠', desc: '一只背着书包的小仓鼠', bio: '学校的小学生。对什么都好奇，零花钱一到手就花光，问题一个接一个。', hi: '嗨！', tics: ['你知道吗？猫头鹰的头几乎能转一整圈！', '我想去荡秋千！'] },
  walt: { name: '老沃', species: '人类', kind: '一位年长的人类渔夫', desc: '一位戴着渔夫帽的老人', bio: '一位老渔夫。话少、有耐心，耳朵有点背。把钓到的鱼卖给咖啡馆。', hi: '嗯。你好。', tics: ['镇子还没醒的时候，鱼最爱咬钩。', '啊？大点声。'] },
  hana: { name: '小花', species: '兔子', kind: '一只照料公园花圃的兔子', desc: '一只戴着花环的白兔', bio: '公园的园丁。温柔、大方，容易受惊。每一朵花的名字都叫得出来。', hi: '呀！你好。', tics: ['喷泉边的郁金香今天开了。', '一有大动静我就会吓一跳，没办法。'] },
};
const JA_RES = {
  mei: { name: 'メイ', species: '人間', kind: '人間のパン職人', desc: 'サンゴ色のエプロンをした女性', bio: '温かく倹約家で少し照れ屋。毎朝カフェのためにパンを焼き、いつか自分のパン屋を開くのが夢。', hi: 'あら、こんにちは。', tics: ['今朝の一番釜はよく焼けたわ。', 'ついコインを数えちゃうの、昔からの癖で。'] },
  biscuit: { name: 'ビスケット', species: '柴犬', kind: '郵便を届ける柴犬', desc: '紺色の配達帽をかぶった子犬', bio: '明るくて噂好き、じっとしていられない性格。街じゅうに手紙を届けるので何でも耳に入る。', hi: 'やっほー！', tics: ['三本先の通りからでも焼きたてパンの匂いがするよ！', '今日も手紙がいっぱい。手紙って大好き！'] },
  mochi: { name: 'モチ', species: 'ネコ', kind: 'スーパーで働くネコ', desc: 'ローズ色のセーターを着た茶トラ猫', bio: '落ち着いて少し誇り高く、夜になると好奇心旺盛。レジを守りつつ、誰も見ていないとうたた寝。', hi: 'ん。こんにちは。', tics: ['さっきまで気持ちよく寝てたのよ。', 'レジ横の日だまりは私の特等席。'] },
  tom: { name: 'トム', species: '人間', kind: '人間の八百屋店主', desc: 'サスペンダーと帽子の男性', bio: 'スーパーの店主。飄々としたユーモアがあり倹約家だが、一度信頼すると義理堅い。', hi: 'やあ、こんにちは。', tics: ['今週のリンゴは上物だぞ。誰も聞かないけどな。', '店は勝手には開かないからな。'] },
  momo: { name: 'モモ', species: 'レッサーパンダ', kind: 'バリスタのレッサーパンダ', desc: '緑のベストを着たレッサーパンダ', bio: 'カフェのバリスタ。おしゃべり好きで親切、一杯ずつ心を込めて淹れる。', hi: 'やあ、こんにちは！', tics: ['梅ティーを飲んでみて、これまでの自信作だよ。', 'みんなのいつもの注文は全部覚えてるんだ。'] },
  hoot: { name: 'フート教授', species: 'フクロウ', kind: '学校で教える年配のフクロウ', desc: '眼鏡をかけた年配のフクロウ', bio: '学校の先生。忍耐強く几帳面で、丁寧な言葉を好む。夜目が利く。', hi: 'ごきげんよう。', tics: ['整った心は整った一日を生む、が口癖でして。', '今朝の生徒たちは実に元気でしたよ。'] },
  ines: { name: 'イネス', species: '人間', kind: '人間の看護師', desc: '栗色のボブヘアの看護師', bio: '診療所の看護師。てきぱきと親切で、いつもみんなに水分補給を促している。', hi: 'こんにちは、元気？', tics: ['今日はちゃんとお水を飲んだ？', '診療所が静かなのがいちばんね。'] },
  nibbles: { name: 'ニブルス', species: 'ハムスター', kind: '学校に通うハムスター', desc: 'ランドセルを背負った小さなハムスター', bio: '学校の生徒。好奇心旺盛で、お小遣いはすぐ使ってしまい、質問が止まらない。', hi: 'やあ！', tics: ['知ってる？フクロウって首がほとんど一周回るんだよ！', 'ブランコに乗りたいな！'] },
  walt: { name: 'ウォルト', species: '人間', kind: '年配の人間の漁師', desc: '釣り帽をかぶった年配の男性', bio: '老漁師。口数は少なく辛抱強く、少し耳が遠い。釣った魚をカフェに卸している。', hi: 'うむ。こんにちは。', tics: ['街が起きる前が一番よく釣れるんだ。', 'ん？もう少し大きな声で頼む。'] },
  hana: { name: 'ハナ', species: 'ウサギ', kind: '公園の花壇を手入れするウサギ', desc: '花冠をつけた白ウサギ', bio: '公園の庭師。優しくておおらかだが少し怖がり。どの花の名前も知っている。', hi: 'わっ、こんにちは。', tics: ['噴水のそばのチューリップが今日咲いたんですよ。', '大きな音がするとすぐ驚いちゃうんです。'] },
};

// ---------- helpers ----------
const WIDE_RE = /[⺀-꓏가-힯豈-﫿︰-﹏＀-￯]/; // CJK and full-width characters
const hasCJK = s => WIDE_RE.test(String(s == null ? '' : s));
// Text length where a Chinese character counts as two Latin letters, so a 200-letter limit is 100 Chinese characters.
function wlen(s) { s = String(s); if (!WIDE_RE.test(s)) return s.length; let n = 0; for (const ch of s) n += ch.length > 1 || WIDE_RE.test(ch) ? 2 : 1; return n; }
function cutW(s, n) { s = String(s); if (!WIDE_RE.test(s)) return s.slice(0, Math.max(0, n)); let out = '', w = 0; for (const ch of s) { w += ch.length > 1 || WIDE_RE.test(ch) ? 2 : 1; if (w > n) break; out += ch; } return out; }
const M = (k, v) => (v ? { k, v } : { k }); // a message: string-table key plus its values
const N = id => ({ n: id });                 // a resident's display name
const Q = (x, c) => ({ x, c });              // a quoted line, clipped to c letters
const isM = x => !!x && typeof x === 'object';
function t(key, vars, lang) {
  lang = lang || LANG;
  let s = STR[lang] && STR[lang][key]; if (s == null) s = STR.en[key]; if (s == null) return String(key);
  return vars ? s.replace(/\{(\w+)\}/g, (m0, k) => (k in vars ? rv(vars[k], lang) : m0)) : s;
}
// Turns a stored value into text in the given language. Plain strings and numbers stay as they are.
function rv(x, lang) {
  if (x == null) return '';
  if (typeof x !== 'object') return String(x);
  let s;
  if (x.k != null) s = t(x.k, x.v, lang);
  else if (x.n != null) s = dispName(x.n, lang);
  else if (x.pl != null) s = regionName(x.pl, lang);
  else if (x.at != null) s = atText(x.at, lang);
  else if (x.tm != null) s = fmtTime(x.tm, lang);
  else if (x.st != null) s = stamp(x.st, lang);
  else if (x.list) s = x.list.map(i => rv(i, lang)).join(t('sep.' + (x.sep || 'comma'), null, lang));
  else s = rv(x.x, lang);
  if (x.c) s = clip(s, x.c);
  if (x.cap) s = cap1(s);
  return s;
}
const show = e => (e.m ? rv(e.m) : e.text); // a stored item: its message if it has one, else the text as written
kitText = s => (STR.en['sign.' + s] ? t('sign.' + s) : s); // signs painted on buildings and props
function initialLang() {
  try { const v = localStorage.getItem(LANG_KEY); if (v === 'en' || v === 'ja' || v === 'zh') return v; } catch (e) {}
  const n = (typeof navigator !== 'undefined' && navigator && navigator.language) || '';
  return /^ja/i.test(n) ? 'ja' : /^zh/i.test(n) ? 'zh' : 'en';
}
const FONT_D = "Fredoka, 'Noto Sans SC', 'Noto Sans JP', sans-serif", FONT_B = "Inter, 'Noto Sans SC', 'Noto Sans JP', sans-serif"; // canvas text
const cjkFontsAsked = new Set();
function loadCjkFont(lang, done) { // Fredoka and Inter have no CJK glyphs; fetch Noto Sans SC / JP the first time Chinese or Japanese is shown
  if (typeof lang === 'function') { done = lang; lang = LANG; }
  const family = lang === 'ja' ? 'Noto+Sans+JP' : 'Noto+Sans+SC';
  const cssFam = lang === 'ja' ? "'Noto Sans JP'" : "'Noto Sans SC'";
  const sample = lang === 'ja' ? '街のカフェ' : '枫叶街咖啡馆';
  if (cjkFontsAsked.has(family)) return; cjkFontsAsked.add(family);
  try {
    const head = document.head || (document.getElementsByTagName && document.getElementsByTagName('head')[0]); if (!head) return;
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;700&display=swap`;
    link.onload = () => { try { if (document.fonts && document.fonts.load) Promise.all([document.fonts.load(`700 12px ${cssFam}`, sample), document.fonts.load(`500 12px ${cssFam}`, sample)]).then(done, done); else done(); } catch (e) {} };
    head.appendChild(link);
  } catch (e) {}
}
