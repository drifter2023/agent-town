# Stacked block

One Agent Town block (the cottage, café and bakery, three trees and Mei the baker) drawn with sprite stacking: every piece is a strip of flat top-down slices, so the whole block turns to any angle. It is a standalone demo and does not touch `prototype/` or `cloudflare-town/`.

Open `agent-town-stacked-block.html` in a browser. It is one self-contained file: no server and no build step.

- **Drag** to turn the block. **Scroll** or **pinch** to zoom. The ⟲ ⟳ buttons turn it 15°; **Auto-turn** spins it slowly.
- **Keys:** ← → (or A D) turn, + − zoom, P switches pitch, Home goes back to the town's own view.
- **Pitch:** *2:1 town* (squash 0.5, spacing 0.87) is the town's isometric projection: at 0° the block looks as it does in the prototype. *Steep* (squash 0.7, spacing 0.71) looks further down onto the roofs.
- Observer only: every control moves the camera. Mei walks the garden loop around the café on her own, tied to the wall clock, and faces the way she walks.

## How it is made

| File | What it does |
|---|---|
| `src/layout.json` | The block in voxels (1 tile = 22 voxels): ground size, road, sidewalk, the garden loop, where each piece stands, Mei's speed. Shared by the Python and the page. |
| `src/make_stacks.py` | Draws each piece's orthographic views as pixel art in kitcore.js colours, carves them with the sprite-stacking skill (`.claude/skills/sprite-stacking/scripts/views_to_slices.py`), and writes `stacks/` and `checks/`. |
| `src/stack-core.js` | The renderer, with no DOM: inverse-mapped slices into one 1x art-pixel buffer with a depth test, a world-fixed sun, ground shadows and one ink outline. |
| `src/app.js`, `src/page.html` | The page: decodes the strips, runs the frame loop, view controls. |
| `src/build.py` | Inlines everything into `agent-town-stacked-block.html`. |
| `stacks/` | The slice strips (`<name>.png`) and normal strips (`<name>_n.png`), ground slice on the left. |
| `checks/` | `<name>_views.png`: the views at 8x (TOP, SIDE east, FRONT, BACK, SIDE west). `<name>_check.png`: the skill's check sheet. |
| `test/render.js` | Renders the built page's data with `stack-core.js` at 10 angles in both pitches and checks draw order and heading. |
| `test/page-smoke.js` | Runs the page's inline scripts against a small fake DOM and drives every control. It is not a browser. |

Rebuild (needs Python 3 with Pillow and NumPy; the skill folder must be present):

```sh
PYTHONDONTWRITEBYTECODE=1 python3 stacked-demo/src/build.py --stacks   # redraw, recarve, rebuild the page
PYTHONDONTWRITEBYTECODE=1 python3 stacked-demo/src/build.py            # only rebuild the page from stacks/
node stacked-demo/test/render.js     # PNGs in stacked-demo/test/out (ignored by git)
node stacked-demo/test/page-smoke.js
```

### Notes on the carve

- The buildings show sides the isometric town never draws: the west gables (ivy and a flower box on the cottage, a menu board on the café, a round bread sign on the bakery) and the backs (back doors, a rain barrel, milk crates, flour sacks). The skill's carve takes one SIDE view for both ends, so `make_stacks.py` carves each building twice, once with each side view, and joins the halves.
- Hand fixes the skill asks for: the café's roof deck is dug out inside its parapet, its rim under the parapet is recoloured, and Mei's four walk frames move her legs and hands slice by slice, because a visual hull cannot carve a stride.
- Every strip is an odd number of voxels wide and deep, so it turns about a whole voxel. Even sizes put the centre on a half pixel, and rounding ties at 90° and 180° left a jagged corner in the first cottage test.
- Light comes from normals made by a 5-voxel blur, wider than the skill's `compute_normals()`. At the 2:1 pitch each slice shows up to 1.7 voxels of depth. With the narrower kernel, the voxels just inside a wall were lit as if they faced up, and the shaded walls came out speckled and striped.
