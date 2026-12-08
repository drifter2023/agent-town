import type { ChronicleResponse, Env, JournalEntry, TickDiff, TownPlan } from './types.ts';
import { DEFAULT_PLAN } from './default-plan.ts';
import { TownGrid } from './map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, STATE_VERSION, buildSnapshot, createInitialState, diariesOf, eventShown, formatTime, reviveState, stepSimulation, viewResidents, type SimState } from './sim.ts';
import { dayOf, seedOf, weatherAt } from './life.ts';
import { CHRONICLE_DEFAULT_LIMIT, CHRONICLE_MAX_LIMIT, CHRONICLE_RETENTION_DAYS, backfillChronicleFromJournal, extractChronicleForTick, freshDayTracker, parseChronicleRow, type DayTracker, type NewChronicleRow } from './chronicle.ts';
import { defaultTown, townsOf } from './towns.ts';
import { AI_DAILY_CALLS, DEFAULT_MODEL, aiRunner, applyAnswer, buildAsk, callModel, canAfford, charge, freshBudget, loadBudget, mayCall, nextJob, noteFailure, readAnswer, settle, type AiRun } from './llm.ts';

const IDLE_ALARM_MS = 60_000; // nobody is watching: work through the same minutes in batches, at the same wall-clock pace
const MAX_GAP_TICKS = 600; // a town that could not run for longer than this (an outage) goes on from where it was instead of racing ahead
const SAVE_EVERY_TICKS = 10; // the routine mind is deterministic, so the few minutes since the last save are simply lived again; what the AI mind says is saved at once
const MAX_TRAIL = 60;

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

/** Tells one map from another, also when both use the same slug and zone ids. */
export function planId(plan: TownPlan): string {
  const text = JSON.stringify([plan.slug, plan.zones.map(z => [z.id, z.x, z.y, z.w, z.h]), plan.gridRle, plan.solidRle ?? null]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16) + '-' + text.length.toString(36);
}

/**
 * 1 Durable Object per Town (SQLite-backed). The town lives by itself; everybody else can only watch:
 * - Every route is a GET, and a WebSocket message can ask for nothing but a pong.
 * - Time is tied to the wall clock by an anchor (real ms -> tick). 1 game minute = 1 real second, whatever the alarms do.
 * - While somebody watches, the AI mind may be asked for words now and then (llm.ts). Nothing here ever waits for it.
 * - With viewers connected, an alarm fires on every second and pushes a TickDiff over Hibernatable WebSockets.
 * - An object whose name is not on the list of towns (towns.ts) is left over from the time when any name made a town. It deletes itself.
 */
