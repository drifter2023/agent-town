// Running Enoden & JR Yokosuka Line trains: pure deterministic function of town tick + sub-minute fraction.
// Zero server state, zero network calls — every viewer sees the exact same trains at the exact same spots.
//   Movers.create(plan) -> { trainsAt(tick, frac), tooltip(train, place), stationEvents(tick, frac) }
const Movers = (() => {
'use strict';

const SERVICE_FROM = 300; // 5:00 AM
const SERVICE_TO = 1440;  // midnight
const CAR_LEN = 3;
const CAR_BOX = [-92, -88, 92, 60];

// Build cumulative-distance polyline with per-segment unit tangent & axis ('x' | 'y')
function buildPath(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    segs.push({ x0, y0, x1, y1, dx, dy, len, d0: total, d1: total + len, ax: Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x' });
    total += len;
  }
  return { pts, segs, total };
}

function samplePath(path, d) {
  const dist = Math.max(0, Math.min(path.total, d));
  for (let i = 0; i < path.segs.length; i++) {
    const s = path.segs[i];
    if (dist <= s.d1 + 1e-6 || i === path.segs.length - 1) {
      const f = s.len > 0 ? Math.max(0, Math.min(1, (dist - s.d0) / s.len)) : 0;
      return { x: s.x0 + s.dx * f, y: s.y0 + s.dy * f, ax: s.ax };
    }
  }
  const p = path.pts[0];
  return { x: p[0], y: p[1], ax: 'y' };
}

// Find distance along polyline closest to point (px, py)
function projectOnto(path, px, py) {
  let bestD = 0, bestDist2 = Infinity;
  for (const s of path.segs) {
    const t = Math.max(0, Math.min(1, ((px - s.x0) * s.dx + (py - s.y0) * s.dy) / (s.len * s.len)));
    const x = s.x0 + s.dx * t, y = s.y0 + s.dy * t;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 < bestDist2) { bestDist2 = d2; bestD = s.d0 + t * s.len; }
  }
  return bestD;
}

// Smooth ease-in-out for realistic station arrival & departure (zero jerk at endpoints)
function easeRun(f) {
  if (f <= 0) return 0;
  if (f >= 1) return 1;
  // Blend linear cruise with smooth S-curve at first & last 18% of leg
  const ramp = 0.18;
  const vmax = 1 / (1 - ramp);
  if (f < ramp) {
    const u = f / ramp;
    return 0.5 * vmax * ramp * u * u;
  }
  if (f > 1 - ramp) {
    const u = (1 - f) / ramp;
    return 1 - 0.5 * vmax * ramp * u * u;
  }
  return 0.5 * vmax * ramp + vmax * (f - ramp);
}

/**
 * Compile a route schedule from waypoints + stops into timed legs:
 * stops: [{ name, d, dwell, zoneLabel }] ordered along the route (increasing d)
 * Returns { legs, duration }
 */
function buildSchedule(path, stops, speedTilesPerMin, opts) {
  const legs = [];
  let t = 0, curD = (opts && opts.startD) || 0;
  const endD = opts && opts.endD != null ? opts.endD : path.total;
  for (const st of stops) {
    const dist = Math.max(0, st.d - curD);
    if (dist > 0.5) {
      const dt = dist / speedTilesPerMin;
      legs.push({ type: 'run', t0: t, t1: t + dt, d0: curD, d1: st.d, nextStation: st.name, nextZone: st.zoneLabel });
      t += dt;
    }
    if (st.dwell > 0) {
      legs.push({ type: 'stop', t0: t, t1: t + st.dwell, d0: st.d, d1: st.d, station: st.name, zoneLabel: st.zoneLabel });
      t += st.dwell;
    }
    curD = st.d;
  }
  if (endD - curD > 0.5) {
    const dt = (endD - curD) / speedTilesPerMin;
    legs.push({ type: 'run', t0: t, t1: t + dt, d0: curD, d1: endD, nextStation: null, nextZone: null });
    t += dt;
  }
  return { legs, duration: t };
}

function evalSchedule(sched, elapsed) {
  if (elapsed < 0 || elapsed > sched.duration) return null;
  for (const leg of sched.legs) {
    if (elapsed >= leg.t0 && elapsed <= leg.t1 + 1e-9) {
      if (leg.type === 'stop') {
        return { d: leg.d0, state: 'stopped', station: leg.station, zoneLabel: leg.zoneLabel, nextStation: null, speed: 0 };
      }
      const f = leg.t1 > leg.t0 ? (elapsed - leg.t0) / (leg.t1 - leg.t0) : 1;
      const d = leg.d0 + (leg.d1 - leg.d0) * easeRun(f);
      const rem = leg.d1 - d;
      const arriving = !!leg.nextStation && rem <= 14;
      return {
        d,
        state: arriving ? 'arriving' : 'moving',
        station: arriving ? leg.nextStation : null,
        zoneLabel: arriving ? leg.nextZone : null,
        nextStation: leg.nextStation,
        speed: 1,
      };
    }
  }
  return null;
}

// Visibility clipping inside the three Kamakura hill tunnels:
// North JR tunnel at y=26, East JR tunnel at x=212, West Enoden tunnel at x=23.
function inTunnel(kind, cx, cy) {
  if (kind === 'jr') return cy < 26.2 || cx > 212.8;
  return cx < 23.2;
}

function create(plan) {
  const rawLines = plan && Array.isArray(plan.railLines) ? plan.railLines : [];
  if (rawLines.length < 2) {
    return {
      hasRails: false,
      trainsAt: () => [],
      tooltip: () => null,
      stationTrains: () => [],
      CAR_BOX,
    };
  }

  // Derive exact track-center polylines from plan.railLines[0] (JR) and plan.railLines[1] (Enoden)
  const jrRaw = rawLines[0];   // [[93.5,27], [93.5,91], [95,92.5], [213,92.5]]
  const enoRaw = rawLines[1];  // [[94.6,60], [94.6,108], [93.4,109.5], [24,109.5]]

  const jrWestX = Math.floor(jrRaw[0][0]) + 0.5;   // 93.5 (southbound/eastbound track)
  const jrSouthY = Math.floor(jrRaw[jrRaw.length - 1][1]) + 0.5; // 92.5
  const jrEastX = jrWestX + 2;                      // 95.5 (northbound/westbound station-side track)
  const jrNorthY = jrSouthY - 2;                    // 90.5
  const jrNorthEnd = jrRaw[0][1] - 8;               // 19 (inside north tunnel)
  const jrEastEnd = jrRaw[jrRaw.length - 1][0] + 8; // 221 (inside east tunnel)

  const enoX = Math.floor(enoRaw[0][0]) + 0.5;      // 94.5
  const enoY = Math.floor(enoRaw[enoRaw.length - 1][1]) + 0.5; // 109.5
  const enoWestEnd = enoRaw[enoRaw.length - 1][0] - 6; // 18 (inside west tunnel)

  // Station centers derived from plan.zones when present (with exact Kamakura defaults)
  const zoneCenter = (label, fx, fy) => {
    const z = (plan.zones || []).find(q => q.label === label);
    if (!z) return [fx, fy];
    const L = plan.lotScale || 3;
    return [(z.x + z.w / 2) * L, (z.y + z.h / 2) * L];
  };
  const kamC = zoneCenter('Kamakura Station', 102, 79.5);
  const yuiC = zoneCenter('Yuigahama Station', 73.5, 114);
  const haseC = zoneCenter('Hase Station', 49.5, 114);

  // 1. JR Eastbound / Southbound (Tokyo -> Kamakura -> Zushi) on outer track (x=93.5, y=92.5)
  const jrOutPath = buildPath([
    [jrWestX, jrNorthEnd],
    [jrWestX, jrSouthY],
    [jrEastEnd, jrSouthY],
  ]);
  const jrOutSched = buildSchedule(jrOutPath, [
    { name: 'Kamakura Station', zoneLabel: 'Kamakura Station', d: projectOnto(jrOutPath, jrWestX, kamC[1]), dwell: 1.2 },
  ], 25);

  // 2. JR Westbound / Northbound (Zushi -> Kamakura -> Tokyo) on inner station-side track (y=90.5, x=95.5)
  const jrInPath = buildPath([
    [jrEastEnd, jrNorthY],
    [jrEastX, jrNorthY],
    [jrEastX, jrNorthEnd],
  ]);
  const jrInSched = buildSchedule(jrInPath, [
    { name: 'Kamakura Station', zoneLabel: 'Kamakura Station', d: projectOnto(jrInPath, jrEastX, kamC[1]), dwell: 1.2 },
  ], 25);

  // 3. Enoden Outbound (Kamakura Station -> Yuigahama -> Hase -> Enoshima tunnel)
  // Pad 4 tiles north of Kamakura Station center so both 3-tile cars sit spaced cleanly along x=94 while stopped.
  const enoPad = 4;
  const enoOutPath = buildPath([
    [enoX, kamC[1] - enoPad],
    [enoX, enoY],
    [enoWestEnd, enoY],
  ]);
  const enoOutSched = buildSchedule(enoOutPath, [
    { name: 'Kamakura Station', zoneLabel: 'Kamakura Station', d: enoPad, dwell: 1.5 },
    { name: 'Yuigahama Station', zoneLabel: 'Yuigahama Station', d: projectOnto(enoOutPath, yuiC[0], enoY), dwell: 0.9 },
    { name: 'Hase Station', zoneLabel: 'Hase Station', d: projectOnto(enoOutPath, haseC[0], enoY), dwell: 0.9 },
  ], 15.5, { startD: enoPad });

  // 4. Enoden Inbound (Enoshima tunnel -> Hase -> Yuigahama -> Kamakura Station)
  const enoInPath = buildPath([
    [enoWestEnd, enoY],
    [enoX, enoY],
    [enoX, kamC[1] - enoPad],
  ]);
  const enoInSched = buildSchedule(enoInPath, [
    { name: 'Hase Station', zoneLabel: 'Hase Station', d: projectOnto(enoInPath, haseC[0], enoY), dwell: 0.9 },
    { name: 'Yuigahama Station', zoneLabel: 'Yuigahama Station', d: projectOnto(enoInPath, yuiC[0], enoY), dwell: 0.9 },
    { name: 'Kamakura Station', zoneLabel: 'Kamakura Station', d: enoInPath.total - enoPad, dwell: 1.5 },
  ], 15.5, { endD: enoInPath.total - enoPad });

  // Service definitions:
  // - Enoden: alternating outbound/inbound every 12 town minutes (24-min full cycle, 0 single-track collisions!)
  // - JR Yokosuka Line: every 20 town minutes per direction. The outbound track crosses the Enoden on the level at (94, 92):
  //   with offset 1 the two are never there together. Of the 20 offsets, 2, 3, 6, 7, 10, 11, 14, 15, 18 and 19 collide.
  const services = [
    { id: 'enoden-out', kind: 'enoden', name: 'Enoden train', type: '2-car local', dest: 'Enoshima', cars: 2, period: 24, offset: 0, headway: 12, path: enoOutPath, sched: enoOutSched },
    { id: 'enoden-in',  kind: 'enoden', name: 'Enoden train', type: '2-car local', dest: 'Kamakura', cars: 2, period: 24, offset: 12, headway: 12, path: enoInPath, sched: enoInSched },
    { id: 'jr-out',     kind: 'jr',     name: 'JR Yokosuka Line train', type: '4-car express', dest: 'Zushi', cars: 4, period: 20, offset: 1, headway: 20, path: jrOutPath, sched: jrOutSched },
    { id: 'jr-in',      kind: 'jr',     name: 'JR Yokosuka Line train', type: '4-car express', dest: 'Tokyo', cars: 4, period: 20, offset: 12, headway: 20, path: jrInPath, sched: jrInSched },
  ];

  function trainsAt(tick, frac = 0) {
    const f = Math.max(0, Math.min(1, Number(frac) || 0));
    const minOfDay = ((tick % 1440) + 1440) % 1440 + f;
    if (minOfDay < SERVICE_FROM || minOfDay >= SERVICE_TO) return [];

    const sinceOpen = minOfDay - SERVICE_FROM;
    const active = [];

    for (const svc of services) {
      // Check current and previous cycle index in case a run slightly crosses period boundary
      const baseIdx = Math.floor((sinceOpen - svc.offset) / svc.period);
      for (let k = baseIdx; k >= baseIdx - 1; k--) {
        if (k < 0) continue;
        const depart = svc.offset + k * svc.period;
        if (SERVICE_FROM + depart + svc.sched.duration > SERVICE_TO) continue; // the last train still reaches its tunnel before midnight
        const elapsed = sinceOpen - depart;
        if (elapsed < 0 || elapsed > svc.sched.duration) continue;

        const ev = evalSchedule(svc.sched, elapsed);
        if (!ev) continue;

        // Place each car centered around ev.d so train center is at ev.d
        const cars = [];
        const halfSpan = ((svc.cars - 1) * CAR_LEN) / 2;
        for (let ci = 0; ci < svc.cars; ci++) {
          const cd = ev.d + halfSpan - ci * CAR_LEN;
          if (cd < -CAR_LEN || cd > svc.path.total + CAR_LEN) continue;
          const pt = samplePath(svc.path, cd);
          if (inTunnel(svc.kind, pt.x, pt.y)) continue;
          const w = pt.ax === 'x' ? CAR_LEN : 1;
          const h = pt.ax === 'y' ? CAR_LEN : 1;
          cars.push({
            id: `${svc.id}:${ci}`,
            trainId: svc.id,
            kind: svc.kind,
            ax: pt.ax,
            v: `${svc.kind}/${pt.ax}`,
            cx: pt.x,
            cy: pt.y,
            x: pt.x - w / 2,
            y: pt.y - h / 2,
            w,
            h,
          });
        }
        if (!cars.length) continue;

        const mid = samplePath(svc.path, ev.d);
        active.push({
          id: svc.id,
          runKey: `${svc.id}#${k}`,
          kind: svc.kind,
          name: svc.name,
          type: svc.type,
          dest: svc.dest,
          headway: svc.headway,
          state: ev.state, // 'moving' | 'arriving' | 'stopped'
          station: ev.station,
          zoneLabel: ev.zoneLabel,
          nextStation: ev.nextStation,
          cx: mid.x,
          cy: mid.y,
          ax: mid.ax,
          cars,
        });
        break;
      }
    }
    return active;
  }

  function tooltip(tr, place, i18n) {
    const T = i18n && i18n.t ? i18n.t : null;
    const P = i18n && i18n.place ? i18n.place : (s => s);
    const stName = tr.station ? P(tr.station) : '';
    const destName = P(tr.dest);
    const nextName = tr.nextStation ? P(tr.nextStation) : '';
    const status = T
      ? (tr.state === 'stopped' && stName
        ? T('app.tr.stopped', { station: stName })
        : tr.state === 'arriving' && stName
          ? T('app.tr.arriving', { station: stName, dest: destName })
          : T('app.tr.bound', { dest: destName }))
      : (tr.state === 'stopped' && tr.station
        ? `Stopped at ${tr.station}`
        : tr.state === 'arriving' && tr.station
          ? `Arriving at ${tr.station} · bound for ${tr.dest}`
          : `Bound for ${tr.dest}`);
    const note = [
      tr.state === 'moving' && nextName ? (T ? T('app.tr.next', { station: nextName }) : `Next stop: ${tr.nextStation}`) : '',
      T ? T('app.tr.sched', { n: tr.headway }) : `In service 5:00 AM – 12:00 AM · every ${tr.headway} min`,
    ].filter(Boolean).join('\n');
    return {
      key: 'k:train/' + tr.kind,
      building: false,
      name: T ? T(tr.kind === 'enoden' ? 'app.tr.enoden' : 'app.tr.jr') : tr.name,
      type: T ? T(tr.kind === 'enoden' ? 'app.tr.local' : 'app.tr.express') : tr.type,
      category: T ? T('app.tr.cat') : 'Transport',
      place: stName || place || P('Railway'),
      tone: tr.state === 'stopped' ? 'busy' : 'on',
      status,
      peopleLabel: '',
      people: [],
      note,
    };
  }

  return { hasRails: true, trainsAt, tooltip, services, CAR_BOX };
}

return { create, SERVICE_FROM, SERVICE_TO, CAR_BOX };
})();
if (typeof window !== 'undefined') window.Movers = Movers;
