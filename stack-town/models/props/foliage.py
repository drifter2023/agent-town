"""Kamakura foliage, flowers, ponds, boulders, and coastal rocks."""
from __future__ import annotations

import numpy as np
from _lib import Elev, GOLD, Plan, STONE, STONED, TIMBER, WHITE, carve4, hx, shade


def _merge(*parts: np.ndarray) -> np.ndarray:
    out = parts[0].copy()
    for p in parts[1:]:
        m = p[..., 3] > 0
        out[m] = p[m]
    return out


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


def _carve_ball(W: int, L: int, H: int, cx: float, cy: float, cz: float,
                rx: float, ry: float, rz: float, col, col_hi=None, col_lo=None) -> np.ndarray:
    top = Plan(W, L)
    if col_lo:
        top.disc(cx, cy, rx, ry, col_lo)
        top.disc(cx, cy, rx * 0.88, ry * 0.88, col)
    else:
        top.disc(cx, cy, rx, ry, col)
    if col_hi:
        top.disc(cx - rx * 0.22, cy + ry * 0.2, rx * 0.58, ry * 0.58, col_hi)

    side = Elev(L, H)
    side.disc(cy, cz, ry, rz, col)
    if col_lo:
        side.disc(cy + ry * 0.15, cz - rz * 0.28, ry * 0.72, rz * 0.52, col_lo)
    if col_hi:
        side.disc(cy - ry * 0.15, cz + rz * 0.25, ry * 0.58, rz * 0.55, col_hi)

    def fb():
        v = Elev(W, H)
        v.disc(cx, cz, rx, rz, col)
        if col_lo:
            v.disc(cx + rx * 0.15, cz - rz * 0.28, rx * 0.72, rz * 0.52, col_lo)
        if col_hi:
            v.disc(cx - rx * 0.15, cz + rz * 0.25, rx * 0.58, rz * 0.55, col_hi)
        return v

    return carve4(top, side, fb(), fb(), round_=True)


