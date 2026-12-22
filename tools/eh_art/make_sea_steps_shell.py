#!/usr/bin/env python3
"""A3 sea steps shell: widen the generated sheet by one floor column, then hand-edit it by script (R1 fix).

  python3 tools/eh_art/make_sea_steps_shell.py [--src tools/eh_art/a3_sources/shell_g1.png] [--out <png>]

No generation and no resizing: the 320x320 source (a3_sources/shell_g1.png, the edit_image output) is widened with
make_lodge_shell.widen_shell (whole-column paste), then the pixels below are changed in place with seeded random
numbers, so every run gives the same file. The frame (x 0-11 and 340-351, y 0-11 and 308-319: 2 grey, 8 white,
2 grey) and the layout (steps, landing, water edge, walls) never move; only colour changes.

Edits (R1 review of A3):
  steps   baked light (TREAD_STEPS): torch-lit at the top with warm lips, one step darker per tread to deep shadow at
          the foot, risers and rails stepping with them; a light lip on each tread's top row, a dark riser shadow under
          it, moss and wet sheen on the three lowest treads; the landing carries the shade (LANDING_F) and
          fades it into the floor beside it
  water   flat base with a slow gradient (darker away from the stone), about half the old dashes at seeded random
          places and lengths, a pale wet line on the stone edge with a dark undercut below it, and the strip under
          the landing repainted as water (it read as a seam)
  grime   algae and a wet band on the flags by the water, hairline cracks and stains, salt streaks under the oak
          cap, soot above each torch flame, rust runs by each bracket, a soft corner vignette
Every grime edit is dark and low-contrast on purpose; fog, glow and the grade come later.
"""
import argparse
import math
import os
import random
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_lodge_shell import widen_shell  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a3_sources", "shell_g1.png")
OUT = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms", "room_eh_lodge_sea_steps.png")

W, H = 352, 320
FRAME = 12                                   # untouched border (2 grey, 8 white, 2 grey)
TREAD_X = (63, 159)                          # inclusive
RAIL_X = ((60, 62), (160, 165))
TREAD_Y0, PITCH, N_TREADS, TREAD_H = 128, 12, 10, 9   # tread i: y 128+12i .. 136+12i, riser 3 rows below
LANDING = (62, 207, 248, 291)                # x0, x1, y0, y1 (inclusive); rows 288-291 are the front lip
WATER_BOX = (166, 319, 128, 295)
MOSS = [(59, 84, 63), (71, 90, 79), (79, 107, 80)]
TORCH_FLAME_X = (115, 227)                   # flame centres of the two sea steps torches (light x 3.6 / 7.1 tiles)

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


# Baked light on the descent (the 2D lighting cannot shade a stair): one brightness step per tread, torch-lit at the
# top and in deep shadow at the foot, applied to treads, lips, risers and rails alike. The landing is at water level and
# carries the foot's shade. Steps multiply the source colours, so no new hues appear.
TREAD_STEPS = (1.16, 1.06, 0.96, 0.86, 0.77, 0.69, 0.62, 0.56, 0.50, 0.46)
LANDING_F = (0.70, 0.56)                     # landing body, and the band by the water and the stair foot
FADE_IN, FADE_OUT = 22, 26                   # px the shade takes to fade inside and beyond the landing's floor edges
SHADE_LEVELS = (1.0, 0.94, 0.88, 0.82, 0.76, 0.70, 0.63, 0.56)
WARM_LIP = ((1.14, 1.00, 0.80), (1.08, 1.00, 0.88), (1.04, 1.00, 0.95))   # torch-warm lip on the top three treads


def tread_factor(i):
    """Brightness of tread i (fractional i blends the neighbours; past the ends it holds the end value)."""
    i = min(max(i, 0.0), N_TREADS - 1.0)
    lo = int(i)
    hi = min(lo + 1, N_TREADS - 1)
    return TREAD_STEPS[lo] + (TREAD_STEPS[hi] - TREAD_STEPS[lo]) * (i - lo)


def _mul(a, ys, xs, f):
    a[ys, xs, :3] = np.clip(a[ys, xs, :3] * f, 0, 255)


def _blend(a, y, x, colour, k):
    if FRAME <= y < H - FRAME and FRAME <= x < W - FRAME:
        a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + np.array(colour) * k, 0, 255)


