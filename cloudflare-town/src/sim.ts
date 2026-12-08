import type { Bond, JournalEntry, Mood, Resident, ResidentFact, ResidentState, ResidentView, Talk, TownEvent, TownPlan, TownSnapshot, WeatherKind, ZoneDef } from './types.ts';
import { TownGrid } from './map-grid.ts';
import { POSTS, START_BOND, START_BONDS, clamp, compat, dayOf, diaryOf, dutyTask, dutyZoneLabel, eventsOf, helloOf, isOpenAt, lifeDay, moodOf, pairKey, placeOf, pullOf, rnd, seedOf, thoughtOf, tierOf, trimLines, turnsOf, weatherAt, weatherNews } from './life.ts';

/** The one and only pace of a town: 1 game minute = 1 real second, so a game day lasts 24 real minutes. Not configurable. */
export const REAL_MS_PER_GAME_MINUTE = 1000;
export const STATE_VERSION = 2;
export const HELLO_TICKS = 5, LINE_TICKS = 3; // how long the greeting and each later line of a conversation stay up
/** The tick at which line i of a conversation is spoken. */
export const lineAt = (t: Talk, i: number): number => t.start + (i ? HELLO_TICKS + (i - 1) * LINE_TICKS : 0);
export const talkEnd = (t: Talk): number => lineAt(t, t.lines.length);
const JOURNAL_CAP = 600, FACT_CAP = 24, FACT_LIFE = 3 * 1440;

export interface SimState {
  v: number;
  tick: number; // game minutes since Day 1 00:00 (starts at 7:00 AM = 420)
  residents: Resident[];
  journal: JournalEntry[];
  chats: Record<string, number>; // pairKey -> tick of their latest chat, so the history is not flooded
  bonds: Record<string, number>; // pairKey -> 0..100
  talks: Talk[]; // going on right now
  talkSeq: number;
  diaryRev: number; // goes up whenever a diary changes
}

export function formatTime(tick: number): { day: number; timeStr: string; hour: number } {
  const day = Math.floor(tick / 1440) + 1;
  const mins = ((tick % 1440) + 1440) % 1440;
  const hour = Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, '0');
  const h12 = ((hour + 11) % 12) + 1;
  const ap = hour < 12 ? 'AM' : 'PM';
  return { day, timeStr: `Day ${day} · ${h12}:${mm} ${ap}`, hour };
}

const RESIDENT_SEEDS = [
  { id: 'mei', name: 'Mei', species: 'Human', role: 'baker', color: '#F2836B', wake: 360, bed: 1320, sight: 10, hear: 16, l: { social: 0.45, thrifty: 0.8, ambitious: 0.7, adventurous: 0.3 } },
  { id: 'biscuit', name: 'Biscuit', species: 'Shiba dog', role: 'mail carrier', color: '#3D4F7A', wake: 350, bed: 1300, sight: 10, hear: 22, l: { social: 0.9, thrifty: 0.3, ambitious: 0.4, adventurous: 0.8 } },
  { id: 'mochi', name: 'Mochi', species: 'Cat', role: 'shop clerk', color: '#F28BB0', wake: 420, bed: 1380, sight: 12, hear: 16, l: { social: 0.35, thrifty: 0.5, ambitious: 0.3, adventurous: 0.6 } },
  { id: 'tom', name: 'Tom', species: 'Human', role: 'grocer', color: '#F7CF5A', wake: 370, bed: 1310, sight: 10, hear: 14, l: { social: 0.5, thrifty: 0.8, ambitious: 0.5, adventurous: 0.2 } },
  { id: 'momo', name: 'Momo', species: 'Red panda', role: 'barista', color: '#4E8A5C', wake: 400, bed: 1330, sight: 10, hear: 16, l: { social: 0.8, thrifty: 0.4, ambitious: 0.5, adventurous: 0.5 } },
  { id: 'hoot', name: 'Prof. Hoot', species: 'Owl', role: 'teacher', color: '#6FB3E8', wake: 380, bed: 1350, sight: 14, hear: 16, l: { social: 0.5, thrifty: 0.6, ambitious: 0.6, adventurous: 0.3 } },
  { id: 'ines', name: 'Ines', species: 'Human', role: 'nurse', color: '#6CC9A0', wake: 365, bed: 1320, sight: 10, hear: 16, l: { social: 0.6, thrifty: 0.5, ambitious: 0.7, adventurous: 0.4 } },
  { id: 'nibbles', name: 'Nibbles', species: 'Hamster', role: 'student', color: '#B59AE6', wake: 390, bed: 1250, sight: 8, hear: 14, l: { social: 0.8, thrifty: 0.2, ambitious: 0.3, adventurous: 0.9 } },
  { id: 'walt', name: 'Walt', species: 'Human', role: 'fisher', color: '#58B7C4', wake: 330, bed: 1270, sight: 10, hear: 11, l: { social: 0.3, thrifty: 0.7, ambitious: 0.2, adventurous: 0.5 } },
  { id: 'hana', name: 'Hana', species: 'Rabbit', role: 'gardener', color: '#C59CE6', wake: 375, bed: 1310, sight: 10, hear: 16, l: { social: 0.65, thrifty: 0.5, ambitious: 0.4, adventurous: 0.5 } },
];

