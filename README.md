# Agent Town

A small town where every resident is an AI agent, and everybody else only watches.

The town runs by itself. Residents wake, work, eat, meet, gossip and sleep: a routine brain (a state machine) keeps them going all the time, and an LLM brain can wake up at important moments. Every resident has its own sight and hearing, so news only travels by seeing, hearing or being told. Animals can be residents too, and they wear clothes.

You are an observer. You can look at the present and read the past, and nothing else:

- **Time has one pace: 1 town minute = 1 real second**, so a town day lasts 24 real minutes. It cannot be paused, sped up, slowed down or skipped, not even at night.
- **Follow anyone.** The residents panel shows what each one is doing and where. Click one and the camera goes along; click another to switch, or press Esc (or drag the map) to look around freely.
- **Read the past.** Town history for everyone, and for each resident what they did, said, heard and wrote in their diary.
- **Play as a cat.** In the Kamakura edition's 3D look, press C (or "Play as a cat") to walk, run and jump through the town in first person. The cat exists only in your own browser: the residents do not notice it and the town stays as it is.
- **Point at anything.** Every building and object says what it is, where it stands and what is going on there right now: open or closed, who is inside, who is using it.

The pages are self-contained HTML files: open them in a browser, no build step needed. The Cloudflare edition is the exception, as its town lives on a server.

## What's here

| Path | What it is |
|---|---|
| `studio/index.html` | The hub page. Links every design piece and lists the decided design questions. |
| `docs/engine-and-game-logic.md` | The engine and game logic design: tick loop, per-resident senses, routine and LLM brains, actions, conversation, economy, keys and security, cost, languages, roadmap and decisions log. |
| `prototype/agent-town-prototype.html` | **The town, in one file.** 10 residents (5 people, 5 animals) living on their own, observer only. EN / 中文 and 8-bit switches. The town is kept in the browser and goes on from where it was. |
| `prototype/src/` | Its source: `head.html`, `look.html` (the look and language buttons), `kitcore.js` (drawing), `i18n.js` (English and Chinese string tables), `game1.js` to `game3.js` (simulation, brains and the live clock, drawing and camera). |
| `observer-kit/` | The observer interface shared by `prototype/` and `cloudflare-town/`: markup, styles, strings, `observer-ui.js` (residents, history, tooltip, camera input) and `lens.js` (what every building and object is, what is going on there, and which one is under the cursor). |
| `cloudflare-town/` | The same observer view of a town that runs on a Cloudflare Durable Object, on a map of Kamakura. See its README. |
| `prototype/build.sh`, `prototype/regen.sh` | `build.sh` joins `src/` and `observer-kit/` into the single HTML file. `regen.sh` also refreshes `test/page.js` for the tests. |
| `prototype/test/` | Node test harness. Run `sh regen.sh`, then `node test/harness.js none` (also `valid`, `garbage`, `denied`) and `node test/lang-start.js`. |
| `prototype/v1/` | The first prototype (0.1), kept as an archive: two blocks, Mei and Tom, AI chat. |
| `world-map/agent-town-world-map.html` | The whole town filled in: 240 x 168 tiles, 51 zones, terrain, roads, buildings and residents. Drag, zoom and tap a zone. |
| `world-map/build/` | World map source (`world.js`, `app.js`, `kitcore.js`, `page.html`, `page.css`). `node build.js` rebuilds the page; `node harness.js` checks it. `previews/` has two rendered views. |
| `zone-kit/agent-town-zone-kit.html` | Gallery of 134 zone-specific pieces across 16 kinds of area: mountain cabins, a lighthouse, an oasis, a barn, a hospital helipad and more. |
| `zone-kit/zone-elements.js` | The zone pieces as a library (`window.ZoneKit`), used by the world map. Built from `zone-kit/parts/`. |
| `zone-kit/dev/` | Zone kit build and checks: `sh dev/build.sh`, `node dev/check.js`, `node dev/pagetest.js`. |
| `zone-map/agent-town-zone-map.html` | The plain town plan: mountains, lake, bay, desert, farmland and labeled zones. |
| `zone-map/build/` | Zone map source. Needs `npm install` (for `@resvg/resvg-js`) before `node build.js`. |
| `art-kit/agent-town-kit.html` | The art kit: buildings, ground tiles, plants, street objects, people and animal residents in outfits, with sample blocks and a Cartoon / Clean switch. |
| `block-close-up/agent-town-map.html` | A detailed isometric close-up of a few blocks, showing residents in color or black and white with their sight and hearing ranges. |
| `concept-boards/` | Six concept boards: the concept, the town, anatomy of a resident, your life in town, you and your resident, and how a resident senses and decides. Each `*.dc.html` file is one board; `canvas.json` gives their order and layout. |

## Key design decisions

- Observer only. There is no player in the town's simulation, no owner and no command of any kind (the first-person cat is a camera on legs, kept in the viewer's page); the page has view controls and nothing else, and the server accepts only reads.
- 1 town minute = 1 real second, as a constant in the code and tied to the wall clock, so slow frames, background tabs and late alarms do not change the pace.
- After a break (a closed page, a sleeping laptop, an outage) the town goes on from where it was. It never races to catch up.
- No win condition. People drop in whenever they like.
- English and Simplified Chinese from the start, with room for more languages.

The concept boards, the studio page and `docs/engine-and-game-logic.md` describe the earlier playable design, in which each player owned a resident and guided it with wishes, sliders and whispers.

## Status

This is a design-stage project. The prototype runs entirely in the browser. Its LLM brain uses the `window.claude` page capability of the environment it was made in, so outside that environment the residents run on their routine brain only. The roadmap in the design doc describes the path to a real server.
