import type { ChronicleEntry, ChronicleKind, JournalEntry, TownPlan, WeatherKind } from './types.ts';
import type { SimState } from './sim.ts';
import { dayOf, eventsOf, seedOf, weatherAt, weatherNews } from './life.ts';

/** Retain 400 town days (~6.7 real days) of lasting town moments. */
export const CHRONICLE_RETENTION_DAYS = 400;
export const CHRONICLE_DEFAULT_LIMIT = 100;
export const CHRONICLE_MAX_LIMIT = 100;
const MAX_MOMENTS_PER_DAY = 5;

export interface NewChronicleRow {
  tick: number;
  day: number;
  kind: ChronicleKind;
  ids: string[];
  zoneId?: string;
  text: string;
  meta?: Record<string, unknown>;
}

export interface DayTracker {
  day: number;
  moments: number;
  lastRoutineMomentTick: number;
  bonds: string[];
  events: string[];
  conversations: number;
}

export function freshDayTracker(day: number): DayTracker {
  return { day, moments: 0, lastRoutineMomentTick: -9999, bonds: [], events: [], conversations: 0 };
}

const WEATHER_LABEL: Record<WeatherKind, string> = {
  sunny: 'sunny',
  breeze: 'sea breeze',
  overcast: 'overcast',
  rain: 'light rain',
  sakura: 'sakura drift',
};

function parseBond(text: string): { tier: 'Friend' | 'Close friend' } | null {
  if (/are now close friends\.?$/i.test(text)) return { tier: 'Close friend' };
  if (/are now friends\.?$/i.test(text)) return { tier: 'Friend' };
  return null;
}

/**
 * Extracts lasting Chronicle rows from a single simulated tick (~10–15 rows/day total):
 * - Bond milestones ('bond')
 * - Town events with attendance or rain cancellation ('event')
 * - Weather turns ('weather')
 * - Notable AI talks and selected routine moments, capped per day ('moment')
 * - One daily summary line at 11:59 PM ('summary')
 */
export function extractChronicleForTick(
  sim: SimState,
  plan: TownPlan,
  added: JournalEntry[],
  tracker: DayTracker,
): NewChronicleRow[] {
  const tick = sim.tick;
  const day = dayOf(tick);
  if (tracker.day !== day) Object.assign(tracker, freshDayTracker(day));

  const seed = seedOf(plan.slug);
  const zones = new Map(plan.zones.map(z => [z.id, z]));
  const rows: NewChronicleRow[] = [];

  // 1. Weather turns
  const weather = weatherAt(tick, seed).kind;
  const prevWeather = weatherAt(tick - 1, seed).kind;
  if (weather !== prevWeather) {
    rows.push({
      tick,
      day,
      kind: 'weather',
      ids: [],
      text: weatherNews(weather, plan.shortName),
      meta: { weather },
    });
  }

  // 2. Town events: rain cancellations at start, or attended events at conclusion
  const events = eventsOf(day, plan, seed);
  for (const e of events) {
    const zLabel = zones.get(e.zoneId)?.label ?? '';
    if (e.off && tick === e.from) {
      const text = `${e.name} at ${zLabel} was called off because of the rain.`;
      rows.push({ tick, day, kind: 'event', ids: [], zoneId: e.zoneId, text, meta: { eventName: e.name, off: true, count: 0 } });
      tracker.events.push(`${e.name} (rained out)`);
    } else if (!e.off && tick === e.to) {
      const attendees = sim.residents.filter(r => r.facts.some(f => f.id === e.id));
      const ids = attendees.map(r => r.id);
      const names = attendees.map(r => r.name);
      const text = attendees.length
        ? `${e.name} at ${zLabel} (${attendees.length} attended: ${names.join(', ')}).`
        : `${e.name} at ${zLabel} wrapped up quietly.`;
      rows.push({ tick, day, kind: 'event', ids, zoneId: e.zoneId, text, meta: { eventName: e.name, count: attendees.length } });
      tracker.events.push(attendees.length ? `${e.name} (${attendees.length})` : e.name);
    }
  }

  // 3. Bond milestones & notable conversations from this tick's journal entries
  for (const e of added) {
    if (e.kind === 'event' && e.ids.length >= 2) {
      const bond = parseBond(e.text);
      if (bond) {
        const pair = [...e.ids].sort().join('|');
        const names = e.ids.map(id => sim.residents.find(r => r.id === id)?.name ?? id);
        rows.push({
          tick,
          day,
          kind: 'bond',
          ids: e.ids,
          ...(e.zoneId ? { zoneId: e.zoneId } : {}),
          text: e.text,
          meta: { tier: bond.tier, pair, names },
        });
        tracker.bonds.push(`${names.join(' & ')} (${bond.tier.toLowerCase()}s)`);
        continue;
      }
    }

    if (e.lines && e.lines.length) {
      tracker.conversations++;
      const isAi = e.src === 'ai';
      if (isAi && tracker.moments < MAX_MOMENTS_PER_DAY) {
        tracker.moments++;
        rows.push({
          tick,
          day,
          kind: 'moment',
          ids: e.ids,
          ...(e.zoneId ? { zoneId: e.zoneId } : {}),
          text: e.text,
          meta: { src: 'ai', chatKind: e.kind },
        });
      } else if (!isAi && tracker.moments < MAX_MOMENTS_PER_DAY - 1 && tick - tracker.lastRoutineMomentTick >= 210) {
        // Spread up to 4 routine highlights across an unwatched day (prefer gossip or close-friend chats)
        const notable = e.kind === 'gossip' || tick - tracker.lastRoutineMomentTick >= 320;
        if (notable) {
          tracker.moments++;
          tracker.lastRoutineMomentTick = tick;
          rows.push({
            tick,
            day,
            kind: 'moment',
            ids: e.ids,
            ...(e.zoneId ? { zoneId: e.zoneId } : {}),
            text: e.text,
            meta: { src: 'routine', chatKind: e.kind },
          });
        }
      }
    }
  }

  // 4. Daily summary line at 11:59 PM (one per town day)
  if (tick % 1440 === 1439) {
    const startTick = (day - 1) * 1440;
    const skies: string[] = [];
    for (const offset of [360, 720, 1080]) {
      const k = WEATHER_LABEL[weatherAt(startTick + offset, seed).kind];
      if (!skies.includes(k)) skies.push(k);
    }
    const parts = [
      `Day ${day}: ${skies.join(', ')}`,
      tracker.events.length ? tracker.events.join(' & ') : '',
      tracker.conversations ? `${tracker.conversations} conversations` : '',
      tracker.bonds.length ? `Closer: ${tracker.bonds.slice(0, 2).join(', ')}` : '',
    ].filter(Boolean);
    rows.push({
      tick,
      day,
      kind: 'summary',
      ids: [],
      text: parts.join(' · ') + '.',
      meta: {
        day,
        skies,
        conversations: tracker.conversations,
        events: tracker.events.slice(),
        bonds: tracker.bonds.slice(),
      },
    });
  }

  return rows;
}

