#!/usr/bin/env python3
"""A6 vestry and library shells by script, from the edit_image outputs (320x320) in tools/eh_art/a6_sources.

  python3 tools/eh_art/make_vestry_library_shells.py [--out-dir <dir>]

Seeded, no resizing, so a run always gives the same files. Both sheets end 352 x 320 (widen_shell, 10 -> 11).
Vestry (vestry_g1.png): the generated floor (a wood patch inside a ragged stone rim) is repainted by script as ONE
  surface, dark oak planks running cleanly to every wall base (paint_vestry_floor, seeded; the runner is kept), and the
  back wall is pulled from red to tarred dark brown (tar_back_wall). The 2x pew and the writing desk are scripted too
  (make_pew, writing_desk): 0 generations.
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


FLOOR_X = (32, 320)              # the vestry floor in the 352 wide sheet: x 32-319 (wall bases to wall bases)
FLOOR_Y = (65, 308)              # y 65-307 (row 64 is the back wall's warm edge)
RUNNER = (187, 123, 208, 257)    # x0, y0, x1, y1 of the red runner and its gold edges (kept from the generation)
PLANK_H = 8                      # one board row: 7 px of board and a 1 px seam
PLANK_BASE = (82, 60, 43)        # dark oak, a step lighter than the pews so they read against it
SEAM = (46, 33, 24)


def paint_vestry_floor(a, rng):
    """Repaint the vestry floor as one surface: dark oak boards in rows of 8 px with staggered butt joints, running to
    the wall bases on all sides (the generation had a wood patch with a ragged stone rim: it read as a stain). `a` is
    the HxWx4 uint8 array of the 352 wide sheet. Seeded and deterministic; the runner rect is copied back untouched."""
    out = a.copy()
    runner = a[RUNNER[1]:RUNNER[3], RUNNER[0]:RUNNER[2]].copy()
    x0, x1 = FLOOR_X
    y0, y1 = FLOOR_Y
    base = np.array(PLANK_BASE, float)
    for row, y in enumerate(range(y0, y1, PLANK_H)):
        x = x0 - rng.randrange(0, 60)                    # each row starts mid-board: the joints stagger
        while x < x1:
            length = rng.randrange(56, 118)
            tone = rng.randint(-7, 7)
            tint = np.array((tone, tone * 0.75, tone * 0.5))
            for yy in range(y, min(y + PLANK_H, y1)):
                seam = (yy - y) == PLANK_H - 1
                for xx in range(max(x, x0), min(x + length, x1)):
                    if seam:
                        c = np.array(SEAM, float)
                    elif xx == x or xx == x + length - 1:
                        c = np.array(SEAM, float)         # butt joint
                    else:
                        c = base + tint
                    out[yy, xx, :3] = np.clip(c, 0, 255).astype(np.uint8)
            for _ in range(rng.randrange(2, 5)):          # grain: short dark and light 1 px streaks along the board
                gy = min(y + rng.randrange(1, PLANK_H - 1), y1 - 1)
                gx = x + rng.randrange(2, max(3, length - 14))
                gl = rng.randrange(6, 16)
                dim = rng.random() < 0.65
                for xx in range(gx, min(gx + gl, x + length - 1, x1)):
                    if xx >= x0:
                        c = out[gy, xx, :3].astype(float) * (0.86 if dim else 1.10)
                        out[gy, xx, :3] = np.clip(c, 0, 255).astype(np.uint8)
            x += length
    # one soft shadow where floor meets wall: darker for 3 px under the back wall, 2 px at the side walls and the south edge
    for i, k in enumerate((0.72, 0.84, 0.93)):
        out[y0 + i, x0:x1, :3] = (out[y0 + i, x0:x1, :3] * k).astype(np.uint8)
    for i, k in enumerate((0.8, 0.9)):
        out[y0:y1, x0 + i, :3] = (out[y0:y1, x0 + i, :3] * k).astype(np.uint8)
        out[y0:y1, x1 - 1 - i, :3] = (out[y0:y1, x1 - 1 - i, :3] * k).astype(np.uint8)
        out[y1 - 1 - i, x0:x1, :3] = (out[y1 - 1 - i, x0:x1, :3] * k).astype(np.uint8)
    out[RUNNER[1]:RUNNER[3], RUNNER[0]:RUNNER[2]] = runner
    return out


WALL_DARK, WALL_LIGHT = (54, 34, 17), (86, 60, 38)    # tarred dark wood: brown, not red; chroma stays >= 37 (see below)


def fix_back_wall(a):
    """Tar the back wall and make it read to scripts/room_gen/room_geometry.floor_top. The generation's wall is red
    (chroma about 55). Every wall pixel (rows 12-61, x 24-295, luma under 130) is mapped by its luma onto a dark
    brown ramp, WALL_DARK to WALL_LIGHT, whose chroma is 37 or more: floor_top takes any dark pixel with chroma under
    36 for the floor line, so a greyer tar would hide the real line. Rows 62-63 become the near-black neutral line and
    row 64 a warm edge, so the floor starts at y 64."""
    out = a.copy()
    px = out[:, :, :3].astype(int)
    lum = (299 * px[:, :, 0] + 587 * px[:, :, 1] + 114 * px[:, :, 2]) // 1000
    sel = np.zeros(lum.shape, bool)
    sel[12:62, 24:296] = True
    sel &= lum < 130
    lo, hi = np.percentile(lum[sel], 2), np.percentile(lum[sel], 98)
    t = np.clip((lum - lo) / max(1.0, hi - lo), 0, 1)[:, :, None]
    ramp = np.array(WALL_DARK, float) * (1 - t) + np.array(WALL_LIGHT, float) * t
    px = np.where(sel[:, :, None], ramp.astype(int), px)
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
    if name == "vestry":
        wide = np.array(widen_at(Image.fromarray(fix_back_wall(a), "RGBA"), *VESTRY_INSERT))
        out = Image.fromarray(paint_vestry_floor(wide, rng), "RGBA")
    else:
        out = widen_shell(Image.fromarray(grade_library(a, rng), "RGBA"), 10)
    assert out.size == (352, 320)
    return out


CATALOGUE_SRC = os.path.join(ROOT, "public", "break_escape", "assets", "tables", "smalldesk1.png")
WRITING_SRC = os.path.join(ROOT, "public", "break_escape", "assets", "objects", "lodge_writing_desk1.png")
OBJECTS_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "objects")
RAMP = ((22, 14, 10), (74, 46, 30), (126, 82, 52), (176, 126, 84))    # dark oak, by luma (same size, no resizing)


def recolour_oak(src):
    """Recolour a bright desk sprite to the lodge's dark oak by mapping each pixel's luma onto a four-step brown ramp.
    Alpha, size and every pixel position are kept."""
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


def catalogue_desk(src=CATALOGUE_SRC):
    """The library catalogue PC desk (old sprite smalldesk1, 50x41, bright salmon) in dark oak."""
    return recolour_oak(src)


def writing_desk(src=WRITING_SRC):
    """The vestry writing desk (old sprite lodge_writing_desk1, 44x28, bright pine) in dark oak, same footprint."""
    return recolour_oak(src)


PEW_W, PEW_H = 45, 28
PEW = {"line": (13, 8, 5), "seat": (68, 48, 33), "grain": (55, 38, 26), "lit": (96, 68, 45), "rail": (78, 55, 37),
       "back": (42, 28, 19), "seam": (28, 18, 12), "end": (36, 24, 16), "endlit": (64, 45, 30), "foot": (20, 13, 9)}


def make_pew(seed=20261223):
    """The vestry pew, top-down and square to the walls: a long, low bench 45 x 28 whose back rest runs along the SOUTH
    edge (so the pews face north to the candle stand). From the top: the seat boards with grain, the back rest's top
    rail, the back rest's outer face with a board seam, two end panels the full depth, and a foot shadow. Dark oak, a
    1 px near-black outline, no transparency inside. Seeded (the grain) and deterministic."""
    rng = random.Random(seed)
    c = PEW
    im = Image.new("RGBA", (PEW_W, PEW_H), (0, 0, 0, 0))
    px = im.load()

    def box(x0, y0, x1, y1, col):                  # inclusive corners
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px[x, y] = col + (255,)

    box(0, 0, PEW_W - 1, 25, c["line"])            # outline block, everything else is painted over it
    box(4, 1, 40, 11, c["seat"])                   # seat boards
    for gy in (4, 8):                              # two board seams along the seat
        box(4, gy, 40, gy, c["grain"])
    for _ in range(9):                             # grain streaks, 1 px lighter
        gy, gx, gl = rng.randrange(1, 12), rng.randrange(5, 34), rng.randrange(3, 8)
        if gy not in (4, 8):
            box(gx, gy, min(gx + gl, 39), gy, tuple(min(255, v + 10) for v in c["seat"]))
    box(4, 11, 40, 11, c["seam"])                  # shadow where the seat meets the back rest
    box(4, 12, 40, 13, c["lit"])                   # back rest top rail, catching the candlelight
    box(4, 14, 40, 14, c["rail"])
    box(4, 15, 40, 23, c["back"])                  # back rest outer face
    box(4, 19, 40, 19, c["seam"])                  # board seam across it
    for sx in (14, 26, 36):                        # slat gaps
        box(sx, 15, sx, 23, c["seam"])
    box(0, 0, 3, 24, c["end"])                     # end panels, full depth
    box(41, 0, 44, 24, c["end"])
    box(1, 1, 2, 24, c["endlit"])
    box(42, 1, 43, 24, c["endlit"])
    box(0, 0, 0, 24, c["line"])
    box(44, 0, 44, 24, c["line"])
    box(0, 24, 44, 24, c["line"])                  # outline under the back rest
    box(0, 25, 4, 27, c["foot"])                   # feet and the shadow between them
    box(40, 25, 44, 27, c["foot"])
    for x in range(5, 40):
        for y in (25, 26):
            px[x, y] = c["foot"] + (110,)
    return im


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
    objs = OBJECTS_DIR if a.out_dir == OUT_DIR else a.out_dir
    for fname, img in (("eh_lodge_catalogue_desk.png", catalogue_desk()), ("eh_lodge_writing_desk.png", writing_desk()),
                       ("eh_lodge_pew.png", make_pew())):
        path = os.path.join(objs, fname)
        img.save(path)
        print("wrote", path, img.size)


if __name__ == "__main__":
    sys.exit(main())
