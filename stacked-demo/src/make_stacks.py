#!/usr/bin/env python3
"""Draw the orthographic views of the block's pieces and carve them into sprite-stacking strips.

Follows the sprite-stacking skill (.claude/skills/sprite-stacking), path 1c: every view is drawn
here as pixel art at native size (one voxel per pixel), then carved with the skill's own
`carve()` from scripts/views_to_slices.py and checked with its `build_preview()` contact sheet.

Two additions on top of the skill's 4-view carve, both done after it:
  * Buildings get a fifth view. The skill's carve has one SIDE view for both gable ends; here the
    block is carved twice (right side, left side) with the same silhouette and the two halves are
    joined, so the west gable can differ from the east one the town's isometric view shows.
  * Hand fixes the skill asks for: the café's flat roof (a cavity no silhouette can see) is dug out
    inside its parapet, and the resident's walk frames move the legs and hands slice by slice.

Colours come from prototype/src/kitcore.js (the BLD table, building(), nature(), figure()).

Outputs, in stacked-demo/:
  stacks/<name>.png          colour strip, ground slice on the left
  stacks/<name>_n.png        matching normal strip (for the page's light)
  stacks/stacks.json         slice sizes and counts
  checks/<name>_views.png    the views at 8x (TOP, SIDE east, FRONT, BACK, SIDE west)
  checks/<name>_check.png    the skill's check sheet (views, 8-angle sweep, 1:1 tiles, exploded)

Run with PYTHONDONTWRITEBYTECODE=1 so no __pycache__ lands in the repo.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
DEMO = HERE.parent
REPO = DEMO.parent
SKILL = REPO / ".claude" / "skills" / "sprite-stacking" / "scripts"
sys.dont_write_bytecode = True
sys.path.insert(0, str(SKILL))
from views_to_slices import build_preview, carve, thin_runs  # noqa: E402

LAYOUT = json.loads((HERE / "layout.json").read_text())


# ---------------------------------------------------------------- colours (kitcore.js)
def hx(s: str) -> tuple[int, int, int]:
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c)


def mix(a, b, t):
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))


INK = hx("#3B2F45")
WH = hx("#FFFFFF")
GLASS = hx("#BFE3F5")
GLINT = mix(GLASS, WH, 0.75)
CHIMNEY = hx("#9A6450")

COTTAGE = dict(wall=hx("#FFE6C2"), roof=hx("#EE6B5E"), door=hx("#A0603E"))
CAFE = dict(wall=hx("#FFF5E6"), roof=hx("#EDE3D2"), trim=hx("#4FAA7C"), door=hx("#4FAA7C"),
            awning=(hx("#4FAA7C"), WH))
BAKERY = dict(wall=hx("#FFD9C9"), roof=hx("#BE7C4E"), door=hx("#8E5A3A"),
              awning=(hx("#F58FAD"), WH), bread=hx("#E2A55B"))


# ---------------------------------------------------------------- pixel canvases
class Plan:
    """A top view: x to the right, y down the image, front (+y) at the bottom."""

    def __init__(self, w: int, l: int):
        self.w, self.l = w, l
        self.a = np.zeros((l, w, 4), np.uint8)

    def fill(self, x0, y0, x1, y1, c):
        x0, x1 = max(0, x0), min(self.w, x1)
        y0, y1 = max(0, y0), min(self.l, y1)
        if x1 > x0 and y1 > y0:
            self.a[y0:y1, x0:x1, :3] = c
            self.a[y0:y1, x0:x1, 3] = 255

    def paint(self, x0, y0, x1, y1, c):
        """Colour only what is already drawn (keeps the silhouette)."""
        x0, x1 = max(0, x0), min(self.w, x1)
        y0, y1 = max(0, y0), min(self.l, y1)
        if x1 > x0 and y1 > y0:
            sub = self.a[y0:y1, x0:x1]
            sub[sub[..., 3] > 0, :3] = c

    def px(self, x, y, c):
        self.paint(x, y, x + 1, y + 1, c)


class Elev(Plan):
    """An elevation (side, front or back view). Coordinates are (u, z): z = 0 is the ground row."""

    def __init__(self, w: int, h: int):
        super().__init__(w, h)
        self.h = h

    def fill(self, u0, z0, u1, z1, c):
        super().fill(u0, self.h - z1, u1, self.h - z0, c)

    def paint(self, u0, z0, u1, z1, c):
        super().paint(u0, self.h - z1, u1, self.h - z0, c)

    def px(self, u, z, c):
        self.paint(u, z, u + 1, z + 1, c)

    def get(self, u, z):
        return tuple(self.a[self.h - 1 - z, u, :3])


# 3x5 pixel font for the shop signs (rows top to bottom)
FONT = {
    "A": ["010", "101", "111", "101", "101"], "B": ["110", "101", "110", "101", "110"],
    "C": ["011", "100", "100", "100", "011"], "E": ["111", "100", "110", "100", "111"],
    "F": ["111", "100", "110", "100", "100"], "K": ["101", "101", "110", "101", "101"],
    "R": ["110", "101", "110", "101", "101"], "Y": ["101", "101", "010", "010", "010"],
}


def text(v: Elev, s: str, u0: int, z_top: int, c, accent_on: int | None = None):
    """Write `s` with its top row at z_top. accent_on = index of a letter that gets an acute accent."""
    for i, ch in enumerate(s):
        g = FONT[ch]
        for r, row in enumerate(g):
            for k, bit in enumerate(row):
                if bit == "1":
                    v.px(u0 + i * 4 + k, z_top - r, c)
        if accent_on == i:
            v.px(u0 + i * 4 + 2, z_top + 1, c)


def window(v: Elev, u0, z0, u1, z1, frame=INK, mullion=WH):
    """kitcore windowOn(): glass with an ink frame, a glint and a white centre bar."""
    v.paint(u0, z0, u1, z1, frame)
    v.paint(u0 + 1, z0 + 1, u1 - 1, z1 - 1, GLASS)
    v.paint(u0 + 1, z1 - 3, u0 + 2, z1 - 1, GLINT)
    m = (u0 + u1) // 2
    if mullion is not None and u1 - u0 >= 7:
        v.paint(m, z0 + 1, m + 1, z1 - 1, mullion)


def door(v: Elev, u0, u1, z1, col, knob=True, glass=False):
    v.paint(u0, 0, u1, z1, INK)
    v.paint(u0 + 1, 0, u1 - 1, z1 - 1, col)
    v.paint(u0 + 2, 2, u1 - 2, z1 - 3, shade(col, 0.9))
    if glass:
        v.paint(u0 + 2, z1 - 7, u1 - 2, z1 - 3, GLASS)
    if knob:
        v.px(u1 - 3, z1 // 2, hx("#F7CF5A"))


def flowerbox(v: Elev, u0, u1, z):
    """Box rows z-1..z with a row of flowers on top. Painted flat on the wall: a real ledge
    would carve along the whole wall."""
    v.paint(u0, z - 1, u1, z + 1, hx("#C9784E"))
    cols = [hx("#F58FAD"), hx("#5DAE52"), hx("#F2C14E"), hx("#5DAE52"), hx("#B07CD6")]
    for i, x in enumerate(range(u0, u1)):
        v.px(x, z + 1, cols[i % len(cols)])


# ---------------------------------------------------------------- carve helpers
def carve5(top: Plan, east: Elev, west: Elev, front: Elev, back: Elev, *, shade_amt=0.12, round_=False):
    """Carve with the skill's carve() twice (east side, west side) and join the halves.

    The two side views must share one silhouette; only their paint differs. `back` is drawn in
    top-view x (already mirrored), `east`/`west` in top-view y (0 = back, last = front)."""
    assert (east.a[..., 3] > 0).tolist() == (west.a[..., 3] > 0).tolist(), "side silhouettes differ"
    a = carve(top.a, east.a, front.a, back.a, shade=shade_amt, round_=round_)
    b = carve(top.a, west.a, front.a, back.a, shade=shade_amt, round_=round_)
    half = top.w // 2
    out = a.copy()
    out[:, :, :half] = b[:, :, :half]
    return out


def views_sheet(views: list[tuple[str, np.ndarray]], path: Path, k=8, gap=40):
    """The 4-view sheet of the skill (plus the west side), at 8x on flat white, with 1px outlines."""
    ims = []
    for _, a in views:
        o = np.zeros((a.shape[0] + 2, a.shape[1] + 2, 4), np.uint8)
        o[1:-1, 1:-1] = a
        m = o[..., 3] > 0
        p = np.pad(m, 1)
        ring = ~m & (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])
        o[ring] = (*INK, 255)
        ims.append(Image.fromarray(o, "RGBA").resize((o.shape[1] * k, o.shape[0] * k), Image.NEAREST))
    W = sum(i.width for i in ims) + gap * (len(ims) + 1)
    H = max(i.height for i in ims) + gap * 2
    sheet = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    x = gap
    for im in ims:
        sheet.paste(im, (x, gap + (H - 2 * gap - im.height)), im)
        x += im.width + gap
    sheet.convert("RGB").save(path)


# ---------------------------------------------------------------- gable buildings (cottage, bakery)
EO = 2          # eave overhang, front and back
BW = 39         # wall width (x) and depth (y) of a 2x2-tile building
RIDGE_W = 5     # flat ridge strip, so a chimney has something to stand on


class Gable:
    """Geometry shared by the gable-roof buildings. Ridge runs along x, like kitcore gableRoof()."""

    def __init__(self, WH: int, RH: int, awning: int = 0, chimney: int = 0):
        self.WH, self.RH, self.awning, self.chim = WH, RH, awning, chimney
        self.L0 = BW + 2 * EO                       # roof depth (43)
        self.L = max(self.L0, EO + BW + awning)     # stack depth
        self.W = BW
        self.ridge = WH - 1 + RH                    # z of the ridge strip
        self.H = self.ridge + 1 + chimney
        self.run = (self.L0 - RIDGE_W) // 2         # 19
        self.y0, self.y1 = EO, EO + BW              # wall span in y

    def span(self, z):
        """Roof span [lo, hi) in y at height z (z >= WH-1)."""
        t = (z - (self.WH - 1)) / self.RH
        k = round(self.run * t)
        return k, self.L0 - k

    def roof_z(self, y):
        """Height of the roof surface above row y of the plan."""
        best = self.WH - 1
        for z in range(self.WH - 1, self.ridge + 1):
            lo, hi = self.span(z)
            if lo <= y < hi:
                best = z
        return best

    def roof_row(self, z, roof):
        """Shingle colour for the roof at height z, shared by the plan and the elevations."""
        if z == self.WH - 1:
            return shade(roof, 0.72)                 # eave lip, the town's ink edge
        if z >= self.ridge - 0:
            return shade(roof, 0.86)                 # ridge cap
        return shade(roof, 0.88) if (self.ridge - z) % 3 == 0 else roof

    def side(self, wall, roof) -> Elev:
        v = Elev(self.L, self.H)
        v.fill(self.y0, 0, self.y1, self.WH - 1, wall)
        for z in range(self.WH - 1, self.ridge + 1):
            lo, hi = self.span(z)
            v.fill(lo, z, hi, z + 1, self.roof_row(z, roof))
            # gable triangle (wall) inside the roof band
            g0, g1 = max(self.y0, lo + 4), min(self.y1, hi - 4)   # 4: thinner lets the wall peek at roof edges
            if z >= self.WH and g1 > g0:
                v.paint(g0, z, g1, z + 1, wall)
        return v

    def elev(self, wall, roof) -> Elev:
        v = Elev(self.W, self.H)
        v.fill(0, 0, self.W, self.WH - 1, wall)
        for z in range(self.WH - 1, self.ridge + 1):
            v.fill(0, z, self.W, z + 1, self.roof_row(z, roof))
        return v

    def plan(self, roof) -> Plan:
        p = Plan(self.W, self.L)
        for y in range(self.L0):
            p.fill(0, y, self.W, y + 1, self.roof_row(self.roof_z(y), roof))
        return p

    def add_chimney(self, top: Plan, sides: list[Elev], front: Elev, back: Elev, x0: int):
        """5x5 brick stack on the ridge strip, no ink inside (ink made the old test lumpy)."""
        y0 = (self.L0 - RIDGE_W) // 2
        z0, z1 = self.ridge + 1, self.H
        cap = shade(CHIMNEY, 0.78)
        top.fill(x0, y0, x0 + 5, y0 + 5, cap)
        top.fill(x0 + 1, y0 + 1, x0 + 4, y0 + 4, shade(CHIMNEY, 0.6))
        top.fill(x0 + 2, y0 + 2, x0 + 3, y0 + 3, INK)
        for v in sides:
            v.fill(y0, z0, y0 + 5, z1, CHIMNEY)
            v.paint(y0, z1 - 1, y0 + 5, z1, cap)
        for v in (front, back):
            v.fill(x0, z0, x0 + 5, z1, CHIMNEY)
            v.paint(x0, z1 - 1, x0 + 5, z1, cap)
            v.paint(x0, z0 + 1, x0 + 5, z0 + 2, shade(CHIMNEY, 0.88))  # mortar line

    def add_awning(self, top: Plan, sides: list[Elev], front: Elev, cols, z0: int):
        """Striped awning over the shop front, sloping out by `awning` voxels (kitcore building())."""
        d = self.awning
        yw = self.y1                                   # first row in front of the wall
        for i, v in enumerate(sides):
            for k in range(3):                         # 3 rows, the lowest sticks out furthest
                z = z0 + 2 - k
                v.fill(yw, z, yw + d - 2 + k, z + 1, cols[0])
        stripe = 6
        for x in range(1, self.W - 1):
            c = cols[((x - 1) // stripe) % 2]
            front.paint(x, z0, x + 1, z0 + 3, c)
            top.fill(x, self.L0, x + 1, self.L, c)      # rows beyond the eave
        front.paint(1, z0, self.W - 1, z0 + 1, shade(cols[0], 0.8))  # hem


def gable_views(g: Gable, pal):
    wall, roof = pal["wall"], pal["roof"]
    east, west = g.side(wall, roof), g.side(wall, roof)
    front, back = g.elev(wall, roof), g.elev(wall, roof)
    top = g.plan(roof)
    return top, east, west, front, back


def build_cottage():
    g = Gable(WH=22, RH=13, chimney=5)
    top, east, west, front, back = gable_views(g, COTTAGE)
    wall, door_c = COTTAGE["wall"], COTTAGE["door"]
    # FRONT (+y, the face the town shows, kitcore L face): centre door, two windows
    door(front, 16, 23, 14, door_c)
    window(front, 3, 6, 10, 13)
    window(front, 29, 6, 36, 13)
    flowerbox(front, 3, 10, 4)
    flowerbox(front, 29, 36, 4)
    # EAST gable (+x, kitcore R face): one wide window (winR: 1) and an attic vent
    window(east, 12, 7, 31, 14)
    east.paint(20, 27, 23, 30, shade(wall, 0.8))
    east.px(21, 28, INK)
    # WEST gable (never shown in the town): small window, ivy at the front corner, attic vent
    window(west, 15, 7, 24, 14)
    flowerbox(west, 15, 24, 5)
    west.paint(20, 27, 23, 30, shade(wall, 0.8))
    west.px(21, 28, INK)
    ivy = [hx("#5DAE52"), hx("#4E9A47"), hx("#6CC05F")]
    rng = np.random.default_rng(7)
    for z in range(0, 18):
        reach = max(1, 7 - z // 3)
        for y in range(g.y1 - reach, g.y1):
            if rng.random() < 0.72:
                west.px(y, z, ivy[int(rng.integers(0, 3))])
    # BACK (-y, never shown): back door, a window with a flower box. Drawn in top-view x.
    door(back, 27, 33, 13, shade(door_c, 0.95))
    window(back, 6, 6, 15, 13)
    flowerbox(back, 6, 15, 4)
    back.paint(18, 3, 21, 9, hx("#7EC8E3"))                # rain barrel, painted flat
    back.paint(18, 8, 21, 9, shade(hx("#7EC8E3"), 0.75))
    g.add_chimney(top, [east, west], front, back, x0=26)
    return g, top, east, west, front, back


def build_bakery():
    g = Gable(WH=24, RH=12, awning=4)
    top, east, west, front, back = gable_views(g, BAKERY)
    wall, door_c = BAKERY["wall"], BAKERY["door"]
    # FRONT: big window with three loaves, door, awning, sign (kitcore: big, bread, sign 'BAKERY')
    window(front, 3, 3, 19, 13, mullion=None)
    for x in (5, 10, 15):
        front.paint(x - 1, 4, x + 2, 6, BAKERY["bread"])
        front.paint(x, 6, x + 1, 7, BAKERY["bread"])
        front.px(x - 1, 5, shade(BAKERY["bread"], 0.8))
    door(front, 23, 31, 14, door_c, glass=True)
    front.paint(5, 17, 34, 23, INK)
    front.paint(6, 17, 33, 22, door_c)
    text(front, "BAKERY", 8, 21, WH)
    g.add_awning(top, [east, west], front, BAKERY["awning"], z0=14)
    # EAST gable: one window and a round vent
    window(east, 13, 8, 30, 15)
    east.paint(20, 26, 23, 29, shade(wall, 0.8))
    east.px(21, 27, INK)
    # WEST gable (never shown): a round wooden sign with a loaf, and a small window
    window(west, 26, 8, 34, 15)
    for z in range(4, 17):
        for y in range(6, 21):
            if (y - 13) ** 2 + (z - 10) ** 2 <= 36:
                west.px(y, z, hx("#C9784E") if (y - 13) ** 2 + (z - 10) ** 2 > 22 else hx("#F3E2B3"))
    west.paint(10, 9, 17, 12, BAKERY["bread"])
    west.paint(11, 12, 16, 13, BAKERY["bread"])
    west.paint(11, 10, 12, 11, shade(BAKERY["bread"], 0.8))
    west.paint(14, 10, 15, 11, shade(BAKERY["bread"], 0.8))
    # BACK (never shown): delivery door, a window, flour sacks painted flat
    door(back, 6, 14, 14, shade(door_c, 0.95))
    window(back, 24, 7, 33, 14)
    for x in (16, 20):
        back.paint(x, 0, x + 3, 5, hx("#F3E9D8"))
        back.paint(x, 4, x + 3, 5, hx("#D9C39A"))
    return g, top, east, west, front, back


# ---------------------------------------------------------------- café (flat roof with parapet)
def build_cafe():
    W, D, WH, PH, AW = BW, BW, 25, 3, 4
    L, H = D + AW, WH + PH
    wall, trim, roof = CAFE["wall"], CAFE["trim"], CAFE["roof"]

    def elev():
        v = Elev(W, H)
        v.fill(0, 0, W, WH, wall)
        v.fill(0, WH, W, H, trim)
        v.paint(0, H - 1, W, H, shade(trim, 1.12))
        v.paint(0, WH, W, WH + 1, shade(trim, 0.8))
        return v

    def side():
        v = Elev(L, H)
        v.fill(0, 0, D, WH, wall)
        v.fill(0, WH, D, H, trim)
        v.paint(0, H - 1, D, H, shade(trim, 1.12))
        v.paint(0, WH, D, WH + 1, shade(trim, 0.8))
        return v

    front, back, east, west = elev(), elev(), side(), side()
    top = Plan(W, L)
    top.fill(0, 0, W, D, shade(trim, 1.12))
    top.fill(2, 2, W - 2, D - 2, roof)
    # roof skylight and drain, painted (the roof itself is dug out below)
    top.paint(8, 9, 17, 16, GLASS)
    top.paint(8, 9, 17, 10, shade(GLASS, 0.8))
    top.paint(9, 10, 10, 13, GLINT)
    top.paint(30, 30, 33, 33, shade(roof, 0.8))
    # FRONT: big window, glass door, awning, sign 'CAFÉ' (kitcore: big, awning, sign, winR 1)
    window(front, 3, 3, 19, 14, mullion=None)
    front.paint(5, 4, 17, 5, shade(hx("#8A5A3A"), 1.0))      # a counter seen through the glass
    front.px(7, 5, WH)
    front.px(12, 5, WH)
    door(front, 23, 32, 15, CAFE["door"], glass=True)
    front.paint(6, 18, 33, 25, INK)
    front.paint(7, 18, 32, 24, trim)
    text(front, "CAFE", 12, 23, WH, accent_on=3)
    # awning, sloping out in front of the wall
    for v in (east, west):
        for k in range(3):
            z = 17 - k
            v.fill(D, z, D + 2 + k, z + 1, CAFE["awning"][0])
    for x in range(1, W - 1):
        c = CAFE["awning"][((x - 1) // 6) % 2]
        front.paint(x, 15, x + 1, 18, c)
        top.fill(x, D, x + 1, L, c)
    front.paint(1, 15, W - 1, 16, shade(CAFE["awning"][0], 0.8))
    # EAST (kitcore R face): one window
    window(east, 10, 8, 29, 16)
    # WEST (never shown): a chalk menu board with a cup, and a small window
    west.paint(5, 6, 18, 18, INK)
    west.paint(6, 7, 17, 17, hx("#2F4A3A"))
    for z in (14, 12, 10):
        west.paint(8, z, 15, z + 1, hx("#DCE8DD"))
    west.paint(9, 8, 13, 9, hx("#F2C14E"))
    window(west, 24, 8, 33, 16)
    # BACK (never shown): staff door, small window, a vent and crates of milk
    door(back, 26, 33, 15, hx("#8E96A6"))
    window(back, 6, 8, 15, 15)
    back.paint(17, 19, 22, 23, shade(wall, 0.78))
    for z in (20, 22):
        back.paint(17, z, 22, z + 1, shade(wall, 0.6))
    for x, col in ((7, hx("#7EC8E3")), (11, hx("#F28BB0"))):
        back.paint(x, 0, x + 4, 4, col)
        back.paint(x, 3, x + 4, 4, shade(col, 0.75))
    # the slicer carves in back-view x; the back view above was drawn in top-view x already
    return dict(W=W, L=L, H=H, WH=WH, D=D), top, east, west, front, back


# ---------------------------------------------------------------- trees (kitcore nature())
def build_tree(kind: str):
    if kind == "tree-pine":
        W, H = 17, 33
        c = (W - 1) / 2
        lo, hi = hx("#46A064"), hx("#3E8E58")
        trunk = hx("#8A5A3A")
        side = Elev(W, H)
        side.fill(7, 0, 10, 8, trunk)
        for z in range(6, 23):                   # lower tier
            hw = 8.4 * (22 - z) / 16 + 0.6
            side.fill(round(c - hw), z, round(c + hw) + 1, z + 1, lo)
        for z in range(17, 33):                  # upper tier
            hw = 6.0 * (32 - z) / 15 + 0.6
            side.fill(round(c - hw), z, round(c + hw) + 1, z + 1, hi)
        for z in range(17, 33, 1):
            hw = 6.0 * (32 - z) / 15 + 0.6
            side.paint(round(c - hw), z, round(c - hw) + 1, z + 1, mix(hi, WH, 0.18))
        side.paint(0, 6, W, 7, shade(lo, 0.82))
        side.paint(0, 17, W, 18, shade(hi, 0.82))
        top = Plan(W, W)
        for y in range(W):
            for x in range(W):
                r = math.hypot(x - c, y - c)
                if r <= 8.6:
                    top.fill(x, y, x + 1, y + 1, hi if r <= 6.2 else lo)
        top.px(int(c), int(c), mix(hi, WH, 0.2))
        return top, side
    # round puff trees: two lower puffs and a big top puff
    if kind == "tree-blossom":
        lo, hi, dots = hx("#F7A8C4"), hx("#FBC0D5"), WH
    else:
        lo, hi, dots = hx("#5DAE52"), hx("#6CC05F"), None
    W, H = 19, 29
    c = (W - 1) / 2
    side = Elev(W, H)
    side.fill(8, 0, 11, 13, hx("#8A5A3A"))
    puffs = [(4.6, 14.0, 5.2, lo), (13.4, 14.0, 5.2, lo), (9.0, 20.6, 7.6, hi)]
    for px_, pz, r, col in puffs:
        for z in range(H):
            for x in range(W):
                if (x - px_) ** 2 + (z - pz) ** 2 <= r * r:
                    side.fill(x, z, x + 1, z + 1, col)
    # a darker seam where the top puff meets the lower ones, and a highlight (kitcore puff())
    for z in range(H):
        for x in range(W):
            d = math.hypot(x - 9.0, z - 20.6)
            if 7.6 - 1.0 < d <= 7.6 and z < 20 and side.a[H - 1 - z, x, 3]:
                side.px(x, z, shade(lo, 0.82))
            if math.hypot(x - 6.3, z - 23.3) <= 1.7:
                side.px(x, z, mix(hi, WH, 0.35))
    if dots:
        for x, z in ((5, 16), (12, 22), (8, 18), (14, 13)):
            side.px(x, z, dots)
    top = Plan(W, W)
    for y in range(W):
        for x in range(W):
            r = math.hypot(x - c, y - c)
            if r <= 9.4:
                top.fill(x, y, x + 1, y + 1, hi if r <= 7.0 else lo)
    for x, y in ((6, 6), (7, 6), (6, 7)):
        top.px(x, y, mix(hi, WH, 0.35))
    if dots:
        for x, y in ((12, 5), (5, 12), (13, 13), (9, 3)):
            top.px(x, y, dots)
    return top, side


# ---------------------------------------------------------------- the resident: Mei (kitcore figure())
MEI = dict(skin=hx("#F2C9A5"), hair=hx("#2E2633"), top=WH, apron=hx("#F2836B"),
           pants=hx("#55607A"), shoe=hx("#3B2F45"))


def build_mei():
    """Mei the baker: Warm skin, black bun, white top, coral apron (game1.js / kitcore OFT 'Apron')."""
    W, L, H = 11, 7, 23
    s = MEI
    blush = mix(s["skin"], hx("#F2788C"), 0.45)
    head = []                                   # (z, half-width in x, half-depth in y)
    for z in range(12, 21):
        t = (z - 16.0) / 4.6
        k = math.sqrt(max(0.0, 1 - t * t))
        head.append((z, 0.5 + 4.6 * k, 0.5 + 3.3 * k))

    front, back = Elev(W, H), Elev(W, H)
    for v in (front, back):
        v.fill(2, 0, 5, 1, s["shoe"]); v.fill(6, 0, 9, 1, s["shoe"])
        v.fill(3, 1, 5, 5, s["pants"]); v.fill(6, 1, 8, 5, s["pants"])
        v.fill(2, 5, 9, 12, s["top"])
        v.fill(0, 8, 2, 12, s["top"]); v.fill(9, 8, 11, 12, s["top"])     # sleeves
        v.fill(0, 6, 2, 8, s["skin"]); v.fill(9, 6, 11, 8, s["skin"])     # hands
        for z, hw, _ in head:
            v.fill(round(5 - hw + 0.5), z, round(5 + hw + 0.5), z + 1, s["skin"])
        v.fill(4, 21, 7, 23, s["hair"])                                    # bun
    # front: hair cap, eyes, blush, mouth, apron
    for z, hw, _ in head:
        if z >= 18:
            front.paint(0, z, W, z + 1, s["hair"])
    front.paint(1, 16, 2, 18, s["hair"]); front.paint(9, 16, 10, 18, s["hair"])
    front.paint(3, 17, 8, 18, s["hair"])                                   # fringe
    front.px(3, 15, INK); front.px(7, 15, INK)
    front.px(3, 16, INK); front.px(7, 16, INK)
    front.px(2, 14, blush); front.px(8, 14, blush)
    front.px(5, 13, hx("#C9605A"))
    front.paint(3, 5, 8, 11, s["apron"])
    front.paint(3, 10, 8, 11, shade(s["apron"], 0.86))
    front.paint(4, 7, 7, 9, shade(s["apron"], 0.9))                        # pocket
    # back: all hair, apron bow and ties
    for z, hw, _ in head:
        back.paint(0, z, W, z + 1, s["hair"])
    back.paint(2, 8, 9, 9, s["apron"])
    back.paint(4, 7, 7, 10, s["apron"])
    back.px(5, 8, shade(s["apron"], 0.8))

    side = Elev(L, H)                                                     # y: 0 back .. 6 front
    side.fill(1, 0, 6, 1, s["shoe"])
    side.fill(2, 1, 5, 5, s["pants"])
    side.fill(1, 5, 6, 12, s["top"])
    side.paint(2, 8, 5, 12, s["top"])
    side.paint(2, 6, 5, 8, s["skin"])
    side.paint(5, 5, 6, 11, s["apron"])                                   # apron edge at the front
    for z, _, hd in head:
        side.fill(round(3 - hd + 0.5), z, round(3 + hd + 0.5), z + 1, s["skin"])
    side.fill(2, 21, 5, 23, s["hair"])
    for z, _, hd in head:
        side.paint(0, z, 3, z + 1, s["hair"])
        if z >= 18:
            side.paint(0, z, L, z + 1, s["hair"])
    side.px(3, 15, s["skin"]); side.px(3, 16, shade(s["skin"], 0.85))      # ear
    side.px(5, 15, INK); side.px(5, 16, INK)
    side.px(5, 14, blush)

    top = Plan(W, L)
    top.fill(0, 2, 2, 5, s["top"]); top.fill(9, 2, 11, 5, s["top"])       # shoulders
    for y in range(L):
        for x in range(W):
            if ((x - 5) / 4.9) ** 2 + ((y - 3) / 3.5) ** 2 <= 1:
                top.fill(x, y, x + 1, y + 1, s["hair"])
    top.paint(4, 2, 7, 5, mix(s["hair"], WH, 0.12))                       # bun
    top.paint(1, 5, 10, 7, s["hair"])
    return top, side, front, back


def walk_frames(vol: np.ndarray) -> list[np.ndarray]:
    """Four walk frames from the carved standing pose: stride, pass, other stride, pass.

    The visual hull cannot carve a stride (both legs would appear at both positions), so the
    legs and hands are moved by hand, slice by slice, as the skill's gate step 4 says."""
    frames = []
    for s in (1, 0, -1, 0):
        v = vol.copy()
        for z in range(0, 3):                   # feet and shins swing, knees stay put
            for (x0, x1, d) in ((1, 5, s), (6, 10, -s)):
                part = vol[z, :, x0:x1].copy()
                v[z, :, x0:x1] = 0
                v[z, :, x0:x1] = np.roll(part, d, axis=0)
        for z in range(6, 8):                   # hands swing against the legs
            for (x0, x1, d) in ((0, 2, -s), (9, 11, s)):
                part = vol[z, :, x0:x1].copy()
                v[z, :, x0:x1] = np.roll(part, d, axis=0)
        frames.append(v)
    return frames


