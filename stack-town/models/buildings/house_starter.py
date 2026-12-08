"""Starter carved building: Kamakura Garden House (2x2) proving the Stage 2 contract."""
from __future__ import annotations

from _lib import (
    Elev, Plan, INK, WHITE, GLASS, GOLD, STONE,
    carve5, door, hx, mix, shade, window,
)


def make_garden_house():
    # 2x2 tiles at vpt=16 -> 31x33 odd dimensions
    W, L = 31, 33
    EO = 2
    y0, y1 = EO, L - EO
    WH, RH, CH = 19, 12, 4
    RIDGE_W = 3
    ridge = WH - 1 + RH
    H = ridge + 1 + CH
    run = (L - RIDGE_W) // 2

    wall = hx("#FFF4E2")
    roof = hx("#C4685A")
    door_c = hx("#A0603E")
    chim = hx("#9A6450")

    def span(z):
        t = (z - (WH - 1)) / RH
        k = round(run * t)
        return k, L - k

    def roof_row(z):
        if z == WH - 1:
            return shade(roof, 0.72)
        if z >= ridge:
            return shade(roof, 0.86)
        return shade(roof, 0.88) if (ridge - z) % 3 == 0 else roof

    def roof_z(y):
        best = WH - 1
        for z in range(WH - 1, ridge + 1):
            lo, hi = span(z)
            if lo <= y < hi:
                best = z
        return best

    # TOP view (front +y at bottom)
    top = Plan(W, L)
    for y in range(L):
        top.fill(0, y, W, y + 1, roof_row(roof_z(y)))
    # chimney on ridge (flat 3x3 strip)
    cx0, cy0 = W - 9, (L - RIDGE_W) // 2
    top.fill(cx0, cy0, cx0 + 3, cy0 + 3, chim)
    top.px(cx0 + 1, cy0 + 1, shade(chim, 0.55))

    def side_base():
        v = Elev(L, H)
        v.fill(y0, 0, y1, 2, STONE)
        v.fill(y0, 2, y1, WH - 1, wall)
        for z in range(WH - 1, ridge + 1):
            lo, hi = span(z)
            v.fill(lo, z, hi, z + 1, roof_row(z))
            g0, g1 = max(y0, lo + 3), min(y1, hi - 3)
            if z >= WH and g1 > g0:
                v.paint(g0, z, g1, z + 1, wall)
        v.fill(cy0, ridge + 1, cy0 + 3, H, chim)
        return v

    east = side_base()
    window(east, y0 + 5, 6, y0 + 12, 13)
    window(east, y1 - 12, 6, y1 - 5, 13)

    west = side_base()
    # west gable: flower box + small attic window
    window(west, L // 2 - 3, 7, L // 2 + 4, 14)
    west.paint(L // 2 - 4, 5, L // 2 + 5, 7, hx("#C9784E"))
    for i, u in enumerate(range(L // 2 - 4, L // 2 + 5)):
        west.px(u, 7, [hx("#F58FAD"), hx("#5DAE52"), GOLD][i % 3])

    front = Elev(W, H)
    front.fill(0, 0, W, 2, STONE)
    front.fill(0, 2, W, WH - 1, wall)
    for z in range(WH - 1, ridge + 1):
        front.fill(0, z, W, z + 1, roof_row(z))
    front.fill(cx0, ridge + 1, cx0 + 3, H, chim)
    door(front, W // 2 - 3, W // 2 + 3, 13, door_c, z0=2)
    window(front, 3, 6, 10, 13)
    window(front, W - 10, 6, W - 3, 13)

    back = Elev(W, H)
    back.fill(0, 0, W, 2, STONE)
    back.fill(0, 2, W, WH - 1, wall)
    for z in range(WH - 1, ridge + 1):
        back.fill(0, z, W, z + 1, roof_row(z))
    back.fill(cx0, ridge + 1, cx0 + 3, H, chim)
    door(back, 5, 10, 12, shade(door_c, 0.9), z0=2, knob=False)
    window(back, 14, 6, 22, 13)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "k:house/garden@2x2",
        "vpt": 16,
        "tiles": [2, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def build():
    return [make_garden_house()]
