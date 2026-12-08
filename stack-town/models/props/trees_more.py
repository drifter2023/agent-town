"""Kamakura trees & sacred great trees: maple, cedar, ginkgo, willow, olive, bamboo, niwaki, great trees."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, WHITE, carve4, hx, mix, shade


def _merge_slices(*parts: np.ndarray) -> np.ndarray:
    """Composite carved slice volumes in order (later parts overwrite solid voxels)."""
    out = parts[0].copy()
    for p in parts[1:]:
        m = p[..., 3] > 0
        out[m] = p[m]
    return out


def _carve_lobe(W: int, L: int, H: int, cx: float, cy: float, cz: float,
                rx: float, ry: float, rz: float,
                c_main, c_hi, c_lo, hi_off=(-1.5, 1.0, 1.2), lo_off=(1.5, -1.0, -1.2)) -> np.ndarray:
    """Carve one rounded foliage lobe using carve4(round_=True)."""
    top = Plan(W, L)
    top.disc(cx, cy, rx, ry, c_main)
    top.disc(cx + hi_off[0], cy + hi_off[1], rx * 0.65, ry * 0.65, c_hi)
    top.disc(cx + lo_off[0], cy + lo_off[1], rx * 0.52, ry * 0.52, c_lo)

    side = Elev(L, H)
    side.disc(cy, cz, ry, rz, c_main)
    side.disc(cy + hi_off[1], cz + hi_off[2], ry * 0.62, rz * 0.62, c_hi)
    side.disc(cy + lo_off[1], cz + lo_off[2], ry * 0.55, rz * 0.52, c_lo)

    def fb():
        v = Elev(W, H)
        v.disc(cx, cz, rx, rz, c_main)
        v.disc(cx + hi_off[0], cz + hi_off[2], rx * 0.62, rz * 0.62, c_hi)
        v.disc(cx + lo_off[0], cz + lo_off[2], rx * 0.55, rz * 0.52, c_lo)
        return v

    return carve4(top, side, fb(), fb(), round_=True)


def _views_from_slices(vol: np.ndarray) -> list[tuple[str, np.ndarray]]:
    """Orthographic projections from a composited carved volume for accurate check sheets."""
    H, L, W, _ = vol.shape
    # TOP: highest solid voxel at each (y, x)
    top = np.zeros((L, W, 4), np.uint8)
    for z in range(H):
        m = vol[z, :, :, 3] > 0
        top[m] = vol[z][m]
    # SIDE (+x looking toward -x): rightmost solid voxel per (z, y), row 0 = top
    side = np.zeros((H, L, 4), np.uint8)
    for x in range(W):
        m = vol[:, :, x, 3] > 0
        side[::-1][m] = vol[:, :, x][m]
    # FRONT (+y looking toward -y): frontmost solid voxel per (z, x)
    front = np.zeros((H, W, 4), np.uint8)
    for y in range(L):
        m = vol[:, y, :, 3] > 0
        front[::-1][m] = vol[:, y, :][m]
    # BACK (-y looking toward +y)
    back = np.zeros((H, W, 4), np.uint8)
    for y in range(L - 1, -1, -1):
        m = vol[:, y, :, 3] > 0
        back[::-1][m] = vol[:, y, :][m]
    return [("TOP", top), ("SIDE", side), ("FRONT", front), ("BACK", back)]


def make_maple():
    """Fiery autumn Japanese momiji maple (layered crimson, vermilion, amber)."""
    W, L, H = 21, 21, 23
    cx = W // 2
    bark = hx("#694534")
    bark_d = hx("#4E3226")
    c_mid = hx("#D94A2E")
    c_hi = hx("#F48C38")
    c_gold = hx("#F7B84B")
    c_lo = hx("#A62B24")

    # Trunk with slight flare at base
    top_t = Plan(W, L)
    top_t.disc(cx, cx, 2.4, 2.4, bark)

    def elev_t():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 3, bark_d)
        v.fill(cx - 1, 2, cx + 2, 12, bark)
        v.paint(cx - 1, 2, cx, 11, bark_d)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)

    # Multi-lobed maple crown (wider than tall: rz ~ 0.66 * rx)
    lobe_main = _carve_lobe(W, L, H, cx, cx, 14.5, 8.8, 8.8, 5.8, c_mid, c_hi, c_lo)
    lobe_top = _carve_lobe(W, L, H, cx - 1, cx + 1, 18.0, 5.8, 5.6, 3.8, c_hi, c_gold, c_mid)
    lobe_side = _carve_lobe(W, L, H, cx + 3.2, cx - 2.0, 12.5, 5.2, 5.0, 3.3, c_mid, c_hi, c_lo)
    slices = _merge_slices(trunk, lobe_main, lobe_side, lobe_top)
    return {
        "id": "k:tree/maple",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_cedar():
    """Tall tiered Japanese sugi cedar."""
    W, L, H = 17, 17, 35
    cx = W // 2
    bark = hx("#754836")
    bark_d = hx("#543326")
    c_lo = hx("#28543B")
    c_mid = hx("#39734E")
    c_hi = hx("#529464")
    c_tip = hx("#6CB078")

    top = Plan(W, L)
    top.disc(cx, cx, 7.2, 7.2, c_lo)
    top.disc(cx, cx, 5.6, 5.6, c_mid)
    top.disc(cx - 0.5, cx + 0.5, 3.8, 3.8, c_hi)
    top.disc(cx, cx, 2.0, 2.0, c_tip)

    def elev():
        v = Elev(W, H)
        v.fill(cx - 1, 0, cx + 2, 10, bark)
        v.paint(cx + 1, 0, cx + 2, 10, bark_d)
        tiers = [
            (7, 16, 7.2, c_lo, c_mid),
            (13, 23, 6.0, c_mid, c_hi),
            (20, 29, 4.6, c_mid, c_hi),
            (26, H, 3.2, c_hi, c_tip),
        ]
        for z0, z1, r0, col_b, col_t in tiers:
            for z in range(z0, z1):
                t = (z - z0) / max(1, z1 - z0)
                r = max(1, round(r0 * (1.0 - t * 0.82)))
                col = col_t if t > 0.55 else col_b
                v.fill(cx - r, z, cx + r + 1, z + 1, col)
        # Keep spire symmetric and >= 2px wide at top so it never blinks
        v.fill(cx - 1, H - 2, cx + 2, H, c_tip)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(top, side, front, back, round_=True)
    return {
        "id": "k:tree/cedar",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_ginkgo():
    """Golden yellow ginkgo with fan-tiered luminous crown."""
    W, L, H = 21, 21, 25
    cx = W // 2
    bark = hx("#857463")
    bark_d = hx("#645648")
    c_lo = hx("#D69628")
    c_mid = hx("#F2BE3C")
    c_hi = hx("#FCE06B")
    c_top = hx("#FFF09B")

    top_t = Plan(W, L)
    top_t.disc(cx, cx, 2.3, 2.3, bark)

    def elev_t():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 3, bark_d)
        v.fill(cx - 1, 2, cx + 2, 12, bark)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)

    # Slightly tiered wide-base ginkgo crown (Cauchy-Schwarz: rz ~ 0.67 * rx)
    low = _carve_lobe(W, L, H, cx, cx, 13.5, 9.0, 9.0, 5.8, c_mid, c_hi, c_lo)
    upper = _carve_lobe(W, L, H, cx - 0.5, cx + 0.5, 19.0, 6.4, 6.4, 4.4, c_hi, c_top, c_mid)
    slices = _merge_slices(trunk, low, upper)
    return {
        "id": "k:tree/ginkgo",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_willow():
    """Weeping willow with cascading soft green frond curtains."""
    W, L, H = 21, 21, 24
    cx = W // 2
    bark = hx("#75563E")
    c_lo = hx("#588C4B")
    c_mid = hx("#7AB862")
    c_hi = hx("#9ED47E")
    c_frond = hx("#8AC46E")

    top = Plan(W, L)
    top.disc(cx, cx, 9.2, 9.2, c_lo)
    top.disc(cx, cx, 8.2, 8.2, c_mid)
    top.disc(cx - 1.5, cx + 1.5, 5.8, 5.8, c_hi)

    def elev():
        v = Elev(W, H)
        # Trunk visible at bottom
        v.fill(cx - 2, 0, cx + 3, 12, bark)
        # Continuous round drooping curtain skirt (no gaps so round_=True stays circular at 45 deg!)
        v.fill(cx - 8, 5, cx + 9, 15, c_mid)
        v.fill(cx - 7, 3, cx + 8, 6, c_frond)
        # Vertical frond striping for weeping texture
        for u, col in [
            (cx - 7, c_lo), (cx - 5, c_frond), (cx - 3, c_hi),
            (cx - 1, c_mid), (cx + 1, c_hi), (cx + 3, c_frond), (cx + 5, c_lo),
        ]:
            v.paint(u, 3, u + 2, 16, col)
        # Upper rounded dome (wider than tall: Cauchy-Schwarz)
        v.disc(cx, 16.5, 9.0, 5.8, c_mid)
        v.disc(cx - 1.5, 18.0, 5.8, 3.8, c_hi)
        # Dark trunk peeking at ground center
        v.fill(cx - 2, 0, cx + 3, 4, bark)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(top, side, front, back, round_=True)
    return {
        "id": "k:tree/willow",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_olive():
    """Silvery-green coastal olive tree with gnarled grey-brown trunk."""
    W, L, H = 19, 19, 21
    cx = W // 2
    bark = hx("#877B6E")
    bark_d = hx("#63594F")
    c_lo = hx("#637D68")
    c_mid = hx("#86A388")
    c_hi = hx("#B1C9AF")
    c_sil = hx("#CBDCC8")

    top_t = Plan(W, L)
    top_t.disc(cx, cx, 2.2, 2.2, bark)

    def elev_t():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 3, bark_d)
        v.fill(cx - 1, 2, cx + 2, 10, bark)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)
    c1 = _carve_lobe(W, L, H, cx, cx, 13.5, 8.2, 8.0, 5.4, c_mid, c_hi, c_lo)
    c2 = _carve_lobe(W, L, H, cx - 2.0, cx + 1.5, 16.0, 5.2, 5.0, 3.4, c_hi, c_sil, c_mid)
    slices = _merge_slices(trunk, c1, c2)
    return {
        "id": "k:tree/olive",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_bamboo():
    """Cluster of 4 sturdy bamboo stalks (2x2 each) with pale nodal rings & feathery leaf puffs."""
    W, L, H = 17, 17, 31
    c_stalk = hx("#6EA84F")
    c_stalk_d = hx("#52853A")
    c_node = hx("#C9DF9A")
    c_leaf = hx("#5E9E46")
    c_leaf_hi = hx("#88C864")
    c_leaf_lo = hx("#407634")

    parts = []
    # Four 2x2 stalks at distinct heights & positions so daylight shows cleanly between them
    stalks = [
        (5, 5, 29),
        (10, 6, 26),
        (6, 10, 24),
        (10, 10, 28),
    ]
    for sx, sy, sh in stalks:
        tp = Plan(W, L)
        tp.fill(sx, sy, sx + 2, sy + 2, c_stalk)
        sd = Elev(L, H)
        sd.fill(sy, 0, sy + 2, sh, c_stalk)
        fr = Elev(W, H)
        fr.fill(sx, 0, sx + 2, sh, c_stalk)
        bk = Elev(W, H)
        bk.fill(sx, 0, sx + 2, sh, c_stalk_d)
        for nz in range(4, sh - 2, 5):
            sd.paint(sy, nz, sy + 2, nz + 1, c_node)
            fr.paint(sx, nz, sx + 2, nz + 1, c_node)
            bk.paint(sx, nz, sx + 2, nz + 1, c_node)
        parts.append(carve4(tp, sd, fr, bk))

    # Feathery upper bamboo foliage clusters (Cauchy-Schwarz oblate puffs)
    parts.append(_carve_lobe(W, L, H, 6.0, 6.0, 26.5, 4.8, 4.8, 3.0, c_leaf, c_leaf_hi, c_leaf_lo))
    parts.append(_carve_lobe(W, L, H, 10.5, 7.0, 23.0, 4.5, 4.4, 2.8, c_leaf_hi, c_node, c_leaf))
    parts.append(_carve_lobe(W, L, H, 8.5, 11.0, 25.5, 4.8, 4.5, 3.0, c_leaf, c_leaf_hi, c_leaf_lo))
    parts.append(_carve_lobe(W, L, H, 8.0, 8.0, 28.0, 4.2, 4.2, 2.6, c_leaf_hi, c_node, c_leaf))

    slices = _merge_slices(*parts)
    return {
        "id": "k:tree/bamboo",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_niwaki():
    """Sculpted Japanese cloud-pruned pine (niwaki) with curved trunk & 3 cloud pads."""
    W, L, H = 21, 21, 23
    cx = W // 2
    bark = hx("#6E4B38")
    bark_d = hx("#4F3426")
    c_lo = hx("#2D6142")
    c_mid = hx("#438456")
    c_hi = hx("#63A870")

    # Curved trunk + 2 sturdy branch arms (minimum 2px thick everywhere)
    parts = []
    # Lower vertical trunk
    def box_part(x0, y0, x1, y1, z0, z1, col):
        tp = Plan(W, L)
        tp.fill(x0, y0, x1, y1, col)
        sd = Elev(L, H)
        sd.fill(y0, z0, y1, z1, col)
        fb = Elev(W, H)
        fb.fill(x0, z0, x1, z1, col)
        return carve4(tp, sd, fb, fb)

    parts.append(box_part(cx - 2, cx - 2, cx + 2, cx + 2, 0, 3, bark_d))
    parts.append(box_part(cx - 1, cx - 1, cx + 2, cx + 2, 2, 8, bark))
    # Gentle lean toward +x/-y
    parts.append(box_part(cx, cx - 2, cx + 3, cx + 1, 7, 13, bark))
    parts.append(box_part(cx - 1, cx - 1, cx + 2, cx + 2, 12, 18, bark))
    # Horizontal boughs reaching out to cloud pads
    parts.append(box_part(cx - 6, cx, cx + 1, cx + 2, 8, 10, bark_d))
    parts.append(box_part(cx + 1, cx - 4, cx + 7, cx - 2, 11, 13, bark_d))

    # Three crisp flat-bottomed pine cloud pads (sculpted pads: flat underside, domed top)
    def cloud_pad(px, py, z_bot, rx, ry, h_pad):
        tp = Plan(W, L)
        tp.disc(px, py, rx, ry, c_mid)
        tp.disc(px - 1, py + 1, rx * 0.65, ry * 0.65, c_hi)
        sd = Elev(L, H)
        fb = Elev(W, H)
        for dz in range(h_pad):
            t = dz / max(1, h_pad - 1)
            scale = 1.0 - 0.55 * (t ** 1.6)
            col = c_lo if dz == 0 else (c_hi if t > 0.6 else c_mid)
            ry_z = max(1.0, ry * scale)
            rx_z = max(1.0, rx * scale)
            sd.fill(round(py - ry_z), z_bot + dz, round(py + ry_z) + 1, z_bot + dz + 1, col)
            fb.fill(round(px - rx_z), z_bot + dz, round(px + rx_z) + 1, z_bot + dz + 1, col)
        return carve4(tp, sd, fb, fb, round_=True)

    parts.append(cloud_pad(cx - 4.5, cx + 2.0, 9, 4.8, 4.6, 5))   # lower-left cloud
    parts.append(cloud_pad(cx + 4.5, cx - 2.5, 12, 4.6, 4.4, 5))  # mid-right cloud
    parts.append(cloud_pad(cx - 0.5, cx - 0.5, 16, 5.8, 5.6, 6))  # crown cloud

    slices = _merge_slices(*parts)
    return {
        "id": "k:tree/niwaki",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_great_ginkgo():
    """Sacred 3x3 giant ginkgo with braided white shimenawa rope & shide streamers!"""
    W, L, H = 43, 43, 44
    cx = W // 2
    bark = hx("#7A6754")
    bark_d = hx("#594A3C")
    rope = hx("#F7F3E6")
    rope_s = hx("#DDD4BE")
    shide = WHITE
    c_lo = hx("#CF8E22")
    c_mid = hx("#F0BC38")
    c_hi = hx("#FCE06A")
    c_top = hx("#FFF2A6")

    # Massive buttressed sacred trunk
    top_t = Plan(W, L)
    top_t.disc(cx, cx, 7.6, 7.6, bark_d)
    top_t.disc(cx, cx, 5.5, 5.5, bark)

    def elev_t():
        v = Elev(W, H)
        # Flared buttress roots
        for z in range(0, 8):
            r = round(7.4 - z * 0.32)
            v.fill(cx - r, z, cx + r + 1, z + 1, bark_d if z < 3 else bark)
        # Stout trunk column up into crown
        v.fill(cx - 5, 7, cx + 6, 22, bark)
        v.paint(cx + 3, 7, cx + 6, 21, bark_d)
        # White braided shimenawa sacred rope wrapped around trunk at z=9..12 (sticking out 1px)
        v.fill(cx - 6, 9, cx + 7, 12, rope)
        v.paint(cx - 6, 9, cx + 7, 10, rope_s)
        # Hanging white shide paper zigzags at z=6..9 (2px wide so crisp from all angles)
        v.fill(cx - 4, 6, cx - 2, 9, shide)
        v.fill(cx - 1, 5, cx + 1, 9, shide)
        v.fill(cx + 2, 6, cx + 4, 9, shide)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)

    # Grand billowing multi-lobed golden ginkgo canopy (Cauchy-Schwarz oblate lobes)
    lobes = [
        _carve_lobe(W, L, H, cx, cx, 27.0, 17.5, 17.5, 11.2, c_mid, c_hi, c_lo, (-3, 2, 2.2), (3, -2, -2.2)),
        _carve_lobe(W, L, H, cx - 7, cx + 5, 25.0, 11.0, 10.5, 7.2, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx + 7, cx - 5, 24.5, 11.0, 10.5, 7.0, c_lo, c_mid, c_lo),
        _carve_lobe(W, L, H, cx + 6, cx + 6, 26.5, 10.5, 10.0, 6.8, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx - 6, cx - 6, 26.0, 10.5, 10.0, 6.8, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx - 1, cx + 1, 35.0, 11.5, 11.5, 7.5, c_hi, c_top, c_mid),
    ]
    slices = _merge_slices(trunk, *lobes)
    return {
        "id": "k:great/ginkgo@3x3",
        "vpt": 16,
        "tiles": [3, 3],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_great_sakura():
    """Giant 3x3 ancient Kamakura cherry blossom tree."""
    W, L, H = 43, 43, 42
    cx = W // 2
    bark = hx("#5E3E38")
    bark_d = hx("#432B27")
    c_lo = hx("#D67D9E")
    c_mid = hx("#F5AEC6")
    c_hi = hx("#FCD2E1")
    c_top = hx("#FFF0F5")

    top_t = Plan(W, L)
    top_t.disc(cx, cx, 7.2, 7.2, bark_d)

    def elev_t():
        v = Elev(W, H)
        for z in range(0, 7):
            r = round(7.0 - z * 0.35)
            v.fill(cx - r, z, cx + r + 1, z + 1, bark_d if z < 3 else bark)
        v.fill(cx - 5, 6, cx + 6, 20, bark)
        v.paint(cx + 3, 6, cx + 6, 19, bark_d)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)

    lobes = [
        _carve_lobe(W, L, H, cx, cx, 24.5, 18.2, 18.2, 11.5, c_mid, c_hi, c_lo, (-3, 2, 2), (3, -2, -2)),
        _carve_lobe(W, L, H, cx - 8, cx + 4, 22.0, 11.0, 10.8, 7.0, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx + 8, cx - 4, 21.5, 11.0, 10.8, 7.0, c_lo, c_mid, c_lo),
        _carve_lobe(W, L, H, cx + 5, cx + 7, 23.0, 10.5, 10.5, 6.8, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx - 5, cx - 7, 23.5, 10.5, 10.5, 6.8, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx - 1, cx + 1, 32.5, 12.0, 12.0, 7.8, c_hi, c_top, c_mid),
    ]
    slices = _merge_slices(trunk, *lobes)
    return {
        "id": "k:great/sakura@3x3",
        "vpt": 16,
        "tiles": [3, 3],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_great_oak():
    """Grand 2x2 ancient oak tree."""
    W, L, H = 31, 31, 34
    cx = W // 2
    bark = hx("#6E4A36")
    bark_d = hx("#4E3325")
    c_lo = hx("#3E753C")
    c_mid = hx("#589E50")
    c_hi = hx("#7AC26B")
    c_top = hx("#9CD986")

    top_t = Plan(W, L)
    top_t.disc(cx, cx, 5.2, 5.2, bark_d)

    def elev_t():
        v = Elev(W, H)
        for z in range(0, 6):
            r = round(5.0 - z * 0.3)
            v.fill(cx - r, z, cx + r + 1, z + 1, bark_d if z < 2 else bark)
        v.fill(cx - 3, 5, cx + 4, 16, bark)
        v.paint(cx + 2, 5, cx + 4, 15, bark_d)
        return v

    trunk = carve4(top_t, elev_t(), elev_t(), elev_t(), round_=True)

    lobes = [
        _carve_lobe(W, L, H, cx, cx, 20.5, 13.5, 13.5, 8.8, c_mid, c_hi, c_lo, (-2, 2, 1.8), (2, -2, -1.8)),
        _carve_lobe(W, L, H, cx - 5, cx + 4, 19.0, 8.2, 8.0, 5.4, c_mid, c_hi, c_lo),
        _carve_lobe(W, L, H, cx + 5, cx - 4, 18.5, 8.0, 7.8, 5.2, c_lo, c_mid, c_lo),
        _carve_lobe(W, L, H, cx - 1, cx + 1, 26.5, 8.8, 8.8, 5.8, c_hi, c_top, c_mid),
    ]
    slices = _merge_slices(trunk, *lobes)
    return {
        "id": "k:great/oak@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def build():
    return [
        make_maple(),
        make_cedar(),
        make_ginkgo(),
        make_willow(),
        make_olive(),
        make_bamboo(),
        make_niwaki(),
        make_great_ginkgo(),
        make_great_sakura(),
        make_great_oak(),
    ]