# ---------------------------------------------------------------- ground slab
def build_ground():
    G = LAYOUT["ground"]
    W, L, slab = G["w"], G["l"], G["slab"]
    grass, tuft = hx("#A3DA7E"), hx("#7CBF5A")
    path, pebble = hx("#E9D7B4"), hx("#D9C39A")
    walk, joint, curb = hx("#ECE4D6"), mix(hx("#ECE4D6"), INK, 0.18), hx("#CFC8BB")
    road, dash = hx("#6E7484"), hx("#FFF4C2")
    top = np.zeros((L, W, 3), np.uint8)
    top[:] = grass
    yy, xx = np.mgrid[0:L, 0:W]
    # garden path loop (rounded rectangle, same numbers the page walks)
    lp = LAYOUT["loop"]
    cx, cy = (lp["x0"] + lp["x1"]) / 2, (lp["y0"] + lp["y1"]) / 2
    hx_, hy_ = (lp["x1"] - lp["x0"]) / 2, (lp["y1"] - lp["y0"]) / 2
    r = lp["r"]
    qx = np.abs(xx - cx) - (hx_ - r)
    qy = np.abs(yy - cy) - (hy_ - r)
    sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    on_loop = np.abs(sd) <= lp["width"] / 2
    top[on_loop] = path
    for dp in LAYOUT["doorPaths"]:
        top[dp["y0"]:dp["y1"], dp["x0"]:dp["x1"]] = path
    # sidewalk with joints every half tile, curb, road with a dashed centre line
    sw = LAYOUT["sidewalk"]
    top[sw["y0"]:sw["y1"]] = walk
    for x in range(0, W, 11):
        top[sw["y0"]:sw["y1"], x] = joint
    top[(sw["y0"] + sw["y1"]) // 2, :] = joint
    top[sw["y1"]] = curb
    rd = LAYOUT["road"]
    top[rd["y0"]:rd["y1"]] = road
    top[rd["y1"]] = curb
    d = rd["dash"]
    for x in range(2, W, 2 * d):
        top[rd["dashY"]:rd["dashY"] + 2, x:x + d] = dash
    # pebbles on the path, grass tufts and a few flowers on the lawn (deterministic)
    rng = np.random.default_rng(22)
    is_grass = np.all(top == grass, axis=-1)
    is_path = np.all(top == path, axis=-1)
    for _ in range(140):
        x, y = int(rng.integers(1, W - 2)), int(rng.integers(1, L - 2))
        if is_path[y, x] and is_path[y, x + 1]:
            top[y, x:x + 2] = pebble
    flowers = [hx("#FFFFFF"), hx("#F2C14E"), hx("#F58FAD")]
    for i in range(LAYOUT["lawnTufts"]):
        x, y = int(rng.integers(1, W - 3)), int(rng.integers(2, L - 2))
        if is_grass[y - 1:y + 1, x:x + 3].all():
            if i % 9 == 0:
                top[y, x + 1] = flowers[i % 3]
            else:
                top[y, x] = tuft
                top[y - 1, x] = tuft
                top[y, x + 2] = tuft
    n = slab + 1
    vol = np.zeros((n, L, W, 4), np.uint8)
    vol[..., 3] = 255
    soil, soil2 = hx("#B98A5A"), hx("#A9804F")
    for z in range(slab - 1):
        vol[z, ..., :3] = soil2 if z % 2 == 0 else soil
    rng2 = np.random.default_rng(5)
    stones = rng2.random((slab - 1, L, W)) < 0.04
    vol[:slab - 1][stones, :3] = hx("#CFA470")
    vol[slab - 1, ..., :3] = top          # two slices of turf, road and paving at the edge
    vol[slab, ..., :3] = top
    return vol


def _blur(a: np.ndarray, axis: int, k: np.ndarray) -> np.ndarray:
    r = len(k) // 2
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r, r)
    p = np.pad(a, pad)
    out = np.zeros_like(a)
    for i, w in enumerate(k):
        out += w * np.take(p, range(i, i + a.shape[axis]), axis=axis)
    return out


