#!/usr/bin/env python3
"""A5 terrace and culvert shells by script, from the edit_image outputs (320x320) in tools/eh_art/a5_sources.

  python3 tools/eh_art/make_terrace_culvert_shells.py [--out-dir <dir>]

Seeded (one random.Random per sheet), no resizing, so a run always gives the same files. Reuses the A4 flagstone,
puddle, grime and fog painters from make_quay_porch_shells.py.

Terrace (320 -> 352 x 320; terrace_g1.png):
  1. the lodge back wall is graded down from pale grey-green to the porch's night slate, with the porch's oak cap;
  2. the south sea wall's bright capstone is darkened to the quay kerb's tone;
  3. widen_shell(sheet, 10);
  4. the floor (x 32-320, y 64-277) is repainted whole as large worn flagstones with puddles, grime and low fog,
     so it reads as ground, not as the brick the generator drew.
Culvert (320 -> 352 x 320; culvert_g1.png):
  1. the sheet is widened by inserting a copy of floor column 7 before column 8 (the outlet pipe stays against the east
     wall), the channel columns of the insert sheared by 4 px to 0 so the channel runs on without a step;
  2. the plain generated floor is repainted whole as natural wet rock (noise, cracks, pebbles, damp sheen), the
     generated channel strip, the back wall with its stone coping, the side walls and the pipe are kept;
  3. low fog dithered along the channel.
"""
import argparse
import os
import random
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_lodge_shell import widen_shell  # noqa: E402
import make_quay_porch_shells as Q  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a5_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")
PORCH = os.path.join(OUT_DIR, "room_eh_lodge_porch.png")
FRAME = 12

TERRACE_FLOOR_Y = (64, 278)        # flags from the back wall base to the sea wall capstone
CAP_Y = (12, 24)


def grade_wall(a, y0=24, y1=63, k=0.62, tint=(0, 3, 8), lo=90):
    """Darken the pale wall face (pixels brighter than `lo`) towards the night slate, keeping its texture."""
    seg = a[y0:y1, FRAME:a.shape[1] - FRAME, :3].astype(float)
    bright = seg.mean(-1) > lo
    seg[bright] = np.clip(seg[bright] * k + np.array(tint), 0, 255)
    a[y0:y1, FRAME:a.shape[1] - FRAME, :3] = seg.astype(np.uint8)
    return a


def grade_capstone(a, y0, y1, k=0.50, lo=150):
    seg = a[y0:y1, FRAME:a.shape[1] - FRAME, :3].astype(float)
    bright = seg.mean(-1) > lo
    seg[bright] = np.clip(seg[bright] * k + np.array((0, 2, 4)), 0, 255)
    a[y0:y1, FRAME:a.shape[1] - FRAME, :3] = seg.astype(np.uint8)
    return a


def build_terrace(img, porch=None, seed=20261217):
    rng = random.Random(seed)
    a = np.array(img.convert("RGBA"))
    grade_wall(a)
    if porch is not None:                                         # the porch's oak cap, so the two oak tops match
        a[CAP_Y[0]:CAP_Y[1], FRAME:308] = porch[CAP_Y[0]:CAP_Y[1], FRAME:308]
    grade_capstone(a, 276, 296)
    out = np.array(widen_shell(Image.fromarray(a, "RGBA"), 10))
    Q.paint_flags(out, rng, 32, 320, TERRACE_FLOOR_Y[0], TERRACE_FLOOR_Y[1], base=(54, 64, 71), moss_p=0.16)
    Q.add_puddles(out, rng, [(236, 120, 24, 6), (110, 214, 28, 7), (290, 190, 14, 5), (60, 120, 16, 5)])
    Q.add_grime(out, rng, floor_y=TERRACE_FLOOR_Y, x_range=(36, 316), wet_from=240, moss=False)
    Q.add_floor_fog(out, rng, 32, 320, 200, TERRACE_FLOOR_Y[1])
    assert out.shape == (320, 352, 4), out.shape
    return Image.fromarray(out, "RGBA")


CHAN_CY = {32: 168.5, 48: 168.5, 64: 170.5, 80: 172.5, 96: 174, 112: 175.5, 128: 172.5, 144: 170.5, 160: 167.5,
           176: 164.5, 192: 166.5, 208: 169, 224: 172.5, 240: 176.5, 256: 176.5, 272: 172.5, 288: 172.5}
CHAN_HALF = 15                                       # pale rim and dark water, either side of the centre line
CULVERT_FLOOR = (64, 308)


def chan_cy(x):
    """Channel centre line (px) of the generated sheet at column x, by linear interpolation."""
    xs = sorted(CHAN_CY)
    x = min(max(x, xs[0]), xs[-1])
    for a, b in zip(xs, xs[1:]):
        if a <= x <= b:
            t = (x - a) / (b - a)
            return CHAN_CY[a] * (1 - t) + CHAN_CY[b] * t


def widen_culvert(a):
    """320 -> 352: column 7 (x 224-256) is copied in before column 8; channel rows of the copy are sheared from
    +4 to 0 px so the channel continues smoothly into the pipe column."""
    out = np.zeros((a.shape[0], 352, 4), np.uint8)
    out[:, :256] = a[:, :256]
    out[:, 288:] = a[:, 256:]
    cy_a, cy_b = chan_cy(255), chan_cy(224)
    for i, x in enumerate(range(256, 288)):
        col = a[:, 224 + i].copy()
        d = int(round((cy_a - cy_b) * (1 - i / 31)))
        band = slice(int(cy_b) - CHAN_HALF - 2, int(cy_b) + CHAN_HALF + 3)
        shifted = np.roll(col[band], d, axis=0) if d else col[band]
        col[band] = shifted
        out[:, x] = col
    return out


