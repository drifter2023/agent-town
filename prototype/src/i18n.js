
// =====================================================================
// Languages: English and Simplified Chinese.
// Every player-visible string lives in STR and is read through t(key, vars).
// The simulation stores messages as { k: key, v: vars } so that the feed, diary and
// recap can be shown again in the other language. Text the player typed, or that the
// AI wrote, is stored as plain text and stays as written.
// =====================================================================
const LANG_KEY = 'agent-town-lang';
let LANG = 'en';
const STR = {
  en: {
    // ----- time, lists -----
    'time.am': '{h}:{mm} AM', 'time.pm': '{h}:{mm} PM', 'time.stamp': 'Day {day}, {time}', 'time.day': 'Day {day}',
    'sep.comma': ', ', 'sep.and': ' and ', 'sep.then': ', then ', 'sep.sent': ' ',
    // ----- page, top bar, start screen -----
    'doc.title': 'Agent Town Prototype',
    'ui.sub': 'Prototype 0.2. A small town where every resident decides for itself. You guide one of them, and you never steer.',
    'ui.lang': 'Language',
    'ui.startTitle': 'Pick your resident',
    'ui.startNote': "You get one resident. You can't move it or choose what it does. You guide it with wishes, leanings, whispers and talk, and it may say no. There is nothing to win; drop in whenever you like and see how its life is going.",
    'ui.startName': 'Name (you can change it)', 'ui.begin': 'Move in', 'ui.starterLine': '{species}, {role}',
    'ui.close': 'Close',
    // ----- map -----
    'ui.worldAria': 'Town diorama',
    'ui.canvasAria': 'A miniature town: homes along Maple Street, a cafe, a grocery shop, a school, a clinic, a park with a pond and a beach. The view follows your resident.',
    'ui.senses': 'Senses', 'ui.sensesTitle': 'Show what your resident can see and hear', 'ui.zoomOut': 'Zoom out', 'ui.zoomIn': 'Zoom in',
    'ui.ringsNote': 'Solid ring: how far your resident sees right now. Dashed ring: how far it hears normal talk. Faint ring: how far it hears a shout. Walls block sight and muffle sound.',
    'ui.where': '{name}: {act}',
    'map.sign': 'AGENT TOWN, MAPLE STREET', 'map.apartments': 'Apartments', 'map.two': '{a} and {b}', 'map.home': "{name}'s home", 'map.inside': '{name} is inside, {act}',
    'sign.CAFÉ': 'CAFÉ', 'sign.GROCERY': 'GROCERY', 'sign.BUS': 'BUS', 'sign.BEACH': 'BEACH', 'sign.PARK': 'PARK', 'sign.TOWN': 'TOWN',
    // ----- town time card -----
    'ui.timeTitle': 'Town time', 'ui.speed': 'Demo speed', 'ui.skip': 'Skip ahead 1 game hour',
    'ui.speedNote': 'The real game runs at 1x: one game day takes 5 real hours, so one game minute is 12.5 seconds. The faster speeds are only here so you can test without waiting.',
    'ui.aiLabel': 'AI thinking', 'ai.on': 'On', 'ai.off': 'Off', 'ai.count': 'AI calls this game hour: {n} of {cap}',
    'ui.aiKeyNote': "In the real game your AI key would live on the server, encrypted. In this prototype the AI is this page's built-in Claude connection. Each AI thought uses your Claude usage, so calls are kept rare: only at important moments, never more than the cap above, and at most 6 per real minute.",
    'ui.colorNote': 'Residents with a working AI connection show in color. Residents on the routine brain alone show in black and white.',
    'ui.reset': 'Start over with a new resident', 'ui.resetArm': 'Press again to erase this town',
    'ai.checking': 'Checking whether AI is available.',
    'ai.unavailable': 'AI is not available in this view, so every resident runs on the routine brain. Everything still works.',
    'ai.switchedOff': 'AI thinking is off. Everyone runs on the routine brain.',
    'ai.onFor': 'AI thinking is on for {list}. The first AI thought asks your permission.',
    'ai.note.bad': "{name}'s last AI answer could not be used, so the routine brain decided instead.",
    'ai.note.off': 'AI is off for this view, so everyone runs on the routine brain from now on.',
    'ai.note.rate': 'You have hit the AI limit for now. AI thinking pauses for a minute; the routine brain carries on.',
    'ai.note.refused': 'An AI thought did not go through. The routine brain decided instead.',
    'ai.note.expired': 'Your Claude sign-in expired. Sign in again to bring AI thinking back.',
    'ai.note.slow': 'An AI thought took too long, so the routine brain decided instead.',
    'ai.note.drop': 'The AI connection dropped for a moment. The routine brain carried on.',
    'bs.none': 'Routine brain only. It has no AI connection.', 'bs.checking': 'Checking the AI connection.',
    'bs.unavailable': 'AI is not available in this view, so it runs on the routine brain.',
    'bs.off': 'AI thinking is switched off, so it runs on the routine brain.',
    'bs.failed': 'Its last AI calls failed, so it runs on the routine brain for now.',
    'bs.waiting': 'Waiting for its first AI thought.', 'bs.stale': 'No AI thought for a while. It will check in again soon.',
    'bs.ok': 'AI connected. It thinks for itself at important moments.',
    'ui.inColor': 'In color', 'ui.bw': 'Black and white',
    // ----- feed, owner panel -----
    'ui.feedTitle': 'Live feed', 'ui.feedNote': 'Only what your resident did, saw, heard or was told.',
    'ui.ownerAria': 'Owner panel', 'ui.meTitle': 'Your resident',
    'me.doing': '{species}, {role}. {act}. Mood: {mood}. {coins} coins, {food} meals at home.',
    'bar.hunger': 'Food', 'bar.energy': 'Energy', 'bar.social': 'Company', 'bar.fun': 'Fun',
    'ui.wishTitle': 'Wishes',
    'ui.wishNote': 'Up to 3 wishes. A wish never forces anything: your resident takes it to heart, comes back to it when a chance appears, and may say no.',
    'ui.wishLabel': 'New wish', 'ui.wishAdd': 'Wish', 'wish.ph': 'Make friends with Tom', 'wish.phFull': 'Three wishes are enough for now',
    'wish.none': 'No wishes yet. Try "Make friends with Tom", "Save 200 coins" or "Visit the beach".',
    'wish.takeBack': 'Take this wish back', 'wish.clear': 'Clear',
    'ws.accepted': 'taken to heart', 'ws.considering': 'thinking it over', 'ws.new': 'waiting for {name} to wake up', 'ws.declined': 'declined', 'ws.done': 'done', 'ws.let go': 'let go',
    'wst.accepted': 'accepted', 'wst.considering': 'considering', 'wst.new': 'new', 'wst.declined': 'declined', 'wst.done': 'done', 'wst.let go': 'let go',
    'ui.leanTitle': 'Leanings', 'ui.leanNote': 'Gentle pulls on everyday choices. Your resident stays 70% itself; the sliders count for 30%.',
    'sl.social': 'Social', 'sl.thrifty': 'Thrifty', 'sl.ambitious': 'Ambitious', 'sl.adventurous': 'Adventurous',
    'ui.whisperTitle': 'Whisper', 'ui.whisperNote': 'A private word to your own resident. It answers in its own voice.', 'ui.whisperPh': 'Whisper something', 'ui.whisperSend': 'Whisper',
    'ui.talkTitle': 'Talk to someone nearby',
    'ui.talkNote': 'You can speak to anyone your resident is close enough to hear. They may ignore you, and others nearby may overhear. At most 6 lines per game hour to each resident.',
    'ui.talkWho': 'Who to talk to', 'ui.talkPh': 'Say something', 'ui.talkSend': 'Say',
    'talk.asleep': '{name} is asleep', 'talk.nobody': 'Nobody is close enough to hear', 'talk.count': '{n} of {cap} lines left for {name} this game hour.',
    'ui.thoughtsTitle': 'Thoughts', 'ui.thoughtsNote': "Why your resident does what it does. Only its own thoughts, never anyone else's.",
    'thm.meta': '{st} · {kind}', 'thm.ai': 'AI thought', 'thm.routine': 'routine brain', 'thm.none': 'No thoughts yet.',
    'ui.diaryTitle': 'Diary', 'ui.diaryNote': 'Written every night at 10 PM.', 'diary.none': 'The first entry comes tonight at 10 PM.',
    // ----- places -----
    'pl.cafe': 'the cafe', 'pl.grocery': 'the grocery shop', 'pl.school': 'the school', 'pl.clinic': 'the clinic', 'pl.park': 'the park', 'pl.pond': 'the pond', 'pl.beach': 'the beach', 'pl.grove': 'the grove',
    'pl.street': 'Maple Street', 'pl.home': 'home', 'pl.town': 'town',
    'lab.cafe': 'Cafe', 'lab.grocery': 'Grocery shop', 'lab.school': 'School', 'lab.clinic': 'Clinic', 'lab.park': 'Park', 'lab.pond': 'Pond', 'lab.beach': 'Beach', 'lab.grove': 'Grove',
    'at.cafe': 'at the cafe', 'at.grocery': 'at the grocery shop', 'at.school': 'at the school', 'at.clinic': 'at the clinic', 'at.park': 'in the park', 'at.pond': 'at the pond', 'at.beach': 'on the beach', 'at.grove': 'in the grove',
    'at.street': 'on Maple Street', 'at.home': 'at home', 'at.town': 'at town',
    // ----- moods, relationships, jobs -----
    'mood.asleep': 'asleep', 'mood.hungry': 'hungry', 'mood.sleepy': 'sleepy', 'mood.lonely': 'lonely', 'mood.cheerful': 'cheerful', 'mood.content': 'content', 'mood.low': 'a bit low', 'mood.worn': 'worn out',
    'rel.stranger': 'a stranger', 'rel.friend': 'a friend', 'rel.well': 'someone it knows fairly well', 'rel.acq': 'an acquaintance',
    'role.baker': 'baker', 'role.mail carrier': 'mail carrier', 'role.clerk': 'clerk', 'role.grocer': 'grocer', 'role.barista': 'barista', 'role.teacher': 'teacher', 'role.nurse': 'nurse', 'role.student': 'student', 'role.fisher': 'fisher', 'role.gardener': 'gardener',
    'visitorWith': 'a visitor with {name}', 'aVisitor': 'A visitor', 'someone': 'Someone', 'p.me': 'me', 'p.someone': 'someone',
    // ----- what a resident is doing -----
    'act.thinking': 'thinking about what to do', 'act.seek': 'looking for {who}', 'act.goHome': 'heading home', 'act.goWork': 'heading to work', 'act.walkTo': 'walking to {place}',
    'act.class': 'in class at the school', 'act.mail': 'delivering the mail', 'act.fish': 'fishing at the pond', 'act.work': 'working as the {role} {at}', 'act.out': 'out and about',
    'act.sleep': 'sleeping at home', 'act.eat_home': 'eating at home', 'act.eat_cafe': 'having a meal at the cafe', 'act.coffee': 'having coffee at the cafe', 'act.shop': 'buying food at the grocery shop', 'act.rest': 'resting at home',
    'act.relax.park': 'relaxing in the park', 'act.relax.pond': 'sitting by the pond', 'act.relax.beach': 'walking on the beach', 'act.relax.grove': 'exploring the grove',
    'act.relax.cafe': 'hanging around the cafe', 'act.relax.grocery': 'looking around the grocery shop', 'act.relax.school': 'looking around the school', 'act.relax.clinic': 'stopping by the clinic',
    // ----- live feed (journal) -----
    'j.is': '{name} is {act}.', 'j.line': '{who}: "{line}"',
    'j.noticed': '{name} noticed that {fact}.', 'j.overheard': '{name} overheard that {fact}.', 'j.wasTold': '{name} was told that {fact}.',
    'j.overheardSay': 'Overheard {who} say to {to}: "{line}"', 'j.caught': 'Caught part of what {who} said: "{line}"', 'j.faint': 'Faint voices somewhere {at}.',
    'j.saw': '{name} saw {who} {at}, {doing}.', 'j.met': '{a} met {b}, {kind}.', 'j.talked': '{a} talked with {b} {at}.',
    'j.helloNoAnswer': '{name} said hello to {who}, who did not answer.', 'j.choseNot': '{name} chose not to answer {who}.',
    'j.wishYes': '{name} took your wish to heart: "{text}"', 'j.wishNo': '{name} said no to your wish: "{text}"', 'j.wishDone': 'Wish fulfilled: "{text}"', 'j.wishLetGo': '{name} let go of your wish: "{text}"', 'j.tookBack': 'You took back the wish "{text}".',
    'j.whisper': 'You whispered to {name}. {name}: "{line}"', 'j.heardYou': '{name} heard you say to {o}: "{line}"',
    'j.rent': '{name} paid {n} coins of rent.', 'j.movedApt': '{name} moved into the apartments on Maple Street.', 'j.movedCottage': '{name} moved into a cottage on Maple Street.',
    // ----- memories (shown on a resident's card; also given to the AI in English) -----
    'mem.sawThat': 'I saw that {fact}.', 'mem.saidThat': '{who} said that {fact}.', 'mem.visitorSaid': 'A visitor travelling with {name} said to me: "{line}"', 'mem.overheard': 'Overheard {who} say to {to}: "{line}"',
    'mem.sawFirst': 'Saw {who} {at} for the first time.', 'mem.met': 'Met {name}, {kind}.', 'mem.noAnswer': '{who} did not answer my hello.', 'mem.talked': 'Talked with {name} {at}.',
    'mem.wishYes': 'I took a wish to heart: "{text}"', 'mem.wishNo': 'I said no to a wish: "{text}"', 'mem.wishDone': 'I did what was wished: "{text}"', 'mem.wishLetGo': 'I let go of a wish: "{text}"', 'mem.whisper': 'My friend whispered to me: "{text}"',
    // ----- facts that travel as gossip (".me" is the first-person form) -----
    'f.bought': "{name} bought {n} meals' worth of food at the grocery shop", 'f.bought.me': "I bought {n} meals' worth of food at the grocery shop",
    'f.fish': '{name} caught a {n} cm fish at the pond', 'f.fish.me': 'I caught a {n} cm fish at the pond',
    'f.saving': '{name} is saving up {n} coins for something', 'f.saving.me': 'I am saving up {n} coins for something',
    'f.friends': '{a} and {b} have become good friends', 'f.visitorTold': "a visitor with {me} told {o}: '{line}'",
    'seed.scarf': 'someone left a red scarf on a bench in {place}', 'seed.cake': 'the cafe has a new plum cake for {n} coins', 'seed.bottle': 'a bottle with a letter inside washed up on {place}',
    'seed.ducklings': 'there are {n} ducklings on the pond', 'seed.apples': 'apples are {n} coins cheaper at the grocery shop this week', 'seed.lantern': 'the school is planning a lantern evening in {n} days',
    'seed.checkups': 'the clinic gives free check-ups this week', 'seed.nest': 'there is a nest with {n} eggs in the grove',
    // ----- routine brain: thoughts -----
    'th.bed': 'It is late. Time for bed.', 'th.nap': 'I can hardly keep my eyes open. A nap first.', 'th.hungry': 'I am really hungry. Food comes first.', 'th.lunch': 'Lunch break.',
    'th.extra': 'A bit of extra work today.', 'th.work': 'Time for work. I am the {role}.', 'th.eat': 'I should eat something.', 'th.planned': 'I planned this for my free time.',
    'th.join': '{a} {b}', 'th.cafeGood': 'The cafe sounds good.', 'th.cupboard': 'The cupboard is empty. Grocery shop first.', 'th.eatHome': 'I will eat at home.',
    'th.park': 'Some time in the park would do me good.', 'th.pond': 'I feel like sitting by the pond.', 'th.beach': 'I want to see the sea.', 'th.grove': 'I wonder what is in the grove today.',
    'th.coffee': 'A coffee, and maybe some company.', 'th.quiet': 'I need a quiet hour at home.', 'th.lowFood': 'I am low on food at home.', 'th.see': 'I would like to see {who}.', 'th.extraHour': 'I could put in an extra hour of work.',
    'th.wishSeek': 'I have not forgotten the wish. I will look for {who}.', 'th.wishVisit': 'There was a wish about {place}. Now is a good moment.', 'th.wishBuy': 'I was asked to pick something up. The shop is open now.',
    // ----- routine brain: spoken lines -----
    'hi.morning': 'Good morning', 'hi.day': 'Hello', 'hi.evening': 'Good evening',
    'say.meet0': "{hi} I don't think we've met. I'm {name}.", 'say.meet1': "{hi} Nice to meet you. I'm {name}.", 'say.hiName': '{hi}, {name}!',
    'say.goodToSee': '{hi} Good to see you, {name}.', 'say.howDay': '{hi}. How is your day going?', 'say.hoping': '{hi} I was hoping to run into you.',
    'say.hungry': "I am getting hungry. I can't think about much else.", 'say.tired': 'I am ready for bed, to be honest.',
    'say.morning': "Lovely morning, isn't it?", 'say.afternoon': 'The afternoon is flying by.', 'say.evening': 'What a calm evening.',
    'say.guess': 'Guess what. {fact}.', 'say.sawIt': 'I saw it myself: {fact}.', 'say.didYouHear': 'Did you hear? {from} told me that {fact}.',
    // ----- routine brain: answers to wishes -----
    'wa.no.forbidden': "No. I won't hurt anyone or take what isn't mine.", 'wa.no.avoid': "No. {T} is my friend, and I don't turn my back on a friend.", 'wa.no.befriend': "I would rather not. {T} and I don't get along.",
    'wa.no.work': 'Not that. I am worn out, and there is more to life than work.', 'wa.no.save': 'I like my small treats too much for that.', 'wa.no.other': "I don't think that is for me.",
    'wa.befriendShy': 'I am a little shy, but all right. I will look for {T} and say hello.', 'wa.befriend': 'Gladly. I will find {T} when I have a free moment.', 'wa.visit': '{T}? Yes, I would like that. I will go when I am free.',
    'wa.avoid': 'If you think so. I will keep my distance from {T}.', 'wa.save': 'Sensible. I will put coins aside until I have {n}.', 'wa.work': 'All right. I can take a couple of extra hours.', 'wa.buy': 'I will pick it up when the shop is open.',
    'wa.open': 'I am not sure how to go about that, but I will keep it in mind.', 'wa.letGo': 'I tried to keep this in mind, but it never came together. I am letting it go.',
    'wn.sees': '{name} sees {who} as {rel}.', 'wn.notTalked': '{name} has not talked with {who} yet.', 'wn.coins': '{a} of {b} coins.', 'wn.waitFree': 'Waiting for a free moment.', 'wn.distance': 'Keeping a distance for a full day.',
    'wn.work': '{n} of 120 extra minutes worked.', 'wn.waitShop': 'Waiting until the shop is open.', 'wn.open': '{name} is keeping it in mind, but does not know how to act on it.',
    // ----- routine brain: answers to whispers and to the visitor -----
    'w.no': "No. I won't do that.", 'w.feel': 'I feel {mood}. {more}', 'w.bitHungry': 'A bit hungry.', 'w.bitTired': 'A bit tired.', 'w.fine': 'Nothing to worry about.', 'w.doing': 'I am {act}.',
    'w.know': 'So far I know {list}.', 'w.knowNone': 'I have not really met anyone yet.', 'w.visit': '{place}? All right, when I have a moment.', 'w.befriend': 'I will say hello to {who} if I see them.',
    'w.avoid': 'Fine. I will steer clear for a while.', 'w.ok': 'All right. I will try.', 'w.hear': 'Mm. I hear you.', 'w.think': 'I will think about it.', 'w.thanks': 'Thank you for telling me.', 'w.mm': 'Mm.',
    'tk.lastSaw': 'I last saw {who} {at} around {time}.', 'tk.someoneLike': 'someone like that', 'tk.notSeen': 'I have not seen them, sorry.', 'tk.quiet': 'Nothing much. It is a quiet town.', 'tk.mood': '{mood}, thanks for asking.',
    'tk.aboutKnown': '{name}? {more}', 'tk.like': 'I like them.', 'tk.talkedLittle': 'We have talked a little.', 'tk.aboutUnknown': "{name}? I don't really know them yet.",
    'tk.hi': '{hi} You must be the visitor who goes around with {name}.', 'tk.q1': "I couldn't say, honestly.", 'tk.q2': 'Hm. I would have to think about that.', 'tk.q3': 'You would have to ask someone else.', 'tk.isThatSo': 'Is that so?', 'tk.iSee': 'I see.',
    'log.you': 'You', 'log.youTo': 'You to {name}', 'log.asleep': '{name} is asleep and does not hear you. Try again after it wakes up.', 'log.far': '{name} is too far away to hear you now.',
    'log.limit': '{name} has heard enough from you this hour. You can say more later.', 'log.noAnswer': '{name} does not answer.',
    // ----- diary -----
    'd.today': 'Today I was {list}.', 'd.quiet': 'A quiet day.', 'd.talked': 'I talked with {list}.', 'd.coins': 'I have {n} coins.', 'd.coinsUp': 'I have {n} coins (up {d} today).', 'd.coinsDown': 'I have {n} coins (down {d} today).',
    'd.wish': 'I still carry the wish "{text}".', 'd.wishP': 'I still carry the wish "{text}", about {p}% there.', 'd.news': 'News of the day: {fact}.', 'd.feel': 'I feel {mood}.',
    // ----- resident card -----
    'pub.head': '{species}. Mood: {mood}.', 'pub.yours': 'This is your resident', 'pub.knows': 'What {name} knows about them', 'pub.nothing': 'Nothing yet. {name} has never seen them.',
    'pub.met': 'They have met, and {name} knows their name.', 'pub.notMet': 'They have not met. To {name} this is "{desc}".', 'pub.lastSeen': 'Last seen {at}, {st}, {doing}.', 'pub.thinks': '{name} thinks of them as {rel}.',
    'pub.fact': '{fact} ({src}).', 'pub.src0': 'saw it', 'pub.src1': 'was told first-hand', 'pub.src2': 'passed along by others, may have changed', 'pub.mem': '{st}: {text}',
    // ----- while you were away -----
    'rc.title.away': 'While you were away', 'rc.title.hour': 'One game hour later',
    'rc.moment': 'You were only gone for a moment. {doing}', 'rc.went': '{dur} went by, from {from} to {to}. The town ran on the routine brain meanwhile.', 'rc.hours': '{n} game hours', 'rc.mins': '{n} game minutes',
    'rc.talked': '{name} talked with {list}.', 'rc.talkedNone': '{name} did not talk with anyone.', 'rc.coinsSame': 'Coins: {a} to {b} (up 0).', 'rc.coinsUp': 'Coins: {a} to {b} (up {d}).', 'rc.coinsDown': 'Coins: {a} to {b} (down {d}).',
    'rc.closer': 'Closer to {name} (familiarity up {d}). Now {word}.', 'rc.noRel': 'No change in relationships.', 'rc.wish': 'Wish "{text}": {line}', 'rc.noWishes': 'No wishes are set.',
    'rc.wProg': 'progress went from {from}% to {to}%', 'rc.wSame': 'no change, {to}% so far', 'rc.wNote': '{a}. {b}', 'rc.wStill': 'still {st}', 'rc.wNow': 'now {st}',
  },
  zh: {
    'time.am': '上午{h}:{mm}', 'time.pm': '下午{h}:{mm}', 'time.stamp': '第{day}天 {time}', 'time.day': '第{day}天',
    'sep.comma': '、', 'sep.and': '、', 'sep.then': '，然后', 'sep.sent': '',
    'doc.title': 'Agent Town 原型',
    'ui.sub': '原型 0.2。在这座小镇上，每位居民都自己拿主意。你可以引导其中一位，但从不替它操控。',
    'ui.lang': '语言',
    'ui.startTitle': '选一位你的居民',
    'ui.startNote': '你只有一位居民。你不能移动它，也不能替它决定做什么。你可以用心愿、性格倾向、悄悄话和聊天来引导它，而它也可能说“不”。这里没有输赢，想来就来，看看它的日子过得怎么样。',
    'ui.startName': '名字（可以改）', 'ui.begin': '搬进小镇', 'ui.starterLine': '{species}，{role}',
    'ui.close': '关闭',
    'ui.worldAria': '小镇微缩景观',
    'ui.canvasAria': '一座微缩小镇：枫叶街上的住宅、咖啡馆、杂货店、学校、诊所、带池塘的公园，还有海滩。画面会跟随你的居民。',
    'ui.senses': '感知', 'ui.sensesTitle': '显示你的居民能看到和听到的范围', 'ui.zoomOut': '缩小', 'ui.zoomIn': '放大',
    'ui.ringsNote': '实线圈：你的居民此刻能看多远。虚线圈：能听清平常说话的范围。淡线圈：能听到喊声的范围。墙会挡住视线，也会让声音变闷。',
    'ui.where': '{name}：{act}',
    'map.sign': 'AGENT TOWN · 枫叶街', 'map.apartments': '公寓', 'map.two': '{a}和{b}', 'map.home': '{name}的家', 'map.inside': '{name}在屋里，{act}',
    'sign.CAFÉ': '咖啡馆', 'sign.GROCERY': '杂货店', 'sign.BUS': '公交', 'sign.BEACH': '海滩', 'sign.PARK': '公园', 'sign.TOWN': '小镇',
    'ui.timeTitle': '小镇时间', 'ui.speed': '演示速度', 'ui.skip': '快进 1 个游戏小时',
    'ui.speedNote': '正式游戏以 1x 运行：游戏里的一天是现实中的 5 小时，也就是游戏里 1 分钟等于 12.5 秒。更快的速度只是为了方便你试玩，不用干等。',
    'ui.aiLabel': 'AI 思考', 'ai.on': '开', 'ai.off': '关', 'ai.count': '本游戏小时 AI 调用：{n} / {cap}',
    'ui.aiKeyNote': '在正式游戏里，你的 AI 密钥会加密保存在服务器上。这个原型用的是本页面内置的 Claude 连接。每一次 AI 思考都会消耗你的 Claude 用量，所以调用很克制：只在重要时刻才用，不会超过上面的上限，而且现实中每分钟最多 6 次。',
    'ui.colorNote': 'AI 连接正常的居民显示为彩色；只靠日常脑的居民显示为黑白。',
    'ui.reset': '换一位居民，重新开始', 'ui.resetArm': '再按一次，清空这座小镇',
    'ai.checking': '正在检查 AI 是否可用。',
    'ai.unavailable': '当前页面无法使用 AI，所以每位居民都靠日常脑生活。其他功能一切正常。',
    'ai.switchedOff': 'AI 思考已关闭。大家都靠日常脑生活。',
    'ai.onFor': '已为{list}开启 AI 思考。第一次 AI 思考会先征求你的同意。',
    'ai.note.bad': '{name}上一次的 AI 回答没法用，所以改由日常脑做了决定。',
    'ai.note.off': '当前页面的 AI 已关闭，从现在起大家都靠日常脑生活。',
    'ai.note.rate': '你暂时达到了 AI 用量上限。AI 思考会暂停一分钟，日常脑照常运转。',
    'ai.note.refused': '有一次 AI 思考没有成功，改由日常脑做了决定。',
    'ai.note.expired': '你的 Claude 登录已过期。重新登录后就能恢复 AI 思考。',
    'ai.note.slow': '有一次 AI 思考花了太久，所以改由日常脑做了决定。',
    'ai.note.drop': 'AI 连接刚才断了一下，日常脑先顶上了。',
    'bs.none': '只有日常脑，没有 AI 连接。', 'bs.checking': '正在检查 AI 连接。',
    'bs.unavailable': '当前页面无法使用 AI，所以它靠日常脑生活。',
    'bs.off': 'AI 思考已关闭，所以它靠日常脑生活。',
    'bs.failed': '它最近几次 AI 调用都失败了，暂时靠日常脑生活。',
    'bs.waiting': '正在等它的第一次 AI 思考。', 'bs.stale': '有一阵子没有 AI 思考了，它很快会再试一次。',
    'bs.ok': 'AI 已连接。到了重要时刻，它会自己思考。',
    'ui.inColor': '彩色', 'ui.bw': '黑白',
    'ui.feedTitle': '实时动态', 'ui.feedNote': '只记录你的居民做过、看到、听到或被告知的事。',
    'ui.ownerAria': '主人面板', 'ui.meTitle': '你的居民',
    'me.doing': '{species}，{role}。{act}。心情：{mood}。{coins} 金币，家里还有 {food} 份饭。',
    'bar.hunger': '饱腹', 'bar.energy': '精力', 'bar.social': '陪伴', 'bar.fun': '乐趣',
    'ui.wishTitle': '心愿',
    'ui.wishNote': '最多 3 个心愿。心愿从不强迫：你的居民会把它记在心上，等有机会时再想起来，也可能会拒绝。',
    'ui.wishLabel': '新心愿', 'ui.wishAdd': '许愿', 'wish.ph': '和汤姆交朋友', 'wish.phFull': '三个心愿已经够多啦',
    'wish.none': '还没有心愿。试试“和汤姆交朋友”、“存够200金币”或“去海滩看看”。',
    'wish.takeBack': '收回这个心愿', 'wish.clear': '清除',
    'ws.accepted': '记在心上了', 'ws.considering': '正在考虑', 'ws.new': '等{name}醒来', 'ws.declined': '婉拒了', 'ws.done': '已实现', 'ws.let go': '放下了',
    'wst.accepted': '已接受', 'wst.considering': '考虑中', 'wst.new': '新心愿', 'wst.declined': '已婉拒', 'wst.done': '已实现', 'wst.let go': '已放下',
    'ui.leanTitle': '性格倾向', 'ui.leanNote': '对日常选择的轻轻一推。你的居民有 70% 是它自己，滑块只占 30%。',
    'sl.social': '社交', 'sl.thrifty': '节俭', 'sl.ambitious': '上进', 'sl.adventurous': '爱冒险',
    'ui.whisperTitle': '悄悄话', 'ui.whisperNote': '只说给你自己的居民听。它会用自己的口吻回答。', 'ui.whisperPh': '悄悄说点什么', 'ui.whisperSend': '悄悄说',
    'ui.talkTitle': '和附近的居民说话',
    'ui.talkNote': '只要你的居民离得够近、听得见，你就可以和对方说话。对方可能不理你，旁边的居民也可能听到。对每位居民，每个游戏小时最多说 6 句。',
    'ui.talkWho': '想和谁说话', 'ui.talkPh': '说点什么', 'ui.talkSend': '说',
    'talk.asleep': '{name}睡着了', 'talk.nobody': '附近没有能听到的居民', 'talk.count': '这个游戏小时还能对{name}说 {n} 句（共 {cap} 句）。',
    'ui.thoughtsTitle': '想法', 'ui.thoughtsNote': '你的居民为什么这么做。只有它自己的想法，看不到别人的。',
    'thm.meta': '{st} · {kind}', 'thm.ai': 'AI 思考', 'thm.routine': '日常脑', 'thm.none': '还没有想法。',
    'ui.diaryTitle': '日记', 'ui.diaryNote': '每晚 10 点写一篇。', 'diary.none': '第一篇日记今晚 10 点出炉。',
    'pl.cafe': '咖啡馆', 'pl.grocery': '杂货店', 'pl.school': '学校', 'pl.clinic': '诊所', 'pl.park': '公园', 'pl.pond': '池塘', 'pl.beach': '海滩', 'pl.grove': '小树林',
    'pl.street': '枫叶街', 'pl.home': '家', 'pl.town': '镇上',
    'lab.cafe': '咖啡馆', 'lab.grocery': '杂货店', 'lab.school': '学校', 'lab.clinic': '诊所', 'lab.park': '公园', 'lab.pond': '池塘', 'lab.beach': '海滩', 'lab.grove': '小树林',
    'at.cafe': '在咖啡馆', 'at.grocery': '在杂货店', 'at.school': '在学校', 'at.clinic': '在诊所', 'at.park': '在公园', 'at.pond': '在池塘边', 'at.beach': '在海滩', 'at.grove': '在小树林',
    'at.street': '在枫叶街', 'at.home': '在家', 'at.town': '在镇上',
    'mood.asleep': '睡着了', 'mood.hungry': '肚子饿', 'mood.sleepy': '犯困', 'mood.lonely': '有点孤单', 'mood.cheerful': '很开心', 'mood.content': '挺满足', 'mood.low': '有点低落', 'mood.worn': '累坏了',
    'rel.stranger': '陌生人', 'rel.friend': '朋友', 'rel.well': '挺熟的人', 'rel.acq': '点头之交',
    'role.baker': '面包师', 'role.mail carrier': '邮递员', 'role.clerk': '店员', 'role.grocer': '杂货店老板', 'role.barista': '咖啡师', 'role.teacher': '老师', 'role.nurse': '护士', 'role.student': '学生', 'role.fisher': '渔夫', 'role.gardener': '园丁',
    'visitorWith': '和{name}一起的访客', 'aVisitor': '一位访客', 'someone': '有人', 'p.me': '我', 'p.someone': '别人',
    // 动作短语都能接在“正”后面，例如“小美正在家睡觉”
    'act.thinking': '在想接下来做什么', 'act.seek': '在找{who}', 'act.goHome': '往家走', 'act.goWork': '在去上班的路上', 'act.walkTo': '往{place}走',
    'act.class': '在学校上课', 'act.mail': '在送信', 'act.fish': '在池塘钓鱼', 'act.work': '{at}当{role}', 'act.out': '在外面转悠',
    'act.sleep': '在家睡觉', 'act.eat_home': '在家吃饭', 'act.eat_cafe': '在咖啡馆吃饭', 'act.coffee': '在咖啡馆喝咖啡', 'act.shop': '在杂货店买吃的', 'act.rest': '在家休息',
    'act.relax.park': '在公园放松', 'act.relax.pond': '坐在池塘边', 'act.relax.beach': '在海滩散步', 'act.relax.grove': '在小树林探险',
    'act.relax.cafe': '在咖啡馆附近闲逛', 'act.relax.grocery': '在杂货店里逛逛', 'act.relax.school': '在学校转转', 'act.relax.clinic': '顺路去诊所看看',
    'j.is': '{name}正{act}。', 'j.line': '{who}：“{line}”',
    'j.noticed': '{name}注意到：{fact}。', 'j.overheard': '{name}无意中听到：{fact}。', 'j.wasTold': '{name}听说：{fact}。',
    'j.overheardSay': '无意中听到{who}对{to}说：“{line}”', 'j.caught': '只听清了{who}的半句话：“{line}”', 'j.faint': '{at}那边隐约传来说话声。',
    'j.saw': '{name}{at}看到了{who}，对方正{doing}。', 'j.met': '{a}认识了{b}，{kind}。', 'j.talked': '{a}{at}和{b}聊了聊。',
    'j.helloNoAnswer': '{name}向{who}打了招呼，对方没有回应。', 'j.choseNot': '{name}没有理会{who}。',
    'j.wishYes': '{name}把你的心愿记在了心上：“{text}”', 'j.wishNo': '{name}婉拒了你的心愿：“{text}”', 'j.wishDone': '心愿实现了：“{text}”', 'j.wishLetGo': '{name}放下了你的心愿：“{text}”', 'j.tookBack': '你收回了心愿“{text}”。',
    'j.whisper': '你对{name}说了句悄悄话。{name}：“{line}”', 'j.heardYou': '{name}听到你对{o}说：“{line}”',
    'j.rent': '{name}交了 {n} 金币房租。', 'j.movedApt': '{name}搬进了枫叶街的公寓。', 'j.movedCottage': '{name}搬进了枫叶街的一栋小屋。',
    'mem.sawThat': '我亲眼看到：{fact}。', 'mem.saidThat': '{who}说：{fact}。', 'mem.visitorSaid': '和{name}一起的访客对我说：“{line}”', 'mem.overheard': '无意中听到{who}对{to}说：“{line}”',
    'mem.sawFirst': '第一次{at}见到{who}。', 'mem.met': '认识了{name}，{kind}。', 'mem.noAnswer': '我打了招呼，{who}没有回应。', 'mem.talked': '{at}和{name}聊了聊。',
    'mem.wishYes': '我把一个心愿记在了心上：“{text}”', 'mem.wishNo': '我婉拒了一个心愿：“{text}”', 'mem.wishDone': '我实现了一个心愿：“{text}”', 'mem.wishLetGo': '我放下了一个心愿：“{text}”', 'mem.whisper': '我的朋友悄悄对我说：“{text}”',
    'f.bought': '{name}在杂货店买了 {n} 顿饭的食材', 'f.bought.me': '我在杂货店买了 {n} 顿饭的食材',
    'f.fish': '{name}在池塘钓到一条 {n} 厘米的鱼', 'f.fish.me': '我在池塘钓到一条 {n} 厘米的鱼',
    'f.saving': '{name}正在为什么事攒 {n} 金币', 'f.saving.me': '我正在攒 {n} 金币，有点小打算',
    'f.friends': '{a}和{b}成了好朋友', 'f.visitorTold': '和{me}一起的访客对{o}说：‘{line}’',
    'seed.scarf': '有人把一条红围巾落在{place}的长椅上了', 'seed.cake': '咖啡馆新出了梅子蛋糕，{n} 金币一块', 'seed.bottle': '有个装着信的瓶子漂到了{place}',
    'seed.ducklings': '池塘里来了 {n} 只小鸭子', 'seed.apples': '这周杂货店的苹果便宜了 {n} 金币', 'seed.lantern': '学校打算 {n} 天后办一场灯笼晚会',
    'seed.checkups': '诊所这周免费体检', 'seed.nest': '小树林里有个鸟窝，里面有 {n} 颗蛋',
    'th.bed': '不早了，该睡觉啦。', 'th.nap': '眼睛都快睁不开了，先打个盹吧。', 'th.hungry': '真的好饿，先吃饭要紧。', 'th.lunch': '午休时间到。',
    'th.extra': '今天多干一会儿吧。', 'th.work': '该上班了。我可是{role}。', 'th.eat': '该吃点东西了。', 'th.planned': '这是我早就想好空闲时要做的事。',
    'th.join': '{a}{b}', 'th.cafeGood': '去咖啡馆吃好像不错。', 'th.cupboard': '家里没吃的了，先去趟杂货店。', 'th.eatHome': '就在家吃吧。',
    'th.park': '去公园待一会儿，对我有好处。', 'th.pond': '想去池塘边坐坐。', 'th.beach': '我想去看看海。', 'th.grove': '不知道小树林今天有什么新鲜事。',
    'th.coffee': '喝杯咖啡，说不定还能找人聊聊天。', 'th.quiet': '我需要在家安静待一会儿。', 'th.lowFood': '家里吃的不多了。', 'th.see': '想去见见{who}。', 'th.extraHour': '我可以再多干一个小时。',
    'th.wishSeek': '那个心愿我没忘，这就去找{who}。', 'th.wishVisit': '有个心愿和{place}有关，现在正是时候。', 'th.wishBuy': '有人托我带点东西，正好店开着。',
    'hi.morning': '早上好', 'hi.day': '你好', 'hi.evening': '晚上好',
    'say.meet0': '{hi}我们好像还没见过吧？我叫{name}。', 'say.meet1': '{hi}很高兴认识你，我叫{name}。', 'say.hiName': '{hi}，{name}！',
    'say.goodToSee': '{hi}见到你真好，{name}。', 'say.howDay': '{hi}。今天过得怎么样？', 'say.hoping': '{hi}我正想着能不能碰到你呢。',
    'say.hungry': '我有点饿了，满脑子都是吃的。', 'say.tired': '说实话，我只想回去睡觉了。',
    'say.morning': '今天早上天气真好，是吧？', 'say.afternoon': '下午过得可真快。', 'say.evening': '今晚真安静啊。',
    'say.guess': '你猜怎么着？{fact}。', 'say.sawIt': '我亲眼看到的：{fact}。', 'say.didYouHear': '你听说了吗？{from}告诉我，{fact}。',
    'wa.no.forbidden': '不行。我不会伤害任何人，也不会拿不属于我的东西。', 'wa.no.avoid': '不行。{T}是我的朋友，我不会不理朋友的。', 'wa.no.befriend': '还是算了吧。我和{T}合不来。',
    'wa.no.work': '这个不行。我已经累坏了，生活又不是只有工作。', 'wa.no.save': '我太喜欢偶尔犒劳自己了，这个做不到。', 'wa.no.other': '我觉得这不太适合我。',
    'wa.befriendShy': '我有点害羞，不过好吧。我会去找{T}打个招呼。', 'wa.befriend': '好呀。等我有空就去找{T}。', 'wa.visit': '{T}？好呀，我也想去。等有空我就去。',
    'wa.avoid': '既然你这么想，那我就离{T}远一点。', 'wa.save': '有道理。我会慢慢攒，攒到 {n} 金币为止。', 'wa.work': '好吧，我可以多干几个小时。', 'wa.buy': '等店开门了我就去买。',
    'wa.open': '我还不太清楚该怎么做，不过我会记在心上的。', 'wa.letGo': '这件事我一直记着，可总是没能成。我决定放下它了。',
    'wn.sees': '{name}把{who}当作{rel}。', 'wn.notTalked': '{name}还没和{who}说过话。', 'wn.coins': '已有 {a} / {b} 金币。', 'wn.waitFree': '在等一个空闲的时候。', 'wn.distance': '要保持距离一整天。',
    'wn.work': '已加班 {n} / 120 分钟。', 'wn.waitShop': '在等店开门。', 'wn.open': '{name}记着这件事，但还不知道该怎么做。',
    'w.no': '不行，我不会那么做。', 'w.feel': '我现在{mood}。{more}', 'w.bitHungry': '有点饿。', 'w.bitTired': '有点累。', 'w.fine': '不用担心我。', 'w.doing': '我正{act}。',
    'w.know': '目前我认识{list}。', 'w.knowNone': '我还没真正认识谁呢。', 'w.visit': '{place}？好呀，等我有空。', 'w.befriend': '要是碰到{who}，我会打个招呼的。',
    'w.avoid': '好吧，我先躲远一阵子。', 'w.ok': '好，我试试看。', 'w.hear': '嗯，我听到了。', 'w.think': '我会想一想的。', 'w.thanks': '谢谢你告诉我。', 'w.mm': '嗯。',
    'tk.lastSaw': '我上次见到{who}是{time}左右，{at}。', 'tk.someoneLike': '这样一个人', 'tk.notSeen': '我没见过，抱歉。', 'tk.quiet': '没什么新鲜事，镇上一向很安静。', 'tk.mood': '我现在{mood}，谢谢关心。',
    'tk.aboutKnown': '{name}？{more}', 'tk.like': '我挺喜欢的。', 'tk.talkedLittle': '我们聊过几句。', 'tk.aboutUnknown': '{name}？我还不太熟呢。',
    'tk.hi': '{hi}你就是那位总和{name}在一起的访客吧。', 'tk.q1': '说实话，我也说不准。', 'tk.q2': '嗯……这个我得想想。', 'tk.q3': '这你得去问问别人了。', 'tk.isThatSo': '是这样吗？', 'tk.iSee': '这样啊。',
    'log.you': '你', 'log.youTo': '你对{name}说', 'log.asleep': '{name}睡着了，听不到你说话。等它醒了再试试吧。', 'log.far': '{name}现在离得太远，听不到你说话。',
    'log.limit': '这个小时{name}已经听你说得够多啦，晚点再说吧。', 'log.noAnswer': '{name}没有回应。',
    'd.today': '今天我{list}。', 'd.quiet': '平平静静的一天。', 'd.talked': '我和{list}聊了天。', 'd.coins': '我现在有 {n} 金币。', 'd.coinsUp': '我现在有 {n} 金币（今天多了 {d}）。', 'd.coinsDown': '我现在有 {n} 金币（今天少了 {d}）。',
    'd.wish': '我还惦记着那个心愿：“{text}”。', 'd.wishP': '我还惦记着那个心愿：“{text}”，大概完成了 {p}%。', 'd.news': '今天的新鲜事：{fact}。', 'd.feel': '我现在{mood}。',
    'pub.head': '{species}。心情：{mood}。', 'pub.yours': '这是你的居民', 'pub.knows': '{name}对这位居民的了解', 'pub.nothing': '还一无所知。{name}从没见过这位居民。',
    'pub.met': '他们已经认识了，{name}知道对方的名字。', 'pub.notMet': '他们还不认识。在{name}眼里，这是“{desc}”。', 'pub.lastSeen': '上次见到是{st}，{at}，当时正{doing}。', 'pub.thinks': '{name}把对方当作{rel}。',
    'pub.fact': '{fact}（{src}）。', 'pub.src0': '亲眼所见', 'pub.src1': '听当事人亲口说的', 'pub.src2': '经别人转述，可能走样了', 'pub.mem': '{st}：{text}',
    'rc.title.away': '你不在的时候', 'rc.title.hour': '一个游戏小时后',
    'rc.moment': '你只离开了一小会儿。{doing}', 'rc.went': '从{from}到{to}，过去了{dur}。这段时间小镇靠日常脑运转。', 'rc.hours': ' {n} 个游戏小时', 'rc.mins': ' {n} 个游戏分钟',
    'rc.talked': '{name}和{list}聊过天。', 'rc.talkedNone': '{name}没有和谁聊天。', 'rc.coinsSame': '金币：{a}，没有变化。', 'rc.coinsUp': '金币：从 {a} 到 {b}（多了 {d}）。', 'rc.coinsDown': '金币：从 {a} 到 {b}（少了 {d}）。',
    'rc.closer': '和{name}更亲近了（熟悉度 +{d}）。现在是{word}。', 'rc.noRel': '关系没有变化。', 'rc.wish': '心愿“{text}”：{line}', 'rc.noWishes': '还没有许下心愿。',
    'rc.wProg': '进度从 {from}% 到了 {to}%', 'rc.wSame': '没有变化，目前 {to}%', 'rc.wNote': '{a}。{b}', 'rc.wStill': '仍是“{st}”', 'rc.wNow': '现在“{st}”',
  },
};
// Chinese display names and personas. The English ones sit with each resident in DEFS (game1.js) and are copied into STR.en there.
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