def deep_normals(vol: np.ndarray) -> np.ndarray:
    """Outward normals packed like the skill's compute_normals(), but from a wider blur.

    compute_normals() uses a 3-voxel kernel, so a voxel one step inside a wall has no gradient and
    falls back to 'up'. A renderer samples each slice up to spacing/squash voxels deep (1.7 at the
    town's 2:1 pitch), so those voxels show on walls and their 'up' light speckles and stripes the
    shaded sides. A 5-voxel blur across the slice keeps the wall's normal two voxels deep."""
    occ = (vol[..., 3] > 0).astype(np.float32)
    k5, k3 = np.array([1, 2, 3, 2, 1], np.float32), np.array([1, 2, 1], np.float32)
    b = _blur(_blur(_blur(occ, 2, k5), 1, k5), 0, k3)
    p = np.pad(b, 1, mode="constant")
    nz = p[:-2, 1:-1, 1:-1] - p[2:, 1:-1, 1:-1]
    ny = p[1:-1, :-2, 1:-1] - p[1:-1, 2:, 1:-1]
    nx = p[1:-1, 1:-1, :-2] - p[1:-1, 1:-1, 2:]
    mag = np.sqrt(nx * nx + ny * ny + nz * nz)
    flat = mag < 1e-3
    nz = np.where(flat, 1.0, nz)
    mag = np.where(flat, 1.0, mag)
    out = np.zeros_like(vol)
    solid = vol[..., 3] > 0
    for i, n in enumerate((nx / mag, ny / mag, nz / mag)):
        out[solid, i] = np.clip(np.round((n[solid] * 0.5 + 0.5) * 255), 0, 255).astype(np.uint8)
    out[solid, 3] = 255
    return out