/** Home, workplace and hours of a seed on this plan. On a plan without those labels: any home and the first zone that suits. */
function resolvePost(id: string, idx: number, plan: TownPlan): { home: ZoneDef; work: ZoneDef; from: number; to: number } {
  const p = POSTS[id], by = (label: string) => plan.zones.find(z => z.label === label), res = plan.zones.filter(z => z.t === 'res');
  const home = by(p.home) ?? res[idx % Math.max(1, res.length)] ?? plan.zones[0];
  const type = /school/i.test(p.work) ? 'school' : /hospital/i.test(p.work) ? 'hospital' : null;
  const work = by(p.work) ?? (type && plan.zones.find(z => z.style === type)) ?? plan.zones.filter(z => z.t === (id === 'walt' || id === 'hana' ? 'grn' : 'com'))[idx % 3] ?? home;
  return { home, work, from: p.from, to: p.to };
}
const seedFact = (s: { id: string; name: string; role: string }, work: ZoneDef): string => `${s.name} works as a ${s.role} at ${work.label}.`;
const freshDay = (tick: number, coins: number): Resident['today'] => ({ day: lifeDay(tick), met: {}, places: [], event: null, coins });
const freshMind = (tick: number, coins: number) => ({
  dutyZoneId: null, nextPick: tick, lastPlaces: [], lastTalk: -999, inspiredUntil: 0, plan: null, diary: [], lastAiTick: -9999,
  thought: { text: 'A new day. Let us see what it brings.', tick, src: 'routine' as const }, today: freshDay(tick, coins),
});
function startBonds(ids: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of ids) for (const b of ids) if (a < b) out[pairKey(a, b)] = START_BONDS[pairKey(a, b)] ?? START_BOND;
  return out;
}

export function createInitialState(plan: TownPlan, grid: TownGrid): SimState {
  const residents: Resident[] = RESIDENT_SEEDS.map((s, idx) => {
    const { home, work, from, to } = resolvePost(s.id, idx, plan), [x, y] = grid.zoneWalkableSpot(home, idx), coins = 40 + idx * 5;
    return {
      id: s.id, name: s.name, species: s.species, role: s.role, color: s.color, x, y,
      targetZoneId: null, path: [], homeZoneId: home.id, workZoneId: work.id, workFrom: from, workTo: to, wakeMin: s.wake, bedMin: s.bed, coins,
      needs: { hunger: 78, energy: 85, social: 65, fun: 70 }, leanings: { ...s.l }, sight: s.sight, hear: s.hear,
      activity: `Waking up at ${home.label}`, bubble: null,
      facts: [{ id: `seed-${s.id}`, about: s.id, text: seedFact(s, work), depth: 0, tick: 420 }],
      trail: [], talk: null, ...freshMind(420, coins),
    };
  });
  return {
    v: STATE_VERSION, tick: 420, residents, chats: {}, bonds: startBonds(residents.map(r => r.id)), talks: [], talkSeq: 0, diaryRev: 0,
    journal: [{ tick: 420, kind: 'event', ids: [], text: `Morning breaks over ${plan.shortName}.` }],
  };
}

