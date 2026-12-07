import type { JournalEntry, Resident, TownPlan, TownSnapshot, Wish, ZoneDef } from './types.ts';
import { TownGrid } from './map-grid.ts';

export interface SimState {
  tick: number; // game minutes since Day 1 00:00 (starts at 7:00 AM = 420)
  residents: Resident[];
  wishes: Wish[];
  journal: JournalEntry[];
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

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pickZone(zones: ZoneDef[], predicate: (z: ZoneDef) => boolean, fallbackIdx = 0): ZoneDef {
  return zones.find(predicate) || zones[fallbackIdx % zones.length];
}

const RESIDENT_SEEDS = [
  { id: 'mei', name: 'Mei', species: 'Human', role: 'baker', color: '#F2836B', workPref: 'com', from: 7, to: 14, wake: 360, bed: 1320, sight: 10, hear: 16, l: { social: 0.45, thrifty: 0.8, ambitious: 0.7, adventurous: 0.3 } },
  { id: 'biscuit', name: 'Biscuit', species: 'Shiba dog', role: 'mail carrier', color: '#3D4F7A', workPref: 'inf', from: 8, to: 14, wake: 350, bed: 1300, sight: 10, hear: 22, l: { social: 0.9, thrifty: 0.3, ambitious: 0.4, adventurous: 0.8 } },
  { id: 'mochi', name: 'Mochi', species: 'Cat', role: 'shop clerk', color: '#F28BB0', workPref: 'com', from: 10, to: 17, wake: 420, bed: 1380, sight: 12, hear: 16, l: { social: 0.35, thrifty: 0.5, ambitious: 0.3, adventurous: 0.6 } },
  { id: 'tom', name: 'Tom', species: 'Human', role: 'grocer', color: '#F7CF5A', workPref: 'com', from: 8, to: 16, wake: 370, bed: 1310, sight: 10, hear: 14, l: { social: 0.5, thrifty: 0.8, ambitious: 0.5, adventurous: 0.2 } },
  { id: 'momo', name: 'Momo', species: 'Red panda', role: 'barista', color: '#4E8A5C', workPref: 'com', from: 9, to: 17, wake: 400, bed: 1330, sight: 10, hear: 16, l: { social: 0.8, thrifty: 0.4, ambitious: 0.5, adventurous: 0.5 } },
  { id: 'hoot', name: 'Prof. Hoot', species: 'Owl', role: 'teacher', color: '#6FB3E8', workPref: 'school', from: 8, to: 15, wake: 380, bed: 1350, sight: 14, hear: 16, l: { social: 0.5, thrifty: 0.6, ambitious: 0.6, adventurous: 0.3 } },
  { id: 'ines', name: 'Ines', species: 'Human', role: 'nurse', color: '#6CC9A0', workPref: 'hospital', from: 8, to: 16, wake: 365, bed: 1320, sight: 10, hear: 16, l: { social: 0.6, thrifty: 0.5, ambitious: 0.7, adventurous: 0.4 } },
  { id: 'nibbles', name: 'Nibbles', species: 'Hamster', role: 'student', color: '#B59AE6', workPref: 'school', from: 8, to: 14, wake: 390, bed: 1250, sight: 8, hear: 14, l: { social: 0.8, thrifty: 0.2, ambitious: 0.3, adventurous: 0.9 } },
  { id: 'walt', name: 'Walt', species: 'Human', role: 'fisher', color: '#58B7C4', workPref: 'grn', from: 7, to: 12, wake: 345, bed: 1290, sight: 10, hear: 11, l: { social: 0.3, thrifty: 0.7, ambitious: 0.2, adventurous: 0.5 } },
  { id: 'hana', name: 'Hana', species: 'Rabbit', role: 'gardener', color: '#C59CE6', workPref: 'grn', from: 8, to: 15, wake: 375, bed: 1310, sight: 10, hear: 16, l: { social: 0.65, thrifty: 0.5, ambitious: 0.4, adventurous: 0.5 } },
];

export function createInitialState(plan: TownPlan, grid: TownGrid): SimState {
  const resZones = plan.zones.filter(z => z.t === 'res');
  const comZones = plan.zones.filter(z => z.t === 'com');
  const grnZones = plan.zones.filter(z => z.t === 'grn');
  const infZones = plan.zones.filter(z => z.t === 'inf');

  const residents: Resident[] = RESIDENT_SEEDS.map((s, idx) => {
    const home = resZones.length ? resZones[idx % resZones.length] : plan.zones[0];
    let work: ZoneDef;
    if (s.workPref === 'com') work = comZones.length ? comZones[idx % comZones.length] : home;
    else if (s.workPref === 'school') work = pickZone(plan.zones, z => z.style === 'school' || /School|Elementary|High/i.test(z.label), idx);
    else if (s.workPref === 'hospital') work = pickZone(plan.zones, z => z.style === 'hospital' || z.style === 'clinic' || /Hospital|Clinic/i.test(z.label), idx);
    else if (s.workPref === 'inf') work = infZones.length ? infZones[idx % infZones.length] : home;
    else work = grnZones.length ? grnZones[idx % grnZones.length] : home;

    const [hx, hy] = grid.zoneWalkableSpot(home, idx);
    return {
      id: s.id,
      name: s.name,
      species: s.species,
      role: s.role,
      color: s.color,
      x: hx,
      y: hy,
      targetZoneId: null,
      path: [],
      homeZoneId: home.id,
      workZoneId: work.id,
      workFrom: s.from,
      workTo: s.to,
      wakeMin: s.wake,
      bedMin: s.bed,
      coins: 40 + idx * 5,
      needs: { hunger: 78, energy: 85, social: 65, fun: 70 },
      leanings: s.l,
      sight: s.sight,
      hear: s.hear,
      activity: `Waking up at ${home.label}`,
      bubble: null,
      aiOnline: false,
      lastAiTick: -999,
      facts: [
        {
          id: `seed-${s.id}`,
          about: s.id,
          text: `${s.name} works as a ${s.role} at ${work.label}.`,
          depth: 0,
          tick: 420,
        },
      ],
      pendingWhisper: null,
    };
  });

  return {
    tick: 420, // Day 1, 7:00 AM
    residents,
    wishes: [],
    journal: [
      { tick: 420, kind: 'event', who: 'Town', text: `Morning breaks over ${plan.shortName} (${plan.zones.length} zones).` },
    ],
  };
}

/** Deterministic routine brain tick (1 tick = 1 game minute = 12.5 real seconds). */
export function stepSimulation(state: SimState, plan: TownPlan, grid: TownGrid): JournalEntry[] {
  state.tick += 1;
  const { hour } = formatTime(state.tick);
  const minOfDay = state.tick % 1440;
  const isNight = hour >= 20 || hour < 5;
  const zoneById = new Map(plan.zones.map(z => [z.id, z]));
  const comZones = plan.zones.filter(z => z.t === 'com');
  const grnZones = plan.zones.filter(z => z.t === 'grn');
  const addedJournal: JournalEntry[] = [];

  const log = (kind: JournalEntry['kind'], who: string, text: string) => {
    const entry: JournalEntry = { tick: state.tick, kind, who, text };
    state.journal.push(entry);
    addedJournal.push(entry);
    if (state.journal.length > 120) state.journal.shift();
  };

  for (let i = 0; i < state.residents.length; i++) {
    const r = state.residents[i];
    if (r.bubble && r.bubble.untilTick <= state.tick) r.bubble = null;

    // 1. Needs drift per game minute
    const sleeping = minOfDay >= r.bedMin || minOfDay < r.wakeMin;
    r.needs.hunger = clamp(r.needs.hunger - (sleeping ? 0.08 : 0.22), 0, 100);
    r.needs.energy = clamp(r.needs.energy + (sleeping ? 0.55 : -0.15), 0, 100);
    r.needs.social = clamp(r.needs.social - 0.12, 0, 100);
    r.needs.fun = clamp(r.needs.fun - 0.1, 0, 100);

    // 2. React to a pending owner whisper
    if (r.pendingWhisper) {
      const msg = r.pendingWhisper;
      r.pendingWhisper = null;
      const matchedZone = plan.zones.find(z => msg.toLowerCase().includes(z.label.toLowerCase().split(' ')[0]));
      if (matchedZone) {
        r.targetZoneId = matchedZone.id;
        const [gx, gy] = grid.zoneWalkableSpot(matchedZone, state.tick + i);
        r.path = grid.findPath(r.x, r.y, gx, gy);
        r.activity = `Heading to ${matchedZone.label}`;
        r.bubble = { text: `Good idea — heading to ${matchedZone.label}!`, untilTick: state.tick + 4 };
      } else {
        r.bubble = { text: `Hmm, "${msg.slice(0, 32)}"... I'll keep that in mind.`, untilTick: state.tick + 4 };
      }
      log('whisper', r.name, `${r.name} considered your whisper: "${msg}"`);
    }

    // 3. Move along current path (up to 4 tiles per game minute -> crisp commute across 240x168)
    if (r.path.length > 0) {
      const steps = Math.min(4, r.path.length);
      for (let s = 0; s < steps; s++) {
        const next = r.path.shift()!;
        r.x = next[0];
        r.y = next[1];
      }
      if (r.path.length === 0 && r.targetZoneId) {
        const dest = zoneById.get(r.targetZoneId);
        if (dest) {
          r.activity = dest.id === r.workZoneId
            ? `Working (${r.role}) at ${dest.label}`
            : dest.id === r.homeZoneId
            ? `Resting at ${dest.label}`
            : `Visiting ${dest.label}`;
          if (dest.t === 'com' && r.needs.hunger < 65) {
            r.needs.hunger = clamp(r.needs.hunger + 35, 0, 100);
            r.coins = Math.max(0, r.coins - 4);
            r.bubble = { text: `Grabbing a bite at ${dest.label}!`, untilTick: state.tick + 3 };
          } else if (dest.t === 'grn') {
            r.needs.fun = clamp(r.needs.fun + 22, 0, 100);
          }
        }
      }
      continue;
    }

    // 4. Routine schedule / utility AI picks next destination when idle
    let desiredZone: ZoneDef | undefined;
    if (sleeping || r.needs.energy < 22) {
      desiredZone = zoneById.get(r.homeZoneId);
      r.activity = desiredZone ? `Sleeping at ${desiredZone.label}` : 'Sleeping';
    } else if (r.needs.hunger < 32 && comZones.length) {
      desiredZone = comZones[(state.tick + i) % comZones.length];
    } else if (hour >= r.workFrom && hour < r.workTo) {
      desiredZone = zoneById.get(r.workZoneId);
      if (r.targetZoneId === r.workZoneId && state.tick % 15 === 0) r.coins += 2;
    } else if (r.needs.fun < 55 && grnZones.length) {
      desiredZone = grnZones[(i + Math.floor(state.tick / 30)) % grnZones.length];
    } else if (state.tick % 20 === i % 20 && plan.zones.length) {
      desiredZone = plan.zones[(state.tick + i * 7) % plan.zones.length];
    }

    if (desiredZone && desiredZone.id !== r.targetZoneId) {
      const [gx, gy] = grid.zoneWalkableSpot(desiredZone, state.tick + i);
      const path = grid.findPath(r.x, r.y, gx, gy);
      r.targetZoneId = desiredZone.id;
      r.path = path;
      r.activity = `Walking to ${desiredZone.label}`;
    }
  }

  // 5. Per-resident senses & gossip exchange (no global knowledge)
  for (let i = 0; i < state.residents.length; i++) {
    const a = state.residents[i];
    for (let j = i + 1; j < state.residents.length; j++) {
      const b = state.residents[j];
      if (!grid.canSee(a.x, a.y, b.x, b.y, a.sight, isNight)) continue;
      const clarity = grid.hearClarity(a.x, a.y, b.x, b.y, a.hear);
      if (clarity < 1) continue;
      if ((state.tick + i + j) % 7 !== 0) continue;

      a.needs.social = clamp(a.needs.social + 8, 0, 100);
      b.needs.social = clamp(b.needs.social + 8, 0, 100);

      // Exchange one fact b doesn't know yet
      const shareable = a.facts.find(f => !b.facts.some(bf => bf.id === f.id));
      if (shareable && b.facts.length < 30) {
        const heardText = clarity === 2 ? shareable.text : `Someone mentioned: ${shareable.text}`;
        b.facts.push({
          id: shareable.id,
          about: shareable.about,
          text: heardText,
          depth: shareable.depth + 1,
          tick: state.tick,
        });
        a.bubble = { text: shareable.text.slice(0, 56), untilTick: state.tick + 3 };
        b.bubble = { text: clarity === 2 ? 'Oh really? Good to know!' : 'Hm? Hard to hear over the street…', untilTick: state.tick + 3 };
        log('gossip', `${a.name} & ${b.name}`, `${a.name} told ${b.name}: "${heardText}"`);
      }
    }
  }

  // 6. Gentle wish progress
  for (const w of state.wishes) {
    if (w.status === 'new') {
      w.status = 'accepted';
      w.note = 'Keeping this in mind during daily walks.';
      log('wish', w.residentId, `Accepted wish: "${w.text}"`);
    } else if (w.status === 'accepted') {
      w.progress = clamp(w.progress + 0.04, 0, 1);
      if (w.progress >= 1) {
        w.status = 'done';
        w.note = 'Completed!';
        log('wish', w.residentId, `Finished wish: "${w.text}"`);
      }
    }
  }

  return addedJournal;
}

export function buildSnapshot(state: SimState, plan: TownPlan): TownSnapshot {
  const { day, timeStr } = formatTime(state.tick);
  return {
    slug: plan.slug,
    name: plan.name,
    tick: state.tick,
    day,
    timeStr,
    cols: plan.cols,
    rows: plan.rows,
    zones: plan.zones,
    residents: state.residents.map(r => ({
      id: r.id,
      name: r.name,
      species: r.species,
      role: r.role,
      color: r.color,
      x: r.x,
      y: r.y,
      activity: r.activity,
      aiOnline: r.aiOnline,
      coins: r.coins,
      needs: r.needs,
      bubble: r.bubble,
      factCount: r.facts.length,
    })),
    wishes: state.wishes,
    journal: state.journal.slice(-25),
  };
}
