"""Kamakura Coastal Landmarks & Civic Buildings.

Exports:
  - k:lighthouse@2x2   (31x31, boxShadow=False, round_=True)
  - k:beachhouse@3x2   (45x31)
  - k:halt@3x2         (45x31) — Enoden wooden halt station
  - b:hospital@3x2     (45x31) — White clinic with bold red cross
  - b:police@2x2       (31x31) — Japanese Koban police box
  - b:postoffice@2x2   (31x31) — Post office with bold postal mark
  - b:firestation@3x2  (45x31) — Fire station with twin bays & watch tower
  - b:warehouse@3x2    (45x31) — Harbor corrugated warehouse
"""
from __future__ import annotations

import numpy as np

from _lib import (
    Elev, Plan, GLASS, GLINT, GOLD, INK, PLASTER, SLATE, STONE, STONED,
    TIMBER, VERM, VERMD, WHITE,
    carve4, carve5, door, hx, mix, shade, window,
)


def _composite(base: np.ndarray, over: np.ndarray) -> np.ndarray:
    out = base.copy()
    m = over[..., 3] > 0
    out[m] = over[m]
    return out


# ---------------------------------------------------------------- 1. Red-and-White Coastal Lighthouse (2x2)
def make_lighthouse():
    W, L, H = 31, 31, 54
    cx, cy = W // 2, L // 2

    stone_l = hx("#DED9CE")
    white_s = hx("#E4E8EE")
    lantern_glow = hx("#FFE89A")
    lantern_hi = hx("#FFF8D6")
    rail_c = hx("#3E4454")
    door_c = hx("#3D4F7A")

    top = Plan(W, L)
    # Concentric circular discs in TOP view (round_=True lathes every slice cleanly!)
    top.disc(cx, cy, 11.5, 11.5, STONE)          # circular stone plinth
    top.disc(cx, cy, 8.2, 8.2, rail_c)           # gallery balcony deck
    top.disc(cx, cy, 7.0, 7.0, VERM)             # red dome roof
    top.disc(cx, cy, 2.5, 2.5, GOLD)             # golden finial

    def lh_elev(is_front: bool) -> Elev:
        v = Elev(W, H)
        # Circular stepped stone base z=0..6
        v.fill(cx - 11, 0, cx + 12, 4, STONE)
        v.paint(cx - 11, 0, cx + 12, 1, STONED)
        v.fill(cx - 9, 4, cx + 10, 6, stone_l)
        # Tapered cylindrical lighthouse shaft z=6..38 (red & white bands!)
        for z in range(6, 38):
            t = (z - 6) / 31.0
            hw = max(4, round(7.4 - 2.4 * t))
            is_red = (15 <= z < 23) or (30 <= z < 36)
            col = VERM if is_red else WHITE
            sh = VERMD if is_red else white_s
            v.fill(cx - hw, z, cx + hw + 1, z + 1, col)
            v.paint(cx + hw - 1, z, cx + hw + 1, z + 1, sh)
        if is_front:
            # Dark navy entrance door at base of tower
            v.paint(cx - 2, 6, cx + 3, 13, INK)
            v.paint(cx - 1, 6, cx + 2, 12, door_c)
            # Small porthole windows on shaft
            for pz in (18, 26):
                v.paint(cx - 1, pz, cx + 2, pz + 3, rail_c)
                v.px(cx, pz + 1, GLASS)
        else:
            v.paint(cx - 1, 22, cx + 2, 25, rail_c)
            v.px(cx, 23, GLASS)

        # Cantilevered circular gallery balcony z=38..41
        v.fill(cx - 7, 38, cx + 8, 40, rail_c)
        v.paint(cx - 7, 39, cx + 8, 40, stone_l)
        v.fill(cx - 7, 40, cx + 8, 41, rail_c)

        # Glowing golden lantern room z=41..47
        v.fill(cx - 4, 41, cx + 5, 47, lantern_glow)
        v.paint(cx - 2, 42, cx + 3, 46, lantern_hi)
        # Vertical dark lantern mullions
        v.paint(cx - 4, 41, cx - 3, 47, rail_c)
        v.paint(cx + 4, 41, cx + 5, 47, rail_c)
        v.paint(cx, 41, cx + 1, 47, rail_c)

        # Conical vermilion dome roof z=47..52 + golden finial z=52..54
        for dz in range(5):
            hw = max(1, 5 - dz)
            v.fill(cx - hw, 47 + dz, cx + hw + 1, 48 + dz, VERM if dz < 4 else VERMD)
        v.fill(cx - 1, 52, cx + 2, H, GOLD)
        return v

    front = lh_elev(True)
    back = lh_elev(False)
    side = lh_elev(False)

    slices = carve4(top, side, front, back, round_=True)
    return {
        "id": "k:lighthouse@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


# ---------------------------------------------------------------- 2. Yuigahama Beach House (3x2)
def make_beachhouse():
    W, L, H = 45, 31, 28
    cx, cy = W // 2, L // 2

    deck_c = hx("#C99A66")
    deck_d = hx("#A67A4A")
    deck_hi = hx("#DFB684")
    wall_c = WHITE
    teal = hx("#4FA9B8")
    coral = hx("#F2836B")
    sun = hx("#F7CF5A")
    post_c = hx("#A67448")

    # ---- Part 1: Open wooden deck + back beach-bar cabin + colourful striped sloped roof
    top = Plan(W, L)
    # Paint colourful coastal striped roof (teal / white / coral / white) across full deck+cabin
    for x in range(1, W - 1):
        stripe = ((x - 1) // 4) % 4
        c = [teal, WHITE, coral, WHITE][stripe]
        top.fill(x, 1, x + 1, L - 1, c)
    top.paint(1, 1, W - 1, 2, shade(teal, 0.72))
    top.paint(1, L - 2, W - 1, L - 1, shade(coral, 0.78))
    # Deck planks along very edges if needed
    top.fill(0, 0, W, L, deck_hi)
    # Re-apply striped roof cleanly on TOP (x=1..W-1, y=1..L-1)
    for x in range(1, W - 1):
        stripe = ((x - 1) // 4) % 4
        c = [teal, WHITE, coral, WHITE][stripe]
        top.fill(x, 1, x + 1, L - 1, c)
    top.paint(1, cy, W - 1, cy + 1, shade(teal, 0.72))

    # Carve cabin + deck + striped roof (cabin occupies y=3..17, open front deck y=17..28)
    c_side = Elev(L, H)
    c_front = Elev(W, H)
    c_back = Elev(W, H)

    # Raised wooden deck z=0..4 across full footprint
    c_side.fill(2, 0, L - 2, 4, deck_c)
    c_side.paint(2, 0, L - 2, 1, deck_d)
    c_side.paint(2, 3, L - 2, 4, deck_hi)
    for v in (c_front, c_back):
        v.fill(2, 0, W - 2, 4, deck_c)
        v.paint(2, 0, W - 2, 1, deck_d)
        v.paint(2, 3, W - 2, 4, deck_hi)

    # Back beach-bar cabin z=4..17 (y=3..17 in side, x=3..42 in front/back)
    c_side.fill(3, 4, 17, 17, wall_c)
    c_side.paint(3, 4, 5, 17, teal)
    c_side.paint(15, 4, 17, 17, teal)
    window(c_side, 7, 8, 13, 14)

    for v, is_f in ((c_front, True), (c_back, False)):
        v.fill(3, 4, W - 3, 17, wall_c)
        if is_f:
            # Open beach bar serving counter with surfboard-blue trim & sunny awning header
            v.paint(6, 4, W - 14, 9, deck_c)
            v.paint(6, 8, W - 14, 9, sun)
            v.paint(6, 9, W - 14, 15, hx("#3E5468"))
            # Colourful beach drinks / mugs on counter
            for i, gx in enumerate(range(8, W - 16, 5)):
                v.paint(gx, 9, gx + 2, 11, [coral, sun, teal, WHITE][i % 4])
            door(v, W - 12, W - 5, 15, teal, z0=4)
        else:
            window(v, 7, 8, 17, 14)
            window(v, W - 17, 8, W - 7, 14)

    # Colourful striped pitched roof z=17..27 spanning full deck+cabin (y=1..30)
    z_roof, rh = 17, 10
    for dz in range(rh):
        t = dz / max(1, rh - 1)
        ins = round((L // 2 - 2) * t)
        c_side.fill(1 + ins, z_roof + dz, L - 1 - ins, z_roof + dz + 1, teal if dz % 2 == 0 else WHITE)
        for x in range(1, W - 1):
            stripe = ((x - 1) // 4) % 4
            sc = [teal, WHITE, coral, WHITE][stripe]
            if dz == 0:
                sc = shade(sc, 0.78)
            c_front.fill(x, z_roof + dz, x + 1, z_roof + dz + 1, sc)
            c_back.fill(x, z_roof + dz, x + 1, z_roof + dz + 1, sc)

    cabin_slices = carve4(top, c_side, c_front, c_back, round_=False)

    # ---- Part 2: 3 open wooden porch posts at front edge of deck (y=25..28, z=4..17) — zero solid wall!
    p_top = Plan(W, L)
    p_side = Elev(L, H)
    p_front = Elev(W, H)
    p_top.fill(4, 25, W - 4, 28, post_c)
    p_side.fill(25, 4, 28, 17, post_c)
    for px in (4, cx - 1, W - 7):
        p_front.fill(px, 4, px + 3, 17, post_c)
    post_slices = carve4(p_top, p_side, p_front, p_front, round_=False)

    slices = _composite(cabin_slices, post_slices)
    v_side = _composite(c_side.a, p_side.a)
    return {
        "id": "k:beachhouse@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", v_side), ("FRONT", c_front.a), ("BACK", c_back.a)],
    }


# ---------------------------------------------------------------- 3. Enoden Wooden Halt Station (3x2)
def make_halt():
    W, L, H = 45, 31, 29
    cx, cy = W // 2, L // 2

    enoden_g = hx("#428A5B")
    enoden_y = hx("#F7E9B8")
    wood_c = hx("#C49664")
    wood_d = hx("#8E6440")
    plaster = hx("#F4EFE4")
    roof_c = hx("#4E6B8A")
    roof_d = shade(roof_c, 0.72)
    roof_rib = shade(roof_c, 0.88)
    roof_hi = mix(roof_c, WHITE, 0.16)

    wh, rh = 18, 10
    ridge_w = 3
    run = (L - ridge_w) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        k = round(run * (t ** 0.9))
        return k, L - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return roof_rib if dz % 3 == 0 else roof_c

    top = Plan(W, L)
    for dz in range(rh):
        lo, hi = rspan(dz)
        top.fill(0, lo, W, hi, rcol(dz))
    top.paint(1, cy, W - 1, cy + 1, roof_d)

    mx, my = 2, 4

    def make_side() -> Elev:
        v = Elev(L, H)
        # Raised stone station platform + yellow safety line z=0..4
        v.fill(my - 2, 0, L - my + 2, 4, STONE)
        v.paint(my - 2, 3, L - my + 2, 4, GOLD)
        # Wooden lower wainscot + cream upper wall z=4..18
        v.fill(my, 4, L - my, 10, wood_c)
        v.fill(my, 10, L - my, wh, plaster)
        v.paint(my, 10, L - my, 12, enoden_g)
        v.paint(my, 4, my + 2, wh, wood_d)
        v.paint(L - my - 2, 4, L - my, wh, wood_d)
        window(v, cy - 4, 8, cy + 5, 15, frame=wood_d)
        for dz in range(rh):
            lo, hi = rspan(dz)
            v.fill(lo, wh + dz, hi, wh + dz + 1, rcol(dz))
            g0, g1 = max(my, lo + 3), min(L - my, hi - 3)
            if dz >= 1 and g1 > g0:
                v.paint(g0, wh + dz, g1, wh + dz + 1, plaster)
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx - 1, 0, W - mx + 1, 4, STONE)
        v.paint(mx - 1, 3, W - mx + 1, 4, GOLD)
        v.fill(mx, 4, W - mx, 10, wood_c)
        v.fill(mx, 10, W - mx, wh, plaster)
        v.paint(mx, 4, mx + 2, wh, wood_d)
        v.paint(W - mx - 2, 4, W - mx, wh, wood_d)
        # Iconic Enoden green & cream station fascia band
        v.paint(mx + 2, wh - 4, W - mx - 2, wh - 1, enoden_g)
        v.paint(cx - 7, wh - 3, cx + 8, wh - 2, enoden_y)
        if is_front:
            # Open wooden wicket gate & ticket booth window
            door(v, cx - 4, cx + 5, 13, wood_d, z0=4)
            v.paint(cx - 3, 5, cx + 4, 12, hx("#3E3846"))
            window(v, mx + 4, 7, cx - 6, 13, frame=wood_d)
            window(v, cx + 7, 7, W - mx - 4, 13, frame=wood_d)
        else:
            window(v, mx + 5, 7, cx - 3, 13, frame=wood_d)
            window(v, cx + 4, 7, W - mx - 5, 13, frame=wood_d)
        for dz in range(rh):
            v.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "k:halt@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


# ---------------------------------------------------------------- 4. Hospital (3x2)
def make_hospital():
    W, L, H = 45, 31, 34
    cx, cy = W // 2, L // 2

    wall_c = hx("#F7FAFC")
    trim_c = hx("#CBD8E4")
    roof_c = hx("#DCE4EC")
    pent_c = hx("#E8EFF5")
    red_c = VERM

    mx, my = 2, 3
    wh = 28

    top = Plan(W, L)
    top.fill(mx, my, W - mx, L - my, trim_c)
    top.paint(mx + 2, my + 2, W - mx - 2, L - my - 2, roof_c)
    # Bold red cross on rooftop helipad / clinic roof
    top.paint(cx - 5, cy - 1, cx + 6, cy + 2, red_c)
    top.paint(cx - 1, cy - 5, cx + 2, cy + 6, red_c)
    # Small rooftop stairwell penthouse on back-left
    top.paint(mx + 4, my + 4, mx + 12, my + 10, pent_c)

    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONE)
        v.fill(my, 2, L - my, wh, wall_c)
        v.paint(my, 14, L - my, 16, trim_c)
        v.fill(my - 1, wh, L - my + 1, wh + 3, trim_c)
        v.fill(my + 4, wh + 3, my + 10, H, pent_c)
        window(v, cy - 5, 6, cy + 6, 12)
        window(v, cy - 5, 18, cy + 6, 24)
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONE)
        v.fill(mx, 2, W - mx, wh, wall_c)
        v.paint(mx, 14, W - mx, 16, trim_c)
        v.fill(mx - 1, wh, W - mx + 1, wh + 3, trim_c)
        v.fill(mx + 4, wh + 3, mx + 12, H, pent_c)
        if is_front:
            # Wide glass ambulance/clinic entry + red canopy lintel
            window(v, cx - 5, 2, cx + 6, 12, frame=trim_c)
            v.paint(cx - 7, 12, cx + 8, 15, red_c)
            window(v, mx + 4, 6, cx - 8, 12)
            window(v, cx + 9, 6, W - mx - 4, 12)
            # Flanking upper windows + BOLD RED CROSS right in center!
            window(v, mx + 4, 18, cx - 7, 25)
            window(v, cx + 8, 18, W - mx - 4, 25)
            v.paint(cx - 5, 20, cx + 6, 23, red_c)
            v.paint(cx - 1, 17, cx + 2, 26, red_c)
        else:
            for wx0, wx1 in ((mx + 5, cx - 4), (cx + 5, W - mx - 5)):
                window(v, wx0, 6, wx1, 12)
                window(v, wx0, 18, wx1, 24)
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "b:hospital@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


# ---------------------------------------------------------------- 5. Koban Police Box (2x2)
def make_police():
    W, L, H = 31, 31, 29
    cx, cy = W // 2, L // 2

    wall_c = hx("#E8EEF5")
    navy = hx("#3D4F7A")
    navy_d = shade(navy, 0.76)
    roof_c = hx("#CFD8E4")

    mx, my = 3, 3
    wh = 22

    top = Plan(W, L)
    top.fill(mx - 1, my - 1, W - mx + 1, L - my + 1, navy)
    top.paint(mx + 1, my + 1, W - mx - 1, L - my - 1, roof_c)
    # Red police globe lamp cap on front center roof edge
    top.fill(cx - 2, L - my - 2, cx + 3, L - my + 1, VERM)

    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONE)
        v.fill(my, 2, L - my, wh, wall_c)
        v.paint(my, 2, L - my, 6, navy)
        v.paint(my, wh - 4, L - my, wh, navy)
        v.fill(my - 1, wh, L - my + 1, wh + 3, navy_d)
        # Iconic glowing red Koban globe lamp on front (+y -> high u)
        v.fill(L - my - 2, wh + 3, L - my + 1, H, VERM)
        window(v, cy - 4, 9, cy + 5, 16)
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONE)
        v.fill(mx, 2, W - mx, wh, wall_c)
        v.paint(mx, 2, W - mx, 6, navy)
        v.paint(mx, wh - 4, W - mx, wh, navy)
        v.fill(mx - 1, wh, W - mx + 1, wh + 3, navy_d)
        v.fill(cx - 2, wh + 3, cx + 3, H, VERM)
        v.paint(cx - 1, wh + 4, cx + 2, H - 1, hx("#FF8874"))
        if is_front:
            door(v, mx + 3, cx, 14, navy, z0=2)
            v.paint(mx + 4, 7, cx - 1, 13, GLASS)
            window(v, cx + 2, 7, W - mx - 3, 14)
            # Bold golden police badge star emblem on navy fascia
            v.paint(cx - 2, wh - 3, cx + 3, wh - 1, GOLD)
            v.px(cx, wh - 4, GOLD)
            v.px(cx, wh - 1, GOLD)
        else:
            window(v, cx - 5, 9, cx + 6, 16)
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "b:police@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


