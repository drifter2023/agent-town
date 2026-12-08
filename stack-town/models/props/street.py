"""Kamakura street furniture & kiosks: lamp, bench, cafetable, sandwich, bikes, scooter, vending, postbox, busstop, ticket, atm, noticeboard, forsale, street-clock, police-box."""
from __future__ import annotations

import numpy as np
from _lib import (
    Elev, GLASS, GLINT, GOLD, INK, PLASTER, Plan, SHOJI, SLATE, STONE, STONED,
    TIMBER, VERM, VERMD, WHITE, carve4, carve5, hx, shade,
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


def make_lamp():
    """Japanese heritage streetlamp: dark iron post (>=2px wide, centered) & warm glowing lantern."""
    W, L, H = 9, 9, 25
    cx = W // 2
    iron = hx("#3E4352")
    iron_hi = hx("#586074")
    iron_d = hx("#2B2E3A")
    glow = hx("#FFE694")
    glow_hi = hx("#FFF8D6")

    tp = Plan(W, L)
    tp.disc(cx, cx, 3.6, 3.6, iron_d)
    tp.disc(cx, cx, 2.5, 2.5, iron)
    tp.disc(cx, cx, 1.3, 1.3, iron_hi)

    def elev():
        v = Elev(W, H)
        # Fluted octagonal base z=0..5
        v.fill(cx - 2, 0, cx + 3, 2, iron_d)
        v.fill(cx - 2, 2, cx + 3, 4, iron)
        v.fill(cx - 1, 4, cx + 2, 17, iron)
        v.paint(cx - 1, 4, cx, 17, iron_hi)
        # Decorative iron collar z=16..18
        v.fill(cx - 2, 16, cx + 3, 18, iron_d)
        # Warm glowing glass lantern head z=18..23
        v.fill(cx - 2, 18, cx + 3, 23, glow)
        v.paint(cx - 1, 19, cx + 2, 22, glow_hi)
        v.paint(cx - 2, 18, cx - 1, 23, iron)
        v.paint(cx + 2, 18, cx + 3, 23, iron_d)
        # Curved cap & finial z=23..25
        v.fill(cx - 3, 23, cx + 4, 24, iron_d)
        v.fill(cx - 1, 24, cx + 2, 25, iron_hi)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "k:lamp",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_bench():
    """Wooden park bench with dark iron legs/armrests and slatted backrest."""
    W, L, H = 15, 9, 9
    iron = hx("#444858")
    wood = hx("#B87E52")
    wood_hi = hx("#D19A6C")
    wood_d = hx("#8D5D3B")

    parts = [
        # Two sturdy 2px iron end-legs + armrests (x=1..3 and x=12..14)
        _box(W, L, H, 1, 2, 0, 3, 7, 4, iron),
        _box(W, L, H, 12, 2, 0, 14, 7, 4, iron),
        _box(W, L, H, 1, 2, 4, 3, 7, 6, iron),
        _box(W, L, H, 12, 2, 4, 14, 7, 6, iron),
        # Wooden seat deck z=3..5
        _box(W, L, H, 2, 3, 3, 13, 7, 5, wood_hi, wood, wood, wood_d),
        # Backrest wooden slats at back edge (y=2..4, z=5..9)
        _box(W, L, H, 2, 2, 5, 13, 4, 9, wood_hi, wood, wood, wood_d),
    ]
    # Subtle plank gap stripe on backrest
    slices = _merge(*parts)
    slices[6, 2:4, 2:13, :3] = wood_d
    return {
        "id": "p:bench",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_cafetable():
    """Round bistro table with dark pedestal + two matching cafe chairs."""
    W, L, H = 15, 15, 10
    cx, cy = W // 2, L // 2
    iron = hx("#434857")
    iron_d = hx("#2F3340")
    top_c = hx("#FAF4E8")
    top_rim = hx("#DDD2BE")
    chair_w = hx("#C98E5E")
    chair_d = hx("#9C6B44")
    cup = VERM

    # Round bistro table carved with round_=True
    tp = Plan(W, L)
    tp.disc(cx, cy, 3.4, 3.4, top_rim)
    tp.disc(cx, cy, 2.7, 2.7, top_c)
    tp.fill(cx - 1, cy - 1, cx + 1, cy + 1, cup)  # tiny coffee cup accent on table!

    def elev_t():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 1, iron_d)
        v.fill(cx - 1, 1, cx + 2, 6, iron)
        v.fill(cx - 3, 6, cx + 4, 7, top_rim)
        v.fill(cx - 3, 7, cx + 4, 8, top_c)
        return v

    table = carve4(tp, elev_t(), elev_t(), elev_t(), round_=True)

    # Left chair (x=1..4) facing table (+x), right chair (x=11..14) facing table (-x)
    parts = [
        table,
        # Left chair: sturdy legs, wood seat, backrest at x=1..3
        _box(W, L, H, 1, cy - 2, 0, 4, cy + 2, 2, iron_d),
        _box(W, L, H, 1, cy - 2, 2, 4, cy + 2, 4, chair_w, chair_d),
        _box(W, L, H, 1, cy - 2, 4, 3, cy + 2, 9, iron, iron_d),
        # Right chair: sturdy legs, wood seat, backrest at x=12..14
        _box(W, L, H, 11, cy - 2, 0, 14, cy + 2, 2, iron_d),
        _box(W, L, H, 11, cy - 2, 2, 14, cy + 2, 4, chair_w, chair_d),
        _box(W, L, H, 12, cy - 2, 4, 14, cy + 2, 9, iron, iron_d),
    ]
    slices = _merge(*parts)
    return {
        "id": "p:cafetable",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_sandwich():
    """Cafe A-frame chalkboard sign with wooden border and chalk menu motif."""
    W, L, H = 9, 9, 11
    wood = hx("#BA8250")
    wood_d = hx("#8E5F38")
    board = hx("#364542")
    chalk = SHOJI
    accent = hx("#F2927A")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, wood)

    # Side view clearly carves the A-frame triangle with open gap underneath!
    sd = Elev(L, H)
    for z in range(0, H):
        t = z / (H - 1)
        ins = round(t * 2.6)
        u0, u1 = 1 + ins, L - 1 - ins
        if z < 5:
            # Two angled legs (each 2px thick) with daylight in middle
            sd.fill(u0, z, u0 + 2, z + 1, wood)
            sd.fill(u1 - 2, z, u1, z + 1, wood_d)
        else:
            sd.fill(u0, z, u1, z + 1, wood)

    def fb():
        v = Elev(W, H)
        v.fill(1, 0, 3, 2, wood_d)
        v.fill(W - 3, 0, W - 1, 2, wood_d)
        v.fill(1, 2, W - 1, H, wood)
        # Chalkboard slate interior
        v.paint(2, 3, W - 2, H - 1, board)
        # Cute bold chalk icon (coffee cup + 2 menu lines, no unreadable tiny text)
        v.paint(3, 7, 6, 9, accent)
        v.paint(3, 5, 6, 6, chalk)
        v.paint(3, 3, 5, 4, chalk)
        return v

    front, back = fb(), fb()
    slices = carve4(tp, sd, front, back)
    return {
        "id": "p:sandwich",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_bike():
    """Cute Japanese mamachari commuter bicycle with mint frame & front basket."""
    W, L, H = 15, 7, 10
    cy = L // 2
    tire = hx("#363844")
    rim = hx("#CFD6E0")
    frame = hx("#58B7B0")
    frame_hi = hx("#82D4CC")
    saddle = hx("#7A4D36")
    basket = hx("#CFA068")
    basket_d = hx("#A67A48")

    # Carve sturdy 2px-wide bicycle along X (facing +x right)
    parts = [
        # Rear wheel (x=1..6, z=0..5) & front wheel (x=9..14, z=0..5)
        _box(W, L, H, 2, cy - 1, 0, 5, cy + 1, 5, tire),
        _box(W, L, H, 1, cy - 1, 1, 6, cy + 1, 4, tire),
        _box(W, L, H, 3, cy - 1, 2, 4, cy + 1, 3, rim),
        _box(W, L, H, 10, cy - 1, 0, 13, cy + 1, 5, tire),
        _box(W, L, H, 9, cy - 1, 1, 14, cy + 1, 4, tire),
        _box(W, L, H, 11, cy - 1, 2, 12, cy + 1, 3, rim),
        # Step-through frame & rear rack
        _box(W, L, H, 4, cy - 1, 2, 11, cy + 1, 4, frame),
        _box(W, L, H, 5, cy - 1, 4, 7, cy + 1, 7, frame_hi),   # seat post
        _box(W, L, H, 9, cy - 1, 4, 11, cy + 1, 9, frame_hi),  # steering column
        # Brown saddle
        _box(W, L, H, 4, cy - 1, 7, 7, cy + 1, 8, saddle),
        # Wide handlebars (y=1..6, z=8..10, 2px thick in X)
        _box(W, L, H, 9, 1, 8, 11, 6, 10, rim, tire),
        # Front wicker basket (x=11..14, y=2..5, z=5..8)
        _box(W, L, H, 11, 2, 5, 14, 5, 8, basket, basket_d),
    ]
    slices = _merge(*parts)
    return {
        "id": "p:bike",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_bikerack():
    """Steel bicycle rack with three U-loops and a parked commuter bike."""
    W, L, H = 15, 11, 8
    base = STONED
    steel = hx("#B4BECB")
    steel_d = hx("#7B8596")
    tire = hx("#363844")
    bike_c = hx("#E86E58")

    parts = [
        # Ground rail bar
        _box(W, L, H, 1, 2, 0, W - 1, 9, 1, base),
    ]
    # Three U-hoop rack arches spaced along X
    for rx in (2, 7, 11):
        parts.append(_box(W, L, H, rx, 2, 1, rx + 2, 4, 5, steel, steel_d))
        parts.append(_box(W, L, H, rx, 7, 1, rx + 2, 9, 5, steel, steel_d))
        parts.append(_box(W, L, H, rx, 2, 4, rx + 2, 9, 6, steel, steel_d))

    # One coral bike parked neatly in the middle slot (along Y)
    parts.append(_box(W, L, H, 5, 1, 1, 7, 4, 4, tire))
    parts.append(_box(W, L, H, 5, 7, 1, 7, 10, 4, tire))
    parts.append(_box(W, L, H, 5, 3, 3, 7, 8, 6, bike_c))
    parts.append(_box(W, L, H, 4, 7, 6, 8, 9, 8, steel))

    slices = _merge(*parts)
    return {
        "id": "p:bikerack",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_scooter():
    """Retro Japanese pastel scooter with round headlight & step-through apron."""
    W, L, H = 15, 7, 10
    cy = L // 2
    tire = hx("#363844")
    body = hx("#F7E6C2")
    body_s = hx("#DEC89E")
    accent = hx("#58B7C4")
    seat = hx("#694635")
    lamp = hx("#FFF4B8")

    parts = [
        # Chunky tires (2px wide)
        _box(W, L, H, 2, cy - 1, 0, 5, cy + 1, 4, tire),
        _box(W, L, H, 10, cy - 1, 0, 13, cy + 1, 4, tire),
        # Rear engine cowling & step-through floorboard
        _box(W, L, H, 1, 1, 2, 7, 6, 6, body, body_s),
        _box(W, L, H, 6, 2, 2, 11, 5, 4, accent),
        # Front leg shield apron (x=10..13, z=2..8)
        _box(W, L, H, 10, 1, 2, 13, 6, 8, body, accent),
        # Seat cushion (x=2..7, z=6..8)
        _box(W, L, H, 2, 2, 6, 7, 5, 8, seat),
        # Handlebars & glowing round headlight at front (+x)
        _box(W, L, H, 10, 1, 8, 12, 6, 10, body_s),
        _box(W, L, H, 12, cy - 1, 7, 14, cy + 1, 9, lamp),
        # Red taillight on rear (-x)
        _box(W, L, H, 1, cy - 1, 4, 2, cy + 1, 6, VERM),
    ]
    slices = _merge(*parts)
    return {
        "id": "p:scooter",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_vending():
    """Iconic Japanese drink vending machine (jidohanbaiki) with lit drink display."""
    W, L, H = 11, 9, 16
    cab = hx("#F4F7FA")
    cab_s = hx("#D6DEE8")
    red = VERM
    blue = hx("#3E82CC")
    disp = hx("#E8F6FF")
    chute = hx("#383E4C")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, cab)
    tp.paint(1, L - 2, W - 1, L - 1, red)

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, H, cab_s)
    sd.paint(1, H - 3, L - 1, H, red)
    sd.paint(1, 0, L - 1, 2, chute)

    fr = Elev(W, H)
    fr.fill(1, 0, W - 1, H, cab)
    # Red brand header strip across top
    fr.paint(1, H - 3, W - 1, H, red)
    fr.paint(2, H - 2, 5, H - 1, WHITE)
    # Lit glass drink display window (z=7..13) with colorful drink rows!
    fr.paint(2, 7, W - 2, 13, disp)
    # Top row cans (cold blue/green/orange)
    fr.paint(2, 11, 4, 12, blue)
    fr.paint(5, 11, 7, 12, hx("#54B064"))
    fr.paint(8, 11, 9, 12, GOLD)
    # Bottom row cans (hot red/pink/teal)
    fr.paint(2, 8, 4, 9, red)
    fr.paint(5, 8, 7, 9, hx("#58B7C4"))
    fr.paint(8, 8, 9, 9, hx("#F28BB0"))
    # Red/blue hot-cold selection bar
    fr.paint(2, 6, 6, 7, blue)
    fr.paint(6, 6, W - 2, 7, red)
    # Dark pickup chute at bottom + coin slot
    fr.paint(2, 1, 7, 4, chute)
    fr.paint(8, 3, 9, 5, chute)

    bk = Elev(W, H)
    bk.fill(1, 0, W - 1, H, cab_s)
    bk.paint(1, H - 3, W - 1, H, red)

    slices = carve4(tp, sd, fr, bk)
    return {
        "id": "p:vending",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", fr.a), ("BACK", bk.a)],
    }


def make_postbox():
    """Iconic Japanese red postal pillar box (yubin posuto)."""
    W, L, H = 9, 9, 14
    cx = W // 2
    red = hx("#E24438")
    red_d = hx("#B83028")
    red_hi = hx("#F46B5E")
    post = hx("#4A4C58")
    slot = INK

    tp = Plan(W, L)
    tp.disc(cx, cx, 3.2, 3.2, red)
    tp.disc(cx - 0.8, cx + 0.8, 1.8, 1.8, red_hi)

    def elev(is_front=False):
        v = Elev(W, H)
        # Concrete plinth + dark stand post z=0..5
        v.fill(cx - 2, 0, cx + 3, 2, STONED)
        v.fill(cx - 1, 2, cx + 2, 5, post)
        # Iconic bright red box/cylinder body z=5..12
        v.fill(cx - 3, 5, cx + 4, 12, red)
        v.paint(cx + 2, 5, cx + 4, 12, red_d)
        # Rounded red overhanging cap z=12..14
        v.fill(cx - 3, 12, cx + 4, 13, red_d)
        v.fill(cx - 2, 13, cx + 3, 14, red_hi)
        if is_front:
            # Mail slot + white Japanese postal T-mark stripe
            v.paint(cx - 2, 10, cx + 3, 11, slot)
            v.paint(cx - 2, 8, cx + 3, 9, WHITE)
            v.paint(cx, 6, cx + 1, 8, WHITE)
        return v

    side, front, back = elev(False), elev(True), elev(False)
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "p:postbox",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_busstop():
    """Japanese local bus stop sign post with round blue-and-white header & timetable."""
    W, L, H = 9, 9, 19
    cx = W // 2
    blue = hx("#3E7EC8")
    blue_d = hx("#2D5F9C")
    pole = hx("#E4E8EE")
    pole_d = hx("#B8C0CC")
    base = STONE

    tp = Plan(W, L)
    tp.disc(cx, cx, 3.2, 3.2, base)
    tp.fill(cx - 1, cx - 1, cx + 2, cx + 2, blue)

    sd = Elev(L, H)
    sd.fill(cx - 2, 0, cx + 3, 3, STONED)
    sd.fill(cx - 1, 3, cx + 2, 14, pole_d)
    sd.fill(cx - 1, 8, cx + 2, 12, blue_d)  # timetable housing
    sd.fill(cx - 1, 14, cx + 2, 19, blue_d)  # round sign disk edge (3px thick -> no blink)

    def fb():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 3, base)
        v.fill(cx - 1, 3, cx + 2, 14, pole)
        # Timetable frame z=8..12
        v.fill(cx - 2, 8, cx + 3, 12, blue)
        v.paint(cx - 1, 9, cx + 2, 11, WHITE)
        # Round bus sign disk z=14..19
        v.disc(cx, 16.0, 2.8, 2.6, blue)
        v.paint(cx - 2, 15, cx + 3, 17, WHITE)
        v.paint(cx - 1, 16, cx + 2, 17, VERM)  # iconic red Kamakura bus stripe
        return v

    front, back = fb(), fb()
    slices = carve4(tp, sd, front, back)
    return {
        "id": "p:busstop",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_ticket():
    """Station ticket machine kiosk with glowing turquoise touch-screen & fare header."""
    W, L, H = 11, 9, 15
    body = hx("#63A4D8")
    body_d = hx("#477FAD")
    silver = hx("#DCE4EC")
    screen = hx("#9EF0F0")
    slot = INK

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, body)
    tp.paint(2, 2, W - 2, L - 2, silver)

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, H, body_d)
    sd.paint(1, H - 3, L - 1, H, body)

    fr = Elev(W, H)
    fr.fill(1, 0, W - 1, H, body)
    fr.paint(2, H - 3, W - 2, H - 1, SHOJI)    # illuminated route fare map bar
    fr.paint(2, 5, W - 2, 11, silver)          # stainless control panel
    fr.paint(3, 7, 7, 10, screen)              # glowing touchscreen
    fr.paint(8, 7, 9, 10, GOLD)                # coin/IC-card reader
    fr.paint(3, 3, 8, 5, slot)                 # ticket tray

    bk = Elev(W, H)
    bk.fill(1, 0, W - 1, H, body_d)

    slices = carve4(tp, sd, fr, bk)
    return {
        "id": "p:ticket",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", fr.a), ("BACK", bk.a)],
    }


def make_atm():
    """Japanese bank/konbini ATM booth with navy header, lit blue display & keypad."""
    W, L, H = 11, 9, 15
    cab = hx("#EDF2F7")
    cab_s = hx("#CBD4E0")
    navy = hx("#36538A")
    green = hx("#4AA878")
    screen = hx("#8AD4F8")
    dark = INK

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, navy)

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, H, cab_s)
    sd.paint(1, H - 3, L - 1, H, navy)

    fr = Elev(W, H)
    fr.fill(1, 0, W - 1, H, cab)
    fr.paint(1, H - 3, W - 1, H, navy)
    fr.paint(2, H - 2, W - 2, H - 1, green)   # bright bank accent stripe
    fr.paint(2, 7, 7, 11, screen)             # lit ATM screen
    fr.paint(3, 9, 4, 10, GLINT)
    fr.paint(8, 7, 9, 10, dark)               # card slot
    fr.paint(2, 4, W - 2, 6, cab_s)           # keypad shelf
    fr.paint(3, 1, 8, 3, dark)                # cash dispenser

    bk = Elev(W, H)
    bk.fill(1, 0, W - 1, H, cab_s)
    bk.paint(1, H - 3, W - 1, H, navy)

    slices = carve4(tp, sd, fr, bk)
    return {
        "id": "p:atm",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", fr.a), ("BACK", bk.a)],
    }


