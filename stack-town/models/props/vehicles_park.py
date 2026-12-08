"""Kamakura vehicles & park props: kei car, local bus, ambulance, fire engine, school bus, grand fountain, gazebo, swing, slide, picnic table, tent, swan boat, rowboat."""
from __future__ import annotations

import numpy as np
from _lib import (
    COPPER, Elev, GLASS, GLINT, GOLD, INK, PLASTER, Plan, SHOJI, SLATE, STONE,
    STONED, TIMBER, VERM, VERMD, WHITE, carve4, carve5, hx, shade,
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


def make_kei_car():
    """Cute rounded two-tone Kamakura kei car (facing +x east via carve5)."""
    W, L, H = 19, 13, 12
    body = hx("#69B4D8")
    body_d = hx("#4B8FB5")
    roof = hx("#FAF4E6")
    roof_s = hx("#E4DBC8")
    tire = hx("#333642")
    hub = hx("#CFD6E0")
    bump = hx("#8E96A4")
    head = hx("#FFF4B2")
    tail = VERM

    tp = Plan(W, L)
    # Rounded footprint (chamfered 4 corners)
    tp.fill(2, 1, W - 2, L - 1, body)
    tp.fill(1, 2, W - 1, L - 2, body)
    # Windshield + roof + rear window visible from above
    tp.fill(5, 2, 13, L - 2, roof)
    tp.paint(12, 2, 14, L - 2, GLASS)
    tp.paint(4, 2, 6, L - 2, GLASS)

    # EAST (+x) = FRONT face of kei car (headlights, grille, windshield)
    east = Elev(L, H)
    east.fill(2, 0, L - 2, 2, tire)
    east.fill(1, 2, L - 1, 7, body)
    east.fill(2, 7, L - 2, 11, roof)
    east.fill(3, 11, L - 3, 12, roof)
    east.paint(1, 2, L - 1, 3, bump)         # front bumper
    east.paint(2, 4, 4, 6, head)             # left headlight
    east.paint(L - 4, 4, L - 2, 6, head)     # right headlight
    east.paint(5, 4, L - 5, 5, INK)          # cute small grille
    east.paint(3, 7, L - 3, 10, GLASS)       # front windshield
    east.paint(3, 9, 5, 10, GLINT)

    # WEST (-x) = REAR face of kei car (taillights, rear glass, bumper)
    west = Elev(L, H)
    west.fill(2, 0, L - 2, 2, tire)
    west.fill(1, 2, L - 1, 7, body_d)
    west.fill(2, 7, L - 2, 11, roof_s)
    west.fill(3, 11, L - 3, 12, roof_s)
    west.paint(1, 2, L - 1, 3, bump)
    west.paint(2, 4, 4, 6, tail)             # left taillight
    west.paint(L - 4, 4, L - 2, 6, tail)     # right taillight
    west.paint(5, 4, L - 5, 5, WHITE)        # yellow/white Japanese kei plate
    west.paint(3, 7, L - 3, 10, GLASS)

    # FRONT (+y) & BACK (-y) = LONG SIDES of kei car (nose on right u=W-1)
    def long_side():
        v = Elev(W, H)
        # Wheels (z=0..4)
        v.fill(3, 0, 7, 4, tire)
        v.fill(12, 0, 16, 4, tire)
        # Lower body z=2..7
        v.fill(1, 2, W - 1, 7, body)
        # Re-paint wheel arches & bright hubcaps
        v.paint(3, 1, 7, 4, tire)
        v.paint(4, 1, 6, 3, hub)
        v.paint(12, 1, 16, 4, tire)
        v.paint(13, 1, 15, 3, hub)
        # Cabin greenhouse z=7..12 (stepped in from hood & rear)
        v.fill(4, 7, 14, 11, roof)
        v.fill(5, 11, 13, 12, roof)
        # Side windows
        v.paint(5, 7, 9, 10, GLASS)
        v.paint(10, 7, 13, 10, GLASS)
        v.paint(10, 9, 11, 10, GLINT)
        # Side trim stripe & lights peeking on corners
        v.paint(1, 4, 2, 6, tail)
        v.paint(W - 2, 4, W - 1, 6, head)
        return v

    front, back = long_side(), long_side()
    slices = carve5(tp, east, west, front, back)
    return {
        "id": "k:car/car",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", east.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def _make_bus_base(mid: str, *, lower_c, upper_c, stripe_c, roof_c,
                   cross=False, beacon_c=None, ladder=False, hood_step=False):
    """Shared 2x1 (31x15) bus / emergency vehicle builder facing +x east via carve5."""
    W, L, H = 31, 15, 17 if ladder else 16
    tire = hx("#323540")
    hub = hx("#CFD6E0")
    bump = hx("#7A8292")
    head = hx("#FFF4B2")
    tail = VERM
    silver = hx("#DCE3EC")
    silver_d = hx("#A6B0BE")

    tp = Plan(W, L)
    tp.fill(2, 1, W - 2, L - 1, roof_c)
    tp.fill(1, 2, W - 1, L - 2, roof_c)
    if ladder:
        # Silver extendable roof ladder with dark rung gaps + red cab beacon
        tp.fill(2, 5, 21, L - 5, silver)
        for rx in range(4, 20, 3):
            tp.fill(rx, 6, rx + 2, L - 6, silver_d)
        tp.fill(23, 4, 26, L - 4, beacon_c)
    elif beacon_c:
        tp.fill(23, 4, 26, L - 4, beacon_c)
    else:
        # Rooftop AC unit / safety hatch
        tp.fill(10, 4, 21, L - 4, shade(roof_c, 0.9))

    # EAST (+x) = FRONT face
    east = Elev(L, H)
    east.fill(2, 0, L - 2, 2, tire)
    east.fill(1, 2, L - 1, 14, upper_c)
    east.fill(2, 14, L - 2, 15, roof_c)
    east.paint(1, 2, L - 1, 7, lower_c)
    if stripe_c:
        east.paint(1, 6, L - 1, 8, stripe_c)
    east.paint(1, 2, L - 1, 3, bump)
    east.paint(2, 4, 4, 6, head)
    east.paint(L - 4, 4, L - 2, 6, head)
    east.paint(5, 4, L - 5, 6, silver if ladder else INK)
    # Panoramic front windshield
    east.paint(2, 8, L - 2, 12, GLASS)
    east.paint(3, 11, 6, 12, GLINT)
    if not beacon_c:
        # Illuminated destination sign box above windshield
        east.paint(4, 13, L - 4, 14, hx("#363A48"))
        east.paint(5, 13, L - 5, 14, GOLD)
    if beacon_c:
        east.fill(4, 15, L - 4, 16, beacon_c)
    if ladder:
        east.fill(5, 15, L - 5, 17, silver)

    # WEST (-x) = REAR face (exact same silhouette as east!)
    west = Elev(L, H)
    west.fill(2, 0, L - 2, 2, tire)
    west.fill(1, 2, L - 1, 14, shade(upper_c, 0.92))
    west.fill(2, 14, L - 2, 15, shade(roof_c, 0.92))
    west.paint(1, 2, L - 1, 7, shade(lower_c, 0.92))
    if stripe_c:
        west.paint(1, 6, L - 1, 8, stripe_c)
    west.paint(1, 2, L - 1, 3, bump)
    west.paint(2, 4, 4, 6, tail)
    west.paint(L - 4, 4, L - 2, 6, tail)
    west.paint(3, 9, L - 3, 12, silver_d if ladder else GLASS)
    if beacon_c:
        west.fill(4, 15, L - 4, 16, beacon_c)
    if ladder:
        west.fill(5, 15, L - 5, 17, silver)

    def long_side(curb: bool):
        v = Elev(W, H)
        # Wheels z=0..5
        v.fill(5, 0, 10, 5, tire)
        v.fill(21, 0, 26, 5, tire)
        # Main bus/truck body z=2..14
        v.fill(1, 2, W - 1, 14, upper_c)
        if hood_step:
            # Slightly stepped yellow school-bus hood at front (+x = W-5..W-1)
            v.clear(W - 4, 9, W, 15)
        v.fill(2, 14, W - (5 if hood_step else 2), 15, roof_c)
        v.paint(1, 2, W - 1, 7, lower_c)
        if stripe_c:
            v.paint(1, 6, W - 1, 8, stripe_c)
        # Re-paint wheels & hubcaps
        for wx in (5, 21):
            v.paint(wx, 1, wx + 5, 5, tire)
            v.paint(wx + 1, 1, wx + 4, 4, hub)
        if ladder:
            # Fire engine: front cab window + silver equipment shutters + roof ladder!
            v.paint(22, 8, 28, 12, GLASS)
            v.paint(22, 11, 24, 12, GLINT)
            v.paint(4, 5, 11, 11, silver)
            v.paint(13, 5, 19, 11, silver)
            v.paint(4, 7, 11, 8, silver_d)
            v.paint(13, 7, 19, 8, silver_d)
            # Red beacon on front cab roof
            v.fill(23, 15, 26, 17, VERM)
            # Extendable silver ladder rack along rear roof (x=2..21, z=15..17)
            v.fill(2, 15, 21, 17, silver)
            for rx in range(4, 20, 3):
                v.paint(rx, 15, rx + 1, 17, silver_d)
        elif cross:
            # Ambulance: cab window + bold red cross emblem + red roof beacon
            v.paint(22, 8, 28, 12, GLASS)
            v.paint(22, 11, 24, 12, GLINT)
            v.paint(11, 8, 17, 13, WHITE)
            v.paint(13, 8, 15, 13, VERM)
            v.paint(11, 10, 17, 11, VERM)
            v.fill(23, 15, 26, 16, VERM)
        else:
            # Passenger bus: row of panoramic side windows
            win_end = W - 5 if hood_step else W - 2
            for wx in range(3, win_end - 3, 5):
                v.paint(wx, 8, wx + 4, 12, GLASS)
                v.paint(wx, 11, wx + 2, 12, GLINT)
            if curb:
                # Front passenger door on curbside
                dx = W - 8 if hood_step else W - 6
                v.paint(dx, 3, dx + 3, 12, GLASS)
                v.paint(dx, 3, dx + 3, 6, shade(lower_c, 0.82))
        # Corner headlights/taillights
        v.paint(1, 4, 2, 6, tail)
        v.paint(W - 2, 4, W - 1, 6, head)
        return v

    front, back = long_side(True), long_side(False)
    slices = carve5(tp, east, west, front, back)
    if beacon_c and not ladder:
        # Keep roof beacon crisp & localized over cab
        slices[15:, :, :20] = 0
    return {
        "id": mid,
        "vpt": 16,
        "tiles": [2, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", east.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_bus():
    return _make_bus_base(
        "k:car/bus@2x1",
        lower_c=hx("#4A85BC"),
        upper_c=hx("#FAF2DE"),
        stripe_c=hx("#E86E50"),
        roof_c=hx("#E8E2D4"),
    )


def make_ambulance():
    return _make_bus_base(
        "z:ambulance@2x1",
        lower_c=hx("#F4F7FA"),
        upper_c=hx("#FFFFFF"),
        stripe_c=VERM,
        roof_c=hx("#E8EEF5"),
        cross=True,
        beacon_c=VERM,
    )


def make_fire_engine():
    return _make_bus_base(
        "z:fire-engine@2x1",
        lower_c=hx("#D63C32"),
        upper_c=hx("#E64A3E"),
        stripe_c=GOLD,
        roof_c=hx("#C4322A"),
        beacon_c=VERM,
        ladder=True,
    )


def make_school_bus():
    return _make_bus_base(
        "z:school-bus@2x1",
        lower_c=hx("#F2B830"),
        upper_c=hx("#F8CC48"),
        stripe_c=hx("#383E4C"),
        roof_c=hx("#FCE07A"),
        hood_step=True,
    )


def make_grand_fountain():
    """Grand 2x2 tiered stone fountain with sparkling turquoise water & spray plume."""
    W, L, H = 31, 31, 21
    cx = W // 2
    st = STONE
    st_d = STONED
    st_hi = hx("#DFDBD2")
    water = hx("#5AC8DE")
    water_hi = hx("#9AE8F5")
    foam = hx("#EFFBFD")

    tp = Plan(W, L)
    tp.disc(cx, cx, 13.6, 13.6, st_hi)
    tp.disc(cx, cx, 11.4, 11.4, water)
    tp.disc(cx, cx, 9.2, 9.2, water_hi)
    tp.disc(cx, cx, 6.2, 6.2, st_hi)
    tp.disc(cx, cx, 4.6, 4.6, water_hi)
    tp.disc(cx, cx, 2.4, 2.4, foam)

    def elev():
        v = Elev(W, H)
        # Wide carved outer stone basin z=0..6
        v.fill(cx - 14, 0, cx + 15, 2, st_d)
        v.fill(cx - 13, 2, cx + 14, 5, st)
        v.fill(cx - 14, 5, cx + 15, 6, st_hi)
        # Central sculpted stone column z=5..12
        v.fill(cx - 4, 5, cx + 5, 7, st_d)
        v.fill(cx - 3, 7, cx + 4, 11, st)
        # Mid-tier stone bowl z=11..14 with cascading aqua water
        v.fill(cx - 7, 11, cx + 8, 12, st_d)
        v.fill(cx - 6, 12, cx + 7, 14, st_hi)
        v.paint(cx - 5, 13, cx + 6, 14, water_hi)
        # Upper spire spout z=14..18
        v.fill(cx - 2, 14, cx + 3, 18, st)
        # Sparkling foaming water plume cresting at top z=17..21
        v.fill(cx - 4, 17, cx + 5, 19, water_hi)
        v.fill(cx - 3, 19, cx + 4, 20, foam)
        v.fill(cx - 1, 20, cx + 2, 21, foam)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    # Paint sparkling turquoise water inside the sunken outer basin at z=4..5!
    yy, xx = np.ogrid[:L, :W]
    rad = np.hypot(xx - cx, yy - cx)
    basin_w = (rad > 3.5) & (rad <= 11.4)
    slices[5, basin_w, :3] = water
    slices[5, (rad > 5.0) & (rad <= 8.5), :3] = water_hi
    slices[5, (rad > 6.5) & (rad <= 7.4), :3] = foam
    # Paint water rim on mid bowl z=13
    mid_w = (rad > 2.2) & (rad <= 5.2)
    slices[13, mid_w, :3] = water_hi
    return {
        "id": "z:grand-fountain@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_gazebo():
    """Octagonal/round Kamakura park gazebo with white columns & verdigris copper dome roof."""
    W, L, H = 15, 15, 22
    cx = W // 2
    base = STONE
    base_d = STONED
    post = hx("#FBF8F0")
    post_s = hx("#DFD9CC")
    roof = COPPER
    roof_hi = hx("#8CC9B5")
    roof_lo = hx("#4E8876")

    # 1. Round stone plinth z=0..3
    tp_b = Plan(W, L)
    tp_b.disc(cx, cx, 6.4, 6.4, base)
    sd_b = Elev(L, H)
    sd_b.fill(1, 0, L - 1, 2, base_d)
    sd_b.fill(1, 2, L - 1, 3, base)
    fb_b = Elev(W, H)
    fb_b.fill(1, 0, W - 1, 2, base_d)
    fb_b.fill(1, 2, W - 1, 3, base)
    plinth = carve4(tp_b, sd_b, fb_b, fb_b, round_=True)

    # 2. Four sturdy 2x2 white corner columns + decorative low white railings (open front)
    parts = [
        plinth,
        _box(W, L, H, 3, 3, 3, 5, 5, 13, post, post_s),
        _box(W, L, H, 10, 3, 3, 12, 5, 13, post, post_s),
        _box(W, L, H, 3, 10, 3, 5, 12, 13, post, post_s),
        _box(W, L, H, 10, 10, 3, 12, 12, 13, post, post_s),
        # Low railings on back & left/right sides z=3..6
        _box(W, L, H, 4, 3, 3, 11, 5, 6, post_s),
        _box(W, L, H, 3, 4, 3, 5, 11, 6, post_s),
        _box(W, L, H, 10, 4, 3, 12, 11, 6, post_s),
    ]

    # 3. Graceful conical verdigris copper roof (round_=True) + gold finial z=13..22
    tp_r = Plan(W, L)
    tp_r.disc(cx, cx, 7.0, 7.0, roof_lo)
    tp_r.disc(cx, cx, 5.2, 5.2, roof)
    tp_r.disc(cx, cx, 2.8, 2.8, roof_hi)
    tp_r.disc(cx, cx, 1.1, 1.1, GOLD)

    def elev_r():
        v = Elev(W, H)
        for dz, r in [(13, 7), (14, 7), (15, 6), (16, 5), (17, 4), (18, 3), (19, 2), (20, 1)]:
            col = roof_lo if dz == 13 else (roof_hi if dz >= 17 else roof)
            v.fill(cx - r, dz, cx + r + 1, dz + 1, col)
        v.fill(cx - 1, 20, cx + 2, 22, GOLD)
        return v

    parts.append(carve4(tp_r, elev_r(), elev_r(), elev_r(), round_=True))
    slices = _merge(*parts)
    return {
        "id": "z:gazebo",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_swing():
    """Park A-frame swing set with two colorful hanging seats."""
    W, L, H = 15, 11, 16
    cy = L // 2
    frame = hx("#4B94B8")
    frame_d = hx("#356E8C")
    chain = hx("#C8D0DC")
    seat1 = hx("#F28858")
    seat2 = GOLD

    parts = [
        # Top horizontal steel crossbar z=14..16 (2px thick)
        _box(W, L, H, 1, cy - 1, 14, 14, cy + 1, 16, frame, frame_d),
    ]
    # Left & right A-frame legs sloping outward toward front/back (each 2x2 so zero flicker!)
    for sx in (1, 12):
        for z in range(0, 14, 2):
            t = z / 14.0
            dy = round((1.0 - t) * 3.0)
            parts.append(_box(W, L, H, sx, cy - 1 - dy, z, sx + 2, cy + 1 - dy, z + 2, frame, frame_d))
            parts.append(_box(W, L, H, sx, cy - 1 + dy, z, sx + 2, cy + 1 + dy, z + 2, frame, frame_d))

    # Two hanging chains (2x2) + two bright swing seats at z=4..6
    parts.append(_box(W, L, H, 4, cy - 1, 5, 6, cy + 1, 14, chain))
    parts.append(_box(W, L, H, 9, cy - 1, 5, 11, cy + 1, 14, chain))
    parts.append(_box(W, L, H, 3, cy - 2, 4, 7, cy + 2, 6, seat1, shade(seat1, 0.85)))
    parts.append(_box(W, L, H, 8, cy - 2, 4, 12, cy + 2, 6, seat2, shade(seat2, 0.85)))

    slices = _merge(*parts)
    return {
        "id": "p:swing",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_slide():
    """Park playground slide with climbing ladder tower & curved yellow/silver chute."""
    W, L, H = 15, 11, 15
    frame = hx("#E86B54")
    frame_d = hx("#B84D3C")
    chute = GOLD
    chute_hi = hx("#FFE384")
    rail = hx("#4E96CC")

    parts = [
        # Ladder tower on left (-x = 1..5, y=3..8, z=0..14)
        _box(W, L, H, 1, 3, 0, 3, 5, 14, frame, frame_d),
        _box(W, L, H, 1, 6, 0, 3, 8, 14, frame, frame_d),
        _box(W, L, H, 4, 3, 0, 6, 5, 14, frame, frame_d),
        _box(W, L, H, 4, 6, 0, 6, 8, 14, frame, frame_d),
        # Ladder rungs z=3, 6, 9
        _box(W, L, H, 1, 3, 3, 3, 8, 4, rail),
        _box(W, L, H, 1, 3, 6, 3, 8, 7, rail),
        _box(W, L, H, 1, 3, 9, 3, 8, 10, rail),
        # Top deck platform z=10..12 & safety top bars z=13..15
        _box(W, L, H, 1, 3, 10, 6, 8, 12, chute, frame_d),
        _box(W, L, H, 1, 3, 13, 6, 5, 15, rail),
        _box(W, L, H, 1, 6, 13, 6, 8, 15, rail),
    ]
    # Sweeping slide chute descending smoothly from x=5 (z=10) to x=14 (z=1)
    for step in range(9):
        x = 5 + step
        z = max(1, 10 - step)
        parts.append(_box(W, L, H, x, 3, z, x + 2, 8, z + 2, chute_hi, chute))
        # Raised blue side guards along slide edges
        parts.append(_box(W, L, H, x, 3, z + 1, x + 2, 4, z + 3, rail))
        parts.append(_box(W, L, H, x, 7, z + 1, x + 2, 8, z + 3, rail))
    # Support post under chute exit
    parts.append(_box(W, L, H, 11, 4, 0, 13, 7, 3, frame_d))

    slices = _merge(*parts)
    return {
        "id": "p:slide",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_picnic_table():
    """Wooden park picnic table with slatted tabletop & twin side benches."""
    W, L, H = 15, 13, 9
    wood = hx("#C28A56")
    wood_hi = hx("#D9A672")
    wood_d = hx("#92633B")

    parts = [
        # Two sturdy wooden leg frames at x=3..5 and x=10..12
        _box(W, L, H, 3, 2, 0, 5, 11, 3, wood_d),
        _box(W, L, H, 10, 2, 0, 12, 11, 3, wood_d),
        _box(W, L, H, 3, 4, 3, 5, 9, 7, wood_d),
        _box(W, L, H, 10, 4, 3, 12, 9, 7, wood_d),
        # Twin side benches along -y and +y (z=3..5)
        _box(W, L, H, 1, 1, 3, 14, 4, 5, wood_hi, wood),
        _box(W, L, H, 1, 9, 3, 14, 12, 5, wood_hi, wood),
        # Wide slatted tabletop (y=4..9, z=7..9)
        _box(W, L, H, 1, 4, 7, 14, 9, 9, wood_hi, wood),
    ]
    slices = _merge(*parts)
    # Subtle plank seam line down center of tabletop
    slices[8, 6, 1:14, :3] = wood_d
    return {
        "id": "z:picnic-table",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_tent():
    """Cozy orange-and-cream pitched ridge camping tent with dark open doorway."""
    W, L, H = 15, 15, 14
    cx = W // 2
    canvas = hx("#EE8648")
    canvas_d = hx("#C66432")
    cream = hx("#FAF2DF")
    base = hx("#4E5664")
    door = hx("#2D2B38")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, canvas)
    tp.fill(cx - 1, 1, cx + 2, L - 1, cream)   # cream ridge stripe along top

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, 2, base)
    sd.fill(1, 2, L - 1, 13, canvas_d)
    sd.paint(1, 11, L - 1, 13, cream)
    sd.fill(2, 13, L - 2, 14, TIMBER)         # ridge pole

    def fb(is_front: bool):
        v = Elev(W, H)
        v.fill(1, 0, W - 1, 2, base)
        for z in range(2, 14):
            t = (z - 2) / 11.0
            half = max(1, round(6.2 * (1.0 - t * 0.85)))
            col = cream if z >= 11 else canvas
            v.fill(cx - half, z, cx + half + 1, z + 1, col)
        if is_front:
            # Dark triangular tent opening flap
            for z in range(2, 9):
                half = max(1, round(3.0 * (1.0 - (z - 2) / 7.0)))
                v.paint(cx - half, z, cx + half + 1, z + 1, door)
        return v

    front, back = fb(True), fb(False)
    slices = carve4(tp, sd, front, back)
    return {
        "id": "p:tent",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_swan_boat():
    """Adorable white park pedal swan boat with arching neck, orange beak & blue seats."""
    W, L, H = 15, 11, 14
    cy = L // 2
    white = hx("#FAFBFD")
    shade_w = hx("#DCE4EE")
    seat = hx("#58A8D8")
    beak = hx("#F28632")
    crown = GOLD

    # 1. Rounded white swan hull with folded wing ridges z=0..6
    tp_h = Plan(W, L)
    tp_h.disc(6.5, cy, 5.8, 4.4, white)
    tp_h.fill(3, 3, 9, 8, seat)   # recessed blue cockpit bench

    sd_h = Elev(L, H)
    sd_h.fill(1, 0, L - 1, 5, white)
    sd_h.paint(1, 0, L - 1, 2, shade_w)
    sd_h.fill(1, 5, 3, 7, white)  # raised wing ridges on left/right sides
    sd_h.fill(L - 3, 5, L - 1, 7, white)

    fb_h = Elev(W, H)
    fb_h.fill(1, 0, 12, 5, white)
    fb_h.paint(1, 0, 12, 2, shade_w)
    fb_h.fill(3, 5, 10, 7, white)  # curved wing arch

    hull = carve4(tp_h, sd_h, fb_h, fb_h)
    # Paint recessed blue cockpit interior cleanly at z=4..5
    hull[4:6, 3:8, 4:9, :3] = seat

    # 2. Graceful curving white swan neck + head + orange beak at bow (+x = 10..14)
    parts = [
        hull,
        _box(W, L, H, 10, cy - 1, 4, 12, cy + 1, 10, white, shade_w),  # upright neck (2x2)
        _box(W, L, H, 10, cy - 1, 10, 13, cy + 1, 13, white, shade_w), # swan head
        _box(W, L, H, 13, cy - 1, 10, 15, cy + 1, 12, beak),           # orange swan beak!
        _box(W, L, H, 10, cy - 1, 13, 12, cy + 1, 14, crown),          # tiny gold crown
    ]
    slices = _merge(*parts)
    # Cute dark eyes on left & right of swan head
    slices[11, cy - 1, 12, :3] = INK
    slices[11, cy, 12, :3] = INK
    return {
        "id": "z:swan-boat",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_rowboat():
    """Classic pointed wooden park rowboat with interior benches & resting oars."""
    W, L, H = 15, 9, 7
    cy = L // 2
    wood = hx("#BA7D48")
    wood_d = hx("#8D5B32")
    wood_hi = hx("#D6A06A")
    trim = hx("#F7EFE0")
    oar = hx("#E2C694")

    tp = Plan(W, L)
    for x in range(1, W - 1):
        t = (x - 1) / (W - 3)
        # Tapered at both bow (+x) and stern (-x)
        half = 3.2 * min(1.0, min(t, 1.0 - t) / 0.28)
        half = max(0.8, half)
        y0 = max(1, round(cy - half))
        y1 = min(L - 1, round(cy + half) + 1)
        tp.fill(x, y0, x + 1, y1, wood_d)
        tp.px(x, y0, trim)
        tp.px(x, y1 - 1, trim)

    sd = Elev(L, H)
    sd.fill(2, 0, L - 2, 2, wood_d)
    sd.fill(1, 2, L - 1, 5, wood)
    sd.paint(1, 4, L - 1, 5, trim)

    fb = Elev(W, H)
    fb.fill(2, 0, W - 2, 2, wood_d)
    fb.fill(1, 2, W - 1, 5, wood)
    fb.paint(1, 4, W - 1, 5, trim)

    hull = carve4(tp, sd, fb, fb)
    # Hollow interior slightly at z=4 and add two crisp benches + resting oars
    hull[4, 2:L - 2, 3:W - 3] = 0
    benches = [
        hull,
        _box(W, L, H, 4, 2, 3, 6, L - 2, 5, wood_hi, wood),
        _box(W, L, H, 9, 2, 3, 11, L - 2, 5, wood_hi, wood),
        # Resting oar blades along the sides (z=5..6)
        _box(W, L, H, 3, 1, 5, 11, 2, 6, oar),
        _box(W, L, H, 3, L - 2, 5, 11, L - 1, 6, oar),
    ]
    slices = _merge(*benches)
    return {
        "id": "z:rowboat",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def build():
    return [
        make_kei_car(),
        make_bus(),
        make_ambulance(),
        make_fire_engine(),
        make_school_bus(),
        make_grand_fountain(),
        make_gazebo(),
        make_swing(),
        make_slide(),
        make_picnic_table(),
        make_tent(),
        make_swan_boat(),
        make_rowboat(),
    ]