# ---------------------------------------------------------------- 6. Post Office (2x2)
def make_postoffice():
    W, L, H = 31, 31, 30
    cx, cy = W // 2, L // 2

    wall_c = PLASTER
    red_c = VERM
    red_d = VERMD
    roof_c = hx("#D64B3A")
    roof_d = shade(roof_c, 0.74)
    roof_hi = mix(roof_c, WHITE, 0.16)

    wh, rh = 20, 9
    ridge_w = 3
    run = (L - ridge_w) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        k = round(run * (t ** 0.9))
        return k, L - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return shade(roof_c, 0.88) if dz % 3 == 0 else roof_c

    top = Plan(W, L)
    for dz in range(rh):
        lo, hi = rspan(dz)
        top.fill(0, lo, W, hi, rcol(dz))
    top.paint(1, cy, W - 1, cy + 1, roof_d)

    mx, my = 3, 3

    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONE)
        v.fill(my, 2, L - my, wh, wall_c)
        v.paint(my, wh - 5, L - my, wh, red_c)
        window(v, cy - 4, 6, cy + 5, 13)
        for dz in range(rh):
            lo, hi = rspan(dz)
            v.fill(lo, wh + dz, hi, wh + dz + 1, rcol(dz))
            g0, g1 = max(my, lo + 3), min(L - my, hi - 3)
            if dz >= 1 and g1 > g0:
                v.paint(g0, wh + dz, g1, wh + dz + 1, wall_c)
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONE)
        v.fill(mx, 2, W - mx, wh, wall_c)
        v.paint(mx, wh - 6, W - mx, wh, red_c)
        if is_front:
            # Wide glass entrance + iconic red postbox accent beside door
            window(v, mx + 3, 2, cx + 3, 12, frame=red_d)
            v.paint(cx + 6, 2, cx + 10, 9, red_c)
            v.paint(cx + 6, 8, cx + 10, 9, red_d)
            v.paint(cx + 7, 6, cx + 9, 7, INK)
            # Bold white Japanese postal mark 〒 (horizontal top bar + T below)
            v.paint(cx - 4, wh - 2, cx + 5, wh - 1, WHITE)
            v.paint(cx - 4, wh - 4, cx + 5, wh - 3, WHITE)
            v.paint(cx - 1, wh - 6, cx + 2, wh - 3, WHITE)
        else:
            window(v, cx - 5, 6, cx + 6, 13)
        for dz in range(rh):
            v.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "b:postoffice@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


