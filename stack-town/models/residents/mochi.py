"""Resident: Mochi the Cat shop clerk (4 walk frames)."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, INK, carve4, hx, shade


def _shift_y(arr: np.ndarray, dy: int) -> np.ndarray:
    out = np.zeros_like(arr)
    if dy == 0:
        return arr.copy()
    if dy > 0:
        out[:, dy:, :] = arr[:, :-dy, :]
    else:
        out[:, :dy, :] = arr[:, -dy:, :]
    return out


def _project_views(vol: np.ndarray):
    h, l, w, _ = vol.shape
    top = np.zeros((l, w, 4), np.uint8)
    for z in range(h):
        m = vol[z, ..., 3] > 0
        top[m] = vol[z][m]

    side = np.zeros((h, l, 4), np.uint8)
    for x in range(w):
        col = vol[:, :, x]
        m = col[..., 3] > 0
        side[::-1][m] = col[m]

    front = np.zeros((h, w, 4), np.uint8)
    for y in range(l):
        sl = vol[:, y, :]
        m = sl[..., 3] > 0
        front[::-1][m] = sl[m]

    back = np.zeros((h, w, 4), np.uint8)
    for y in range(l - 1, -1, -1):
        sl = vol[:, y, :]
        m = sl[..., 3] > 0
        back[::-1][m] = sl[m]

    return [("TOP", top), ("SIDE", side), ("FRONT", front), ("BACK", back)]


def make_mochi():
    W, L, H = 13, 13, 21
    cx, cy = W // 2, L // 2

    cream = hx("#F6E3C5")
    cream_d = shade(cream, 0.90)
    ginger = hx("#F2A049")
    ginger_d = shade(ginger, 0.85)
    cardigan = hx("#F28BB0")
    cardigan_d = shade(cardigan, 0.82)
    shirt = hx("#FFFDF6")
    skirt = hx("#69526A")
    shoe = hx("#4A3748")
    pink = hx("#F7A6BE")

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, cream)
    # Ginger crown stripes visible from above
    top.fill(cx - 1, cy - 2, cx + 2, cy - 1, ginger)
    top.fill(cx - 1, cy + 1, cx + 2, cy + 2, ginger)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, shoe)
    side.fill(cy - 1, 2, cy + 2, 6, skirt)
    side.fill(cy - 2, 6, cy + 3, 12, cardigan)
    side.fill(cy - 2, 12, cy + 3, 18, cream)
    # Cheek/back ginger stripes
    side.fill(cy - 2, 14, cy, 15, ginger)
    side.fill(cy - 2, 16, cy + 1, 17, ginger)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, shoe)
    front.fill(cx + 1, 0, cx + 3, 2, shoe)
    front.fill(cx - 2, 2, cx, 6, skirt)
    front.fill(cx + 1, 2, cx + 3, 6, skirt)
    # Rose-pink cardigan over white shirt
    front.fill(cx - 3, 6, cx + 4, 12, cardigan)
    front.fill(cx - 1, 6, cx + 2, 12, shirt)
    front.px(cx, 10, cardigan_d)
    front.px(cx, 8, cardigan_d)
    # Cream cat paws at sleeve ends
    front.fill(cx - 3, 6, cx - 2, 8, cream)
    front.fill(cx + 3, 6, cx + 4, 8, cream)
    # Cat face
    front.fill(cx - 3, 12, cx + 4, 18, cream)
    front.px(cx - 1, 15, INK)
    front.px(cx + 1, 15, INK)
    front.px(cx, 13, pink)
    front.px(cx - 2, 13, pink)
    front.px(cx + 2, 13, pink)
    # Ginger forehead tabby stripes
    front.px(cx - 1, 17, ginger)
    front.px(cx, 17, ginger)
    front.px(cx + 1, 17, ginger)
    front.px(cx - 3, 15, ginger)
    front.px(cx + 3, 15, ginger)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, shoe)
    back.fill(cx + 1, 0, cx + 3, 2, shoe)
    back.fill(cx - 2, 2, cx, 6, skirt)
    back.fill(cx + 1, 2, cx + 3, 6, skirt)
    back.fill(cx - 3, 6, cx + 4, 12, cardigan)
    back.fill(cx - 3, 6, cx - 2, 8, cream)
    back.fill(cx + 3, 6, cx + 4, 8, cream)
    back.fill(cx - 3, 12, cx + 4, 18, cream)
    back.fill(cx - 2, 16, cx + 3, 17, ginger)
    back.fill(cx - 1, 14, cx + 2, 15, ginger)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Crisp cat eyes & cute pink nose (2-deep in y so 0 deg never skips)
    put(14, 16, cy + 1, cy + 3, cx - 2, cx - 1, INK)
    put(14, 16, cy + 1, cy + 3, cx + 2, cx + 3, INK)
    put(13, 14, cy + 2, cy + 4, cx, cx + 1, pink)

    # Pointed cat ears with pink inner and ginger tips
    for side_s in (-1, 1):
        outer = cx + side_s * 3
        mid = cx + side_s * 2
        inner = cx + side_s * 1
        lo, hi = min(outer, inner), max(outer, inner) + 1
        put(17, 19, cy - 1, cy + 2, lo, hi, cream)
        put(18, 19, cy + 1, cy + 2, mid, mid + 1, pink)
        lo2, hi2 = min(outer, mid), max(outer, mid) + 1
        put(19, 20, cy - 1, cy + 2, lo2, hi2, ginger)
        put(20, 21, cy - 1, cy + 1, lo2, hi2, ginger_d)

    # Cute long striped cat tail curving up the back (-y), 2px wide minimum
    put(6, 8, cy - 4, cy - 2, cx - 1, cx + 1, cream)
    put(8, 10, cy - 5, cy - 3, cx - 1, cx + 1, ginger)
    put(10, 12, cy - 5, cy - 3, cx - 1, cx + 1, cream_d)
    put(12, 14, cy - 5, cy - 3, cx - 1, cx + 1, ginger)
    put(14, 16, cy - 4, cy - 2, cx - 1, cx + 1, ginger_d)

    frames = []
    for step in (0, 1, 0, -1):
        fr = base.copy()
        if step != 0:
            fr[:6, cy - 2:cy + 3, cx - 2:cx] = _shift_y(base[:6, cy - 2:cy + 3, cx - 2:cx], step)
            fr[:6, cy - 2:cy + 3, cx + 1:cx + 3] = _shift_y(base[:6, cy - 2:cy + 3, cx + 1:cx + 3], -step)
            fr[6:11, cy - 2:cy + 3, cx - 3:cx - 2] = _shift_y(base[6:11, cy - 2:cy + 3, cx - 3:cx - 2], -step)
            fr[6:11, cy - 2:cy + 3, cx + 3:cx + 4] = _shift_y(base[6:11, cy - 2:cy + 3, cx + 3:cx + 4], step)
        frames.append(fr)

    return {
        "id": "r:mochi",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_mochi()]
