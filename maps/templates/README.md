# Real-World Map Templates for Agent Town

This directory stores reusable real-world town templates calibrated to Agent Town's `80×56` lot (`240×168` tile, `1.43:1`) map dimensions, along with stitched OpenStreetMap previews and cached Overpass extracts.

## Stored Templates (`catalog.json`)

| Slug | Town | Archetype | Bounding Box (`S,W,N,E`) | Preview |
|---|---|---|---|---|
| `kamakura` | Kamakura (Station – Yuigahama), Japan | Seaside + Hills + Rail | `35.3087,139.536,35.3213,139.558` | [kamakura.png](previews/kamakura.png) |
| `lunenburg` | Lunenburg, Nova Scotia, Canada | Coastal Harbor Grid | `44.3728,-64.3195,44.3828,-64.2995` | [lunenburg.png](previews/lunenburg.png) |
| `annecy` | Annecy (Old Town & Lakefront), France | Lakeside & Canals | `45.8942,6.119,45.9042,6.1396` | [annecy.png](previews/annecy.png) |
| `savannah` | Savannah Historic District, GA, USA | Walkable Pocket-Square Grid | `32.0685,-81.1043,32.0825,-81.0807` | [savannah.png](previews/savannah.png) |
| `atacama` | San Pedro de Atacama, Chile | Desert Oasis & Farms | `-22.9158,-68.2081,-22.9058,-68.1925` | [atacama.png](previews/atacama.png) |
| `avalon` | Avalon, Catalina Island, CA, USA | Island Harbor Valley | `33.3378,-118.3356,33.3472,-118.3195` | [avalon.png](previews/avalon.png) |

## Generating a New Town Map

1. Fetch & cache OpenStreetMap vector data for any slug in `catalog.json`:
   ```bash
   python3 maps/scripts/fetch-osm.py <slug>
   ```
2. Convert the cached OSM extract into an Agent Town `plan.json`, 2D Zone Map HTML, and full `240×168` isometric World Map HTML (with `Cartoon | Clean | 8-bit` NES toggles):
   ```bash
   node maps/scripts/generate-map.js <slug>
   ```
   Outputs land in `maps/<slug>/`:
   - `plan.json` — projected `80×56` lot plan, `240×168` terrain/road/rail layers, zones, and landmarks
   - `<slug>-zone-map.html` — standalone interactive 2D Zone Map
   - `<slug>-world-map.html` — standalone interactive isometric World Map (`Cartoon | Clean | 8-bit`)

## Hand-Designed Towns
A catalog entry with `"design": "<name>"` (currently `kamakura`) is built from `maps/designs/<name>/` instead of the OSM extract, with the same command and the same outputs:

- `terrain.js` — the land: vertex heights, sea, lake, river, forests, street grid, rail and bridges.
- `places.js` — the town: zones and every placed object. `put()` refuses overlaps, buildings on slopes, and objects on roads, rails or water; `generate-map.js` stops with a list if anything does not fit.
- `maps/scripts/kamakura-kit.js` — the art kit (houses, shops, temples, torii, trees, trains); `maps/scripts/diorama-runtime.js` — the renderer with real terrain height. Plans without `hgt` keep using `world-runtime.js`.

To go back to the OSM projection for a town, remove `design` from its entry. After changing a design, check it and refresh the Worker bundle:
```bash
node maps/scripts/generate-map.js kamakura
node maps/scripts/verify-and-preview.js kamakura   # layout checks + 8-bit previews
cd cloudflare-town && npm run bundle:plan && npm run build:web && npm test
```
New tile kinds go at the end of `maps/scripts/tile-names.js`, and into `diorama-runtime.js` and `cloudflare-town/src/map-grid.ts` in the same order.

## Adding Another Real-World Town
Append a new entry to `catalog.json` with a `~1.43:1` bounding box (`[south, west, north, east]`, ~1.5–2.2 km wide), then run `fetch-osm.py <slug>` and `generate-map.js <slug>`.