# ---------------------------------------------------------------- 7. Fire Station (3x2)
def make_firestation():
    W, L, H = 45, 31, 38
    cx, cy = W // 2, L // 2

    wall_c = hx("#F7E6DA")
    red_c = hx("#D94436")
    red_d = shade(red_c, 0.74)
    bay_c = hx("#3E3C4C")
    bay_rib = hx("#5A586B")
    roof_c = hx("#D0C8C0")

    mx, my = 2, 3
    wh = 25
    # Hose / watch tower on back-right corner: x = 31..41, y = 5..15, z = 25..38
    tx0, tx1 = W - mx - 11, W - mx - 1
    ty0, ty1 = my + 2, my + 12

    top = Plan(W, L)
    top.fill(mx, my, W - mx, L - my, red_c)
    top.paint(mx + 2, my + 2, W - mx - 2, L - my - 2, roof_c)
    # Tower roof cap
    top.fill(tx0, ty0, tx1, ty1, red_c)
    top.paint(tx0 + 2, ty0 + 2, tx1 - 2, ty1 - 2, red_d)

    def make_side(is_east: bool) -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONE)
        v.fill(my, 2, L - my, wh, wall_c)
        v.paint(my, 13, L - my, 15, red_c)
        v.fill(my - 1, wh, L - my + 1, wh + 3, red_c)
        # Watch tower rising on back side (u = ty0..ty1)
        v.fill(ty0, wh + 3, ty1, H - 2, wall_c)
        v.fill(ty0 - 1, H - 2, ty1 + 1, H, red_c)
        window(v, ty0 + 2, wh + 5, ty1 - 2, H - 4)
        window(v, cy - 4, 17, cy + 5, 23)
        return v

    east = make_side(True)
    west = make_side(False)

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONE)
        v.fill(mx, 2, W - mx, wh, wall_c)
        v.paint(mx, 13, W - mx, 15, red_c)
        v.fill(mx - 1, wh, W - mx + 1, wh + 3, red_c)
        # Watch tower on right
        v.fill(tx0, wh + 3, tx1, H - 2, wall_c)
        v.fill(tx0 - 1, H - 2, tx1 + 1, H, red_c)
        window(v, tx0 + 2, wh + 5, tx1 - 2, H - 4)

        if is_front:
            # Twin wide fire-engine roll-up bay doors with horizontal ribs & red surrounds!
            for bx0, bx1 in ((mx + 3, cx - 2), (cx + 2, W - mx - 3)):
                v.paint(bx0 - 1, 2, bx1 + 1, 13, red_c)
                v.paint(bx0, 2, bx1, 12, bay_c)
                for bz in (4, 7, 10):
                    v.paint(bx0 + 1, bz, bx1 - 1, bz + 1, bay_rib)
            # Upper crew room windows + bold gold bell/emblem center
            window(v, mx + 4, 17, cx - 5, 23)
            window(v, cx + 6, 17, W - mx - 4, 23)
            v.paint(cx - 2, 18, cx + 3, 22, red_c)
            v.paint(cx - 1, 19, cx + 2, 21, GOLD)
        else:
            window(v, mx + 5, 6, cx - 3, 12)
            window(v, cx + 4, 6, W - mx - 5, 12)
            window(v, mx + 5, 17, cx - 3, 23)
            window(v, cx + 4, 17, W - mx - 5, 23)
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "b:firestation@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