/** Brings a state saved by an earlier version up to date. Null if it belongs to another map. */
export function reviveState(raw: unknown, plan: TownPlan, grid?: TownGrid): SimState | null {
  const old = raw as (Partial<SimState> & { wishes?: unknown }) | null;
  if (!old || typeof old.tick !== 'number' || !Array.isArray(old.residents) || !old.residents.length) return null;
  const tick = old.tick, zones = new Set(plan.zones.map(z => z.id)), fresh = (old.v ?? 1) < STATE_VERSION;
  if (old.residents.some(r => !zones.has(r.homeZoneId) || !zones.has(r.workZoneId))) return null;
  const facts = new Map<string, string>();
  const residents = old.residents.map((o, i) => {
    const { pendingWhisper: _w, aiOnline: _a, ...rest } = o as Resident & { pendingWhisper?: unknown; aiOnline?: unknown };
    const r = { ...freshMind(tick, rest.coins ?? 40), ...rest, trail: [], talk: rest.talk ?? null } as Resident; // whatever the old version did not know gets its default
    const seed = RESIDENT_SEEDS.find(s => s.id === r.id);
    if (!fresh || !seed) return r;
    // Version 1 gave out homes and jobs by list order (the fisher worked at the Great Buddha). Everybody gets the right ones, once.
    const { home, work, from, to } = resolvePost(r.id, i, plan), wasHome = r.targetZoneId === r.homeZoneId || r.targetZoneId === null, slept = r.activity.startsWith('Sleeping');
    Object.assign(r, { homeZoneId: home.id, workZoneId: work.id, workFrom: from, workTo: to, wakeMin: seed.wake, bedMin: seed.bed, path: [], talk: null, bubble: null, targetZoneId: null, lastAiTick: -9999, nextPick: tick });
    if (wasHome && grid) { [r.x, r.y] = grid.zoneWalkableSpot(home, i); r.targetZoneId = home.id; r.activity = `${slept ? 'Sleeping' : 'Resting'} at ${home.label}`; }
    else r.activity = 'Looking around';
    facts.set(`seed-${r.id}`, seedFact(seed, work));
    return r;
  });
  for (const r of residents) r.facts = (r.facts ?? []).map(f => (facts.has(f.id) ? { ...f, text: (f.text.startsWith('Someone mentioned: ') ? 'Someone mentioned: ' : '') + facts.get(f.id) } : f));
  const idOf = new Map(residents.map(r => [r.name, r.id]));
  const journal = ((old.journal ?? []) as Array<JournalEntry & { who?: string; kind: string }>)
    .filter(e => ['event', 'activity', 'gossip', 'chat'].includes(e.kind))
    .map(({ who, ...e }) => ({ ...e, ids: e.ids ?? String(who ?? '').split(' & ').map(n => idOf.get(n)).filter((x): x is string => !!x) }) as JournalEntry);
  return {
    v: STATE_VERSION, tick, residents, journal, chats: fresh ? {} : old.chats ?? {}, bonds: { ...startBonds(residents.map(r => r.id)), ...(old.bonds ?? {}) },
    talks: old.talks ?? [], talkSeq: old.talkSeq ?? 0, diaryRev: old.diaryRev ?? 0,
  };
}

export function isSleeping(r: Resident, tick: number): boolean {
  const m = tick % 1440;
  return m >= r.bedMin || m < r.wakeMin;
}
const atWorkHours = (r: Resident, tick: number): boolean => { const h = (tick % 1440) / 60; return h >= r.workFrom && h < r.workTo; };

export function residentState(r: Resident, tick: number): ResidentState {
  if (r.talk && r.talk.untilTick > tick) return 'talk'; // they stop for it, also in the middle of a walk
  if (r.path.length > 0) return 'walk';
  if (r.targetZoneId === r.homeZoneId && r.activity.startsWith('Sleeping')) return 'asleep';
  if (atWorkHours(r, tick) && (r.targetZoneId === r.workZoneId || r.targetZoneId !== null && r.targetZoneId === r.dutyZoneId)) return 'work';
  return r.targetZoneId === r.homeZoneId || r.targetZoneId === null ? 'home' : 'out';
}

type Log = (kind: JournalEntry['kind'], ids: string[], text: string, zoneId?: string, more?: Partial<JournalEntry>) => void;
interface Scene { state: SimState; plan: TownPlan; grid: TownGrid; zones: Map<string, ZoneDef>; weather: WeatherKind; event: TownEvent | null; log: Log }

/** The event that is on at this minute (or null), and the one to show an observer: on now, else the next one today. */
export function eventNow(tick: number, plan: TownPlan): TownEvent | null { return eventsOf(dayOf(tick), plan, seedOf(plan.slug)).find(e => tick >= e.from && tick < e.to) ?? null; }
export function eventShown(tick: number, plan: TownPlan): TownEvent | null { return eventsOf(dayOf(tick), plan, seedOf(plan.slug)).find(e => tick < e.to) ?? null; }

function eat(r: Resident, at: string, price: number, s: Scene, zoneId: string): void {
  r.needs.hunger = clamp(r.needs.hunger + 55, 0, 100);
  r.coins = Math.max(0, r.coins - price);
  r.bubble = { text: price ? `Grabbing a bite at ${at}!` : 'Home cooking is the best.', untilTick: s.state.tick + 3 };
  s.log('activity', [r.id], price ? `${r.name} had a bite to eat at ${at} for ${price} coins.` : `${r.name} ate at home.`, zoneId);
}

