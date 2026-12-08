"""Kamakura Residential Houses matching kamakura-kit.js palettes.

Exports:
  - k:house/old@3x2     (45x31) — Machiya dark cedar + koshi lattice + kawara slate roof
  - k:house/old@2x2     (31x31) — Compact machiya cottage
  - k:house/garden@3x2  (45x31) — Warm cream stucco + terracotta roof + flower boxes
  - k:house/sea@3x2     (45x31) — Coastal white + teal roof + upper balcony
  - k:house/sea@2x2     (31x31) — Coastal white + coral roof cottage
  - k:house/hill@3x2    (45x31) — Hillside stone plinth + cedar timber + shoji + sage hip roof
  - k:house/modern@3x2  (45x31) — Contemporary white/slate/cedar flat-roof home + solar panels
"""
from __future__ import annotations

from _lib import (
    Elev, Plan, GLASS, GLINT, GOLD, INK, KOSHI, SHOJI, STONE, STONED, WHITE,
    carve5, door, hx, mix, shade, window,
)


def _koshi_win(v: Elev, u0: int, z0: int, u1: int, z1: int, slat=hx("#B88658")):
    v.paint(u0, z0, u1, z1, INK)
    v.paint(u0 + 1, z0 + 1, u1 - 1, z1 - 1, KOSHI)
    for u in range(u0 + 2, u1 - 1, 2):
        v.paint(u, z0 + 1, u + 1, z1 - 1, slat)


def _shoji_win(v: Elev, u0: int, z0: int, u1: int, z1: int, frame=hx("#8C6244")):
    v.paint(u0, z0, u1, z1, frame)
    v.paint(u0 + 1, z0 + 1, u1 - 1, z1 - 1, SHOJI)
    if u1 - u0 >= 6:
        mid = (u0 + u1) // 2
        v.paint(mid, z0 + 1, mid + 1, z1 - 1, frame)
    if z1 - z0 >= 5:
        mz = (z0 + z1) // 2
        v.paint(u0 + 1, mz, u1 - 1, mz + 1, frame)


