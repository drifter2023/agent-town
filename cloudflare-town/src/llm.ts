import type { Env, Resident, Talk, TownPlan } from './types.ts';
import { ideaAllowed, friendsOf, moodIn, formatTime, talkEnd, HELLO_TICKS, type SimState } from './sim.ts';
import { lifeDay, pairKey, seedOf, tierOf, weatherAt } from './life.ts';

/**
 * The AI mind: Workers AI puts a resident's inner life into words, now and then, while somebody is watching.
 * It never blocks the clock and is never needed: every call that does not come back in time, or comes back wrong,
 * simply leaves the routine mind's words in place.
 */
export const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const AI_GAP_MS = 25_000;      // at most one call per 25 real seconds, town-wide
export const AI_QUIET_MS = 45_000;    // thoughts and diaries wait this long, so that a conversation usually finds the line free
export const AI_TIMEOUT_MS = 4_000;   // a greeting stays up for HELLO_TICKS = 5 seconds: the rest of the talk is in by then, or stays as it is
export const AI_DAILY_CALLS = 1_000;  // about 7 neurons each: inside the 10,000 free neurons a day
const FAILS_TO_REST = 3, REST_MS = 10 * 60_000;

export type Job =
  | { kind: 'talk'; talkId: number }
  | { kind: 'mind'; id: string }
  | { kind: 'diary'; id: string; day: number };
export interface Budget { day: string; calls: number; fails: number; restUntil: number; lastAt: number }
export const freshBudget = (): Budget => ({ day: '', calls: 0, fails: 0, restUntil: 0, lastAt: 0 });

/** May the town call the model at this moment? Also rolls the budget over at midnight UTC. */
export function mayCall(b: Budget, now: number, cap: number): boolean {
  const day = new Date(now).toISOString().slice(0, 10);
  if (b.day !== day) { b.day = day; b.calls = 0; b.fails = 0; b.restUntil = 0; }
  return b.calls < cap && now >= b.restUntil && now - b.lastAt >= AI_GAP_MS;
}

/** What is worth a call right now: words for a conversation that has just begun, then tonight's diaries, then somebody's thoughts. */
export function nextJob(state: SimState, sinceLastMs: number): Job | null {
  const talk = state.talks.find(t => t.src === 'routine' && t.start === state.tick);
  if (talk) return { kind: 'talk', talkId: talk.id };
  if (sinceLastMs < AI_QUIET_MS) return null;
  const day = lifeDay(state.tick), asleep = (r: Resident) => r.activity.startsWith('Sleeping');
  const d = state.residents.find(r => asleep(r) && r.diary.some(e => e.day === day && e.src === 'routine') && state.tick - r.lastAiTick > 60);
  if (d) return { kind: 'diary', id: d.id, day };
  const r = state.residents.filter(q => !asleep(q) && !q.talk && state.tick - q.lastAiTick > 60).sort((a, b) => a.lastAiTick - b.lastAiTick || (a.id < b.id ? -1 : 1))[0];
  return r ? { kind: 'mind', id: r.id } : null;
}

// ---------- prompts ----------
const SYSTEM = 'You write for the residents of Kamakura, a gentle toy town by the sea. Write simple, warm, natural English with the personality given. No emojis, no hashtags, no names of real people, nothing violent, romantic or political. Answer with one JSON object and nothing else.';
const trait = (v: number, lowWord: string, highWord: string) => (v >= 0.65 ? highWord : v <= 0.35 ? lowWord : '');
export function character(r: Resident): string {
  const l = r.leanings, t = [trait(l.social, 'shy', 'outgoing'), trait(l.thrifty, 'generous with money', 'thrifty'), trait(l.ambitious, 'easy-going', 'ambitious'), trait(l.adventurous, 'homely', 'adventurous')].filter(Boolean);
  return `${r.name}, ${r.species === 'Human' ? 'a human' : `a ${r.species.toLowerCase()}`} who works as a ${r.role}${t.length ? `; ${t.join(', ')}` : ''}`;
}

