import type { Bond, DiaryEntry, JournalEntry, Leanings, Mood, Resident, TownEvent, TownPlan, Weather, WeatherKind, ZoneDef } from './types.ts';

/**
 * Everything about town life that is a pure function: weather, events, places, moods, friendships and words.
 * No Date.now() and no Math.random(): the same tick always gives the same answer, so a restarted town relives the same minutes.
 */

/** Integer hash -> 0..1. */
export function rnd(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) { h = Math.imul(h ^ (v | 0), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; }
  return (h >>> 0) / 4294967296;
}
export const seedOf = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };
const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const dayOf = (tick: number): number => Math.floor(tick / 1440) + 1;
/** A resident's day ends at 5 AM, so a late bedtime still belongs to the evening before. */
export const lifeDay = (tick: number): number => Math.floor((tick - 300) / 1440) + 1;

// ---------- who lives and works where ----------
export interface Post { home: string; work: string; from: number; to: number; stops?: string[]; wet?: string[]; tasks: string[] }
/** Zones are named, not numbered: `resolvePost` looks the label up, so a re-generated plan with other ids still works. */
export const POSTS: Record<string, Post> = {
  mei: { home: 'Nikaido Garden Homes', work: 'Yukinoshita Cafés', from: 7, to: 14, tasks: ['Kneading the morning dough', 'Baking melon pan', 'Filling the bread shelves', 'Serving fresh bread'] },
  biscuit: { home: 'Omachi Old Town', work: 'Post Office', from: 8, to: 14, stops: ['Omachi Apartments', 'Nameri Riverside Homes', 'Nikaido Garden Homes', 'Bayview Apartments', 'Wadazuka Row Houses', 'Yuigahama Cottages', 'Hase Garden Houses', 'Ogigayatsu Homes', 'Zaimokuza Seaside Villas', 'South Beach Houses'], tasks: ['Sorting the mail', 'Delivering letters', 'Delivering parcels'] },
  mochi: { home: 'Omachi Apartments', work: 'Komachi-dori Shops', from: 10, to: 17, tasks: ['Minding the craft shop', 'Wrapping a souvenir', 'Dusting the shelves', 'Napping behind the till'] },
  tom: { home: 'Bayview Apartments', work: 'Yuigahama Market', from: 8, to: 16, tasks: ['Stacking Kamakura vegetables', 'Weighing tomatoes', 'Calling out the specials', 'Counting the till'] },
  momo: { home: 'Hase Garden Houses', work: 'Onari-dori Cafés', from: 9, to: 17, tasks: ['Pulling espresso', 'Pouring a leaf into a latte', 'Wiping down the counter', 'Roasting a new blend'] },
  hoot: { home: 'Sasuke Hillside Homes', work: 'Onari Elementary School', from: 8, to: 15, tasks: ['Teaching arithmetic', 'Reading a story to the class', 'Marking homework', 'Teaching the history of Kamakura'] },
  ines: { home: 'Wadazuka Row Houses', work: 'Kamakura Central Hospital', from: 8, to: 16, tasks: ['Checking on the patients', 'Changing a bandage', 'Updating the charts', 'Handing out medicine'] },
  nibbles: { home: 'Ogigayatsu Homes', work: 'Onari Elementary School', from: 8, to: 14, tasks: ['Learning arithmetic', 'Drawing in the back row', 'Playing at recess', 'Practising kanji'] },
  walt: { home: 'South Beach Houses', work: 'Zaimokuza Harbor', from: 6, to: 12, stops: ['Zaimokuza Beach', 'Zaimokuza Harbor', 'Harbor Fish Market'], wet: ['Harbor Boatyard', 'Harbor Fish Market'], tasks: ['Fishing off the pier', 'Casting a line', 'Mending nets', 'Selling the catch'] },
  hana: { home: 'Nameri Riverside Homes', work: 'Tsurugaoka Hachimangu', from: 8, to: 15, stops: ['Jomyoji Tea Garden', 'Hokokuji Bamboo Temple', 'Myohonji Temple', 'Genjiyama Park', 'Tsurugaoka Hachimangu'], wet: ['Jomyoji Tea Garden'], tasks: ['Raking the gravel', 'Pruning the azaleas', 'Watering the moss', 'Trimming the tea bushes'] },
};
const STOP_MIN = 55; // minutes per stop of a round, the walk included

