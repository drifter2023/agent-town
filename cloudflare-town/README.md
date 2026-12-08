# Agent Town on Cloudflare: Worker + Durable Object

A town on a `240×168` map of Kamakura that lives on a SQLite-backed Durable Object. Only towns on a list exist (see below). The web page is an observer: it shows the town live and lets people read its past. Nothing a visitor sends can change the town.

## Time

1 game minute = 1 real second (`REAL_MS_PER_GAME_MINUTE` in `src/sim.ts`), so a game day lasts 24 real minutes. There is no setting for it.

- The clock is an anchor (real time → tick) kept in SQLite. Each wake-up lives through exactly the minutes that are due, so late alarms never add up.
- While someone is watching, an alarm fires every second and sends one update. While nobody is, it fires once a minute and works through 60 game minutes: the same pace, with fewer wake-ups.
- If the object could not run for more than 10 real minutes (an outage), the town goes on from where it was instead of racing ahead.
- A watched town therefore uses about 86,400 alarms a day, and an unwatched one about 1,440. A page that has been hidden for 5 minutes hangs up, so a forgotten tab counts as nobody watching; it is back at once when somebody looks. A broken line is opened again after 3 to 6 s, then after longer pauses of up to a minute, each with some chance in it.

## Which towns exist
`DEFAULT_TOWN` (`kamakura`) and, if the optional var `TOWNS` is set, the names in it (`"TOWNS": "second,third"`). The Worker answers any other name, and any unknown path, with `404` before a Durable Object is touched, so nobody can make a town by typing an address.

**Objects that are not on the list delete themselves for good** at their next alarm or request: alarm, saved state and viewers. This clears the stray towns that earlier versions made for every name. It also means: **taking a name off the list deletes that town, and there is no undo.** The town of the bundled map (`slug` in `default-plan.ts`) is never deleted, even if `DEFAULT_TOWN` is mistyped.

## Architecture
- `src/index.ts`, `src/towns.ts`: Worker router (list of towns, read-only rules, then `TOWN.idFromName(slug)`; static viewer from `public/`).
- `src/town-do.ts`, `src/chronicle.ts`: `TownDurableObject` (anchored clock, alarms, Hibernatable WebSockets, read-only routes, non-blocking Workers AI scheduling, and the permanent 400-day SQLite `chronicle` table). State is saved every 10 ticks, and immediately after an AI answer; the routine simulation is deterministic, so the minutes since the last save are simply lived again without losing AI words. A save writes one row to `town_kv`; the map id and the clock anchor are written only when they change. The `chronicle` table records ~10–15 lasting moments per town day (bond milestones, town events with attendance, weather turns, notable AI/town moments, and one daily summary) and prunes rows older than 400 town days (~6.7 real days).
- `src/map-grid.ts`: RLE `240×168` grid decoder (~290 KB of typed arrays), 2-level A*, line of sight and hearing.
- `src/spots.ts`: where people stand: 8 to 16 places per zone, spread out and next to what they are for (the end of the pier, a stall, a shop front, a bench). Worked out from the map when the object starts, so the map and its id do not change.
- `src/life.ts`: pure, deterministic town life (zone-based homes/workplaces and rounds, weather, events, place utility, friendships, moods, what is true about an event at this minute, voices, routine words and diaries).
- `src/sim.ts`: simulation tick loop built on `life.ts` (needs, meals, economy, conversations, gossip, diaries, v1 → v2 state migration) and history (latest 600 entries, with conversation lines kept on the latest 80).
- `src/llm.ts`: optional Workers AI mind (`talk`, `mind`, and `diary` jobs, prompts, strict sanitizer, daily budget and backoff). Never blocks the clock; invalid, late, or unavailable responses simply leave the routine words in place.
- `src/default-plan.ts`: compact Kamakura plan bundled from `maps/kamakura/plan.json`, with terrain height, bridges, rail lines (`railLines`) and every placed object.
- `public/app.js`: the live map (style-keyed raster cache, camera, residents, moving trains, follow tracking). `public/i18n.js` provides English, Simplified Chinese (`中文`) and Japanese (`日本語`) translations with a toolbar language switch (`langBtn`, saved in `localStorage` or selectable via `?lang=en|zh|ja`). `public/movers.js` computes deterministic running Enoden (every 12 town minutes, stopping at Kamakura, Yuigahama and Hase) and JR Yokosuka Line trains (every 20 town minutes, stopping at Kamakura Station) from 5:00 AM to midnight with live tooltips and reduced-motion support. `public/director.js` frames an active awake resident on open and powers the client-side Auto-Director (*"Watch for me"*), which starts automatically on a first visit, scores moments, frames both speakers clear of side panels, and immediately yields to Free Camera on the first user touch. `public/away.js` saves the last seen tick in `localStorage` and shows a dismissible *"While you were away"* catch-up card using `/chronicle`. `public/stage.js` cuts away whatever stands in front of a resident or moving train car (by the paint order of the map itself), outlines the followed one through walls, and finds room for names and speech bubbles. `public/line.js` is the WebSocket. `public/atmosphere.js` draws sunrise, sunset, night lamps, lit windows and weather (rain, sakura, breeze); `public/pixel-worker.js` renders 8-bit tiles and collects light positions off the main thread. `public/engine.js`, `observer.js`, `styles.css` and `index.html` are generated by `npm run build:web` from `pixel-art/`, `world-map/`, `zone-kit/`, `maps/` and `observer-kit/`.

