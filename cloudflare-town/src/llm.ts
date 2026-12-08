import type { Env, Resident, Talk, TownEvent, TownPlan } from './types.ts';
import { AI_THOUGHT_LIFE, HELLO_TICKS, bestMoment, eventNow, formatTime, friendsOf, ideaAllowed, moodIn, talkEnd, type SimState } from './sim.ts';
import { FEELINGS, VOICES, dayOf, eventFact, eventOfFact, eventsOf, feelingOf, lifeDay, pairKey, phaseOf, seedOf, tierOf, weatherAt, type Phase } from './life.ts';

/**
 * The AI mind: Workers AI puts a resident's inner life into words, now and then, while somebody is watching.
 * It never blocks the clock and is never needed: every call that does not come back in time, or comes back wrong,
 * simply leaves the routine mind's words in place.
 */
export const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const AI_GAP_MS = 25_000;      // at most one call per 25 real seconds, town-wide
export const AI_QUIET_MS = 45_000;    // thoughts and diaries wait this long, so that a conversation usually finds the line free
export const AI_TIMEOUT_MS = 4_000;   // a greeting stays up for HELLO_TICKS = 5 seconds: the rest of the talk is in by then, or stays as it is
export const AI_DAILY_CALLS = 1_200;
export const AI_DAILY_NEURONS = 9_000; // Cloudflare gives 10,000 a day for free. Counted here at the most a call can cost, so the town stays below it
// @cf/google/gemma-4-26b-a4b-it: $0.10 per million tokens in and $0.30 out, at $0.011 per 1,000 neurons
const NEURONS_IN = 0.0091, NEURONS_OUT = 0.0273;
const FAILS_TO_REST = 3, REST_MS = 10 * 60_000, TALK_PICKUP = 1; // minutes after the greeting in which a conversation can still be taken over

export type Job =
  | { kind: 'talk'; talkId: number }
  | { kind: 'mind'; id: string }
  | { kind: 'diary'; id: string; day: number };
export interface Budget { day: string; calls: number; neurons: number; fails: number; restUntil: number; lastAt: number }
export const freshBudget = (): Budget => ({ day: '', calls: 0, neurons: 0, fails: 0, restUntil: 0, lastAt: 0 });
/** The version before this one counted calls only: what it has already spent today counts at 7 neurons each. */
export const loadBudget = (saved: Partial<Budget> | null): Budget => ({ ...freshBudget(), ...saved, neurons: saved?.neurons ?? (saved?.calls ?? 0) * 7 });

/** May the town call the model at this moment? Also rolls the budget over at midnight UTC. */
export function mayCall(b: Budget, now: number, cap: number): boolean {
  const day = new Date(now).toISOString().slice(0, 10);
  if (b.day !== day) { b.day = day; b.calls = 0; b.neurons = 0; b.fails = 0; b.restUntil = 0; }
  return b.calls < cap && now >= b.restUntil && now - b.lastAt >= AI_GAP_MS;
}
/** The most this question can cost: English has over 3 characters to a token, and the answer stops at maxTokens. */
export const worstCost = (ask: Ask): number => ((ask.system.length + ask.user.length) / 3 + 40) * NEURONS_IN + ask.maxTokens * NEURONS_OUT;
/**
 * The day's neurons open up over the day, so a town that is watched around the clock still has words in the evening. Conversations may
 * use all that is open, diaries stop a little earlier, and thoughts first.
 */
const SHARE: Record<Job['kind'], number> = { talk: 1, diary: 0.85, mind: 0.6 };
export const canAfford = (b: Budget, job: Job, ask: Ask, now: number): boolean => b.neurons + worstCost(ask) <= AI_DAILY_NEURONS * (0.3 + 0.7 * ((now % 86_400_000) / 86_400_000)) * SHARE[job.kind];
export function charge(b: Budget, ask: Ask, now: number): number { const c = worstCost(ask); b.calls++; b.neurons += c; b.lastAt = now; return c; }
/** The answer says how many tokens it really took. If it does not, the highest price stands. */
export function settle(b: Budget, paid: number, out: unknown): void {
  const u = (out as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } } | null)?.usage, i = u?.prompt_tokens, o = u?.completion_tokens;
  if (typeof i === 'number' && typeof o === 'number' && i > 0 && o >= 0) b.neurons = Math.max(0, b.neurons - paid + i * NEURONS_IN + o * NEURONS_OUT);
}

