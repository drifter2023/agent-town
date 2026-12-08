"""Shared helpers for authoring and carving Stack Town 3D models.

Wraps .claude/skills/sprite-stacking/scripts/views_to_slices.py so every model file stays concise,
consistent, odd-dimensioned, and verifiable with the skill's own build_preview().
"""
from __future__ import annotations

import base64
import sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
STACK_TOWN = HERE.parent
REPO = STACK_TOWN.parent
SKILL_SCRIPTS = REPO / ".claude" / "skills" / "sprite-stacking" / "scripts"
sys.dont_write_bytecode = True
if str(SKILL_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SKILL_SCRIPTS))

from views_to_slices import build_preview, carve  # noqa: E402


# ---------------------------------------------------------------- colour helpers
def hx(s: str) -> tuple[int, int, int]:
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def to_hex(c: tuple[int, int, int]) -> str:
    return f"#{c[0]:02x}{c[1]:02x}{c[2]:02x}"


def shade(c: tuple[int, int, int], f: float) -> tuple[int, int, int]:
    return tuple(max(0, min(255, round(v * f))) for v in c)


def mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))


# Shared Kamakura palette
INK = hx("#3B2F45")
WHITE = hx("#FFFFFF")
GLASS = hx("#BFE3F5")
GLINT = mix(GLASS, WHITE, 0.72)
SHOJI = hx("#FFF6E0")
KOSHI = hx("#4A382F")
VERM = hx("#E2503A")
VERMD = hx("#B93A2C")
COPPER = hx("#6FAE9A")
SLATE = hx("#6E7B92")
TIMBER = hx("#8A5F42")
PLASTER = hx("#FBF3E2")
STONE = hx("#C9C4BA")
STONED = hx("#A49E94")
GOLD = hx("#F2C14E")
BRONZE = hx("#5B8E7D")


# ---------------------------------------------------------------- pixel canvases
class Plan:
    """Top view: x right, y down, front (+y) at bottom."""

    def __init__(self, w: int, l: int):
        assert w % 2 == 1 and l % 2 == 1, f"Plan dimensions must be odd (got {w}x{l})"
        self.w, self.l = w, l
        self.a = np.zeros((l, w, 4), np.uint8)

    def fill(self, x0: int, y0: int, x1: int, y1: int, c):
        x0, x1 = max(0, int(x0)), min(self.w, int(x1))
        y0, y1 = max(0, int(y0)), min(self.l, int(y1))
        if x1 > x0 and y1 > y0:
            self.a[y0:y1, x0:x1, :3] = c
            self.a[y0:y1, x0:x1, 3] = 255

    def paint(self, x0: int, y0: int, x1: int, y1: int, c):
        x0, x1 = max(0, int(x0)), min(self.w, int(x1))
        y0, y1 = max(0, int(y0)), min(self.l, int(y1))
        if x1 > x0 and y1 > y0:
            sub = self.a[y0:y1, x0:x1]
            sub[sub[..., 3] > 0, :3] = c

    def clear(self, x0: int, y0: int, x1: int, y1: int):
        x0, x1 = max(0, int(x0)), min(self.w, int(x1))
        y0, y1 = max(0, int(y0)), min(self.l, int(y1))
        if x1 > x0 and y1 > y0:
            self.a[y0:y1, x0:x1] = 0

    def disc(self, cx: float, cy: float, rx: float, ry: float, c):
        yy, xx = np.ogrid[:self.l, :self.w]
        m = ((xx - cx) / max(0.5, rx)) ** 2 + ((yy - cy) / max(0.5, ry)) ** 2 <= 1.0
        self.a[m, :3] = c
        self.a[m, 3] = 255

    def px(self, x: int, y: int, c):
        if 0 <= x < self.w and 0 <= y < self.l:
            self.a[y, x, :3] = c
            self.a[y, x, 3] = 255


