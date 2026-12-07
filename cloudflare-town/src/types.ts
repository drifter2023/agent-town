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

export interface Wish {
  id: string;
  residentId: string;
  text: string;
  status: 'new' | 'accepted' | 'declined' | 'done';
  progress: number; // 0..1
  createdTick: number;
  note?: string;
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
  pendingWhisper: string | null;
}

export interface JournalEntry {
  tick: number;
  kind: 'event' | 'gossip' | 'wish' | 'whisper' | 'talk';
  who: string;
  text: string;
}

export interface TownSnapshot {
  slug: string;
  name: string;
  tick: number;
  day: number;
  timeStr: string;
  cols: number;
  rows: number;
  zones: ZoneDef[];
  residents: Array<{
    id: string;
    name: string;
    species: string;
    role: string;
    color: string;
    x: number;
    y: number;
    activity: string;
    aiOnline: boolean;
    coins: number;
    needs: Needs;
    bubble: { text: string; untilTick: number } | null;
    factCount: number;
  }>;
  wishes: Wish[];
  journal: JournalEntry[];
}

export interface TickDiff {
  type: 'diff';
  tick: number;
  day: number;
  timeStr: string;
  residents: TownSnapshot['residents'];
  newJournal: JournalEntry[];
}

export interface Env {
  TOWN: DurableObjectNamespace;
  ASSETS?: Fetcher;
  DEFAULT_TOWN?: string;
  TICK_MS?: string;
  KEY_ENCRYPTION_SECRET?: string;
}
