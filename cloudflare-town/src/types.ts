export type ZoneType = 'com' | 'res' | 'civ' | 'inf' | 'grn' | 'ind' | 'emp';

export interface ZoneDef {
  id: string;
  t: ZoneType;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  owner: string | null;
  style: string | null;
  kind: string;
  use: string;
  /** Landmark: its label stays visible when the whole map is in view. */
  mark?: number;
}

export interface TownPlan {
  slug: string;
  name: string;
  shortName: string;
  region: string;
  archetype: string;
  bbox: [number, number, number, number];
  cols: number;
  rows: number;
  lotScale: number;
  gridRle: number[];
  regRle: number[];
  zones: ZoneDef[];
  regions: Array<{ name: string; x: number; y: number; big?: boolean; water?: boolean }>;
  streets: Array<{ name: string; x: number; y: number }>;
  // Designed towns only (maps/designs/): terrain height, bridges and placed objects for the diorama renderer.
  hgtUnit?: number;
  hgt?: number[];
  deckKinds?: string[];
  decks?: Array<Array<number | string>>;
  objKinds?: string[];
  objVars?: string[];
  objs?: number[];
  /** Run-length coded building footprints: residents walk around them. */
  solidRle?: number[];
  regInfo?: string[][];
  areas?: Array<{ x: number; y: number; w: number; h: number; reg: number[]; name: string; use: string }>;
  /** Rail polylines (in tile coordinates): [JR Yokosuka Line, Enoden Line]. */
  railLines?: Array<Array<[number, number]>>;
}

export interface Needs {
  hunger: number; // 0..100
  energy: number; // 0..100
  social: number; // 0..100
  fun: number;    // 0..100
}

export interface Leanings {
  social: number;      // 0..1
  thrifty: number;     // 0..1
  ambitious: number;   // 0..1
  adventurous: number; // 0..1
}

export interface ResidentFact {
  id: string;
  about: string;
  text: string;
  depth: number; // 0 = firsthand, 1 = heard once, 2+ = rumor
  tick: number;
}

export type WeatherKind = 'sunny' | 'breeze' | 'overcast' | 'rain' | 'sakura';
export interface Weather { kind: WeatherKind; label: string; until: number } // until: the tick at which it changes
export type Mood = 'Content' | 'Cheerful' | 'Focused' | 'Tired' | 'Hungry' | 'Lonely' | 'Inspired';
export type MindSource = 'ai' | 'routine';
export interface Bond { id: string; tier: 'Acquaintance' | 'Friend' | 'Close friend'; v: number }
export interface DiaryEntry { day: number; text: string; src: MindSource }
export interface TownEvent { id: string; name: string; zoneId: string; from: number; to: number; off: boolean; text: string; memory: string }

/** A conversation in progress. `lineAt` in sim.ts says when each line is spoken. */
export interface Talk {
  id: number;
  a: string;
  b: string;
  zoneId: string | null;
  start: number;
  topic: string;
  fact: ResidentFact | null; // what a tells b, learned when the talk ends
  lines: Array<{ id: string; text: string }>;
  src: MindSource;
}

export interface Resident {
  id: string;
  name: string;
  species: string;
  role: string;
  color: string;
  x: number;
  y: number;
  targetZoneId: string | null;
  path: Array<[number, number]>;
  homeZoneId: string;
  workZoneId: string;
  dutyZoneId: string | null; // where today's work is being done right now, while it is not at workZoneId
  workFrom: number; // hour 0..23
  workTo: number;
  wakeMin: number;  // minute of day 0..1439
  bedMin: number;
  coins: number;
  needs: Needs;
  leanings: Leanings;
  sight: number; // tiles
  hear: number;  // tiles
  activity: string;
  bubble: { text: string; untilTick: number } | null;
  facts: ResidentFact[];
  trail: Array<[number, number]>; // tiles walked during the latest minute, so a viewer can draw the walk smoothly
  talk: { withId: string; untilTick: number; way?: Array<[number, number]> } | null; // way: the steps that still bring them together
  nextPick: number; // when they next think about where to go in their free time
  lastPlaces: string[]; // the latest three places visited
  lastTalk: number;
  inspiredUntil: number;
  thought: { text: string; tick: number; src: MindSource };
  plan: { zoneId: string; why: string; untilTick: number } | null; // an idea of the AI mind for the next free hour
  today: { day: number; met: Record<string, number>; places: string[]; event: string | null; coins: number };
  diary: DiaryEntry[]; // the latest seven nights
  lastAiTick: number; // when the AI mind last had a say
}

