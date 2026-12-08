"""Kamakura shrine props: stone toro lantern, vermilion toro lantern, Kitsune fox statue, festival nobori banner."""
from __future__ import annotations

import numpy as np
from _lib import (
    Elev, GOLD, INK, Plan, SHOJI, SLATE, STONE, STONED, TIMBER, VERM, VERMD, WHITE,
    carve4, hx, shade,
)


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


def _make_toro(mid: str, red: bool):
    """Traditional Japanese stone or vermilion shrine toro lantern with glowing firebox."""
    W, L, H = 11, 11, 19
    cx = W // 2
    base_c = STONE
    base_d = STONED
    post_c = VERM if red else STONE
    post_d = VERMD if red else STONED
    cap_c = SLATE if red else hx("#B5B0A6")
    cap_hi = hx("#8996AD") if red else hx("#D9D4CA")
    cap_lo = hx("#525E73") if red else STONED
    glow = hx("#FFE38A")
    glow_hi = hx("#FFF6CC")
    finial = GOLD if red else hx("#D9D4CA")

    tp = Plan(W, L)
    tp.disc(cx, cx, 4.6, 4.6, cap_lo)
    tp.disc(cx, cx, 3.8, 3.8, cap_c)
    tp.disc(cx, cx, 2.4, 2.4, cap_hi)
    tp.disc(cx, cx, 1.2, 1.2, finial)

    def elev():
        v = Elev(W, H)
        # Stepped pedestal base z=0..3
        v.fill(cx - 3, 0, cx + 4, 2, base_d)
        v.fill(cx - 2, 2, cx + 3, 3, base_c)
        # Sturdy 3px pillar z=3..9
        v.fill(cx - 1, 3, cx + 2, 9, post_c)
        v.paint(cx + 1, 3, cx + 2, 9, post_d)
        # Flared lotus platform (chudai) z=9..11
        v.fill(cx - 3, 9, cx + 4, 11, post_d)
        v.paint(cx - 2, 10, cx + 3, 11, post_c)
        # Glowing firebox (hibukuro) z=11..15 with warm inner light & corner posts
        v.fill(cx - 2, 11, cx + 3, 15, glow)
        v.paint(cx - 1, 12, cx + 2, 14, glow_hi)
        v.paint(cx - 2, 11, cx - 1, 15, post_d)
        v.paint(cx + 2, 11, cx + 3, 15, post_d)
        # Broad curved cap (kasa) z=15..18
        v.fill(cx - 4, 15, cx + 5, 16, cap_lo)
        v.fill(cx - 3, 16, cx + 4, 17, cap_c)
        v.fill(cx - 2, 17, cx + 3, 18, cap_hi)
        # Hoju finial jewel z=18..19 (3px base -> never blinks)
        v.fill(cx - 1, 18, cx + 2, 19, finial)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(tp, side, front, back, round_=True)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_fox():
    """White stone Kitsune fox statue with red bib, upright bushy tail & pointed ears."""
    W, L, H = 11, 11, 18
    cx = W // 2
    ped = STONE
    ped_d = STONED
    fur = hx("#F7F3EA")
    fur_s = hx("#DDD6C8")
    bib = VERM
    bib_d = VERMD
    eye = INK
    ear_in = hx("#E8928C")

    parts = []

    # 1. Stepped stone pedestal z=0..4
    tp_p = Plan(W, L)
    tp_p.fill(1, 1, W - 1, L - 1, ped)
    sd_p = Elev(L, H)
    sd_p.fill(1, 0, L - 1, 2, ped_d)
    sd_p.fill(2, 2, L - 2, 4, ped)
    fb_p = Elev(W, H)
    fb_p.fill(1, 0, W - 1, 2, ped_d)
    fb_p.fill(2, 2, W - 2, 4, ped)
    parts.append(carve4(tp_p, sd_p, fb_p, fb_p))

    # 2. Seated Kitsune body + head + snout (facing +y front) z=4..15
    tp_b = Plan(W, L)
    tp_b.fill(3, 3, 8, 8, fur)       # body + chest
    tp_b.paint(3, 3, 8, 5, fur_s)
    tp_b.fill(2, 4, 9, 8, fur)       # slightly wider fox cheeks
    tp_b.fill(4, 8, 7, 10, fur)      # pointed fox snout at front

    sd_b = Elev(L, H)
    # Seated haunches & upright torso (y=3..8, z=4..11)
    sd_b.fill(3, 4, 8, 8, fur)
    sd_b.fill(4, 8, 8, 11, fur)
    sd_b.paint(7, 7, 8, 11, bib)     # red bib wrapping front chest
    # Head (y=4..8, z=11..15) + protruding snout (y=8..10, z=11..13)
    sd_b.fill(4, 11, 8, 15, fur)
    sd_b.fill(8, 11, 10, 13, fur)
    sd_b.px(9, 12, eye)              # black nose tip

    fr_b = Elev(W, H)
    fr_b.fill(3, 4, 8, 11, fur)
    # Iconic vermilion red bib (V-shaped yodarekake on front chest)
    fr_b.paint(3, 8, 8, 11, bib)
    fr_b.paint(4, 7, 7, 8, bib_d)
    # Slightly wider fox head (x=2..9, z=11..15) with spaced eyes & nose
    fr_b.fill(2, 11, 9, 15, fur)
    fr_b.px(3, 13, eye)
    fr_b.px(7, 13, eye)
    fr_b.px(5, 12, eye)

    bk_b = Elev(W, H)
    bk_b.fill(3, 4, 8, 11, fur_s)
    bk_b.fill(2, 11, 9, 15, fur_s)
    bk_b.paint(3, 11, 8, 15, fur)

    parts.append(carve4(tp_b, sd_b, fr_b, bk_b))

    # 3. Widely spaced pointed fox ears (2x2 base at x=2..4 and x=7..9) at z=15..18
    for ex0 in (2, 7):
        tp_e = Plan(W, L)
        tp_e.fill(ex0, 5, ex0 + 2, 7, fur)
        sd_e = Elev(L, H)
        sd_e.fill(5, 15, 7, 17, fur)
        sd_e.fill(5, 17, 7, 18, fur_s)
        fr_e = Elev(W, H)
        fr_e.fill(ex0, 15, ex0 + 2, 18, fur)
        fr_e.px(ex0 + (1 if ex0 == 2 else 0), 15, ear_in)
        fr_e.px(ex0 + (1 if ex0 == 2 else 0), 16, ear_in)
        bk_e = Elev(W, H)
        bk_e.fill(ex0, 15, ex0 + 2, 18, fur_s)
        parts.append(carve4(tp_e, sd_e, fr_e, bk_e))

    # 4. Upright curving bushy Kitsune tail behind body (y=1..4, z=4..13)
    tp_t = Plan(W, L)
    tp_t.fill(4, 1, 7, 4, fur)
    sd_t = Elev(L, H)
    sd_t.fill(2, 4, 4, 7, fur_s)
    sd_t.fill(1, 6, 4, 11, fur)
    sd_t.fill(1, 11, 3, 13, WHITE)   # bright white tail tip
    fb_t = Elev(W, H)
    fb_t.fill(4, 4, 7, 11, fur)
    fb_t.fill(4, 11, 7, 13, WHITE)
    parts.append(carve4(tp_t, sd_t, fb_t, fb_t))

    slices = _merge(*parts)
    return {
        "id": "k:fox",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": _views_from_slices(slices),
    }


