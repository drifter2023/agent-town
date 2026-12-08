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
export interface Post { home: string; work: string; from: number; to: number; stops?: string[]; wet?: string[]; tasks: string[]; spots: string[] } // spots: where at the workplace, see spots.ts
/** Zones are named, not numbered: `resolvePost` looks the label up, so a re-generated plan with other ids still works. */
export const POSTS: Record<string, Post> = {
  mei: { home: 'Nikaido Garden Homes', work: 'Yukinoshita Cafés', from: 7, to: 14, tasks: ['Kneading the morning dough', 'Baking melon pan', 'Filling the bread shelves', 'Serving fresh bread'], spots: ['shop:bakery', 'shop'] },
  biscuit: { home: 'Omachi Old Town', work: 'Post Office', from: 8, to: 14, stops: ['Omachi Apartments', 'Nameri Riverside Homes', 'Nikaido Garden Homes', 'Bayview Apartments', 'Wadazuka Row Houses', 'Yuigahama Cottages', 'Hase Garden Houses', 'Ogigayatsu Homes', 'Zaimokuza Seaside Villas', 'South Beach Houses'], tasks: ['Sorting the mail', 'Delivering letters', 'Delivering parcels'], spots: ['post', 'front'] },
  mochi: { home: 'Omachi Apartments', work: 'Komachi-dori Shops', from: 10, to: 17, tasks: ['Minding the craft shop', 'Wrapping a souvenir', 'Dusting the shelves', 'Napping behind the till'], spots: ['shop:crafts', 'shop'] },
  tom: { home: 'Bayview Apartments', work: 'Yuigahama Market', from: 8, to: 16, tasks: ['Stacking Kamakura vegetables', 'Weighing tomatoes', 'Calling out the specials', 'Counting the till'], spots: ['stall'] },
  momo: { home: 'Hase Garden Houses', work: 'Onari-dori Cafés', from: 9, to: 17, tasks: ['Pulling espresso', 'Pouring a leaf into a latte', 'Wiping down the counter', 'Roasting a new blend'], spots: ['shop:coffee', 'shop'] },
  hoot: { home: 'Sasuke Hillside Homes', work: 'Onari Elementary School', from: 8, to: 15, tasks: ['Teaching arithmetic', 'Reading a story to the class', 'Marking homework', 'Teaching the history of Kamakura'], spots: ['school'] },
  ines: { home: 'Wadazuka Row Houses', work: 'Kamakura Central Hospital', from: 8, to: 16, tasks: ['Checking on the patients', 'Changing a bandage', 'Updating the charts', 'Handing out medicine'], spots: ['hospital'] },
  nibbles: { home: 'Ogigayatsu Homes', work: 'Onari Elementary School', from: 8, to: 14, tasks: ['Learning arithmetic', 'Drawing in the back row', 'Playing at recess', 'Practising kanji'], spots: ['school', 'play'] },
  walt: { home: 'South Beach Houses', work: 'Zaimokuza Harbor', from: 6, to: 12, stops: ['Zaimokuza Beach', 'Zaimokuza Harbor', 'Harbor Fish Market'], wet: ['Harbor Boatyard', 'Harbor Fish Market'], tasks: ['Fishing off the pier', 'Casting a line', 'Mending nets', 'Selling the catch'], spots: ['end', 'pier'] },
  hana: { home: 'Nameri Riverside Homes', work: 'Tsurugaoka Hachimangu', from: 8, to: 15, stops: ['Jomyoji Tea Garden', 'Hokokuji Bamboo Temple', 'Myohonji Temple', 'Genjiyama Park', 'Tsurugaoka Hachimangu'], wet: ['Jomyoji Tea Garden'], tasks: ['Raking the gravel', 'Pruning the azaleas', 'Watering the moss', 'Trimming the tea bushes'], spots: ['garden', 'court'] },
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

/** What somebody stands next to in a zone, the most fitting first: their work, the event, food, or simply a good place to be. */
export function spotTags(r: Resident, zone: ZoneDef, o: { working: boolean; event: TownEvent | null; home: boolean }): string[] {
  const p = POSTS[r.id], l = zone.label;
  if (o.home) return ['door', 'garden'];
  if (o.working) return r.id === 'walt' ? (l === 'Harbor Fish Market' ? ['stall'] : l === 'Harbor Boatyard' ? ['gear'] : l === 'Zaimokuza Beach' ? ['shore', 'gear', 'seat'] : ['end', 'pier']) : r.id === 'biscuit' && p && l !== p.work ? ['door'] : p?.spots ?? [];
  if (o.event) return EVENT_SPOTS[o.event.name] ?? [];
  const at = placeOf(zone);
  if (at.food) return r.needs.hunger < 60 ? ['stall', 'shop', 'seat'] : ['seat', 'shop', 'tea'];
  return r.leanings.social < 0.5 ? ['end', 'library', 'seat', 'shore', 'garden'] : ['tea', 'play', 'court', 'seat', 'sight', 'library'];
}
const EVENT_SPOTS: Record<string, string[]> = { // where the crowd gathers
  'Morning fish auction': ['stall', 'gear'], 'Archery at the shrine': ['court', 'sight'], 'Matcha in the bamboo': ['tea', 'court', 'seat'], 'Lantern evening': ['shop', 'court', 'sight'], 'Story hour': ['library', 'seat'],
  'Beach clean-up': ['gear', 'seat', 'door'], 'Tea tasting': ['tea', 'garden', 'seat'], 'Windsurf race': ['gear', 'seat'], 'Fireworks over the bay': ['seat', 'door'], 'Bon dance': ['sight', 'play', 'tea'],
};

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

/** '3 PM', '5:30 PM'. */
export const clock = (tick: number): string => { const m = ((tick % 1440) + 1440) % 1440, h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
export type Phase = 'before' | 'on' | 'over';
export const phaseOf = (e: TownEvent, tick: number): Phase => (tick < e.from ? 'before' : tick < e.to ? 'on' : 'over');
/** The one sentence about an event that is true at this minute. The AI mind gets it word for word. */
export function eventFact(e: TownEvent, tick: number, at: string): string {
  const p = phaseOf(e, tick), ago = dayOf(tick) - dayOf(e.from), day = ago <= 0 ? '' : ago === 1 ? ' yesterday' : ` ${ago} days ago`, is = isAre(e.name), The = `The ${e.name.toLowerCase()} at ${at}`;
  if (e.off) return `${The} ${is} called off today because of the rain.`;
  return p === 'before' ? `${The} starts at ${clock(e.from)}, not yet begun: nobody has been there yet.` : p === 'on' ? `${The} ${is} on now, until ${clock(e.to)}.` : `${The} ended at ${clock(e.to)}${day}.`;
}
export const isAre = (name: string): 'is' | 'are' => (/^Fireworks/.test(name) ? 'are' : 'is');
/** The event a memory belongs to (`ev-<day>-<n>`), or null. */
export const eventOfFact = (id: string, plan: TownPlan, seed: number): TownEvent | null => { const m = id.match(/^ev-(\d+)-\d$/); return m ? eventsOf(Number(m[1]), plan, seed).find(e => e.id === id) ?? null : null; };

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
    sunny: dark(w.tick) ? ['So many stars tonight.', 'The moon has the whole street to itself.'] : ['What a sky. You can see Mt. Fuji.', 'Even the cats have moved into the shade.', 'I should sit in the sun for a minute.'], breeze: ['The wind smells of salt today.', 'That wind will have my hat one day.', 'Somebody will be chasing laundry now.'], overcast: ['Grey sky, soft light. I do not mind it.', 'It could rain. It could also not.'],
    rain: w.zone && placeOf(w.zone).indoor ? ['Good thing I am under a roof.', 'The rain sounds nice from in here.'] : ['I should have brought an umbrella.', 'My shoes will need a day to dry.'], sakura: ['There is a petal on my head again.', 'One petal landed on my nose. That must be luck.'],
  };
  const own = w.mood === 'Content' || w.mood === 'Cheerful' || w.mood === 'Focused' ? VOICES[w.r.id]?.mind : undefined;
  const list = s < 0.15 ? bySky[w.weather] : own && s < 0.7 ? own : byMood[w.mood];
  return pick(list, rnd(seedOf(w.r.id), w.tick, 4));
}
const dark = (tick: number): boolean => { const m = tick % 1440; return m >= 1080 || m < 330; };

