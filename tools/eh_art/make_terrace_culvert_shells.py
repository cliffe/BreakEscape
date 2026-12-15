#!/usr/bin/env python3
"""A5 terrace and culvert shells by script, from the edit_image outputs (320x320) in tools/eh_art/a5_sources.

  python3 tools/eh_art/make_terrace_culvert_shells.py [--out-dir <dir>]

Seeded (one random.Random per sheet), no resizing, so a run always gives the same files. Reuses the A4 grime and fog
painters from make_quay_porch_shells.py.

Terrace (320 -> 352 x 320; terrace_g1.png):
  1. the lodge back wall is graded down from pale grey-green to the porch's night slate, with the porch's oak cap;
  2. the south sea wall's bright capstone is darkened to the quay kerb's tone;
  3. widen_shell(sheet, 10);
  4. the floor (x 32-320, y 64-277) is repainted whole as worn flagstones laid by a skyline packer (irregular
     widths and heights, some flags spanning two courses, a few sunken or cracked, chipped corners, moss in the
     joints), with soft-edged puddles that carry a faint warm glint from the nearest wall lantern, grime and fog.
Culvert (320 -> 352 x 320; culvert_g1.png):
  1. the sheet is widened by inserting a copy of floor column 7 before column 8;
  2. the whole floor and the generated channel are repainted: wet cave rock and worn crazy flagging (Voronoi slabs),
     with weed, barnacles and salt staining near the water;
  3. the channel is a stone-lined gutter of shallow brine (dark at the centre, light at the edges, the bed's stones
     faintly seen, flow ripples and chevrons pointing east), two gentle bends, a flat-stone crossing on the natural
     walk from the S door to the grille, a small inlet arch in the west wall and an arched, barred outfall in the
     east wall;
  4. the back wall gets a dressed-stone coping, crevices and damp streaks.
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
import make_quay_porch_shells as Q  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a5_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")
PORCH = os.path.join(OUT_DIR, "room_eh_lodge_porch.png")
FRAME = 12

TERRACE_FLOOR_Y = (64, 278)        # flags from the back wall base to the sea wall capstone
CAP_Y = (12, 24)
LANTERN_X = (208,)                 # the one wall lantern's flame x (prop at x 199, flame 9 px in; its light point is (208,48))
JOINT = np.array(Q.JOINT, float)


def _smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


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


# ---------------------------------------------------------------------------------------------------- terrace flags
def pack_flags(rng, h, w, width=(28, 68), height=(15, 26), double_p=0.24):
    """Skyline packing of flagstones into an h x w area. Returns an id map (h x w) and the rect list (x, y, w, h).
    Flags vary in width and height and some are about two courses tall, so the joints do not form even courses."""
    sky = [0] * w
    ids = -np.ones((h, w), int)
    rects = []
    guard = 0
    while min(sky) < h and guard < 4000:
        guard += 1
        lo = min(sky)
        x = sky.index(lo)
        run = 0
        while x + run < w and sky[x + run] == lo:
            run += 1
        wf = rng.randint(*width)
        if run - wf < 16:
            wf = run
        wf = min(wf, run)
        hf = rng.randint(*height)
        if rng.random() < double_p:
            hf = rng.randint(height[1] + 10, height[1] + 24)
        if h - (lo + hf) < 12:
            hf = h - lo
        for xx in range(x, x + wf):
            sky[xx] = lo + hf
        ids[lo:lo + hf, x:x + wf] = len(rects)
        rects.append((x, lo, wf, hf))
    ids[ids < 0] = 0
    return ids, rects


def paint_flags_irregular(a, rng, x0, x1, y0, y1, base=(54, 64, 71), moss_p=0.16):
    """Repaint a floor rect with worn flagstones from pack_flags: a tone and tint per flag, joints that wobble by a
    pixel, lit top-left and shaded bottom-right edges, chipped corners, a few sunken flags (darker, shadowed on the
    top and left) and cracked flags, grit and wear, and moss in the joints. Returns (joint mask, rect list)."""
    h, w = y1 - y0, x1 - x0
    ids, rects = pack_flags(rng, h, w)
    n = len(rects)
    wy = Q._walk(rng, w, 1, 0.14)
    wx = Q._walk(rng, h, 1, 0.14)
    yy = np.clip(np.arange(h)[:, None] + np.array(wy)[None, :], 0, h - 1)
    xx = np.clip(np.arange(w)[None, :] + np.array(wx)[:, None], 0, w - 1)
    wid = ids[yy, xx]
    joint = np.zeros((h, w), bool)
    joint[:, :-1] |= wid[:, :-1] != wid[:, 1:]
    joint[:-1, :] |= wid[:-1, :] != wid[1:, :]
    joint[0, :] = True
    kind = ["sunk" if rng.random() < 0.09 else "crack" if rng.random() < 0.13 else "flat" for _ in range(n)]
    tone = [rng.uniform(0.88, 1.09) * (0.89 if kind[i] == "sunk" else 1.0) for i in range(n)]
    tint = [(rng.randint(-2, 2), rng.randint(-1, 2), rng.randint(-1, 3)) for _ in range(n)]
    grit = Q._noise(rng, h, w, 3, 3)
    wear = Q._noise(rng, h, w, 26, 13)
    rgb = np.zeros((h, w, 3), float)
    b = np.array(base, float)
    for y in range(h):
        for x in range(w):
            i = wid[y, x]
            rgb[y, x] = b * tone[i] + np.array(tint[i]) + (grit[y, x] - 0.5) * 9 + (wear[y, x] - 0.5) * 14
    up, left = np.zeros_like(joint), np.zeros_like(joint)
    up[1:] = joint[:-1]
    left[:, 1:] = joint[:, :-1]
    down, right = np.zeros_like(joint), np.zeros_like(joint)
    down[:-1] = joint[1:]
    right[:, :-1] = joint[:, 1:]
    sunk = np.array([k == "sunk" for k in kind])[wid]
    rgb[up & ~joint & ~sunk] += 9
    rgb[left & ~joint & ~sunk] += 5
    rgb[down & ~joint] -= 10
    rgb[right & ~joint] -= 6
    rgb[(up | left) & ~joint & sunk] -= 16                         # a sunken flag sits in its own shadow
    for i, (rx, ry, rw, rh) in enumerate(rects):
        if kind[i] == "crack" and rw > 14 and rh > 10:             # a jagged crack from one edge, across the flag
            cx, cy = rx + rng.randint(3, rw - 4), ry + 1
            dx = rng.choice((-1, 1))
            for _s in range(rng.randint(min(rh - 3, 10), rh + 4)):
                if 0 <= cy < h and 0 <= cx < w and not joint[cy, cx]:
                    rgb[cy, cx] *= 0.55
                cy += 1
                cx += dx if rng.random() < 0.45 else 0
        for (px, py) in ((rx + 1, ry + 1), (rx + rw - 3, ry + 1), (rx + 1, ry + rh - 3), (rx + rw - 3, ry + rh - 3)):
            if rng.random() < 0.55:                                # chipped, worn corners
                for (ox, oy) in rng.choice((((0, 0),), ((0, 0), (1, 0)), ((0, 0), (0, 1)))):
                    if 0 <= py + oy < h and 0 <= px + ox < w:
                        rgb[py + oy, px + ox] = JOINT * 1.15
    for _ in range(max(8, n // 3)):                                # worn nibbles along the joints
        y, x = rng.randrange(h), rng.randrange(w)
        if joint[y, x]:
            for (oy, ox) in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                if rng.random() < 0.4 and 0 <= y + oy < h and 0 <= x + ox < w and not joint[y + oy, x + ox]:
                    rgb[y + oy, x + ox] = rgb[y + oy, x + ox] * 0.55 + JOINT * 0.45
    for y, x in np.argwhere(joint):
        rgb[y, x] = JOINT
    jpts = np.argwhere(joint)
    for _ in range(max(5, w // 14)):                               # moss: clumps that follow the joints
        y, x = jpts[rng.randrange(len(jpts))]
        for _k in range(rng.randint(6, 16)):
            my, mx = y + rng.randint(-2, 2), x + rng.randint(-3, 3)
            if 0 <= my < h and 0 <= mx < w and (joint[my, mx] or rng.random() < 0.25):
                rgb[my, mx] = rgb[my, mx] * 0.35 + np.array(rng.choice(Q.MOSS)) * 0.65
    for y, x in jpts:                                              # and the odd moss pixel in any joint
        if rng.random() < moss_p * 0.4:
            rgb[y, x] = rng.choice(Q.MOSS)
    a[y0:y1, x0:x1, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    a[y0:y1, x0:x1, 3] = 255
    return joint, rects


def add_soft_puddles(a, rng, spots, lanterns=LANTERN_X):
    """Puddles with soft edges: a noisy ellipse whose cover falls off over the outer part (three tone steps, the
    outermost dithered), dark in the middle and mid-toned towards the rim, the stone showing through, a few faint
    cold sheen dashes, and a small warm glint, strung out downwards, under the nearest wall lantern."""
    h, w = a.shape[:2]
    nz = Q._noise(rng, h, w, 6, 4)
    for cx, cy, rx, ry in spots:
        cover = np.zeros((h, w))
        for y in range(max(cy - ry - 4, 0), min(cy + ry + 5, h)):
            for x in range(max(cx - rx - 4, 0), min(cx + rx + 5, w)):
                r = math.sqrt(((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2) * (1 + (nz[y, x] - 0.5) * 0.45)
                cover[y, x] = 1.0 - _smooth((r - 0.55) / 0.55)
        for y, x in np.argwhere(cover > 0.08):
            c = cover[y, x]
            if c < 0.34 and Q.B8[y % 8, x % 8] > c * 2.2:           # the outermost ring is a dither
                continue
            rr = math.sqrt(((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2)
            mid = min(max(rr, 0.0), 1.0)
            col = np.array((15, 27, 38)) * (1 - mid) + np.array((38, 58, 70)) * mid
            k = 0.86 if c > 0.7 else 0.62 if c > 0.34 else 0.38
            a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + (col * 0.82 + a[y, x, :3] * 0.18) * k, 0, 255).astype(np.uint8)
        inside = np.argwhere(cover > 0.8)
        if not len(inside):
            continue
        for _ in range(max(1, rx // 9)):                           # faint cold sheen, upper half only
            y, x = inside[rng.randrange(len(inside))]
            if y <= cy:
                for xx in range(x, x + rng.randint(3, 6)):
                    if cover[y, xx] > 0.8:
                        a[y, xx, :3] = np.clip(a[y, xx, :3] * 0.55 + np.array(Q.WET) * 0.45, 0, 255).astype(np.uint8)
        lx = min(lanterns, key=lambda v: abs(v - cx))              # a warm glint below the nearest lantern
        cand = inside[(inside[:, 0] <= cy + 1)]
        if len(cand):
            gy, gx = min(cand.tolist(), key=lambda p: (abs(p[1] - lx), p[0]))
            for dy, k in ((0, 0.6), (1, 0.36), (2, 0.16)):
                for dx, kk in ((0, 1.0), (1, 0.45), (-1, 0.45)):
                    yy, xx = gy + dy, gx + dx
                    if 0 <= yy < h and 0 <= xx < w and cover[yy, xx] > 0.6:
                        a[yy, xx, :3] = np.clip(a[yy, xx, :3] * (1 - k * kk) + np.array((214, 160, 92)) * k * kk, 0, 255).astype(np.uint8)


def build_terrace(img, porch=None, seed=20261217):
    rng = random.Random(seed)
    a = np.array(img.convert("RGBA"))
    grade_wall(a)
    if porch is not None:                                         # the porch's oak cap, so the two oak tops match
        a[CAP_Y[0]:CAP_Y[1], FRAME:308] = porch[CAP_Y[0]:CAP_Y[1], FRAME:308]
    grade_capstone(a, 276, 296)
    out = np.array(widen_shell(Image.fromarray(a, "RGBA"), 10))
    paint_flags_irregular(out, rng, 32, 320, TERRACE_FLOOR_Y[0], TERRACE_FLOOR_Y[1])
    add_soft_puddles(out, rng, [(236, 120, 24, 6), (110, 214, 28, 7), (290, 190, 14, 5), (60, 120, 16, 5)])
    Q.add_grime(out, rng, floor_y=TERRACE_FLOOR_Y, x_range=(36, 316), wet_from=240, moss=False)
    Q.add_floor_fog(out, rng, 32, 320, 200, TERRACE_FLOOR_Y[1])
    assert out.shape == (320, 352, 4), out.shape
    return Image.fromarray(out, "RGBA")


# ---------------------------------------------------------------------------------------------------- culvert
CULVERT_FLOOR = (64, 308)
CHAN_HW = 13                                         # water half-height (px); the stone lip adds CHAN_LIP more
CHAN_LIP = 4
CROSS_X = (124, 152)                                 # the worn gap in the lip where the walk from the S door crosses
STONES = ((131, 9), (138, 0), (145, -9))             # (x, y offset from the channel centre line)
WALL_X = (32, 320)                                   # the floor's x range; the side walls lie either side


def cy_at(x):
    """Channel centre line (px) on the widened sheet: straight, a gentle 7 px rise at x 190-235, back at 262-307."""
    return 172.0 - 7 * _smooth((x - 190) / 45.0) + 7 * _smooth((x - 262) / 45.0)


def widen_culvert(a):
    """320 -> 352: column 7 (x 224-256) is copied in before column 8 (the walls and frame continue; the floor and
    channel are repainted whole afterwards)."""
    out = np.zeros((a.shape[0], 352, 4), np.uint8)
    out[:, :256] = a[:, :256]
    out[:, 256:288] = a[:, 224:256]
    out[:, 288:] = a[:, 256:]
    return out


def voronoi(rng, h, w, cw, ch, jit=0.36, warp=2.2):
    """Jittered-grid Voronoi cells over an h x w area, edges wobbled by a smooth noise warp. Returns the cell id map,
    d2 - d1 (small on the joints), and the site coordinates."""
    sites = [((gx + 0.5 + rng.uniform(-jit, jit)) * cw, (gy + 0.5 + rng.uniform(-jit, jit)) * ch)
             for gy in range(-1, h // ch + 2) for gx in range(-1, w // cw + 2)]
    S = np.array(sites)
    nx, ny = Q._noise(rng, h, w, 9, 6), Q._noise(rng, h, w, 9, 6)
    ids = np.zeros((h, w), int)
    gap = np.zeros((h, w))
    for y0 in range(0, h, 32):
        y1 = min(h, y0 + 32)
        yy, xx = np.mgrid[y0:y1, 0:w]
        px = xx + (nx[y0:y1] - 0.5) * 2 * warp
        py = yy + (ny[y0:y1] - 0.5) * 2 * warp
        d = np.sqrt((px[..., None] - S[:, 0]) ** 2 + (py[..., None] - S[:, 1]) ** 2)
        order = np.argsort(d, axis=-1)[..., :2]
        d1 = np.take_along_axis(d, order[..., :1], -1)[..., 0]
        d2 = np.take_along_axis(d, order[..., 1:2], -1)[..., 0]
        ids[y0:y1] = order[..., 0]
        gap[y0:y1] = d2 - d1
    return ids, gap, S


def paint_cave_floor(a, rng, x0, x1, y0, y1, base=(57, 72, 74)):
    """Wet cave rock and worn flagging: irregular slabs (Voronoi), darker joints, lit top-left edges, a tone and tint
    per slab, damp patches, hairline cracks, grit. Returns the joint mask (rect-local)."""
    h, w = y1 - y0, x1 - x0
    ids, gap, S = voronoi(rng, h, w, 40, 28)
    joint = gap < 1.15
    tones = np.array([rng.uniform(0.86, 1.1) for _ in range(len(S))])
    tints = np.array([(rng.randint(-3, 2), rng.randint(-2, 3), rng.randint(-2, 3)) for _ in range(len(S))])
    grit = Q._noise(rng, h, w, 3, 3)
    mott = Q._noise(rng, h, w, 14, 9)
    damp = Q._noise(rng, h, w, 40, 24)
    rgb = np.zeros((h, w, 3), float)
    b = np.array(base, float)
    for y in range(h):
        for x in range(w):
            i = ids[y, x]
            v = b * tones[i] + tints[i] + (grit[y, x] - 0.5) * 8 + (mott[y, x] - 0.5) * 14
            k = min(1.0, max(0.0, (0.46 - damp[y, x]) / 0.25))     # cooler, darker damp patches
            rgb[y, x] = v * (1 - 0.16 * k) + np.array((4, 10, 16)) * 0.5 * k
    up, left = np.zeros_like(joint), np.zeros_like(joint)
    up[1:] = joint[:-1]
    left[:, 1:] = joint[:, :-1]
    down, right = np.zeros_like(joint), np.zeros_like(joint)
    down[:-1] = joint[1:]
    right[:, :-1] = joint[:, 1:]
    rgb[up & ~joint] += 9
    rgb[left & ~joint] += 5
    rgb[down & ~joint] -= 9
    rgb[right & ~joint] -= 6
    for _ in range(max(10, w // 18)):                              # hairline cracks inside slabs
        fx, fy = rng.uniform(4, w - 5), rng.uniform(4, h - 5)
        th = rng.uniform(0, math.tau)
        for _s in range(rng.randint(8, 26)):
            x, y = int(fx), int(fy)
            if 0 <= x < w and 0 <= y < h and not joint[y, x]:
                rgb[y, x] *= 0.68
            th += rng.gauss(0, 0.5)
            fx, fy = fx + math.cos(th) * 1.1, fy + math.sin(th) * 1.1
    for _ in range(w * h // 700):                                  # a few pebbles with a shadow pixel
        cx, cy = rng.randint(2, w - 4), rng.randint(2, h - 4)
        rgb[cy, cx:cx + 2] *= rng.uniform(1.08, 1.24)
        rgb[cy + 1, cx:cx + 2] *= 0.62
    for y, x in np.argwhere(joint):
        rgb[y, x] = JOINT * 1.45
    a[y0:y1, x0:x1, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    a[y0:y1, x0:x1, 3] = 255
    return joint


def blot(a, y, x, colour, k):
    if 0 <= y < a.shape[0] and 0 <= x < a.shape[1]:
        a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + np.array(colour, float) * k, 0, 255)


def wet_and_salt(a, rng, y0, y1):
    """Damp sheen and darker, cooler rock towards the channel (with sparse cold highlights), and salt staining in
    pale blotches."""
    cold = np.array((8, 22, 34), float)
    for x in range(WALL_X[0], WALL_X[1]):
        cy = cy_at(x)
        for y in range(y0, y1):
            d = abs(y - cy) - CHAN_HW - CHAN_LIP
            if 0 < d < 46:
                k = 0.26 * (1 - d / 46.0) ** 1.4
                a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + cold * k, 0, 255)
                if d < 26 and Q.B8[y % 8, x % 8] > 0.94 and rng.random() < 0.5:
                    a[y, x, :3] = np.clip(a[y, x, :3] * 0.6 + np.array(Q.WET) * 0.4, 0, 255)
    n = Q._noise(rng, y1 - y0, WALL_X[1] - WALL_X[0], 20, 12)
    for y in range(y0, y1):
        for x in range(WALL_X[0], WALL_X[1]):
            v = n[y - y0, x - WALL_X[0]]
            if v > 0.68:
                k = min(0.16, (v - 0.68) * 0.9) * (0.5 + 0.5 * Q.B8[y % 8, x % 8])
                a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + np.array((150, 168, 164)) * k, 0, 255)


def paint_channel(a, rng):
    """The stone-lined brine gutter. Water is dark in the middle and shallow and lighter at the edges, with the bed's
    stones faintly seen, ripple dashes and east-pointing chevrons for the flow; dressed stone lips either side (cut
    away at the crossing, where flat stones and two landing slabs lead over); cold highlights."""
    x0, x1 = WALL_X
    W = x1 - x0
    bed_ids, bed_gap, bed_S = voronoi(rng, 2 * (CHAN_HW + 1) + 8, W, 11, 8, 0.3, 1.2)
    tone = [rng.uniform(0.78, 1.25) for _ in range(len(bed_S))]
    deep, shallow = np.array((10, 27, 37), float), np.array((58, 96, 104), float)
    lip_col = np.array((94, 112, 112), float)
    for x in range(x0, x1):
        cy = int(round(cy_at(x)))
        gap = CROSS_X[0] <= x < CROSS_X[1]
        for y in range(cy - CHAN_HW - CHAN_LIP, cy + CHAN_HW + CHAN_LIP + 1):
            d = y - cy
            ad = abs(d)
            if ad <= CHAN_HW:                                      # the water
                t = ad / CHAN_HW
                depth = max(0.0, 1.0 - t ** 1.6)
                col = deep * depth + shallow * (1 - depth)
                by, bx = y - (cy - CHAN_HW - 4), x - x0
                if 0 <= by < bed_ids.shape[0]:
                    vis = 0.16 + 0.6 * (1 - depth)
                    col = col + (tone[bed_ids[by, bx]] - 1.0) * 46 * vis
                    if bed_gap[by, bx] < 1.4:
                        col = col * (1 - 0.35 * vis)
                if d < 0 and ad >= CHAN_HW - 2:                    # the visible inner face of the north wall
                    col = col * 0.62
                a[y, x, :3] = np.clip(col, 0, 255)
            elif not gap:                                          # the dressed stone lip
                top = d < 0
                row = ad - CHAN_HW - 1                             # 0 .. LIP-1, from the water outwards
                off = 0 if top else 7
                col = lip_col * (0.94 + 0.1 * Q.B8[y % 8, x % 8])
                if (x + off) % 17 == 0 or (x + off + 6) % 29 == 0:    # block joints
                    col = col * 0.55
                if row == CHAN_LIP - 1:                            # the outer edge, shadowed
                    col = col * 0.6
                elif (top and row == CHAN_LIP - 2) or (not top and row == 0):
                    col = col * 1.16                               # the lit edge
                a[y, x, :3] = np.clip(col, 0, 255)
            elif ad <= CHAN_HW + 1:                                # the worn gap: a dark wet edge to the shallows
                a[y, x, :3] = np.clip(a[y, x, :3] * 0.8, 0, 255)
    for lane in range(-CHAN_HW + 2, CHAN_HW - 1, 3):               # ripples: flow dashes, brighter near the middle
        x = x0 + rng.randint(0, 14)
        while x < x1 - 8:
            ln = rng.randint(4, 11)
            for xx in range(x, min(x + ln, x1)):
                yy = int(round(cy_at(xx))) + lane
                k = 0.5 * (1 - abs(lane) / (CHAN_HW + 1.0)) + 0.12
                blot(a, yy, xx, (126, 168, 178), k * (0.5 if xx - x >= ln - 2 else 1.0))
            x += ln + rng.randint(5, 20)
    for _ in range(13):                                            # chevrons pointing east, the way the water goes
        x = rng.randint(x0 + 10, x1 - 12)
        yy = int(round(cy_at(x))) + rng.randint(-6, 6)
        for i in range(3):
            blot(a, yy - i, x - i, (140, 184, 194), 0.55)
            blot(a, yy + i, x - i, (140, 184, 194), 0.55)
    for _ in range(22):                                            # cold sparkle
        x = rng.randint(x0 + 4, x1 - 6)
        y = int(round(cy_at(x))) + rng.randint(-CHAN_HW + 2, CHAN_HW - 2)
        blot(a, y, x, (176, 214, 222), 0.7)
    # the crossing: three flat stones on the walk from the S door to the grille, with a worn landing slab each side
    for (sx, so) in STONES:
        draw_stone(a, rng, sx, cy_at(sx) + so)
    landing(a, rng, 135, int(cy_at(135)) + CHAN_HW + 5, 26, 9)
    landing(a, rng, 146, int(cy_at(146)) - CHAN_HW - 5, 26, 9)
    for (sx, so) in STONES:                                        # a ripple wake east of each stone
        for dy in (-2, 0, 2):
            for xx in range(sx + 8, sx + 8 + rng.randint(5, 9)):
                blot(a, int(round(cy_at(xx) + so + dy)), xx, (126, 168, 178), 0.42)


def draw_stone(a, rng, cx, cy, rx=6.5, ry=4.0):
    """A flat stepping stone (lit top-left, shaded bottom-right, a cold wet rim, a short shadow on the water)."""
    cy = int(round(cy))
    for y in range(cy - 6, cy + 7):
        for x in range(int(cx - 9), int(cx + 10)):
            u, v = (x - cx) / rx, (y - cy) / ry
            r = math.sqrt(u * u + v * v)
            if r <= 1.0 + (rng.random() - 0.5) * 0.1:
                col = np.array((78, 92, 90), float) * (1.14 - 0.1 * (u + v)) + (rng.random() - 0.5) * 8
                if r > 0.8:
                    col = col * (1.18 if (u + v) < 0 else 0.62)
                a[y, x, :3] = np.clip(col, 0, 255)
            elif r <= 1.28:                                        # wet rim
                blot(a, y, x, (140, 184, 194), 0.34)
            elif r <= 1.6 and y > cy and x >= cx - 4:              # short shadow on the water
                blot(a, y, x, (4, 12, 18), 0.4)
    for _ in range(3):                                             # a crack or a lichen speck
        x, y = int(cx) + rng.randint(-4, 3), cy + rng.randint(-2, 2)
        a[y, x, :3] = (a[y, x, :3] * 0.68).astype(np.uint8)


def landing(a, rng, cx, cy, w, h):
    """A flat worn slab, a landing at the water's edge: lit top and left, shaded bottom and right, chipped corners."""
    for y in range(cy - h // 2, cy + h // 2 + 1):
        for x in range(cx - w // 2, cx + w // 2 + 1):
            ex, ey = abs(x - cx) - w // 2, abs(y - cy) - h // 2
            if abs(ex) <= 1 and abs(ey) <= 1 and rng.random() < 0.7:
                continue                                           # chipped corner
            col = np.array((84, 97, 96), float) + (rng.random() - 0.5) * 8
            if y == cy - h // 2 or x == cx - w // 2:
                col = col * 1.18
            elif y == cy + h // 2 or x == cx + w // 2:
                col = col * 0.58
            a[y, x, :3] = np.clip(col, 0, 255)
    for _ in range(6):                                             # wet pits and a hairline crack
        blot(a, cy + rng.randint(-2, 2), cx + rng.randint(-w // 2, w // 2), (20, 30, 34), 0.5)


def paint_arch(a, rng, side, cy, half, bars):
    """An arched stone mouth set in a side wall. The side walls are seen edge-on, with 'up' running outwards, so the
    opening is a D that rounds off towards the frame: a ring of voussoir stones, a black throat, and (outfall) rusty
    iron bars running along x with a lit top edge. side: +1 east, -1 west."""
    base = 320 if side > 0 else 31                                 # the floor-level edge of the wall
    depth = 14 if bars else 9
    ring = 3
    for dy in range(-half - ring, half + ring + 1):
        for k in range(0, depth + ring + 2):
            x = base + side * k
            ext = depth * math.sqrt(max(0.0, 1 - (dy / (half + 0.5)) ** 2)) if abs(dy) <= half else -1
            outer = (depth + ring) * math.sqrt(max(0.0, 1 - (dy / (half + ring + 0.5)) ** 2))
            if abs(dy) <= half and k <= ext:                       # the throat
                f = 1 - k / (depth + 1.0)
                col = np.array((4, 11, 17), float) + np.array((10, 24, 32), float) * f * (0.5 if abs(dy) < half - 2 else 1.0)
                a[cy + dy, x, :3] = col
            elif k <= outer:                                       # stone ring with voussoir joints
                ang = math.atan2(dy, k + 0.01)
                col = np.array((98, 114, 112), float) * (0.9 + 0.2 * Q.B8[(cy + dy) % 8, x % 8])
                if int(round(ang / 0.42)) != int(round((ang + 0.02) / 0.42)):
                    col = col * 0.55
                if k >= outer - 1:
                    col = col * 0.7
                a[cy + dy, x, :3] = np.clip(col, 0, 255)
    if bars:
        for dy in range(-half + 3, half - 2, 4):
            ext = int(depth * math.sqrt(max(0.0, 1 - (dy / (half + 0.5)) ** 2)))
            for k in range(0, ext):
                x = base + side * k
                a[cy + dy, x, :3] = (108, 80, 60) if k % 5 == 2 else (78, 62, 52)
                a[cy + dy - 1, x, :3] = np.clip(a[cy + dy - 1, x, :3] * 0.7, 0, 255)
        for dy in range(-half + 1, half):                          # a cross-bar near the floor edge
            a[cy + dy, base + side * 2, :3] = (74, 54, 42)


def paint_back_wall(a, rng):
    """Dressed stone coping along the top of the wall, a shadow below it, darker crevices and damp streaks on the
    rock face, and crevice darkening on both side walls."""
    W = a.shape[1]
    x = FRAME
    blocks = []
    while x < W - FRAME:                                           # coping: one course of dressed blocks, y 12-22
        wd = rng.randint(17, 31)
        blocks.append((x, min(x + wd, W - FRAME)))
        x += wd
    for (bx0, bx1) in blocks:
        tone = rng.uniform(0.92, 1.1)
        for y in range(12, 23):
            for xx in range(bx0, bx1):
                col = np.array((98, 120, 119), float) * tone + (Q.B8[y % 8, xx % 8] - 0.5) * 8
                if y == 12:
                    col = col * 1.22
                elif y == 13:
                    col = col * 1.08
                elif y >= 21:
                    col = col * 0.7
                if xx == bx0:
                    col = col * 0.5
                a[y, xx, :3] = np.clip(col, 0, 255)
                a[y, xx, 3] = 255
    for xx in range(FRAME, W - FRAME):                             # the shadow the coping throws
        for y, k in ((23, 0.5), (24, 0.4), (25, 0.3), (26, 0.2), (27, 0.12)):
            a[y, xx, :3] = np.clip(a[y, xx, :3] * (1 - k), 0, 255)
    h = 308 - 24
    n = Q._noise(rng, h, W, 8, 7)
    for y in range(28, 63):                                        # crevice patches
        for xx in range(32, 320):
            if n[y - 24, xx] < 0.33:
                a[y, xx, :3] = np.clip(a[y, xx, :3] * 0.8, 0, 255)
    for _ in range(11):                                            # dark crevice lines, jagged and mostly vertical
        fx, fy = rng.randint(40, 312), 26
        for _s in range(rng.randint(10, 34)):
            if 24 <= fy < 62:
                a[fy, fx, :3] = np.clip(a[fy, fx, :3] * 0.55, 0, 255)
            fy += 1
            fx += rng.choice((-1, 0, 0, 1))
    for xs in [rng.randint(40, 312) for _ in range(5)]:           # damp streaks below the coping, fading downwards
        ln = rng.randint(14, 34)
        for i in range(ln):
            k = 0.34 * (1 - i / ln)
            y = 24 + i
            for dx in (0, 1):
                if y < 62:
                    a[y, xs + dx, :3] = np.clip(a[y, xs + dx, :3] * (1 - k) + np.array((6, 16, 22)) * k, 0, 255)
        if 24 + ln < 62 and rng.random() < 0.6:                    # a salt bloom where the streak ends
            blot(a, 24 + ln, xs, (150, 168, 164), 0.3)
            blot(a, 24 + ln, xs + 1, (150, 168, 164), 0.2)
    for xs in (range(FRAME, 32), range(320, W - FRAME)):           # side walls: crevice darkening
        for y in range(40, 308):
            for xx in xs:
                if n[min(y - 24, h - 1), xx] < 0.3:
                    a[y, xx, :3] = np.clip(a[y, xx, :3] * 0.82, 0, 255)


def weed_and_barnacles(a, rng):
    """Weed and barnacles on the lips and the wet rock close to the water."""
    for _ in range(16):                                            # weed tufts
        x = rng.randint(WALL_X[0] + 6, WALL_X[1] - 14)
        if CROSS_X[0] - 6 < x < CROSS_X[1] + 6:
            continue
        side = rng.choice((-1, 1))
        y = int(cy_at(x) + side * (CHAN_HW + CHAN_LIP + rng.randint(0, 3)))
        for _k in range(rng.randint(4, 9)):
            blot(a, y + rng.randint(-2, 2), x + rng.randint(-3, 3), rng.choice(Q.MOSS), 0.85)
    for _ in range(26):                                            # barnacles: a pale dot with a dark one beneath
        x = rng.randint(WALL_X[0] + 6, WALL_X[1] - 14)
        side = rng.choice((-1, 1))
        y = int(cy_at(x) + side * (CHAN_HW + 1 + rng.randint(0, CHAN_LIP + 5)))
        blot(a, y, x, (168, 176, 168), 0.8)
        blot(a, y + 1, x, (8, 14, 18), 0.6)


def build_culvert(img, seed=20261218):
    rng = random.Random(seed)
    a = np.array(img.convert("RGBA"))
    out = widen_culvert(a)
    y0, y1 = CULVERT_FLOOR
    paint_back_wall(out, rng)
    paint_cave_floor(out, rng, WALL_X[0], WALL_X[1], y0, y1)
    wet_and_salt(out, rng, y0, y1)
    paint_channel(out, rng)
    weed_and_barnacles(out, rng)
    paint_arch(out, rng, +1, int(round(cy_at(WALL_X[1] - 1))), 12, bars=True)       # the outfall (east)
    paint_arch(out, rng, -1, int(round(cy_at(WALL_X[0]))), 9, bars=False)            # the inlet (west)
    hh, ww = y1 - y0, WALL_X[1] - WALL_X[0]                        # low fog dithered over the rock either side
    fog = Q._noise(rng, hh, ww, 48, 10)
    for x in range(WALL_X[0], WALL_X[1]):
        cy = cy_at(x)
        for y in range(y0, y1):
            d = abs(y - cy)
            if CHAN_HW + CHAN_LIP < d < 40:
                dens = fog[y - y0, x - WALL_X[0]] * (1 - (d - CHAN_HW - CHAN_LIP) / 30.0)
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
