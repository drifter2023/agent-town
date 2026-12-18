// Smart Opening Shot (B1) & Auto-Director "Watch for me" (B2).
// Purely client-side, read-only camera logic: scores live moments, frames both speakers clear of side panels,
// holds each shot 12–25s (and until a conversation finishes), avoids repeating the same person twice in a row,
// and yields immediately to Free Camera on the first user touch.
const Director = (() => {
'use strict';

const MIN_HOLD_MS = 12_000;
const MAX_HOLD_MS = 25_000;
const TALK_CAP_MS = 32_000;

const SCENIC = new Set([
  'Great Buddha of Kamakura', 'Tsurugaoka Hachimangu', 'Hase-dera Temple', 'Benten Island',
  'Yuigahama Beach', 'Zaimokuza Beach', 'Zaimokuza Harbor', 'Kamakura Lake Park',
  'Jomyoji Tea Garden', 'Hokokuji Bamboo Temple', 'Myohonji Temple', 'Komyoji Temple',
  'Komachi-dori Shops', 'Genjiyama Park', 'Surf Street', 'Yuigahama Beach Park',
]);

const NIGHT_SPOTS = ['Kamakura Station', 'Komachi-dori Shops', 'Tsurugaoka Hachimangu', 'Yuigahama Beach'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Frame one or more world points inside the viewport area left free by the side panels. */
function framePoints(points, view) {
  const edge = view.edge || { l: 0, r: 0, t: 0, b: 0 };
  const freeW = Math.max(140, view.vw - edge.l - edge.r);
  const freeH = Math.max(140, view.vh - edge.t - edge.b);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [wx, wy] of points) {
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 - 26;
  const multi = points.length > 1;
  const spanX = (maxX - minX) + (multi ? 280 : 180);
  const spanY = (maxY - minY) + (multi ? 230 : 160);
  const fitZ = Math.min(freeW / spanX, freeH / spanY);
  const prefer = view.preferZoom || (view.vw <= 900 ? 0.68 : 0.88);
  const zMin = Math.max(view.zmin || 0.2, 0.38);
  const zMax = Math.min(view.zmax || 1.8, 1.05);
  const z = clamp(Math.min(prefer, fitZ), zMin, zMax);
  const offX = (edge.l - edge.r) / 2;
  const offY = (edge.t - edge.b) / 2;
  return { x: cx - offX / z, y: cy - offY / z, cx, cy, z };
}

/**
 * Score all current moments in the town.
 * Priority: bond milestone (100) > event with >=3 residents (85) > AI conversation (75)
 *         > routine conversation (60) > train arriving/stopped at station (48)
 *         > resident in a scenic place (30–42) > any awake resident (14–26) > night landmark (5)
 */
function scoreMoments(snap) {
  const { tick, residents = [], journal = [], event = null, trains = [], zones = [], spotOf, iso, isHidden, areaAt, i18n } = snap;
  const T = i18n && i18n.t ? i18n.t : null;
  const P = i18n && i18n.place ? i18n.place : (s => s);
  const E = i18n && i18n.eventName ? i18n.eventName : (s => s);
  const A = i18n && i18n.activity ? i18n.activity : (s => s);
  const byId = new Map(residents.map(r => [r.id, r]));
  const zoneById = new Map(zones.map(z => [z.id, z]));
  const awake = residents.filter(r => r.state !== 'asleep');
  const posOf = r => iso(...spotOf(r));
  const out = [];

  // 1. Bond milestone (most recent within 3 town minutes)
  for (let i = journal.length - 1; i >= 0; i--) {
    const e = journal[i];
    if (tick - e.tick > 3) break;
    if (e.kind === 'event' && e.ids && e.ids.length >= 2 && /are now (friends|close friends)/i.test(e.text)) {
      const a = byId.get(e.ids[0]), b = byId.get(e.ids[1]);
      if (a && b && a.state !== 'asleep' && b.state !== 'asleep') {
        const pair = [a.id, b.id].sort().join('|');
        out.push({
          kind: 'bond',
          score: 100,
          targetKey: 'bond:' + pair + ':' + e.tick,
          bondText: e.text,
          people: [a.id, b.id],
          isTalk: false,
          holdMs: 18_000,
          caption: (i18n && i18n.journal ? i18n.journal(e.text) : e.text).replace(/[.。]$/, ''),
          resolve: cur => [a.id, b.id].map(id => cur.byId.get(id)).filter(Boolean).map(r => cur.iso(...cur.spotOf(r))),
        });
        break;
      }
    }
  }

  // 2. Town event with >=3 awake residents present
  if (event && !event.off && tick >= event.from && tick < event.to) {
    const ez = zoneById.get(event.zoneId);
    if (ez) {
      const L = snap.lotScale || 3;
      const x0 = ez.x * L - 2, y0 = ez.y * L - 2, x1 = (ez.x + ez.w) * L + 2, y1 = (ez.y + ez.h) * L + 2;
      const here = awake.filter(r => r.x >= x0 && r.y >= y0 && r.x <= x1 && r.y <= y1);
      if (here.length >= 3) {
        const ids = here.map(r => r.id);
        out.push({
          kind: 'event',
          score: 85 + Math.min(5, here.length - 3),
          targetKey: 'event:' + event.id,
          eventName: event.name,
          zoneLabel: ez.label,
          people: ids,
          isTalk: false,
          holdMs: 18_000,
          caption: T ? T('app.dir.event', { name: E(event.name), place: P(ez.label), n: here.length }) : `${event.name} at ${ez.label} · ${here.length} residents`,
          resolve: cur => {
            const pts = ids.map(id => cur.byId.get(id)).filter(Boolean).map(r => cur.iso(...cur.spotOf(r)));
            return pts.length ? pts : [cur.iso((ez.x + ez.w / 2) * L, (ez.y + ez.h / 2) * L)];
          },
        });
      }
    }
  }

  // 3 & 4. Active conversations (AI conversation > routine conversation)
  const seenPairs = new Set();
  for (const a of awake) {
    if (a.state !== 'talk' || !a.withId) continue;
    const b = byId.get(a.withId);
    if (!b || b.state === 'asleep') continue;
    const pair = [a.id, b.id].sort().join('|');
    if (seenPairs.has(pair)) continue;
    seenPairs.add(pair);
    const isAi = a.talkSrc === 'ai' || b.talkSrc === 'ai';
    const place = areaAt ? areaAt(a.x, a.y) : '';
    const where = place ? (T ? T('app.dir.at', { place: P(place) }) : ` at ${place}`) : '';
    out.push({
      kind: isAi ? 'ai-talk' : 'talk',
      score: isAi ? 75 : 60,
      targetKey: 'talk:' + pair,
      people: [a.id, b.id],
      pair: [a.id, b.id],
      isTalk: true,
      isAi,
      holdMs: 16_000,
      caption: T ? T(isAi ? 'app.dir.aiTalk' : 'app.dir.talk', { a: a.name, b: b.name, where }) : (isAi ? `${a.name} & ${b.name} chatting (AI)${where}` : `${a.name} & ${b.name} talking${where}`),
      resolve: cur => [a.id, b.id].map(id => cur.byId.get(id)).filter(Boolean).map(r => cur.iso(...cur.spotOf(r))),
    });
  }

  // 5. Train arriving or stopped at a station
  for (const tr of trains) {
    if ((tr.state === 'stopped' || tr.state === 'arriving') && tr.station) {
      const verb = tr.state === 'stopped' ? 'stopped' : 'arriving';
      const trName = T ? T(tr.kind === 'enoden' ? 'app.tr.enoden' : 'app.tr.jr') : tr.name;
      out.push({
        kind: 'train',
        score: tr.state === 'stopped' ? 49 : 47,
        targetKey: 'train:' + tr.runKey + ':' + tr.station,
        trainId: tr.id,
        trainKind: tr.kind,
        trainState: tr.state,
        trainStation: tr.station,
        trainName: tr.name,
        people: [],
        isTalk: false,
        holdMs: 13_000,
        caption: T ? T(tr.state === 'stopped' ? 'app.dir.trainStop' : 'app.dir.trainArr', { train: trName, station: P(tr.station) }) : `${tr.name} ${verb} at ${tr.station}`,
        resolve: cur => {
          const live = (cur.trains || []).find(q => q.id === tr.id);
          return live ? [cur.iso(live.cx, live.cy)] : [cur.iso(tr.cx, tr.cy)];
        },
      });
    }
  }

  // 6. Awake residents (scenic outdoor places scored highest)
  for (const r of awake) {
    const hidden = isHidden ? isHidden(r) : false;
    const place = areaAt ? areaAt(r.x, r.y) : '';
    const scenic = SCENIC.has(place);
    let score = hidden ? 14 : 24;
    if (!hidden && scenic) score = 38;
    else if (!hidden && (r.state === 'out' || r.state === 'walk')) score = 30;
    else if (!hidden && r.state === 'work') score = 27;
    if (r.mood === 'Inspired' || r.mood === 'Cheerful') score += 3;
    out.push({
      kind: scenic ? 'scenic' : 'resident',
      score,
      targetKey: 'res:' + r.id,
      people: [r.id],
      isTalk: false,
      holdMs: 15_000,
      caption: T ? T('app.dir.res', { name: r.name, act: A(r.activity) }) : `${r.name} · ${r.activity}`,
      resolve: cur => {
        const live = cur.byId.get(r.id);
        return live ? [cur.iso(...cur.spotOf(live))] : [posOf(r)];
      },
    });
  }

  // 7. Fallback when everyone is asleep (quiet night landmarks)
  if (!out.length) {
    const L = snap.lotScale || 3;
    NIGHT_SPOTS.forEach((label, idx) => {
      const z = zones.find(q => q.label === label) || zones[idx];
      if (!z) return;
      out.push({
        kind: 'night',
        score: 5,
        targetKey: 'night:' + z.id,
        zoneLabel: z.label,
        people: [],
        isTalk: false,
        holdMs: 18_000,
        caption: T ? T('app.dir.night', { place: P(z.label) }) : `Quiet night at ${z.label}`,
        resolve: cur => [cur.iso((z.x + z.w / 2) * L, (z.y + z.h / 2) * L)],
      });
    });
  }

  out.sort((a, b) => b.score - a.score || (a.targetKey < b.targetKey ? -1 : 1));
  return out;
}

/** B1: Smart opening shot — always frames an active awake resident if anyone is awake. */
function pickOpening(snap) {
  const list = scoreMoments(snap);
  // Prefer a candidate with at least one awake resident over a train when opening the page
  const withPerson = list.find(c => c.people && c.people.length > 0);
  return withPerson || list[0] || null;
}

function create(opts = {}) {
  let active = opts.autoStart !== false; // Owner-approved default: starts automatically on a first visit
  let current = null;
  let startedAt = 0;
  let holdUntil = 0;
  let lastTargetKey = null;
  let lastPeople = [];
  const recentKeys = [];

  function sharesPerson(cand, prevPeople) {
    if (!cand.people || !cand.people.length || !prevPeople.length) return false;
    // Only consider exact person repeat for single-person shots or identical talk pair
    if (cand.people.length === 1) return prevPeople.includes(cand.people[0]);
    if (cand.people.length === 2 && prevPeople.length === 2) {
      return cand.people.every(id => prevPeople.includes(id));
    }
    return false;
  }

  function chooseNext(snap, opening = false) {
    const candidates = scoreMoments(snap);
    if (!candidates.length) return null;
    if (opening) return pickOpening(snap);

    const eligible = candidates.map(c => {
      let adj = c.score;
      // Avoid repeating the same person/target twice in a row unless nothing else exists
      if (c.targetKey === lastTargetKey || sharesPerson(c, lastPeople)) adj -= 200;
      const recency = recentKeys.filter(k => k === c.targetKey).length;
      adj -= recency * 10;
      return { c, adj };
    });
    eligible.sort((a, b) => b.adj - a.adj || b.c.score - a.c.score);
    return eligible[0].c;
  }

  function commit(cand, now) {
    if (!cand) return null;
    current = cand;
    startedAt = now;
    const dur = clamp(cand.holdMs || 15_000, MIN_HOLD_MS, MAX_HOLD_MS);
    holdUntil = now + dur;
    lastTargetKey = cand.targetKey;
    lastPeople = cand.people ? cand.people.slice() : [];
    recentKeys.push(cand.targetKey);
    if (recentKeys.length > 6) recentKeys.shift();
    return current;
  }

  function talkStillGoing(cur, snap) {
    if (!cur || !cur.isTalk || !cur.pair) return false;
    const byId = new Map((snap.residents || []).map(r => [r.id, r]));
    const a = byId.get(cur.pair[0]), b = byId.get(cur.pair[1]);
    return !!(a && b && a.state === 'talk' && b.state === 'talk' && a.withId === b.id);
  }

  function shouldSwitch(now, snap) {
    if (!current) return true;
    const elapsed = now - startedAt;
    // Stay on an active conversation until it finishes (up to TALK_CAP_MS)
    if (current.isTalk) {
      if (talkStillGoing(current, snap) && elapsed < TALK_CAP_MS) return false;
      // Once talk ends, wait at least MIN_HOLD_MS (or 1.5s after it started) before cutting away
      return elapsed >= MIN_HOLD_MS;
    }
    // If tracking a train that already left the map, switch after minimum hold (or immediately if gone > 4s)
    if (current.kind === 'train') {
      const live = (snap.trains || []).find(t => t.id === current.trainId);
      if (!live && elapsed >= 4_000) return true;
    }
    if (elapsed < MIN_HOLD_MS) return false;
    // Allow early cut after MIN_HOLD_MS if a bond milestone or AI talk starts
    if (now < holdUntil) {
      const top = scoreMoments(snap)[0];
      if (top && top.score >= 75 && top.targetKey !== current.targetKey && !sharesPerson(top, lastPeople)) return true;
      return false;
    }
    return true;
  }

  function step(now, snap, view, opts2 = {}) {
    if (!active) return null;
    let switched = false;
    if (shouldSwitch(now, snap)) {
      const next = chooseNext(snap, !current && !!opts2.opening);
      if (next) { commit(next, now); switched = true; }
    }
    if (!current) return null;
    const byId = new Map((snap.residents || []).map(r => [r.id, r]));
    const pts = current.resolve({ byId, spotOf: snap.spotOf, iso: snap.iso, trains: snap.trains || [] });
    if (!pts || !pts.length) return null;
    // Keep caption fresh if resident activity changed, talk upgraded to AI, or language changed
    const T = snap.i18n && snap.i18n.t ? snap.i18n.t : null;
    const P = snap.i18n && snap.i18n.place ? snap.i18n.place : (s => s);
    const E = snap.i18n && snap.i18n.eventName ? snap.i18n.eventName : (s => s);
    const A = snap.i18n && snap.i18n.activity ? snap.i18n.activity : (s => s);
    if (current.kind === 'bond' && current.bondText) {
      current.caption = (snap.i18n && snap.i18n.journal ? snap.i18n.journal(current.bondText) : current.bondText).replace(/[.。]$/, '');
    } else if (current.kind === 'resident' || current.kind === 'scenic') {
      const r = byId.get(current.people[0]);
      if (r) current.caption = T ? T('app.dir.res', { name: r.name, act: A(r.activity) }) : `${r.name} · ${r.activity}`;
    } else if (current.kind === 'night' && current.zoneLabel) {
      current.caption = T ? T('app.dir.night', { place: P(current.zoneLabel) }) : `Quiet night at ${current.zoneLabel}`;
    } else if (current.kind === 'event' && current.eventName) {
      current.caption = T ? T('app.dir.event', { name: E(current.eventName), place: P(current.zoneLabel), n: current.people.length }) : `${current.eventName} at ${current.zoneLabel} · ${current.people.length} residents`;
    } else if (current.kind === 'train' && current.trainStation) {
      const trName = T ? T(current.trainKind === 'enoden' ? 'app.tr.enoden' : 'app.tr.jr') : current.trainName;
      current.caption = T ? T(current.trainState === 'stopped' ? 'app.dir.trainStop' : 'app.dir.trainArr', { train: trName, station: P(current.trainStation) }) : `${current.trainName} ${current.trainState} at ${current.trainStation}`;
    } else if (current.isTalk && current.pair) {
      const a = byId.get(current.pair[0]), b = byId.get(current.pair[1]);
      if (a && b) {
        if (a.talkSrc === 'ai' || b.talkSrc === 'ai') current.isAi = true;
        const place = snap.areaAt ? snap.areaAt(a.x, a.y) : '';
        const where = place ? (T ? T('app.dir.at', { place: P(place) }) : ` at ${place}`) : '';
        current.caption = T
          ? T(current.isAi ? 'app.dir.aiTalk' : 'app.dir.talk', { a: a.name, b: b.name, where })
          : (current.isAi ? `${a.name} & ${b.name} chatting (AI)${where}` : `${a.name} & ${b.name} talking${where}`);
      }
    }
    const target = framePoints(pts, view);
    return { switched, shot: current, target, points: pts };
  }

  return {
    get active() { return active; },
    get current() { return current; },
    start(now) { active = true; current = null; startedAt = now || 0; holdUntil = 0; },
    stop() { if (!active) return false; active = false; current = null; return true; },
    toggle(now) { if (active) { this.stop(); return false; } this.start(now); return true; },
    step,
    scoreMoments,
    pickOpening,
    framePoints,
  };
}

return { create, scoreMoments, pickOpening, framePoints, MIN_HOLD_MS, MAX_HOLD_MS };
})();
if (typeof window !== 'undefined') window.Director = Director;
