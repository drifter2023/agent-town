"""Kamakura Shinto Torii Gates (2x1, 4x1, 5x1, 7x1 vermilion + 2x1 stone)."""
from __future__ import annotations

from _lib import (
    Elev, Plan, GOLD, INK, STONE, STONED, VERM, VERMD,
    carve4, hx, mix, shade,
)


def _make_torii(mid: str, W: int, L: int, H: int, tiles: list[int], stone: bool = False):
    cx, cy = W // 2, L // 2

    # Palette (<= 10 colours)
    if stone:
        col = hx("#C8C2B7")
        col_d = hx("#A6A096")
        col_hi = hx("#DFDAD0")
        cap = hx("#8F897F")
        foot = hx("#9A948A")
        tab = hx("#7E7970")
        emb = hx("#DFDAD0")
    else:
        col = VERM
        col_d = VERMD
        col_hi = mix(VERM, hx("#FFE6D0"), 0.25)
        cap = hx("#3A3244")
        foot = hx("#3A3244")
        tab = hx("#3A3244")
        emb = GOLD

    # Proportions scaled cleanly by span width (pillars always >= 3px thick so they never blink!)
    pw = max(3, min(6, round(W / 18)))       # pillar thickness in X & Y
    py_half = max(1, pw // 2)                # pillar half-depth in Y (2*py_half + 1 >= 3)
    ky_half = min(L // 2, py_half + 2)       # kasagi lintel half-depth in Y
    foot_h = max(4, round(H * 0.13))         # nemaki base height
    nuki_h = max(2, round(H * 0.08))         # lower tie beam thickness
    nuki_z0 = round(H * 0.67)
    kasagi_z0 = H - max(5, round(H * 0.16))
    cap_h = max(2, round(H * 0.06))
    # Pillar centers (inset from ends so kasagi tips overhang dramatically)
    overhang = max(5, round(W * 0.15))
    lx0 = overhang
    lx1 = lx0 + pw
    rx1 = W - overhang
    rx0 = rx1 - pw

    # Sweep curve of kasagi top lintel (lifts 2-3px gracefully at outer ends)
    def kasagi_lift(x: int) -> int:
        d = abs(x - cx) / max(1.0, cx)
        if d < 0.55:
            return 0
        t = (d - 0.55) / 0.45
        return round((2 if W < 50 else 3) * (t * t))

    # TOP view (front +y at bottom): kasagi roof ridge centered in Y
    top = Plan(W, L)
    top.fill(0, cy - ky_half, W, cy + ky_half + 1, cap)
    top.paint(1, cy - ky_half + 1, W - 1, cy + ky_half, shade(cap, 1.15) if not stone else col_hi)
    # Center ridge line along kasagi
    top.paint(1, cy, W - 1, cy + 1, shade(cap, 1.28) if not stone else cap)

    # FRONT & BACK elevations
    def make_face(is_front: bool) -> Elev:
        v = Elev(W, H)
        # Base blocks (nemaki)
        v.fill(lx0 - 1, 0, lx1 + 1, foot_h, foot)
        v.fill(rx0 - 1, 0, rx1 + 1, foot_h, foot)
        v.paint(lx0 - 1, foot_h - 1, lx1 + 1, foot_h, col_d)
        v.paint(rx0 - 1, foot_h - 1, rx1 + 1, foot_h, col_d)

        # Twin pillars (hashira)
        v.fill(lx0, foot_h, lx1, kasagi_z0, col)
        v.fill(rx0, foot_h, rx1, kasagi_z0, col)
        # Subtle vertical pillar highlight & shadow edge
        v.paint(lx0, foot_h, lx0 + 1, kasagi_z0, col_hi)
        v.paint(rx0, foot_h, rx0 + 1, kasagi_z0, col_hi)
        v.paint(lx1 - 1, foot_h, lx1, kasagi_z0, col_d)
        v.paint(rx1 - 1, foot_h, rx1, kasagi_z0, col_d)

        # Lower tie beam (nuki) extending past pillars
        nuki_ext = max(3, overhang - 2)
        v.fill(lx0 - nuki_ext, nuki_z0, rx1 + nuki_ext, nuki_z0 + nuki_h, col)
        v.paint(lx0 - nuki_ext, nuki_z0, rx1 + nuki_ext, nuki_z0 + 1, col_d)
        # Dark wooden wedges (kusabi) flanking the pillars on the nuki
        v.paint(lx0 - 1, nuki_z0, lx1 + 1, nuki_z0 + nuki_h, col_d)
        v.paint(rx0 - 1, nuki_z0, rx1 + 1, nuki_z0 + nuki_h, col_d)
        if not stone:
            v.paint(lx0 - 1, nuki_z0 + nuki_h - 1, lx1 + 1, nuki_z0 + nuki_h, cap)
            v.paint(rx0 - 1, nuki_z0 + nuki_h - 1, rx1 + 1, nuki_z0 + nuki_h, cap)

        # Center gakuzuka name tablet between nuki and kasagi
        tw = max(2, pw // 2 + 1)
        v.fill(cx - tw, nuki_z0 + nuki_h, cx + tw + 1, kasagi_z0, tab)
        if is_front and kasagi_z0 - (nuki_z0 + nuki_h) >= 3:
            # Bold vertical gold emblem inside tablet
            v.paint(cx - max(1, tw - 1), nuki_z0 + nuki_h + 1, cx + max(1, tw - 1) + 1, kasagi_z0 - 1, emb)
            if tw >= 2:
                v.paint(cx, nuki_z0 + nuki_h + 1, cx + 1, kasagi_z0 - 1, tab)

        # Upper sweeping lintel (shimaki + kasagi + dark cap)
        for x in range(W):
            lift = kasagi_lift(x)
            zb = kasagi_z0 + lift
            zt = min(H, zb + (H - kasagi_z0 - (2 if W < 50 else 3)) + 1)
            # Keep outer tips slightly tapered upward
            top_z = min(H, zt)
            shim_end = max(zb + 1, top_z - cap_h)
            # Narrower shimaki slightly inset at ends
            if 1 <= x < W - 1:
                v.fill(x, zb, x + 1, shim_end, col)
                v.paint(x, zb, x + 1, zb + 1, col_d)
            v.fill(x, shim_end, x + 1, top_z, cap)
        return v

    front = make_face(is_front=True)
    back = make_face(is_front=False)

    # SIDE elevation (u = y: 0..L-1, z = 0..H-1)
    side = Elev(L, H)
    # Foot block in Y
    side.fill(cy - py_half - 1, 0, cy + py_half + 2, foot_h, foot)
    # Pillar shaft in Y
    side.fill(cy - py_half, foot_h, cy + py_half + 1, kasagi_z0, col)
    side.paint(cy - py_half, foot_h, cy - py_half + 1, kasagi_z0, col_d)
    # Nuki cross-section
    side.fill(cy - py_half, nuki_z0, cy + py_half + 1, nuki_z0 + nuki_h, col_d)
    # Kasagi lintel overhanging front & back in Y (spans full kasagi height including curved tips!)
    side.fill(cy - ky_half + 1, kasagi_z0, cy + ky_half, H - cap_h, col)
    side.fill(cy - ky_half, H - cap_h - 1, cy + ky_half + 1, H, cap)
    side.paint(cy - ky_half + 1, kasagi_z0, cy + ky_half, kasagi_z0 + 1, col_d)

    slices = carve4(top, side, front, back, round_=False)

    return {
        "id": mid,
        "vpt": 16,
        "tiles": tiles,
        "boxShadow": False,
        "slices": slices,
        "views": [("TOP", top.a), ("EAST", side.a), ("FRONT", front.a), ("BACK", back.a)],
    }


def build():
    return [
        _make_torii("k:torii@2x1", 31, 13, 30, [2, 1], stone=False),
        _make_torii("k:torii@4x1", 61, 15, 42, [4, 1], stone=False),
        _make_torii("k:torii@5x1", 77, 15, 48, [5, 1], stone=False),
        _make_torii("k:torii@7x1", 109, 17, 56, [7, 1], stone=False),
        _make_torii("k:torii/stone@2x1", 31, 13, 30, [2, 1], stone=True),
    ]
