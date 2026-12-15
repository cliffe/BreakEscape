#!/usr/bin/env python3
"""A4 quay and porch shells: stitch, colour-match, dither the seam, add grime, open the join, widen. All by script.

  python3 tools/eh_art/make_quay_porch_shells.py [--out-dir <dir>]

Sources (tools/eh_art/a4_sources, the edit_image outputs, 320x320 each): quay_w_g1.png and quay_e_g1.png (the two
halves of the old 640 px quay sheet) and porch_g1.png. No generation, no resizing; every random choice comes from
one seeded random.Random per sheet, so a run always gives the same files.

Quay (640 -> 672 x 320):
  0. (v2) the floor, kerb and water are repainted whole by script on the widened sheet (paint_flags, add_puddles,
     paint_kerb, paint_water, add_floor_fog): large worn flagstones, wet puddles, kerb stones with two iron rings,
     deep water with fog and no boats. Steps 1-3b below now only matter for the back wall.
  1. the east half is colour-matched to the west half band by band (oak cap, wall, cobbles): per-channel mean and a
     std scaled to the west half's, so the two generated halves read as one quay;
  2. the seam (x 240-400) is an ordered-dither mix of the two halves, not a blend, so it reads as texture;
  3. grime: a wet dark band along the kerb, scattered stains, salt streaks under the back wall, moss at the kerb,
     a soft vignette (all dark and low contrast; fog and the grade come in stage B);
  3b. water: the old checker is repainted (flat gradient, sparse dashes, wet line, hull rings; edit_quay_water);
  4. widen_shell(sheet, 20): one more floor column before the east wall (make_lodge_shell.py);
  5. the open join: quay x 0-352, y 0-64 is made fully transparent, so the porch rows y 256-320 beneath show through
     (outdoor-rooms.js removes the wall tiles there; the quay owns the overlap and paints nothing in it).
Porch (320 -> 352 x 320):
  1. the generated sheet is graded to the quay's slate (channel mean and std of the cobbles);
  2. the pale band at y 64-95 (it read as a lit step) is replaced by flagstones copied from y 128-159;
  3. an oak wall-top cap row copied from the quay's, grime as above on the flags;
  4. the bottom wall is gone: rows y 288-319 repeat rows y 224-255 (same stagger), so the porch floor and its side
     walls run on down into the quay's overlap rows;
  4b. join_corner: below the quay's top rim the east frame rim (x 340-352) becomes the quay's wall column, so the
     porch's east wall ends at the quay's back-wall base line;
  5. widen_shell(sheet, 10).
The 12 px outer frame is never edited, except where the join or the porch bottom opens it.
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

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a4_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")
FRAME = 12
MOSS = [(59, 84, 63), (71, 90, 79), (79, 107, 80)]
BANDS = ((12, 24), (24, 62), (62, 244))          # oak cap, back wall, cobbles (water 244+ is left alone)


def bayer(n=8):
    m = np.array([[0]])
    while m.shape[0] < n:
        m = np.block([[4 * m, 4 * m + 2], [4 * m + 3, 4 * m + 1]])
    return (m + 0.5) / (n * n)


B8 = bayer(8)


def _stats(a, y0, y1, x0, x1):
    r = a[y0:y1, x0:x1, :3].reshape(-1, 3)
    return r.mean(0), r.std(0)


def match_bands(east, west, x_e=(0, 280), x_w=(70, 316), std_cap=1.0):
    """Colour-match `east` to `west`, band by band (the frame and the water are left alone)."""
    out = east.astype(float).copy()
    for y0, y1 in BANDS:
        mu_e, sd_e = _stats(out, y0, y1, *x_e)
        mu_w, sd_w = _stats(west.astype(float), y0, y1, *x_w)
        k = np.where(sd_e > 0.5, np.minimum(sd_w / np.maximum(sd_e, 0.5), 1.0), 1.0)
        for x0, x1 in ((0, 308),):
            seg = out[y0:y1, x0:x1, :3]
            out[y0:y1, x0:x1, :3] = np.clip((seg - mu_e) * k + mu_w, 0, 255)
    return out.astype(np.uint8)


def stitch_quay(w, e, seam=320, zone=80):
    """640 px sheet: west half | colour-matched east half, with an ordered-dither mix over seam +- zone."""
    e = match_bands(e, w)
    out = np.zeros((320, 640, 4), np.uint8)
    out[:, :320], out[:, 320:] = w, e
    for x in range(seam - zone, seam + zone):
        p = (x - (seam - zone) + 0.5) / (2 * zone)               # 0 = all west, 1 = all east
        wx = w[:, min(x, 319)]
        ex = e[:, max(x - 320, 0)]
        thr = B8[np.arange(320) % 8, x % 8]
        pick_e = np.where(np.arange(320) < 244, thr < p, x >= seam)   # the water and its boats keep a hard seam
        out[:, x] = np.where(pick_e[:, None], ex, wx)
    return out


def _blend(a, y, x, colour, k, w, h):
    if FRAME <= y < h - FRAME and FRAME <= x < w - FRAME:
        a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k) + np.array(colour) * k, 0, 255)


def add_grime(a, rng, floor_y=(64, 244), x_range=(36, None), wet_from=212, moss=True):
    """Dark, low-contrast weathering on the cobbles or flags of `a` (H x W x 4, in place)."""
    h, w = a.shape[:2]
    x0, x1 = x_range[0], (x_range[1] or w - 36)
    for y in range(wet_from, floor_y[1]):                         # a wet dark band towards the water
        k = 0.06 + 0.14 * (y - wet_from) / max(floor_y[1] - wet_from, 1)
        a[y, x0:x1, :3] = np.clip(a[y, x0:x1, :3] * (1 - k) + np.array((14, 22, 28)) * k, 0, 255)
    for _ in range((x1 - x0) // 9):                               # stains
        cx, cy = rng.randint(x0, x1), rng.randint(floor_y[0] + 4, floor_y[1] - 6)
        rx, ry = rng.randint(3, 10), rng.randint(2, 5)
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                if ((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2 <= 1 and rng.random() < 0.55:
                    _blend(a, y, x, (22, 30, 34), 0.18, w, h)
    for _ in range((x1 - x0) // 16):                              # salt streaks under the back wall
        sx, sy, ln = rng.randint(x0, x1), floor_y[0] + rng.randint(0, 8), rng.randint(4, 12)
        for y in range(sy, sy + ln):
            _blend(a, y, sx, (170, 185, 185), 0.14, w, h)
    if moss:                                                      # moss on the lowest course by the kerb
        for _ in range((x1 - x0) // 14):
            cx, cy = rng.randint(x0, x1), rng.randint(floor_y[1] - 9, floor_y[1] - 2)
            for _ in range(rng.randint(3, 9)):
                _blend(a, cy + rng.randint(-1, 1), cx + rng.randint(-3, 3), rng.choice(MOSS), 0.7, w, h)
    for y in range(FRAME, h - FRAME):                             # soft vignette: corners up to 14 % darker
        for x in list(range(FRAME, FRAME + 40)) + list(range(w - FRAME - 40, w - FRAME)):
            dx = min(x - FRAME, w - FRAME - 1 - x) / 40
            dy = min(y - FRAME, h - FRAME - 1 - y) / 60
            k = 0.14 * max(0.0, 1 - dx) * max(0.0, 1 - min(dy, 1))
            if k > 0.004:
                a[y, x, :3] = np.clip(a[y, x, :3] * (1 - k), 0, 255)


WATER_Y = (247, 307)       # inclusive rows of the black water under the kerb (frame from y 308)
WATER_X = (32, 607)


def _noise(rng, h, w, cw=18, ch=7):
    """Smooth value noise in [0, 1] (bilinear over a seeded grid; no scipy)."""
    gh, gw = h // ch + 3, w // cw + 3
    g = np.array([[rng.random() for _ in range(gw)] for _ in range(gh)])
    ys, xs = np.arange(h) / ch, np.arange(w) / cw
    iy, ix = ys.astype(int), xs.astype(int)
    ty, tx = (ys - iy)[:, None], (xs - ix)[None, :]
    ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
    a, b = g[iy][:, ix], g[iy][:, ix + 1]
    c, d = g[iy + 1][:, ix], g[iy + 1][:, ix + 1]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def edit_quay_water(a, rng):
    """Repaint the water (the old art is a regular two-tone checker, which read as a tile pattern): a flat base with
    a slow gradient (darker towards the south and in patches), about 60 sparse pale dashes, a pale wet line under the
    kerb with a dark undercut, and a dark halo with a faint pale ripple ring round every hull. Hulls are untouched."""
    y0, y1 = WATER_Y
    x0, x1 = WATER_X
    sub = a[y0:y1 + 1, x0:x1 + 1, :3].astype(int)
    water = (sub[..., 2] >= sub[..., 0]) & (sub.max(-1) < 70)          # hulls are brown (red above blue)
    hh, ww = water.shape
    # distance of every pixel to a hull (square-ish rings from repeated dilation)
    near = np.full(water.shape, 99)
    hull = ~water
    cur = hull.copy()
    for k in range(0, 6):
        near[cur & (near == 99)] = k
        nxt = cur.copy()
        nxt[1:] |= cur[:-1]; nxt[:-1] |= cur[1:]; nxt[:, 1:] |= cur[:, :-1]; nxt[:, :-1] |= cur[:, 1:]
        cur = nxt
    noise = _noise(rng, hh, ww)
    shallow, deep = np.array([21, 34, 45]), np.array([9, 17, 26])
    ty = np.linspace(0.05, 0.75, hh)[:, None] + (noise - 0.5) * 0.30
    q = np.clip(np.round(ty * 6) / 6, 0, 1)[..., None]
    base = shallow * (1 - q) + deep * q
    out = sub.astype(float)
    out[water] = base[water]
    ring = water & (near == 4)
    halo = water & np.isin(near, (1, 2))
    out[halo] *= 0.6
    keep = np.array([rng.random() < 0.55 for _ in range(int(ring.sum()))])
    ring_idx = np.argwhere(ring)
    for (yy, xx), k in zip(ring_idx, keep):
        if k:
            out[yy, xx] = out[yy, xx] * 0.6 + np.array([62, 98, 116]) * 0.4
    out[0:1][water[0:1]] = np.array([62, 98, 116])                       # the pale wet line under the kerb
    out[1:3][water[1:3]] *= 0.55                                          # and its dark undercut
    for _ in range(60):
        for _try in range(30):
            yy, xx, ln = rng.randint(6, hh - 4), rng.randint(2, ww - 12), rng.randint(3, 9)
            if water[yy, xx:xx + ln].all() and (near[yy, xx:xx + ln] > 4).all():
                dim = 1 - 0.45 * float(ty[yy, 0])
                out[yy, xx:xx + ln] = np.array([58, 94, 114]) * dim
                break
    a[y0:y1 + 1, x0:x1 + 1, :3] = np.clip(out, 0, 255).astype(np.uint8)


SLATE = (56, 67, 74)          # base flag colour, a little darker than the generated slate
JOINT = (17, 24, 29)
WET = (62, 98, 116)           # the cold highlight used for wet lines, dashes and sheen


def _walk(rng, n, amp=2, p=0.2):
    """Integer random walk of length n clamped to +-amp (joint wobble)."""
    v, out = 0, []
    for _ in range(n):
        if rng.random() < p:
            v = max(-amp, min(amp, v + rng.choice((-1, 1))))
        out.append(v)
    return out


def paint_flags(a, rng, x0, x1, y0, y1, base=SLATE, course=(15, 25), width=(26, 58), moss_p=0.14):
    """Repaint a floor rect with large worn flagstones: irregular courses and stone widths, wobbling 1-2 px joints,
    a tone and a tint per stone, grit and wear noise, a lit top-left and shaded bottom-right edge on each stone,
    hairline cracks, and moss and weed in the joints. Returns the joint mask (rect-local). Pure numpy/random."""
    h, w = y1 - y0, x1 - x0
    bounds = [0]
    while bounds[-1] < h:
        bounds.append(bounds[-1] + rng.randint(*course))
        if h - bounds[-1] < 12:
            bounds[-1] = h
    bounds[-1] = h
    ncourse = len(bounds) - 1
    wy = _walk(rng, w, 1, 0.12)
    cheight = [1 if rng.random() < 0.75 else 2 for _ in range(ncourse)]
    cuts, offs = [], []
    for c in range(ncourse):
        xs, x = [], -rng.randint(0, 44)
        while x < w:
            x += rng.randint(*width)
            xs.append(x)
        cuts.append(xs)
        offs.append([_walk(rng, bounds[c + 1] - bounds[c] + 4, 2, 0.18) for _ in xs])
    tone = [[rng.uniform(0.90, 1.08) for _ in range(len(cuts[c]) + 1)] for c in range(ncourse)]
    tint = [[(rng.randint(-2, 2), rng.randint(-1, 2), rng.randint(-1, 3)) for _ in range(len(cuts[c]) + 1)] for c in range(ncourse)]
    joint = np.zeros((h, w), bool)
    sid = np.zeros((h, w), int)
    cid = np.zeros((h, w), int)
    for y in range(h):
        for x in range(w):
            yy = y + wy[x]
            c = max(0, min(ncourse - 1, next((k for k in range(ncourse) if yy < bounds[k + 1]), ncourse - 1)))
            rel = yy - bounds[c]
            j = 0 <= rel < cheight[c] and c > 0 or (y < 1)
            s = len(cuts[c])
            for k, cx in enumerate(cuts[c]):
                o = offs[c][k][min(max(y - bounds[c], 0), len(offs[c][k]) - 1)]
                if x < cx + o:
                    s = k
                    break
                if x == cx + o or (x == cx + o + 1 and k % 3 == 0):
                    s = k
                    j = j or (k % 4 != 1 or x == cx + o)
                    break
            joint[y, x] = j
            sid[y, x], cid[y, x] = s, c
    grit = _noise(rng, h, w, 3, 3)
    wear = _noise(rng, h, w, 26, 13)
    rgb = np.zeros((h, w, 3), float)
    b = np.array(base, float)
    for y in range(h):
        for x in range(w):
            c, s = cid[y, x], sid[y, x]
            t = tone[c][min(s, len(tone[c]) - 1)]
            tn = tint[c][min(s, len(tint[c]) - 1)]
            rgb[y, x] = b * t + np.array(tn) + (grit[y, x] - 0.5) * 9 + (wear[y, x] - 0.5) * 14
    up, left = np.zeros_like(joint), np.zeros_like(joint)
    up[1:] = joint[:-1]
    left[:, 1:] = joint[:, :-1]
    down, right = np.zeros_like(joint), np.zeros_like(joint)
    down[:-1] = joint[1:]
    right[:, :-1] = joint[:, 1:]
    rgb[up & ~joint] += 9
    rgb[left & ~joint] += 5
    rgb[down & ~joint] -= 10
    rgb[right & ~joint] -= 6
    for _ in range(max(4, w // 55)):                               # hairline cracks
        x, y = rng.randint(4, w - 5), rng.randint(3, h - 5)
        dx = rng.choice((-1, 1))
        for _s in range(rng.randint(8, 22)):
            if 0 <= x < w and 0 <= y < h and not joint[y, x]:
                rgb[y, x] *= 0.62
            y += rng.choice((0, 1, 1)) if rng.random() < 0.7 else 0
            x += dx if rng.random() < 0.8 else 0
    for y, x in np.argwhere(joint):                               # grout, moss and weed
        rgb[y, x] = JOINT
        if rng.random() < moss_p:
            rgb[y, x] = rng.choice(MOSS)
            if rng.random() < 0.18 and y > 0:                       # a tuft growing out of the joint
                rgb[y - 1, x] = rng.choice(MOSS)
    for _ in range(max(3, w // 70)):                              # moss clumps on stone near joints
        cx, cy = rng.randint(2, w - 3), rng.randint(2, h - 3)
        for _k in range(rng.randint(5, 14)):
            xx, yy = cx + rng.randint(-3, 3), cy + rng.randint(-2, 2)
            if 0 <= xx < w and 0 <= yy < h:
                rgb[yy, xx] = rgb[yy, xx] * 0.4 + np.array(rng.choice(MOSS)) * 0.6
    a[y0:y1, x0:x1, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    a[y0:y1, x0:x1, 3] = 255
    return joint


def add_puddles(a, rng, spots, ymax_pad=3):
    """Wet puddles: an irregular dark glossy blob (the stone shows through a little), a darker rim, a wet halo on the
    stone around it, and a few cold sheen dashes. spots: (cx, cy, rx, ry)."""
    h, w = a.shape[:2]
    nz = _noise(rng, h, w, 6, 4)
    for cx, cy, rx, ry in spots:
        mask = np.zeros((h, w), bool)
        for y in range(max(cy - ry - 3, 0), min(cy + ry + 4, h)):
            for x in range(max(cx - rx - 3, 0), min(cx + rx + 4, w)):
                d = ((x - cx) / (rx + .5)) ** 2 + ((y - cy) / (ry + .5)) ** 2
                if d < 1 + (nz[y, x] - 0.5) * 0.7:
                    mask[y, x] = True
        ed = mask.copy()
        ed[1:] &= mask[:-1]; ed[:-1] &= mask[1:]; ed[:, 1:] &= mask[:, :-1]; ed[:, :-1] &= mask[:, 1:]
        rim = mask & ~ed
        halo = np.zeros_like(mask)
        halo[1:] |= mask[:-1]; halo[:-1] |= mask[1:]; halo[:, 1:] |= mask[:, :-1]; halo[:, :-1] |= mask[:, 1:]
        halo &= ~mask
        for y, x in np.argwhere(halo):
            a[y, x, :3] = (a[y, x, :3] * 0.72).astype(np.uint8)
        ys = np.argwhere(mask)[:, 0]
        y_lo, y_hi = ys.min(), ys.max()
        for y, x in np.argwhere(mask):
            k = (y - y_lo) / max(y_hi - y_lo, 1)
            col = np.array((30, 47, 60)) * (1 - k) + np.array((16, 27, 37)) * k
            a[y, x, :3] = np.clip(col * 0.6 + a[y, x, :3] * 0.4 * 0.6, 0, 255).astype(np.uint8)
        for y, x in np.argwhere(rim):
            a[y, x, :3] = (np.array((10, 17, 24)) * 0.8 + a[y, x, :3] * 0.2).astype(np.uint8)
        inside = np.argwhere(ed)
        for _ in range(max(2, rx // 6)):                           # sheen dashes in the upper half of the puddle
            if not len(inside):
                break
            y, x = inside[rng.randrange(len(inside))]
            for xx in range(x, x + rng.randint(3, 7)):
                if 0 <= xx < w and ed[y, xx] and y < cy + 1:
                    a[y, xx, :3] = WET


def paint_kerb(a, rng, x0, x1, y0=240, rings=(170, 470)):
    """Kerb stones along the water: lit top face y0..y0+2, a shadow line, a worn front face (3 rows), vertical joints
    every 34-62 px, chips, moss in the joints, and iron mooring rings set in the top face."""
    top, shade, face = (88, 95, 93), (38, 44, 47), (66, 73, 74)
    x = x0 - rng.randint(0, 20)
    cuts = []
    while x < x1:
        x += rng.randint(34, 62)
        cuts.append(x)
    ti = 0
    for xx in range(x0, x1):
        while ti < len(cuts) - 1 and xx > cuts[ti]:
            ti += 1
        t = 1 + 0.07 * (((ti * 7919) % 11) / 11 - 0.5) * 2
        n = (rng.random() - 0.5) * 7
        for r in range(3):
            a[y0 + r, xx, :3] = np.clip(np.array(top) * t * (1 - 0.06 * r) + n, 0, 255)
        a[y0 + 3, xx, :3] = shade
        for r in range(4, 7):
            a[y0 + r, xx, :3] = np.clip(np.array(face) * t * (1 - 0.1 * (r - 4)) + n, 0, 255)
    for cx in cuts:
        for y in range(y0, y0 + 7):
            if x0 <= cx < x1:
                a[y, cx, :3] = JOINT if rng.random() > 0.2 else MOSS[0]
                if cx + 1 < x1:
                    a[y, cx + 1, :3] = np.clip(a[y, cx + 1, :3].astype(int) + 10, 0, 255)
    for _ in range((x1 - x0) // 40):                               # chips and a darker worn lip
        cx = rng.randint(x0, x1 - 4)
        for k in range(rng.randint(2, 5)):
            a[y0 + rng.randint(0, 2), cx + k, :3] = (50, 57, 58)
    for cx in rings:
        cy = y0 - 3
        for y in range(cy - 5, cy + 5):                            # iron plate, ring and bolts, seen from above
            for xx in range(cx - 8, cx + 9):
                if abs(xx - cx) <= 7 and abs(y - cy) <= 4 and (abs(xx - cx) == 7 or abs(y - cy) == 4):
                    a[y, xx, :3] = (30, 29, 30)                    # plate edge
                elif abs(xx - cx) < 7 and abs(y - cy) < 4:
                    a[y, xx, :3] = (58, 56, 53)                    # plate
                d = ((xx - cx) / 5.0) ** 2 + ((y - cy) / 3.0) ** 2
                if 0.5 < d <= 1.0:
                    a[y, xx, :3] = (112, 106, 96) if (y < cy and xx < cx) else (14, 13, 14)   # ring, lit top-left
                elif 0.25 < d <= 0.5 and y < cy:
                    a[y, xx, :3] = (96, 62, 42)                    # rust catching the light
        for bx in (cx - 6, cx + 6):
            a[cy, bx, :3] = (88, 86, 82)
    a[y0 + 7, x0:x1, :3] = (50, 80, 96)                            # wet line under the kerb (was y 247)


def paint_water(a, rng, x0=32, x1=640, y0=248, y1=308):
    """Repaint the whole water band with depth: a dark undercut below the kerb, a cool shallow-to-deep gradient
    (quantised, noise-broken), a darkened far edge, sparse pale dashes, a few brighter cold highlights, and fog
    wisps lifting off the surface (dithered, so they read as pixel texture)."""
    hh, ww = y1 - y0, x1 - x0
    noise = _noise(rng, hh, ww, 30, 8)
    shallow, deep = np.array([22, 36, 47]), np.array([7, 13, 20])
    ty = np.linspace(0.0, 1.0, hh)[:, None] ** 0.8 + (noise - 0.5) * 0.30
    q = np.clip(np.round(ty * 6) / 6, 0, 1)[..., None]
    out = shallow * (1 - q) + deep * q
    out[:2] = (10, 17, 23)                                         # dark undercut
    out[2:4] *= 0.8
    out[-6:] *= 0.75                                               # the far edge is darker
    for _ in range(70):                                            # sparse pale dashes, dimmer with depth
        yy, xx, ln = rng.randint(5, hh - 5), rng.randint(2, ww - 12), rng.randint(3, 9)
        out[yy, xx:xx + ln] = np.array([58, 94, 114]) * (1 - 0.5 * yy / hh)
    for _ in range(22):                                            # cold highlights
        yy, xx, ln = rng.randint(6, hh - 8), rng.randint(2, ww - 8), rng.randint(2, 5)
        out[yy, xx:xx + ln] = (104, 146, 166)
        if rng.random() < 0.5:
            out[yy + 1, xx + 1:xx + ln] = (62, 98, 116)
    fog = _noise(rng, hh, ww, 70, 9)
    prof = np.exp(-(((np.arange(hh) - 14) / 11.0) ** 2))[:, None] * 0.7 + np.exp(-(((np.arange(hh) - 46) / 10.0) ** 2))[:, None] * 0.5
    dens = fog * prof
    thr = B8[np.arange(hh)[:, None] % 8, (np.arange(ww)[None, :] + x0) % 8]
    on = dens > (0.30 + 0.35 * thr)
    out[on] = out[on] * 0.72 + np.array([92, 118, 132]) * 0.28
    a[y0:y1, x0:x1, :3] = np.clip(out, 0, 255).astype(np.uint8)
    a[y0:y1, x0:x1, 3] = 255


def add_floor_fog(a, rng, x0, x1, y0, y1):
    """A faint dithered fog low on the quay floor, where the cold air comes off the water."""
    hh, ww = y1 - y0, x1 - x0
    fog = _noise(rng, hh, ww, 60, 8)
    prof = np.linspace(0.0, 1.0, hh)[:, None] ** 2
    thr = B8[np.arange(hh)[:, None] % 8, (np.arange(ww)[None, :] + x0) % 8]
    on = fog * prof > (0.28 + 0.4 * thr)
    seg = a[y0:y1, x0:x1, :3].astype(float)
    seg[on] = seg[on] * 0.86 + np.array([92, 118, 132]) * 0.14
    a[y0:y1, x0:x1, :3] = seg.astype(np.uint8)


def build_quay(w_img, e_img, seed=20261215):
    rng = random.Random(seed)
    a = stitch_quay(np.array(w_img.convert("RGBA")), np.array(e_img.convert("RGBA")))
    wide = np.array(widen_shell(Image.fromarray(a, "RGBA"), 20))
    # the back wall keeps the stitched art; the floor, kerb and water are repainted whole on the widened sheet
    paint_flags(wide, rng, 32, 640, 64, 240)
    add_puddles(wide, rng, [(95, 128, 22, 6), (212, 198, 28, 7), (331, 112, 18, 5), (420, 170, 30, 8),
                            (520, 216, 24, 6), (585, 96, 20, 6), (290, 222, 16, 4)])
    add_grime(wide, rng, floor_y=(64, 240), x_range=(36, 636), wet_from=206, moss=False)
    paint_kerb(wide, rng, 32, 640)
    paint_water(wide, rng)
    add_floor_fog(wide, rng, 32, 640, 196, 240)
    wide[0:64, 0:352, :] = 0                                      # the open join: nothing painted over the porch
    assert wide.shape == (320, 672, 4), wide.shape
    return Image.fromarray(wide, "RGBA")


def grade_to(src, ref, y0=110, y1=300, sx=(40, 300), rx=(70, 300), ref_y=(70, 230)):
    s = src.astype(float)
    mu_s, sd_s = _stats(s, y0, y1, *sx)
    mu_r, sd_r = _stats(ref.astype(float), ref_y[0], ref_y[1], *rx)
    k = np.minimum(sd_r / np.maximum(sd_s, 0.5), 1.0) * 1.0
    out = s.copy()
    out[FRAME:-FRAME, FRAME:-FRAME, :3] = np.clip((s[FRAME:-FRAME, FRAME:-FRAME, :3] - mu_s) * k + mu_r, 0, 255)
    return out.astype(np.uint8)


def join_corner(porch, quay):
    """The porch's east wall column (x 340-352, the pale frame rim) runs down beside the quay's back wall. Below the
    quay's own top rim (porch y 268, quay y 12) the rim is replaced by the quay's wall column (oak cap, face, base
    line), so the porch's east wall ends at the quay's back-wall base line, a building corner meeting the quay wall,
    not a pale stripe running on into the floor."""
    w, h = porch.shape[1], porch.shape[0]
    qy0, py0 = 12, 256 + 12
    porch[py0:h, w - 12:w] = quay[qy0:64, 352:364]
    return porch


def build_porch(porch_img, quay_w_img, seed=20261216, quay_img=None):
    rng = random.Random(seed)
    qw = np.array(quay_w_img.convert("RGBA"))
    a = grade_to(np.array(porch_img.convert("RGBA")), qw)
    a[12:24, 12:308] = qw[12:24, 12:308]                          # the quay's oak wall-top cap
    a[24:62, 40:280, :3] = (a[24:62, 40:280, :3].astype(float) * 0.82).astype(np.uint8)
    a[288:320] = a[224:256]                                       # the bottom wall is gone: the floor runs on
    out = np.array(widen_shell(Image.fromarray(a, "RGBA"), 10))
    joint = paint_flags(out, rng, 32, 320, 64, 320, base=(54, 64, 71), moss_p=0.18)
    sub = out[64:320, 32:320, :3].astype(float)                   # a worn path along the door lane: smoother, paler
    path = np.zeros(sub.shape[:2], bool)
    path[:, 4:68] = True
    sub[path & ~joint] = sub[path & ~joint] * 1.06 + 3
    out[64:320, 32:320, :3] = np.clip(sub, 0, 255).astype(np.uint8)
    add_puddles(out, rng, [(222, 150, 26, 7), (130, 262, 22, 6), (262, 232, 16, 5)])
    add_grime(out, rng, floor_y=(96, 288), x_range=(36, 316), wet_from=250, moss=False)
    if quay_img is not None:
        join_corner(out, np.array(quay_img.convert("RGBA")))
    assert out.shape == (320, 352, 4), out.shape
    return Image.fromarray(out, "RGBA")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    ld = lambda n: Image.open(os.path.join(a.src, n)).convert("RGBA")
    quay = build_quay(ld("quay_w_g1.png"), ld("quay_e_g1.png"))
    porch = build_porch(ld("porch_g1.png"), ld("quay_w_g1.png"), quay_img=quay)
    os.makedirs(a.out_dir, exist_ok=True)
    quay.save(os.path.join(a.out_dir, "room_eh_lodge_quay.png"))
    porch.save(os.path.join(a.out_dir, "room_eh_lodge_porch.png"))
    print("wrote room_eh_lodge_quay.png", quay.size, "room_eh_lodge_porch.png", porch.size)


if __name__ == "__main__":
    sys.exit(main())
