"""Kamakura Komachi-dori & Coastal Shops (all 3x2, 45x31).

Bold striped projecting awnings, noren curtains, warm glowing storefront glass,
and crisp pixel emblems (ZERO unreadable tiny text!).

Exports:
  - k:shop/bakery@3x2
  - k:shop/coffee@3x2
  - k:shop/matcha@3x2
  - k:shop/dango@3x2
  - k:shop/bento@3x2
  - k:shop/flowers@3x2
  - k:shop/gelato@3x2
  - k:shop/records@3x2
"""
from __future__ import annotations

from _lib import (
    Elev, Plan, GLASS, GLINT, GOLD, INK, KOSHI, SHOJI, STONE, VERM, WHITE,
    carve5, door, hx, mix, shade, window,
)


def _draw_emblem(v: Elev, kind: str, cx: int, z0: int, z1: int, accent):
    """Paint a crisp, readable 3-6px iconic emblem on the shop sign fascia (no tiny letters!)."""
    zm = (z0 + z1) // 2
    if kind == "bakery":
        # Golden croissant arc
        v.paint(cx - 4, z0 + 1, cx + 5, z1 - 1, hx("#E8A24A"))
        v.paint(cx - 2, z0 + 2, cx + 3, z1, hx("#F8D078"))
    elif kind == "coffee":
        # Cream coffee cup + handle + steam dots
        v.paint(cx - 3, z0 + 1, cx + 3, z1 - 1, WHITE)
        v.paint(cx + 3, z0 + 2, cx + 4, z1 - 1, WHITE)
        v.px(cx - 1, z1, hx("#F2E4D0"))
        v.px(cx + 1, z1, hx("#F2E4D0"))
    elif kind == "matcha":
        # Cream circular tea mon emblem
        v.paint(cx - 2, z0 + 1, cx + 3, z1, hx("#FFF8E4"))
        v.px(cx, zm, hx("#4E8248"))
    elif kind == "dango":
        # Iconic 3-colour hanami dango skewer (pink - white - green)
        v.paint(cx - 5, z0 + 1, cx - 2, z1, hx("#F58FAD"))
        v.paint(cx - 1, z0 + 1, cx + 2, z1, WHITE)
        v.paint(cx + 3, z0 + 1, cx + 6, z1, hx("#6CC05F"))
    elif kind == "bento":
        # Divided red-and-gold lacquer bento box icon
        v.paint(cx - 4, z0 + 1, cx + 5, z1, hx("#D94436"))
        v.paint(cx - 3, z0 + 1, cx, z1 - 1, WHITE)
        v.paint(cx + 1, z0 + 1, cx + 4, z1 - 1, GOLD)
    elif kind == "flowers":
        # Blossom trio (pink, gold, lilac)
        v.paint(cx - 5, z0 + 1, cx - 2, z1, hx("#F58FAD"))
        v.paint(cx - 1, z0 + 1, cx + 2, z1, GOLD)
        v.paint(cx + 3, z0 + 1, cx + 6, z1, hx("#B59AE6"))
    elif kind == "gelato":
        # Pastel 2-scoop cone
        v.paint(cx - 3, z0 + 1, cx, z1, hx("#F58FAD"))
        v.paint(cx, z0 + 1, cx + 3, z1, hx("#8CD8E8"))
        v.paint(cx - 1, z0, cx + 2, z0 + 2, hx("#E6B87A"))
    elif kind == "records":
        # Black vinyl disc with bold coral center label
        v.paint(cx - 3, z0, cx + 4, z1 + 1, INK)
        v.paint(cx - 1, z0 + 1, cx + 2, z1, hx("#F2785C"))