def make_banner():
    """Japanese festival nobori banner on timber pole with Kamakura crest bands."""
    W, L, H = 11, 7, 23
    cy = L // 2
    pole = TIMBER
    pole_d = shade(TIMBER, 0.78)
    cloth = VERM
    cloth_d = VERMD
    cream = SHOJI

    tp = Plan(W, L)
    # Base + pole + 2px-thick banner cloth so it never blinks at 90 degrees!
    tp.fill(1, cy - 1, 5, cy + 2, STONE)
    tp.fill(2, cy - 1, 10, cy + 1, cloth)
    tp.fill(2, cy - 1, 4, cy + 1, pole)

    sd = Elev(L, H)
    sd.fill(cy - 1, 0, cy + 2, 2, STONED)
    sd.fill(cy - 1, 2, cy + 1, 23, pole)
    sd.paint(cy - 1, 5, cy + 1, 21, cloth)

    def fb(back: bool):
        v = Elev(W, H)
        # Stone weight stand at base
        v.fill(1, 0, 5, 2, STONED if back else STONE)
        # Vertical 2px timber pole
        v.fill(2, 2, 4, 23, pole_d if back else pole)
        # Horizontal top cross-bar
        v.fill(2, 21, 10, 23, pole)
        # Hanging nobori banner cloth (x=4..10, z=5..21)
        v.fill(4, 5, 10, 21, cloth_d if back else cloth)
        # Bold festive cream top/bottom trim + circular gold shrine crest
        v.paint(4, 19, 10, 21, cream)
        v.paint(4, 5, 10, 7, cream)
        v.paint(6, 12, 8, 15, GOLD)
        v.paint(5, 13, 9, 14, GOLD)
        # Subtle cloth tie tabs connecting to pole
        v.paint(3, 17, 5, 18, cream)
        v.paint(3, 10, 5, 11, cream)
        return v

    front, back = fb(False), fb(True)
    slices = carve4(tp, sd, front, back)
    return {
        "id": "k:banner",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": False,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", tp.a), ("SIDE", sd.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [
        _make_toro("k:toro", False),
        _make_toro("k:toro/red", True),
        make_fox(),
        make_banner(),
    ]
