"""Kamakura Great Buddha (Kotoku-in Daibutsu) — 4x4 iconic bronze landmark."""
from __future__ import annotations

import numpy as np

from _lib import (
    Elev, Plan, STONE, STONED, GOLD,
    carve4, hx, mix, shade,
)


def _composite(base: np.ndarray, top_vol: np.ndarray) -> np.ndarray:
    out = base.copy()
    m = top_vol[..., 3] > 0
    out[m] = top_vol[m]
    return out


def _composite_view(base: np.ndarray, over: np.ndarray) -> np.ndarray:
    out = base.copy()
    m = over[..., 3] > 0
    out[m] = over[m]
    return out


def make_buddha():
    W, L, H = 57, 57, 56
    cx, cy = W // 2, L // 2

    # Palette: aged Kamakura verdigris bronze + pale stone terrace (14 colours)
    stone_l = hx("#DED9CE")
    stone_m = STONE
    stone_d = STONED
    stone_dd = hx("#8B857B")

    br = hx("#72A292")       # main oxidized bronze
    br_l = hx("#96C2B0")     # sunlit chest, face highlight, folded hands
    br_d = hx("#548274")     # deeper bronze folds & lotus petals
    br_dd = hx("#3E655B")    # curly hair snails & deep creases
    br_eye = hx("#2C4842")   # serene downcast eyes & mouth
    urna = hx("#F2E6C0")     # forehead urna
    lotus_hi = mix(br, br_l, 0.45)

    # ------------------------------------------------------------ 1. Square stepped stone pedestal (round_=False)
    p_top = Plan(W, L)
    p_side = Elev(L, H)
    p_front = Elev(W, H)
    p_back = Elev(W, H)

    # Lower terrace (z=0..6): 47x45, upper plinth (z=6..12): 37x35
    x0, x1 = cx - 23, cx + 24
    y0, y1 = cy - 22, cy + 23
    ux0, ux1 = cx - 18, cx + 19
    uy0, uy1 = cy - 17, cy + 18

    p_top.fill(x0, y0, x1, y1, stone_l)
    p_top.paint(x0 + 1, y0 + 1, x1 - 1, y1 - 1, stone_m)
    p_top.fill(ux0, uy0, ux1, uy1, stone_l)
    p_top.paint(ux0 + 2, uy0 + 2, ux1 - 2, uy1 - 2, stone_m)

    def paint_pedestal(v: Elev, a0: int, a1: int, ua0: int, ua1: int):
        v.fill(a0, 0, a1, 6, stone_m)
        v.paint(a0, 0, a1, 1, stone_dd)
        v.paint(a0, 3, a1, 4, stone_d)
        v.paint(a0, 5, a1, 6, stone_l)
        # stone masonry joints
        for u in range(a0 + 6, a1 - 4, 8):
            v.paint(u, 1, u + 1, 3, stone_d)
            v.paint(u + 4, 4, u + 5, 5, stone_d)
        # upper plinth
        v.fill(ua0, 6, ua1, 12, stone_m)
        v.paint(ua0, 6, ua1, 7, stone_d)
        v.paint(ua0, 11, ua1, 12, stone_l)
        for u in range(ua0 + 5, ua1 - 3, 7):
            v.paint(u, 7, u + 1, 11, stone_d)

    paint_pedestal(p_side, y0, y1, uy0, uy1)
    paint_pedestal(p_front, x0, x1, ux0, ux1)
    paint_pedestal(p_back, x0, x1, ux0, ux1)

    # Subtle front step lip on pedestal (+y)
    p_front.paint(cx - 8, 0, cx + 9, 5, stone_l)
    p_front.paint(cx - 8, 2, cx + 9, 3, stone_d)

    pedestal_slices = carve4(p_top, p_side, p_front, p_back, round_=False)

    # ------------------------------------------------------------ 2. Sculpted bronze Daibutsu (round_=True)
    b_top = Plan(W, L)
    b_side = Elev(L, H)
    b_front = Elev(W, H)
    b_back = Elev(W, H)

    # TOP plan of seated bronze figure (front = +y = bottom of Plan)
    b_top.disc(cx, cy + 1, 19.5, 16.5, br_d)          # lotus base rim
    b_top.disc(cx, cy + 2, 18.0, 14.0, br)            # crossed knees & lap
    b_top.disc(cx, cy + 1, 13.5, 10.5, br)            # shoulders
    b_top.disc(cx, cy + 10, 6.0, 3.5, br_l)           # folded hands in lap
    b_top.disc(cx, cy + 2, 7.8, 7.5, br_dd)           # curly hair crown
    b_top.disc(cx, cy + 2, 3.6, 3.6, br_dd)           # ushnisha topknot

    # ---- FRONT elevation (u = x: 0..W-1, z = 0..H-1)
    # Lotus base z=12..16
    for z in range(12, 16):
        hw = 17 + (15 - z) // 2
        b_front.fill(cx - hw, z, cx + hw + 1, z + 1, br_d if z % 2 == 0 else lotus_hi)
    # Lotus petal ribs
    for u in range(cx - 16, cx + 17, 4):
        b_front.paint(u, 12, u + 2, 15, br)
        b_front.paint(u + 2, 12, u + 3, 15, br_dd)

    # Crossed legs / knees z=16..23
    b_front.disc(cx, 19, 18.5, 4.8, br)
    b_front.fill(cx - 17, 16, cx + 18, 20, br)
    # Shadowed crease under knees
    b_front.paint(cx - 17, 16, cx + 18, 17, br_d)
    # Knee highlights
    b_front.paint(cx - 15, 19, cx - 8, 22, br_l)
    b_front.paint(cx + 9, 19, cx + 16, 22, br_l)

    # Torso & broad draped shoulders z=21..39
    for z in range(21, 39):
        t = (z - 21) / 17.0
        if t < 0.65:
            hw = round(14.5 - 1.5 * np.sin(t * np.pi) + 0.8 * t)
        else:
            # smooth shoulder slope into neck
            u_t = (t - 0.65) / 0.35
            hw = round(14.0 * np.sqrt(max(0.0, 1.0 - u_t * u_t * 0.86)))
            hw = max(5, hw)
        b_front.fill(cx - hw, z, cx + hw + 1, z + 1, br)

    # Draped robe folds across torso (classic diagonal Kamakura kasaya folds)
    # Sunlit inner V-chest
    for z in range(28, 38):
        hw = max(1, round((z - 27) * 0.55))
        b_front.paint(cx - hw, z, cx + hw + 1, z + 1, br_l)
    # Diagonal robe bands left & right
    for i in range(13):
        b_front.paint(cx - 13 + i // 2, 35 - i, cx - 10 + i // 2, 36 - i, br_d)
        b_front.paint(cx - 9 + i // 2, 34 - i, cx - 7 + i // 2, 35 - i, br_dd)
        b_front.paint(cx + 9 - i // 2, 35 - i, cx + 12 - i // 2, 36 - i, br_d)
        b_front.paint(cx + 6 - i // 2, 33 - i, cx + 8 - i // 2, 34 - i, br_dd)

    # Folded Dhyana Mudra hands in lap (z=19..24)
    b_front.disc(cx, 21.5, 6.2, 2.8, br_l)
    b_front.paint(cx - 5, 19, cx + 6, 20, br_d)
    b_front.paint(cx - 2, 22, cx + 3, 24, br_l)   # touching thumbs
    b_front.px(cx, 21, br_d)

    # Neck z=38..41
    b_front.fill(cx - 5, 38, cx + 6, 41, br_d)
    b_front.paint(cx - 3, 39, cx + 4, 41, br)

    # Head z=40..52 + elongated ears (clean hairline so 45-deg cheeks stay bright bronze)
    b_front.disc(cx, 45.5, 7.2, 5.6, br)
    b_front.disc(cx, 44.8, 5.6, 4.0, br_l)       # serene sunlit face
    # Elongated earlobes (clean 2px vertical accents)
    b_front.fill(cx - 8, 41, cx - 6, 46, br_d)
    b_front.fill(cx + 7, 41, cx + 9, 46, br_d)
    b_front.paint(cx - 7, 42, cx - 6, 45, br)
    b_front.paint(cx + 7, 42, cx + 8, 45, br)

    # Curly hair cap (rahotsu) cleanly above brow z=48..52
    b_front.disc(cx, 49.6, 7.6, 3.0, br_dd)
    b_front.paint(cx - 5, 46, cx + 6, 48, br_l)  # clean sunlit forehead
    b_front.paint(cx - 6, 47, cx + 7, 48, br)
    # Hair curl texture highlights
    for uz in [(cx - 4, 50), (cx - 1, 51), (cx + 2, 51), (cx + 5, 50), (cx - 5, 49), (cx + 5, 49)]:
        b_front.px(uz[0], uz[1], br_d)

    # Serene face details: urna, downcast eyes, nose, gentle mouth
    b_front.px(cx, 47, urna)
    b_front.paint(cx - 4, 45, cx - 1, 46, br_eye)
    b_front.paint(cx + 2, 45, cx + 5, 46, br_eye)
    b_front.paint(cx, 43, cx + 1, 45, br)
    b_front.paint(cx - 2, 42, cx + 3, 43, br_eye)

    # Ushnisha (topknot) z=51..55
    b_front.disc(cx, 52.5, 3.8, 2.5, br_dd)
    b_front.paint(cx - 1, 53, cx + 2, 55, br_d)

    # ---- BACK elevation (matches FRONT silhouette exactly, with back robe folds)
    b_back.a = b_front.a.copy()
    # Replace face/chest with draped back robe & full curly hair back
    b_back.paint(cx - 14, 17, cx + 15, 38, br)
    for u in (cx - 9, cx - 4, cx + 3, cx + 8):
        b_back.paint(u, 20, u + 2, 36, br_d)
    b_back.paint(cx - 15, 16, cx + 16, 18, br_d)
    b_back.paint(cx - 8, 43, cx + 9, 52, br_dd)
    for u in range(cx - 6, cx + 7, 3):
        b_back.paint(u, 45, u + 1, 50, br_d)

    # ---- SIDE elevation (u = y: 0 = back -y, L-1 = front +y)
    # Lotus base z=12..16
    for z in range(12, 16):
        hw = 15 + (15 - z) // 2
        b_side.fill(cy + 1 - hw, z, cy + 2 + hw, z + 1, br_d if z % 2 == 0 else lotus_hi)
    for u in range(cy - 13, cy + 16, 4):
        b_side.paint(u, 12, u + 2, 15, br)

    # Crossed knees extending forward (+y -> high u) z=16..23
    b_side.fill(cy - 12, 16, cy + 16, 20, br)
    b_side.fill(cy - 11, 20, cy + 14, 23, br)
    b_side.paint(cy - 12, 16, cy + 16, 17, br_d)
    # Folded hands resting forward on lap (u = cy+9..cy+14, z=20..24)
    b_side.fill(cy + 8, 20, cy + 14, 24, br_l)

    # Torso with gentle meditative forward stoop (signature silhouette of Kamakura Daibutsu!)
    for z in range(21, 39):
        t = (z - 21) / 17.0
        # Slight forward shift of center as z rises
        c_u = cy - 1 + round(3.0 * t)
        if t < 0.65:
            hw = round(10.5 - 1.2 * t)
        else:
            u_t = (t - 0.65) / 0.35
            hw = max(5, round(9.5 * np.sqrt(max(0.0, 1.0 - u_t * u_t * 0.82))))
        b_side.fill(c_u - hw, z, c_u + hw + 1, z + 1, br)
    # Drape fold on side arm/shoulder
    for i in range(12):
        b_side.paint(cy + 2 - i // 3, 34 - i, cy + 5 - i // 3, 35 - i, br_d)
    b_side.paint(cy - 7, 23, cy - 4, 34, br_d)

    # Neck z=38..41
    b_side.fill(cy - 2, 38, cy + 7, 41, br_d)

    # Head z=40..52 (centered slightly forward at cy+2)
    b_side.disc(cy + 2.5, 45.5, 6.8, 5.6, br)
    b_side.paint(cy + 4, 41, cy + 10, 48, br_l)   # clean sunlit face/cheek profile
    b_side.paint(cy + 1, 41, cy + 3, 46, br_d)    # ear in side profile
    # Curly hair cap cleanly on crown & back of head (never creeping over cheeks!)
    b_side.disc(cy + 2.0, 49.6, 7.2, 3.0, br_dd)
    b_side.paint(cy - 5, 43, cy + 1, 50, br_dd)   # hair down back of head
    b_side.paint(cy + 4, 42, cy + 10, 48, br_l)   # restore clean cheek/face profile

    # Ushnisha topknot z=51..55
    b_side.disc(cy + 2.0, 52.5, 3.8, 2.5, br_dd)
    b_side.paint(cy + 1, 53, cy + 4, 55, br_d)

    bronze_slices = carve4(b_top, b_side, b_front, b_back, round_=True)

    # Composite bronze statue on top of square stone pedestal
    slices = _composite(pedestal_slices, bronze_slices)

    # Combined orthographic views for check sheet
    v_top = _composite_view(p_top.a, b_top.a)
    v_side = _composite_view(p_side.a, b_side.a)
    v_front = _composite_view(p_front.a, b_front.a)
    v_back = _composite_view(p_back.a, b_back.a)

    return {
        "id": "k:buddha",
        "vpt": 16,
        "tiles": [4, 4],
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", v_top), ("EAST", v_side), ("FRONT", v_front), ("BACK", v_back)],
    }


def build():
    return [make_buddha()]
