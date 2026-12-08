"""Kamakura beach & harbor props: parasol, deckchair, sailboat, fishing boat, surf-rack, lifeguard tower, sandcastle, buoy, barrel, crate, tiki-bar."""
from __future__ import annotations

import math
import numpy as np
from _lib import (
    Elev, GLASS, GLINT, GOLD, INK, Plan, SHOJI, SLATE, STONE, STONED, TIMBER,
    VERM, VERMD, WHITE, carve4, carve5, hx, shade,
)


def _merge(*parts: np.ndarray) -> np.ndarray:
    out = parts[0].copy()
    for p in parts[1:]:
        m = p[..., 3] > 0
        out[m] = p[m]
    return out


def _box(W: int, L: int, H: int, x0: int, y0: int, z0: int, x1: int, y1: int, z1: int,
         c_top, c_side=None, c_front=None, c_back=None) -> np.ndarray:
    cs = c_side or c_top
    cf = c_front or cs
    cb = c_back or cs
    tp = Plan(W, L)
    tp.fill(x0, y0, x1, y1, c_top)
    sd = Elev(L, H)
    sd.fill(y0, z0, y1, z1, cs)
    fr = Elev(W, H)
    fr.fill(x0, z0, x1, z1, cf)
    bk = Elev(W, H)
    bk.fill(x0, z0, x1, z1, cb)
    return carve4(tp, sd, fr, bk)


def _views_from_slices(vol: np.ndarray) -> list[tuple[str, np.ndarray]]:
    H, L, W, _ = vol.shape
    top = np.zeros((L, W, 4), np.uint8)
    for z in range(H):
        m = vol[z, :, :, 3] > 0
        top[m] = vol[z][m]
    side = np.zeros((H, L, 4), np.uint8)
    for x in range(W):
        m = vol[:, :, x, 3] > 0
        side[::-1][m] = vol[:, :, x][m]
    front = np.zeros((H, W, 4), np.uint8)
    for y in range(L):
        m = vol[:, y, :, 3] > 0
        front[::-1][m] = vol[:, y, :][m]
    back = np.zeros((H, W, 4), np.uint8)
    for y in range(L - 1, -1, -1):
        m = vol[:, y, :, 3] > 0
        back[::-1][m] = vol[:, y, :][m]
    return [("TOP", top), ("SIDE", side), ("FRONT", front), ("BACK", back)]