/** Where this job is done at this minute. Rounds start and end at the base; each day takes the stops from another point on. */
export function dutyZoneLabel(id: string, tick: number, rain: boolean): string | null {
  const p = POSTS[id]; if (!p) return null;
  if (!p.stops) return p.work;
  const m = tick % 1440 - p.from * 60, n = Math.ceil((p.to - p.from) * 60 / STOP_MIN), k = Math.floor(m / STOP_MIN);
  if (k <= 0) return p.work;
  if (rain && p.wet) return p.wet[k % p.wet.length];
  if (id === 'walt' && k >= n - 1) return 'Harbor Fish Market'; // the catch is sold before the shift ends
  if (id === 'biscuit' && k >= n - 1) return p.work;
  return p.stops[(dayOf(tick) * 3 + k) % p.stops.length];
}
export function dutyTask(id: string, role: string, zone: ZoneDef, tick: number): string {
  const p = POSTS[id]; if (!p) return `Working as the ${role}`;
  if (id === 'biscuit') return p.tasks[zone.label === p.work ? 0 : 1 + (dayOf(tick) + Math.floor(tick / STOP_MIN)) % 2];
  if (id === 'walt') return zone.label === 'Harbor Fish Market' ? p.tasks[3] : zone.label === 'Harbor Boatyard' ? p.tasks[2] : p.tasks[zone.label === 'Zaimokuza Beach' ? 1 : 0];
  if (id === 'hana') return zone.label === 'Jomyoji Tea Garden' ? p.tasks[3] : p.tasks[Math.floor(tick / STOP_MIN) % 3];
  return p.tasks[Math.floor(tick / 60 + seedOf(id) % 7 + 7) % p.tasks.length];
}

// ---------- weather ----------
const W_TEXT: Record<WeatherKind, [string, string, string]> = { // by day, by night, journal entry
  sunny: ['Sunny', 'Clear night', 'The sky clears over {town}.'],
  breeze: ['Sea breeze', 'Sea breeze', 'A sea breeze comes in from Yuigahama Bay.'],
  overcast: ['Overcast', 'Cloudy night', 'Clouds gather over {town}.'],
  rain: ['Light rain', 'Light rain', 'A light rain starts to fall.'],
  sakura: ['Sakura drift', 'Sakura drift', 'Cherry petals drift through the streets.'],
};
const BLOCK = 360, BLOCK0 = 300; // the weather can change at 5 AM, 11 AM, 5 PM and 11 PM
function kindOf(block: number, seed: number): WeatherKind {
  if (block <= 0) return 'sunny'; // day 1 opens in the sun
  const r = rnd(seed, block, 11), dark = ((block % 4) + 4) % 4 === 3;
  return r < 0.34 ? 'sunny' : r < 0.56 ? 'breeze' : r < 0.73 ? 'overcast' : r < 0.90 || dark ? 'rain' : 'sakura';
}
export function weatherAt(tick: number, seed: number): Weather {
  const b = Math.floor((tick - BLOCK0) / BLOCK), kind = kindOf(b, seed); let e = b + 1;
  while (e < b + 4 && kindOf(e, seed) === kind) e++;
  const m = tick % 1440;
  return { kind, label: W_TEXT[kind][m >= 1080 || m < 330 ? 1 : 0], until: e * BLOCK + BLOCK0 };
}
export const weatherNews = (k: WeatherKind, town: string): string => W_TEXT[k][2].replace('{town}', town);