/** Settles a resident who has reached the end of a walk, and writes it into the history. */
function arrive(r: Resident, dest: ZoneDef, s: Scene): void {
  const { state, log } = s, tick = state.tick, at = dest.label || 'an empty lot', p = placeOf(dest);
  if (dest.id === r.homeZoneId) {
    const bed = isSleeping(r, tick) || r.needs.energy < 22;
    r.activity = bed ? `Sleeping at ${at}` : `Resting at ${at}`;
    log('activity', [r.id], bed ? `${r.name} went to bed at ${at}.` : `${r.name} came home to ${at}.`, dest.id);
    if (r.needs.hunger < (bed ? 65 : 40)) eat(r, at, 0, s, dest.id); // nobody goes to bed hungry
    if (bed && isSleeping(r, tick)) writeDiary(r, s);
    return;
  }
  const working = atWorkHours(r, tick) && (dest.id === r.workZoneId || dest.id === r.dutyZoneId);
  if (!working && !isOpenAt(p, tick) && dest.id !== r.workZoneId && dest.id !== r.dutyZoneId) { // a chat on the way, and the doors are shut
    r.activity = `Looking for another place near ${at}`; r.nextPick = tick + 2;
    log('activity', [r.id], `${r.name} found ${at} closed.`, dest.id);
    return;
  }
  if (working) {
    r.activity = `${dutyTask(r.id, r.role, dest, tick)} at ${at}`;
    log('activity', [r.id], `${r.name} is ${r.activity.charAt(0).toLowerCase()}${r.activity.slice(1)}.`, dest.id);
  } else {
    const ev = s.event && !s.event.off && s.event.zoneId === dest.id ? s.event : null, dry = s.weather === 'rain' && p.indoor, late = dest.id === r.workZoneId || dest.id === r.dutyZoneId;
    r.activity = late ? `Finishing up at ${at}` : ev ? `Enjoying the ${ev.name.toLowerCase()} at ${at}` : dry ? `Sheltering from the rain at ${at}` : `Visiting ${at}`;
    if (!r.today.places.includes(dest.id)) r.today.places.push(dest.id);
    r.lastPlaces = [dest.id, ...r.lastPlaces.filter(q => q !== dest.id)].slice(0, 3);
    if (!(p.food && r.needs.hunger < 65 && r.coins >= p.price)) log('activity', [r.id], ev ? `${r.name} joined the ${ev.name.toLowerCase()} at ${at}.` : dry ? `${r.name} is waiting out the rain at ${at}.` : late ? `${r.name} finished work at ${at}.` : `${r.name} is visiting ${at}.`, dest.id);
    if (p.quiet && rnd(seedOf(r.id), tick, 21) < 0.25 + 0.35 * r.leanings.ambitious) r.inspiredUntil = tick + 90;
  }
  if (p.food && r.needs.hunger < (working ? 45 : 65) && r.coins >= p.price && isOpenAt(p, tick)) eat(r, at, p.price, s, dest.id);
  if (!working) {
    if (p.green) r.needs.fun = clamp(r.needs.fun + (s.weather === 'rain' ? 8 : 26), 0, 100);
    else if (p.food && r.needs.fun < 60 && r.coins > 30 + 60 * r.leanings.thrifty) { r.coins -= 5; r.needs.fun = clamp(r.needs.fun + 20, 0, 100); log('activity', [r.id], `${r.name} bought a little something at ${at}.`, dest.id); }
    else r.needs.fun = clamp(r.needs.fun + 10, 0, 100);
  }
  think(r, s);
}

function writeDiary(r: Resident, s: Scene): void {
  const day = lifeDay(s.state.tick);
  if (r.diary.some(d => d.day === day)) return;
  const byId = new Map(s.state.residents.map(q => [q.id, q.name]));
  r.diary = [...r.diary, diaryOf(r, day, { weather: s.weather, names: ids => ids.map(i => byId.get(i)!).filter(Boolean), label: id => s.zones.get(id)?.label ?? '' })].slice(-7);
  s.state.diaryRev++;
}

const THINK_EVERY = 75;
function think(r: Resident, s: Scene): void {
  const best = friendsOf(r, s.state)[0], zone = r.targetZoneId ? s.zones.get(r.targetZoneId) ?? null : null;
  r.thought = { text: thoughtOf({ tick: s.state.tick, r, zone, weather: s.weather, mood: moodIn(r, s.state, s.weather, s.zones), friend: best ? s.state.residents.find(q => q.id === best.id)!.name : null }), tick: s.state.tick, src: 'routine' };
}