/** A voice: how they talk and what is on their mind (for the AI), greetings by time of day, thoughts, and small talk that nobody else would make. */
interface Voice { note: string; hello: string[]; am: string[]; pm: string[]; eve: string[]; mind: string[]; talk: Array<[topic: string, question: string, answer: string]> }
export const VOICES: Record<string, Voice> = {
  mei: { note: 'brisk and practical, talks of dough and oven times, worries about cracked melon pan',
    hello: ['Oh, hello. Have you eaten?', 'You look hungry. Are you?'], am: ['Morning! Still warm from the oven.'], pm: ['Hello! There are two rolls left.'], eve: ['Evening! The oven is off at last.'],
    mind: ['If the crust cracks once more I will call it a pattern.', 'Tom still owes me a crate of lemons.', 'Somebody should invent a quieter rolling pin.'],
    talk: [['melon pan', 'How is the melon pan coming along?', 'The crust cracked again. Less sugar next time.'], ['the old oven', 'Is the old oven still holding up?', 'It leans to the left. So do my loaves.'], ['walnut rolls', 'What sold out first?', 'The walnut rolls. I did not get one myself.']] },
  biscuit: { note: 'quick, excited, short sentences, proud of never losing a letter, puzzled by a postcard with no name on it',
    hello: ['There you are!', 'Hi hi hi! No letter for you today!'], am: ['Morning! I am already late!'], pm: ['Hi! Half the bag is empty!'], eve: ['Evening! All letters are home!'],
    mind: ['Left paw, right paw, next door.', 'That postcard has to belong to somebody.', 'I could smell that this one came from the seaside.'],
    talk: [['a postcard with no name', 'Anything odd in the mail?', 'A postcard with no name on it. I will find the owner!'], ['shortcuts', 'Which lane is the fastest?', 'The one behind the station. Now two of us know.'], ['the longest round', 'How far do you run in a day?', 'From the river to the sea and back. Twice!']] },
  mochi: { note: 'few words, dry and teasing, loves naps and warm windowsills, dislikes noise',
    hello: ['Mm. Hello.', 'You again. Good.'], am: ['Morning. Not so loud.'], pm: ['Mm. I was nearly asleep.'], eve: ['Evening. My best hour.'],
    mind: ['This spot is warm. I was here first.', 'If I blink slowly, the day goes slower too.', 'Paper cranes. Who keeps buying paper cranes?'],
    talk: [['naps', 'Did you sleep at the till again?', 'I was guarding it. With my eyes closed.'], ['the craft shop', 'Have you sold anything?', 'One paper crane. I wrapped it for ten minutes.'], ['windowsills', 'Where is the best windowsill in town?', 'Not telling. It only fits one.']] },
  tom: { note: 'plain and neighbourly, counts everything, talks of vegetables, has a cart with a bad wheel',
    hello: ['Hello there, neighbour.', 'Good to see you.'], am: ['Morning, neighbour. Crates are in.'], pm: ['Afternoon. Mind the cart.'], eve: ['Evening, neighbour. Shutters are down.'],
    mind: ['Count the crates, then count them again.', 'That cart wheel will see another spring.', 'The early radish gets the good basket.'],
    talk: [['tomatoes', 'Are the tomatoes ripe yet?', 'Two more days. Not one sooner.'], ['the price of radish', 'Is everything dearer again?', 'Only the radish. I have said sorry to everybody.'], ['a bad wheel', 'Did you fix that cart?', 'One wheel. Now the other three squeak.']] },
  momo: { note: 'playful, describes everything as a taste, plays scratched old records in the café',
    hello: ['Hey! Sit down a minute.', 'Hello, hello!'], am: ['Morning! First cup or second?'], pm: ['Hey! You look like an iced latte.'], eve: ['Evening! The machine is asleep, I am not.'],
    mind: ['Toast and rain. That is how the blend should taste.', 'I can still hear that record skipping.', 'Somewhere there is a cup that does not drip.'],
    talk: [['a new blend', 'Is the new blend ready?', 'Almost. It tastes of toast and rain.'], ['latte art', 'What did you pour today?', 'A fern. Somebody thanked me for the fish.'], ['old records', 'What do you play in the café?', 'A scratched one. It skips at the best part.']] },
  hoot: { note: 'old-fashioned and precise, offers small facts of town history, keeps losing the spectacles',
    hello: ['Whom do I see there?', 'Ah, good company.'], am: ['Good morning to you.'], pm: ['Ah, good day to you.'], eve: ['Good evening to you.'],
    mind: ['One good question is worth three answers.', 'I must not mark homework after nine again.', 'On the old maps this street lies a little to the left.'],
    talk: [['homework', 'How was the homework this time?', 'One pupil wrote about a whale with a hat. Full marks.'], ['old Kamakura', 'Tell me something about the old town.', 'This street was a stream once. It still hums after rain.'], ['lost spectacles', 'Have you found your spectacles?', 'They were on my beak the whole time.']] },
  ines: { note: 'calm and direct, makes kind jokes, tells everybody to rest and never does',
    hello: ['Hello! Looking after yourself?', 'Hi. You look well.'], am: ['Morning. Did you sleep enough?'], pm: ['Hi. Have you had some water?'], eve: ['Evening. You should sit down.'],
    mind: ['Shoulders down. Breathe out. Good advice, nurse.', 'I said four minutes of rest, and I meant it.', 'Nobody has fainted all day. Suspicious.'],
    talk: [['the ward', 'Was it a busy round?', 'One bandage and three jokes. The jokes worked faster.'], ['sitting down', 'Do you ever sit down?', 'On the stairs, for four minutes. It was a holiday.'], ['first aid', 'Is the first-aid class still on?', 'Yes. I need somebody who can faint well.']] },
  nibbles: { note: 'a curious child, asks odd questions, always hungry, has a kite stuck in a tree',
    hello: ['Hey! Guess what!', 'Hi! Want to see something?'], am: ['Morning! I had two breakfasts!'], pm: ['Hi! School is so long!'], eve: ['Hi! I am allowed to be up!'],
    mind: ['The kite is still up there. I just know it.', 'Eleven seeds left. Ten. Nine.', 'What if the sea is only a very big puddle?'],
    talk: [['a kite in a tree', 'Did you get your kite back?', 'It is still in the tree. I can see its tail!'], ['kanji', 'How is the kanji going?', 'I know a hundred now. Ninety are about food.'], ['sunflower seeds', 'What is in your cheeks?', 'Nothing. Seeds. Do you want one?']] },
  walt: { note: 'gruff old fisher, very short sentences, tells of the big fish that got away',
    hello: ['Ahoy.', 'Hm. There you are.'], am: ['Morning. Tide is turning.'], pm: ['Hm. Boats are in.'], eve: ['Evening. Nets are dry.'],
    mind: ['It was this big. Nobody believes me.', 'Knot, pull, knot, pull.', 'The gulls know something.'],
    talk: [['the one that got away', 'Any sign of the big one?', 'Broke my line again. I think it waved.'], ['the tide', 'How was the water?', 'Flat before dawn. Fish like a quiet street too.'], ['old nets', 'Still mending that net?', 'It is more knots than net by now.']] },
  hana: { note: 'gentle and observant, speaks of plants and snails as if they were neighbours',
    hello: ['Oh, what a nice surprise.', 'Hello! Mind the moss.'], am: ['Morning! The dew is still on.'], pm: ['Hello! I have soil on my nose, I know.'], eve: ['Evening. The flowers have closed up.'],
    mind: ['The snail made it to the wall. Good for the snail.', 'Blue or pink? Let the hydrangeas decide.', 'Moss never hurries, and look at it.'],
    talk: [['hydrangeas', 'Are the hydrangeas awake?', 'Blue by the wall, pink by the gate. They argue.'], ['moss', 'Is moss hard work?', 'You water it and you wait. Then you wait again.'], ['a snail', 'What is in that basket?', 'A snail. It is moving to a better neighbourhood.']] },
};
export function helloOf(r: Resident, tick: number): string {
  const v = VOICES[r.id], h = Math.floor((tick % 1440) / 60); if (!v) return 'Hello!';
  return pick([...v.hello, ...(h >= 4 && h < 11 ? v.am : h >= 11 && h < 18 ? v.pm : v.eve)], rnd(seedOf(r.id), tick, 8));
}
/** The rest of a conversation after the greeting: three or four turns, starting with `b`. */
export function turnsOf(a: Resident, b: Resident, o: { tick: number; weather: WeatherKind; fact: string | null; event: TownEvent | null; there: boolean; sky: boolean; tier: Bond['tier']; about: string | null; mood: Mood }): { topic: string; lines: Array<{ id: string; text: string }> } {
  const r = rnd(seedOf(a.id), seedOf(b.id), o.tick), A = (text: string) => ({ id: a.id, text }), B = (text: string) => ({ id: b.id, text });
  const bye = o.tier === 'Close friend' ? pick(['Same time tomorrow?', 'Come by later, I mean it.'], r) : o.tier === 'Friend' ? pick(['See you around!', 'Let us do this again.'], r) : pick(['Well, take care.', 'Nice talking to you.'], r);
  if (o.fact) return { topic: 'some news', lines: [B(pick(['What is new?', 'Anything I should know?', 'You look like you have news.'], r)), A(o.fact), B(pick(b.leanings.adventurous > 0.5 ? ['No! Really? I want to hear everything.', 'And nobody told me?', 'I have to tell somebody at once.'] : ['Is that so. Good to know.', 'Well, well. Who would have thought.', 'You hear everything first.'], rnd(seedOf(b.id), o.tick, 6))), A(bye)] };
  const q = rnd(seedOf(b.id), seedOf(a.id), o.tick, 5), ev = o.event && !o.event.off ? o.event : null, en = ev ? ev.name.toLowerCase() : '';
  if (ev && q < (o.there ? 0.7 : 0.35)) {
    const on = phaseOf(ev, o.tick) === 'on';
    return { topic: `the ${en}`, lines: o.there ? [B(pick(['Good spot you have here.', 'So many people today.'], r)), A(a.leanings.social > 0.5 ? `I would not miss the ${en}.` : 'From here I can see it all, and nobody sees me.'), B(bye)]
      : [B(on ? `The ${en} ${isAre(ev.name)} on now. Are you going?` : `Are you going to the ${en}? It starts at ${clock(ev.from)}.`), A(a.leanings.social > 0.5 ? (on ? 'On my way. Come along!' : 'I would not miss it. Come along!') : 'If it is not too crowded.'), B(bye)] };
  }
  if (o.about && o.tier !== 'Acquaintance' && q < 0.5) return { topic: o.about, lines: [B(`Have you seen ${o.about} lately?`), A(pick([`${o.about} is doing fine, I think.`, `We should all go out together, with ${o.about}.`, `${o.about} walked past me without a word. Busy day.`], r)), B(bye)] };
  if (o.mood === 'Tired') return { topic: 'a long day', lines: [B('You look tired.'), A('Long day. I am going to bed early.'), B('Do that. ' + bye)] };
  const sky: Record<WeatherKind, [string, string]> = { sunny: dark(o.tick) ? ['Look at all those stars.', 'I counted forty. Then I lost count.'] : ['Plenty of sun today.', 'I can see Mt. Fuji from my street.'], breeze: ['That wind! Straight off the bay.', 'The windsurfers must be happy.'], overcast: ['Looks like it might rain.', 'It can make up its mind any time.'], rain: ['What weather.', 'Good for the hydrangeas, at least.'], sakura: ['Look at all these petals.', 'I could stand here for an hour.'] };
  if (o.sky && q > 0.78) return { topic: WEATHER, lines: [B(sky[o.weather][0]), A(sky[o.weather][1]), B(bye)] };
  const own = VOICES[a.id]?.talk;
  if (own && q < 0.95) { const t = own[(dayOf(o.tick) + Math.floor(r * own.length)) % own.length]; return { topic: t[0], lines: [B(t[1]), A(t[2]), B(bye)] }; }
  return { topic: 'work', lines: [B(`How is life as a ${a.role}?`), A(a.leanings.ambitious > 0.55 ? 'Busy. I have plans, you know.' : 'Slow and steady, the way I like it.'), B(bye)] };
}
export const WEATHER = 'the weather';

