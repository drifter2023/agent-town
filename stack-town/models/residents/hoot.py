"""Resident: Prof. Hoot the Owl teacher (4 walk frames)."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, GLASS, GOLD, INK, WHITE, carve4, hx, shade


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


def make_hoot():
    W, L, H = 13, 13, 21
    cx, cy = W // 2, L // 2

    plumage = hx("#A9744B")
    plumage_d = shade(plumage, 0.78)
    plumage_l = hx("#C28D62")
    cream = hx("#F6E3C5")
    beak = GOLD  # #F2C14E
    beak_d = shade(beak, 0.85)
    cardigan = hx("#6FB3E8")
    tweed = hx("#5292C9")
    pants = hx("#594A42")
    bowtie = hx("#D64F52")

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, plumage)
    top.disc(cx, cy, 2.0, 1.8, plumage_l)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, beak_d)
    side.fill(cy - 1, 2, cy + 2, 5, pants)
    side.fill(cy - 2, 5, cy + 3, 12, cardigan)
    side.fill(cy - 2, 7, cy + 1, 8, tweed)
    side.fill(cy - 1, 9, cy + 2, 10, tweed)
    side.fill(cy - 2, 12, cy + 3, 19, plumage)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, beak_d)
    front.fill(cx + 1, 0, cx + 3, 2, beak_d)
    front.fill(cx - 2, 2, cx, 5, pants)
    front.fill(cx + 1, 2, cx + 3, 5, pants)
    # Sky-blue tweed cardigan over cream chest + bow tie
    front.fill(cx - 3, 5, cx + 4, 12, cardigan)
    front.fill(cx - 1, 5, cx + 2, 12, cream)
    front.px(cx - 2, 9, tweed)
    front.px(cx + 2, 9, tweed)
    front.px(cx - 2, 7, tweed)
    front.px(cx + 2, 7, tweed)
    # Brown owl wingtips on lower sleeves
    front.fill(cx - 3, 5, cx - 2, 7, plumage)
    front.fill(cx + 3, 5, cx + 4, 7, plumage)
    # Bow tie right under chin
    front.fill(cx - 1, 11, cx + 2, 12, bowtie)
    # Owl head + cream facial disc
    front.fill(cx - 3, 12, cx + 4, 19, plumage)
    front.fill(cx - 3, 13, cx + 4, 17, cream)
    front.fill(cx - 2, 12, cx + 3, 18, cream)
    # Eyes inside cream disc
    front.px(cx - 2, 15, INK)
    front.px(cx + 2, 15, INK)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, beak_d)
    back.fill(cx + 1, 0, cx + 3, 2, beak_d)
    back.fill(cx - 2, 2, cx, 5, pants)
    back.fill(cx + 1, 2, cx + 3, 5, pants)
    back.fill(cx - 3, 5, cx + 4, 12, cardigan)
    back.fill(cx - 2, 7, cx + 3, 8, tweed)
    back.fill(cx - 2, 10, cx + 3, 11, tweed)
    back.fill(cx - 3, 5, cx - 2, 7, plumage)
    back.fill(cx + 3, 5, cx + 4, 7, plumage)
    back.fill(cx - 3, 12, cx + 4, 19, plumage)
    back.fill(cx - 2, 15, cx + 3, 16, plumage_l)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Distinct round spectacles: bright lenses with ink pupils & thin bridge
    # Keep center forehead (cx, z=16..17) open cream so glasses read as two round circles
    put(14, 17, cy + 1, cy + 3, cx - 2, cx + 3, cream)
    for ex in (cx - 2, cx + 2):
        # Soft round lens backdrop + crisp pupil
        put(15, 17, cy + 1, cy + 3, ex, ex + 1, WHITE)
        put(15, 16, cy + 1, cy + 3, ex, ex + 1, INK)
        # Outer spectacle temple rim
        outer = ex - 1 if ex < cx else ex + 1
        put(15, 17, cy + 1, cy + 3, outer, outer + 1, INK)
        # Bright glass glint next to pupil
        inner = ex + 1 if ex < cx else ex - 1
        put(15, 17, cy + 1, cy + 3, inner, inner + 1, GLASS)
    # Thin dark bridge between the two round lenses at z=15 only
    put(15, 16, cy + 1, cy + 3, cx, cx + 1, INK)
    # Subtle protruding glass rim pixels at y=cy+3 for 45/90/270/315 silhouette
    put(15, 16, cy + 3, cy + 4, cx - 2, cx - 1, INK)
    put(15, 16, cy + 3, cy + 4, cx + 2, cx + 3, INK)
    put(16, 17, cy + 3, cy + 4, cx - 2, cx - 1, WHITE)
    put(16, 17, cy + 3, cy + 4, cx + 2, cx + 3, WHITE)

    # Bright golden beak protruding forward (+y)
    put(13, 15, cy + 3, cy + 5, cx, cx + 1, beak)
    put(13, 14, cy + 2, cy + 4, cx - 1, cx + 2, beak_d)

    # Little owl ear tufts on top corners
    for side_s in (-1, 1):
        outer = cx + side_s * 3
        mid = cx + side_s * 2
        lo, hi = min(outer, mid), max(outer, mid) + 1
        put(18, 20, cy - 1, cy + 2, lo, hi, plumage)
        put(20, 21, cy - 1, cy + 1, outer, outer + 1, plumage_d)
        put(20, 21, cy - 1, cy + 1, mid, mid + 1, plumage_d)

    # Short layered owl tail feathers on back (-y)
    put(5, 8, cy - 4, cy - 2, cx - 1, cx + 2, plumage_d)
    put(6, 8, cy - 4, cy - 3, cx, cx + 1, plumage_l)

    frames = []
    for step in (0, 1, 0, -1):
        fr = base.copy()
        if step != 0:
            fr[:5, cy - 2:cy + 3, cx - 2:cx] = _shift_y(base[:5, cy - 2:cy + 3, cx - 2:cx], step)
            fr[:5, cy - 2:cy + 3, cx + 1:cx + 3] = _shift_y(base[:5, cy - 2:cy + 3, cx + 1:cx + 3], -step)
            fr[5:11, cy - 2:cy + 3, cx - 3:cx - 2] = _shift_y(base[5:11, cy - 2:cy + 3, cx - 3:cx - 2], -step)
            fr[5:11, cy - 2:cy + 3, cx + 3:cx + 4] = _shift_y(base[5:11, cy - 2:cy + 3, cx + 3:cx + 4], step)
        frames.append(fr)

    return {
        "id": "r:hoot",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_hoot()]