def _gable_house(
    mid: str, W: int, L: int, tiles: list[int], *,
    wall_c, up_c, roof_c, door_c, trim_c,
    win_style: str = "glass", two_storey: bool = True,
    base_h: int = 2, chimney_c=None, flower_boxes: bool = False,
    balcony: bool = False,
):
    cx, cy = W // 2, L // 2
    z1 = 13
    z2 = 10 if two_storey else 0
    wh = base_h + z1 + z2
    rh = 11
    ch = 4 if chimney_c else 0
    H = wh + rh + ch

    roof_d = shade(roof_c, 0.72)
    roof_rib = shade(roof_c, 0.88)
    roof_hi = mix(roof_c, WHITE, 0.16)
    ridge_w = 3
    run = (L - ridge_w) // 2

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        k = round(run * (t ** 0.9))
        return k, L - k

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return roof_rib if dz % 3 == 0 else roof_c

    def draw_win(v: Elev, u0: int, z0: int, u1: int, z1_: int, upper: bool = False):
        if win_style == "koshi":
            if upper:
                _shoji_win(v, u0, z0, u1, z1_, frame=trim_c)
            else:
                _koshi_win(v, u0, z0, u1, z1_)
        elif win_style == "shoji":
            _shoji_win(v, u0, z0, u1, z1_, frame=trim_c)
        else:
            window(v, u0, z0, u1, z1_)

    top = Plan(W, L)
    for dz in range(rh):
        lo, hi = rspan(dz)
        top.fill(0, lo, W, hi, rcol(dz))
    top.paint(1, cy, W - 1, cy + 1, roof_d)
    if chimney_c:
        ch_x = W - 10
        top.fill(ch_x, cy - 1, ch_x + 3, cy + 2, chimney_c)
        top.px(ch_x + 1, cy, shade(chimney_c, 0.55))

    mx, my = 2, 3

    def side_base() -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, base_h, STONE)
        v.fill(my, base_h, L - my, base_h + z1, wall_c)
        # Corner timber posts for traditional styles
        if win_style in ("koshi", "shoji"):
            v.paint(my, base_h, my + 2, base_h + z1, trim_c)
            v.paint(L - my - 2, base_h, L - my, base_h + z1, trim_c)
        if two_storey:
            # Intermediate skirt eave (hisashi)
            v.fill(my - 1, base_h + z1 - 1, L - my + 1, base_h + z1 + 1, roof_d)
            v.fill(my, base_h + z1 + 1, L - my, wh, up_c)
            if win_style in ("koshi", "shoji"):
                v.paint(my, base_h + z1 + 1, my + 2, wh, trim_c)
                v.paint(L - my - 2, base_h + z1 + 1, L - my, wh, trim_c)
        for dz in range(rh):
            lo, hi = rspan(dz)
            z = wh + dz
            v.fill(lo, z, hi, z + 1, rcol(dz))
            g0, g1 = max(my, lo + 3), min(L - my, hi - 3)
            if dz >= 1 and g1 > g0:
                v.paint(g0, z, g1, z + 1, up_c if two_storey else wall_c)
        if chimney_c:
            v.fill(cy - 1, wh + rh, cy + 2, H, chimney_c)
        return v

    east = side_base()
    west = side_base()
    draw_win(east, cy - 4, base_h + 4, cy + 5, base_h + 10)
    draw_win(west, cy - 4, base_h + 4, cy + 5, base_h + 10)
    if two_storey:
        draw_win(east, cy - 4, base_h + z1 + 3, cy + 5, wh - 2, upper=True)
        draw_win(west, cy - 4, base_h + z1 + 3, cy + 5, wh - 2, upper=True)
    if flower_boxes:
        west.paint(cy - 5, base_h + 2, cy + 6, base_h + 4, hx("#B97A52"))
        for i, u in enumerate(range(cy - 4, cy + 5, 2)):
            west.px(u, base_h + 4, [hx("#F58FAD"), hx("#5DAE52"), GOLD][i % 3])

    def fb_base(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, base_h, STONE)
        v.fill(mx, base_h, W - mx, base_h + z1, wall_c)
        if win_style in ("koshi", "shoji"):
            v.paint(mx, base_h, mx + 2, base_h + z1, trim_c)
            v.paint(W - mx - 2, base_h, W - mx, base_h + z1, trim_c)
            v.paint(mx, base_h + z1 - 2, W - mx, base_h + z1, trim_c)
        if two_storey:
            v.fill(mx - 1, base_h + z1 - 1, W - mx + 1, base_h + z1 + 1, roof_d)
            v.fill(mx, base_h + z1 + 1, W - mx, wh, up_c)
            if win_style in ("koshi", "shoji"):
                v.paint(mx, base_h + z1 + 1, mx + 2, wh, trim_c)
                v.paint(W - mx - 2, base_h + z1 + 1, W - mx, wh, trim_c)
        for dz in range(rh):
            v.fill(0, wh + dz, W, wh + dz + 1, rcol(dz))
        if chimney_c:
            ch_x = W - 10
            v.fill(ch_x, wh + rh, ch_x + 3, H, chimney_c)

        if is_front:
            # Front entrance door + flanking windows
            dw = 3
            door(v, cx - dw, cx + dw + 1, base_h + 11, door_c, z0=base_h)
            if W >= 40:
                draw_win(v, mx + 4, base_h + 4, cx - dw - 3, base_h + 10)
                draw_win(v, cx + dw + 4, base_h + 4, W - mx - 4, base_h + 10)
                if flower_boxes:
                    for fx0, fx1 in ((mx + 4, cx - dw - 3), (cx + dw + 4, W - mx - 4)):
                        v.paint(fx0, base_h + 2, fx1, base_h + 4, hx("#B97A52"))
                        for i, u in enumerate(range(fx0 + 1, fx1 - 1, 2)):
                            v.px(u, base_h + 4, [hx("#F58FAD"), hx("#5DAE52"), GOLD][i % 3])
            else:
                draw_win(v, mx + 3, base_h + 4, cx - dw - 1, base_h + 10)
                draw_win(v, cx + dw + 2, base_h + 4, W - mx - 3, base_h + 10)
            if two_storey:
                if W >= 40:
                    draw_win(v, mx + 5, base_h + z1 + 3, cx - 4, wh - 2, upper=True)
                    draw_win(v, cx + 5, base_h + z1 + 3, W - mx - 5, wh - 2, upper=True)
                else:
                    draw_win(v, cx - 5, base_h + z1 + 3, cx + 6, wh - 2, upper=True)
                if balcony:
                    # Painted coastal balcony rail + hanging beach towel accent
                    v.paint(mx + 3, base_h + z1 + 1, W - mx - 3, base_h + z1 + 4, trim_c)
                    v.paint(mx + 4, base_h + z1 + 2, W - mx - 4, base_h + z1 + 3, WHITE)
                    v.paint(cx - 2, base_h + z1 + 1, cx + 3, base_h + z1 + 4, hx("#F08A70"))
        else:
            # Back windows + service door
            if W >= 40:
                door(v, mx + 5, mx + 10, base_h + 10, shade(door_c, 0.85), z0=base_h, knob=False)
                draw_win(v, cx - 4, base_h + 4, cx + 6, base_h + 10)
                draw_win(v, W - mx - 11, base_h + 4, W - mx - 4, base_h + 10)
            else:
                draw_win(v, cx - 5, base_h + 4, cx + 6, base_h + 10)
            if two_storey:
                if W >= 40:
                    draw_win(v, mx + 6, base_h + z1 + 3, cx - 3, wh - 2, upper=True)
                    draw_win(v, cx + 4, base_h + z1 + 3, W - mx - 6, wh - 2, upper=True)
                else:
                    draw_win(v, cx - 4, base_h + z1 + 3, cx + 5, wh - 2, upper=True)
        return v

    front = fb_base(is_front=True)
    back = fb_base(is_front=False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": mid,
        "vpt": 16,
        "tiles": tiles,
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def _make_hill_house():
    """Kamakura hillside timber & shoji house with stone retaining plinth + sage hipped roof."""
    W, L = 45, 31
    cx, cy = W // 2, L // 2
    base_h, z1, z2, rh = 4, 13, 9, 11
    wh = base_h + z1 + z2
    H = wh + rh

    wall_c = hx("#B98E66")
    up_c = hx("#F1E4CA")
    beam_c = hx("#6A4A36")
    door_c = hx("#7A5236")
    roof_c = hx("#6E9A7C")
    roof_d = shade(roof_c, 0.72)
    roof_rib = shade(roof_c, 0.88)
    roof_hi = mix(roof_c, WHITE, 0.16)
    stone_d = hx("#9A948A")

    ridge_hw = (W - L) // 2 + 3

    def rspan(dz: int) -> tuple[int, int]:
        t = dz / max(1, rh - 1)
        hx_ = max(ridge_hw, round(cx - (cx - ridge_hw) * (t ** 0.88)))
        hy = max(1, round(cy - (cy - 1) * (t ** 0.88)))
        return hx_, hy

    def rcol(dz: int):
        if dz == 0:
            return roof_d
        if dz == rh - 1:
            return roof_hi
        return roof_rib if dz % 3 == 0 else roof_c

    top = Plan(W, L)
    for dz in range(rh):
        hx_, hy = rspan(dz)
        top.fill(cx - hx_, cy - hy, cx + hx_ + 1, cy + hy + 1, rcol(dz))
    top.paint(cx - ridge_hw, cy, cx + ridge_hw + 1, cy + 1, roof_d)

    mx, my = 3, 3

    def make_side() -> Elev:
        v = Elev(L, H)
        v.fill(my - 1, 0, L - my + 1, base_h, stone_d)
        v.paint(my - 1, base_h - 1, L - my + 1, base_h, STONE)
        v.fill(my, base_h, L - my, base_h + z1, wall_c)
        v.paint(my, base_h, my + 2, base_h + z1, beam_c)
        v.paint(L - my - 2, base_h, L - my, base_h + z1, beam_c)
        v.fill(my - 1, base_h + z1 - 1, L - my + 1, base_h + z1 + 1, roof_d)
        v.fill(my, base_h + z1 + 1, L - my, wh, up_c)
        v.paint(my, base_h + z1 + 1, my + 2, wh, beam_c)
        v.paint(L - my - 2, base_h + z1 + 1, L - my, wh, beam_c)
        _shoji_win(v, cy - 5, base_h + 4, cy + 6, base_h + 10, frame=beam_c)
        _shoji_win(v, cy - 4, base_h + z1 + 3, cy + 5, wh - 2, frame=beam_c)
        for dz in range(rh):
            _, hy = rspan(dz)
            v.fill(cy - hy, wh + dz, cy + hy + 1, wh + dz + 1, rcol(dz))
        return v

    east = make_side()
    west = make_side()

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx - 1, 0, W - mx + 1, base_h, stone_d)
        v.paint(mx - 1, base_h - 1, W - mx + 1, base_h, STONE)
        v.fill(mx, base_h, W - mx, base_h + z1, wall_c)
        v.paint(mx, base_h, mx + 2, base_h + z1, beam_c)
        v.paint(W - mx - 2, base_h, W - mx, base_h + z1, beam_c)
        v.fill(mx - 1, base_h + z1 - 1, W - mx + 1, base_h + z1 + 1, roof_d)
        v.fill(mx, base_h + z1 + 1, W - mx, wh, up_c)
        v.paint(mx, base_h + z1 + 1, mx + 2, wh, beam_c)
        v.paint(W - mx - 2, base_h + z1 + 1, W - mx, wh, beam_c)
        if is_front:
            # Stone front steps in plinth
            v.paint(cx - 4, 0, cx + 5, base_h, STONE)
            door(v, cx - 3, cx + 4, base_h + 11, door_c, z0=base_h)
            _shoji_win(v, mx + 4, base_h + 4, cx - 5, base_h + 10, frame=beam_c)
            _shoji_win(v, cx + 6, base_h + 4, W - mx - 4, base_h + 10, frame=beam_c)
            _shoji_win(v, mx + 5, base_h + z1 + 3, cx - 3, wh - 2, frame=beam_c)
            _shoji_win(v, cx + 4, base_h + z1 + 3, W - mx - 5, wh - 2, frame=beam_c)
        else:
            _shoji_win(v, mx + 5, base_h + 4, cx - 3, base_h + 10, frame=beam_c)
            _shoji_win(v, cx + 4, base_h + 4, W - mx - 5, base_h + 10, frame=beam_c)
            _shoji_win(v, cx - 6, base_h + z1 + 3, cx + 7, wh - 2, frame=beam_c)
        for dz in range(rh):
            hx_, _ = rspan(dz)
            v.fill(cx - hx_, wh + dz, cx + hx_ + 1, wh + dz + 1, rcol(dz))
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "k:house/hill@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def _make_modern_house():
    """Sleek contemporary Kamakura flat-roof residence with cedar accent & rooftop solar panels."""
    W, L, H = 45, 31, 31
    cx, cy = W // 2, L // 2

    wall_w = WHITE
    wall_g = hx("#DCE1E8")
    slate_c = hx("#5E6776")
    cedar = hx("#C8A078")
    cedar_d = shade(cedar, 0.82)
    roof_c = hx("#CBD2DC")
    roof_in = hx("#E4E8EE")
    solar_c = hx("#3E6294")
    solar_l = hx("#6E96C8")
    foliage = hx("#5EA656")
    planter = hx("#A8704C")

    mx, my = 2, 3
    z1, z2 = 14, 26

    top = Plan(W, L)
    # Main flat parapet roof + recessed lower terrace on east end
    top.fill(mx, my, W - mx, L - my, roof_c)
    top.paint(mx + 2, my + 2, W - mx - 2, L - my - 2, roof_in)
    # Solar panels on upper roof (left/center)
    for sx in (mx + 4, mx + 13):
        top.paint(sx, my + 5, sx + 7, L - my - 5, solar_c)
        top.paint(sx + 1, my + 6, sx + 6, my + 7, solar_l)
        top.paint(sx + 1, cy, sx + 6, cy + 1, solar_l)
    # Rooftop garden planter on east side
    top.paint(W - mx - 11, my + 5, W - mx - 4, L - my - 5, planter)
    top.paint(W - mx - 10, my + 6, W - mx - 5, L - my - 6, foliage)

    def make_side(is_east: bool) -> Elev:
        v = Elev(L, H)
        v.fill(my, 0, L - my, 2, STONE)
        v.fill(my, 2, L - my, z1, wall_w)
        # Warm cedar accent vertical panel
        v.paint(my, 2, my + 6, z1, cedar)
        v.fill(my, z1, L - my, z2, slate_c if is_east else wall_g)
        v.paint(my, z1, L - my, z1 + 1, cedar_d)
        # Flat roof parapet z=26..29
        v.fill(my - 1, z2, L - my + 1, z2 + 3, roof_c)
        # Rooftop solar / mechanical accent z=29..31
        v.fill(my + 5, z2 + 3, L - my - 5, H, solar_c if not is_east else foliage)
        window(v, cy - 6, 5, cy + 6, 12, frame=slate_c)
        window(v, cy - 5, z1 + 3, cy + 6, z2 - 2, frame=INK)
        return v

    east = make_side(True)
    west = make_side(False)

    def make_fb(is_front: bool) -> Elev:
        v = Elev(W, H)
        v.fill(mx, 0, W - mx, 2, STONE)
        v.fill(mx, 2, W - mx, z1, wall_w)
        # Upper storey: staggered warm cedar left + crisp slate right
        v.fill(mx, z1, W - mx, z2, wall_w)
        v.paint(mx, z1, cx - 2, z2, cedar)
        v.paint(W - mx - 10, z1, W - mx, z2, slate_c)
        v.paint(mx, z1, W - mx, z1 + 1, slate_c)
        # Flat overhanging parapet roof z=26..29
        v.fill(mx - 1, z2, W - mx + 1, z2 + 3, roof_c)
        # Rooftop solar & garden planter silhouette z=29..31
        v.fill(mx + 4, z2 + 3, mx + 20, H, solar_c)
        v.fill(W - mx - 11, z2 + 3, W - mx - 4, H, foliage)

        if is_front:
            # Sleek wide panoramic ground window + cedar entrance door
            window(v, mx + 3, 4, cx + 2, 12, frame=slate_c)
            door(v, cx + 6, cx + 12, 12, cedar_d, z0=2)
            window(v, W - mx - 8, 5, W - mx - 3, 12, frame=slate_c)
            # Upper wide modern ribbon windows
            window(v, mx + 3, z1 + 3, cx - 4, z2 - 2, frame=INK)
            window(v, cx + 1, z1 + 3, W - mx - 12, z2 - 2, frame=slate_c)
            window(v, W - mx - 8, z1 + 3, W - mx - 2, z2 - 2, frame=WHITE)
        else:
            window(v, mx + 4, 5, cx - 2, 12, frame=slate_c)
            window(v, cx + 3, 5, W - mx - 4, 12, frame=slate_c)
            window(v, mx + 5, z1 + 3, cx - 3, z2 - 2, frame=INK)
            window(v, cx + 3, z1 + 3, W - mx - 5, z2 - 2, frame=slate_c)
        return v

    front = make_fb(True)
    back = make_fb(False)

    slices = carve5(top, east, west, front, back)
    return {
        "id": "k:house/modern@3x2",
        "vpt": 16,
        "tiles": [3, 2],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", east.a), ("FRONT", front.a), ("BACK", back.a), ("WEST", west.a)],
    }