class Elev:
    """Elevation view (SIDE, FRONT, BACK): u right, z=0 is ground row."""

    def __init__(self, w: int, h: int):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)

    def fill(self, u0: int, z0: int, u1: int, z1: int, c):
        u0, u1 = max(0, int(u0)), min(self.w, int(u1))
        y0, y1 = max(0, self.h - int(z1)), min(self.h, self.h - int(z0))
        if u1 > u0 and y1 > y0:
            self.a[y0:y1, u0:u1, :3] = c
            self.a[y0:y1, u0:u1, 3] = 255

    def paint(self, u0: int, z0: int, u1: int, z1: int, c):
        u0, u1 = max(0, int(u0)), min(self.w, int(u1))
        y0, y1 = max(0, self.h - int(z1)), min(self.h, self.h - int(z0))
        if u1 > u0 and y1 > y0:
            sub = self.a[y0:y1, u0:u1]
            sub[sub[..., 3] > 0, :3] = c

    def clear(self, u0: int, z0: int, u1: int, z1: int):
        u0, u1 = max(0, int(u0)), min(self.w, int(u1))
        y0, y1 = max(0, self.h - int(z1)), min(self.h, self.h - int(z0))
        if u1 > u0 and y1 > y0:
            self.a[y0:y1, u0:u1] = 0

    def disc(self, cu: float, cz: float, ru: float, rz: float, c):
        yy, uu = np.ogrid[:self.h, :self.w]
        zz = self.h - 1 - yy
        m = ((uu - cu) / max(0.5, ru)) ** 2 + ((zz - cz) / max(0.5, rz)) ** 2 <= 1.0
        self.a[m, :3] = c
        self.a[m, 3] = 255

    def px(self, u: int, z: int, c):
        if 0 <= u < self.w and 0 <= z < self.h:
            self.a[self.h - 1 - z, u, :3] = c
            self.a[self.h - 1 - z, u, 3] = 255


def window(v: Elev, u0: int, z0: int, u1: int, z1: int, glass=GLASS, frame=INK, mullion=WHITE):
    v.paint(u0, z0, u1, z1, frame)
    v.paint(u0 + 1, z0 + 1, u1 - 1, z1 - 1, glass)
    if z1 - z0 >= 4 and u1 - u0 >= 4:
        v.paint(u0 + 1, z1 - 3, u0 + 2, z1 - 1, GLINT)
    if mullion is not None and u1 - u0 >= 7:
        m = (u0 + u1) // 2
        v.paint(m, z0 + 1, m + 1, z1 - 1, mullion)


def door(v: Elev, u0: int, u1: int, z1: int, col, z0: int = 0, knob=True):
    v.paint(u0, z0, u1, z1, INK)
    v.paint(u0 + 1, z0, u1 - 1, z1 - 1, col)
    if u1 - u0 >= 5 and z1 - z0 >= 6:
        v.paint(u0 + 2, z0 + 2, u1 - 2, z1 - 3, shade(col, 0.9))
    if knob and u1 - u0 >= 4:
        v.px(u1 - 2, (z0 + z1) // 2, GOLD)


# ---------------------------------------------------------------- carving wrappers
def carve4(top: Plan, side: Elev, front: Elev, back: Elev, *, shade_amt: float = 0.0, round_: bool = False) -> np.ndarray:
    """Carve 4 orthographic views into (n, l, w, 4) uint8 slices using views_to_slices.carve().

    Default shade_amt=0.0 because StackTown applies smooth world-locked directional lighting at runtime.
    """
    return carve(top.a, side.a, front.a, back.a, shade=shade_amt, round_=round_)


def carve5(top: Plan, east: Elev, west: Elev, front: Elev, back: Elev, *, shade_amt: float = 0.0, round_: bool = False) -> np.ndarray:
    """Carve twice (east side, west side with identical silhouette) and join the two halves."""
    assert (east.a[..., 3] > 0).tolist() == (west.a[..., 3] > 0).tolist(), "east and west silhouettes must match"
    a = carve(top.a, east.a, front.a, back.a, shade=shade_amt, round_=round_)
    b = carve(top.a, west.a, front.a, back.a, shade=shade_amt, round_=round_)
    half = top.w // 2
    out = a.copy()
    out[:, :, :half] = b[:, :, :half]
    return out


# ---------------------------------------------------------------- export & RLE packing
def save_views_sheet(views: list[tuple[str, np.ndarray]], path: Path, k: int = 6, gap: int = 24):
    ims = []
    for _, a in views:
        o = np.zeros((a.shape[0] + 2, a.shape[1] + 2, 4), np.uint8)
        o[1:-1, 1:-1] = a
        m = o[..., 3] > 0
        p = np.pad(m, 1)
        ring = ~m & (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])
        o[ring] = (*INK, 255)
        ims.append(Image.fromarray(o, "RGBA").resize((o.shape[1] * k, o.shape[0] * k), Image.NEAREST))
    W = sum(i.width for i in ims) + gap * (len(ims) + 1)
    H = max(i.height for i in ims) + gap * 2
    sheet = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    x = gap
    for im in ims:
        sheet.paste(im, (x, gap + (H - 2 * gap - im.height)), im)
        x += im.width + gap
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(path)