/**
 * One-time lossless seed when Deploy 2 boots on an existing Deploy 1 town whose chronicle table is empty:
 * extracts recent milestones, events, weather turns, and notable talks already present in sim.journal.
 */
export function backfillChronicleFromJournal(sim: SimState, plan: TownPlan): NewChronicleRow[] {
  const rows: NewChronicleRow[] = [];
  const zones = new Map(plan.zones.map(z => [z.id, z]));
  let moments = 0;
  for (const e of sim.journal) {
    const day = dayOf(e.tick);
    if (e.kind === 'event') {
      const bond = e.ids.length >= 2 ? parseBond(e.text) : null;
      if (bond) {
        const names = e.ids.map(id => sim.residents.find(r => r.id === id)?.name ?? id);
        rows.push({ tick: e.tick, day, kind: 'bond', ids: e.ids, text: e.text, meta: { tier: bond.tier, pair: [...e.ids].sort().join('|'), names } });
      } else if (e.zoneId && zones.has(e.zoneId)) {
        rows.push({ tick: e.tick, day, kind: 'event', ids: e.ids, zoneId: e.zoneId, text: e.text, meta: { backfilled: true } });
      } else if (/sky clears|sea breeze|Clouds gather|light rain|Cherry petals/i.test(e.text)) {
        rows.push({ tick: e.tick, day, kind: 'weather', ids: [], text: e.text, meta: { backfilled: true } });
      }
    } else if (e.lines && e.lines.length && (e.src === 'ai' || (e.kind === 'gossip' && moments < 6)) && moments < 12) {
      moments++;
      rows.push({ tick: e.tick, day, kind: 'moment', ids: e.ids, ...(e.zoneId ? { zoneId: e.zoneId } : {}), text: e.text, meta: { src: e.src ?? 'routine', backfilled: true } });
    }
  }
  return rows;
}

export function parseChronicleRow(row: Record<string, unknown>): ChronicleEntry {
  const ids = typeof row.ids === 'string' ? (JSON.parse(row.ids) as string[]) : [];
  const meta = typeof row.meta === 'string' && row.meta ? (JSON.parse(row.meta) as Record<string, unknown>) : undefined;
  return {
    id: Number(row.id),
    tick: Number(row.tick),
    day: Number(row.day),
    kind: String(row.kind) as ChronicleKind,
    ids,
    ...(row.zone_id ? { zoneId: String(row.zone_id) } : {}),
    text: String(row.text),
    ...(meta ? { meta } : {}),
  };
}