// ---------- places ----------
export interface Place { food: boolean; indoor: boolean; green: boolean; quiet: boolean; sea: boolean; from: number; to: number; price: number } // from/to in hours
const HOURS: Record<string, [number, number]> = { 'Yuigahama Market': [8, 18], 'Yuigahama Beach Hotel': [7, 22], 'Surf Street': [9, 21], 'Harbor Fish Market': [8, 21] };
export function placeOf(z: ZoneDef): Place {
  const com = z.t === 'com', green = z.t === 'grn', st = z.style || '', sea = /beach|island|harbor/.test(st) || /Beach|Harbor|Surf/.test(z.label);
  const [from, to] = HOURS[z.label] ?? (com ? [9, 20] : st === 'library' ? [9, 20] : st === 'temple' ? [8, 17] : st === 'shrine' || st === 'island' ? [6, 20.5] : green ? [6, 21] : [0, 24]);
  return { food: com, indoor: com || st === 'library', green, quiet: /temple|shrine|library|teagarden|hillpark/.test(st), sea, from, to, price: com ? (st === 'hotel' ? 9 : st === 'market' ? 4 : 6) : 0 };
}
export const isOpenAt = (p: Place, tick: number): boolean => { const h = (tick % 1440) / 60; return h >= p.from && h < p.to; };

// ---------- events ----------
interface EventDef { name: string; at: string; from: number; to: number; open: boolean; text: string; memory: string } // minutes; open: under the sky, so rain calls it off
const EVENTS: EventDef[] = [
  { name: 'Morning fish auction', at: 'Harbor Fish Market', from: 480, to: 570, open: false, text: 'The morning fish auction opens at the Harbor Fish Market.', memory: 'The whitebait at the auction sold out in ten minutes.' },
  { name: 'Archery at the shrine', at: 'Tsurugaoka Hachimangu', from: 960, to: 1080, open: true, text: 'Riders practise yabusame archery at Tsurugaoka Hachimangu.', memory: 'A rider at Hachimangu hit all three targets.' },
  { name: 'Matcha in the bamboo', at: 'Hokokuji Bamboo Temple', from: 900, to: 1010, open: false, text: 'Hokokuji serves matcha in the bamboo grove this afternoon.', memory: 'The matcha at Hokokuji tastes better than any in town.' },
  { name: 'Lantern evening', at: 'Komachi-dori Shops', from: 1080, to: 1200, open: true, text: 'Lantern evening begins on Komachi-dori.', memory: 'Komachi-dori was all red lanterns last time.' },
  { name: 'Story hour', at: 'Kamakura Library', from: 960, to: 1050, open: false, text: 'Story hour starts at the Kamakura Library.', memory: 'The library ghost story still gives everyone shivers.' },
  { name: 'Beach clean-up', at: 'Yuigahama Beach', from: 930, to: 1050, open: true, text: 'Neighbours meet for a clean-up on Yuigahama Beach.', memory: 'Somebody found a glass float during the beach clean-up.' },
  { name: 'Tea tasting', at: 'Jomyoji Tea Garden', from: 900, to: 1020, open: false, text: 'The first harvest is poured at the Jomyoji Tea Garden.', memory: 'The first harvest at Jomyoji is sweet this year.' },
  { name: 'Windsurf race', at: 'Zaimokuza Beach', from: 990, to: 1110, open: true, text: 'Sails line up for a race off Zaimokuza Beach.', memory: 'A hamster-sized board nearly won the windsurf race.' },
  { name: 'Fireworks over the bay', at: 'Yuigahama Beach', from: 1140, to: 1230, open: true, text: 'Fireworks go up over Yuigahama Bay.', memory: 'The last firework over the bay was shaped like a fish.' },
  { name: 'Bon dance', at: 'Yuigahama Beach Park', from: 1110, to: 1220, open: true, text: 'Drums call everyone to the Bon dance at Yuigahama Beach Park.', memory: 'Even the shy ones danced at the beach park.' },
];
/** One daytime and one evening event a day, never the same two in a row. */
export function eventsOf(day: number, plan: TownPlan, seed: number): TownEvent[] {
  const step = 3, a = (day * step + Math.floor(rnd(seed, 5) * EVENTS.length)) % EVENTS.length, b = (a + 5) % EVENTS.length;
  return [EVENTS[a], EVENTS[b]].flatMap((e, k) => {
    const z = plan.zones.find(q => q.label === e.at); if (!z) return [];
    const off = e.open && weatherAt((day - 1) * 1440 + e.from, seed).kind === 'rain';
    return [{ id: `ev-${day}-${k}`, name: e.name, zoneId: z.id, from: (day - 1) * 1440 + e.from, to: (day - 1) * 1440 + e.to, off, text: e.text, memory: e.memory }];
  }).sort((x, y) => x.from - y.from);
}

