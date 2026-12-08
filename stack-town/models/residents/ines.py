"""Resident: Ines the Human nurse (4 walk frames)."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, INK, VERM, WHITE, carve4, hx, shade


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


def make_ines():
    W, L, H = 11, 11, 20
    cx, cy = W // 2, L // 2

    skin = hx("#D9A177")
    blush = hx("#D67D78")
    hair = hx("#4A3228")
    hair_l = hx("#634436")
    scrubs = hx("#6CC9A0")
    scrubs_d = shade(scrubs, 0.82)
    scrubs_l = hx("#8EE0BC")
    cap_d = hx("#E4E8EE")
    shoe = hx("#F4F6F9")
    sole = hx("#B8C0CC")
    cross = VERM  # #E2503A

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, hair)
    top.fill(cx - 2, cy - 1, cx + 3, cy + 2, WHITE)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 1, sole)
    side.fill(cy - 1, 1, cy + 2, 2, shoe)
    side.fill(cy - 1, 2, cy + 2, 6, scrubs_d)
    side.fill(cy - 2, 6, cy + 3, 12, scrubs)
    side.fill(cy - 2, 12, cy + 3, 17, skin)
    # Dark chestnut bob hair framing sides & back down to neck
    side.fill(cy - 3, 11, cy + 1, 18, hair)
    side.fill(cy - 2, 16, cy + 3, 18, hair)
    # White nurse cap on top
    side.fill(cy - 1, 18, cy + 3, 20, WHITE)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 1, sole)
    front.fill(cx + 1, 0, cx + 3, 1, sole)
    front.fill(cx - 2, 1, cx, 2, shoe)
    front.fill(cx + 1, 1, cx + 3, 2, shoe)
    front.fill(cx - 2, 2, cx, 6, scrubs_d)
    front.fill(cx + 1, 2, cx + 3, 6, scrubs_d)
    # Mint green scrubs top + V-neck + pockets + tan forearms
    front.fill(cx - 3, 6, cx + 4, 12, scrubs)
    front.px(cx, 11, skin)
    front.fill(cx - 2, 6, cx, 8, scrubs_l)
    front.fill(cx + 1, 6, cx + 3, 8, scrubs_l)
    front.fill(cx - 3, 6, cx - 2, 8, skin)
    front.fill(cx + 3, 6, cx + 4, 8, skin)
    # Head & bob framing face
    front.fill(cx - 3, 12, cx + 4, 17, skin)
    front.fill(cx - 3, 12, cx - 2, 17, hair)
    front.fill(cx + 3, 12, cx + 4, 17, hair)
    front.px(cx - 1, 14, INK)
    front.px(cx + 1, 14, INK)
    front.px(cx - 2, 13, blush)
    front.px(cx + 2, 13, blush)
    front.fill(cx - 3, 16, cx + 4, 18, hair)
    # Nurse cap
    front.fill(cx - 2, 18, cx + 3, 20, WHITE)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 1, sole)
    back.fill(cx + 1, 0, cx + 3, 1, sole)
    back.fill(cx - 2, 1, cx, 2, shoe)
    back.fill(cx + 1, 1, cx + 3, 2, shoe)
    back.fill(cx - 2, 2, cx, 6, scrubs_d)
    back.fill(cx + 1, 2, cx + 3, 6, scrubs_d)
    back.fill(cx - 3, 6, cx + 4, 12, scrubs)
    back.fill(cx - 3, 6, cx - 2, 8, skin)
    back.fill(cx + 3, 6, cx + 4, 8, skin)
    # Full chestnut bob in back
    back.fill(cx - 3, 11, cx + 4, 18, hair)
    back.fill(cx - 2, 15, cx + 3, 16, hair_l)
    back.fill(cx - 2, 18, cx + 3, 20, cap_d)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Crisp folded white nurse cap with tiny red cross emblem on front
    put(18, 20, cy - 1, cy + 3, cx - 2, cx + 3, WHITE)
    put(18, 19, cy, cy + 2, cx - 3, cx + 4, cap_d)  # cap side wings
    # Tiny red cross painted 2-deep in y (cy+1..cy+3) so it reads brightly at 0/45/315 deg!
    put(18, 20, cy + 1, cy + 3, cx, cx + 1, cross)
    put(18, 19, cy + 1, cy + 3, cx - 1, cx + 2, cross)

    # Crisp eyes (2-deep in y)
    put(14, 15, cy + 1, cy + 3, cx - 1, cx, INK)
    put(14, 15, cy + 1, cy + 3, cx + 1, cx + 2, INK)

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
        "id": "r:ines",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_ines()]