def make_hydrangea():
    """Kamakura ajisai hydrangea bush with lush green leaves + blue/lavender blossom puffs."""
    W, L, H = 13, 13, 10
    cx = W // 2
    leaf_lo = hx("#397343")
    leaf = hx("#4E9350")
    leaf_hi = hx("#6BB464")
    blue = hx("#6EA6EC")
    blue_hi = hx("#A2CCFA")
    lav = hx("#9F8AE8")
    lav_hi = hx("#C6B8FA")
    pink = hx("#E596C6")

    base = _carve_ball(W, L, H, cx, cx, 3.2, 5.6, 5.6, 3.4, leaf, leaf_hi, leaf_lo)
    b1 = _carve_ball(W, L, H, cx - 2.3, cx + 1.5, 5.8, 2.3, 2.3, 1.8, blue, blue_hi)
    b2 = _carve_ball(W, L, H, cx + 2.2, cx - 1.2, 5.5, 2.2, 2.2, 1.8, lav, lav_hi)
    b3 = _carve_ball(W, L, H, cx + 0.2, cx + 2.2, 6.8, 2.3, 2.2, 1.8, blue, blue_hi)
    b4 = _carve_ball(W, L, H, cx - 1.6, cx - 2.0, 5.2, 2.1, 2.1, 1.7, pink, hx("#F8C4E0"))
    b5 = _carve_ball(W, L, H, cx + 1.8, cx + 1.4, 5.0, 2.0, 2.0, 1.6, lav, lav_hi)
    slices = _merge(base, b1, b2, b4, b5, b3)
    return {
        "id": "k:hydra",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_flowerbed():
    """Wooden planter box with lush foliage and colorful blossoms."""
    W, L, H = 15, 11, 9
    wood = hx("#A67249")
    wood_d = hx("#7B5133")
    wood_hi = hx("#C48F61")
    soil = hx("#5A4234")
    leaf = hx("#52984E")
    leaf_hi = hx("#72BA68")

    # Wooden planter box
    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, wood_hi)
    tp.fill(2, 2, W - 2, L - 2, soil)

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, 4, wood)
    sd.paint(1, 0, L - 1, 1, wood_d)
    sd.paint(1, 3, L - 1, 4, wood_hi)

    def fb():
        v = Elev(W, H)
        v.fill(1, 0, W - 1, 4, wood)
        v.paint(1, 0, W - 1, 1, wood_d)
        v.paint(1, 3, W - 1, 4, wood_hi)
        v.paint(5, 1, 6, 3, wood_d)
        v.paint(W - 6, 1, W - 5, 3, wood_d)
        return v

    box = carve4(tp, sd, fb(), fb())

    # Leafy mound inside planter
    mound = _carve_ball(W, L, H, W // 2, L // 2, 4.8, 5.6, 3.6, 2.2, leaf, leaf_hi)
    # Four bright flower tufts (2x2+ so crisp at all angles)
    f1 = _carve_ball(W, L, H, 4.0, 4.5, 6.8, 1.5, 1.5, 1.2, hx("#F485AA"), hx("#FBC2D4"))
    f2 = _carve_ball(W, L, H, 7.5, 6.0, 7.0, 1.6, 1.5, 1.2, GOLD, hx("#FFF0A4"))
    f3 = _carve_ball(W, L, H, 10.5, 4.8, 6.7, 1.5, 1.5, 1.2, hx("#A890EC"), hx("#D4C4FA"))
    f4 = _carve_ball(W, L, H, 6.2, 3.8, 6.5, 1.4, 1.4, 1.1, WHITE, hx("#FFF5D6"))
    slices = _merge(box, mound, f1, f2, f3, f4)
    return {
        "id": "n:flowerbed",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_bush():
    """Fluffy multi-lobed garden bush."""
    W, L, H = 13, 13, 9
    cx = W // 2
    lo, mid, hi = hx("#3E7B42"), hx("#58A252"), hx("#7CC66C")
    b1 = _carve_ball(W, L, H, cx, cx, 3.8, 5.4, 5.4, 3.6, mid, hi, lo)
    b2 = _carve_ball(W, L, H, cx - 2.2, cx + 1.5, 4.6, 3.6, 3.5, 2.6, mid, hi, lo)
    b3 = _carve_ball(W, L, H, cx + 2.2, cx - 1.5, 3.6, 3.5, 3.5, 2.5, lo, mid, lo)
    slices = _merge(b1, b3, b2)
    return {
        "id": "n:bush",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_potted():
    """Terracotta pot with flared rim + lush rounded leafy shrub."""
    W, L, H = 11, 11, 13
    cx = W // 2
    pot = hx("#C96F4B")
    pot_d = hx("#9C4F34")
    pot_hi = hx("#DF8965")
    lo, mid, hi = hx("#3E7B44"), hx("#5AA354"), hx("#82C872")

    tp = Plan(W, L)
    tp.disc(cx, cx, 4.2, 4.2, mid)
    tp.disc(cx - 1, cx + 1, 2.5, 2.5, hi)

    def elev():
        v = Elev(W, H)
        # Tapered terracotta pot z=0..5 with flared rim at z=4..5
        v.fill(cx - 2, 0, cx + 3, 2, pot_d)
        v.fill(cx - 3, 2, cx + 4, 4, pot)
        v.fill(cx - 3, 4, cx + 4, 6, pot_hi)
        v.paint(cx + 2, 2, cx + 4, 5, pot_d)
        # Leafy shrub crown z=5..12 (Cauchy-Schwarz wider than tall)
        v.disc(cx, 8.6, 4.3, 3.2, mid)
        v.disc(cx - 1, 9.6, 2.7, 2.1, hi)
        v.disc(cx + 1.5, 7.2, 2.2, 1.5, lo)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "n:potted",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_hedge():
    """Neatly trimmed boxwood hedge with sunlit upper bevel."""
    W, L, H = 15, 9, 10
    lo, mid, hi, top_c = hx("#376B3E"), hx("#4E8E4C"), hx("#68AD5E"), hx("#7EC470")

    tp = Plan(W, L)
    tp.fill(1, 1, W - 1, L - 1, mid)
    tp.fill(2, 2, W - 2, L - 2, hi)
    # Soft organic leaf dapple on top
    for x in (3, 7, 11):
        tp.fill(x, 3, x + 2, 5, top_c)

    sd = Elev(L, H)
    sd.fill(1, 0, L - 1, 9, mid)
    sd.fill(2, 8, L - 2, 10, hi)
    sd.paint(1, 0, L - 1, 2, lo)

    def fb():
        v = Elev(W, H)
        v.fill(1, 0, W - 1, 9, mid)
        v.fill(2, 8, W - 2, 10, hi)
        v.paint(1, 0, W - 1, 2, lo)
        for u in (3, 7, 11):
            v.paint(u, 4, u + 2, 7, hi)
        return v

    slices = carve4(tp, sd, fb(), fb())
    return {
        "id": "n:hedge",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", fb().a), ("BACK", fb().a)],
    }


def make_lotus():
    """Floating pond lily pads with pink lotus blossoms (noShadow=True)."""
    W, L, H = 15, 15, 5
    pad = hx("#54A056")
    pad_hi = hx("#74C06E")
    pad_lo = hx("#3C7B42")
    petal = hx("#F79DC0")
    petal_hi = hx("#FDD0E2")
    petal_lo = hx("#DE729B")

    parts = []
    # Three flat lily pads (z=0..1)
    for px, py, r, notch_dx, notch_dy in [
        (4.5, 5.0, 3.2, -2, -1),
        (10.0, 9.5, 3.4, 2, 1),
        (9.5, 4.0, 2.5, 1, -2),
    ]:
        tp = Plan(W, L)
        tp.disc(px, py, r, r, pad)
        tp.disc(px - 0.5, py + 0.5, r * 0.65, r * 0.65, pad_hi)
        tp.px(int(px + notch_dx), int(py + notch_dy), pad_lo)
        sd = Elev(L, H)
        sd.fill(0, 0, L, 1, pad)
        fb = Elev(W, H)
        fb.fill(0, 0, W, 1, pad)
        parts.append(carve4(tp, sd, fb, fb))

    # Two raised pink lotus flowers with golden stamen centers
    for fx, fy, fh in [(10.0, 9.5, 4), (4.5, 5.0, 3)]:
        tp = Plan(W, L)
        tp.disc(fx, fy, 2.1, 2.1, petal)
        tp.disc(fx, fy, 1.1, 1.1, GOLD)
        sd = Elev(L, H)
        sd.fill(int(fy) - 2, 1, int(fy) + 3, 2, petal_lo)
        sd.fill(int(fy) - 1, 2, int(fy) + 2, fh, petal_hi)
        sd.paint(int(fy), fh - 1, int(fy) + 1, fh, GOLD)
        fb = Elev(W, H)
        fb.fill(int(fx) - 2, 1, int(fx) + 3, 2, petal_lo)
        fb.fill(int(fx) - 1, 2, int(fx) + 2, fh, petal_hi)
        fb.paint(int(fx), fh - 1, int(fx) + 1, fh, GOLD)
        parts.append(carve4(tp, sd, fb, fb, round_=True))

    slices = _merge(*parts)
    return {
        "id": "k:lotus",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "noShadow": True,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def _make_boulder_impl(mid: str, mossy: bool):
    W, L, H = 15, 13, 11
    cx, cy = W // 2, L // 2
    r_lo = hx("#6E6B78")
    r_mid = hx("#918D9B")
    r_hi = hx("#B4B0BD")
    moss = hx("#589E50")
    moss_hi = hx("#7CC26B")

    main = _carve_ball(W, L, H, cx, cy, 3.8, 6.2, 5.2, 4.4, r_mid, r_hi, r_lo)
    sub = _carve_ball(W, L, H, cx + 3.0, cy - 1.5, 2.8, 3.4, 3.2, 3.0, r_lo, r_mid, r_lo)
    top_rock = _carve_ball(W, L, H, cx - 1.2, cy + 0.8, 6.2, 4.0, 3.4, 3.2, r_mid, r_hi, r_lo)
    parts = [main, sub, top_rock]
    if mossy:
        parts.append(_carve_ball(W, L, H, cx - 1.0, cy + 0.8, 8.2, 3.6, 3.0, 1.8, moss, moss_hi))
        parts.append(_carve_ball(W, L, H, cx + 2.5, cy - 1.0, 5.0, 2.4, 2.2, 1.4, moss, moss_hi))
    slices = _merge(*parts)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_searock():
    """Dramatic 2x2 coastal sea rock with white sea-foam base & windswept pine tuft."""
    W, L, H = 31, 31, 27
    cx = W // 2
    foam = hx("#EEF9FC")
    aqua = hx("#8AD4E2")
    r_dark = hx("#525464")
    r_mid = hx("#727587")
    r_hi = hx("#9698A8")
    bark = hx("#6E4B38")
    pine_lo = hx("#2D6142")
    pine = hx("#448558")
    pine_hi = hx("#66AB74")

    # Sea-foam ring hugging the base z=0..2
    tp_f = Plan(W, L)
    tp_f.disc(cx, cx, 13.8, 13.2, foam)
    tp_f.disc(cx + 1, cx - 1, 12.2, 11.6, aqua)
    sd_f = Elev(L, H)
    sd_f.fill(2, 0, L - 2, 2, foam)
    sd_f.paint(4, 1, L - 4, 2, aqua)
    fb_f = Elev(W, H)
    fb_f.fill(2, 0, W - 2, 2, foam)
    fb_f.paint(4, 1, W - 4, 2, aqua)
    foam_part = carve4(tp_f, sd_f, fb_f, fb_f, round_=True)

    # Craggy terraced coastal cliff stack
    r1 = _carve_ball(W, L, H, cx, cx, 6.0, 11.8, 11.2, 6.2, r_mid, r_hi, r_dark)
    r2 = _carve_ball(W, L, H, cx - 3.5, cx + 2.5, 11.5, 8.2, 7.8, 6.2, r_mid, r_hi, r_dark)
    r3 = _carve_ball(W, L, H, cx + 4.5, cx - 3.0, 8.5, 6.8, 6.2, 5.2, r_dark, r_mid, r_dark)
    r4 = _carve_ball(W, L, H, cx - 2.0, cx + 1.5, 16.5, 5.5, 5.2, 4.6, r_mid, r_hi, r_dark)

    # Little windswept coastal pine trunk + crown tuft near summit (z=19..26)
    tp_p = Plan(W, L)
    tp_p.fill(cx - 3, cx + 1, cx - 1, cx + 3, bark)
    sd_p = Elev(L, H)
    sd_p.fill(cx + 1, 18, cx + 3, 23, bark)
    fb_p = Elev(W, H)
    fb_p.fill(cx - 3, 18, cx - 1, 23, bark)
    trunk = carve4(tp_p, sd_p, fb_p, fb_p)
    tuft1 = _carve_ball(W, L, H, cx - 1.5, cx + 2.0, 23.5, 4.6, 4.2, 2.6, pine, pine_hi, pine_lo)
    tuft2 = _carve_ball(W, L, H, cx + 2.0, cx + 0.5, 22.0, 3.2, 3.0, 2.0, pine, pine_hi, pine_lo)

    slices = _merge(foam_part, r1, r3, r2, r4, trunk, tuft1, tuft2)
    return {
        "id": "k:searock@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_sunflowers():
    """Cluster of 3 sturdy sunflowers with bright golden heads & brown seed disks."""
    W, L, H = 13, 13, 15
    stem = hx("#4A8B42")
    leaf = hx("#63AD54")
    petal = GOLD
    petal_hi = hx("#FFE37D")
    center = hx("#6B4228")

    parts = []
    # Leafy garden base
    parts.append(_carve_ball(W, L, H, 6.0, 6.0, 2.2, 4.6, 4.6, 2.2, leaf, hx("#82CA6E"), stem))

    # Three sturdy 2x2 stalks + sunny flower heads
    for sx, sy, sh in [(3, 4, 12), (8, 4, 10), (6, 8, 13)]:
        tp = Plan(W, L)
        tp.fill(sx, sy, sx + 2, sy + 2, stem)
        sd = Elev(L, H)
        sd.fill(sy, 0, sy + 2, sh, stem)
        fb = Elev(W, H)
        fb.fill(sx, 0, sx + 2, sh, stem)
        parts.append(carve4(tp, sd, fb, fb))

        # Flower head (bright yellow disc with brown center on front & top)
        fx, fy = sx + 0.5, sy + 0.5
        tp_h = Plan(W, L)
        tp_h.disc(fx, fy, 2.3, 2.3, petal)
        tp_h.disc(fx, fy, 1.1, 1.1, center)
        sd_h = Elev(L, H)
        sd_h.disc(fy, sh, 2.2, 1.8, petal_hi)
        sd_h.disc(fy, sh, 1.0, 1.0, center)
        fb_h = Elev(W, H)
        fb_h.disc(fx, sh, 2.2, 1.8, petal)
        fb_h.disc(fx, sh, 1.0, 1.0, center)
        parts.append(carve4(tp_h, sd_h, fb_h, fb_h, round_=True))

    slices = _merge(*parts)
    return {
        "id": "z:sunflowers",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_topiary():
    """Sculpted double-sphere garden topiary in a stone/terracotta planter."""
    W, L, H = 11, 11, 17
    cx = W // 2
    pot = hx("#C9784E")
    pot_d = hx("#9C5636")
    rim = hx("#E09468")
    stem = TIMBER
    lo, mid, hi = hx("#366E40"), hx("#4E9652"), hx("#74BD6C")

    tp = Plan(W, L)
    tp.disc(cx, cx, 4.0, 4.0, mid)
    tp.disc(cx - 1, cx + 1, 2.2, 2.2, hi)

    def elev():
        v = Elev(W, H)
        # Planter z=0..4
        v.fill(cx - 2, 0, cx + 3, 3, pot)
        v.paint(cx - 2, 0, cx + 3, 1, pot_d)
        v.fill(cx - 3, 3, cx + 4, 4, rim)
        # Sturdy 2px+ stem (3px centered)
        v.fill(cx - 1, 4, cx + 2, 12, stem)
        # Lower sculpted sphere (Cauchy-Schwarz: wider than tall)
        v.disc(cx, 8.2, 3.8, 2.6, mid)
        v.disc(cx - 1, 9.0, 2.2, 1.6, hi)
        v.disc(cx + 1, 7.0, 2.0, 1.3, lo)
        # Upper smaller sculpted sphere
        v.disc(cx, 13.6, 2.8, 2.1, mid)
        v.disc(cx - 0.8, 14.3, 1.6, 1.3, hi)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": "z:topiary",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [
        make_hydrangea(),
        make_flowerbed(),
        make_bush(),
        make_potted(),
        make_hedge(),
        make_lotus(),
        _make_boulder_impl("k:boulder", False),
        _make_boulder_impl("k:boulder/moss", True),
        make_searock(),
        make_sunflowers(),
        make_topiary(),
    ]