def channel_cy_new(x):
    """Channel centre line on the widened sheet."""
    if x < 256:
        return chan_cy(x)
    if x < 288:
        return chan_cy(255) + (chan_cy(255) - chan_cy(224)) * 0 + (chan_cy(256) - chan_cy(255)) * 0
    return chan_cy(x - 32)


def paint_rock(a, rng, x0, x1, y0, y1, base=(63, 80, 80)):
    """Natural wet rock ground: a mottled base, darker damp patches, hairline cracks, scattered pebbles with a
    shadow pixel, grit. No courses and no straight lines (it must not read as brick)."""
    h, w = y1 - y0, x1 - x0
    n1 = Q._noise(rng, h, w, 14, 9)
    n2 = Q._noise(rng, h, w, 4, 4)
    n3 = Q._noise(rng, h, w, 40, 24)
    rgb = np.zeros((h, w, 3), float)
    b = np.array(base, float)
    for y in range(h):
        for x in range(w):
            rgb[y, x] = b + (n1[y, x] - 0.5) * 16 + (n2[y, x] - 0.5) * 9
            k = min(1.0, max(0.0, (0.5 - n3[y, x]) / 0.25))         # damp, cooler, darker patches (soft edge)
            rgb[y, x] = rgb[y, x] * (1 - 0.14 * k) + np.array((4, 10, 16)) * 0.5 * k
    crack = np.zeros((h, w), bool)
    import math
    for _ in range(max(6, w // 24)):                               # cracks: slowly turning, jittery walks
        fx, fy = rng.uniform(4, w - 5), rng.uniform(4, h - 5)
        th = rng.uniform(0, math.tau)
        for _s in range(rng.randint(20, 60)):
            x, y = int(fx), int(fy)
            if 0 <= x < w and 0 <= y < h:
                crack[y, x] = True
            th += rng.gauss(0, 0.45)
            fx, fy = fx + math.cos(th) * 1.1, fy + math.sin(th) * 1.1
    rgb[crack] = rgb[crack] * 0.72
    lit = np.zeros_like(crack)
    lit[:-1] = crack[1:]
    rgb[lit & ~crack] *= 1.1
    for _ in range(w * h // 260):                                  # pebbles
        cx, cy = rng.randint(2, w - 4), rng.randint(2, h - 4)
        tone = rng.uniform(1.06, 1.26)
        rgb[cy, cx:cx + 2] = rgb[cy, cx:cx + 2] * tone
        rgb[cy + 1, cx:cx + 2] = rgb[cy + 1, cx:cx + 2] * 0.62
    for _ in range(w * h // 90):                                   # grit
        x, y = rng.randint(0, w - 1), rng.randint(0, h - 1)
        rgb[y, x] *= rng.choice((0.85, 1.12))
    a[y0:y1, x0:x1, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    a[y0:y1, x0:x1, 3] = 255


def build_culvert(img, seed=20261218):
    rng = random.Random(seed)
    a = np.array(img.convert("RGBA"))
    wide = widen_culvert(a)
    fl = wide.copy()
    y0, y1 = CULVERT_FLOOR
    paint_rock(fl, rng, 32, 320, y0, y1)
    ys = np.arange(352)
    # damp sheen: the rock darkens and cools towards the channel
    for x in range(32, 320):
        cy = channel_cy_new(x)
        for y in range(y0, y1):
            d = abs(y - cy)
            if CHAN_HALF < d < 44:
                k = 0.22 * (1 - (d - CHAN_HALF) / (44 - CHAN_HALF)) ** 1.5
                fl[y, x, :3] = np.clip(fl[y, x, :3] * (1 - k) + np.array((8, 22, 34)) * k, 0, 255)
    out = wide.copy()
    for x in range(32, 320):
        cy = channel_cy_new(x)
        for y in range(y0, y1):
            if abs(y - cy) > CHAN_HALF + 1:
                out[y, x] = fl[y, x]
    # soft low fog above and below the channel, dithered
    hh, ww = y1 - y0, 288
    fog = Q._noise(rng, hh, ww, 48, 10)
    for x in range(32, 320):
        cy = channel_cy_new(x)
        for y in range(y0, y1):
            d = abs(y - cy)
            if CHAN_HALF + 1 < d < 40:
                dens = fog[y - y0, x - 32] * (1 - (d - CHAN_HALF) / 25.0)
                if dens > 0.22 + 0.4 * Q.B8[y % 8, x % 8]:
                    out[y, x, :3] = np.clip(out[y, x, :3] * 0.82 + np.array((92, 118, 132)) * 0.18, 0, 255)
    assert out.shape == (320, 352, 4), out.shape
    return Image.fromarray(out, "RGBA")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--out-dir", default=OUT_DIR)
    ap.add_argument("--porch", default=PORCH)
    a = ap.parse_args(argv)
    ld = lambda n: Image.open(os.path.join(a.src, n)).convert("RGBA")
    porch = np.array(Image.open(a.porch).convert("RGBA")) if os.path.exists(a.porch) else None
    terrace = build_terrace(ld("terrace_g1.png"), porch)
    culvert = build_culvert(ld("culvert_g1.png"))
    os.makedirs(a.out_dir, exist_ok=True)
    culvert.save(os.path.join(a.out_dir, "room_eh_lodge_culvert.png"))
    print("wrote room_eh_lodge_culvert.png", culvert.size)
    terrace.save(os.path.join(a.out_dir, "room_eh_lodge_terrace.png"))
    print("wrote room_eh_lodge_terrace.png", terrace.size)


if __name__ == "__main__":
    sys.exit(main())