export interface Ask { system: string; user: string; maxTokens: number; zones?: Set<string> }
export function buildAsk(job: Job, state: SimState, plan: TownPlan): Ask | null {
  const zones = new Map(plan.zones.map(z => [z.id, z])), w = weatherAt(state.tick, seedOf(plan.slug)), when = `${formatTime(state.tick).timeStr.split(' · ')[1]}, ${w.label.toLowerCase()}`, who = (id: string) => state.residents.find(r => r.id === id);
  if (job.kind === 'talk') {
    const t = state.talks.find(q => q.id === job.talkId), a = t && who(t.a), b = t && who(t.b); if (!t || !a || !b) return null;
    const tier = tierOf(state.bonds[pairKey(a.id, b.id)] ?? 0).toLowerCase(), at = t.zoneId ? zones.get(t.zoneId)?.label : 'the street';
    return {
      system: SYSTEM, maxTokens: 200,
      user: `A: ${character(a)}. Mood: ${moodIn(a, state, w.kind, zones).toLowerCase()}.\nB: ${character(b)}. Mood: ${moodIn(b, state, w.kind, zones).toLowerCase()}.\nThey are ${tier}s and meet at ${at}, ${when}.\nA has just said: "${t.lines[0].text}"\n${t.fact ? `A wants to tell B this news: "${t.fact.text.replace(/^Someone mentioned: /, '')}"` : `They talk about ${t.topic}.`}\nWrite the next 3 or 4 lines. B speaks first, then they take turns. At most 12 words a line.\n{"lines":["...","...","..."]}`,
    };
  }
  const r = who(job.id); if (!r) return null;
  const friends = friendsOf(r, state).slice(0, 2).map(f => who(f.id)!.name);
  if (job.kind === 'mind') {
    const ideas = plan.zones.filter(z => z.id !== r.targetZoneId && ideaAllowed(r, z, state.tick, w.kind)).map(z => ({ z, k: Math.abs(z.x * 3 - r.x) + Math.abs(z.y * 3 - r.y) })).sort((x, y) => x.k - y.k).slice(0, 8).map(q => q.z);
    return {
      system: SYSTEM, maxTokens: 120, zones: new Set(ideas.map(z => z.id)),
      user: `${character(r)}. It is ${when}. Right now: ${r.activity}. Mood: ${moodIn(r, state, w.kind, zones).toLowerCase()}.${friends.length ? ` Friends: ${friends.join(' and ')}.` : ''}${r.facts.length > 1 ? ` Heard lately: "${r.facts[r.facts.length - 1].text}"` : ''}\nWrite what ${r.name} is thinking, in the first person, at most 16 words.${ideas.length ? `\nIf ${r.name} would like to go somewhere next, pick one id: ${ideas.map(z => `${z.id} = ${z.label}`).join('; ')}. Otherwise "stay".` : ''}\n{"thought":"..."${ideas.length ? ',"go":"stay"' : ''}}`,
    };
  }
  const d = r.diary.find(e => e.day === job.day); if (!d) return null;
  const met = Object.keys(r.today.met).map(id => who(id)?.name).filter(Boolean).slice(0, 3), seen = [...new Set(r.today.places)].map(id => zones.get(id)?.label).filter(Boolean).slice(-3);
  return {
    system: SYSTEM, maxTokens: 150,
    user: `${character(r)} writes in the diary before sleep. Weather tonight: ${w.label.toLowerCase()}. Places today: ${seen.join(', ') || 'only work and home'}. Talked with: ${met.join(', ') || 'nobody'}.${r.today.event ? ` Was at the ${r.today.event.toLowerCase()}.` : ''}\nWrite 2 or 3 short sentences in the first person, at most 45 words. Mention only what is listed here.\n{"diary":"..."}`,
  };
}