const asleep = (r: Resident): boolean => r.activity.startsWith('Sleeping');
/** What is worth a call right now: words for a conversation that has just begun, then tonight's diaries, then the thoughts of somebody at an event or inspired. */
export function nextJob(state: SimState, plan: TownPlan, sinceLastMs: number): Job | null {
  const talk = state.talks.filter(t => t.src === 'routine' && state.tick - t.start <= TALK_PICKUP).sort((x, y) => y.start - x.start)[0];
  if (talk) return { kind: 'talk', talkId: talk.id };
  if (sinceLastMs < AI_QUIET_MS) return null;
  const day = lifeDay(state.tick), d = state.residents.find(r => asleep(r) && r.diary.some(e => e.day === day && e.src === 'routine') && state.tick - r.lastAiTick > 60);
  if (d) return { kind: 'diary', id: d.id, day };
  const ev = eventNow(state.tick, plan), moved = (r: Resident) => r.inspiredUntil > state.tick || !!ev && !ev.off && r.targetZoneId === ev.zoneId && !r.path.length;
  const r = state.residents.filter(q => !asleep(q) && !q.talk && moved(q) && state.tick - q.lastAiTick > 60 && !(q.thought.src === 'ai' && state.tick - q.thought.tick < AI_THOUGHT_LIFE)).sort((a, b) => a.lastAiTick - b.lastAiTick || (a.id < b.id ? -1 : 1))[0];
  return r ? { kind: 'mind', id: r.id } : null;
}

// ---------- prompts ----------
const SYSTEM = 'You write for the residents of Kamakura, a gentle toy town by the sea. Write simple, natural spoken English in the voice given for each resident. Concrete and a little funny, never flowery. Never use the words lovely, wonderful, quite or perfect. No emojis, no hashtags, no names of real people, nothing violent, romantic or political. Answer with one JSON object and nothing else.';
const trait = (v: number, lowWord: string, highWord: string) => (v >= 0.65 ? highWord : v <= 0.35 ? lowWord : '');
const body = (r: Resident): string => (r.species === 'Human' ? 'human' : r.species.toLowerCase());
export function character(r: Resident): string {
  const l = r.leanings, t = [trait(l.social, 'shy', 'outgoing'), trait(l.thrifty, 'generous with money', 'thrifty'), trait(l.ambitious, 'easy-going', 'ambitious'), trait(l.adventurous, 'homely', 'adventurous')].filter(Boolean);
  return `${r.name} (${body(r)}, ${r.role}): ${[VOICES[r.id]?.note, ...t].filter(Boolean).join(', ')}`;
}
const quote = (l: string[]): string => l.map(t => `"${t}"`).join(' ');
/** The last things these people said, the newest first: not to be said again. */
function lately(ids: string[], state: SimState, n: number): string[] {
  const out: string[] = [];
  for (let i = state.journal.length - 1; i >= 0 && out.length < n; i--) for (const l of state.journal[i].lines?.slice(1) ?? []) if (ids.includes(l.id) && l.text.length > 18 && out.length < n && !out.includes(l.text)) out.push(l.text);
  return out;
}
const wasThere = (r: Resident, e: TownEvent): boolean => r.facts.some(f => f.id === e.id && f.depth === 0);
const strip = (s: string): string => s.replace(/^Someone mentioned: /, '');