# ---------------------------------------------------------------- write out
def save_strip(name: str, vol: np.ndarray, meta: dict, outdir: Path, frames: int = 1):
    """vol: [z, y, x, 4] or list of such for animation frames (strips laid end to end)."""
    vols = vol if isinstance(vol, list) else [vol]
    n, l, w = vols[0].shape[:3]
    assert w % 2 == 1 and l % 2 == 1, f"{name}: slices must be odd-sized to turn about a voxel ({w}x{l})"
    strip = np.concatenate([np.concatenate(list(v), axis=1) for v in vols], axis=1)
    nstrip = np.concatenate([np.concatenate(list(deep_normals(v)), axis=1) for v in vols], axis=1)
    Image.fromarray(strip).save(outdir / f"{name}.png", optimize=True)
    Image.fromarray(nstrip).save(outdir / f"{name}_n.png", optimize=True)
    meta[name] = dict(w=int(w), l=int(l), n=int(n), frames=len(vols))
    for z0, z1 in thin_runs(vols[0]):
        print(f"  warning {name}: slices {z0}-{z1} hold a 1px-thin part")
    print(f"  {name}: {len(vols)} x {n} slices of {w} x {l}")


def main():
    out = DEMO / "stacks"
    checks = DEMO / "checks"
    out.mkdir(exist_ok=True)
    checks.mkdir(exist_ok=True)
    meta: dict = {}

    def finish(name, vol, top, east, front, back, west=None, frames=None):
        views = [top.a, east.a[:, ::-1], front.a, back.a[:, ::-1]]
        labelled = [("TOP", top.a), ("SIDE east", east.a[:, ::-1]), ("FRONT", front.a),
                    ("BACK", back.a[:, ::-1])]
        if west is not None:
            labelled.append(("SIDE west", west.a))
        views_sheet(labelled, checks / f"{name}_views.png")
        build_preview(vol, views, checks / f"{name}_check.png")
        save_strip(name, frames if frames else vol, meta, out)

    g, top, east, west, front, back = build_cottage()
    finish("cottage", carve5(top, east, west, front, back), top, east, front, back, west)

    g, top, east, west, front, back = build_bakery()
    finish("bakery", carve5(top, east, west, front, back), top, east, front, back, west)

    info, top, east, west, front, back = build_cafe()
    vol = carve5(top, east, west, front, back)
    vol[info["WH"]:info["H"], 2:info["D"] - 2, 2:info["W"] - 2] = 0      # dig out the roof deck
    deck = vol[info["WH"] - 1, 2:info["D"] - 2, 2:info["W"] - 2]
    deck[..., :3] = top.a[2:info["D"] - 2, 2:info["W"] - 2, :3]          # deck shows the plan
    # The deck slice's rim sits under the parapet. A stack shows a sliver of every slice's edge below
    # the slice above, so seen across the roof that rim peeked out in the front wall's colours (the
    # sign's ink row). Give it the parapet's colour.
    rim = vol[info["WH"] - 1, :info["D"]].copy()
    inner = np.zeros(rim.shape[:2], bool)
    inner[2:info["D"] - 2, 2:info["W"] - 2] = True
    sel = (rim[..., 3] > 0) & ~inner
    rim[sel, :3] = vol[info["WH"], :info["D"]][sel, :3]
    vol[info["WH"] - 1, :info["D"]] = rim
    finish("cafe", vol, top, east, front, back, west)

    for kind in ("tree-round", "tree-blossom", "tree-pine"):
        top, side = build_tree(kind)
        vol = carve(top.a, side.a, side.a, side.a, shade=0.1, round_=True)
        finish(kind, vol, top, side, side, side)

    top, side, front, back = build_mei()
    vol = carve(top.a, side.a, front.a, back.a, shade=0.0, round_=True)   # symmetric: back as drawn
    frames = walk_frames(vol)
    finish("mei", frames[0], top, side, front, back, frames=frames)
    for i, f in enumerate(frames):
        Image.fromarray(np.concatenate(list(f), axis=1)).save(checks / f"mei_frame{i}.png")

    ground = build_ground()
    save_strip("ground", ground, meta, out)

    (out / "stacks.json").write_text(json.dumps(meta, indent=1) + "\n")


if __name__ == "__main__":
    main()