/** The exchange of the day that is worth remembering: two lines in a row, and where they were said. */
export interface Moment { news: boolean; withName: string; at: string; first: { name: string; text: string }; second: { name: string; text: string }; event: string | null }
const AFTER: Record<string, string[]> = { // how a routine diary page ends, by the feeling of the day
  lonely: ['I would have liked to say more.', 'The house is very quiet now.'], glad: ['I am still smiling about it.', 'I will remember that one.'], proud: ['I was glad to be part of it.', 'I stood there longer than I had planned.'],
  tired: ['My feet are asleep already.', 'I will think about it tomorrow.'], amused: ['I laughed all the way home.', 'I must tell that to somebody.'], calm: ['That was enough for one day.', 'Nothing else needs to happen tonight.'], eager: ['Tomorrow I want to know more.', 'I have an idea for tomorrow.'],
};
export const FEELINGS: Record<string, string> = { lonely: 'a little lonely', glad: 'warm and glad', proud: 'proud to have been there', tired: 'tired to the bone, but fine', amused: 'secretly amused', calm: 'calm', eager: 'restless for tomorrow' };
/** One feeling for the day, from how it went and who they are. */
export function feelingOf(r: Resident, day: number): string {
  const l = r.leanings, list = ['calm', 'amused']; if (r.needs.social < 35) return 'lonely';
  if (r.today.event) list.push('proud', 'proud'); if (Object.keys(r.today.met).length > 2) list.push('glad', 'glad'); if (r.needs.energy < 35) list.push('tired'); if (l.ambitious > 0.55 || l.adventurous > 0.7) list.push('eager', 'eager');
  return pick(list, rnd(seedOf(r.id), day, 31));
}