/** What a resident is up to, in one word. The observer page groups and colours residents by it. */
export type ResidentState = 'asleep' | 'home' | 'work' | 'walk' | 'talk' | 'out';

export interface JournalEntry {
  tick: number;
  kind: 'event' | 'activity' | 'gossip' | 'chat';
  ids: string[]; // the residents it is about; empty for town events
  zoneId?: string;
  text: string;
  lines?: Array<{ id: string; text: string }>; // the words of a conversation
  src?: MindSource; // only on conversations
}

export interface ResidentView {
  id: string;
  name: string;
  species: string;
  role: string;
  color: string;
  x: number;
  y: number;
  trail: Array<[number, number]>;
  state: ResidentState;
  activity: string;
  homeZoneId: string;
  workZoneId: string;
  workFrom: number;
  workTo: number;
  coins: number;
  needs: Needs;
  bubble: { text: string; untilTick: number } | null;
  facts: number;
  heard: string | null; // the latest story someone told them
  mood: Mood;
  thought: string;
  mind: MindSource; // who put `thought` into words
  friends: Bond[]; // the three warmest, at least a Friend
  sheltered: boolean; // waiting out the rain under a roof
  withId: string | null; // who they are talking to
  talkSrc?: MindSource; // source of an ongoing conversation ('ai' | 'routine')
  face: -1 | 0 | 1; // which way they look on the screen while they stand: left, at the viewer, right
}

export type ChronicleKind = 'bond' | 'event' | 'weather' | 'moment' | 'summary';

export interface ChronicleEntry {
  id: number;
  tick: number;
  day: number;
  kind: ChronicleKind;
  ids: string[];
  zoneId?: string;
  text: string;
  meta?: Record<string, unknown>;
}

export interface ChronicleResponse {
  slug: string;
  tick: number;
  day: number;
  retentionDays: number;
  entries: ChronicleEntry[];
  nextBefore: number | null;
}

export interface TownSnapshot {
  slug: string;
  name: string;
  tick: number;
  day: number;
  timeStr: string;
  realMsPerGameMinute: number;
  weather: Weather;
  event: TownEvent | null; // what is on now, or next today
  residents: ResidentView[];
  diaries: Record<string, DiaryEntry[]>;
  journal: JournalEntry[];
}

export interface TickDiff {
  type: 'diff';
  tick: number;
  day: number;
  timeStr: string;
  weather: Weather;
  event: TownEvent | null;
  residents: ResidentView[];
  newJournal: JournalEntry[];
  diaries?: Record<string, DiaryEntry[]>; // only after a diary has changed
}

export interface Env {
  TOWN: DurableObjectNamespace;
  ASSETS?: Fetcher;
  DEFAULT_TOWN?: string;
  /** More towns, separated by commas. Any name that is neither here nor DEFAULT_TOWN is a 404, and an object left over under it deletes itself. */
  TOWNS?: string;
  /** Workers AI. Optional: without it every resident lives by the routine mind. */
  AI?: Ai;
  /** Overrides DEFAULT_MODEL in llm.ts. "off" switches the AI mind off. */
  AI_MODEL?: string;
  /** Calls per UTC day for the whole town. Default 1200. The limit on neurons in llm.ts holds as well. */
  AI_DAILY_CALLS?: string;
}