export function friendsOf(r: Resident, state: SimState): Bond[] {
  return state.residents.filter(o => o.id !== r.id).map(o => ({ id: o.id, v: Math.round(state.bonds[pairKey(r.id, o.id)] ?? START_BOND) })).filter(b => b.v >= 35).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)).map(b => ({ ...b, tier: tierOf(b.v) }));
}
export function moodIn(r: Resident, state: SimState, weather: WeatherKind, zones: Map<string, ZoneDef>): Mood {
  const st = residentState(r, state.tick), z = r.targetZoneId ? zones.get(r.targetZoneId) : null;
  return moodOf(r, {
    tick: state.tick, weather, working: st === 'work', asleep: st === 'asleep', outdoors: st === 'walk' || !!z && st === 'out' && !placeOf(z).indoor,
    friendNear: state.residents.some(o => o !== r && Math.abs(o.x - r.x) <= 5 && Math.abs(o.y - r.y) <= 5 && (state.bonds[pairKey(r.id, o.id)] ?? 0) >= 35 && !o.activity.startsWith('Sleeping')),
  });
}

/** May this resident follow an idea of their own right now? The AI mind never overrules sleep, hunger, work or closing time. */
export function ideaAllowed(r: Resident, z: ZoneDef | undefined, tick: number, weather: WeatherKind): z is ZoneDef {
  if (!z || isSleeping(r, tick) || isSleeping(r, tick + 60) || atWorkHours(r, tick) || r.needs.energy < 30 || r.needs.hunger < 35) return false;
  if (z.t !== 'com' && z.t !== 'grn' && z.style !== 'library' && z.style !== 'harbor') return false;
  const p = placeOf(z);
  return isOpenAt(p, tick) && !(weather === 'rain' && !p.indoor);
}

/** Free time: the place with the strongest pull, or undefined to stay. */
function choose(r: Resident, s: Scene): ZoneDef | undefined {
  const { state, plan, grid } = s, L = grid.lotScale; let best: ZoneDef | undefined, top = 0.35; // a place has to be worth getting up for
  for (const z of plan.zones) {
    if (z.id === r.targetZoneId) continue;
    let friends = 0;
    for (const o of state.residents) if (o !== r && o.targetZoneId === z.id && !o.activity.startsWith('Sleeping')) { const v = state.bonds[pairKey(r.id, o.id)] ?? 0; if (v >= 35) friends = Math.max(friends, v / 100); } // friends know each other's plans
    const dist = Math.abs((z.x + z.w / 2) * L - r.x) + Math.abs((z.y + z.h / 2) * L - r.y);
    const planned = !!r.plan && r.plan.zoneId === z.id && r.plan.untilTick > state.tick && ideaAllowed(r, z, state.tick, s.weather);
    const score = pullOf(r, z, { tick: state.tick, weather: s.weather, event: s.event, friends, dist, planned });
    if (score > top) { top = score; best = z; }
  }
  return best;
}
function mealPlace(r: Resident, s: Scene): ZoneDef {
  const L = s.grid.lotScale, home = s.zones.get(r.homeZoneId)!; let best = home, cost = (Math.abs((home.x + home.w / 2) * L - r.x) + Math.abs((home.y + home.h / 2) * L - r.y)) / 4 + 14 * (1 - r.leanings.thrifty);
  for (const z of s.plan.zones) {
    const p = placeOf(z), d = Math.abs((z.x + z.w / 2) * L - r.x) + Math.abs((z.y + z.h / 2) * L - r.y);
    if (!p.food || r.coins < p.price || !isOpenAt(p, s.state.tick + Math.ceil(d / 4))) continue;
    const c = d / 4 + p.price * (0.5 + 2 * r.leanings.thrifty) + (r.lastPlaces.includes(z.id) ? 6 : 0) + rnd(seedOf(r.id), seedOf(z.id), dayOf(s.state.tick)) * 8;
    if (c < cost) { cost = c; best = z; }
  }
  return best;
}