// ---------- reading the answer: trust nothing ----------
/** One plain line of text, or null. The page shows it with textContent, so this is about tone and length, not about HTML. */
export function cleanLine(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  let s = v.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/[*_`#<>{}[\]|\\~^]/g, '').replace(/\s+/g, ' ').trim();
  if (/https?:|\/\/|www\.|\bas an ai\b|language model|\bjson\b|system prompt|\b(?:kill|murder|suicide|sex|nazi|fuck|shit)/i.test(s)) return null; // before the speaker's name is cut off, which could hide a link
  s = s.replace(/^(?:[AB]|[A-Z][\w. ]{1,12}):\s*/, '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (s.length < 2) return null;
  if (!/[a-z]/i.test(s) || /[^\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\p{P}\p{Zs}ー]/u.test(s)) return null; // no emoji, no other scripts
  if (s.length <= max) return s;
  const cut = s.slice(0, max), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > max * 0.4 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}
/** The JSON object in whatever shape the model returned it: chat-completion, `response` text, or already parsed. */
export function readAnswer(out: unknown): Record<string, unknown> | null {
  const o = out as { response?: unknown; choices?: Array<{ message?: { content?: unknown } }> } | null;
  const raw = o?.choices?.[0]?.message?.content ?? o?.response;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw !== 'string' || raw.length > 4000) return null;
  const m = raw.match(/\{[\s\S]*\}/); if (!m) return null;
  try { const p = JSON.parse(m[0]); return p && typeof p === 'object' && !Array.isArray(p) ? p : null; } catch { return null; }
}
/** Puts a valid answer into the town. False if it is malformed, or if the moment has passed. All or nothing. */
export function applyAnswer(job: Job, ans: Record<string, unknown> | null, state: SimState, plan: TownPlan, zoneIds?: Set<string>): boolean {
  if (!ans) return false;
  if (job.kind === 'talk') {
    const t: Talk | undefined = state.talks.find(q => q.id === job.talkId);
    if (!t || state.tick - t.start >= HELLO_TICKS || !Array.isArray(ans.lines) || ans.lines.length < 2) return false;
    const words = ans.lines.slice(0, 4).map(l => cleanLine(l, 90)); if (words.some(l => !l)) return false;
    t.lines = [t.lines[0], ...words.map((text, i) => ({ id: i % 2 ? t.a : t.b, text: text! }))]; t.src = 'ai'; // the greeting has been said; the rest is still ahead
    const until = talkEnd(t);
    for (const r of state.residents) if (r.id === t.a || r.id === t.b) { r.lastAiTick = state.tick; if (r.talk) r.talk.untilTick = until; }
    return true;
  }
  const r = state.residents.find(q => q.id === job.id); if (!r) return false;
  if (job.kind === 'mind') {
    const text = cleanLine(ans.thought, 120); if (!text) return false;
    r.thought = { text, tick: state.tick, src: 'ai' }; r.lastAiTick = state.tick;
    const z = typeof ans.go === 'string' && zoneIds?.has(ans.go) ? plan.zones.find(q => q.id === ans.go) : undefined;
    if (ideaAllowed(r, z, state.tick, weatherAt(state.tick, seedOf(plan.slug)).kind)) { r.plan = { zoneId: z.id, why: text, untilTick: state.tick + 120 }; r.nextPick = Math.min(r.nextPick, state.tick + 10); }
    return true;
  }
  const text = cleanLine(ans.diary, 280), d = r.diary.find(e => e.day === job.day); if (!text || !d) return false;
  d.text = text; d.src = 'ai'; r.lastAiTick = state.tick; state.diaryRev++;
  return true;
}

// ---------- the call ----------
export type AiRun = (model: string, input: Record<string, unknown>, options: { signal: AbortSignal }) => Promise<unknown>;
export const aiRunner = (env: Env): AiRun | null => (env.AI && env.AI_MODEL !== 'off' ? (model, input, options) => (env.AI!.run as unknown as AiRun).call(env.AI, model, input, options) : null);

/** Resolves to the model's raw answer, or throws within AI_TIMEOUT_MS. */
export async function callModel(run: AiRun, model: string, ask: Ask): Promise<unknown> {
  const stop = new AbortController(); let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => { stop.abort(); no(new Error('timeout')); }, AI_TIMEOUT_MS); });
  const answer = run(model, {
    messages: [{ role: 'system', content: ask.system }, { role: 'user', content: ask.user }],
    max_tokens: ask.maxTokens, temperature: 0.8,
    ...(model.includes('gemma-4') ? { chat_template_kwargs: { enable_thinking: false } } : {}), // on by default, and it would eat the whole token limit
  }, { signal: stop.signal });
  answer.catch(() => {}); // it may still fail after the timeout has won
  try { return await Promise.race([answer, late]); } finally { clearTimeout(timer); }
}
/** Errors that will not go away today: model retired (5028), needs a paid plan (5035), free neurons used up (3036). */
export const isHopeless = (e: unknown): boolean => /\b(5028|5035|3036|410|403)\b|deprecated|daily free allocation/i.test(String((e as Error)?.message ?? e));
export function noteFailure(b: Budget, e: unknown, now: number): void {
  b.fails++;
  if (isHopeless(e)) b.restUntil = Date.parse(new Date(now).toISOString().slice(0, 10)) + 86_400_000;
  else if (b.fails >= FAILS_TO_REST) { b.restUntil = now + REST_MS; b.fails = 0; }
}
