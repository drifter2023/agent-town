"""Kamakura Temples, Shrines & Traditional Pavilions.

Exports:
  - k:gate/temple@4x2  (61x31)
  - k:kura@2x2         (31x31)
  - k:bell@2x2         (31x31)
  - k:teahouse@3x2     (45x31)
  - k:teahouse@2x2     (31x31)
  - k:stage@3x3        (45x45)
  - k:hall/shrine@5x4  (77x61)
  - k:hall/temple@6x5  (93x77)
"""
from __future__ import annotations

import numpy as np

from _lib import (
    Elev, Plan, BRONZE, COPPER, GOLD, INK, KOSHI, PLASTER, SHOJI, SLATE,
    STONE, STONED, TIMBER, VERM, VERMD, WHITE,
    carve4, hx, mix, shade,
)


def _composite(base: np.ndarray, over: np.ndarray) -> np.ndarray:
    out = base.copy()
    m = over[..., 3] > 0
    out[m] = over[m]
    return out


def _draw_irimoya_roof(
    top: Plan, side: Elev, front: Elev, back: Elev,
    z0: int, rh: int, col, gable_col, beam_col,
    x_pad: int = 0, y_pad: int = 0, gold_finials: bool = False,
):
    """Draw a true Japanese irimoya (hip-and-gable) roof with ridge along X."""
    W, L = top.w, top.l
    cx, cy = W // 2, L // 2
    col_eave = shade(col, 0.72)
    col_rib = shade(col, 0.88)
    col_hi = mix(col, WHITE, 0.16)
    col_ridge = shade(col, 0.65)

    rx0 = cx - x_pad
    ry0 = cy - y_pad
    mid_dz = max(3, round(rh * 0.44))
    # Gable x-half-width held constant above mid_dz
    g_hw = max(4, round(rx0 * 0.66))
    ridge_half_y = 1

    def spans(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        # Concave Japanese eave curve along Y
        hy = max(ridge_half_y, round(ry0 * (1.0 - (t ** 0.78)) + ridge_half_y * (t ** 0.78)))
        if dz <= mid_dz:
            u = dz / max(1, mid_dz)
            hx_ = round(rx0 - (rx0 - g_hw) * (u ** 0.82))
        else:
            # Slight flare at ridge top ends (classic irimoya rake)
            u = (dz - mid_dz) / max(1, rh - 1 - mid_dz)
            hx_ = g_hw + (1 if u > 0.75 and rx0 > 14 else 0)
        return hx_, hy

    # Paint TOP bottom-to-top so upper slopes overwrite lower skirt cleanly
    for dz in range(rh):
        hx_, hy = spans(dz)
        c = col_eave if dz == 0 else (col_ridge if dz == rh - 1 else (col_rib if dz % 3 == 0 else col))
        top.fill(cx - hx_, cy - hy, cx + hx_ + 1, cy + hy + 1, c)
    # Ridge cap highlight along X
    top.paint(cx - g_hw, cy, cx + g_hw + 1, cy + 1, col_hi)
    # Gable verge bargeboards on east/west ends
    top.paint(cx - g_hw, cy - max(2, round(ry0 * 0.56)), cx - g_hw + 2, cy + max(2, round(ry0 * 0.56)) + 1, col_ridge)
    top.paint(cx + g_hw - 1, cy - max(2, round(ry0 * 0.56)), cx + g_hw + 1, cy + max(2, round(ry0 * 0.56)) + 1, col_ridge)

    # Elevations
    for dz in range(rh):
        z = z0 + dz
        hx_, hy = spans(dz)
        c = col_eave if dz == 0 else (col_ridge if dz == rh - 1 else (col_rib if dz % 3 == 0 else col))
        front.fill(cx - hx_, z, cx + hx_ + 1, z + 1, c)
        back.fill(cx - hx_, z, cx + hx_ + 1, z + 1, c)
        side.fill(cy - hy, z, cy + hy + 1, z + 1, c)

        # Exposed triangular gable wall in SIDE view above mid_dz
        if dz >= mid_dz + 1 and dz < rh - 2 and hy > 3:
            g_in = hy - 2
            side.paint(cy - g_in, z, cy + g_in + 1, z + 1, gable_col)
            if dz == mid_dz + 2:
                side.paint(cy - g_in, z, cy + g_in + 1, z + 1, beam_col)
            side.paint(cy, z, cy + 1, z + 1, beam_col)

    # Subtle upturned corner tips on lowest eave
    front.fill(cx - rx0, z0 + 1, cx - rx0 + 2, z0 + 2, col_hi)
    front.fill(cx + rx0 - 1, z0 + 1, cx + rx0 + 1, z0 + 2, col_hi)
    back.fill(cx - rx0, z0 + 1, cx - rx0 + 2, z0 + 2, col_hi)
    back.fill(cx + rx0 - 1, z0 + 1, cx + rx0 + 1, z0 + 2, col_hi)
    side.fill(cy - ry0, z0 + 1, cy - ry0 + 2, z0 + 2, col_hi)
    side.fill(cy + ry0 - 1, z0 + 1, cy + ry0 + 1, z0 + 2, col_hi)

    # Ridge cap beam & optional gold finials (chigi / shachihoko)
    zr = z0 + rh
    cap_c = GOLD if gold_finials else col_hi
    front.fill(cx - g_hw, zr - 1, cx + g_hw + 1, zr, col_ridge)
    back.fill(cx - g_hw, zr - 1, cx + g_hw + 1, zr, col_ridge)
    if gold_finials:
        # 2px-wide gold finials at both ends of ridge (never blink!)
        for fx in (cx - g_hw, cx + g_hw - 2):
            front.fill(fx, zr, fx + 3, zr + 2, GOLD)
            back.fill(fx, zr, fx + 3, zr + 2, GOLD)
            top.fill(fx, cy - 1, fx + 3, cy + 2, GOLD)
        side.fill(cy - 1, zr, cy + 2, zr + 2, GOLD)
    else:
        for fx in (cx - g_hw, cx + g_hw - 2):
            front.fill(fx, zr, fx + 3, zr + 1, cap_c)
            back.fill(fx, zr, fx + 3, zr + 1, cap_c)
            top.fill(fx, cy - 1, fx + 3, cy + 2, cap_c)
        side.fill(cy - 1, zr, cy + 2, zr + 1, cap_c)


# ---------------------------------------------------------------- 1. Sanmon Temple Gate (4x2)
def make_gate_temple():
    W, L, H = 61, 31, 46
    cx, cy = W // 2, L // 2

    stone_l = hx("#DED9CE")
    timber_d = shade(TIMBER, 0.72)
    wall_c = hx("#EFE2C8")
    roof_c = SLATE
    roof_d = shade(SLATE, 0.72)
    roof_rib = shade(SLATE, 0.88)

    top = Plan(W, L)
    side = Elev(L, H)
    front = Elev(W, H)
    back = Elev(W, H)

    # Lower piers & open walkthrough passage (z=0..18)
    # Stone threshold z=0..2 under piers, open stone paving across center
    px0, px1 = 6, W - 6
    py0, py1 = 5, L - 5
    gap_hw = 8   # open passage 17px wide (cx-8 .. cx+9)

    for v in (front, back):
        # Left & right piers with stone bases
        v.fill(px0 - 1, 0, cx - gap_hw + 1, 3, STONE)
        v.fill(cx + gap_hw, 0, px1 + 1, 3, STONE)
        v.fill(px0, 3, cx - gap_hw, 17, wall_c)
        v.fill(cx + gap_hw + 1, 3, px1, 17, wall_c)
        # Koshi lattice niches inside left & right piers (guardian Nio bays)
        for bx0, bx1 in ((px0 + 3, cx - gap_hw - 3), (cx + gap_hw + 4, px1 - 3)):
            v.paint(bx0, 5, bx1, 14, KOSHI)
            for u in range(bx0 + 1, bx1 - 1, 2):
                v.paint(u, 6, u + 1, 13, TIMBER)
        # Heavy timber corner & gateway pillars
        for pu in (px0, px0 + 1, cx - gap_hw - 2, cx - gap_hw - 1, cx + gap_hw + 1, cx + gap_hw + 2, px1 - 2, px1 - 1):
            v.paint(pu, 3, pu + 1, 17, TIMBER)
        # Continuous heavy lintel spanning across passage (z=14..18)
        v.fill(px0, 14, px1, 18, TIMBER)
        v.paint(px0, 14, px1, 15, timber_d)
        # Center gilded temple plaque above gateway
        v.paint(cx - 4, 15, cx + 5, 18, INK)
        v.paint(cx - 3, 16, cx + 4, 17, GOLD)

    side.fill(py0 - 1, 0, py1 + 1, 3, STONE)
    side.fill(py0, 3, py1, 18, wall_c)
    side.paint(py0, 3, py0 + 2, 18, TIMBER)
    side.paint(py1 - 2, 3, py1, 18, TIMBER)
    side.paint(py0, 14, py1, 18, TIMBER)
    side.paint(cy - 4, 6, cy + 5, 13, KOSHI)

    # Lower skirt eave (z=18..23)
    for dz in range(5):
        z = 18 + dz
        ins = dz
        c = roof_d if dz == 0 else (roof_rib if dz % 2 == 0 else roof_c)
        front.fill(2 + ins, z, W - 2 - ins, z + 1, c)
        back.fill(2 + ins, z, W - 2 - ins, z + 1, c)
        side.fill(2 + ins, z, L - 2 - ins, z + 1, c)

    # Upper plaster gallery storey (z=23..31)
    ux0, ux1 = 9, W - 9
    uy0, uy1 = 7, L - 7
    for v in (front, back):
        v.fill(ux0, 23, ux1, 31, PLASTER)
        v.fill(ux0 - 1, 23, ux1 + 1, 25, timber_d)  # balcony rail
        v.paint(ux0, 29, ux1, 31, TIMBER)
        for pu in (ux0, ux0 + 1, cx - 8, cx + 8, ux1 - 2, ux1 - 1):
            v.paint(pu, 23, pu + 1, 31, TIMBER)
        for wx0, wx1 in ((ux0 + 5, cx - 10), (cx - 5, cx + 6), (cx + 11, ux1 - 5)):
            v.paint(wx0, 25, wx1, 29, KOSHI)
            for u in range(wx0 + 1, wx1 - 1, 2):
                v.paint(u, 26, u + 1, 28, TIMBER)

    side.fill(uy0, 23, uy1, 31, PLASTER)
    side.fill(uy0 - 1, 23, uy1 + 1, 25, timber_d)
    side.paint(uy0, 23, uy0 + 2, 31, TIMBER)
    side.paint(uy1 - 2, 23, uy1, 31, TIMBER)
    side.paint(uy0, 29, uy1, 31, TIMBER)
    side.paint(cy - 3, 25, cy + 4, 29, KOSHI)

    # Upper grand irimoya roof (z=31..45)
    _draw_irimoya_roof(top, side, front, back, z0=31, rh=14, col=roof_c, gable_col=PLASTER, beam_col=TIMBER, x_pad=0, y_pad=0, gold_finials=False)

    # Ensure TOP plan covers lower skirt overhang (already covered since upper roof reaches x=0..W, y=0..L)
    slices = carve4(top, side, front, back, round_=False)
    return {
        "id": "k:gate/temple@4x2",
        "vpt": 16,
        "tiles": [4, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


# ---------------------------------------------------------------- 2. White-Plaster Kura Storehouse (2x2)
def make_kura():
    W, L, H = 31, 31, 32
    cx, cy = W // 2, L // 2

    plaster = hx("#FAF7F0")
    plaster_s = hx("#E4DFD4")
    namako = hx("#4B4D5E")
    namako_l = hx("#C8CCD4")
    vault = hx("#322F3D")
    roof_c = SLATE
    roof_d = shade(SLATE, 0.72)
    roof_rib = shade(SLATE, 0.88)
    roof_hi = mix(SLATE, WHITE, 0.18)

    WH = 20
    RH = 11
    RIDGE_W = 3
    run = (L - RIDGE_W) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, RH - 1)
        k = round(run * (t ** 0.85))
        return k, L - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == RH - 1:
            return roof_hi
        return roof_rib if dz % 3 == 0 else roof_c

    top = Plan(W, L)
    for dz in range(RH):
        lo, hi = rspan(dz)
        top.fill(0, lo, W, hi, rcol(dz))
    # Heavy white plaster gable verge bands (udatsu) on east/west ends
    top.paint(0, 1, 2, L - 1, plaster)
    top.paint(W - 2, 1, W, L - 1, plaster)
    top.paint(1, cy, W - 1, cy + 1, roof_d)

    def body_elev(w_axis: int, is_gable: bool) -> Elev:
        v = Elev(w_axis, H)
        m = 3
        v.fill(m, 0, w_axis - m, 2, STONE)
        # Namako-kabe tiled wainscot z=2..10
        v.fill(m, 2, w_axis - m, 10, namako)
        for z in (4, 7):
            v.paint(m + 1, z, w_axis - m - 1, z + 1, namako_l)
        for u in range(m + 2, w_axis - m - 1, 4):
            v.paint(u, 2, u + 1, 10, namako_l)
        # Thick white earthen plaster upper walls z=10..WH
        v.fill(m, 10, w_axis - m, WH, plaster)
        v.paint(m, 10, w_axis - m, 11, plaster_s)
        v.paint(m, WH - 2, w_axis - m, WH, plaster_s)
        # Heavy gable roof z=WH..WH+RH
        for dz in range(RH):
            z = WH + dz
            if is_gable:
                lo, hi = rspan(dz)
                v.fill(lo, z, hi, z + 1, rcol(dz))
                g0, g1 = max(m, lo + 3), min(w_axis - m, hi - 3)
                if dz >= 1 and g1 > g0:
                    v.paint(g0, z, g1, z + 1, plaster)
            else:
                v.fill(0, z, w_axis, z + 1, rcol(dz))
        # Ridge ornament cap at z = WH + RH
        if is_gable:
            v.fill(cy - 1, WH + RH, cy + 2, H, roof_hi)
        else:
            v.fill(0, WH + RH, 3, H, roof_hi)
            v.fill(W - 3, WH + RH, W, H, roof_hi)
        return v

    side = body_elev(L, is_gable=True)
    # High barred attic vent on gable
    side.paint(cy - 2, WH + 2, cy + 3, WH + 6, vault)
    side.paint(cy, WH + 3, cy + 1, WH + 5, namako_l)

    front = body_elev(W, is_gable=False)
    # Heavy recessed black earthen vault double-door on front
    front.paint(cx - 5, 2, cx + 6, 14, plaster_s)
    front.paint(cx - 4, 2, cx + 5, 13, vault)
    front.paint(cx, 2, cx + 1, 13, namako_l)
    front.px(cx - 2, 7, GOLD)
    front.px(cx + 2, 7, GOLD)
    # Small high barred window
    front.paint(cx - 3, 15, cx + 4, 18, vault)
    front.paint(cx - 1, 16, cx, 17, namako_l)
    front.paint(cx + 1, 16, cx + 2, 17, namako_l)

    back = body_elev(W, is_gable=False)
    back.paint(cx - 3, 14, cx + 4, 18, vault)
    back.paint(cx, 15, cx + 1, 17, namako_l)

    slices = carve4(top, side, front, back, round_=False)
    return {
        "id": "k:kura@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


# ---------------------------------------------------------------- 3. Open 4-Pillar Bell Pavilion (2x2)
def make_bell():
    W, L, H = 31, 31, 35
    cx, cy = W // 2, L // 2

    stone_l = hx("#DED9CE")
    timber_d = shade(TIMBER, 0.74)
    roof_c = SLATE
    roof_d = shade(SLATE, 0.72)
    roof_rib = shade(SLATE, 0.88)
    roof_hi = mix(SLATE, WHITE, 0.16)
    br = BRONZE
    br_d = hx("#3E655B")
    br_l = hx("#8AB8A6")

    # ---- Part 1: Open 4-pillar pavilion + stone podium + hipped slate roof (carve4, round_=False)
    top = Plan(W, L)
    # Hipped slate roof z=23..34
    z_roof, rh = 23, 11
    for dz in range(rh):
        t = dz / max(1, rh - 1)
        hw = max(1, round(cx * (1.0 - (t ** 0.78)) + 1 * (t ** 0.78)))
        c = roof_d if dz == 0 else (roof_hi if dz == rh - 1 else (roof_rib if dz % 2 == 0 else roof_c))
        top.fill(cx - hw, cy - hw, cx + hw + 1, cy + hw + 1, c)
    for d in range(2, cx):
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            top.px(cx + sx * d, cy + sy * d, roof_d if d > cx - 4 else roof_hi)
    top.fill(cx - 1, cy - 1, cx + 2, cy + 2, GOLD)

    def pav_elev(is_front: bool) -> Elev:
        v = Elev(W, H)
        # Raised stone podium z=0..6
        v.fill(3, 0, W - 3, 6, STONE)
        v.paint(3, 0, W - 3, 1, STONED)
        v.paint(3, 5, W - 3, 6, stone_l)
        if is_front:
            v.paint(cx - 4, 0, cx + 5, 5, stone_l)
            v.paint(cx - 4, 2, cx + 5, 3, STONED)
        # 4 corner timber pillars (3px wide each, leaving tall open center!) z=6..23
        v.fill(5, 6, 8, 23, TIMBER)
        v.fill(W - 8, 6, W - 5, 23, TIMBER)
        v.paint(5, 6, 6, 23, timber_d)
        v.paint(W - 6, 6, W - 5, 23, timber_d)
        # Upper tie beams under eaves z=21..23
        v.fill(4, 21, W - 4, 23, TIMBER)
        v.paint(4, 21, W - 4, 22, timber_d)
        # Sweeping hipped slate roof z=23..34
        for dz in range(rh):
            t = dz / max(1, rh - 1)
            hw = max(1, round(cx * (1.0 - (t ** 0.78)) + 1 * (t ** 0.78)))
            c = roof_d if dz == 0 else (roof_hi if dz == rh - 1 else (roof_rib if dz % 2 == 0 else roof_c))
            v.fill(cx - hw, z_roof + dz, cx + hw + 1, z_roof + dz + 1, c)
        v.fill(0, z_roof + 1, 2, z_roof + 2, roof_hi)
        v.fill(W - 2, z_roof + 1, W, z_roof + 2, roof_hi)
        v.fill(cx - 1, z_roof + rh, cx + 2, H, GOLD)
        return v

    p_front = pav_elev(True)
    p_back = pav_elev(False)
    p_side = pav_elev(False)
    pav_slices = carve4(top, p_side, p_front, p_back, round_=False)

    # ---- Part 2: Hanging round bronze temple bell (carve4, round_=True — zero ghost columns!)
    b_top = Plan(W, L)
    b_top.disc(cx, cy, 5.2, 5.2, br)
    b_elev = Elev(W, H)
    # Bell hook from ceiling beam z=18..22
    b_elev.fill(cx - 1, 18, cx + 2, 22, br_d)
    # Domed bronze bell shoulder + flared rim z=9..19 (prominently visible under eaves!)
    b_elev.fill(cx - 5, 9, cx + 6, 12, br)
    b_elev.fill(cx - 4, 12, cx + 5, 17, br)
    b_elev.fill(cx - 3, 17, cx + 4, 19, br)
    b_elev.paint(cx - 5, 9, cx + 6, 11, br_d)     # thick bottom rim band
    b_elev.paint(cx - 4, 14, cx + 5, 15, br_d)    # horizontal relief rib
    b_elev.paint(cx - 2, 11, cx + 1, 17, br_l)    # vertical bronze highlight
    bell_slices = carve4(b_top, b_elev, b_elev, b_elev, round_=True)

    slices = _composite(pav_slices, bell_slices)
    # Composite bell onto elevations for check sheet readability
    v_front = _composite(p_front.a, b_elev.a)
    v_back = _composite(p_back.a, b_elev.a)
    v_side = _composite(p_side.a, b_elev.a)

    return {
        "id": "k:bell@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", v_side), ("FRONT", v_front), ("BACK", v_back)],
    }


# ---------------------------------------------------------------- 4. Teahouse (3x2 & 2x2)
def make_teahouse(mid: str, W: int, L: int, tiles: list[int]):
    H = 31
    cx, cy = W // 2, L // 2

    deck_c = hx("#B98C60")
    deck_hi = hx("#D9B184")
    wall_c = hx("#EAD9B6")
    wall_s = hx("#D6C29C")
    muntin = hx("#A67A52")
    door_c = hx("#7A5236")
    thatch = hx("#C2A067")
    thatch_d = hx("#9C7B48")
    thatch_hi = hx("#D6B87E")
    cap_c = hx("#735634")

    z_wall0, z_roof, rh = 4, 17, 13
    rx0, ry0 = cx, cy
    # Ridge runs along X
    ridge_hw = max(4, (W - L) // 2 + 4)

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        hx_ = max(ridge_hw, round(rx0 - (rx0 - ridge_hw) * (t ** 0.9)))
        hy = max(1, round(ry0 - (ry0 - 1) * (t ** 0.9)))
        return hx_, hy

    def rcol(dz: int):
        if dz <= 1:
            return thatch_d
        if dz >= rh - 2:
            return cap_c
        return thatch_hi if dz % 3 == 1 else (thatch_d if dz % 3 == 0 else thatch)

    top = Plan(W, L)
    for dz in range(rh):
        hx_, hy = rspan(dz)
        top.fill(cx - hx_, cy - hy, cx + hx_ + 1, cy + hy + 1, rcol(dz))
    # Braided bamboo ridge poles on top
    for x in range(cx - ridge_hw + 1, cx + ridge_hw, 4):
        top.paint(x, cy - 2, x + 2, cy + 3, cap_c)
    top.paint(cx - ridge_hw, cy, cx + ridge_hw + 1, cy + 1, thatch_hi)

    mx, my = 4, 4

    def make_face(w_axis: int, is_front: bool, is_side: bool) -> Elev:
        v = Elev(w_axis, H)
        m = my if is_side else mx
        # Raised cedar engawa deck z=0..4
        v.fill(m - 2, 0, w_axis - m + 2, z_wall0, deck_c)
        v.paint(m - 2, 0, w_axis - m + 2, 1, shade(deck_c, 0.72))
        v.paint(m - 2, z_wall0 - 1, w_axis - m + 2, z_wall0, deck_hi)
        # Warm clay walls & timber framing z=4..17
        v.fill(m, z_wall0, w_axis - m, z_roof, wall_c)
        v.paint(m, z_wall0, w_axis - m, z_wall0 + 1, TIMBER)
        v.paint(m, z_roof - 2, w_axis - m, z_roof, TIMBER)
        v.paint(m, z_wall0, m + 2, z_roof, TIMBER)
        v.paint(w_axis - m - 2, z_wall0, w_axis - m, z_roof, TIMBER)

        if is_front:
            # Wide warm glowing shoji sliding screens + dark wood entrance
            sx0, sx1 = m + 3, w_axis - m - 10
            v.paint(sx0, z_wall0 + 1, sx1, z_roof - 2, muntin)
            v.paint(sx0 + 1, z_wall0 + 2, sx1 - 1, z_roof - 3, SHOJI)
            # Shoji lattice grid
            for u in range(sx0 + 4, sx1 - 2, 4):
                v.paint(u, z_wall0 + 2, u + 1, z_roof - 3, muntin)
            v.paint(sx0 + 1, z_wall0 + 6, sx1 - 1, z_wall0 + 7, muntin)
            # Wooden sliding entry door on right
            dx0, dx1 = sx1 + 2, w_axis - m - 3
            v.paint(dx0, z_wall0 + 1, dx1, z_roof - 2, INK)
            v.paint(dx0 + 1, z_wall0 + 1, dx1 - 1, z_roof - 3, door_c)
            v.paint(dx0 + 2, z_wall0 + 7, dx1 - 2, z_roof - 4, SHOJI)
        else:
            # Side / back shoji screen window
            sx0, sx1 = m + 5, w_axis - m - 5
            v.paint(sx0, z_wall0 + 3, sx1, z_roof - 3, muntin)
            v.paint(sx0 + 1, z_wall0 + 4, sx1 - 1, z_roof - 4, SHOJI)
            mid = (sx0 + sx1) // 2
            v.paint(mid, z_wall0 + 4, mid + 1, z_roof - 4, muntin)
            v.paint(sx0 + 1, z_wall0 + 7, sx1 - 1, z_wall0 + 8, muntin)

        # Thick sculpted thatched hip roof z=17..30
        for dz in range(rh):
            hx_, hy = rspan(dz)
            hw = hy if is_side else hx_
            c_axis = w_axis // 2
            v.fill(c_axis - hw, z_roof + dz, c_axis + hw + 1, z_roof + dz + 1, rcol(dz))
        return v

    front = make_face(W, is_front=True, is_side=False)
    back = make_face(W, is_front=False, is_side=False)
    side = make_face(L, is_front=False, is_side=True)

    slices = carve4(top, side, front, back, round_=False)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": tiles,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


# ---------------------------------------------------------------- 5. Open Shrine Dance Stage / Maiden (3x3)
def make_stage():
    W, L, H = 45, 45, 42
    cx, cy = W // 2, L // 2

    stone_l = hx("#DED9CE")
    floor_c = hx("#D6A872")
    floor_d = hx("#B88954")

    top = Plan(W, L)
    side = Elev(L, H)
    front = Elev(W, H)
    back = Elev(W, H)

    def build_stage_face(v: Elev, is_front: bool):
        # Stepped stone podium z=0..6
        v.fill(4, 0, W - 4, 6, STONE)
        v.paint(4, 0, W - 4, 1, STONED)
        v.paint(4, 5, W - 4, 6, stone_l)
        if is_front:
            v.paint(cx - 6, 0, cx + 7, 5, stone_l)
            v.paint(cx - 6, 2, cx + 7, 3, STONED)
        # Warm cypress dance floor deck z=6..8
        v.fill(5, 6, W - 5, 8, floor_c)
        v.paint(5, 6, W - 5, 7, floor_d)
        # 4 thick corner vermilion pillars (4px wide -> zero blinking, open on all 4 sides!) z=8..23
        v.fill(6, 8, 10, 23, VERM)
        v.fill(W - 10, 8, W - 6, 23, VERM)
        v.paint(6, 8, 7, 23, VERMD)
        v.paint(W - 7, 8, W - 6, 23, VERMD)
        # Upper vermilion tie-beam & gold trim frieze z=20..24
        v.fill(5, 20, W - 5, 24, VERM)
        v.paint(5, 20, W - 5, 21, VERMD)
        for u in range(9, W - 9, 5):
            v.paint(u, 22, u + 2, 23, GOLD)

    build_stage_face(front, is_front=True)
    build_stage_face(back, is_front=False)
    build_stage_face(side, is_front=False)

    # Sweeping copper-green irimoya roof with vermilion gables & gold finials (z=24..39)
    _draw_irimoya_roof(top, side, front, back, z0=24, rh=15, col=COPPER, gable_col=VERM, beam_col=GOLD, x_pad=0, y_pad=0, gold_finials=True)

    slices = carve4(top, side, front, back, round_=False)
    return {
        "id": "k:stage@3x3",
        "vpt": 16,
        "tiles": [3, 3],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


# ---------------------------------------------------------------- 6 & 7. Grand Shrine & Temple Halls
def make_hall(mid: str, W: int, L: int, tiles: list[int], is_shrine: bool):
    pod_h = 7
    wall_h = 18 if is_shrine else 19
    rh = 20 if is_shrine else 23
    H = pod_h + wall_h + rh + 3
    cx, cy = W // 2, L // 2

    stone_l = hx("#DED9CE")
    wall_c = PLASTER if is_shrine else hx("#EFE2C8")
    post_c = VERM if is_shrine else TIMBER
    post_d = VERMD if is_shrine else shade(TIMBER, 0.72)
    roof_c = COPPER if is_shrine else SLATE
    gable_c = VERM if is_shrine else hx("#F2E5CA")
    beam_c = GOLD if is_shrine else post_d
    sanctum = hx("#5A221E") if is_shrine else hx("#463126")
    offer_c = hx("#9C6440")
    muntin = hx("#A67A52")

    top = Plan(W, L)
    side = Elev(L, H)
    front = Elev(W, H)
    back = Elev(W, H)

    mx, my = 8, 8
    z_roof = pod_h + wall_h

    def paint_hall_elev(v: Elev, w_axis: int, m: int, is_front: bool, is_back: bool):
        c_ax = w_axis // 2
        # Stepped stone podium z=0..pod_h
        v.fill(m - 3, 0, w_axis - m + 3, pod_h, STONE)
        v.paint(m - 3, 0, w_axis - m + 3, 1, STONED)
        v.paint(m - 3, 3, w_axis - m + 3, 4, STONED)
        v.paint(m - 3, pod_h - 1, w_axis - m + 3, pod_h, stone_l)
        for u in range(m, w_axis - m, 9):
            v.paint(u, 1, u + 1, 3, STONED)
            v.paint(u + 4, 4, u + 5, 6, STONED)

        # Grand front stairs (+y)
        if is_front:
            sw = max(8, w_axis // 6)
            v.paint(c_ax - sw, 0, c_ax + sw + 1, pod_h, stone_l)
            for sz in range(1, pod_h, 2):
                v.paint(c_ax - sw, sz, c_ax + sw + 1, sz + 1, STONED)
            # Flanking stair railings
            v.paint(c_ax - sw - 2, 0, c_ax - sw, pod_h + 2, post_c)
            v.paint(c_ax + sw + 1, 0, c_ax + sw + 3, pod_h + 2, post_c)

        # Main hall wall core z=pod_h..z_roof
        v.fill(m, pod_h, w_axis - m, z_roof, wall_c)
        # Base sill & upper bracket frieze
        v.paint(m, pod_h, w_axis - m, pod_h + 2, post_c)
        v.paint(m, z_roof - 4, w_axis - m, z_roof, post_c)
        v.paint(m, z_roof - 4, w_axis - m, z_roof - 3, post_d)
        # Gold decorative studs / bracket blocks along upper frieze
        for u in range(m + 3, w_axis - m - 2, 6):
            v.paint(u, z_roof - 2, u + 3, z_roof - 1, GOLD if is_shrine else wall_c)

        # Colonnade bays
        n_bays = 5 if w_axis >= 70 else 3
        span = w_axis - 2 * m
        for i in range(n_bays):
            b0 = m + round(span * i / n_bays) + 2
            b1 = m + round(span * (i + 1) / n_bays) - 2
            is_mid = (i == n_bays // 2)
            if is_front and is_mid:
                # Grand central sanctum doorway + offering box + rope/bell
                v.paint(b0, pod_h + 1, b1, z_roof - 4, sanctum)
                v.paint(b0 + 2, pod_h + 3, b1 - 2, z_roof - 6, SHOJI if not is_shrine else shade(sanctum, 0.72))
                # Saisen-bako offering box & white shimenawa bell rope
                v.paint(c_ax - 4, pod_h + 1, c_ax + 5, pod_h + 5, offer_c)
                v.paint(c_ax - 4, pod_h + 4, c_ax + 5, pod_h + 5, GOLD if is_shrine else TIMBER)
                v.paint(c_ax - 1, pod_h + 7, c_ax + 2, z_roof - 5, WHITE if is_shrine else hx("#E8D6B0"))
                v.paint(c_ax - 2, z_roof - 7, c_ax + 3, z_roof - 5, GOLD)
            else:
                # Shoji or koshi bay screens
                if is_shrine:
                    v.paint(b0, pod_h + 4, b1, z_roof - 5, KOSHI)
                    for u in range(b0 + 2, b1 - 1, 3):
                        v.paint(u, pod_h + 5, u + 1, z_roof - 6, post_d)
                else:
                    v.paint(b0, pod_h + 4, b1, z_roof - 5, muntin)
                    v.paint(b0 + 1, pod_h + 5, b1 - 1, z_roof - 6, SHOJI)
                    for u in range(b0 + 3, b1 - 1, 3):
                        v.paint(u, pod_h + 5, u + 1, z_roof - 6, muntin)
                    v.paint(b0 + 1, pod_h + 9, b1 - 1, pod_h + 10, muntin)

        # Bold colonnade pillars (2-3px wide so they never flicker)
        for i in range(n_bays + 1):
            pu = m + round(span * i / n_bays)
            pw = 3 if (i == 0 or i == n_bays) else 2
            u0 = max(m, min(w_axis - m - pw, pu - pw // 2))
            v.paint(u0, pod_h, u0 + pw, z_roof, post_c)
            v.paint(u0, pod_h, u0 + 1, z_roof, post_d)

    paint_hall_elev(front, W, mx, is_front=True, is_back=False)
    paint_hall_elev(back, W, mx, is_front=False, is_back=True)
    paint_hall_elev(side, L, my, is_front=False, is_back=False)

    # Grand sweeping irimoya roof
    _draw_irimoya_roof(
        top, side, front, back,
        z0=z_roof, rh=rh, col=roof_c, gable_col=gable_c, beam_col=beam_c,
        x_pad=0, y_pad=0, gold_finials=is_shrine,
    )

    slices = carve4(top, side, front, back, round_=False)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": tiles,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [
        make_gate_temple(),
        make_kura(),
        make_bell(),
        make_teahouse("k:teahouse@3x2", 45, 31, [3, 2]),
        make_teahouse("k:teahouse@2x2", 31, 31, [2, 2]),
        make_stage(),
        make_hall("k:hall/shrine@5x4", 77, 61, [5, 4], is_shrine=True),
        make_hall("k:hall/temple@6x5", 93, 77, [6, 5], is_shrine=False),
    ]
