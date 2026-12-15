#!/usr/bin/env python3
"""A6 vestry and library shells by script, from the edit_image outputs (320x320) in tools/eh_art/a6_sources.

  python3 tools/eh_art/make_vestry_library_shells.py [--out-dir <dir>]

Seeded, no resizing, so a run always gives the same files. Both sheets end 352 x 320 (widen_shell, 10 -> 11).
Vestry (vestry_g1.png): floor (inside the wall frame) lifted so props read against it, plus seeded candle-soot and
  damp blotches on the flags and a few pale chips on the plank joints; walls and oak cap kept from the generation.
Library (library_g1.png): the generated floor is bright orange for a night room, so the floor and side walls are
  darkened and warmed (back wall left alone), and the oval rug is recoloured a deep faded green with its gold edge.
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
SRC = os.path.join(HERE, "a6_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")

FRAME = 12
FLOOR = (30, 64, 290, 292)       # x0, y0, x1, y1 of the walkable floor in the 320 source


def _floor_slice(a):
    x0, y0, x1, y1 = FLOOR
    return a[y0:y1, x0:x1]


def lift_vestry(a, rng, k=1.22):
    """Brighten the floor and add soot and damp blotches. `a` is an HxWx4 uint8 array of the 320 source."""
    out = a.copy()
    x0, y0, x1, y1 = FLOOR
    seg = out[y0:y1, x0:x1, :3].astype(float)
    seg = np.clip(seg * k + np.array((3, 1, 0)), 0, 255)
    out[y0:y1, x0:x1, :3] = seg.astype(np.uint8)
    for _ in range(26):                                   # soot and damp, soft dithered blotches
        cx, cy = rng.randrange(x0 + 8, x1 - 8), rng.randrange(y0 + 30, y1 - 8)
        rx, ry = rng.randrange(5, 14), rng.randrange(3, 8)
        dark = rng.random() < 0.6
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d < 1 and rng.random() > d * 0.9 and (x + y) % 2 == 0:
                    if x0 <= x < x1 and y0 <= y < y1:
                        c = out[y, x, :3].astype(int)
                        out[y, x, :3] = np.clip(c * (0.78 if dark else 1.10) + ((0, 1, 2) if dark else (3, 2, 0)), 0, 255)
    return out


def fix_back_wall(a):
    """Make the back wall read to scripts/room_gen/room_geometry.floor_top: that check takes any dark, near-neutral
    pixel for the floor line, so tarred-brown wall (chroma < 36) above it and a dark grey flag row below it hide
    the real line. The dark brown wall pixels get a redder, still dark tarred tone (chroma >= 40), rows 62-63 become
    the near-black neutral line, and row 64 gets a candle-warm edge so the floor starts at y 64."""
    out = a.copy()
    px = out[:, :, :3].astype(int)
    lum = (299 * px[:, :, 0] + 587 * px[:, :, 1] + 114 * px[:, :, 2]) // 1000
    chroma = px.max(-1) - px.min(-1)
    sel = np.zeros(lum.shape, bool)
    sel[:62, 24:296] = True
    sel &= (lum < 100) & (chroma < 40) & (chroma >= 6)
    shift = np.zeros_like(px)
    shift[:, :, 0], shift[:, :, 2] = 22, -12
    px = np.where(sel[:, :, None], np.clip(px + shift, 0, 255), px)
    px[62:64, 24:296] = (30, 28, 26)
    px[64, 30:290] = np.clip(px[64, 30:290] * 0.4 + np.array((72, 46, 26)), 0, 255)
    out[:, :, :3] = px.astype(np.uint8)
    return out


def grade_library(a, rng, k=0.64):
    """Darken and warm the floor and side walls; recolour the oval rug deep green."""
    out = a.copy()
    h, w = out.shape[:2]
    body = out[:, :, :3].astype(float)
    mask = np.zeros((h, w), bool)
    mask[62:h - 12, FRAME:w - FRAME] = True               # floor and side walls (not the back wall rows < 62)
    mask[:, FRAME + 12:w - FRAME - 12] |= False
    body[mask] = np.clip(body[mask] * k + np.array((4, 1, -2)), 0, 255)
    # side wall strips below the back wall: a touch darker still
    for xs in (slice(FRAME, 30), slice(w - 30, w - FRAME)):
        body[62:h - 12, xs] *= 0.86
    out[:, :, :3] = np.clip(body, 0, 255).astype(np.uint8)
    # rug: pixels inside the ellipse whose colour is not warm wood (low red-green spread, not gold)
    cx, cy, rx, ry = 140, 222, 62, 30
    yy, xx = np.mgrid[0:h, 0:w]
    inside = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 < 1.0
    px = out[:, :, :3].astype(int)
    lum = px.mean(-1)
    olive = inside & (abs(px[:, :, 0] - px[:, :, 1]) < 26) & (lum < 120)
    n = rng.random()
    deep = np.stack([lum * 0.45, lum * 0.95 + 4, lum * 0.62], -1)
    px[olive] = np.clip(deep[olive], 0, 255).astype(int)
    out[:, :, :3] = px.astype(np.uint8)
    return out


def widen_at(img, at, src):
    """Widen by 32 px by inserting a copy of columns [src, src+32) at x = at (crop and paste, never resized). The vestry
    uses it so its stone flank vignette keeps one set of edges: a plain widen_shell copy of the last floor column
    repeats the vignette as a visible stripe pair."""
    img = img.convert("RGBA")
    w, h = img.size
    out = Image.new("RGBA", (w + 32, h), (0, 0, 0, 0))
    out.paste(img.crop((0, 0, at, h)), (0, 0))
    out.paste(img.crop((src, 0, src + 32, h)), (at, 0))
    out.paste(img.crop((at, 0, w, h)), (at + 32, h * 0))
    assert out.size == (w + 32, h)
    return out


VESTRY_INSERT = (240, 208)       # insert at x 240 a copy of x 208-240 (plain planks, clear of the runner at x 187-207)


def build(name, seed):
    img = Image.open(os.path.join(SRC, name + "_g1.png")).convert("RGBA")
    assert img.size == (320, 320), img.size
    a = np.array(img)
    rng = random.Random(seed)
    a = fix_back_wall(lift_vestry(a, rng)) if name == "vestry" else grade_library(a, rng)
    im = Image.fromarray(a, "RGBA")
    out = widen_at(im, *VESTRY_INSERT) if name == "vestry" else widen_shell(im, 10)
    assert out.size == (352, 320)
    return out


CATALOGUE_SRC = os.path.join(ROOT, "public", "break_escape", "assets", "tables", "smalldesk1.png")
OBJECTS_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "objects")
RAMP = ((22, 14, 10), (74, 46, 30), (126, 82, 52), (176, 126, 84))    # dark oak, by luma (same size, no resizing)


def catalogue_desk(src=CATALOGUE_SRC):
    """The catalogue PC desk (old catalogue sprite smalldesk1, 50x41) is bright salmon: recolour it to the library's
    dark oak by mapping each pixel's luma onto a four-step brown ramp. Alpha and every pixel position are kept."""
    im = Image.open(src).convert("RGBA")
    a = np.array(im)
    lum = (299 * a[:, :, 0].astype(int) + 587 * a[:, :, 1].astype(int) + 114 * a[:, :, 2].astype(int)) // 1000
    opaque = a[:, :, 3] > 0
    lo, hi = lum[opaque].min(), lum[opaque].max()
    t = np.clip((lum - lo) / max(1, hi - lo), 0, 1) * 3.0
    i = np.minimum(t.astype(int), 2)
    f = (t - i)[:, :, None]
    ramp = np.array(RAMP, float)
    rgb = ramp[i] * (1 - f) + ramp[i + 1] * f
    out = a.copy()
    out[:, :, :3] = np.where(opaque[:, :, None], rgb, a[:, :, :3]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OUT_DIR)
    ap.add_argument("--src", default=None)
    a = ap.parse_args(argv)
    global SRC
    if a.src:
        SRC = a.src
    for name, seed in (("vestry", 20261221), ("library", 20261222)):
        out = build(name, seed)
        path = os.path.join(a.out_dir, f"room_eh_lodge_{name}.png")
        out.save(path)
        print("wrote", path, out.size)
    desk = catalogue_desk()
    path = os.path.join(OBJECTS_DIR if a.out_dir == OUT_DIR else a.out_dir, "eh_lodge_catalogue_desk.png")
    desk.save(path)
    print("wrote", path, desk.size)


if __name__ == "__main__":
    sys.exit(main())