## Workers AI mind
Residents live by the deterministic routine mind at all times. When the `AI` binding is present in `wrangler.jsonc` (`"ai": { "binding": "AI" }`) and someone is watching the default town (`DEFAULT_TOWN`, `kamakura`), `TownDurableObject` occasionally asks Workers AI to put a resident's conversation, inner thought (with optional free-time destination idea), or bedtime diary into words.

- **Default model**: `@cf/google/gemma-4-26b-a4b-it` (with `chat_template_kwargs: { enable_thinking: false }`). Override with the `AI_MODEL` var (for example `@cf/ibm-granite/granite-4.0-h-micro`), or set `AI_MODEL=off` to disable AI calls while keeping the routine simulation.
- **Limits**: at most one in-flight call with a 4 s abort timeout; at least 25 s between calls (45 s for thoughts and diaries so conversations find the line free); only for `DEFAULT_TOWN` while at least one WebSocket viewer is connected; at most 9,000 neurons per UTC day (`AI_DAILY_NEURONS` in `src/llm.ts`; Cloudflare gives 10,000 for free) and `AI_DAILY_CALLS` (default `1200`) calls. A call is counted in SQLite before it is made, at the most it can cost, and corrected to the tokens it really took. The neurons open up over the day, for conversations first, then diaries, then the thoughts of residents who are at an event or inspired. The prices are those of the default model: with another `AI_MODEL`, change `NEURONS_IN` and `NEURONS_OUT` too; backs off for 10 minutes after 3 consecutive failures, or until midnight UTC on `5028`/`5035`/`3036`.
- **What is used**: only answers in which the named speakers take turns as asked, nobody speaks to themselves, the one with the news tells it, and nobody remembers an event that has not begun. Everything else leaves the routine words in place. Dialogue tags (`," Mochi whispered.`) are cut off.
- **The “AI mind” mark** stands only beside words that came from the model: a thought (kept for at least 2 hours of the town, unless the resident falls asleep), a conversation or a diary page.
- **Local dev**: `npx wrangler dev --local` (or `--var AI_MODEL:off`) keeps local development from making remote Workers AI calls.

## Quick Start

```bash
cd cloudflare-town
npm test                  # zero-dependency checks of the simulation, the clock, the Durable Object and the page
npm install               # install wrangler + workers types
npm run build:web         # after changing observer-kit/ or the art kits
npx wrangler dev --local  # local Workers + Durable Objects dev server (no remote AI calls)
npm run deploy            # deploy to Cloudflare
```

## Another town
Bundle any town generated under `maps/<slug>/plan.json`, then deploy:
```bash
node scripts/bundle-kamakura.mjs <slug>
```
and set `DEFAULT_TOWN` to its slug. To keep `kamakura` as well, put it in `TOWNS`: a town that is on neither is deleted.
A running town goes on after a deploy as long as its map is the same. If the map has changed, the town starts again at day 1, because its residents would otherwise stand in walls and water.

## API (read only)
- `GET /api/health`: Worker health check
- `GET /api/town/:slug/state`: current snapshot (residents, history, clock) and grid memory
- `GET /api/town/:slug/plan`: the `TownPlan` JSON
- `GET /api/town/:slug/chronicle?before=<tick>&limit=100`: paginated 400-day town chronicle (cached 60s)
- `GET /api/town/:slug/ws`: WebSocket; a `snapshot` on connect, then one `diff` per game minute. The only message it answers is `{"type":"ping"}`.

Any other method on these routes returns `405`, and any other town or path returns `404`.