// ---------- friendship ----------
export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const tierOf = (v: number): Bond['tier'] => (v >= 65 ? 'Close friend' : v >= 35 ? 'Friend' : 'Acquaintance');
/** How well two characters suit each other, 0.4..1. */
export const compat = (a: Leanings, b: Leanings): number => 1 - 0.6 * (Math.abs(a.social - b.social) + Math.abs(a.thrifty - b.thrifty) + Math.abs(a.ambitious - b.ambitious) + Math.abs(a.adventurous - b.adventurous)) / 2.4;
export const START_BONDS: Record<string, number> = { 'mei|tom': 48, 'biscuit|nibbles': 46, 'hoot|nibbles': 38, 'hana|walt': 40, 'mochi|momo': 42, 'hoot|ines': 36, 'biscuit|momo': 37 };
export const START_BOND = 12;

// ---------- mood ----------
export function moodOf(r: Resident, o: { tick: number; weather: WeatherKind; working: boolean; asleep: boolean; outdoors: boolean; friendNear: boolean }): Mood {
  const n = r.needs;
  if (!o.asleep && n.energy < 30) return 'Tired';
  if (n.hunger < 34) return 'Hungry';
  if (n.social < 12 + 26 * r.leanings.social) return 'Lonely';
  if (r.inspiredUntil > o.tick) return 'Inspired';
  if (o.working && !o.friendNear) return 'Focused';
  const sky = o.outdoors ? (o.weather === 'sakura' ? 12 : o.weather === 'sunny' ? 8 : o.weather === 'breeze' ? 3 + 6 * r.leanings.adventurous : o.weather === 'rain' ? -14 : -2) : 0;
  return (n.hunger + n.energy + n.social * 1.2 + n.fun * 1.2) / 4.4 + sky + (o.friendNear ? 10 : 0) >= 77 ? 'Cheerful' : 'Content';
}

// ---------- where to go with free time ----------
export interface Pull { zone: ZoneDef; score: number }
/** Utility of a place for one resident right now. Higher is better; below 0 they would rather stay where they are. */
export function pullOf(r: Resident, z: ZoneDef, o: { tick: number; weather: WeatherKind; event: TownEvent | null; friends: number; dist: number; planned: boolean }): number {
  const p = placeOf(z), l = r.leanings, n = r.needs, want = (v: number) => (100 - v) / 100;
  if (z.t === 'emp' || z.t === 'res' || z.t === 'ind' || z.t === 'inf' && z.style !== 'harbor' || z.t === 'civ' && z.style !== 'library') return -9;
  if (!isOpenAt(p, o.tick + Math.ceil(o.dist / 4))) return -9;
  let s = 0.1;
  if (p.food) s += want(n.hunger) * 0.9 * (r.coins >= p.price ? 1 : 0) - l.thrifty * p.price * 0.035;
  if (p.green) s += want(n.fun) * 0.9 + l.adventurous * 0.15;
  if (p.sea) s += l.adventurous * 0.25;
  if (p.quiet) s += (1 - l.social) * 0.3 + l.ambitious * 0.1;
  else s += want(n.social) * l.social * 0.6;
  s += o.friends * (0.15 + l.social * 0.5); // o.friends: 0..1, the warmest friendship among those who are there
  if (o.weather === 'rain') s += p.indoor ? 0.35 : -0.9; else if (!p.indoor) s += o.weather === 'sakura' ? 0.35 : o.weather === 'sunny' ? 0.2 : o.weather === 'breeze' ? 0.1 : 0;
  if (o.event && !o.event.off && o.event.zoneId === z.id) s += 0.45 + l.social * 0.25 + l.adventurous * 0.15;
  if (o.planned) s += 0.6; // their own idea (from the AI mind): a strong wish, not an order
  if (r.lastPlaces.includes(z.id)) s -= 0.45; // not the same places again and again
  s -= o.dist / (170 + 160 * l.adventurous); // tiles; the adventurous do not mind a walk
  return s + rnd(seedOf(r.id), seedOf(z.id), Math.floor(o.tick / 30)) * 0.3;
}

