"""Resident: Hana the Rabbit gardener (4 walk frames, tall H=23 ears)."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, GOLD, INK, carve4, hx, shade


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


def make_hana():
    W, L, H = 13, 13, 23
    cx, cy = W // 2, L // 2

    fur = hx("#FAF7F2")
    fur_d = hx("#E4DDD2")
    pink = hx("#F7B5CB")
    blush = hx("#F59CB9")
    overalls = hx("#C59CE6")
    overalls_d = shade(overalls, 0.82)
    shirt = hx("#FFF5DF")
    straw = hx("#EED38A")
    straw_d = shade(straw, 0.84)
    boot = hx("#6E584B")
    flower = hx("#F27490")
    leaf = hx("#64AD72")

    top = Plan(W, L)
    top.disc(cx, cy, 4.6, 4.4, straw)
    top.disc(cx, cy, 3.2, 3.0, fur)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, boot)
    side.fill(cy - 1, 2, cy + 2, 6, overalls_d)
    side.fill(cy - 2, 6, cy + 3, 12, shirt)
    side.fill(cy - 1, 6, cy + 3, 11, overalls)
    side.fill(cy - 2, 12, cy + 3, 17, fur)
    # Straw sun-hat brim
    side.fill(cy - 4, 17, cy + 5, 18, straw)
    side.fill(cy - 3, 18, cy + 4, 19, straw_d)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, boot)
    front.fill(cx + 1, 0, cx + 3, 2, boot)
    front.fill(cx - 2, 2, cx, 6, overalls_d)
    front.fill(cx + 1, 2, cx + 3, 6, overalls_d)
    # Cream shirt + lilac gardening overalls + gold buttons
    front.fill(cx - 3, 6, cx + 4, 12, shirt)
    front.fill(cx - 2, 6, cx + 3, 11, overalls)
    front.fill(cx - 2, 10, cx - 1, 12, overalls)
    front.fill(cx + 2, 10, cx + 3, 12, overalls)
    front.px(cx - 1, 10, GOLD)
    front.px(cx + 1, 10, GOLD)
    # Snow-white rabbit paws
    front.fill(cx - 3, 6, cx - 2, 8, fur)
    front.fill(cx + 3, 6, cx + 4, 8, fur)
    # Snow-white rabbit face
    front.fill(cx - 3, 12, cx + 4, 17, fur)
    front.px(cx - 1, 14, INK)
    front.px(cx + 1, 14, INK)
    front.px(cx, 13, pink)
    front.px(cx - 2, 13, blush)
    front.px(cx + 2, 13, blush)
    # Straw sun-hat brim
    front.fill(cx - 4, 17, cx + 5, 18, straw)
    front.fill(cx - 3, 18, cx + 4, 19, straw_d)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, boot)
    back.fill(cx + 1, 0, cx + 3, 2, boot)
    back.fill(cx - 2, 2, cx, 6, overalls_d)
    back.fill(cx + 1, 2, cx + 3, 6, overalls_d)
    back.fill(cx - 3, 6, cx + 4, 12, shirt)
    back.fill(cx - 2, 6, cx + 3, 10, overalls)
    back.px(cx - 1, 10, overalls)
    back.px(cx + 1, 10, overalls)
    back.px(cx, 11, overalls_d)
    back.fill(cx - 3, 6, cx - 2, 8, fur)
    back.fill(cx + 3, 6, cx + 4, 8, fur)
    back.fill(cx - 3, 12, cx + 4, 17, fur)
    back.fill(cx - 4, 17, cx + 5, 18, straw)
    back.fill(cx - 3, 18, cx + 4, 19, straw_d)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Cute pink rabbit nose & crisp eyes (2-deep in y)
    put(13, 14, cy + 2, cy + 4, cx, cx + 1, pink)
    put(14, 15, cy + 1, cy + 3, cx - 1, cx, INK)
    put(14, 15, cy + 1, cy + 3, cx + 1, cx + 2, INK)

    # Tall upright white rabbit ears poking cleanly through straw sun-hat!
    for side_s in (-1, 1):
        outer = cx + side_s * 2
        inner = cx + side_s * 1
        lo, hi = min(outer, inner), max(outer, inner) + 1
        put(18, 23, cy - 1, cy + 1, lo, hi, fur)
        # Pink inner ear strip on front face of each tall ear
        put(19, 22, cy, cy + 1, outer, outer + 1, pink)
        # Soft shaded back of ears for depth
        put(19, 22, cy - 1, cy, outer, outer + 1, fur_d)

    # Cheerful garden flower + green leaf accent on front-left of straw sun-hat brim!
    put(18, 19, cy + 2, cy + 4, cx - 4, cx - 2, flower)
    put(19, 20, cy + 2, cy + 3, cx - 3, cx - 2, GOLD)
    put(18, 19, cy + 1, cy + 3, cx - 4, cx - 3, leaf)

    # Fluffy snow-white rabbit puff tail on back (-y)
    put(5, 8, cy - 4, cy - 2, cx - 1, cx + 2, fur)
    put(5, 6, cy - 4, cy - 3, cx - 1, cx + 2, fur_d)
    put(6, 7, cy - 5, cy - 4, cx, cx + 1, fur)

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
        "id": "r:hana",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_hana()]
