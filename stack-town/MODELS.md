# Stack Town Model Contract & Stage 2 Work List

This document defines how individual sprite-stacked 3D models are authored, carved with the `sprite-stacking` skill (`.claude/skills/sprite-stacking`), checked, and bundled into Kamakura's 3D viewer so parallel agents never edit the same file.

## 1. File Layout (Zero File Collisions)

Every model lives in its **own Python module** under `stack-town/models/<category>/<name>.py`:

```text
stack-town/models/
  _lib.py                  # Shared Plan/Elev pixel canvases, carve4/carve5, RLE packer, palette
  buildings/<name>.py      # Batch 1: buildings & landmarks
  props/<name>.py          # Batch 2: trees, nature, shrine/temple props, street furniture, vehicles
  residents/<name>.py      # Batch 3: residents (4 walk frames each)
```

Generated artifacts (written automatically by `tools/build-models.py`):
- `stack-town/stacks/<category>/<name>.png` — standard horizontal slice strip (ground slice on the left)
- `stack-town/checks/<category>/<name>_views.png` — 8× orthographic views sheet (TOP, EAST, FRONT, BACK[, WEST])
- `stack-town/checks/<category>/<name>_check.png` — `views_to_slices.py`'s `build_preview()` contact sheet
- `stack-town/view/stack-models-data.js` — compact palette-indexed RLE bundle loaded by both Node and browser

## 2. Module Contract

Each model file `stack-town/models/<cat>/<name>.py` exports `MODELS`: a list of dicts (or a `build()` function returning a list of dicts), where each dict has:

```python
{
    "id": "k:pagoda/red",          # Key matched by stack-kinds.js (e.g. "k:torii", "k:shop/bakery@3x2", "r:mei")
    "vpt": 16,                     # Voxels per tile (default 16; residents/small props may use 16 or 22)
    "tiles": [3, 3],               # Tile footprint [w, h] (optional; inferred from w/vpt if omitted)
    "flex": False,                 # True if model can represent any similar footprint
    "boxShadow": True,             # True for rectangular ground shadow, False for round
    "noShadow": False,             # True to omit ground shadow (e.g. koi, lotus, fences)
    "slices": slices_or_frames,    # np.ndarray (n, l, w, 4) uint8 OR list of frames [f0, f1, f2, f3]
    "views": views_list,           # [("TOP", top.a), ("EAST", east.a), ...] for check sheets
}
```

### Mandatory Rules (from `.claude/skills/sprite-stacking/SKILL.md` + `stacked-demo`)
1. **Odd voxel widths & depths**: `w` and `l` MUST be odd integers (`w % 2 == 1 and l % 2 == 1`) so rotation pivots on a whole voxel with zero 90°/180° jagged corners.
2. **Orientation**:
   - `TOP`: looking straight down, front pointing DOWN (`+y`).
   - `EAST` / `SIDE`: front pointing LEFT (`0 = front` or matching `carve5` convention in `_lib.py`: `u = 0` is back `-y`, `u = l-1` is front `+y` when using `carve5`).
   - `FRONT`: facing viewer (`+y`), `u = 0` is west (`-x`), `u = w-1` is east (`+x`).
   - `BACK`: drawn in top-view x (`u = 0` is west `-x`, `u = w-1` is east `+x`).
3. **Carving**: Always use `carve4()` or `carve5()` from `_lib.py`, which calls `.claude/skills/sprite-stacking/scripts/views_to_slices.py`'s `carve()`. Pass `round_=True` for cylindrical/domed/tree parts.
4. **No unreadable micro-text**: Do not paint tiny 3×5 letters onto shop signs (they blur at diagonal angles); use bold colour blocks, awnings, noren curtains, or iconic emblems (croissant, coffee cup, flower, torii, cross).
5. **Palette discipline**: Stay within Kamakura's warm pastel + ink palette (`#3B2F45` ink, `kamakura-kit.js` & `kitcore.js` colours). Keep each model to ≤ 40 colours so RLE stays tiny (~1–4 KB/model).
6. **Multi-frame residents**: Residents export 4 walk frames `[f0, f1, f2, f3]` sharing identical `(w, l, n)` and centred pivot, with legs/arms shifted slice-by-slice.

## 3. Commands

```bash
PY=/private/tmp/claude-501/-Users-yulinchen-orca-workspaces-agent-town-stacking-skill-integration/77791be3-23a8-4209-ba71-cf5cb6ae95e3/scratchpad/venv/bin/python

# Build and check a single model (writes checks/ and stacks/ for that file only)
PYTHONDONTWRITEBYTECODE=1 $PY stack-town/tools/check-model.py stack-town/models/props/torii.py

# Build all models and regenerate stack-models-data.js + copy to cloudflare-town/public/
PYTHONDONTWRITEBYTECODE=1 $PY stack-town/tools/build-models.py

# Render Kamakura scenes in Node and verify performance + draw order
node stack-town/tools/render-check.mjs
```