def make_noticeboard():
    """Kamakura wooden neighborhood noticeboard with pitched tiled roof & pastel flyers."""
    W, L, H = 15, 7, 15
    cy = L // 2
    wood = TIMBER
    wood_d = shade(TIMBER, 0.78)
    cork = hx("#D6AE7C")
    roof = SLATE
    roof_hi = hx("#8896AE")

    parts = [
        # Two sturdy 2x2 timber posts
        _box(W, L, H, 1, cy - 1, 0, 3, cy + 1, 12, wood, wood_d),
        _box(W, L, H, W - 3, cy - 1, 0, W - 1, cy + 1, 12, wood, wood_d),
        # Bulletin board panel z=5..12 (2px thick in Y)
        _box(W, L, H, 2, cy - 1, 5, W - 2, cy + 1, 12, wood, wood_d, cork, wood_d),
        # Miniature pitched tiled roof overhanging the board z=12..15
        _box(W, L, H, 0, 0, 12, W, L, 13, roof),
        _box(W, L, H, 0, 1, 13, W, L - 1, 14, roof_hi),
        _box(W, L, H, 0, 2, 14, W, L - 2, 15, roof),
    ]
    slices = _merge(*parts)
    # Paint colorful community flyers onto the front face (y = cy)
    y_fr = cy
    slices[6:10, y_fr, 3:6, :3] = WHITE
    slices[8:11, y_fr, 7:10, :3] = hx("#F7B2C8")
    slices[6:9, y_fr, 10:12, :3] = hx("#FCE06B")
    slices[6:7, y_fr, 7:9, :3] = hx("#9AD2F5")
    return {
        "id": "p:noticeboard",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_forsale():
    """Real estate / shop wooden hanging sign post with bold house emblem."""
    W, L, H = 11, 7, 14
    cy = L // 2
    post = WHITE
    post_s = hx("#D8DCE2")
    coral = hx("#E86854")
    cream = SHOJI

    parts = [
        # Vertical sturdy 2x2 white post on left
        _box(W, L, H, 1, cy - 1, 0, 3, cy + 1, 14, post, post_s),
        # Top hanging cross-arm
        _box(W, L, H, 1, cy - 1, 12, 10, cy + 1, 14, post, post_s),
        # Hanging sign board (2px thick so crisp from every angle)
        _box(W, L, H, 4, cy - 1, 6, 10, cy + 1, 12, cream, coral, cream, cream),
    ]
    slices = _merge(*parts)
    # Bold coral roof + house emblem on front & back of sign board
    for y in (cy - 1, cy):
        slices[10:12, y, 4:10, :3] = coral
        slices[7:9, y, 6:8, :3] = coral
    return {
        "id": "p:forsale",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_street_clock():
    """Ornate Kamakura station-plaza pedestal street clock with gold rim & clock hands."""
    W, L, H = 11, 11, 25
    cx = W // 2
    iron = hx("#364D49")
    iron_hi = hx("#4E6E68")
    iron_d = hx("#253633")
    face = hx("#FFFDF4")
    hand = INK

    # Pedestal & fluted post (round_=True, >= 3px wide so never blinks)
    tp_p = Plan(W, L)
    tp_p.disc(cx, cx, 3.6, 3.6, iron)

    def elev_p():
        v = Elev(W, H)
        v.fill(cx - 3, 0, cx + 4, 2, iron_d)
        v.fill(cx - 2, 2, cx + 3, 5, iron)
        v.fill(cx - 1, 5, cx + 2, 17, iron)
        v.paint(cx - 1, 5, cx, 17, iron_hi)
        v.fill(cx - 2, 15, cx + 3, 17, GOLD)
        return v

    post = carve4(tp_p, elev_p(), elev_p(), elev_p(), round_=True)

    # Classic double-sided circular clock head (z=17..24, 3px thick in Y) + gold finial
    tp_c = Plan(W, L)
    tp_c.fill(cx - 3, cx - 1, cx + 4, cx + 2, GOLD)

    sd_c = Elev(L, H)
    sd_c.fill(cx - 1, 17, cx + 2, 24, iron_d)
    sd_c.paint(cx - 1, 23, cx + 2, 25, GOLD)

    def fb_c():
        v = Elev(W, H)
        v.disc(cx, 20.0, 3.4, 3.2, GOLD)
        v.disc(cx, 20.0, 2.4, 2.2, face)
        # Crisp clock hands (10:10 style)
        v.px(cx, 20, hand)
        v.px(cx, 21, hand)
        v.px(cx + 1, 20, hand)
        # Top finial
        v.fill(cx - 1, 23, cx + 2, 25, GOLD)
        return v

    head = carve4(tp_c, sd_c, fb_c(), fb_c())
    slices = _merge(post, head)
    return {
        "id": "z:street-clock",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_police_box():
    """Iconic Japanese Koban police box with red patrol lamp & navy trim."""
    W, L, H = 13, 13, 20
    cx = W // 2
    wall = hx("#F4F7FA")
    wall_s = hx("#DCE3EC")
    navy = hx("#344B78")
    roof = hx("#4B576B")
    roof_hi = hx("#69778F")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, roof)
    tp.fill(2, 2, W - 2, L - 2, roof_hi)
    # Red patrol dome lamp on front roof edge
    tp.fill(cx - 1, L - 3, cx + 2, L - 1, VERM)

    sd = Elev(L, H)
    sd.fill(2, 0, L - 2, 15, wall_s)
    sd.paint(2, 0, L - 2, 4, navy)
    # Side window
    sd.paint(4, 6, L - 4, 12, GLASS)
    sd.paint(4, 10, 6, 12, GLINT)
    # Overhanging roof z=15..18
    sd.fill(1, 15, L - 1, 18, roof)
    sd.paint(2, 17, L - 2, 18, roof_hi)
    # Iconic glowing red Koban globe lamp on roof front
    sd.fill(L - 3, 18, L - 1, 20, VERM)

    fr = Elev(W, H)
    fr.fill(2, 0, W - 2, 15, wall)
    fr.paint(2, 0, W - 2, 4, navy)
    # Entrance door (left) + wide counter window (right)
    fr.paint(3, 0, 6, 11, GLASS)
    fr.paint(3, 9, 4, 11, GLINT)
    fr.paint(7, 5, 10, 11, GLASS)
    fr.paint(7, 9, 8, 11, GLINT)
    # Navy & gold police emblem banner above windows
    fr.paint(2, 12, W - 2, 15, navy)
    fr.paint(cx - 1, 13, cx + 2, 14, GOLD)
    # Overhanging roof + bright red globe lamp
    fr.fill(1, 15, W - 1, 18, roof)
    fr.fill(cx - 1, 18, cx + 2, 20, VERM)

    bk = Elev(W, H)
    bk.fill(2, 0, W - 2, 15, wall_s)
    bk.paint(2, 0, W - 2, 4, navy)
    bk.fill(1, 15, W - 1, 18, roof)
    bk.fill(cx - 1, 18, cx + 2, 20, VERM)

    slices = carve4(tp, sd, fr, bk)
    return {
        "id": "z:police-box",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", fr.a), ("BACK", bk.a)],
    }


def build():
    return [
        make_lamp(),
        make_bench(),
        make_cafetable(),
        make_sandwich(),
        make_bike(),
        make_bikerack(),
        make_scooter(),
        make_vending(),
        make_postbox(),
        make_busstop(),
        make_ticket(),
        make_atm(),
        make_noticeboard(),
        make_forsale(),
        make_street_clock(),
        make_police_box(),
    ]
