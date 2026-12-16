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


def build(name):
    src, h, mul = SPECS[name]
    img = Image.open(os.path.join(SRC, src)).convert("RGBA")
    assert img.size == (320, h), img.size
    a = _scale(np.array(img), floor_box(h), mul)
    a = warm_back_wall(a)
    a = floor_edge(a)
    out = widen_shell(Image.fromarray(a, "RGBA"), 10)
    assert out.size == (352, h)
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OUT_DIR)
    a = ap.parse_args(argv)
    for name in SPECS:
        out = build(name)
        path = os.path.join(a.out_dir, f"room_eh_lodge_{name}.png")
        out.save(path)
        print("wrote", path, out.size)


if __name__ == "__main__":
    sys.exit(main())
