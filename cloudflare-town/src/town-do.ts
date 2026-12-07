import type { Env, TickDiff, TownPlan, Wish } from './types.ts';
import { DEFAULT_PLAN } from './default-plan.ts';
import { TownGrid } from './map-grid.ts';
import { buildSnapshot, createInitialState, formatTime, stepSimulation, type SimState } from './sim.ts';
import { encryptApiKey } from './llm.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/**
 * 1 Durable Object per Town (SQLite-backed):
 * - Holds the decoded 240x168 TownGrid (~240 KB) + live resident simulation in RAM.
 * - Persists state in Durable Object SQLite (`ctx.storage.sql`) across hibernation/evictions.
 * - Ticks once per game minute (default 12.5s) via DO Alarms — zero idle CPU cost between ticks.
 * - Pushes compact TickDiff JSON frames over Hibernatable WebSockets.
 */
export class TownDurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private plan: TownPlan | null = null;
  private grid: TownGrid | null = null;
  private sim: SimState | null = null;
  private ready = false;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  private ensureReady(): void {
    if (this.ready && this.plan && this.grid && this.sim) return;

    // Initialize DO SQLite schema (idempotent)
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS town_kv (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
    `);

    const getKv = (key: string): string | null => {
      const rows = [...this.ctx.storage.sql.exec('SELECT v FROM town_kv WHERE k = ?', key)];
      return rows.length ? String(rows[0].v) : null;
    };

    const savedPlan = getKv('plan');
    this.plan = savedPlan ? (JSON.parse(savedPlan) as TownPlan) : DEFAULT_PLAN;
    this.grid = new TownGrid(this.plan);

    const savedSim = getKv('sim');
    this.sim = savedSim ? (JSON.parse(savedSim) as SimState) : createInitialState(this.plan, this.grid);

    if (!savedPlan) this.putKv('plan', JSON.stringify(this.plan));
    if (!savedSim) this.putKv('sim', JSON.stringify(this.sim));
    this.ready = true;
  }

  private putKv(key: string, val: string): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO town_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      key,
      val
    );
  }

  private tickMs(): number {
    const n = Number(this.env.TICK_MS || 12500);
    return Number.isFinite(n) && n >= 250 ? n : 12500;
  }

  private async ensureAlarm(): Promise<void> {
    const existing = await this.ctx.storage.getAlarm();
    if (existing == null || existing < Date.now() - 5000) {
      await this.ctx.storage.setAlarm(Date.now() + this.tickMs());
    }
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

  private advanceTicks(count: number): TickDiff {
    this.ensureReady();
    const n = Math.max(1, Math.min(240, Math.floor(count)));
    const allNew = [];
    for (let i = 0; i < n; i++) {
      const added = stepSimulation(this.sim!, this.plan!, this.grid!);
      for (const e of added) allNew.push(e);
    }
    this.putKv('sim', JSON.stringify(this.sim));
    const snap = buildSnapshot(this.sim!, this.plan!);
    const { day, timeStr } = formatTime(this.sim!.tick);
    const diff: TickDiff = {
      type: 'diff',
      tick: this.sim!.tick,
      day,
      timeStr,
      residents: snap.residents,
      newJournal: allNew.slice(-15),
    };
    this.broadcast(diff);
    return diff;
  }

  /** Called automatically by Cloudflare Workers runtime every TICK_MS (12.5s = 1 game min). */
  async alarm(): Promise<void> {
    this.advanceTicks(1);
    await this.ctx.storage.setAlarm(Date.now() + this.tickMs());
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    this.ensureReady();
    if (typeof message !== 'string') return;
    try {
      const data = JSON.parse(message);
      if (data.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', tick: this.sim!.tick }));
      } else if (data.type === 'tick') {
        this.advanceTicks(Number(data.steps) || 1);
      }
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON frame' }));
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try { ws.close(); } catch { /* ignore */ }
  }

  async fetch(request: Request): Promise<Response> {
    this.ensureReady();
    await this.ensureAlarm();

    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/town\/[^/]+/, '') || '/';

    // WebSocket upgrade (Hibernatable WebSocket API)
    if (path === '/ws' && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify({ type: 'snapshot', snapshot: buildSnapshot(this.sim!, this.plan!) }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === 'GET' && (path === '/state' || path === '/')) {
      return json({
        snapshot: buildSnapshot(this.sim!, this.plan!),
        gridBytes: this.grid!.memoryBytes(),
        connectedClients: this.ctx.getWebSockets().length,
      });
    }

    if (request.method === 'GET' && path === '/plan') {
      return json(this.plan);
    }

    if (request.method === 'POST' && path === '/tick') {
      const body = (await request.json().catch(() => ({}))) as { steps?: number };
      const diff = this.advanceTicks(body.steps ?? 1);
      return json(diff);
    }

    if (request.method === 'POST' && path === '/wish') {
      const body = (await request.json().catch(() => ({}))) as { residentId?: string; text?: string };
      const text = String(body.text || '').trim().slice(0, 120);
      if (!text) return json({ error: 'Wish text required' }, 400);
      const residentId = body.residentId || this.sim!.residents[0]?.id || 'mei';
      const active = this.sim!.wishes.filter(w => w.status === 'new' || w.status === 'accepted');
      if (active.length >= 3) return json({ error: 'Maximum 3 active wishes' }, 400);
      const wish: Wish = {
        id: `w-${this.sim!.tick}-${Math.random().toString(36).slice(2, 6)}`,
        residentId,
        text,
        status: 'new',
        progress: 0,
        createdTick: this.sim!.tick,
      };
      this.sim!.wishes.push(wish);
      this.putKv('sim', JSON.stringify(this.sim));
      this.broadcast({ type: 'wishes', wishes: this.sim!.wishes });
      return json({ ok: true, wish });
    }

    if (request.method === 'POST' && path === '/whisper') {
      const body = (await request.json().catch(() => ({}))) as { residentId?: string; text?: string };
      const text = String(body.text || '').trim().slice(0, 160);
      if (!text) return json({ error: 'Whisper text required' }, 400);
      const r = this.sim!.residents.find(x => x.id === (body.residentId || 'mei'));
      if (!r) return json({ error: 'Resident not found' }, 404);
      r.pendingWhisper = text;
      const diff = this.advanceTicks(1);
      return json({ ok: true, diff });
    }

    if (request.method === 'POST' && path === '/talk') {
      const body = (await request.json().catch(() => ({}))) as { residentId?: string; text?: string };
      const text = String(body.text || '').trim().slice(0, 160);
      if (!text) return json({ error: 'Message text required' }, 400);
      const r = this.sim!.residents.find(x => x.id === (body.residentId || 'mei'));
      if (!r) return json({ error: 'Resident not found' }, 404);
      const reply = `${r.name}: "${text.includes('?') ? "Good question — things have been lively around " + this.plan!.shortName + "!" : "Nice to see you! I'm currently " + r.activity.toLowerCase() + "."}"`;
      r.bubble = { text: reply.slice(0, 72), untilTick: this.sim!.tick + 4 };
      this.sim!.journal.push({ tick: this.sim!.tick, kind: 'talk', who: r.name, text: reply });
      this.putKv('sim', JSON.stringify(this.sim));
      this.broadcast({ type: 'talk', residentId: r.id, reply });
      return json({ ok: true, reply });
    }

    if (request.method === 'POST' && path === '/key') {
      const body = (await request.json().catch(() => ({}))) as { apiKey?: string };
      const apiKey = String(body.apiKey || '').trim();
      if (!apiKey) return json({ error: 'apiKey required' }, 400);
      const secret = this.env.KEY_ENCRYPTION_SECRET || 'dev-local-only-secret-change-in-prod';
      const encrypted = await encryptApiKey(apiKey, secret);
      this.putKv('byo_key_enc', encrypted);
      return json({ ok: true, stored: 'encrypted-aes-gcm' });
    }

    if (request.method === 'POST' && path === '/plan') {
      const nextPlan = (await request.json().catch(() => null)) as TownPlan | null;
      if (!nextPlan || !Array.isArray(nextPlan.gridRle) || !Array.isArray(nextPlan.zones)) {
        return json({ error: 'Invalid TownPlan JSON' }, 400);
      }
      this.plan = nextPlan;
      this.grid = new TownGrid(nextPlan);
      this.sim = createInitialState(nextPlan, this.grid);
      this.putKv('plan', JSON.stringify(this.plan));
      this.putKv('sim', JSON.stringify(this.sim));
      const snapshot = buildSnapshot(this.sim, this.plan);
      this.broadcast({ type: 'snapshot', snapshot });
      return json({ ok: true, slug: nextPlan.slug, zones: nextPlan.zones.length, gridBytes: this.grid.memoryBytes() });
    }

    return json({ error: 'Not found', path }, 404);
  }
}
