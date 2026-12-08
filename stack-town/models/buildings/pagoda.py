"""Kamakura 3-Tiered Pagodas (k:pagoda/red & k:pagoda/w) — 3x3 landmarks."""
from __future__ import annotations

import numpy as np

from _lib import (
    Elev, Plan, INK, GOLD, PLASTER, SLATE, STONE, STONED, TIMBER, VERM, VERMD,
    carve4, hx, mix, shade,
)


def _make_pagoda(variant: str):
    is_red = variant == "red"
    W, L, H = 45, 45, 74
    cx, cy = W // 2, L // 2

    # Palette (<= 16 colours)
    stone_l = hx("#DED9CE")
    wall_c = VERM if is_red else PLASTER
    pillar_c = VERMD if is_red else TIMBER
    beam_c = VERMD if is_red else shade(TIMBER, 0.82)
    door_c = hx("#4E352A")
    koshi_c = hx("#584236")
    roof_c = SLATE
    roof_d = shade(SLATE, 0.74)
    roof_rib = shade(SLATE, 0.88)
    roof_hi = mix(SLATE, hx("#FFFFFF"), 0.18)
    gold_d = shade(GOLD, 0.78)
    gold_l = mix(GOLD, hx("#FFFFFF"), 0.35)

    # 3 tiers: (z_base, wall_half_w, wall_h, roof_half_w, roof_h)
    tiers = [
        (5, 11, 11, 20, 7),    # Tier 1: z=5..16 wall, 16..23 roof
        (22, 9, 10, 17, 7),    # Tier 2: z=22..32 wall, 32..39 roof
        (38, 7, 9, 15, 11),    # Tier 3: z=38..47 wall, 47..58 steep pyramidal roof
    ]
    spire_z0 = 58

    def roof_half_at(rw: int, rh: int, dz: int, top_w: int) -> int:
        t = dz / max(1, rh - 1)
        # Concave Japanese eaves curve (sweeping flare at base, steeper toward top)
        curve = t ** 0.72
        return max(top_w, round(rw - (rw - top_w) * curve))

    # ------------------------------------------------------------ 1. Main square pagoda body (round_=False)
    top = Plan(W, L)
    # Paint tiered concentric slate roofs in TOP view (largest first, then upper tiers overwrite center)
    top.fill(cx - 20, cy - 20, cx + 21, cy + 21, roof_d)
    for idx, (_, bw, _, rw, rh) in enumerate(tiers):
        top_w = 1 if idx == 2 else max(3, bw - 1)
        for dz in range(rh):
            hw = roof_half_at(rw, rh, dz, top_w)
            c = roof_d if dz == 0 else (roof_hi if dz == rh - 1 else (roof_rib if dz % 2 == 0 else roof_c))
            top.fill(cx - hw, cy - hw, cx + hw + 1, cy + hw + 1, c)
    # Diagonal hip ridges on top roof for crisp architectural read
    for d in range(2, 20):
        c = roof_d if d > 14 else roof_hi
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            top.px(cx + sx * d, cy + sy * d, c)
    # Golden spire base cap in TOP view
    top.fill(cx - 2, cy - 2, cx + 3, cy + 3, gold_d)
    top.fill(cx - 1, cy - 1, cx + 2, cy + 2, GOLD)

    def make_elev(is_front: bool) -> Elev:
        v = Elev(W, H)
        # Stepped stone podium z=0..5
        v.fill(cx - 16, 0, cx + 17, 5, STONE)
        v.paint(cx - 16, 0, cx + 17, 1, STONED)
        v.paint(cx - 16, 4, cx + 17, 5, stone_l)
        for u in range(cx - 12, cx + 14, 6):
            v.paint(u, 1, u + 1, 4, STONED)
        if is_front:
            # Front stone steps center highlight
            v.paint(cx - 4, 0, cx + 5, 5, stone_l)
            v.paint(cx - 4, 2, cx + 5, 3, STONED)

        for idx, (zb, bw, wh, rw, rh) in enumerate(tiers):
            # Wall core
            v.fill(cx - bw, zb, cx + bw + 1, zb + wh, wall_c)
            # Balcony balustrade rail at bottom of tiers 2 & 3
            if idx > 0:
                v.fill(cx - bw - 1, zb, cx + bw + 2, zb + 2, pillar_c)
                v.paint(cx - bw - 1, zb + 1, cx + bw + 2, zb + 2, GOLD if is_red else beam_c)
            # Horizontal top beam (koryo) + base sill
            v.paint(cx - bw, zb, cx + bw + 1, zb + 1, beam_c)
            v.paint(cx - bw, zb + wh - 2, cx + bw + 1, zb + wh, beam_c)
            # Vertical pillars (corners + 2 interior bays)
            for pu in (cx - bw, cx - bw // 3, cx + bw // 3, cx + bw):
                v.paint(pu, zb, pu + 1, zb + wh, pillar_c)
            # Corner pillars 2px wide for crisp rotation
            v.paint(cx - bw, zb, cx - bw + 2, zb + wh, pillar_c)
            v.paint(cx + bw - 1, zb, cx + bw + 1, zb + wh, pillar_c)

            # Centered timber doors (tier 1) or koshi lattice windows (tiers 2 & 3)
            if idx == 0:
                dw = 3 if is_front else 2
                v.paint(cx - dw - 1, zb + 1, cx + dw + 2, zb + wh - 2, INK)
                v.paint(cx - dw, zb + 1, cx + dw + 1, zb + wh - 3, door_c)
                v.paint(cx, zb + 1, cx + 1, zb + wh - 3, INK)
                # Gold door studs on front
                if is_front:
                    v.px(cx - 1, zb + 4, GOLD)
                    v.px(cx + 1, zb + 4, GOLD)
            else:
                ww = 3 if idx == 1 else 2
                v.paint(cx - ww, zb + 2, cx + ww + 1, zb + wh - 2, koshi_c)
                for ku in range(cx - ww + 1, cx + ww, 2):
                    v.paint(ku, zb + 3, ku + 1, zb + wh - 3, wall_c if not is_red else GOLD)

            # Sweeping curved slate roof
            top_w = 1 if idx == 2 else max(3, bw - 1)
            zr = zb + wh
            for dz in range(rh):
                hw = roof_half_at(rw, rh, dz, top_w)
                c = roof_d if dz == 0 else (roof_hi if dz == rh - 1 else (roof_rib if dz % 2 == 0 else roof_c))
                v.fill(cx - hw, zr + dz, cx + hw + 1, zr + dz + 1, c)
            # Subtle upturned eaves corner tips (+1z at outer 2px)
            v.fill(cx - rw, zr + 1, cx - rw + 2, zr + 2, roof_hi)
            v.fill(cx + rw - 1, zr + 1, cx + rw + 1, zr + 2, roof_hi)

        # Golden sorin spire (z=58..73): square base roban + nine-ring shaft + jewel finial
        # Keep every spire slice >= 2-3px wide so it never blinks!
        v.fill(cx - 2, spire_z0, cx + 3, spire_z0 + 2, gold_d)
        v.fill(cx - 1, spire_z0 + 2, cx + 2, H - 2, GOLD)
        # Horizontal kurin rings (5px wide alternating)
        for rz in (spire_z0 + 3, spire_z0 + 6, spire_z0 + 9):
            v.fill(cx - 2, rz, cx + 3, rz + 1, gold_l)
            v.paint(cx - 2, rz - 1, cx + 3, rz, gold_d)
        # Crown flame & jewel (hoju) at top
        v.fill(cx - 1, H - 3, cx + 2, H - 1, gold_l)
        v.fill(cx - 1, H - 1, cx + 2, H, GOLD)
        return v

    front = make_elev(is_front=True)
    back = make_elev(is_front=False)
    side = make_elev(is_front=False)

    slices = carve4(top, side, front, back, round_=False)

    return {
        "id": f"k:pagoda/{variant}",
        "vpt": 16,
        "tiles": [3, 3],
        "boxShadow": True,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [_make_pagoda("red"), _make_pagoda("w")]
