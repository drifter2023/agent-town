"""Starter carved resident: Mei the baker (4 walk frames) proving multi-frame resident contract."""
from __future__ import annotations

import numpy as np
from _lib import Elev, Plan, INK, WHITE, carve4, hx, shade


def make_mei():
    W, L, H = 11, 11, 20
    cx, cy = W // 2, L // 2
    skin = hx("#FBE0CB")
    hair = hx("#2E2633")
    dress = hx("#F2836B")
    apron = hx("#FFFDF6")
    shoe = hx("#523C36")
    blush = hx("#F5A4A4")

    top = Plan(W, L)
    top.disc(cx, cy, 3.4, 3.2, hair)
    top.disc(cx, cy, 2.2, 2.0, WHITE)

    side = Elev(L, H)
    side.fill(cy - 1, 0, cy + 2, 2, shoe)
    side.fill(cy - 1, 2, cy + 2, 6, shade(dress, 0.72))
    side.fill(cy - 2, 6, cy + 3, 12, dress)
    side.fill(cy + 1, 6, cy + 3, 11, apron)
    side.fill(cy - 2, 12, cy + 3, 17, skin)
    side.fill(cy - 3, 13, cy + 1, 18, hair)
    side.fill(cy - 2, 17, cy + 3, 20, WHITE)

    front = Elev(W, H)
    front.fill(cx - 2, 0, cx, 2, shoe)
    front.fill(cx + 1, 0, cx + 3, 2, shoe)
    front.fill(cx - 2, 2, cx, 6, shade(dress, 0.72))
    front.fill(cx + 1, 2, cx + 3, 6, shade(dress, 0.72))
    front.fill(cx - 3, 6, cx + 4, 12, dress)
    front.fill(cx - 2, 6, cx + 3, 11, apron)
    front.fill(cx - 3, 12, cx + 4, 17, skin)
    front.px(cx - 1, 14, INK)
    front.px(cx + 1, 14, INK)
    front.px(cx - 2, 13, blush)
    front.px(cx + 2, 13, blush)
    front.fill(cx - 3, 16, cx + 4, 18, hair)
    front.fill(cx - 2, 18, cx + 3, 20, WHITE)

    back = Elev(W, H)
    back.fill(cx - 2, 0, cx, 2, shoe)
    back.fill(cx + 1, 0, cx + 3, 2, shoe)
    back.fill(cx - 2, 2, cx, 6, shade(dress, 0.72))
    back.fill(cx + 1, 2, cx + 3, 6, shade(dress, 0.72))
    back.fill(cx - 3, 6, cx + 4, 12, dress)
    back.fill(cx - 3, 12, cx + 4, 18, hair)
    back.fill(cx - 2, 18, cx + 3, 20, WHITE)

    base = carve4(top, side, front, back, round_=True)

    frames = []
    for step in (0, 1, 0, -1):
        fr = base.copy()
        if step != 0:
            left = base[:6, :, :cx].copy()
            right = base[:6, :, cx + 1:].copy()
            fr[:6, :, :cx] = np.roll(left, step, axis=1)
            fr[:6, :, cx + 1:] = np.roll(right, -step, axis=1)
            larm = base[6:11, :, :cx - 2].copy()
            rarm = base[6:11, :, cx + 3:].copy()
            fr[6:11, :, :cx - 2] = np.roll(larm, -step, axis=1)
            fr[6:11, :, cx + 3:] = np.roll(rarm, step, axis=1)
        frames.append(fr)

    return {
        "id": "r:mei",
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "slices": frames,
        "views": [("TOP", top.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [make_mei()]