def _make_shop(
    sub: str, *,
    wall_c, up_c, roof_c, awn_a, awn_b, noren_c,
    era: str = "new", flat_roof: bool = False,
    display_cols: list | None = None,
):
    W, L = 45, 31
    cx, cy = W // 2, L // 2
    base_h = 2
    z1 = 15       # ground shopfront height
    z2 = 10       # upper storey
    wh = base_h + z1 + z2
    rh = 4 if flat_roof else 10
    H = wh + rh

    roof_d = shade(roof_c, 0.72)
    roof_rib = shade(roof_c, 0.88)
    roof_hi = mix(roof_c, WHITE, 0.16)
    sign_bg = hx("#3E2E28") if era == "old" else shade(awn_a, 0.86)
    frame_c = hx("#4E382E") if era == "old" else hx("#5C525E")
    door_c = hx("#7A4E34") if era == "old" else hx("#6E5040")
    glow = hx("#FFE8B8")
    display_cols = display_cols or [awn_a, GOLD, WHITE, hx("#6CC05F")]

    # Building footprint: x = 2..43, y = 3..26 (leaving y = 26..31 at front +y for projecting awning!)
    mx = 2
    y0, y1 = 3, L - 5   # 3..26
    awn_z0, awn_z1 = base_h + z1 - 5, base_h + z1 - 1   # z = 12..16

    ridge_w = 3
    # Roof covers y = 1..28 (overhanging slightly over wall)
    ry0, ry1 = 1, y1 + 2
    r_cy = (ry0 + ry1) // 2
    run = (ry1 - ry0 - ridge_w) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        k = round(run * (t ** 0.9))
        return ry0 + k, ry1 - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return roof_rib if dz % 3 == 0 else roof_c

    # TOP view (front +y is bottom, y=y1..L is projecting striped awning!)
    top = Plan(W, L)
    # Paint projecting striped awning in front strip y = y1..L
    for x in range(mx, W - mx):
        c = awn_a if ((x - mx) // 3) % 2 == 0 else awn_b
        top.fill(x, y1, x + 1, L, c)
    top.paint(mx, L - 1, W - mx, L, shade(awn_a, 0.78))

    if flat_roof:
        top.fill(mx - 1, y0 - 1, W - mx + 1, y1 + 1, roof_d)
        top.paint(mx + 1, y0 + 1, W - mx - 1, y1 - 1, roof_c)
        top.paint(mx + 3, y0 + 3, W - mx - 3, y1 - 3, hx("#DCE0E6"))
        # AC unit on flat roof
        top.paint(mx + 5, y0 + 5, mx + 12, y0 + 11, hx("#B6C0CC"))
    else:
        for dz in range(rh):
            lo, hi = rspan(dz)
            top.fill(0, lo, W, hi, rcol(dz))
        top.paint(1, r_cy, W - 1, r_cy + 1, roof_d)

    # SIDE views (u = y: 0 = back -y, L-1 = front +y)
    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(y0, 0, y1, base_h, STONE)
        v.fill(y0, base_h, y1, base_h + z1, wall_c)
        # Projecting sloped striped awning on front (+y -> u = y1..L)
        v.fill(y1, awn_z0 + 2, L - 2, awn_z1, awn_a)
        v.fill(y1, awn_z0 + 1, L - 1, awn_z1 - 1, awn_b)
        v.fill(y1, awn_z0, L, awn_z0 + 2, awn_a)
        # Upper storey
        if era == "old":
            v.fill(y0 - 1, base_h + z1 - 1, y1 + 1, base_h + z1 + 1, roof_d)
        v.fill(y0, base_h + z1, y1, wh, up_c)
        # Side windows
        sm = (y0 + y1) // 2
        if era == "old":
            v.paint(sm - 4, base_h + 4, sm + 5, base_h + 10, KOSHI)
            v.paint(sm - 4, base_h + z1 + 3, sm + 5, wh - 2, hx("#8C6244"))
            v.paint(sm - 3, base_h + z1 + 4, sm + 4, wh - 3, SHOJI)
        else:
            window(v, sm - 4, base_h + 4, sm + 5, base_h + 10)
            window(v, sm - 4, base_h + z1 + 3, sm + 5, wh - 2)
        # Roof
        if flat_roof:
            v.fill(y0 - 1, wh, y1 + 1, H, roof_d)
            v.paint(y0 - 1, H - 1, y1 + 1, H, roof_hi)
        else:
            for dz in range(rh):
                lo, hi = rspan(dz)
                z = wh + dz
                v.fill(lo, z, hi, z + 1, rcol(dz))
                g0, g1 = max(y0, lo + 3), min(y1, hi - 3)
                if dz >= 1 and g1 > g0:
                    v.paint(g0, z, g1, z + 1, up_c)
        return v

    east = make_side()
    west = make_side()

    # FRONT elevation (u = x: 0..W-1)
    front = Elev(W, H)
    front.fill(mx, 0, W - mx, base_h, STONE)
    front.fill(mx, base_h, W - mx, base_h + z1, wall_c)
    # Corner trim pillars
    front.paint(mx, base_h, mx + 2, base_h + z1, frame_c)
    front.paint(W - mx - 2, base_h, W - mx, base_h + z1, frame_c)

    # Large warm glowing display window on left (x = 5..27) + goods clusters inside!
    front.paint(mx + 3, base_h + 1, cx + 6, awn_z0, frame_c)
    front.paint(mx + 4, base_h + 3, cx + 5, awn_z0 - 1, glow)
    # Counter shelf + colorful displayed goods inside window
    front.paint(mx + 4, base_h + 3, cx + 5, base_h + 5, hx("#9C6A46"))
    for i, gx in enumerate(range(mx + 6, cx + 3, 4)):
        front.paint(gx, base_h + 5, gx + 3, base_h + 8, display_cols[i % len(display_cols)])
    # Specular glass glint top-left
    front.paint(mx + 5, awn_z0 - 3, mx + 7, awn_z0 - 1, WHITE)

    # Shop entrance door on right (x = 30..39)
    dx0, dx1 = cx + 8, W - mx - 3
    front.paint(dx0, base_h, dx1, awn_z0, INK)
    front.paint(dx0 + 1, base_h, dx1 - 1, awn_z0 - 1, door_c)
    front.paint(dx0 + 2, base_h + 5, dx1 - 2, awn_z0 - 2, GLASS if era != "old" else SHOJI)
    # Noren hanging curtain strips across upper doorway!
    for i in range(3):
        nx0 = dx0 + 1 + i * 3
        front.paint(nx0, awn_z0 - 4, min(dx1 - 1, nx0 + 2), awn_z0, noren_c)

    # Bold striped projecting awning across shopfront (z = awn_z0..awn_z1)
    for x in range(mx, W - mx):
        c = awn_a if ((x - mx) // 3) % 2 == 0 else awn_b
        front.paint(x, awn_z0, x + 1, awn_z1, c)
    front.paint(mx, awn_z0, W - mx, awn_z0 + 1, shade(awn_a, 0.78))

    # Sign fascia band with bold iconic pixel emblem above awning (z = awn_z1..base_h+z1+2)
    front.fill(mx, base_h + z1, W - mx, wh, up_c)
    front.paint(mx + 3, awn_z1, W - mx - 3, base_h + z1 + 3, sign_bg)
    front.paint(mx + 3, awn_z1, W - mx - 3, awn_z1 + 1, INK)
    _draw_emblem(front, sub, cx, awn_z1 + 1, base_h + z1 + 2, awn_a)

    # Upper storey windows
    if era == "old":
        for wx0, wx1 in ((mx + 5, cx - 3), (cx + 4, W - mx - 5)):
            front.paint(wx0, base_h + z1 + 4, wx1, wh - 2, KOSHI)
            for u in range(wx0 + 2, wx1 - 1, 2):
                front.paint(u, base_h + z1 + 5, u + 1, wh - 3, hx("#C08C5C"))
    else:
        window(front, mx + 5, base_h + z1 + 4, cx - 3, wh - 2)
        window(front, cx + 4, base_h + z1 + 4, W - mx - 5, wh - 2)
        if sub == "flowers":
            # Extra flower box accents along upper sill & storefront base
            front.paint(mx + 4, base_h + 1, cx + 5, base_h + 3, hx("#5EA656"))
            for i, fx in enumerate(range(mx + 5, cx + 4, 3)):
                front.px(fx, base_h + 3, display_cols[i % len(display_cols)])

    # Roof on front
    if flat_roof:
        front.fill(mx - 1, wh, W - mx + 1, H, roof_d)
        front.paint(mx - 1, H - 1, W - mx + 1, H, roof_hi)
    else:
        for dz in range(rh):
            front.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))

    # BACK elevation (identical silhouette to front!)
    back = Elev(W, H)
    back.fill(mx, 0, W - mx, base_h, STONE)
    back.fill(mx, base_h, W - mx, base_h + z1, wall_c)
    back.fill(mx, base_h + z1, W - mx, wh, up_c)
    door(back, mx + 5, mx + 10, base_h + 10, shade(door_c, 0.85), z0=base_h, knob=False)
    window(back, cx - 2, base_h + 5, cx + 7, base_h + 11)
    window(back, mx + 6, base_h + z1 + 4, cx - 3, wh - 2)
    window(back, cx + 4, base_h + z1 + 4, W - mx - 6, wh - 2)
    if flat_roof:
        back.fill(mx - 1, wh, W - mx + 1, H, roof_d)
        back.paint(mx - 1, H - 1, W - mx + 1, H, roof_hi)
    else:
        for dz in range(rh):
            back.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))

    slices = carve5(top, east, west, front, back)
    return {
        "id": f"k:shop/{sub}@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def build():
    return [
        _make_shop(
            "bakery",
            wall_c=hx("#FFD9C9"), up_c=hx("#FFF2EA"), roof_c=hx("#BE7C4E"),
            awn_a=hx("#F58FAD"), awn_b=WHITE, noren_c=hx("#C87846"),
            era="new", display_cols=[hx("#E8A24A"), hx("#F8D078"), hx("#C87846"), hx("#F58FAD")],
        ),
        _make_shop(
            "coffee",
            wall_c=hx("#FFF5E6"), up_c=hx("#F6ECDA"), roof_c=hx("#6C7890"),
            awn_a=hx("#4FAA7C"), awn_b=WHITE, noren_c=hx("#5A4236"),
            era="new", display_cols=[hx("#7A5236"), WHITE, hx("#C89B6E"), hx("#4FAA7C")],
        ),
        _make_shop(
            "matcha",
            wall_c=hx("#866048"), up_c=hx("#F4F2E4"), roof_c=hx("#5F7C6A"),
            awn_a=hx("#5E9A4E"), awn_b=hx("#FFF8E8"), noren_c=hx("#4E8248"),
            era="old", display_cols=[hx("#68A357"), hx("#A4D078"), hx("#FFF8E4"), hx("#4E8248")],
        ),
        _make_shop(
            "dango",
            wall_c=hx("#9A7252"), up_c=hx("#FFF1DC"), roof_c=hx("#7C899F"),
            awn_a=VERM, awn_b=WHITE, noren_c=hx("#D95A4A"),
            era="old", display_cols=[hx("#F58FAD"), WHITE, hx("#6CC05F"), VERM],
        ),
        _make_shop(
            "bento",
            wall_c=hx("#FBEBD6"), up_c=hx("#FFF6E8"), roof_c=hx("#7A6858"),
            awn_a=hx("#E89048"), awn_b=WHITE, noren_c=hx("#3D4F7A"),
            era="new", display_cols=[hx("#E2503A"), GOLD, hx("#6CC05F"), WHITE],
        ),
        _make_shop(
            "flowers",
            wall_c=hx("#F4F7EA"), up_c=hx("#FAFDF2"), roof_c=hx("#C47864"),
            awn_a=hx("#88C46E"), awn_b=WHITE, noren_c=hx("#E888A8"),
            era="new", display_cols=[hx("#F58FAD"), GOLD, hx("#B59AE6"), hx("#6FB3E8")],
        ),
        _make_shop(
            "gelato",
            wall_c=hx("#FFF5F7"), up_c=hx("#FFFFFF"), roof_c=hx("#6FB3E8"),
            awn_a=hx("#F28BB0"), awn_b=WHITE, noren_c=hx("#6FB3E8"),
            era="new", display_cols=[hx("#F58FAD"), hx("#8CD8E8"), hx("#FCE27A"), hx("#9AE0B8")],
        ),
        _make_shop(
            "records",
            wall_c=hx("#E8EEF5"), up_c=hx("#DCE4EE"), roof_c=hx("#4E5A70"),
            awn_a=hx("#4D8BD6"), awn_b=hx("#F7CF5A"), noren_c=hx("#3D4F7A"),
            era="new", flat_roof=True, display_cols=[INK, hx("#F2785C"), hx("#F7CF5A"), hx("#4D8BD6")],
        ),
    ]
