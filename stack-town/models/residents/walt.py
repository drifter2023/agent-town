"""Resident: Walt the Human fisher (4 walk frames)."""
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


def make_walt():
    W, L, H = 13, 13, 22
    cx, cy = W // 2, L // 2

    skin = hx("#D9A177")
    beard = hx("#8E8A96")
    beard_l = hx("#C2BEC9")
    beard_d = hx("#66626E")
    vest = hx("#58B7C4")
    vest_d = shade(vest, 0.78)
    vest_l = hx("#7AD0DC")
    cream = hx("#FAF3E3")
    navy = hx("#384D6E")
    pants = hx("#435061")
    boot = hx("#3B3330")
    hat = hx("#E6D3B0")
    hat_d = shade(hat, 0.84)

    top = Plan(W, L)
    top.disc(cx, cy, 4.3, 4.2, hat_d)
    top.disc(cx, cy, 3.1, 3.1, hat)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, boot)
    side.fill(cy - 1, 2, cy + 2, 6, pants)
    # Striped sweater visible on side sleeves + teal vest
    side.fill(cy - 2, 6, cy + 3, 12, cream)
    side.fill(cy - 2, 7, cy + 3, 8, navy)
    side.fill(cy - 2, 9, cy + 3, 10, navy)
    side.fill(cy - 2, 11, cy + 3, 12, navy)
    side.fill(cy - 1, 6, cy + 2, 12, vest)
    # Head & salt-and-pepper hair/beard (open face z=14..18 under hat brim!)
    side.fill(cy - 2, 12, cy + 3, 18, skin)
    side.fill(cy - 3, 13, cy + 1, 18, beard)
    side.fill(cy, 12, cy + 3, 14, beard)
    # Bucket hat brim & crown perched cleanly at z=18..22
    side.fill(cy - 4, 18, cy + 5, 19, hat_d)
    side.fill(cy - 3, 19, cy + 4, 20, navy)
    side.fill(cy - 3, 20, cy + 4, 22, hat)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, boot)
    front.fill(cx + 1, 0, cx + 3, 2, boot)
    front.fill(cx - 2, 2, cx, 6, pants)
    front.fill(cx + 1, 2, cx + 3, 6, pants)
    # Striped sweater base on arms & center chest
    front.fill(cx - 3, 6, cx + 4, 12, cream)
    for z in (7, 9, 11):
        front.fill(cx - 3, z, cx + 4, z + 1, navy)
    # Teal fishing vest panels + utility pockets
    front.fill(cx - 2, 6, cx, 12, vest)
    front.fill(cx + 1, 6, cx + 3, 12, vest)
    front.fill(cx - 2, 6, cx, 8, vest_l)
    front.fill(cx + 1, 6, cx + 3, 8, vest_l)
    # Tanned hands
    front.fill(cx - 3, 6, cx - 2, 7, skin)
    front.fill(cx + 3, 6, cx + 4, 7, skin)
    # Face + salt-and-pepper beard
    front.fill(cx - 3, 12, cx + 4, 18, skin)
    front.fill(cx - 3, 12, cx + 4, 14, beard)
    front.px(cx - 1, 13, beard_l)
    front.px(cx + 1, 13, beard_l)
    front.px(cx, 12, beard_d)
    front.px(cx - 1, 15, INK)
    front.px(cx + 1, 15, INK)
    # Bucket hat
    front.fill(cx - 4, 18, cx + 5, 19, hat_d)
    front.fill(cx - 3, 19, cx + 4, 20, navy)
    front.fill(cx - 3, 20, cx + 4, 22, hat)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, boot)
    back.fill(cx + 1, 0, cx + 3, 2, boot)
    back.fill(cx - 2, 2, cx, 6, pants)
    back.fill(cx + 1, 2, cx + 3, 6, pants)
    back.fill(cx - 3, 6, cx + 4, 12, cream)
    for z in (7, 9, 11):
        back.fill(cx - 3, z, cx + 4, z + 1, navy)
    back.fill(cx - 2, 6, cx + 3, 12, vest)
    back.fill(cx - 2, 6, cx + 3, 7, vest_d)
    back.fill(cx - 3, 6, cx - 2, 7, skin)
    back.fill(cx + 3, 6, cx + 4, 7, skin)
    # Salt-and-pepper hair in back
    back.fill(cx - 3, 13, cx + 4, 18, beard)
    back.fill(cx - 2, 14, cx + 3, 15, beard_l)
    # Bucket hat
    back.fill(cx - 4, 18, cx + 5, 19, hat_d)
    back.fill(cx - 3, 19, cx + 4, 20, navy)
    back.fill(cx - 3, 20, cx + 4, 22, hat)

    base = carve4(top, side, front, back, round_=True)

    def put(z0, z1, y0, y1, x0, x1, col):
        base[z0:z1, y0:y1, x0:x1, :3] = col
        base[z0:z1, y0:y1, x0:x1, 3] = 255

    # Protruding bushy salt-and-pepper beard on chin (+y front)
    put(11, 14, cy + 3, cy + 4, cx - 1, cx + 2, beard)
    put(12, 13, cy + 3, cy + 4, cx - 1, cx, beard_l)
    put(11, 12, cy + 3, cy + 4, cx, cx + 1, beard_d)
    put(13, 14, cy + 3, cy + 4, cx + 1, cx + 2, beard_l)

    # Crisp eyes & eyebrows clearly visible under bucket hat brim (2-deep in y)
    put(15, 16, cy + 1, cy + 3, cx - 1, cx, INK)
    put(15, 16, cy + 1, cy + 3, cx + 1, cx + 2, INK)
    put(16, 17, cy + 1, cy + 3, cx - 2, cx, beard_l)
    put(16, 17, cy + 1, cy + 3, cx + 1, cx + 3, beard_l)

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
        "id": "r:walt",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": _project_views(base),
    }


def build():
    return [make_walt()]