function startTalk(a: Resident, b: Resident, s: Scene): void {
  const { state } = s, tick = state.tick, key = pairKey(a.id, b.id);
  const fact = [...a.facts].reverse().find(f => f.about !== b.id && !b.facts.some(q => q.id === f.id)) ?? null; // the freshest first
  const about = friendsOf(a, state).find(f => f.id !== b.id && (state.bonds[pairKey(b.id, f.id)] ?? 0) >= 25);
  const clean = fact ? fact.text.replace(/^Someone mentioned: /, '') : null;
  const t = turnsOf(a, b, { tick, weather: s.weather, fact: clean, event: s.event ?? eventsOf(dayOf(tick), s.plan, seedOf(s.plan.slug)).find(e => tick < e.from) ?? null, tier: tierOf(state.bonds[key] ?? START_BOND), about: about ? state.residents.find(r => r.id === about.id)!.name : null, mood: moodIn(a, state, s.weather, s.zones) });
  const talk: Talk = { id: ++state.talkSeq, a: a.id, b: b.id, zoneId: s.grid.zoneIdx[a.y * s.grid.cols + a.x] >= 0 ? s.plan.zones[s.grid.zoneIdx[a.y * s.grid.cols + a.x]].id : null, start: tick, topic: t.topic, fact, lines: [{ id: a.id, text: helloOf(a, tick) }, ...t.lines], src: 'routine' };
  state.talks.push(talk); state.chats[key] = tick; a.lastTalk = b.lastTalk = tick;
  const until = talkEnd(talk);
  a.talk = { withId: b.id, untilTick: until }; b.talk = { withId: a.id, untilTick: until };
  a.bubble = { text: talk.lines[0].text, untilTick: tick + HELLO_TICKS };
}
/** Moves every conversation on by a minute, and writes it down when it is over. */
function runTalks(s: Scene): void {
  const { state, log } = s, byId = new Map(state.residents.map(r => [r.id, r]));
  state.talks = state.talks.filter(t => {
    const a = byId.get(t.a), b = byId.get(t.b); if (!a || !b) return false;
    const end = talkEnd(t), line = t.lines.find((_, i) => i > 0 && lineAt(t, i) === state.tick);
    if (state.tick < end) {
      if (line) byId.get(line.id)!.bubble = { text: line.text, untilTick: state.tick + LINE_TICKS };
      a.talk = { withId: b.id, untilTick: end }; b.talk = { withId: a.id, untilTick: end };
      return true;
    }
    a.talk = b.talk = null;
    const key = pairKey(a.id, b.id), v = state.bonds[key] ?? START_BOND;
    state.bonds[key] = clamp(v + 4 * compat(a.leanings, b.leanings) * (1 - v / 100), 0, 100); // the closer they are, the slower it grows
    if (tierOf(state.bonds[key]) !== tierOf(v)) log('event', [a.id, b.id], `${a.name} and ${b.name} are now ${tierOf(state.bonds[key]) === 'Friend' ? 'friends' : 'close friends'}.`);
    for (const [p, q] of [[a, b], [b, a]]) { p.needs.social = clamp(p.needs.social + 18 + 8 * v / 100, 0, 100); p.needs.fun = clamp(p.needs.fun + 4, 0, 100); p.today.met[q.id] = (p.today.met[q.id] ?? 0) + 1; }
    const at = t.zoneId ? s.zones.get(t.zoneId)?.label : '', where = at ? ` at ${at}` : '';
    if (t.fact && !b.facts.some(f => f.id === t.fact!.id)) learn(b, { ...t.fact, depth: t.fact.depth + 1, tick: state.tick });
    log(t.fact ? 'gossip' : 'chat', [a.id, b.id], t.fact ? `${a.name} told ${b.name}${where}: "${t.fact.text.replace(/^Someone mentioned: /, '')}"` : `${a.name} and ${b.name} talked about ${t.topic}${where}.`, t.zoneId ?? undefined, { lines: t.lines, src: t.src });
    return false;
  });
}
function learn(r: Resident, f: ResidentFact): void {
  r.facts.push(f);
  while (r.facts.length > FACT_CAP) { const i = r.facts.findIndex(q => !q.id.startsWith('seed-')); r.facts.splice(i < 0 ? 0 : i, 1); }
}

