#!/usr/bin/env python3
"""A8 foyer and hall props, all by script (0 generations).

  python3 tools/eh_art/make_foyer_hall_props.py [--out-dir <dir>]

The four tables and the two coat racks are the old catalogue sprites recoloured to the lodge's dark oak with the A6
recolour_oak (same size and alpha, no resizing): porter desk 110x44, trestle table 96x68 (raffle), long table 100x40,
wide table 116x40 (AV), coat racks 16x36. The portrait is drawn: an oak frame round a dark oil canvas with a faceless,
shadowed sitter (no name plate, no face). Deterministic.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_vestry_library_shells import recolour_oak  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
OBJ = os.path.join(ROOT, "public", "break_escape", "assets", "objects")

RECOLOURS = {
    "eh_lodge_porter_desk": ("lodge_gb_porter_desk1", (110, 44)),
    "eh_lodge_trestle_table": ("lodge_gb_raffle_table1", (96, 68)),
    "eh_lodge_long_table": ("lodge_gb_long_table1", (100, 40)),
    "eh_lodge_wide_table": ("lodge_gb_wide_table1", (116, 40)),
    "eh_lodge_coat_rack": ("lodge_gb_coat1", (16, 36)),
    "eh_lodge_coat_rack_b": ("lodge_gb_coat2", (16, 36)),
}

PORTRAIT_W, PORTRAIT_H = 28, 34
P = {"line": (14, 9, 6), "frame": (74, 50, 32), "lit": (112, 80, 52), "inner": (30, 20, 14), "canvas": (26, 30, 30),
     "canvas2": (36, 42, 40), "coat": (14, 15, 17), "skin": (30, 26, 24)}


def make_portrait():
    """28x34 oil portrait, square to the wall: 3 px oak frame (lit top-left), a murky teal-black canvas, a head-and-
    shoulders sitter in near-black with no features at all. No plate, no text."""
    im = Image.new("RGBA", (PORTRAIT_W, PORTRAIT_H), (0, 0, 0, 0))
    px = im.load()

    def box(x0, y0, x1, y1, col):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px[x, y] = col + (255,)

    box(0, 0, 27, 33, P["line"])
    box(1, 1, 26, 32, P["frame"])
    box(1, 1, 26, 2, P["lit"])
    box(1, 1, 2, 32, P["lit"])
    box(3, 3, 24, 30, P["inner"])
    box(4, 4, 23, 29, P["canvas"])
    box(4, 4, 23, 13, P["canvas2"])                      # a faint lighter haze behind the head
    box(10, 9, 17, 17, P["skin"])                         # head: a dark oval, no face
    for x, y in ((10, 9), (17, 9), (10, 17), (17, 17)):
        px[x, y] = P["canvas2"] + (255,)
    box(6, 19, 21, 29, P["coat"])                         # shoulders
    box(11, 18, 16, 19, P["skin"])                        # neck
    box(8, 19, 19, 19, P["coat"])
    return im


def plain_porter_desk(img):
    """Remove the raised sign block and the small ledge items the old desk art painted (nothing on the desk may read
    as a note or a device): the ledge pixels are copied over from a plain column (x 36)."""
    im = img.copy()
    px = im.load()
    for x in range(42, 66):                       # the central block (rows 0-17) goes
        for y in range(0, 18):
            px[x, y] = (0, 0, 0, 0)
    for xs in (range(42, 66), range(66, 76), range(6, 16), range(100, 106)):    # ledge items: repaint from x 36
        for x in xs:
            for y in range(12, 18):
                px[x, y] = px[36, y]
    for x in range(42, 66):
        for y in range(12, 18):
            px[x, y] = px[36, y]
    return im


def darken(img, mul):
    """Scale the RGB of every opaque pixel (alpha and size kept): the old table tops recolour pale."""
    a = np.array(img).astype(float)
    a[:, :, :3] = np.clip(a[:, :, :3] * mul, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def build_all():
    out = {}
    for key, (src, size) in RECOLOURS.items():
        img = recolour_oak(os.path.join(OBJ, src + ".png"))
        assert img.size == size, (key, img.size)
        if key == "eh_lodge_porter_desk":
            img = plain_porter_desk(img)
        elif key.endswith("_table"):
            img = darken(img, 0.72)
        out[key] = img
    out["eh_lodge_portrait"] = make_portrait()
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OBJ)
    a = ap.parse_args(argv)
    for key, img in build_all().items():
        path = os.path.join(a.out_dir, key + ".png")
        img.save(path)
        print("wrote", path, img.size)


if __name__ == "__main__":
    sys.exit(main())
