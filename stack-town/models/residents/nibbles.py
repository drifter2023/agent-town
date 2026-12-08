"""Resident: Nibbles the Hamster student (4 walk frames, compact H=18)."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, GOLD, INK, WHITE, carve4, hx, shade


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


def make_nibbles():
    W, L, H = 11, 11, 18
    cx, cy = W // 2, L // 2

    fur = hx("#F2C96B")
    fur_d = shade(fur, 0.84)
    cream = hx("#F6E3C5")
    hoodie = hx("#B59AE6")
    hoodie_d = shade(hoodie, 0.82)
    hoodie_l = hx("#D0BDF2")
    pack = hx("#3D4F7A")
    pack_d = shade(pack, 0.76)
    pack_l = hx("#52689B")
    pants = hx("#4E4A66")
    shoe = hx("#453E57")
    pink = hx("#F5A4B4")

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, fur)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, shoe)
    side.fill(cy - 1, 2, cy + 2, 5, pants)
    side.fill(cy - 2, 5, cy + 3, 11, hoodie)
    side.fill(cy - 2, 11, cy + 3, 17, fur)
    side.fill(cy, 11, cy + 3, 14, cream)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, shoe)
    front.fill(cx + 1, 0, cx + 3, 2, shoe)
    front.px(cx - 1, 0, WHITE)
    front.px(cx + 1, 0, WHITE)
    front.fill(cx - 2, 2, cx, 5, pants)
    front.fill(cx + 1, 2, cx + 3, 5, pants)
    # Lilac hoodie with kangaroo pocket & drawstrings
    front.fill(cx - 3, 5, cx + 4, 11, hoodie)
    front.fill(cx - 2, 5, cx + 3, 8, hoodie_d)
    front.px(cx - 1, 9, hoodie_l)
    front.px(cx + 1, 9, hoodie_l)
    front.px(cx, 10, cream)
    # Backpack straps on front shoulders
    front.fill(cx - 2, 9, cx - 1, 11, pack)
    front.fill(cx + 2, 9, cx + 3, 11, pack)
    # Golden paws
    front.fill(cx - 3, 5, cx - 2, 7, fur)
    front.fill(cx + 3, 5, cx + 4, 7, fur)
    # Round hamster head with cream cheeks
    front.fill(cx - 3, 11, cx + 4, 17, fur)
    front.fill(cx - 3, 11, cx + 4, 14, cream)
    front.px(cx - 1, 14, INK)
    front.px(cx + 1, 14, INK)
    front.px(cx, 13, pink)
    front.px(cx - 2, 12, pink)
    front.px(cx + 2, 12, pink)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, shoe)
    back.fill(cx + 1, 0, cx + 3, 2, shoe)
    back.fill(cx - 2, 2, cx, 5, pants)
    back.fill(cx + 1, 2, cx + 3, 5, pants)
    back.fill(cx - 3, 5, cx + 4, 11, hoodie)
    back.fill(cx - 3, 5, cx - 2, 7, fur)
    back.fill(cx + 3, 5, cx + 4, 7, fur)
    back.fill(cx - 3, 11, cx + 4, 17, fur)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Puffed hamster cheeks sticking out slightly on left & right front!
    put(11, 14, cy, cy + 3, cx - 4, cx - 3, cream)
    put(11, 14, cy, cy + 3, cx + 4, cx + 5, cream)
    put(12, 13, cy + 1, cy + 3, cx - 4, cx - 3, pink)
    put(12, 13, cy + 1, cy + 3, cx + 4, cx + 5, pink)
    # Crisp hamster nose & eyes (2-deep in y so 0 deg shines)
    put(12, 14, cy + 3, cy + 4, cx - 1, cx + 2, cream)
    put(13, 14, cy + 2, cy + 4, cx, cx + 1, pink)
    put(14, 15, cy + 1, cy + 3, cx - 1, cx, INK)
    put(14, 15, cy + 1, cy + 3, cx + 1, cx + 2, INK)

    # Tiny rounded hamster ears (2x2x2)
    for side_s in (-1, 1):
        outer = cx + side_s * 3
        mid = cx + side_s * 2
        lo, hi = min(outer, mid), max(outer, mid) + 1
        put(16, 18, cy - 1, cy + 1, lo, hi, fur)
        put(16, 17, cy, cy + 1, mid, mid + 1, pink)
        put(17, 18, cy - 1, cy, outer, outer + 1, fur_d)

    # Cute navy school backpack on back (-y)
    put(5, 10, cy - 4, cy - 2, cx - 2, cx + 3, pack)
    put(8, 10, cy - 4, cy - 3, cx - 2, cx + 3, pack_l)  # top flap
    put(5, 7, cy - 4, cy - 3, cx - 2, cx + 3, pack_d)
    put(7, 8, cy - 4, cy - 3, cx, cx + 1, GOLD)  # brass buckle
    # Folded lilac hoodie rim peeking above backpack
    put(10, 11, cy - 3, cy - 2, cx - 2, cx + 3, hoodie_l)

    frames = []
    for step in (0, 1, 0, -1):
        fr = base.copy()
        if step != 0:
            fr[:5, cy - 2:cy + 3, cx - 2:cx] = _shift_y(base[:5, cy - 2:cy + 3, cx - 2:cx], step)
            fr[:5, cy - 2:cy + 3, cx + 1:cx + 3] = _shift_y(base[:5, cy - 2:cy + 3, cx + 1:cx + 3], -step)
            fr[5:10, cy - 2:cy + 3, cx - 3:cx - 2] = _shift_y(base[5:10, cy - 2:cy + 3, cx - 3:cx - 2], -step)
            fr[5:10, cy - 2:cy + 3, cx + 3:cx + 4] = _shift_y(base[5:10, cy - 2:cy + 3, cx + 3:cx + 4], step)
        frames.append(fr)

    return {
        "id": "r:nibbles",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_nibbles()]