def save_strip_and_check(slices_or_frames, views, strip_path: Path, check_path: Path, views_path: Path):
    frames = slices_or_frames if isinstance(slices_or_frames, list) else [slices_or_frames]
    n, l, w, _ = frames[0].shape
    assert w % 2 == 1 and l % 2 == 1, f"Slice dimensions must be odd (got {w}x{l})"
    strip_path.parent.mkdir(parents=True, exist_ok=True)
    check_path.parent.mkdir(parents=True, exist_ok=True)
    # Horizontal strip: all frames concatenated, ground slice on left
    flat = [fr[z] for fr in frames for z in range(n)]
    strip = np.concatenate(flat, axis=1)
    Image.fromarray(strip, "RGBA").save(strip_path)
    # Skill's own build_preview check sheet on frame 0
    if views:
        save_views_sheet(views, views_path)
        top_a = views[0][1]
        side_a = views[1][1]
        front_a = views[2][1] if len(views) > 2 else side_a
        back_a = views[3][1] if len(views) > 3 else front_a
        build_preview(frames[0], [top_a, side_a, front_a, back_a], check_path)


def pack_rle(slices_or_frames) -> dict:
    """Pack one or more (n, l, w, 4) slice arrays into palette-indexed compact RLE base64."""
    frames = slices_or_frames if isinstance(slices_or_frames, list) else [slices_or_frames]
    n, l, w, _ = frames[0].shape
    pal_map: dict[tuple[int, int, int], int] = {}
    pal_hex: list[str] = []

    def encode_frame(arr: np.ndarray) -> str:
        # Quantize slightly if > 120 unique colours (rare)
        flat = arr.reshape(-1, 4)
        idx_arr = np.zeros(len(flat), dtype=np.uint8)
        solid = flat[:, 3] >= 128
        if np.any(solid):
            rgb = flat[solid, :3]
            # Fast unique colour mapping
            packed = (rgb[:, 0].astype(np.uint32) << 16) | (rgb[:, 1].astype(np.uint32) << 8) | rgb[:, 2].astype(np.uint32)
            uniq, inv = np.unique(packed, return_inverse=True)
            if len(pal_hex) + len(uniq) > 126:
                # 5-bit channel quantization fallback if a model has too many colours
                rgb = (rgb & 0xF8)
                packed = (rgb[:, 0].astype(np.uint32) << 16) | (rgb[:, 1].astype(np.uint32) << 8) | rgb[:, 2].astype(np.uint32)
                uniq, inv = np.unique(packed, return_inverse=True)
            remap = np.zeros(len(uniq), dtype=np.uint8)
            for ui, val in enumerate(uniq):
                c = (int((val >> 16) & 255), int((val >> 8) & 255), int(val & 255))
                pi = pal_map.get(c)
                if pi is None:
                    pi = len(pal_hex) + 1
                    assert pi <= 127, "Palette exceeded 127 colours"
                    pal_map[c] = pi
                    pal_hex.append(to_hex(c))
                remap[ui] = pi
            idx_arr[solid] = remap[inv]

        # Run-length encode: byte < 128 = single voxel, byte >= 128 = run of (nextByte + 1) voxels
        out = bytearray()
        total = len(idx_arr)
        i = 0
        while i < total:
            v = int(idx_arr[i])
            j = i + 1
            lim = min(total, i + 256)
            while j < lim and int(idx_arr[j]) == v:
                j += 1
            run = j - i
            if run >= 2:
                out.append(0x80 | v)
                out.append(run - 1)
            else:
                out.append(v)
            i = j
        return base64.b64encode(bytes(out)).decode("ascii")

    rles = [encode_frame(f) for f in frames]
    return {
        "w": int(w),
        "l": int(l),
        "n": int(n),
        "frames": len(frames),
        "pal": pal_hex,
        "rle": rles if len(rles) > 1 else rles[0],
    }
