"""Resident: Biscuit the Shiba dog mail carrier (4 walk frames)."""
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


def make_biscuit():
    W, L, H = 13, 13, 21
    cx, cy = W // 2, L // 2

    fur = hx("#F2A049")
    fur_d = shade(fur, 0.84)
    cream = hx("#F6E3C5")
    navy = hx("#3D4F7A")
    navy_d = shade(navy, 0.76)
    navy_l = hx("#52689B")
    leather = hx("#7D4E2D")
    leather_d = shade(leather, 0.76)
    strap = hx("#9A633C")

    # Core centered body & head carved with carve4(round_=True)
    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, fur)
    top.disc(cx, cy, 2.8, 2.7, navy)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, leather_d)
    side.fill(cy - 1, 2, cy + 2, 6, navy_d)
    side.fill(cy - 2, 6, cy + 3, 12, navy)
    side.fill(cy - 2, 12, cy + 3, 17, fur)
    side.fill(cy - 3, 16, cy + 1, 20, navy)
    side.fill(cy - 2, 17, cy + 3, 20, navy)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, leather_d)
    front.fill(cx + 1, 0, cx + 3, 2, leather_d)
    front.fill(cx - 2, 2, cx, 6, navy_d)
    front.fill(cx + 1, 2, cx + 3, 6, navy_d)
    front.fill(cx - 3, 6, cx + 4, 12, navy)
    front.fill(cx - 1, 11, cx + 2, 12, cream)
    front.px(cx, 10, GOLD)
    front.px(cx, 8, GOLD)
    front.fill(cx - 3, 6, cx - 2, 8, fur)
    front.fill(cx + 3, 6, cx + 4, 8, fur)
    # Shiba head face
    front.fill(cx - 3, 12, cx + 4, 17, fur)
    front.fill(cx - 2, 12, cx + 3, 14, cream)
    front.px(cx - 2, 15, INK)
    front.px(cx + 2, 15, INK)
    front.px(cx - 1, 16, cream)
    front.px(cx + 1, 16, cream)
    # Postal cap
    front.fill(cx - 3, 17, cx + 4, 20, navy)
    front.fill(cx - 3, 17, cx + 4, 18, navy_d)
    front.px(cx, 18, GOLD)
    front.px(cx, 19, GOLD)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, leather_d)
    back.fill(cx + 1, 0, cx + 3, 2, leather_d)
    back.fill(cx - 2, 2, cx, 6, navy_d)
    back.fill(cx + 1, 2, cx + 3, 6, navy_d)
    back.fill(cx - 3, 6, cx + 4, 12, navy)
    back.fill(cx - 3, 6, cx - 2, 8, fur)
    back.fill(cx + 3, 6, cx + 4, 8, fur)
    back.fill(cx - 3, 12, cx + 4, 16, fur)
    back.fill(cx - 3, 16, cx + 4, 20, navy)
    back.fill(cx - 2, 19, cx + 3, 20, navy_l)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Protruding Shiba cream muzzle + ink nose (+y front) & crisp eyes
    put(12, 15, cy + 3, cy + 4, cx - 1, cx + 2, cream)
    put(14, 15, cy + 3, cy + 4, cx, cx + 1, INK)
    put(15, 16, cy + 1, cy + 3, cx - 2, cx - 1, INK)
    put(15, 16, cy + 1, cy + 3, cx + 2, cx + 3, INK)

    # Navy cap visor brim sticking out front (+y)
    put(17, 18, cy + 3, cy + 5, cx - 2, cx + 3, navy_d)
    put(17, 18, cy + 3, cy + 4, cx - 3, cx + 4, navy_d)

    # Gold badge crisp on cap front (2-deep in y so it reads cleanly at 0 deg)
    put(18, 20, cy + 1, cy + 3, cx, cx + 1, GOLD)

    # Pointed Shiba ears poking up on sides of cap
    for side_s in (-1, 1):
        ex0 = cx + side_s * 3
        ex1 = cx + side_s * 2
        lo, hi = min(ex0, ex1), max(ex0, ex1) + 1
        put(17, 20, cy - 1, cy + 2, lo, hi, fur)
        # Cream inner ear facing front
        put(17, 19, cy + 1, cy + 2, ex1, ex1 + 1, cream)
        # Pointed tip (2px deep so it never blinks at diagonals)
        put(20, 21, cy - 1, cy + 1, ex0, ex0 + 1, fur_d)
        put(20, 21, cy - 1, cy + 1, ex1, ex1 + 1, fur)

    # Brown leather mail satchel on right (+x) hip + diagonal strap
    put(6, 10, cy - 1, cy + 2, cx + 3, cx + 5, leather)
    put(8, 10, cy - 1, cy + 2, cx + 4, cx + 5, strap)
    put(8, 9, cy, cy + 1, cx + 4, cx + 5, GOLD)  # brass clasp
    # Diagonal strap across front & back torso
    for z, x in ((11, cx - 2), (10, cx - 1), (9, cx), (8, cx + 1), (7, cx + 2)):
        for y in (cy + 2, cy - 2):
            if base[z, y, x, 3] > 0:
                base[z, y, x, :3] = strap

    # Curled ginger Shiba tail on back (-y) with cream underside/curl
    put(7, 9, cy - 4, cy - 2, cx - 1, cx + 2, fur)
    put(9, 11, cy - 5, cy - 3, cx - 1, cx + 2, fur)
    put(11, 13, cy - 4, cy - 2, cx - 1, cx + 2, cream)
    put(11, 12, cy - 5, cy - 4, cx - 1, cx + 2, fur_d)

    # 4 walk frames (legs & arms shift in y without disturbing tail or satchel)
    frames = []
    for step in (0, 1, 0, -1):
        fr = base.copy()
        if step != 0:
            # Left & right legs (z 0..6, central y band)
            fr[:6, cy - 2:cy + 3, cx - 2:cx] = _shift_y(base[:6, cy - 2:cy + 3, cx - 2:cx], step)
            fr[:6, cy - 2:cy + 3, cx + 1:cx + 3] = _shift_y(base[:6, cy - 2:cy + 3, cx + 1:cx + 3], -step)
            # Left arm swings opposite left leg (right side carries satchel, swings lightly on upper sleeve)
            fr[6:11, cy - 2:cy + 3, cx - 3:cx - 2] = _shift_y(base[6:11, cy - 2:cy + 3, cx - 3:cx - 2], -step)
            fr[10:12, cy - 2:cy + 3, cx + 3:cx + 4] = _shift_y(base[10:12, cy - 2:cy + 3, cx + 3:cx + 4], step)
        frames.append(fr)

    return {
        "id": "r:biscuit",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_biscuit()]
