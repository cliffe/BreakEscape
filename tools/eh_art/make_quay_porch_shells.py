#!/usr/bin/env python3
"""A4 quay and porch shells: stitch, colour-match, dither the seam, add grime, open the join, widen. All by script.

  python3 tools/eh_art/make_quay_porch_shells.py [--out-dir <dir>]

Sources (tools/eh_art/a4_sources, the edit_image outputs, 320x320 each): quay_w_g1.png and quay_e_g1.png (the two
halves of the old 640 px quay sheet) and porch_g1.png. No generation, no resizing; every random choice comes from
one seeded random.Random per sheet, so a run always gives the same files.

Quay (640 -> 672 x 320):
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


def build_quay(w_img, e_img, seed=20261215):
    rng = random.Random(seed)
    a = stitch_quay(np.array(w_img.convert("RGBA")), np.array(e_img.convert("RGBA")))
    add_grime(a, rng)
    edit_quay_water(a, rng)
    wide = np.array(widen_shell(Image.fromarray(a, "RGBA"), 20))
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


def build_porch(porch_img, quay_w_img, seed=20261216):
    rng = random.Random(seed)
    qw = np.array(quay_w_img.convert("RGBA"))
    a = grade_to(np.array(porch_img.convert("RGBA")), qw)
    a[64:96, 32:288] = a[128:160, 32:288]                         # the pale band becomes flagstones
    a[12:24, 12:308] = qw[12:24, 12:308]                          # the quay's oak wall-top cap
    a[24:62, 40:280, :3] = (a[24:62, 40:280, :3].astype(float) * 0.82).astype(np.uint8)
    add_grime(a, rng, floor_y=(96, 288), x_range=(36, 284), wet_from=250, moss=False)
    a[288:320] = a[224:256]                                       # the bottom wall is gone: the floor runs on
    out = np.array(widen_shell(Image.fromarray(a, "RGBA"), 10))
    assert out.shape == (320, 352, 4), out.shape
    return Image.fromarray(out, "RGBA")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC)
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    ld = lambda n: Image.open(os.path.join(a.src, n)).convert("RGBA")
    quay = build_quay(ld("quay_w_g1.png"), ld("quay_e_g1.png"))
    porch = build_porch(ld("porch_g1.png"), ld("quay_w_g1.png"))
    os.makedirs(a.out_dir, exist_ok=True)
    quay.save(os.path.join(a.out_dir, "room_eh_lodge_quay.png"))
    porch.save(os.path.join(a.out_dir, "room_eh_lodge_porch.png"))
    print("wrote room_eh_lodge_quay.png", quay.size, "room_eh_lodge_porch.png", porch.size)


if __name__ == "__main__":
    sys.exit(main())
