"""Resident: Momo the Red panda barista (4 walk frames)."""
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


def make_momo():
    W, L, H = 13, 13, 21
    cx, cy = W // 2, L // 2

    russet = hx("#D9643E")
    russet_d = shade(russet, 0.80)
    cream = hx("#FAF7F2")
    paw = hx("#4A3028")
    apron = hx("#4E8A5C")
    apron_d = shade(apron, 0.78)
    shirt = hx("#F0E4CF")

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, russet)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, paw)
    side.fill(cy - 1, 2, cy + 2, 6, paw)
    side.fill(cy - 2, 6, cy + 3, 12, shirt)
    side.fill(cy + 1, 5, cy + 3, 11, apron)
    side.fill(cy - 2, 8, cy + 1, 9, apron_d)
    side.fill(cy - 2, 12, cy + 3, 18, russet)
    side.fill(cy, 12, cy + 3, 14, cream)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 6, paw)
    front.fill(cx + 1, 0, cx + 3, 6, paw)
    front.fill(cx - 3, 6, cx + 4, 12, shirt)
    # Dark brown red-panda paws on sleeves
    front.fill(cx - 3, 6, cx - 2, 9, paw)
    front.fill(cx + 3, 6, cx + 4, 9, paw)
    # Forest green barista apron
    front.fill(cx - 2, 5, cx + 3, 11, apron)
    front.fill(cx - 1, 11, cx + 2, 12, apron)
    front.fill(cx - 1, 6, cx + 2, 8, apron_d)
    # Red panda face with cream cheeks & eyebrow dots
    front.fill(cx - 3, 12, cx + 4, 18, russet)
    front.fill(cx - 3, 12, cx - 1, 14, cream)
    front.fill(cx + 2, 12, cx + 4, 14, cream)
    front.fill(cx - 1, 12, cx + 2, 14, cream)
    front.px(cx - 2, 15, INK)
    front.px(cx + 2, 15, INK)
    front.px(cx - 2, 16, cream)
    front.px(cx + 2, 16, cream)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 6, paw)
    back.fill(cx + 1, 0, cx + 3, 6, paw)
    back.fill(cx - 3, 6, cx + 4, 12, shirt)
    back.fill(cx - 3, 6, cx - 2, 9, paw)
    back.fill(cx + 3, 6, cx + 4, 9, paw)
    back.fill(cx - 2, 8, cx + 3, 9, apron)
    back.fill(cx - 3, 12, cx + 4, 18, russet)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Protruding cream muzzle + dark ink nose + crisp eyes & cream brows
    put(12, 15, cy + 3, cy + 4, cx - 1, cx + 2, cream)
    put(14, 15, cy + 3, cy + 4, cx, cx + 1, INK)
    put(15, 16, cy + 1, cy + 3, cx - 2, cx - 1, INK)
    put(15, 16, cy + 1, cy + 3, cx + 2, cx + 3, INK)
    put(16, 17, cy + 1, cy + 3, cx - 2, cx - 1, cream)
    put(16, 17, cy + 1, cy + 3, cx + 2, cx + 3, cream)

    # Red panda rounded ears with bright cream outer rims
    for side_s in (-1, 1):
        outer = cx + side_s * 3
        mid = cx + side_s * 2
        lo, hi = min(outer, mid), max(outer, mid) + 1
        put(17, 20, cy - 1, cy + 2, lo, hi, russet)
        # Cream rim on outer & top front edge
        put(18, 20, cy, cy + 2, outer, outer + 1, cream)
        put(19, 20, cy - 1, cy + 2, lo, hi, cream)
        put(17, 19, cy - 1, cy, lo, hi, russet_d)

    # Bushy red-and-cream ringed tail on back (-y)
    # Base attaches cleanly at y=cy-3..cy-2, extends out to y=1
    put(6, 9, cy - 3, cy - 2, cx - 1, cx + 2, russet)
    put(6, 9, cy - 4, cy - 3, cx - 1, cx + 2, cream)
    put(6, 10, cy - 5, cy - 4, cx - 1, cx + 2, russet)
    put(7, 10, cy - 6, cy - 5, cx - 1, cx + 2, cream)
    # Dark brown rounded tip
    put(7, 9, 0, 1, cx - 1, cx + 2, paw)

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
        "id": "r:momo",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_momo()]