/** Deterministic routine mind: 1 tick = 1 game minute. Nothing a viewer does can steer it. */
export function stepSimulation(state: SimState, plan: TownPlan, grid: TownGrid): JournalEntry[] {
  state.tick += 1;
  const tick = state.tick, { hour } = formatTime(tick), minOfDay = tick % 1440, isNight = hour >= 20 || hour < 5, seed = seedOf(plan.slug);
  const zones = new Map(plan.zones.map(z => [z.id, z])), byLabel = new Map(plan.zones.map(z => [z.label, z])), added: JournalEntry[] = [];
  const weather = weatherAt(tick, seed).kind, before = weatherAt(tick - 1, seed).kind, events = eventsOf(dayOf(tick), plan, seed), event = events.find(e => tick >= e.from && tick < e.to) ?? null;
  const log: Log = (kind, ids, text, zoneId, more) => {
    const entry: JournalEntry = { tick, kind, ids, text, ...(zoneId ? { zoneId } : {}), ...more };
    state.journal.push(entry); added.push(entry);
    if (state.journal.length > JOURNAL_CAP) state.journal.shift();
    if (entry.lines) trimLines(state.journal);
  };
  const s: Scene = { state, plan, grid, zones, weather, event, log };
  if (minOfDay === 330) log('event', [], `Morning breaks over ${plan.shortName}.`);
  if (minOfDay === 1080) log('event', [], `The streetlights are on in ${plan.shortName}.`);
  if (weather !== before) { log('event', [], weatherNews(weather, plan.shortName)); for (const r of state.residents) r.nextPick = Math.min(r.nextPick, tick); } // think again
  for (const e of events) if (tick === e.from) { log('event', [], e.off ? `The ${e.name.toLowerCase()} is called off because of the rain.` : e.text, e.zoneId); if (!e.off) for (const r of state.residents) r.nextPick = Math.min(r.nextPick, tick + 1 + seedOf(r.id) % 5 + 5); }
  if (minOfDay === 300) {
    for (const k in state.bonds) state.bonds[k] = Math.max(START_BOND, state.bonds[k] - (state.bonds[k] - START_BOND) * (tick - (state.chats[k] ?? -9999) > 1440 ? 0.09 : 0.03)); // friendships fade slowly, and faster without a chat
    for (const r of state.residents) r.coins -= Math.round(r.coins * 0.12 * (1.2 - r.leanings.thrifty)); // rent and bills
  }

  for (let i = 0; i < state.residents.length; i++) {
    const r = state.residents[i];
    if (r.bubble && r.bubble.untilTick <= tick) r.bubble = null;
    r.trail = [];
    if (r.today.day !== lifeDay(tick)) { r.today = freshDay(tick, r.coins); r.facts = r.facts.filter(f => f.id.startsWith('seed-') || tick - f.tick < FACT_LIFE); }

    // 1. Needs drift per game minute
    const sleeping = isSleeping(r, tick), asleep = r.activity.startsWith('Sleeping');
    r.needs.hunger = clamp(r.needs.hunger - (sleeping ? 0.08 : 0.22), 0, 100);
    r.needs.energy = clamp(r.needs.energy + (sleeping || asleep ? 0.55 : -0.07), 0, 100); // lasts a waking day
    r.needs.social = clamp(r.needs.social - (sleeping || asleep ? 0.02 : 0.08 + 0.06 * r.leanings.social), 0, 100);
    r.needs.fun = clamp(r.needs.fun - (sleeping || asleep ? 0.02 : 0.1), 0, 100);

    if (r.talk) continue; // nobody walks off in the middle of a sentence

    // 2. Move along current path (up to 4 tiles per game minute -> crisp commute across 240x168)
    if (r.path.length > 0) {
      const steps = Math.min(4, r.path.length);
      for (let k = 0; k < steps; k++) { const next = r.path.shift()!; r.x = next[0]; r.y = next[1]; r.trail.push([r.x, r.y]); }
      if (r.path.length === 0 && r.targetZoneId) { const dest = zones.get(r.targetZoneId); if (dest) arrive(r, dest, s); }
      continue;
    }
    if (!asleep && tick - r.thought.tick >= THINK_EVERY) think(r, s);

    // 3. Sleep, hunger and work come first; what is left is free time
    let want: ZoneDef | undefined;
    if (sleeping || r.needs.energy < 22) {
      want = zones.get(r.homeZoneId);
      if (r.targetZoneId === r.homeZoneId && !asleep) { r.activity = `Sleeping at ${want?.label || 'home'}`; log('activity', [r.id], `${r.name} went to bed.`, r.homeZoneId); if (sleeping) writeDiary(r, s); }
    } else if (asleep && r.needs.energy < 60) {
      want = undefined; // dozed off early: sleep on until rested
    } else if (asleep) {
      r.activity = `Resting at ${zones.get(r.homeZoneId)?.label || 'home'}`;
      log('activity', [r.id], `${r.name} woke up.`, r.homeZoneId);
      if (r.needs.hunger < 70) eat(r, '', 0, s, r.homeZoneId);
      r.nextPick = tick + 20 + Math.floor(rnd(seedOf(r.id), tick) * 40); think(r, s);
    } else if (r.needs.hunger < 34) {
      want = mealPlace(r, s);
      if (want.id === r.targetZoneId) { const p = placeOf(want); if (want.id === r.homeZoneId) eat(r, want.label, 0, s, want.id); else if (p.food && r.coins >= p.price) eat(r, want.label, p.price, s, want.id); want = undefined; }
    } else if (atWorkHours(r, tick)) {
      const duty = byLabel.get(dutyZoneLabel(r.id, tick, weather === 'rain') ?? '') ?? zones.get(r.workZoneId)!;
      r.dutyZoneId = duty.id; want = duty;
      if (r.targetZoneId === duty.id) {
        if (tick % 15 === 0) r.coins += r.leanings.ambitious > 0.6 ? 3 : 2;
        if (tick % 60 === i) r.activity = `${dutyTask(r.id, r.role, duty, tick)} at ${duty.label}`;
      }
    } else if (tick >= r.nextPick) {
      r.dutyZoneId = null;
      want = choose(r, s);
      want ??= hour >= 19 || rnd(seedOf(r.id), tick, 9) < 0.35 ? zones.get(r.homeZoneId) : undefined;
      r.nextPick = tick + 40 + Math.floor(50 * rnd(seedOf(r.id), tick, 10)) + Math.round(20 * (1 - r.leanings.adventurous));
      if (want && r.plan && want.id === r.plan.zoneId) r.plan = null; // the idea has served its purpose
    }

    if (want && want.id !== r.targetZoneId) {
      const [gx, gy] = grid.zoneWalkableSpot(want, tick + i), path = grid.findPath(r.x, r.y, gx, gy);
      r.targetZoneId = want.id; r.path = path;
      r.activity = `Walking to ${want.label || 'an empty lot'}`;
      if (!path.length) arrive(r, want, s); // already standing there
    }
  }

  // 4. Whoever is at an event remembers it, and will tell others
  if (event && !event.off) for (const r of state.residents) if (r.targetZoneId === event.zoneId && !r.path.length && !r.facts.some(f => f.id === event.id)) { learn(r, { id: event.id, about: 'town', text: event.memory, depth: 0, tick }); r.today.event = event.name; r.needs.fun = clamp(r.needs.fun + 15, 0, 100); }

  // 5. Conversations: who sees and clearly hears whom, has time, and feels like it
  runTalks(s);
  for (let i = 0; i < state.residents.length; i++) {
    const a = state.residents[i];
    for (let j = i + 1; j < state.residents.length; j++) {
      const b = state.residents[j]; if ((tick + i + j) % 7 !== 0 || a.talk || b.talk) continue;
      if (a.activity.startsWith('Sleeping') || b.activity.startsWith('Sleeping') || isSleeping(a, tick) || isSleeping(b, tick)) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 7 || !grid.canSee(a.x, a.y, b.x, b.y, a.sight, isNight)) continue;
      const key = pairKey(a.id, b.id), v = state.bonds[key] ?? START_BOND, soc = (a.leanings.social + b.leanings.social) / 2;
      if (tick % 35 === 0 && !a.path.length && !b.path.length) state.bonds[key] = clamp(v + 0.25 * compat(a.leanings, b.leanings) * (1 - v / 100), 0, 100); // simply being in the same place
      if (tick - (state.chats[key] ?? -9999) < 240 - 100 * soc - 0.6 * v) continue; // close, outgoing pairs talk again sooner
      if (tick - a.lastTalk < 30 || tick - b.lastTalk < 30) continue;
      const first = rnd(seedOf(a.id), seedOf(b.id), tick) * (a.leanings.social + b.leanings.social) < a.leanings.social;
      startTalk(first ? a : b, first ? b : a, s);
    }
  }
  return added;
}

