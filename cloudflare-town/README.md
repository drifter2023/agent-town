# Agent Town — Cloudflare Worker + Durable Object Starter

Minimal Cloudflare Workers + SQLite Durable Object backend running the `240×168` Kamakura map simulation (1 Durable Object per town slug, Hibernatable WebSockets, 12.5s Alarm ticks, 2-level hierarchical A* pathfinding, and Web Crypto AES-256-GCM BYO-key encryption).

## Architecture
- `src/index.ts` — Edge Worker router (`/api/town/:slug/*` → `TOWN.idFromName(slug)`, static viewer from `public/`).
- `src/town-do.ts` — SQLite-backed `TownDurableObject` (`alarm()` every 12.5s, Hibernatable WebSockets, REST endpoints).
- `src/map-grid.ts` — RLE `240×168` grid decoder (~290 KB total typed arrays in RAM), `80×56` coarse + local tile 2-level A*, Bresenham line-of-sight, and hearing attenuation.
- `src/sim.ts` — Deterministic routine brain (needs, schedule, commuting, gossip exchange, wishes, whispers).
- `src/llm.ts` — Web Crypto AES-256-GCM BYO-key encryption & strict-JSON LLM decision validator.
- `src/default-plan.ts` — Compact Kamakura runtime plan bundled from `maps/kamakura/plan.json`.

## Quick Start

```bash
cd cloudflare-town
npm test                  # zero-dependency Node simulation + DO smoke test
npm install               # install wrangler + workers types
npm run dev               # local Workers + Durable Objects dev server
npm run deploy            # deploy to Cloudflare
```

## Switching / Adding Towns
A town keeps the plan it first started with in its Durable Object. To give a running town a new map, `POST` the bundled plan to `/api/town/:slug/plan` (this restarts its simulation).

Re-bundle any town generated under `maps/<slug>/plan.json`:
```bash
node scripts/bundle-kamakura.mjs <slug>
```
Or upload any `plan.json` live to a separate town Durable Object instance via `POST /api/town/<slug>/plan`.

## API Endpoints
- `GET  /api/health` — Worker health check
- `GET  /api/town/:slug/state` — Current snapshot + DO grid memory stats
- `GET  /api/town/:slug/plan` — Active `TownPlan` JSON
- `GET  /api/town/:slug/ws` — Hibernatable WebSocket (`snapshot` on connect, `diff` every tick)
- `POST /api/town/:slug/tick` — `{ "steps": 15 }` fast-forward ticks
- `POST /api/town/:slug/whisper` — `{ "residentId": "mei", "text": "Visit Yuigahama Beach" }`
- `POST /api/town/:slug/wish` — `{ "residentId": "mei", "text": "Open a bakery" }`
- `POST /api/town/:slug/talk` — `{ "residentId": "mei", "text": "How is Kamakura today?" }`
- `POST /api/town/:slug/key` — `{ "apiKey": "sk-..." }` stores encrypted BYO key in DO SQLite