def _blob(a, rng, cx, cy, rx, ry, colours, f=1.0, p=0.85):
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            if ((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2 <= 1 and rng.random() < p:
                _blend(a, y, x, tuple(int(c * f) for c in rng.choice(colours)), 1.0)


def edit_steps(a, rng):
    x0, x1 = TREAD_X
    for i in range(N_TREADS):
        f = tread_factor(i)
        ty = TREAD_Y0 + PITCH * i
        for r in range(TREAD_H):
            y = ty + r
            seg = a[y, x0:x1 + 1, :3] * f
            if r == 0:                                       # light lip on the top edge of the tread
                seg = np.minimum(seg * 1.16 + 9, 255)
                if i < len(WARM_LIP):
                    seg = seg * np.array(WARM_LIP[i])
            elif r == TREAD_H - 1:                           # the front of the tread sits in its own shadow
                seg = seg * 0.9
            a[y, x0:x1 + 1, :3] = np.clip(seg, 0, 255)
        fr = tread_factor(i + 0.5)
        for g, base in enumerate(((31, 43, 46), (26, 36, 39), (21, 30, 33))):   # riser shadow, dark at the foot
            y = ty + TREAD_H + g
            a[y, x0:x1 + 1, :3] = [int(c * fr) for c in base]
    for xa, xb in RAIL_X:                                    # rails take the step of the tread beside them
        for y in range(TREAD_Y0, TREAD_Y0 + PITCH * N_TREADS):
            _mul(a, y, slice(xa, xb + 1), tread_factor((y - TREAD_Y0) // PITCH))
    # moss and wet sheen on the lowest three treads (the sea reaches them), a little higher up on the left
    for i in range(N_TREADS - 3, N_TREADS):
        f = tread_factor(i)
        ty = TREAD_Y0 + PITCH * i
        for _ in range(2 + (i - (N_TREADS - 3))):
            cx = rng.randint(x0 + 3, x1 - 3)
            _blob(a, rng, cx, ty + TREAD_H - 2, rng.randint(3, 8), 1 + rng.randint(0, 1), MOSS, f * 0.95)
        for _ in range(3):                                   # moss creeping from the rails
            side = rng.choice((x0, x1))
            _blob(a, rng, side + (2 if side == x0 else -2), ty + rng.randint(2, 7), 2, 2, MOSS, f, 0.7)
        for _ in range(2):                                   # wet sheen: a short pale dash on the tread
            sx, sy, ln = rng.randint(x0 + 3, x1 - 12), ty + 2 + rng.randint(0, 2), rng.randint(4, 9)
            for x in range(sx, sx + ln):
                _blend(a, sy, x, (150, 175, 175), 0.28)
    for _ in range(3):
        i = rng.randint(4, 6)
        _blob(a, rng, rng.choice((x0 + 2, x1 - 2)), TREAD_Y0 + PITCH * i + 6, 2, 2, MOSS, tread_factor(i), 0.6)
    for y in range(206, 247):                                # moss on the rails near the water
        for xa, xb in RAIL_X:
            if rng.random() < 0.18:
                _blend(a, y, rng.randint(xa, xb), MOSS[0], 0.7)


def water_mask():
    m = np.zeros((H, W), bool)
    x0, x1, y0, y1 = WATER_BOX
    m[y0:y1 + 1, x0:x1 + 1] = True
    lx0, lx1, ly0, ly1 = LANDING
    m[ly0:ly1 + 1, lx0:lx1 + 1] = False
    return m


def distance_to_stone(m):
    """Manhattan distance of every water pixel to the nearest non-water pixel (two-pass chamfer)."""
    d = np.where(m, 10 ** 6, 0).astype(np.int64)
    for y in range(H):
        for x in range(W):
            if d[y, x]:
                d[y, x] = min(d[y, x], (d[y - 1, x] + 1) if y else 10 ** 6, (d[y, x - 1] + 1) if x else 10 ** 6)
    for y in range(H - 1, -1, -1):
        for x in range(W - 1, -1, -1):
            if d[y, x]:
                d[y, x] = min(d[y, x], (d[y + 1, x] + 1) if y < H - 1 else 10 ** 6, (d[y, x + 1] + 1) if x < W - 1 else 10 ** 6)
    return d


def _smooth_noise(rng, cell_w=14, cell_h=6):
    gw, gh = W // cell_w + 3, H // cell_h + 3
    g = np.array([[rng.random() for _ in range(gw)] for _ in range(gh)])
    out = np.zeros((H, W))
    for y in range(H):
        for x in range(W):
            fx, fy = x / cell_w, y / cell_h
            ix, iy = int(fx), int(fy)
            tx, ty = fx - ix, fy - iy
            tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
            out[y, x] = (g[iy, ix] * (1 - tx) + g[iy, ix + 1] * tx) * (1 - ty) + (g[iy + 1, ix] * (1 - tx) + g[iy + 1, ix + 1] * tx) * ty
    return out


def edit_water(a, rng):
    m = water_mask()
    d = distance_to_stone(m)
    shallow, deep = np.array([23, 41, 55]), np.array([10, 19, 29])
    noise = _smooth_noise(rng)
    levels = 7
    for y in range(H):
        for x in range(W):
            if not m[y, x]:
                continue
            # darker towards the far (east) edge, with only a shallow darkening near the stone: depth no longer peaks
            # in the pool centre, so the bands run north-south instead of closing into a whirl.
            t = 0.25 * min(d[y, x] / 24.0, 1.0) + 0.60 * (x - WATER_BOX[0]) / (WATER_BOX[1] - WATER_BOX[0]) \
                + (noise[y, x] - 0.5) * 0.06
            q = min(max(int(round(t * levels)), 0), levels) / levels
            a[y, x, :3] = shallow * (1 - q) + deep * q
    # about half of the old dashes (old: ~95 dashes of ~8 px), seeded random places and lengths, dimmer when deep
    for _ in range(48):
        for _try in range(20):
            y, x, ln = rng.randint(130, 294), rng.randint(168, 316), rng.randint(3, 9)
            if all(m[y, xx] and d[y, xx] >= 4 for xx in range(x, min(x + ln, W))) and x + ln < 320:
                dk = min(0.25 * min(d[y, x] / 24.0, 1.0) + 0.60 * (x - WATER_BOX[0]) / (WATER_BOX[1] - WATER_BOX[0]), 1.0)
                col = np.array([58, 94, 114]) * (1 - 0.45 * dk)
                for xx in range(x, x + ln):
                    a[y, xx, :3] = col
                break
    # wet edge: a broken pale line on the stone edge, then a 2 px dark undercut
    for y in range(H):
        for x in range(W):
            if not m[y, x]:
                continue
            if d[y, x] == 1 and rng.random() < 0.9:
                a[y, x, :3] = (62, 98, 116)
            elif d[y, x] in (2, 3):
                a[y, x, :3] = a[y, x, :3] * 0.55
    return m, d


def edit_landing_lip(a):
    """The old strip under the landing (x 163-207, y 288-295) read as a seam: the lip becomes stone with a 2 px
    undercut, and water starts below it (edit_water)."""
    for y, c in ((289, (50, 62, 64)), (290, (30, 42, 45)), (291, (22, 31, 34))):
        a[y, 163:208, :3] = c


def edit_grime(a, rng, m, d):
    lx0, lx1, ly0, ly1 = LANDING
    # wet band: darker, slightly bluer flags within 10 px of the water; strongest at the edge
    wet = np.zeros((H, W))
    for y in range(H):
        for x in range(W):
            if m[y, x] or not (FRAME <= y < H - FRAME and FRAME <= x < W - FRAME):
                continue
            near = None
            if y < 128 and x >= 166 and x <= 319:
                near = 128 - y
            elif lx0 <= x <= lx1 and ly0 <= y <= ly1:
                near = min(lx1 + 1 - x, ly1 + 1 - y)
            elif y > ly1 and y <= 295 and x >= 163:
                near = None
            if near is not None and near <= 10:
                wet[y, x] = 1 - (near - 1) / 10.0
    for y in range(H):
        for x in range(W):
            k = wet[y, x]
            if k:
                a[y, x, :3] = np.clip(a[y, x, :3] * np.array([1 - 0.26 * k, 1 - 0.22 * k, 1 - 0.15 * k]), 0, 255)
    # algae creeping from the water edge, in clumps
    for _ in range(46):
        x, y = rng.randint(166, 318), rng.randint(112, 127)
        if wet[y, x]:
            _blob(a, rng, x, y, rng.randint(1, 4), rng.randint(0, 1), MOSS, 0.8, 0.8)
    for _ in range(26):
        x, y = rng.randint(188, 207), rng.randint(254, 287)
        if wet[y, x]:
            _blob(a, rng, x, y, rng.randint(1, 2), rng.randint(1, 2), MOSS, 0.8, 0.8)
    for _ in range(24):
        x, y = rng.randint(70, 205), rng.randint(279, 287)
        _blob(a, rng, x, y, rng.randint(1, 4), rng.randint(0, 1), MOSS, 0.8, 0.8)
    # hairline cracks (a short random walk, one pixel wide) and stains on the flags
    for sx, sy, n in ((196, 84, 9), (252, 106, 8), (290, 76, 7), (88, 270, 9), (140, 262, 7), (180, 98, 6)):
        x, y = sx, sy
        for _ in range(n):
            _blend(a, y, x, (28, 36, 38), 0.7)
            x += rng.choice((-1, 0, 1, 1))
            y += rng.choice((0, 1, 1))
    for cx, cy, rx, ry in ((230, 92, 9, 5), (176, 110, 7, 4), (302, 98, 8, 4), (112, 268, 8, 4)):
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                if ((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2 <= 1 and rng.random() < 0.75:
                    _blend(a, y, x, (52, 56, 50), 0.28)


def edit_landing_shade(a, m):
    """The landing at the foot of the steps stays in shade: LANDING_F[0] across it, going to LANDING_F[1] over the 8 px
    by the water (east) and the foot of the stair (north). West and south it meets the quay floor at the same level, so
    the shade fades out over FADE_IN px inside the edge and FADE_OUT px beyond it, one SHADE_LEVELS step at a time by a
    4x4 ordered dither. The body stays lighter than the lowest tread so the coil and mooring post on it still read."""
    lx0, lx1, ly0, ly1 = LANDING
    west = slice(lx0, WATER_BOX[0] - 4)                      # no lip where the landing meets floor: plain flagstone
    a[ly1 - 3:ly1 + 1, west, :3] = a[ly1 + 1:ly1 + 5, west, :3]
    for y in range(ly0 - FADE_OUT, H - FRAME):
        for x in range(lx0 - FADE_OUT, lx1 + 1):
            if m[y, x] or (y < ly0 and x >= RAIL_X[0][0]):   # water, and the stair (TREAD_STEPS shades it)
                continue
            ox, oy = max(0, lx0 - x), max(0, y - ly1, ly0 - y)
            d = -math.hypot(ox, oy) if ox or oy else min(x - lx0, ly1 - y)
            t = min(max((d + FADE_OUT) / (FADE_IN + FADE_OUT), 0.0), 1.0)
            t = t * t * (3 - 2 * t)
            f = 1 - (1 - LANDING_F[0]) * t
            if not (ox or oy):
                near = min(lx1 + 1 - x, y - ly0 + 1)
                f -= (LANDING_F[0] - LANDING_F[1]) * max(0.0, 1 - (near - 1) / 8.0) * t
            i = 0
            while i < len(SHADE_LEVELS) - 2 and SHADE_LEVELS[i + 1] > f:
                i += 1
            hi, lo = SHADE_LEVELS[i], SHADE_LEVELS[i + 1]
            a[y, x, :3] *= lo if BAYER[y % 4, x % 4] < (hi - f) / (hi - lo) else hi


def edit_wall(a, rng):
    for _ in range(15):                                      # salt streaks under the oak cap
        x, y, ln = rng.randint(20, 330), rng.randint(20, 24), rng.randint(4, 13)
        for k in range(ln):
            _blend(a, y + k, x, (205, 212, 205), 0.32 * (1 - k / (ln + 2)))
    for cx in TORCH_FLAME_X:                                 # soot above each flame, fading upward
        for y in range(20, 39):
            for x in range(cx - 8, cx + 9):
                k = 0.55 * max(0.0, 1 - (((x - cx) / 8.0) ** 2 + ((y - 37) / 30.0) ** 2) ** 0.5)
                if k > 0 and BAYER[y % 4, x % 4] < k * 1.6:
                    _blend(a, y, x, (20, 20, 22), min(k * 1.3, 0.6))
    for bx, ln in ((105, 9), (118, 8), (119, 5)):            # rust runs by each bracket (left and right of the cup)
        for dx in (0, 112):
            for k in range(ln):
                _blend(a, 61 - k, bx + dx, (112, 62, 38), 0.5 * (1 - k / (ln + 1)))


def edit_vignette(a, m):
    """Soft corner darkening of the floors and walls (not the water, not the frame), quantised by an ordered dither."""
    cx, cy = W / 2, H / 2
    for y in range(FRAME, H - FRAME):
        for x in range(FRAME, W - FRAME):
            if m[y, x]:
                continue
            v = (((x - cx) / (cx - FRAME)) ** 2 + ((y - cy) / (cy - FRAME)) ** 2) / 2
            k = max(0.0, v - 0.30) / 0.70 * 0.20
            if k > 0:
                f = 1 - (0.20 if BAYER[y % 4, x % 4] < (k / 0.20) else 0.0) * min(k / 0.10, 1.0)
                a[y, x, :3] = np.clip(a[y, x, :3] * f, 0, 255)


def build(src_path=SRC):
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"sea steps shell source is missing: {src_path}")
    img = widen_shell(Image.open(src_path), 10)
    a = np.array(img).astype(np.float64)
    rng = random.Random(20261214)
    edit_steps(a, rng)
    edit_landing_lip(a)
    m, d = edit_water(a, rng)
    edit_grime(a, rng, m, d)
    edit_landing_shade(a, m)
    edit_wall(a, rng)
    edit_vignette(a, m)
    return Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8), "RGBA")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--out", default=OUT)
    a = ap.parse_args(argv)
    out = build(a.src)
    out.save(a.out)
    print(f"wrote {a.out} {out.size[0]}x{out.size[1]}")


if __name__ == "__main__":
    sys.exit(main())