export function viewResidents(state: SimState, plan: TownPlan): ResidentView[] {
  const zones = new Map(plan.zones.map(z => [z.id, z])), weather = weatherAt(state.tick, seedOf(plan.slug)).kind;
  return state.residents.map(r => {
    const st = residentState(r, state.tick), other = st === 'talk' ? state.residents.find(o => o.id === r.talk!.withId) : null, heard = r.facts.filter(f => f.depth > 0), z = r.targetZoneId ? zones.get(r.targetZoneId) : null;
    return {
      id: r.id, name: r.name, species: r.species, role: r.role, color: r.color, x: r.x, y: r.y, trail: r.trail, state: st,
      activity: other ? `Talking with ${other.name}` : r.activity,
      homeZoneId: r.homeZoneId, workZoneId: r.workZoneId, workFrom: r.workFrom, workTo: r.workTo, coins: r.coins,
      needs: { hunger: Math.round(r.needs.hunger), energy: Math.round(r.needs.energy), social: Math.round(r.needs.social), fun: Math.round(r.needs.fun) },
      bubble: r.bubble, facts: r.facts.length, heard: heard.length ? heard[heard.length - 1].text : null,
      mood: moodIn(r, state, weather, zones), thought: st === 'asleep' ? '' : r.thought.text, mind: state.tick - r.lastAiTick < 180 ? 'ai' : 'routine', friends: friendsOf(r, state).slice(0, 3),
      sheltered: weather === 'rain' && st === 'out' && !!z && placeOf(z).indoor, withId: other ? other.id : null,
    };
  });
}
export const diariesOf = (state: SimState) => Object.fromEntries(state.residents.map(r => [r.id, r.diary]));

export function buildSnapshot(state: SimState, plan: TownPlan): TownSnapshot {
  const { day, timeStr } = formatTime(state.tick);
  return {
    slug: plan.slug, name: plan.name, tick: state.tick, day, timeStr, realMsPerGameMinute: REAL_MS_PER_GAME_MINUTE,
    weather: weatherAt(state.tick, seedOf(plan.slug)), event: eventShown(state.tick, plan),
    residents: viewResidents(state, plan), diaries: diariesOf(state), journal: state.journal,
  };
}
