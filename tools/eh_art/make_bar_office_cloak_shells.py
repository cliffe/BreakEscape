#!/usr/bin/env python3
"""A9 bar, office and cloakroom shells by script, from the edit_image outputs in tools/eh_art/a9_sources.

  python3 tools/eh_art/make_bar_office_cloak_shells.py [--out-dir <dir>]

Seeded, no resizing. Bar and office end 352 x 320, the cloakroom 352 x 192 (widen_shell, 10 -> 11). The functions
of make_foyer_hall_shells (warm_back_wall, floor_edge) are reused: a dark neutral wall reads as the floor line.
Bar: warm oak boards pulled a little darker to sit beside the hall. Office: the generated floor is very dark, so it is
lifted a little and warmed; the rug is kept. Cloakroom: the green-grey plaster is kept (it is the damp), tinted only
as far as the line check needs.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_lodge_shell import widen_shell  # noqa: E402
from make_foyer_hall_shells import _scale, warm_back_wall, floor_edge, FLOOR  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SRC = os.path.join(HERE, "a9_sources")
OUT_DIR = os.path.join(ROOT, "public", "break_escape", "assets", "tiles", "rooms")

SPECS = {
    # name: (source, height, floor multiplier)
    "bar": ("bar_g1.png", 320, (0.82, 0.78, 0.76)),
    "office": ("office_g1.png", 320, (1.28, 1.2, 1.15)),
    "cloakroom": ("cloak_g1.png", 192, (0.9, 0.92, 0.95)),
}


def floor_box(h):
    return (32, 65, 288, h - 12)


RUG_DY = 32   # office: the generated rug lay under the desk (x 113-205, y 74-122); it moves down to y 106-154 so the desk top (y 64-104) does not half-cover it
RUG_DX = -16   # and 16 px west, so the side table (x 196-228) stands clear of its east end instead of clipping it


def move_rug(a, dy=RUG_DY, dx=RUG_DX):
    """Shift the red rug down by `dy` px (whole pixels, no resizing). The vacated floor is filled from the plain boards
    at x 211-285 on the same rows (cyclic, 75 px), so the plank rows line up."""
    rgb = a[:, :, :3].astype(int)
    m = np.zeros(rgb.shape[:2], bool)
    m[70:127, 109:210] = (rgb[70:127, 109:210, 0] - rgb[70:127, 109:210, 1]) > 20
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3
    block = a[y0:y1, x0:x1].copy()
    out = a.copy()
    for y in range(y0, y1):
        for x in range(x0, x1):
            out[y, x] = a[y, 211 + (x - x0) % 75]
    out[y0 + dy:y1 + dy, x0 + dx:x1 + dx] = block
    return out


SMUDGE_BOX = (93, 72, 320, 120)     # cloakroom: x0, y0, x1, y1 (end exclusive); the grate (x 36-92) stays outside it
SMUDGE_SHIFT = 56                   # whole plank bands (8 px each) are copied from 56 px lower, so every seam row lines up


def clean_smudge(a):
    """Fix 2 minor 4: the PixelLab edit left a grey-green translucent wash over the cloakroom floor (about x 90-320,
    y 72-113). The floor is 8 px plank bands with seams staggered band to band, and the haze cannot be told from a seam
    by colour, so the six hazed bands (y 72-119) are replaced by the six clean bands 56 px lower (y 128-175), copied
    as a contiguous run so the stagger stays. Pure pixel copy, same size, the grate (x 36-92) untouched."""
    out = a.copy()
    x0, y0, x1, y1 = SMUDGE_BOX
    out[y0:y1, x0:x1] = a[y0 + SMUDGE_SHIFT:y1 + SMUDGE_SHIFT, x0:x1]
    return out


def build(name):
    src, h, mul = SPECS[name]
    img = Image.open(os.path.join(SRC, src)).convert("RGBA")
    assert img.size == (320, h), img.size
    a = _scale(np.array(img), floor_box(h), mul)
    if name == "office":
        a = move_rug(a)
    a = warm_back_wall(a)
    a = floor_edge(a)
    out = widen_shell(Image.fromarray(a, "RGBA"), 10)
    assert out.size == (352, h)
    if name == "cloakroom":
        out = Image.fromarray(clean_smudge(np.array(out)), "RGBA")
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    for name in SPECS:
        out = build(name)
        # fix 2 (B1): the A9 bar is the twin-only type room_eh_lodge_taproom; room_eh_lodge_bar stays the real lodge's
        path = os.path.join(a.out_dir, f"room_eh_lodge_{'taproom' if name == 'bar' else name}.png")
        out.save(path)
        print("wrote", path, out.size)


if __name__ == "__main__":
    sys.exit(main())