def make_parasol():
    """Brightly striped beach umbrella + colorful beach towel lying on the sand."""
    W, L, H = 17, 17, 17
    cx = W // 2
    pole = hx("#E4D5B7")
    pole_d = hx("#BFA988")
    coral = hx("#F06A56")
    coral_d = hx("#C94F3E")
    cream = hx("#FFF8E8")
    towel_a = hx("#58B7C4")
    towel_b = GOLD
    towel_w = WHITE

    # 1. Umbrella pole & domed canopy (carved with round_=True)
    tp = Plan(W, L)
    tp.disc(cx, cx, 7.2, 7.2, coral)
    # Paint crisp radial beach-umbrella stripes on the top plan!
    yy, xx = np.ogrid[:L, :W]
    ang = np.arctan2(yy - cx, xx - cx)
    wedge = (np.floor((ang + math.pi) / (math.pi / 4)).astype(int)) % 2 == 0
    rad = np.hypot(xx - cx, yy - cx)
    tp.a[(rad <= 7.2) & wedge, :3] = cream
    tp.disc(cx, cx, 1.3, 1.3, GOLD)

    def elev():
        v = Elev(W, H)
        # Sturdy 3px centered wooden pole z=0..12
        v.fill(cx - 1, 0, cx + 2, 12, pole)
        v.paint(cx + 1, 0, cx + 2, 12, pole_d)
        # Domed umbrella canopy z=10..16
        for dz, r in [(10, 7), (11, 7), (12, 6), (13, 5), (14, 4), (15, 2)]:
            v.fill(cx - r, dz, cx + r + 1, dz + 1, coral_d if dz == 10 else coral)
        v.fill(cx - 1, 16, cx + 2, 17, GOLD)
        return v

    umbrella = carve4(tp, elev(), elev(), elev(), round_=True)
    # Apply the radial alternating coral/cream stripes cleanly to the canopy slices z=10..16
    for z in range(10, 16):
        solid = umbrella[z, :, :, 3] > 0
        c_col = coral_d if z == 10 else coral
        umbrella[z, solid & (~wedge), :3] = c_col
        umbrella[z, solid & wedge, :3] = cream

    # 2. Beach towel lying neatly on the sand next to the umbrella pole (z=0..1)
    towel = _box(W, L, H, 2, 10, 0, 15, 16, 1, towel_a)
    towel[0, 10:16, 4:6, :3] = towel_w
    towel[0, 10:16, 7:10, :3] = towel_b
    towel[0, 10:16, 11:13, :3] = towel_w

    slices = _merge(towel, umbrella)
    return {
        "id": "k:parasol",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_deckchair():
    """Striped canvas beach lounger with wooden frame and headrest pillow."""
    W, L, H = 15, 9, 8
    wood = hx("#C99660")
    wood_d = hx("#9A6D40")
    blue = hx("#4E96CC")
    cream = hx("#FFF8E8")
    pillow = hx("#F7CF60")

    parts = [
        # Side wooden rails & 4 short sturdy legs (z=0..3)
        _box(W, L, H, 1, 1, 0, 3, 3, 3, wood_d),
        _box(W, L, H, 1, 6, 0, 3, 8, 3, wood_d),
        _box(W, L, H, 12, 1, 0, 14, 3, 3, wood_d),
        _box(W, L, H, 12, 6, 0, 14, 8, 3, wood_d),
        # Wooden bed frame z=2..4
        _box(W, L, H, 1, 1, 2, 14, 8, 4, wood, wood_d),
    ]
    # Reclined striped cushion rising smoothly toward -x headrest
    tp = Plan(W, L)
    tp.fill(2, 2, 13, 7, cream)
    for x in range(2, 13, 2):
        tp.fill(x, 2, x + 1, 7, blue)
    tp.fill(2, 2, 4, 7, pillow)

    sd = Elev(L, H)
    sd.fill(2, 3, 7, 8, blue)

    def fb():
        v = Elev(W, H)
        v.fill(6, 3, 13, 5, cream)      # flat leg rest
        v.fill(4, 4, 7, 6, blue)        # angled lower back
        v.fill(2, 5, 5, 7, cream)       # angled upper back
        v.fill(1, 6, 4, 8, pillow)      # headrest pillow
        return v

    cushion = carve4(tp, sd, fb(), fb())
    slices = _merge(*parts, cushion)
    return {
        "id": "p:deckchair",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_sail():
    """Kamakura sailboat: pointed wooden hull, blue trim, timber mast & billowing white sail."""
    W, L, H = 17, 11, 25
    cy = L // 2
    hull = hx("#C6854E")
    hull_d = hx("#965F34")
    deck = hx("#EAD6B4")
    trim = hx("#437CB8")
    sail = WHITE
    sail_s = hx("#DCE8F2")
    mast = TIMBER

    # 1. Pointed boat hull (bow at +x, stern at -x) z=0..5
    tp_h = Plan(W, L)
    for x in range(1, W - 1):
        t = (x - 1) / (W - 3)
        half_y = 3.5 if t < 0.6 else max(0.8, 3.5 * (1.0 - (t - 0.6) / 0.42))
        y0 = max(1, round(cy - half_y))
        y1 = min(L - 1, round(cy + half_y) + 1)
        tp_h.fill(x, y0, x + 1, y1, deck)
        tp_h.px(x, y0, hull)
        tp_h.px(x, y1 - 1, hull)

    sd_h = Elev(L, H)
    sd_h.fill(2, 0, L - 2, 2, hull_d)
    sd_h.fill(1, 2, L - 1, 5, hull)
    sd_h.paint(1, 3, L - 1, 4, trim)

    def fb_h():
        v = Elev(W, H)
        v.fill(2, 0, W - 3, 2, hull_d)
        v.fill(1, 2, W - 1, 5, hull)
        v.paint(1, 3, W - 1, 4, trim)
        return v

    hull_part = carve4(tp_h, sd_h, fb_h(), fb_h())

    # 2. Sturdy 2x2 timber mast z=4..24 + vermilion pennant
    mast_part = _box(W, L, H, 7, cy - 1, 4, 9, cy + 1, 24, mast, shade(mast, 0.8))
    pennant = _box(W, L, H, 5, cy - 1, 23, 8, cy + 1, 25, VERM)

    # 3. Billowing white triangular mainsail (x=2..7, z=7..22) + foresail jib (x=9..15, z=7..18)
    # 2px thick in Y so sails NEVER blink at 90 degrees!
    tp_s = Plan(W, L)
    tp_s.fill(2, cy - 1, 15, cy + 1, sail)

    sd_s = Elev(L, H)
    sd_s.fill(cy - 1, 7, cy + 1, 22, sail_s)

    def fb_s(back: bool):
        v = Elev(W, H)
        c = sail_s if back else sail
        # Aft mainsail triangle (x=2..8, z=7..22)
        for z in range(7, 22):
            t = (z - 7) / 15.0
            x0 = round(2 + t * 5.0)
            v.fill(x0, z, 8, z + 1, c)
        # Forward jib triangle (x=9..15, z=7..18)
        for z in range(7, 18):
            t = (z - 7) / 11.0
            x1 = round(15 - t * 5.2)
            v.fill(9, z, max(10, x1), z + 1, c)
        return v

    sail_part = carve4(tp_s, sd_s, fb_s(False), fb_s(True))
    slices = _merge(hull_part, mast_part, sail_part, pennant)
    return {
        "id": "k:sail",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_fisher():
    """Japanese coastal fishing boat (gyosen, 2x1) with white cabin, blue trim & fish crates."""
    W, L, H = 31, 15, 17
    cy = L // 2
    hull_w = hx("#F4F7FA")
    hull_s = hx("#D6DEE8")
    blue = hx("#3973B4")
    blue_d = hx("#28558A")
    deck = hx("#C9A270")
    cab_r = hx("#3F6E9C")
    orange = hx("#F08A3C")

    # 1. Pointed coastal fishing hull (bow at +x, stern at -x) z=0..6
    tp_h = Plan(W, L)
    for x in range(1, W - 1):
        t = (x - 1) / (W - 3)
        half_y = 5.6 if t < 0.65 else max(1.0, 5.6 * (1.0 - (t - 0.65) / 0.36))
        y0 = max(1, round(cy - half_y))
        y1 = min(L - 1, round(cy + half_y) + 1)
        tp_h.fill(x, y0, x + 1, y1, deck)
        tp_h.fill(x, y0, x + 1, y0 + 1, hull_w)
        tp_h.fill(x, y1 - 1, x + 1, y1, hull_w)

    east_h = Elev(L, H)
    east_h.fill(2, 0, L - 2, 2, blue_d)
    east_h.fill(1, 2, L - 1, 6, hull_w)
    east_h.paint(1, 2, L - 1, 4, blue)

    west_h = Elev(L, H)
    west_h.fill(2, 0, L - 2, 2, blue_d)
    west_h.fill(1, 2, L - 1, 6, hull_s)
    west_h.paint(1, 2, L - 1, 4, blue)

    def fb_h():
        v = Elev(W, H)
        v.fill(2, 0, W - 3, 2, blue_d)
        v.fill(1, 2, W - 1, 6, hull_w)
        v.paint(1, 2, W - 1, 4, blue)
        v.paint(1, 5, W - 1, 6, VERM)   # crisp red gunwale stripe
        return v

    hull = carve5(tp_h, east_h, west_h, fb_h(), fb_h())

    # 2. Wheelhouse cabin slightly aft of midships (x=8..18, y=3..12, z=5..13)
    tp_c = Plan(W, L)
    tp_c.fill(8, 3, 18, 12, cab_r)
    tp_c.fill(9, 4, 17, 11, hull_w)

    east_c = Elev(L, H)   # Front windshield of wheelhouse (+x)
    east_c.fill(3, 5, 12, 12, hull_w)
    east_c.paint(4, 8, 11, 11, GLASS)
    east_c.paint(4, 10, 6, 11, GLINT)
    east_c.fill(3, 12, 12, 13, cab_r)

    west_c = Elev(L, H)   # Rear wall of wheelhouse (-x)
    west_c.fill(3, 5, 12, 12, hull_s)
    west_c.paint(5, 8, 10, 11, GLASS)
    west_c.fill(3, 12, 12, 13, cab_r)

    def fb_c():
        v = Elev(W, H)
        v.fill(8, 5, 18, 12, hull_w)
        v.paint(10, 8, 16, 11, GLASS)
        v.paint(10, 10, 12, 11, GLINT)
        v.fill(8, 12, 18, 13, cab_r)
        return v

    cabin = carve5(tp_c, east_c, west_c, fb_c(), fb_c())

    # 3. Roof mast/radar (2x2), aft work-deck orange fish crates & bow bollard
    parts = [
        hull,
        cabin,
        _box(W, L, H, 12, cy - 1, 13, 14, cy + 1, 17, WHITE, hull_s),
        _box(W, L, H, 11, cy - 2, 15, 15, cy + 2, 16, VERM),  # beacon/radar crossbar
        _box(W, L, H, 3, 4, 5, 7, 7, 8, orange, shade(orange, 0.85)),
        _box(W, L, H, 3, 8, 5, 7, 11, 8, blue, blue_d),
        _box(W, L, H, 21, cy - 1, 5, 23, cy + 1, 8, orange),  # bow float/crate
    ]
    slices = _merge(*parts)
    return {
        "id": "k:fisher@2x1",
        "vpt": 16,
        "tiles": [2, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_surf_rack():
    """Wooden beach rack holding 3 upright colorful Kamakura surfboards."""
    W, L, H = 15, 11, 16
    wood = hx("#BA8654")
    wood_d = hx("#8D623A")
    boards = [
        (3, hx("#F4B844"), WHITE),    # sunny gold board
        (6, hx("#F07468"), SHOJI),    # coral pink board
        (9, hx("#4FB3C4"), WHITE),    # Kamakura ocean teal board
    ]

    parts = [
        # Wooden A-base & rail bars
        _box(W, L, H, 1, 2, 0, 14, 9, 2, wood_d),
        _box(W, L, H, 1, 2, 2, 3, 4, 9, wood, wood_d),
        _box(W, L, H, 12, 2, 2, 14, 4, 9, wood, wood_d),
        _box(W, L, H, 1, 2, 7, 14, 4, 9, wood, wood_d),  # back support crossbar
    ]

    # Three upright tapered surfboards (each 3px wide x 2px thick -> crisp from every angle!)
    for bx, col, stripe in boards:
        tp = Plan(W, L)
        tp.fill(bx, 4, bx + 3, 7, col)
        sd = Elev(L, H)
        sd.fill(4, 2, 7, 14, col)
        sd.fill(4, 14, 7, 16, col)
        fr = Elev(W, H)
        fr.fill(bx, 2, bx + 3, 13, col)
        fr.fill(bx, 13, bx + 3, 15, col)
        fr.fill(bx + 1, 14, bx + 2, 16, stripe)
        fr.paint(bx + 1, 3, bx + 2, 14, stripe)
        bk = Elev(W, H)
        bk.fill(bx, 2, bx + 3, 15, shade(col, 0.88))
        bk.fill(bx + 1, 14, bx + 2, 16, stripe)
        parts.append(carve4(tp, sd, fr, bk))

    slices = _merge(*parts)
    return {
        "id": "z:surf-rack",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_lifeguard():
    """White beach lifeguard tower on wooden stilts with open lookout & red rescue cross."""
    W, L, H = 15, 15, 25
    wood = hx("#C99660")
    wood_d = hx("#9A6D40")
    wall = hx("#FAFBFD")
    wall_s = hx("#DDE4EC")
    roof = hx("#4E96CC")
    roof_hi = hx("#70B2E2")
    red = VERM

    parts = [
        # 4 sturdy 2x2 wooden stilts z=0..10
        _box(W, L, H, 2, 2, 0, 4, 4, 10, wood, wood_d),
        _box(W, L, H, 11, 2, 0, 13, 4, 10, wood, wood_d),
        _box(W, L, H, 2, 11, 0, 4, 13, 10, wood, wood_d),
        _box(W, L, H, 11, 11, 0, 13, 13, 10, wood, wood_d),
        # Horizontal tie beams at z=4..6
        _box(W, L, H, 3, 2, 4, 12, 4, 6, wood_d),
        _box(W, L, H, 3, 11, 4, 12, 13, 6, wood_d),
        # Wooden walkway platform deck z=9..11
        _box(W, L, H, 1, 1, 9, 14, 14, 11, wood, wood_d),
    ]

    # White lifeguard lookout cabin (x=3..12, y=3..12, z=11..19)
    tp_c = Plan(W, L)
    tp_c.fill(3, 3, 12, 12, wall)

    sd_c = Elev(L, H)
    sd_c.fill(3, 11, 12, 19, wall_s)
    sd_c.paint(5, 14, 10, 18, GLASS)
    sd_c.paint(5, 16, 7, 18, GLINT)

    fr_c = Elev(W, H)
    fr_c.fill(3, 11, 12, 19, wall)
    fr_c.paint(4, 14, 11, 18, GLASS)
    fr_c.paint(4, 16, 6, 18, GLINT)
    # Red lifeguard rescue stripe/buoy emblem below window
    fr_c.paint(5, 12, 10, 13, red)
    fr_c.paint(7, 11, 8, 14, red)

    bk_c = Elev(W, H)
    bk_c.fill(3, 11, 12, 19, wall_s)
    bk_c.paint(5, 14, 10, 18, GLASS)

    parts.append(carve4(tp_c, sd_c, fr_c, bk_c))

    # Overhanging pitched blue beach roof z=19..25
    tp_r = Plan(W, L)
    tp_r.fill(1, 1, 14, 14, roof)
    tp_r.fill(3, 3, 12, 12, roof_hi)
    sd_r = Elev(L, H)
    fb_r = Elev(W, H)
    for dz in range(6):
        ins = dz
        col = roof_hi if dz >= 3 else roof
        sd_r.fill(1 + ins, 19 + dz, 14 - ins, 20 + dz, col)
        fb_r.fill(1 + ins, 19 + dz, 14 - ins, 20 + dz, col)
    parts.append(carve4(tp_r, sd_r, fb_r, fb_r))

    slices = _merge(*parts)
    return {
        "id": "p:lifeguard",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_sandcastle():
    """Golden beach sandcastle with 4 corner turrets, central keep & red flag."""
    W, L, H = 13, 13, 12
    cx = W // 2
    sand = hx("#E8CA8C")
    sand_hi = hx("#F6DFAD")
    sand_d = hx("#C6A468")
    gate = hx("#8D6D44")

    parts = [
        # Mound base z=0..2
        _box(W, L, H, 1, 1, 0, W - 1, L - 1, 2, sand_d),
        # Courtyard curtain walls z=2..5
        _box(W, L, H, 2, 2, 2, W - 2, L - 2, 5, sand, sand_d),
        # 4 corner turrets z=2..8
        _box(W, L, H, 2, 2, 2, 5, 5, 8, sand_hi, sand),
        _box(W, L, H, 8, 2, 2, 11, 5, 8, sand_hi, sand),
        _box(W, L, H, 2, 8, 2, 5, 11, 8, sand_hi, sand),
        _box(W, L, H, 8, 8, 2, 11, 11, 8, sand_hi, sand),
        # Central keep tower z=5..10
        _box(W, L, H, 4, 4, 5, 9, 9, 10, sand_hi, sand),
        # Tiny red beach flag (2x2 base so never blinks) z=10..12
        _box(W, L, H, cx - 1, cx - 1, 10, cx + 2, cx + 1, 12, VERM),
    ]
    slices = _merge(*parts)
    # Dark arched gate entrance on front (+y = 10)
    slices[2:5, 10, 5:8, :3] = gate
    return {
        "id": "p:sandcastle",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_buoy():
    """Red-and-white striped harbor navigation buoy with glowing yellow beacon."""
    W, L, H = 11, 11, 16
    cx = W // 2
    red = VERM
    red_d = VERMD
    lamp = GOLD
    lamp_hi = hx("#FFF4A8")
    dark = hx("#4A4F5E")

    tp = Plan(W, L)
    tp.disc(cx, cx, 4.4, 4.4, red)
    tp.disc(cx, cx, 2.8, 2.8, WHITE)
    tp.disc(cx, cx, 1.4, 1.4, lamp)

    def elev():
        v = Elev(W, H)
        # Wide floating hull drum z=0..6 with white center band
        v.fill(cx - 4, 0, cx + 5, 2, red_d)
        v.fill(cx - 4, 2, cx + 5, 4, WHITE)
        v.fill(cx - 4, 4, cx + 5, 6, red)
        # Tapered tower body z=6..12 (>= 3px wide so sturdy)
        v.fill(cx - 2, 6, cx + 3, 9, red)
        v.fill(cx - 2, 9, cx + 3, 12, WHITE)
        v.paint(cx + 1, 6, cx + 3, 12, red_d)
        # Beacon collar & glowing yellow harbor light z=12..16
        v.fill(cx - 2, 12, cx + 3, 13, dark)
        v.fill(cx - 1, 13, cx + 2, 15, lamp)
        v.paint(cx - 1, 14, cx + 1, 15, lamp_hi)
        v.fill(cx - 1, 15, cx + 2, 16, dark)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "p:buoy",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_barrel():
    """Bulging oak harbor barrel with two dark iron hoops."""
    W, L, H = 9, 9, 11
    cx = W // 2
    wood = hx("#B87E4E")
    wood_hi = hx("#D19A68")
    wood_d = hx("#8D5D38")
    hoop = hx("#434856")

    tp = Plan(W, L)
    tp.disc(cx, cx, 3.6, 3.6, wood_d)
    tp.disc(cx, cx, 2.8, 2.8, wood_hi)

    def elev():
        v = Elev(W, H)
        # Bulging cask silhouette z=0..11
        v.fill(cx - 2, 0, cx + 3, 2, wood_d)
        v.fill(cx - 3, 2, cx + 4, 9, wood)
        v.paint(cx - 2, 2, cx, 9, wood_hi)
        v.paint(cx + 2, 2, cx + 4, 9, wood_d)
        v.fill(cx - 2, 9, cx + 3, 11, wood_d)
        # Two crisp dark iron barrel hoops
        v.paint(cx - 3, 2, cx + 4, 3, hoop)
        v.paint(cx - 3, 8, cx + 4, 9, hoop)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "p:barrel",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_crate():
    """Timber harbor shipping crate with framed battens & diagonal cross-brace."""
    W, L, H = 11, 11, 10
    frame = hx("#C99660")
    frame_hi = hx("#DFB17C")
    panel = hx("#A67546")
    panel_d = hx("#865B34")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, frame_hi)
    tp.fill(2, 2, W - 2, L - 2, panel)
    for i in range(2, W - 2):
        tp.px(i, i, frame)
        tp.px(i, min(L - 3, i + 1), frame)

    def elev():
        v = Elev(W, H)
        v.fill(1, 0, W - 1, H, frame)
        v.paint(2, 1, W - 2, H - 1, panel)
        v.paint(2, 1, W - 2, 2, panel_d)
        # Diagonal brace across panel
        for i in range(2, min(W - 2, H - 1)):
            v.px(i, i, frame_hi)
            if i + 1 < W - 2:
                v.px(i + 1, i, frame)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back)
    return {
        "id": "p:crate",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_tiki_bar():
    """Festive Kamakura beachside tiki bar with bamboo counter, colorful drinks & thatched roof."""
    W, L, H = 15, 15, 19
    bamb = hx("#C9A862")
    bamb_d = hx("#9C7D42")
    bar_top = hx("#8D5B38")
    thatch = hx("#DFB664")
    thatch_hi = hx("#F2D286")
    thatch_d = hx("#B38B42")
    coral = hx("#F06E5B")
    teal = hx("#58B7C4")

    parts = [
        # Bamboo front & side serving counter z=0..6
        _box(W, L, H, 2, 2, 0, 13, 13, 6, bar_top, bamb, bamb, bamb_d),
        # Wooden overhang counter slab z=5..7
        _box(W, L, H, 1, 1, 5, 14, 14, 7, bar_top, shade(bar_top, 0.85)),
        # 4 sturdy 2x2 bamboo corner posts z=7..13
        _box(W, L, H, 2, 2, 7, 4, 4, 13, bamb, bamb_d),
        _box(W, L, H, 11, 2, 7, 13, 4, 13, bamb, bamb_d),
        _box(W, L, H, 2, 11, 7, 4, 13, 13, bamb, bamb_d),
        _box(W, L, H, 11, 11, 7, 13, 13, 13, bamb, bamb_d),
        # Colorful tropical drink mugs/bottles on the bar counter z=7..9
        _box(W, L, H, 5, 9, 7, 7, 11, 9, coral),
        _box(W, L, H, 8, 9, 7, 10, 11, 9, teal),
    ]

    # Layered golden-straw thatched hip roof z=12..19
    tp_r = Plan(W, L)
    tp_r.fill(0, 0, W, L, thatch_d)
    tp_r.fill(1, 1, W - 1, L - 1, thatch)
    tp_r.fill(3, 3, W - 3, L - 3, thatch_hi)
    sd_r = Elev(L, H)
    fb_r = Elev(W, H)
    for dz in range(7):
        ins = dz
        col = thatch_d if dz == 0 else (thatch_hi if dz >= 4 else thatch)
        sd_r.fill(ins, 12 + dz, L - ins, 13 + dz, col)
        fb_r.fill(ins, 12 + dz, W - ins, 13 + dz, col)
    parts.append(carve4(tp_r, sd_r, fb_r, fb_r))

    slices = _merge(*parts)
    # Vertical bamboo slat stripes on the counter walls (z=1..5)
    for x in (4, 7, 10):
        slices[1:5, 12, x, :3] = bamb_d
        slices[1:5, 2, x, :3] = bamb_d
    return {
        "id": "z:tiki-bar",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def build():
    return [
        make_parasol(),
        make_deckchair(),
        make_sail(),
        make_fisher(),
        make_surf_rack(),
        make_lifeguard(),
        make_sandcastle(),
        make_buoy(),
        make_barrel(),
        make_crate(),
        make_tiki_bar(),
    ]