// ---------- words (routine mind) ----------
type Words = { tick: number; r: Resident; zone: ZoneDef | null; weather: WeatherKind; mood: Mood; friend: string | null };
export function thoughtOf(w: Words): string {
  const at = w.zone?.label || 'home', s = rnd(seedOf(w.r.id), w.tick, 3), f = w.friend;
  const byMood: Record<Mood, string[]> = {
    Tired: ['My feet say it is time to go home.', 'One more hour, then my own pillow.'],
    Hungry: ['Something warm to eat would fix everything.', 'I can smell grilled squid from here. Or I am imagining it.'],
    Lonely: [f ? `I have not talked with ${f} for a while.` : 'It would be nice to run into someone.', 'So many doors, and nobody to say hello to.'],
    Inspired: [`${at} gives me ideas.`, 'I should remember this feeling.'],
    Focused: ['Steady hands, one thing after another.', 'If I do this well now, the afternoon is easy.'],
    Cheerful: [f ? `${f} would like it here.` : 'Today is going rather well.', 'I could hum all the way home.'],
    Content: [`${at} is just right at this hour.`, 'Nothing to hurry for.'],
  };
  const bySky: Record<WeatherKind, string[]> = {
    sunny: ['What a sky. You can see Mt. Fuji.'], breeze: ['The wind smells of salt today.'], overcast: ['Grey sky, soft light. I do not mind it.'],
    rain: w.zone && placeOf(w.zone).indoor ? ['Good thing I am under a roof.', 'The rain sounds nice from in here.'] : ['I should have brought an umbrella.'], sakura: ['There are petals in my hair again.'],
  };
  const list = s < 0.35 ? bySky[w.weather] : byMood[w.mood];
  return pick(list, rnd(seedOf(w.r.id), w.tick, 4));
}

