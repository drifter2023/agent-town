# Agent Town

A cozy sim-life web game set in a small town where every resident is an AI agent.

Each player owns one resident and guides it with wishes, sliders and whispers, but never controls it directly. Residents live on their own: a routine brain (a state machine) keeps them going all the time, and an LLM brain, using the player's own key, wakes up at important moments. Residents with a live LLM show in color, and the others show in black and white. Every resident has its own sight and hearing, so news only travels by seeing, hearing or being told. Animals can be residents too, and they wear clothes.

This repo holds the design work and a playable prototype. Every page is a single self-contained HTML file: open it in a browser, no build step needed.

## What's here

| Path | What it is |
|---|---|
| `studio/index.html` | The hub page. Links every design piece and lists the decided design questions. |
| `docs/engine-and-game-logic.md` | The engine and game logic design: tick loop, per-resident senses, routine and LLM brains, actions, conversation, economy, keys and security, cost, languages, roadmap and decisions log. |
| `prototype/agent-town-prototype.html` | **Playable prototype v2.** Own one of 10 residents (5 people, 5 animals), guide it with wishes, sliders and whispers, talk to neighbors, read the diary and the "while you were away" recap. EN / 中文 toggle next to the clock. |
| `prototype/src/` | Prototype source: `head.html` (markup and CSS), `kitcore.js` (drawing), `i18n.js` (English and Chinese string tables), `game1.js` to `game3.js` (simulation, brains, UI). |
| `prototype/build.sh`, `prototype/regen.sh` | `build.sh` joins `src/` into the single HTML file. `regen.sh` also refreshes `test/page.js` for the tests. |
| `prototype/test/` | Node test harness. Run `sh regen.sh`, then `node test/harness.js none` (also `valid`, `garbage`, `denied`) and `node test/lang-start.js`. |
| `prototype/v1/` | The first prototype (0.1): two blocks, Mei and Tom, AI chat. |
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

- No win condition. Players drop in whenever they like.
- A player can whisper to their own resident and talk with other residents nearby.
- Wishes are never orders. A resident takes a wish to heart and remembers it until it is done.
- One game day lasts 5 real hours, so daily visits land at different times of day. Every return opens with a recap.
- The view follows your own resident by default.
- Each player's LLM key is stored on the server, encrypted.
- English and Simplified Chinese from the start, with room for more languages.

## Status

This is a design-stage project. The prototype runs entirely in the browser. Its LLM brain uses the `window.claude` page capability of the environment it was made in, so outside that environment the residents run on their routine brain only (black and white). The roadmap in the design doc describes the path to a real server.
