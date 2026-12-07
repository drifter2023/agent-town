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
  aiOnline: boolean;
  lastAiTick: number;
  facts: ResidentFact[];
  trail: Array<[number, number]>; // tiles walked during the latest minute, so a viewer can draw the walk smoothly
  talk: { withId: string; untilTick: number } | null;
}

/** What a resident is up to, in one word. The observer page groups and colours residents by it. */
export type ResidentState = 'asleep' | 'home' | 'work' | 'walk' | 'talk' | 'out';

export interface JournalEntry {
  tick: number;
  kind: 'event' | 'activity' | 'gossip' | 'chat';
  ids: string[]; // the residents it is about; empty for town events
  zoneId?: string;
  text: string;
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
}

export interface TownSnapshot {
  slug: string;
  name: string;
  tick: number;
  day: number;
  timeStr: string;
  realMsPerGameMinute: number;
  residents: ResidentView[];
  journal: JournalEntry[];
}

export interface TickDiff {
  type: 'diff';
  tick: number;
  day: number;
  timeStr: string;
  residents: ResidentView[];
  newJournal: JournalEntry[];
}

export interface Env {
  TOWN: DurableObjectNamespace;
  ASSETS?: Fetcher;
  DEFAULT_TOWN?: string;
}