/** What the answer to a talk has to keep to: who speaks when, what is news to whom, and whether the event they talk about has happened. */
export interface TalkRules { order: string[]; names: Record<string, string>; news: string | null; phase: Phase | null; event: string | null }
export interface Ask { system: string; user: string; maxTokens: number; zones?: Set<string>; talk?: TalkRules }
export function buildAsk(job: Job, state: SimState, plan: TownPlan): Ask | null {
  const seed = seedOf(plan.slug), zones = new Map(plan.zones.map(z => [z.id, z])), w = weatherAt(state.tick, seed), when = `${formatTime(state.tick).timeStr.split(' · ')[1]}, ${w.label.toLowerCase()}`, who = (id: string) => state.residents.find(r => r.id === id), label = (e: TownEvent) => zones.get(e.zoneId)?.label ?? 'town';
  if (job.kind === 'talk') {
    const t = state.talks.find(q => q.id === job.talkId), a = t && who(t.a), b = t && who(t.b); if (!t || !a || !b) return null;
    const tier = tierOf(state.bonds[pairKey(a.id, b.id)] ?? 0).toLowerCase(), at = t.zoneId ? zones.get(t.zoneId)?.label : 'the street', mood = (r: Resident) => `Mood: ${moodIn(r, state, w.kind, zones).toLowerCase()}`;
    const news = t.fact ? strip(t.fact.text) : null, ev = t.fact ? eventOfFact(t.fact.id, plan, seed) : eventsOf(dayOf(t.start), plan, seed).find(e => t.topic === `the ${e.name.toLowerCase()}`) ?? null;
    const steps = news ? [`answers the greeting and does not know the news`, 'tells the news', 'is surprised or asks about it', 'ends the talk'] : ['answers the greeting and brings up the subject', 'replies in character', 'ends the talk'];
    const order = steps.map((_, i) => (i % 2 ? a.id : b.id)), names = { [a.id]: a.name, [b.id]: b.name }, old = lately([a.id, b.id], state, 6).filter(l => !news || !l.includes(news)).slice(0, 4), own = VOICES[a.id]?.talk.some(q => q[0] === t.topic);
    const subject = news
      ? `${a.name} KNOWS this news and tells it: "${news}"${ev ? ` ${eventFact(ev, state.tick, label(ev))} ${a.name} ${t.fact!.depth === 0 ? 'was there' : 'was not there and only heard about it'}.` : ''}
${b.name} DOES NOT KNOW it yet and must not say it first.`
      : ev ? `They talk about this event. ${eventFact(ev, state.tick, label(ev))}${phaseOf(ev, state.tick) === 'before' ? ' Speak of it in the future only.' : ''}` : `They talk about ${t.topic}${own ? `. That is part of ${a.name}'s life, not of ${b.name}'s: ${b.name} asks, ${a.name} answers` : ''}.`;
    return {
      system: SYSTEM, maxTokens: 220, talk: { order, names, news, phase: ev ? phaseOf(ev, state.tick) : null, event: ev ? ev.name : null },
      user: `${character(a)}. ${mood(a)}.
${character(b)}. ${mood(b)}.
They are ${tier}s and meet at ${at}, ${when}.
${a.name} has just said to ${b.name}: "${t.lines[0].text}"
${subject}${old.length ? `
Do not repeat: ${quote(old)}` : ''}
Replace each ... with what that speaker says aloud, at most 12 words, no names of feelings, no quotation marks. Keep "who" and the order: ${order.map((id, i) => `${i + 1}. ${names[id]} ${steps[i]}`).join('; ')}.
{"lines":[${order.map(id => `{"who":"${names[id]}","text":"..."}`).join(',')}]}`,
    };
  }
  const r = who(job.id); if (!r) return null;
  if (job.kind === 'mind') {
    const friends = friendsOf(r, state).slice(0, 2).map(f => who(f.id)!.name), heard = r.facts.filter(f => !f.id.startsWith('seed-')).at(-1), from = heard && eventOfFact(heard.id, plan, seed);
    const today = eventsOf(dayOf(state.tick), plan, seed).map(e => `${eventFact(e, state.tick, label(e))}${phaseOf(e, state.tick) !== 'before' && !e.off ? ` ${r.name} ${wasThere(r, e) ? (phaseOf(e, state.tick) === 'on' ? 'is there' : 'was there') : 'is not one of those who went'}.` : ''}`).join(' ');
    const ideas = plan.zones.filter(z => z.id !== r.targetZoneId && ideaAllowed(r, z, state.tick, w.kind)).map(z => ({ z, k: Math.abs(z.x * 3 - r.x) + Math.abs(z.y * 3 - r.y) })).sort((x, y) => x.k - y.k).slice(0, 8).map(q => q.z);
    return {
      system: SYSTEM, maxTokens: 120, zones: new Set(ideas.map(z => z.id)),
      user: `${character(r)}. It is ${when}. Right now: ${r.activity}. Mood: ${moodIn(r, state, w.kind, zones).toLowerCase()}.${friends.length ? ` Friends: ${friends.join(' and ')}.` : ''}
${today}${heard ? ` ${r.name} ${heard.depth === 0 ? 'saw' : 'heard'}${from && from.id.split('-')[1] !== String(dayOf(state.tick)) ? ' a while ago' : ''}: "${strip(heard.text)}"` : ''}
Do not repeat: ${quote([r.thought.text, ...lately([r.id], state, 2)])}
Write one private thought of ${r.name}, in the first person, at most 16 words. One odd, concrete detail. It must still make sense two hours later.${ideas.length ? `
If ${r.name} would like to go somewhere next, pick one id: ${ideas.map(z => `${z.id} = ${z.label}`).join('; ')}. Otherwise "stay".` : ''}
{"thought":"..."${ideas.length ? ',"go":"stay"' : ''}}`,
    };
  }
  const d = r.diary.find(e => e.day === job.day); if (!d) return null;
  const f = feelingOf(r, job.day), feel = FEELINGS[f], m = f === 'proud' && r.today.event ? null : bestMoment(r, state, zones), last = r.diary.filter(e => e.day < job.day).at(-1), place = r.today.places.map(id => zones.get(id)?.label).filter(Boolean).at(-1) ?? zones.get(r.workZoneId)?.label;
  const line = (q: { name: string; text: string }) => `${q.name === r.name ? `${r.name} ("I")` : q.name}: "${q.text}"`;
  return {
    system: SYSTEM, maxTokens: 120,
    user: `${character(r)}. ${r.name} writes in the diary before sleep.
The moment: ${m ? `${m.at ? `at ${m.at}, ` : ''}${line(m.first)} ${line(m.second)}` : r.today.event ? `standing in the crowd at the ${r.today.event.toLowerCase()}` : `alone for a while at ${place}`}
The feeling: ${feel}.${r.today.event && m ? ` (${r.name} was also at the ${r.today.event.toLowerCase()} today.)` : ''}${last ? `
Last night's page, do not repeat it: "${last.text.slice(0, 140)}"` : ''}
Write only about this one moment, as "I", in 2 short sentences and at most 35 words: one small thing seen, heard or touched, and what it left behind. No list of places or people, no weather, do not begin with "Today" or "It was".
{"diary":"..."}`,
  };
}

// ---------- reading the answer: trust nothing ----------
const SAYS = 'said|says|asked|asks|replied|replies|answered|whisper(?:ed|s)|murmur(?:ed|s)|mutter(?:ed|s)|mumbl(?:ed|es)|laugh(?:ed|s)|chuckl(?:ed|es)|giggl(?:ed|es)|smil(?:ed|es)|grinn?(?:ed|s)|sigh(?:ed|s)|nodd?(?:ed|s)|wink(?:ed|s)|add(?:ed|s)|call(?:ed|s)|shout(?:ed|s)|cr(?:ied|ies)|exclaim(?:ed|s)|beam(?:ed|s)|chirp(?:ed|s)|squeak(?:ed|s)|bark(?:ed|s)|purr(?:ed|s)|hoot(?:ed|s)|yawn(?:ed|s)|hum(?:med|s)|agree[ds]|admit(?:ted|s)|remark(?:ed|s)|grumbl(?:ed|es)|grunt(?:ed|s)|thought|thinks';
const TAG_AFTER = new RegExp(`[,.!?…]*\\s*["“”]\\s*,?\\s*(?:[\\w.'’-]+\\s+){0,4}?(?:${SAYS})\\b[^"“”]*`, 'gi'); // ...today," Mochi whispered.
const TAG_AFTER1 = new RegExp(`([,.!?…])['’]\\s+(?:[A-Z][\\w.]*\\s+){0,2}(?:(?:he|she|they)\\s+)?(?:softly\\s+|quietly\\s+)?(?:${SAYS})\\b.*$`); // the same with single quotes
const TAG_BEFORE = new RegExp(`^(?:[A-Z][\\w.]*|He|She|They)(?:\\s+[\\w.]+){0,2}?\\s+(?:${SAYS})\\b[^"“”]{0,30}[,:]\\s*["“]`); // Mochi whispered, "...
/** Novels have dialogue tags, people do not. What is left is what was said. A quotation inside the line stays. */
function unquote(s: string): string {
  s = s.replace(TAG_BEFORE, '"');
  if (/^["“”]|^[^"“”]*[^\s"“”(]["”]/.test(s)) { // the first quotation mark closes the line itself
    s = s.replace(TAG_AFTER, (m, at: number) => { const stop = m.match(/^[.!?…]/)?.[0], more = at + m.length < s.length; return stop ?? (more ? ',' : '.'); });
    s = s.replace(/([,.!?…])\s*["“”]+\s*(?=\S)/g, '$1 '); // I am tired, "so I go home.
  }
  return s.replace(TAG_AFTER1, (_, p: string) => (p === ',' ? '.' : p));
}
/** The next line of the JSON has slipped into this one. */
const unleak = (s: string): string => s.replace(/["”]\s*[,\]}]+\s*["“{].*$/, '').replace(/([.!?…])["“”]\s*[,;\]}]+\s*$/, '$1');
/** Takes off the marks around the whole text, and one that has lost its partner. */
function unwrap(s: string, spoken: boolean): string {
  const marks = (): number => (s.match(/["“”]/g) ?? []).length;
  if (/^["“”]/.test(s) && (spoken || marks() === 1 || marks() === 2 && /["“”]$/.test(s))) s = s.replace(/^["“”]+\s*/, '');
  if (marks() % 2) s = /["“”]$/.test(s) ? s.replace(/["“”]+$/, '') : s.replace(/["“”]/g, '');
  return s.replace(/^['‘’]+(?!(?:em|til|cause|tis|twas|round)\b)/i, '').replace(/([.!?…])['’]+$/, '$1').trim();
}
const FILLER: Array<[RegExp, string]> = [[/\b(?<!not )quite (?:a |an )?(?=\w)/gi, ''], [/\blovely\b/g, 'nice'], [/\bLovely\b/g, 'Nice'], [/\bwonderful\b/g, 'good'], [/\bWonderful\b/g, 'Good'], [/\bperfect\b/g, 'just right'], [/\bPerfect\b/g, 'Just right']];
/** The model was asked to leave these four words out. If one slips through, a plainer one takes its place, so the town never sounds like a brochure. */
function plain(s: string): string {
  const big = /^[A-Z]/.test(s);
  s = s.replace(/\b(an?|the|my|your|our|that|this) (?:absolutely |just |really )?perfect (?=\w)/gi, '$1 good ').replace(/\ban (?=good )/g, 'a ').replace(/\bAn (?=good )/g, 'A ').replace(/\bquite an? (?=\w)/gi, m => m.slice(6)).replace(/\ban (?=good |nice )/g, 'a ');
  for (const [f, t] of FILLER) s = s.replace(f, t);
  return big ? s.replace(/^[a-z]/, c => c.toUpperCase()) : s;
}
/** One plain line of text, or null. `spoken` is false for a diary, where "…", said Walt is simply how one writes. The page shows it with textContent, so this is about tone and length, not about HTML. */
export function cleanLine(v: unknown, max: number, spoken = true): string | null {
  if (typeof v !== 'string') return null;
  let s = v.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\*[a-z]+s\b[^*]{0,40}\*/g, ' ').replace(/^\s*\([^)]{0,60}\)/, '').replace(/\([^)]{0,60}\)\s*$/, '').replace(/\s+/g, ' ').trim();
  if (/https?:|\/\/|www\.|\bas an ai\b|language model|\bjson\b|system prompt|\b(?:kill|murder|suicide|sex|nazi|fuck|shit)/i.test(s)) return null; // before the speaker's name is cut off, which could hide a link
  s = unleak(s); if (spoken) s = unquote(s);
  s = s.replace(/[*_`#<>{}[\]|\\~^]/g, '').replace(/\s+/g, ' ').trim();
  if (spoken) s = s.replace(/^(?:[AB]|[A-Z][\w. ]{1,12}):\s*/, '');
  s = unwrap(s, spoken);
  if (s.length < 2 || /^[.…]+$/.test(s)) return null;
  if (!/[a-z]/i.test(s) || /[^\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\p{P}\p{Zs}ー]/u.test(s)) return null; // no emoji, no other scripts
  s = plain(s);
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

// Whose things and bodies are whose: a baker has no mail bag, and a human has no fur
const BELONGS: Record<string, RegExp> = { biscuit: /\bmy (?:mail|letters|parcels|route|post)\b/i, mei: /\bmy (?:oven|dough|bakery|loaves|bread)\b/i, momo: /\bmy (?:espresso|coffee machine|latte|café)\b/i, walt: /\bmy (?:nets?|boat|line|fishing)\b/i, ines: /\bmy (?:patients?|ward)\b/i, hoot: /\bmy (?:pupils?|students?|class)\b/i, tom: /\bmy (?:cart|crates|vegetables)\b/i };
const FURRY = /\bmy (?:fur|paws?|tail|whiskers|snout|feathers|wings?|beak)\b/i;
const NAMES = ['Mei', 'Biscuit', 'Mochi', 'Tom', 'Momo', 'Hoot', 'Ines', 'Nibbles', 'Walt', 'Hana'];
const letters = (v: unknown): string => (typeof v === 'string' ? v.toLowerCase().replace(/[^a-z]/g, '') : '');
const STOP = new Set('about after again almost also always been before being could does doing down each even ever every from have having here into just like more most much nearly only other over really should some still than that their them then there these they this those very were what when where which while will with would year your'.split(' '));
const keywords = (s: string): string[] => [...new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(w => !STOP.has(w)).map(w => w.slice(0, 5)))];
const PAST = /\bdid you (?:try|see|like|enjoy|taste|go|catch)\b|\b(?:was|were)(?:n[o']t)? (?:it|you|there|so|such|really|very|great|good|fun|nice|busy|delicious|calming|a|an|the)\b|\b(?:it|that|they|tasting|auction|race|dance|hour|evening|archery|fireworks|matcha|clean-up) (?:was|were|went|ended)\b|\bi (?:was there|went|tried|tasted|saw|loved|enjoyed|won)\b|\balready (?:been|tried|tasted|went|over)\b/i;
const FUTURE = /\b(?:starts? (?:at|soon|later|this)|about to (?:start|begin)|are you (?:going|coming) to|not yet begun|will (?:start|begin))\b/i;

/** Why these lines cannot be used, or null if they can. */
export function wrongTalk(lines: Array<{ id: string; text: string }>, rules: TalkRules, state: Pick<SimState, 'residents'>): string | null {
  for (const l of lines) {
    const r = state.residents.find(q => q.id === l.id), own = rules.names[l.id].split(' ').at(-1)!, other = Object.entries(rules.names).find(([id]) => id !== l.id)?.[1].split(' ').at(-1);
    if (new RegExp(`\\b${own}\\b`).test(l.text) || l.id === 'hoot' && /\bprofessor\b/i.test(l.text) || l.id === 'nibbles' && /\b(?:dear|young|my) student\b/i.test(l.text)) return 'speaks to themselves';
    for (const n of NAMES) if (n !== other && n !== own && new RegExp(`^(?:(?:hi|hello|hey|thanks|thank you|good \\w+|oh|yes|no|morning|evening),? )?${n}[,!]|, ${n}[.!?]?$`, 'i').test(l.text) && !/\band\b/.test(l.text)) return 'speaks to somebody who is not there';
    if (r?.species === 'Human' && FURRY.test(l.text)) return 'has the wrong body';
    for (const id in BELONGS) if (id !== l.id && BELONGS[id].test(l.text) && r && BELONGS[id].source !== BELONGS[l.id]?.source) return 'has the wrong job';
  }
  if (rules.news) {
    const k = keywords(rules.news), told = (t: string) => keywords(t).filter(w => k.includes(w)).length, teller = rules.order[1], at = lines.findIndex(l => l.id === teller && told(l.text) >= Math.min(2, k.length));
    if (at < 0) return 'the news is not told';
    if (lines.slice(0, at).some(l => l.id !== teller && told(l.text) >= Math.min(2, k.length))) return 'told by the one who does not know it';
    if (rules.phase === 'over' && lines.some(l => FUTURE.test(l.text))) return 'it is over';
  } else if (rules.phase === 'before' && lines.some(l => PAST.test(l.text))) return 'it has not happened yet';
  return null;
}

/** Puts a valid answer into the town. False if it is malformed, or if the moment has passed. All or nothing. */
export function applyAnswer(job: Job, ans: Record<string, unknown> | null, state: SimState, plan: TownPlan, ask: Pick<Ask, 'zones' | 'talk'> = {}): boolean {
  if (!ans) return false;
  if (job.kind === 'talk') {
    const t: Talk | undefined = state.talks.find(q => q.id === job.talkId), rules = ask.talk;
    if (!t || !rules || state.tick - t.start >= HELLO_TICKS || !Array.isArray(ans.lines) || ans.lines.length < 3) return false;
    const lines: Talk['lines'] = [];
    for (const [i, id] of rules.order.entries()) {
      if (i >= ans.lines.length) break;
      const l = ans.lines[i] as { who?: unknown; text?: unknown } | null, text = cleanLine(l?.text, 90); if (!text || letters(l?.who) !== letters(rules.names[id])) return false; // the named speakers take turns as asked, or nothing is used
      lines.push({ id, text });
    }
    if (wrongTalk(lines, rules, state)) return false;
    t.lines = [t.lines[0], ...lines]; t.src = 'ai'; // the greeting has been said; the rest is still ahead
    const until = talkEnd(t);
    for (const r of state.residents) if (r.id === t.a || r.id === t.b) { r.lastAiTick = state.tick; if (r.talk) r.talk.untilTick = until; }
    return true;
  }
  const r = state.residents.find(q => q.id === job.id); if (!r) return false;
  if (job.kind === 'mind') {
    const text = cleanLine(ans.thought, 120); if (!text || r.species === 'Human' && FURRY.test(text)) return false;
    r.lastAiTick = state.tick; if (asleep(r)) return true; // fell asleep in the meantime
    r.thought = { text, tick: state.tick, src: 'ai' };
    const z = typeof ans.go === 'string' && ask.zones?.has(ans.go) ? plan.zones.find(q => q.id === ans.go) : undefined;
    if (ideaAllowed(r, z, state.tick, weatherAt(state.tick, seedOf(plan.slug)).kind)) { r.plan = { zoneId: z.id, why: text, untilTick: state.tick + 120 }; r.nextPick = Math.min(r.nextPick, state.tick + 10); }
    return true;
  }
  const text = cleanLine(ans.diary, 280, false), d = r.diary.find(e => e.day === job.day); if (!text || !d) return false;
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
