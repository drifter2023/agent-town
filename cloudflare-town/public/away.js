// "While you were away" catch-up card (B4): pure client-side helpers for remembering the last seen tick,
// formatting elapsed town time, selecting 3–5 top highlights, and surfacing who grew closer.
const Away = (() => {
'use strict';

const DEFAULT_MIN_TICKS = 60; // 60 town minutes = 1 real minute

function storageKey(slug) {
  return 'atlive-seen-' + String(slug || 'kamakura').toLowerCase();
}

function readSeen(slug, store) {
  try {
    const s = store || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!s) return null;
    const raw = s.getItem(storageKey(slug));
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  } catch {
    return null;
  }
}

function writeSeen(slug, tick, store) {
  try {
    const s = store || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!s || !Number.isFinite(tick)) return;
    s.setItem(storageKey(slug), String(Math.floor(tick)));
  } catch {
    // Private browsing or quota error
  }
}

function formatElapsed(deltaTicks, lang) {
  const mins = Math.max(0, Math.floor(deltaTicks));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  if (lang === 'zh') {
    if (days >= 1) return hours >= 2 && days === 1 ? '已过去 1 天 2 小时以上'.replace('2', String(hours)) : `已过去 ${days} 天`;
    if (hours >= 1) return `已过去 ${hours} 小时`;
    return `已过去 ${Math.max(1, mins)} 分钟`;
  }
  if (lang === 'ja') {
    if (days >= 1) return hours >= 2 && days === 1 ? `1日と${hours}時間が経過` : `${days}日が経過`;
    if (hours >= 1) return `${hours}時間が経過`;
    return `${Math.max(1, mins)}分が経過`;
  }
  if (days >= 2) return `${days} days passed`;
  if (days === 1) return hours >= 2 ? `1 day, ${hours} hours passed` : '1 day passed';
  if (hours >= 2) return `${hours} hours passed`;
  if (hours === 1) return '1 hour passed';
  return `${Math.max(1, mins)} minutes passed`;
}

const KIND_WEIGHT = { bond: 100, event: 80, moment: 60, summary: 40, weather: 25 };

/**
 * Given chronicle entries (newest-first or any order) and [prevTick, nowTick],
 * returns null if below threshold or no entries, else { elapsedLabel, deltaTicks, highlights, closer }.
 */
function summarize(entries, prevTick, nowTick, opts = {}) {
  const minTicks = opts.minTicks != null ? opts.minTicks : DEFAULT_MIN_TICKS;
  if (prevTick == null || !Number.isFinite(prevTick) || !Number.isFinite(nowTick)) return null;
  const delta = Math.floor(nowTick - prevTick);
  if (delta < minTicks) return null;

  const missed = (entries || []).filter(e => e && e.tick > prevTick && e.tick <= nowTick);
  if (!missed.length) return null;

  // Who grew closer: deduplicated per pair, keeping the highest tier reached while away
  const closerMap = new Map();
  for (const e of missed) {
    if (e.kind !== 'bond') continue;
    const pair = (e.meta && e.meta.pair) || (e.ids || []).slice().sort().join('|');
    if (!pair) continue;
    const tier = (e.meta && e.meta.tier) || (/close friends/i.test(e.text) ? 'Close friend' : 'Friend');
    const prev = closerMap.get(pair);
    if (!prev || (tier === 'Close friend' && prev.tier !== 'Close friend') || e.tick > prev.tick) {
      const names = (e.meta && Array.isArray(e.meta.names) && e.meta.names.length >= 2)
        ? e.meta.names.join(' & ')
        : e.text.replace(/ are now .*$/i, '');
      closerMap.set(pair, { pair, names, tier, ids: e.ids || [], tick: e.tick, zoneId: e.zoneId || null });
    }
  }
  const closer = [...closerMap.values()].sort((a, b) => (b.tier === 'Close friend' ? 1 : 0) - (a.tier === 'Close friend' ? 1 : 0) || b.tick - a.tick).slice(0, 4);

  // Pick 3–5 top highlights ranked by significance & variety
  const scored = missed.map(e => {
    let w = KIND_WEIGHT[e.kind] || 10;
    if (e.kind === 'moment' && e.meta && e.meta.src === 'ai') w += 15;
    if (e.kind === 'event' && e.meta && Number(e.meta.count) >= 3) w += 10;
    if (e.kind === 'event' && e.meta && e.meta.off) w -= 25;
    return { e, w };
  }).sort((a, b) => b.w - a.w || b.e.tick - a.e.tick);

  const maxHighlights = Math.min(5, Math.max(3, opts.maxHighlights || 5));
  const chosen = [];
  const seenText = new Set();
  const kindCount = {};
  for (const { e } of scored) {
    if (chosen.length >= maxHighlights) break;
    if (seenText.has(e.text)) continue;
    // Encourage variety: don't fill all 5 slots with weather turns or summaries if other kinds exist
    const kLimit = e.kind === 'weather' ? 1 : e.kind === 'summary' ? 2 : 3;
    if ((kindCount[e.kind] || 0) >= kLimit && scored.length > maxHighlights) continue;
    seenText.add(e.text);
    kindCount[e.kind] = (kindCount[e.kind] || 0) + 1;
    chosen.push(e);
  }
  // If variety filter left fewer than 3 and more exist, top up cleanly
  if (chosen.length < 3) {
    for (const { e } of scored) {
      if (chosen.length >= 3) break;
      if (seenText.has(e.text)) continue;
      seenText.add(e.text);
      chosen.push(e);
    }
  }

  chosen.sort((a, b) => b.tick - a.tick);

  return {
    deltaTicks: delta,
    elapsedLabel: formatElapsed(delta, opts.lang),
    highlights: chosen,
    closer,
  };
}

return { DEFAULT_MIN_TICKS, storageKey, readSeen, writeSeen, formatElapsed, summarize };
})();
if (typeof window !== 'undefined') window.Away = Away;