# ---------------------------------------------------------------- 8. Harbor Warehouse (3x2)
def make_warehouse():
    W, L, H = 45, 31, 31
    cx, cy = W // 2, L // 2

    wall_c = hx("#D2CCC4")
    wall_rib = hx("#BCB6AE")
    roof_c = SLATE
    roof_d = shade(SLATE, 0.72)
    roof_hi = mix(SLATE, WHITE, 0.16)
    cargo_c = hx("#4E5A70")
    cargo_d = shade(cargo_c, 0.76)

    wh, rh = 19, 9
    ridge_w = 5   # wide clerestory roof monitor
    run = (L - ridge_w) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        k = round(run * t)
        return k, L - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return shade(roof_c, 0.88) if dz % 3 == 0 else roof_c

    top = Plan(W, L)
    for dz in range(rh):
        lo, hi = rspan(dz)
        top.fill(0, lo, W, hi, rcol(dz))
    # Raised clerestory monitor along ridge
    top.fill(6, cy - 2, W - 6, cy + 3, roof_hi)
    top.paint(7, cy - 1, W - 7, cy + 2, roof_c)

    mx, my = 2, 3

    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONED)
        v.fill(my, 2, L - my, wh, wall_c)
        for u in range(my + 2, L - my - 1, 3):
            v.paint(u, 2, u + 1, wh, wall_rib)
        # High industrial louver vent
        v.paint(cy - 4, 13, cy + 5, 17, cargo_c)
        for dz in range(rh):
            lo, hi = rspan(dz)
            v.fill(lo, wh + dz, hi, wh + dz + 1, rcol(dz))
            g0, g1 = max(my, lo + 3), min(L - my, hi - 3)
            if dz >= 1 and g1 > g0:
                v.paint(g0, wh + dz, g1, wh + dz + 1, wall_c)
        # Clerestory ridge monitor z=28..31
        v.fill(cy - 2, wh + rh, cy + 3, H, roof_d)
        v.paint(cy - 2, H - 1, cy + 3, H, roof_hi)
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONED)
        v.fill(mx, 2, W - mx, wh, wall_c)
        for u in range(mx + 2, W - mx - 1, 3):
            v.paint(u, 2, u + 1, wh, wall_rib)
        if is_front:
            # Wide industrial sliding cargo doors with yellow/ink hazard header
            v.paint(cx - 10, 2, cx + 11, 14, cargo_d)
            v.paint(cx - 9, 2, cx + 10, 13, cargo_c)
            v.paint(cx, 2, cx + 1, 13, INK)
            for bx in range(cx - 8, cx + 9, 4):
                v.paint(bx, 13, bx + 2, 15, GOLD)
                v.paint(bx + 2, 13, bx + 4, 15, INK)
            # High clerestory warehouse windows
            window(v, mx + 3, 12, mx + 9, 17, frame=cargo_d)
            window(v, W - mx - 9, 12, W - mx - 3, 17, frame=cargo_d)
        else:
            for wx0 in (mx + 4, cx - 3, W - mx - 10):
                window(v, wx0, 12, wx0 + 6, 17, frame=cargo_d)
        for dz in range(rh):
            v.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))
        # Clerestory monitor along ridge z=28..31
        v.fill(6, wh + rh, W - 6, H, cargo_c)
        v.paint(6, H - 1, W - 6, H, roof_hi)
        for wx in range(9, W - 10, 6):
            v.paint(wx, wh + rh, wx + 3, H - 1, GLASS)
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "b:warehouse@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def build():
    return [
        make_lighthouse(),
        make_beachhouse(),
        make_halt(),
        make_hospital(),
        make_police(),
        make_postoffice(),
        make_firestation(),
        make_warehouse(),
    ]
