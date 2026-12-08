"""Starter carved trees: Kamakura Sakura, Oak, and Pine trees (1x1)."""
from __future__ import annotations

from _lib import Elev, Plan, carve4, hx, shade


def make_round_tree(mid: str, c_main: str, c_hi: str, c_lo: str):
    W, L, H = 21, 21, 23
    cx = W // 2
    trunk = hx("#7A5038")
    cm, ch, cl = hx(c_main), hx(c_hi), hx(c_lo)

    top = Plan(W, L)
    top.disc(cx, cx, 9.2, 9.2, cm)
    top.disc(cx - 2, cx + 1, 6.2, 6.2, ch)
    top.disc(cx + 2, cx - 2, 5.2, 5.2, cl)

    def elev():
        v = Elev(W, H)
        v.fill(cx - 2, 0, cx + 3, 10, trunk)
        v.disc(cx, 15, 9.2, 6.4, cm)
        v.disc(cx - 2, 16.5, 6.0, 4.4, ch)
        v.disc(cx + 2, 12.5, 5.4, 3.6, cl)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(top, side, front, back, round_=True)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def make_pine_tree(mid: str, c_main: str, c_hi: str, c_lo: str, H: int = 31):
    W, L = 17, 17
    cx = W // 2
    trunk = hx("#7A5038")
    cm, ch, cl = hx(c_main), hx(c_hi), hx(c_lo)

    top = Plan(W, L)
    top.disc(cx, cx, 7.2, 7.2, cl)
    top.disc(cx, cx, 5.2, 5.2, cm)
    top.disc(cx, cx, 2.8, 2.8, ch)

    def elev():
        v = Elev(W, H)
        v.fill(cx - 1, 0, cx + 2, 9, trunk)
        tiers = [(7, 17, 7.2, cl), (13, 24, 5.8, cm), (20, H, 4.2, ch)]
        for z0, z1, r0, col in tiers:
            for z in range(z0, z1):
                t = (z - z0) / max(1, z1 - z0)
                r = max(1, round(r0 * (1 - t * 0.85)))
                v.fill(cx - r, z, cx + r + 1, z + 1, col)
        return v

    side, front, back = elev(), elev(), elev()
    slices = carve4(top, side, front, back, round_=True)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": [1, 1],
        "flex": True,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("SIDE", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [
        make_round_tree("k:tree/sakura", "#F7B2C8", "#FBD6E2", "#DE8AA8"),
        make_round_tree("k:tree/oak", "#5AA052", "#78BF6A", "#447E40"),
        make_pine_tree("k:tree/pine", "#437E52", "#5D9E68", "#31603E", H=31),
    ]