def build():
    return [
        # Traditional machiya dark wood + koshi lattice + kawara slate
        _gable_house(
            "k:house/old@3x2", 45, 31, [3, 2],
            wall_c=hx("#8A6446"), up_c=hx("#F3E8D2"), roof_c=hx("#6E7B92"),
            door_c=hx("#5E3E2A"), trim_c=hx("#543B2C"), win_style="koshi", two_storey=True,
        ),
        _gable_house(
            "k:house/old@2x2", 31, 31, [2, 2],
            wall_c=hx("#7E5A42"), up_c=hx("#EADBC0"), roof_c=hx("#6C7890"),
            door_c=hx("#5E3E2A"), trim_c=hx("#4E3628"), win_style="koshi", two_storey=False,
        ),
        # Sunny Kamakura garden home with flower boxes & chimney
        _gable_house(
            "k:house/garden@3x2", 45, 31, [3, 2],
            wall_c=hx("#FFF4E2"), up_c=hx("#FFF9EE"), roof_c=hx("#B9705A"),
            door_c=hx("#A0603E"), trim_c=hx("#8A6246"), win_style="glass", two_storey=True,
            chimney_c=hx("#9A6450"), flower_boxes=True,
        ),
        # Coastal seaside houses (white + teal / coral roofs + balcony)
        _gable_house(
            "k:house/sea@3x2", 45, 31, [3, 2],
            wall_c=WHITE, up_c=hx("#F4FAFA"), roof_c=hx("#4FA9B8"),
            door_c=hx("#F08A70"), trim_c=hx("#5D9FD0"), win_style="glass", two_storey=True,
            balcony=True,
        ),
        _gable_house(
            "k:house/sea@2x2", 31, 31, [2, 2],
            wall_c=hx("#FFF9F0"), up_c=WHITE, roof_c=hx("#F08A70"),
            door_c=hx("#3F8FA6"), trim_c=hx("#A8C4CC"), win_style="glass", two_storey=False,
        ),
        # Hillside timber + shoji + sage hipped roof
        _make_hill_house(),
        # Contemporary flat-roof modern residence
        _make_modern_house(),
    ]