export class TownDurableObject {
  private readonly ctx: DurableObjectState;
  private plan: TownPlan | null = null;
  private grid: TownGrid | null = null;
  private sim: SimState | null = null;
  private anchor = { ms: 0, tick: 0 };
  private savedTick = 0;
  private mapId = '';
  private slug = '';
  private budget = freshBudget();
  private thinking = false;
  private sentDiaries = -1;
  private readonly env: Env;
  private readonly ai: AiRun | null;
  private stray: boolean | null = null; // asked once per start: neither the list nor the id changes while it runs
  private readonly written = new Map<string, string>(); // what `map`, `anchor` and `slug` hold in SQLite, so they are written only when they change
  private dayTracker: DayTracker = freshDayTracker(1);

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.ai = aiRunner(env);
  }

  /**
   * True if this object is no town at all. It is told by its id, because objects made by earlier versions never saved their name.
   * Deleting cannot be undone, so every doubt counts for the town: without a binding or an id to compare nothing is a stray, and
   * the town of the bundled map is never one, even if DEFAULT_TOWN is mistyped one day.
   */
  private isStray(): boolean {
    const { env, ctx } = this;
    return this.stray ??= !!env.TOWN?.idFromName && !!ctx.id && ![...townsOf(env), DEFAULT_PLAN.slug].some(name => env.TOWN.idFromName(name).equals(ctx.id));
  }

  /** Removes the alarm, everything that was saved and every viewer. With nothing stored, the object no longer exists for Cloudflare. */
  private async dissolve(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) try { ws.close(1008, 'There is no such town.'); } catch { /* already gone */ }
    this.sim = null; this.written.clear();
    await this.ctx.storage.deleteAlarm(); // deleteAll() leaves the alarm alone before compatibility date 2026-02-24
    await this.ctx.storage.deleteAll();
    console.warn('Removed a stray town', this.ctx.id.toString());
  }

  private ensureReady(): void {
    if (this.sim) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS town_kv (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS chronicle (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tick INTEGER NOT NULL,
        day INTEGER NOT NULL,
        kind TEXT NOT NULL,
        ids TEXT NOT NULL,
        zone_id TEXT,
        text TEXT NOT NULL,
        meta TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_chronicle_tick ON chronicle(tick DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_chronicle_day ON chronicle(day);
    `);
    const getKv = <T>(key: string): T | null => {
      const rows = [...this.ctx.storage.sql.exec('SELECT v FROM town_kv WHERE k = ?', key)], text = rows.length ? String(rows[0].v) : null;
      if (text != null && key !== 'sim' && key !== 'plan') this.written.set(key, text);
      return text != null ? (JSON.parse(text) as T) : null;
    };

    // Earlier versions stored a copy of the plan. Only a town with a map of its own still needs it.
    const savedPlan = getKv<TownPlan>('plan');
    this.plan = savedPlan && savedPlan.slug !== DEFAULT_PLAN.slug ? savedPlan : DEFAULT_PLAN;
    this.grid = new TownGrid(this.plan);
    // A town saved on another map cannot go on here: its residents would stand in walls and the lake. It starts again at day 1.
    this.mapId = planId(this.plan);
    const savedOn = getKv<string>('map') ?? (savedPlan ? planId(savedPlan) : this.mapId);
    const raw = savedOn === this.mapId ? getKv<SimState & { chronicleDay?: DayTracker }>('sim') : null, saved = reviveState(raw, this.plan, this.grid);
    const sim = saved ?? createInitialState(this.plan, this.grid), anchor = saved && getKv<{ ms: number; tick: number }>('anchor');
    this.anchor = anchor || { ms: Date.now(), tick: sim.tick };
    this.sim = sim;
    this.sentDiaries = sim.diaryRev;
    this.budget = loadBudget(getKv('ai'));
    this.slug ||= getKv<string>('slug') ?? '';
    this.savedTick = sim.tick;
    // The minutes since the last save are lived again, so what they wrote in the chronicle goes first, and the day's count goes on from the save.
    const counted = saved && raw?.chronicleDay;
    this.dayTracker = counted && counted.day === dayOf(sim.tick) ? counted : freshDayTracker(dayOf(sim.tick));
    if (saved) this.ctx.storage.sql.exec('DELETE FROM chronicle WHERE tick > ?', sim.tick);
    if (!anchor || raw?.v !== STATE_VERSION || !this.written.has('map')) this.save(); // otherwise it is all there already
    this.seedChronicleIfEmpty();
  }

  private seedChronicleIfEmpty(): void {
    const sim = this.sim;
    if (!sim || sim.journal.length <= 1) return;
    const rows = [...this.ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM chronicle')];
    const count = rows.length ? Number((rows[0] as Record<string, unknown>).n ?? 0) : 0;
    if (count > 0) return;
    this.recordChronicle(backfillChronicleFromJournal(sim, this.plan!));
  }

  private recordChronicle(rows: NewChronicleRow[]): void {
    if (!rows.length) return;
    let pruneDay = 0;
    for (const r of rows) {
      this.ctx.storage.sql.exec(
        'INSERT INTO chronicle (tick, day, kind, ids, zone_id, text, meta) VALUES (?, ?, ?, ?, ?, ?, ?)',
        r.tick,
        r.day,
        r.kind,
        JSON.stringify(r.ids),
        r.zoneId ?? null,
        r.text,
        r.meta ? JSON.stringify(r.meta) : null,
      );
      if (r.kind === 'summary') pruneDay = Math.max(pruneDay, r.day);
    }
    if (pruneDay > CHRONICLE_RETENTION_DAYS) {
      this.ctx.storage.sql.exec('DELETE FROM chronicle WHERE day <= ?', pruneDay - CHRONICLE_RETENTION_DAYS);
    }
  }

  private queryChronicle(before: number | null, limit: number): ChronicleResponse {
    const sim = this.sim!;
    const safeLimit = Math.max(1, Math.min(CHRONICLE_MAX_LIMIT, Math.floor(limit) || CHRONICLE_DEFAULT_LIMIT));
    const rawRows = before != null && Number.isFinite(before)
      ? [...this.ctx.storage.sql.exec('SELECT id, tick, day, kind, ids, zone_id, text, meta FROM chronicle WHERE tick < ? ORDER BY tick DESC, id DESC LIMIT ?', Math.floor(before), safeLimit)]
      : [...this.ctx.storage.sql.exec('SELECT id, tick, day, kind, ids, zone_id, text, meta FROM chronicle ORDER BY tick DESC, id DESC LIMIT ?', safeLimit)];
    const full = rawRows.length === safeLimit;
    if (full) { // the next page starts before this tick, so a page never ends in the middle of one
      const last = rawRows[rawRows.length - 1] as Record<string, unknown>;
      rawRows.push(...this.ctx.storage.sql.exec('SELECT id, tick, day, kind, ids, zone_id, text, meta FROM chronicle WHERE tick = ? AND id < ? ORDER BY id DESC', Number(last.tick), Number(last.id)));
    }
    const entries = rawRows.map(r => parseChronicleRow(r as Record<string, unknown>));
    return {
      slug: this.slug || this.plan!.slug,
      tick: sim.tick,
      day: dayOf(sim.tick),
      retentionDays: CHRONICLE_RETENTION_DAYS,
      entries,
      nextBefore: full ? entries[entries.length - 1].tick : null,
    };
  }

  private putKv(key: string, val: unknown): void {
    const text = JSON.stringify(val);
    if (this.written.get(key) === text) return;
    this.ctx.storage.sql.exec('INSERT INTO town_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', key, text);
    if (key !== 'sim') this.written.set(key, text);
  }

  /** One row every time, and the other two only on the rare occasion that they have changed. */
  private save(): void {
    this.putKv('sim', { ...this.sim, chronicleDay: this.dayTracker }); // one row, so the two can never disagree
    this.putKv('anchor', this.anchor);
    this.putKv('map', this.mapId);
    this.savedTick = this.sim!.tick;
  }

  private broadcast(payload: unknown): void {
    const msg = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(msg);
      } catch {
        // Closed socket will be cleaned up by runtime
      }
    }
  }

  /** Lives through exactly the minutes the wall clock says are due: none if called early, several after a late alarm. */
  private syncClock(): void {
    this.ensureReady();
    const sim = this.sim!;
    const due = this.anchor.tick + Math.floor((Date.now() - this.anchor.ms) / REAL_MS_PER_GAME_MINUTE) - sim.tick;
    if (due > MAX_GAP_TICKS || due < -MAX_GAP_TICKS) {
      this.anchor = { ms: Date.now(), tick: sim.tick };
      this.save();
      return;
    }
    if (due <= 0) return;

    const newJournal: JournalEntry[] = [];
    const trails = new Map<string, Array<[number, number]>>(sim.residents.map(r => [r.id, []]));
    for (let i = 0; i < due; i++) {
      const tickJournal = stepSimulation(sim, this.plan!, this.grid!);
      newJournal.push(...tickJournal);
      this.recordChronicle(extractChronicleForTick(sim, this.plan!, tickJournal, this.dayTracker));
      for (const r of sim.residents) trails.get(r.id)!.push(...r.trail);
    }
    if (sim.tick - this.savedTick >= SAVE_EVERY_TICKS) this.save();
    const { day, timeStr } = formatTime(sim.tick);
    const diff: TickDiff = {
      type: 'diff',
      tick: sim.tick,
      day,
      timeStr,
      weather: weatherAt(sim.tick, seedOf(this.plan!.slug)),
      event: eventShown(sim.tick, this.plan!),
      residents: viewResidents(sim, this.plan!, this.grid!).map(r => ({ ...r, trail: trails.get(r.id)!.slice(-MAX_TRAIL) })),
      newJournal,
      ...(sim.diaryRev !== this.sentDiaries ? { diaries: diariesOf(sim) } : {}),
    };
    this.sentDiaries = sim.diaryRev;
    this.broadcast(diff);
    this.think();
  }

  /**
   * Starts at most one call to the AI mind and returns at once. The answer is applied between two ticks (a Durable Object runs one
   * piece of JavaScript at a time), and only if it is valid and the moment has not passed.
   */
  private think(): void {
    if (!this.ai || this.thinking || !this.ctx.getWebSockets().length) return;
    if (this.slug !== defaultTown(this.env)) return; // a second town on the list lives by routine: only the real one may spend
    const now = Date.now(), b = this.budget, cap = Number(this.env.AI_DAILY_CALLS ?? AI_DAILY_CALLS);
    if (!mayCall(b, now, Number.isFinite(cap) ? cap : AI_DAILY_CALLS)) return;
    const sim = this.sim!, plan = this.plan!, job = nextJob(sim, plan, now - b.lastAt), ask = job && buildAsk(job, sim, plan);
    if (!job || !ask || !canAfford(b, job, ask, now)) return;
    this.thinking = true; const paid = charge(b, ask, now);
    this.putKv('ai', b); // counted before it is made, at the most it can cost, so a restart can never lose count
    void callModel(this.ai, this.env.AI_MODEL || DEFAULT_MODEL, ask)
      .then(out => {
        settle(b, paid, out);
        if (this.sim !== sim) return;
        if (applyAnswer(job, readAnswer(out), sim, plan, ask)) { b.fails = 0; this.save(); } else if (job.kind !== 'talk') noteFailure(b, 'invalid answer', Date.now());
      })
      .catch(e => { noteFailure(b, e, Date.now()); console.warn('AI mind:', String((e as Error)?.message ?? e).slice(0, 200)); })
      .finally(() => { this.thinking = false; this.putKv('ai', b); });
  }

  /** The next alarm falls on the next full second of the anchor while somebody watches, so lateness never adds up. */
  private async schedule(): Promise<void> {
    const now = Date.now();
    const toNext = REAL_MS_PER_GAME_MINUTE - ((((now - this.anchor.ms) % REAL_MS_PER_GAME_MINUTE) + REAL_MS_PER_GAME_MINUTE) % REAL_MS_PER_GAME_MINUTE);
    const at = now + (this.ctx.getWebSockets().length ? toNext : IDLE_ALARM_MS);
    const existing = await this.ctx.storage.getAlarm();
    if (existing == null || existing > at || existing < now - 5000) await this.ctx.storage.setAlarm(at);
  }

  async alarm(): Promise<void> {
    if (this.isStray()) return this.dissolve();
    this.syncClock();
    await this.schedule();
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    // Viewers have nothing to say to the town. A ping is answered so that a page can tell whether it is still connected.
    if (message !== '{"type":"ping"}' || this.isStray()) return;
    this.ensureReady();
    ws.send(JSON.stringify({ type: 'pong', tick: this.sim!.tick }));
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try { ws.close(); } catch { /* ignore */ }
  }

  async fetch(request: Request): Promise<Response> {
    if (this.isStray()) { await this.dissolve(); return json({ error: 'There is no such town.' }, 404); }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'This town can only be watched. Use GET.' }, 405, { allow: 'GET, HEAD' });
    }
    const url = new URL(request.url);
    const slug = url.pathname.match(/^\/api\/town\/([^/]+)/)?.[1]?.toLowerCase() ?? '';
    if (slug && slug !== this.slug) { this.slug = slug; this.ensureReady(); this.putKv('slug', slug); } // an alarm after a restart has no URL to read it from
    this.syncClock();

    const path = url.pathname.replace(/^\/api\/town\/[^/]+/, '') || '/';

    // WebSocket upgrade (Hibernatable WebSocket API)
    if (path === '/ws' && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify({ type: 'snapshot', snapshot: buildSnapshot(this.sim!, this.plan!, this.grid!) }));
      await this.schedule();
      return new Response(null, { status: 101, webSocket: client });
    }
    await this.schedule();

    if (path === '/state' || path === '/') {
      return json({
        snapshot: buildSnapshot(this.sim!, this.plan!, this.grid!),
        gridBytes: this.grid!.memoryBytes(),
        connectedClients: this.ctx.getWebSockets().length,
      });
    }
    if (path === '/plan') return json(this.plan);
    if (path === '/chronicle') {
      const bParam = url.searchParams.get('before');
      const lParam = url.searchParams.get('limit');
      const before = bParam != null && bParam !== '' && /^\d+$/.test(bParam) ? Number(bParam) : null;
      const limit = lParam != null && lParam !== '' && /^\d+$/.test(lParam) ? Number(lParam) : CHRONICLE_DEFAULT_LIMIT;
      return json(this.queryChronicle(before, limit), 200, { 'cache-control': 'public, max-age=60' });
    }
    return json({ error: 'Not found', path }, 404);
  }
}