## 4. Stage 2 Work List (3 Non-Overlapping Parallel Batches)

Instance counts come from `maps/kamakura/plan.json` (5,172 placed objects + ~9,000 forest trees + 10 live residents).

### Batch 1 — Kamakura Buildings & Landmarks (`stack-town/models/buildings/`)
High-visibility architecture and iconic Kamakura landmarks:
- `buddha.py` — `k:buddha` (1, 4×4): Great Buddha (Kotoku-in Daibutsu) on lotus pedestal
- `pagoda.py` — `k:pagoda/red`, `k:pagoda/w` (2, 3×3): 3-tier Japanese pagoda with spire
- `torii.py` — `k:torii` (14, flex/2×1/4×1): Vermilion & stone Shinto torii gates
- `hall_shrine.py` — `k:hall/shrine`, `k:hall/temple` (12): Irimoya shrine & temple halls
- `gate.py` — `k:gate/temple` (6, 4×2): Sanmon temple gate
- `kura.py` — `k:kura` (8, 2×2): White-plaster kura storehouse
- `bell_teahouse.py` — `k:bell` (3, 2×2), `k:teahouse` (10, 3×2/2×2), `k:stage` (1, 3×3)
- `houses.py` — `k:house/old`, `k:house/garden`, `k:house/sea`, `k:house/hill`, `k:house/modern` (128)
- `shops.py` — `k:shop/bakery`, `k:shop/coffee`, `k:shop/matcha`, `k:shop/dango`, `k:shop/bento`, `k:shop/flowers` (116)
- `lighthouse.py` — `k:lighthouse` (1, 2×2) & `k:beachhouse` (16, 3×2)
- `civic.py` — `b:hospital` (1), `b:police` (1), `b:postoffice` (1), `b:firestation` (1), `b:warehouse` (4), `k:halt` (2)

### Batch 2 — Nature, Street, Shrine & Beach Props (`stack-town/models/props/`)
High-frequency props & vehicles across the whole map:
- `trees.py` — `k:tree/oak`, `k:tree/sakura`, `k:tree/maple`, `k:tree/pine`, `k:tree/cedar`, `k:tree/bamboo`, `k:tree/ginkgo`, `k:tree/willow`, `k:great` (1,454 placed + ~8,800 forest trees!)
- `foliage.py` — `k:hydra` (752), `n:flowerbed` (199), `n:bush` (116), `n:potted` (84), `k:lotus` (69)
- `shrine_props.py` — `k:toro` (72), `k:toro/red`, `k:fox` (10), `k:banner` (40)
- `street.py` — `k:lamp` (488), `p:bench` (105), `p:cafetable` (68), `p:sandwich` (28), `p:bike` (20), `p:vending` (5), `p:postbox` (3)
- `beach_harbor.py` — `k:parasol` (149), `p:deckchair` (90), `k:sail` (21), `k:fisher` (16), `z:surf-rack` (17), `p:lifeguard` (4), `p:sandcastle` (4), `p:buoy` (3)
- `vehicles.py` — `k:car/car` (153), `k:car/bus`, `z:ambulance` (1), `z:fire-engine` (2), `z:school-bus` (1)
- `park_props.py` — `z:grand-fountain` (3), `z:gazebo` (3), `p:swing` (8), `p:slide` (7), `z:picnic-table` (10), `p:tent` (7), `z:swan-boat` (4)

### Batch 3 — All 10 Live Kamakura Residents (`stack-town/models/residents/`)
4-frame animated sprite-stacked characters with distinct silhouettes, clothing, hair/ears & tails:
- `mei.py` — `r:mei` (Human baker, coral apron & chef cap)
- `biscuit.py` — `r:biscuit` (Shiba dog mail carrier, navy cap & satchel)
- `mochi.py` — `r:mochi` (Cat shop clerk, pink sweater, pointed ears & tail)
- `tom.py` — `r:tom` (Human grocer, sunny yellow apron)
- `momo.py` — `r:momo` (Red panda barista, forest green apron & ringed tail)
- `hoot.py` — `r:hoot` (Owl teacher, sky-blue cardigan, round glasses & beak)
- `ines.py` — `r:ines` (Human nurse, mint scrubs & nurse cap)
- `nibbles.py` — `r:nibbles` (Hamster student, lilac hoodie & backpack)
- `walt.py` — `r:walt` (Human fisher, teal vest & bucket hat)
- `hana.py` — `r:hana` (Rabbit gardener, long ears, lilac overalls & sun hat)