const HELLO: Record<string, string[]> = { // each voice has its own way to open
  mei: ['Morning! Still warm from the oven.', 'Oh, hello. Have you eaten?'], biscuit: ['Hi hi hi! No letter for you today!', 'There you are!'], mochi: ['Mm. Hello.', 'You again. Good.'], tom: ['Hello there, neighbour.', 'Good to see you.'], momo: ['Hey! Sit down a minute.', 'Hello, hello!'],
  hoot: ['Ah, good day to you.', 'Whom do I see there?'], ines: ['Hello! Looking after yourself?', 'Hi. You look well.'], nibbles: ['Hey! Guess what!', 'Hi! Want to see something?'], walt: ['Ahoy.', 'Hm. Nice day for it.'], hana: ['Hello! Mind the flower bed.', 'Oh, what a nice surprise.'],
};
export const helloOf = (r: Resident, tick: number): string => pick(HELLO[r.id] ?? ['Hello!'], rnd(seedOf(r.id), tick, 8));
/** The rest of a conversation after the greeting: three or four turns, starting with `b`. */
export function turnsOf(a: Resident, b: Resident, o: { tick: number; weather: WeatherKind; fact: string | null; event: TownEvent | null; tier: Bond['tier']; about: string | null; mood: Mood }): { topic: string; lines: Array<{ id: string; text: string }> } {
  const r = rnd(seedOf(a.id), seedOf(b.id), o.tick), A = (text: string) => ({ id: a.id, text }), B = (text: string) => ({ id: b.id, text });
  const bye = o.tier === 'Close friend' ? pick(['Same time tomorrow?', 'Come by later, I mean it.'], r) : o.tier === 'Friend' ? pick(['See you around!', 'Let us do this again.'], r) : pick(['Well, take care.', 'Nice talking to you.'], r);
  if (o.fact) return { topic: 'some news', lines: [B('What is new?'), A(o.fact), B(b.leanings.adventurous > 0.5 ? 'No! Really? I want to hear everything.' : 'Is that so. Good to know.'), A(bye)] };
  if (o.event && !o.event.off) return { topic: `the ${o.event.name.toLowerCase()}`, lines: [B(`Are you going to the ${o.event.name.toLowerCase()}?`), A(a.leanings.social > 0.5 ? 'I would not miss it. Come along!' : 'If it is not too crowded.'), B(bye)] };
  if (o.about && o.tier !== 'Acquaintance') return { topic: o.about, lines: [B(`Have you seen ${o.about} lately?`), A(pick([`${o.about} is doing fine, I think.`, `We should all go out together, with ${o.about}.`], r)), B(bye)] };
  if (o.mood === 'Tired') return { topic: 'a long day', lines: [B('You look tired.'), A('Long day. I am going to bed early.'), B('Do that. ' + bye)] };
  const sky: Record<WeatherKind, [string, string]> = { sunny: ['Lovely sun today.', 'I can see Mt. Fuji from my street.'], breeze: ['That wind! Straight off the bay.', 'The windsurfers must be happy.'], overcast: ['Looks like it might rain.', 'It can make up its mind any time.'], rain: ['What weather.', 'Good for the hydrangeas, at least.'], sakura: ['Look at all these petals.', 'I could stand here for an hour.'] };
  if (r < 0.5) return { topic: 'the weather', lines: [B(sky[o.weather][0]), A(sky[o.weather][1]), B(bye)] };
  return { topic: 'work', lines: [B(`How is life as a ${a.role}?`), A(a.leanings.ambitious > 0.55 ? 'Busy. I have plans, you know.' : 'Slow and steady, the way I like it.'), B(bye)] };
}

export function diaryOf(r: Resident, day: number, o: { weather: WeatherKind; names: (ids: string[]) => string[]; label: (id: string) => string }): DiaryEntry {
  const t = r.today, met = o.names(Object.keys(t.met).sort((x, y) => t.met[y] - t.met[x])), places = [...new Set(t.places)].map(o.label).filter(Boolean);
  const s: string[] = [];
  s.push(o.weather === 'rain' ? 'Rain on the roof tonight.' : o.weather === 'sakura' ? 'I shook petals out of my sleeves before bed.' : pick(['A good day, all in all.', 'An ordinary day, and I liked it.', 'The day went by quickly.'], rnd(seedOf(r.id), day)));
  if (t.event) s.push(`I was there for the ${t.event.toLowerCase()}.`); else if (places.length) s.push(`I went to ${places[places.length - 1]}.`);
  if (met.length) s.push(met.length > 1 ? `I talked with ${met[0]} and ${met[1]}.` : `I talked with ${met[0]}.`); else s.push(r.leanings.social > 0.6 ? 'I hardly talked to anyone. Tomorrow I will.' : 'It was quiet, which suits me.');
  if (r.coins - t.coins > 12) s.push('The purse is a little heavier.');
  return { day, text: s.join(' '), src: 'routine' };
}

/** Old journal entries keep their headline but not the words that were said, so the saved town stays small. */
export function trimLines(journal: JournalEntry[], keep = 80): void {
  let n = 0;
  for (let i = journal.length - 1; i >= 0; i--) if (journal[i].lines && ++n > keep) delete journal[i].lines;
}