/** One moment, not a list of places and people. */
export function diaryOf(r: Resident, day: number, o: { weather: WeatherKind; label: (id: string) => string; moment: Moment | null }): DiaryEntry {
  const t = r.today, m = o.moment, rest = AFTER[feelingOf(r, day)], end = pick(rest, rnd(seedOf(r.id), day, 32)), place = t.places.length ? o.label(t.places[t.places.length - 1]) : '', k = rnd(seedOf(r.id), day, 33); let s: string;
  if (t.event && (!m || k < 0.4 || feelingOf(r, day) === 'proud')) s = `I was there for the ${t.event.toLowerCase()}. ${end}`;
  else if (m) { const x = m.news ? m.first : m.second; s = x.name === r.name ? `I told ${m.withName}: "${x.text}" ${end}` : `${x.name} said${m.at ? ` at ${m.at}` : ''}: "${x.text}" ${end}`; }
  else if (place) s = `I sat for a while at ${place} and talked to nobody. ${end}`;
  else s = o.weather === 'rain' ? `Rain on the roof, and I have not said a word to anyone. ${end}` : `It was only work and home today. ${end}`;
  return { day, text: s, src: 'routine' };
}

/** Old journal entries keep their headline but not the words that were said, so the saved town stays small. */
export function trimLines(journal: JournalEntry[], keep = 80): void {
  let n = 0;
  for (let i = journal.length - 1; i >= 0; i--) if (journal[i].lines && ++n > keep) delete journal[i].lines;
}