// ---------- helpers ----------
const WIDE_RE = /[⺀-꓏가-힯豈-﫿︰-﹏＀-￯]/; // CJK and full-width characters
const hasCJK = s => WIDE_RE.test(String(s == null ? '' : s));
// Text length where a Chinese character counts as two Latin letters, so a 120-letter limit is 60 Chinese characters.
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
  if (x.g) s = garble(s);
  if (x.c) s = clip(s, x.c);
  if (x.cap) s = cap1(s);
  return s;
}
const show = e => (e.m ? rv(e.m) : e.text); // a stored item: its message if it has one, else the text as written
kitText = s => (STR.en['sign.' + s] ? t('sign.' + s) : s); // signs painted on buildings and props
function initialLang() {
  try { const v = localStorage.getItem(LANG_KEY); if (v === 'en' || v === 'zh') return v; } catch (e) {}
  const n = (typeof navigator !== 'undefined' && navigator && navigator.language) || '';
  return /^zh/i.test(n) ? 'zh' : 'en';
}
const FONT_D = "Fredoka, 'Noto Sans SC', sans-serif", FONT_B = "Inter, 'Noto Sans SC', sans-serif"; // canvas text
let cjkFontAsked = false;
function loadCjkFont(done) { // Fredoka and Inter have no Chinese glyphs; fetch Noto Sans SC the first time Chinese is shown
  if (cjkFontAsked) return; cjkFontAsked = true;
  try {
    const head = document.head || (document.getElementsByTagName && document.getElementsByTagName('head')[0]); if (!head) return;
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap';
    link.onload = () => { try { if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("700 12px 'Noto Sans SC'", '枫叶街咖啡馆'), document.fonts.load("500 12px 'Noto Sans SC'", '小美')]).then(done, done); else done(); } catch (e) {} };
    head.appendChild(link);
  } catch (e) {}
}
