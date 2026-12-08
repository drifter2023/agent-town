import type { Env, JournalEntry, TickDiff, TownPlan } from './types.ts';
import { DEFAULT_PLAN } from './default-plan.ts';
import { TownGrid } from './map-grid.ts';
import { REAL_MS_PER_GAME_MINUTE, buildSnapshot, createInitialState, formatTime, reviveState, stepSimulation, viewResidents, type SimState } from './sim.ts';

const IDLE_ALARM_MS = 60_000; // nobody is watching: work through the same minutes in batches, at the same wall-clock pace
const MAX_GAP_TICKS = 600; // a town that could not run for longer than this (an outage) goes on from where it was instead of racing ahead
const SAVE_EVERY_TICKS = 10; // the simulation is deterministic, so the few minutes since the last save are simply lived again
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
 * - Time is tied to the wall clock by an anchor (real ms -> tick). 1 real second = 10 game seconds (1 game minute = 6 real seconds), whatever the alarms do.
 * - With viewers connected, an alarm fires on every game minute and pushes a TickDiff over Hibernatable WebSockets.
 */
export class TownDurableObject {
  private readonly ctx: DurableObjectState;
  private plan: TownPlan | null = null;
  private grid: TownGrid | null = null;
  private sim: SimState | null = null;
  private anchor = { ms: 0, tick: 0 };
  private savedTick = 0;
  private mapId = '';

  constructor(ctx: DurableObjectState, _env: Env) {
    this.ctx = ctx;
  }

  private ensureReady(): void {
    if (this.sim) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS town_kv (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
    `);
    const getKv = <T>(key: string): T | null => {
      const rows = [...this.ctx.storage.sql.exec('SELECT v FROM town_kv WHERE k = ?', key)];
      return rows.length ? (JSON.parse(String(rows[0].v)) as T) : null;
    };

    // Earlier versions stored a copy of the plan. Only a town with a map of its own still needs it.
    const savedPlan = getKv<TownPlan>('plan');
    this.plan = savedPlan && savedPlan.slug !== DEFAULT_PLAN.slug ? savedPlan : DEFAULT_PLAN;
    this.grid = new TownGrid(this.plan);
    // A town saved on another map cannot go on here: its residents would stand in walls and the lake. It starts again at day 1.
    this.mapId = planId(this.plan);
    const savedOn = getKv<string>('map') ?? (savedPlan ? planId(savedPlan) : this.mapId);
    const saved = savedOn === this.mapId ? reviveState(getKv('sim'), this.plan) : null;
    const sim = saved ?? createInitialState(this.plan, this.grid);
    this.anchor = (saved && getKv<{ ms: number; tick: number }>('anchor')) || { ms: Date.now(), tick: sim.tick };
    this.sim = sim;
    this.save();
  }

  private putKv(key: string, val: unknown): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO town_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      key,
      JSON.stringify(val)
    );
  }

  private save(): void {
    this.putKv('sim', this.sim);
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
      newJournal.push(...stepSimulation(sim, this.plan!, this.grid!));
      for (const r of sim.residents) trails.get(r.id)!.push(...r.trail);
    }
    if (sim.tick - this.savedTick >= SAVE_EVERY_TICKS) this.save();
    const { day, timeStr } = formatTime(sim.tick);
    const diff: TickDiff = {
      type: 'diff',
      tick: sim.tick,
      day,
      timeStr,
      residents: viewResidents(sim).map(r => ({ ...r, trail: trails.get(r.id)!.slice(-MAX_TRAIL) })),
      newJournal,
    };
    this.broadcast(diff);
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
    this.syncClock();
    await this.schedule();
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    // Viewers have nothing to say to the town. A ping is answered so that a page can tell whether it is still connected.
    if (message !== '{"type":"ping"}') return;
    this.ensureReady();
    ws.send(JSON.stringify({ type: 'pong', tick: this.sim!.tick }));
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try { ws.close(); } catch { /* ignore */ }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'This town can only be watched. Use GET.' }, 405, { allow: 'GET, HEAD' });
    }
    this.syncClock();

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/town\/[^/]+/, '') || '/';

    // WebSocket upgrade (Hibernatable WebSocket API)
    if (path === '/ws' && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify({ type: 'snapshot', snapshot: buildSnapshot(this.sim!, this.plan!) }));
      await this.schedule();
      return new Response(null, { status: 101, webSocket: client });
    }
    await this.schedule();

    if (path === '/state' || path === '/') {
      return json({
        snapshot: buildSnapshot(this.sim!, this.plan!),
        gridBytes: this.grid!.memoryBytes(),
        connectedClients: this.ctx.getWebSockets().length,
      });
    }
    if (path === '/plan') return json(this.plan);
    return json({ error: 'Not found', path }, 404);
  }
}
