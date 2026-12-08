"""Resident: Tom the Human grocer (4 walk frames)."""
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


def make_tom():
    W, L, H = 11, 11, 20
    cx, cy = W // 2, L // 2

    skin = hx("#F2C9A5")
    blush = hx("#E89B8B")
    hair = hx("#7A4A2E")
    hair_l = hx("#965E3D")
    hair_d = shade(hair, 0.78)
    apron = hx("#F7CF5A")
    apron_d = shade(apron, 0.84)
    shirt = hx("#FFFDF6")
    pants = hx("#3E4554")
    shoe = hx("#4A3428")

    top = Plan(W, L)
    top.disc(cx, cy, 3.6, 3.4, hair)
    top.fill(cx - 2, cy - 1, cx + 1, cy + 1, hair_l)
    top.px(cx + 1, cy, hair_l)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, shoe)
    side.fill(cy - 1, 2, cy + 2, 6, pants)
    side.fill(cy - 2, 6, cy + 3, 12, shirt)
    side.fill(cy + 1, 5, cy + 3, 11, apron)
    side.fill(cy - 2, 8, cy + 1, 9, apron_d)  # waist apron tie
    side.fill(cy - 2, 12, cy + 3, 17, skin)
    side.fill(cy - 3, 13, cy + 1, 19, hair)
    side.fill(cy - 2, 17, cy + 3, 19, hair)
    side.fill(cy - 1, 19, cy + 2, 20, hair_l)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, shoe)
    front.fill(cx + 1, 0, cx + 3, 2, shoe)
    front.fill(cx - 2, 2, cx, 6, pants)
    front.fill(cx + 1, 2, cx + 3, 6, pants)
    front.fill(cx - 3, 6, cx + 4, 12, shirt)
    # Rolled sleeves showing warm skin forearms
    front.fill(cx - 3, 6, cx - 2, 9, skin)
    front.fill(cx + 3, 6, cx + 4, 9, skin)
    # Sunny yellow grocer apron + bib + pocket
    front.fill(cx - 2, 5, cx + 3, 11, apron)
    front.fill(cx - 1, 11, cx + 2, 12, apron)
    front.fill(cx - 1, 6, cx + 2, 8, apron_d)
    # Head & face
    front.fill(cx - 3, 12, cx + 4, 17, skin)
    front.px(cx - 1, 14, INK)
    front.px(cx + 1, 14, INK)
    front.px(cx - 2, 13, blush)
    front.px(cx + 2, 13, blush)
    # Tousled brown hair
    front.fill(cx - 3, 16, cx + 4, 19, hair)
    front.px(cx - 2, 16, hair_d)
    front.px(cx + 1, 16, hair_l)
    front.fill(cx - 2, 19, cx + 3, 20, hair_l)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, shoe)
    back.fill(cx + 1, 0, cx + 3, 2, shoe)
    back.fill(cx - 2, 2, cx, 6, pants)
    back.fill(cx + 1, 2, cx + 3, 6, pants)
    back.fill(cx - 3, 6, cx + 4, 12, shirt)
    back.fill(cx - 3, 6, cx - 2, 9, skin)
    back.fill(cx + 3, 6, cx + 4, 9, skin)
    # Apron waist tie bow on back
    back.fill(cx - 2, 8, cx + 3, 9, apron)
    back.fill(cx - 1, 7, cx + 2, 8, apron_d)
    # Back hair
    back.fill(cx - 3, 13, cx + 4, 19, hair)
    back.fill(cx - 2, 19, cx + 3, 20, hair_l)

    base = carve4(top, side, front, back, round_=True)

    # Subtle tousled tufts on top crown
    base[19, cy - 1:cy + 2, cx - 2:cx, :3] = hair
    base[19, cy - 1:cy + 2, cx - 2:cx, 3] = 255
    base[19, cy:cy + 2, cx + 1:cx + 3, :3] = hair_l
    base[19, cy:cy + 2, cx + 1:cx + 3, 3] = 255
    # Crisp bangs tuft dipping on front
    base[16, cy + 2, cx - 1:cx + 1, :3] = hair_d
    base[16, cy + 2, cx - 1:cx + 1, 3] = 255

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
        "id": "r:tom",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_tom()]
