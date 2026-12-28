#!/usr/bin/env python3
"""Grey metal version of the sd2 sloped side door, for industrial rooms (door style sd2_grey, used by m04).

A palette map over door_sd2_leaf.png and door_sd2_square.png: same sizes, frames and masks, no resizing and no AI
tools. The wood becomes dark blue steel and the inner frame ring light steel, so the door stands out from m04's grey
walls. The leaf's left jamb is column 1 (light steel) in every frame and, in the open frames, column 2 (mid steel),
which sits over the west room's skirting line. The sloped light edges are 3 px deep: a 1 px diagonal comes out dotted
when the game canvas is scaled to half size. The tan doorstep and jamb edge of the open frame
(tools/eh_art/add_sd2_doorstep.py) go back to the see-through tint that was there before it. An opaque colour that is
not in the map raises, so a changed source sheet cannot slip through half-converted.

  python3 scripts/make_grey_sd2_door.py [tiles_dir]
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TILES = os.path.normpath(os.path.join(HERE, '..', 'public', 'break_escape', 'assets', 'tiles'))
SHEETS = [('door_sd2_leaf.png', 'door_sd2_leaf_grey.png'), ('door_sd2_square.png', 'door_sd2_square_grey.png')]

SEE_THROUGH = (0, 0, 0, 77)
OUTLINE, HOLE_LINE = (16, 18, 26, 255), (10, 12, 18, 255)
LIGHT_STEEL = (162, 178, 200, 255)
MID_STEEL = (104, 120, 148, 255)
JAMB_COL = 1
SKIRT_COL = 2                                  # the west room's skirting line is at this column of the shared wall
SLOPE_COLS = 20                                # the leaf; x 20-31 is the level square block
COLOURS = {
    (10, 7, 5, 255): OUTLINE,
    (6, 4, 3, 255): HOLE_LINE,                 # edge line round the open hole
    (27, 18, 13, 255): LIGHT_STEEL,            # inner frame ring
    (28, 19, 14, 255): (22, 30, 48, 255),      # seams
    (70, 51, 37, 255): (36, 49, 75, 255),      # second step
    (92, 66, 49, 255): (50, 68, 100, 255),     # face
    SEE_THROUGH: SEE_THROUGH,
    # the doorstep and jamb edge: removed
    (210, 180, 140, 255): SEE_THROUGH,
    (182, 146, 108, 255): SEE_THROUGH,
    (158, 124, 90, 255): SEE_THROUGH,
    (222, 196, 158, 255): SEE_THROUGH,
}


def greyed(img):
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    for c in set(map(tuple, a[a[..., 3] > 0].tolist())):
        if c not in COLOURS:
            raise ValueError(f'colour {c} is not in the palette map')
        out[np.all(a == c, axis=-1)] = COLOURS[c]
    return Image.fromarray(out, 'RGBA')


def thicken_slopes(img):
    """Two more light steel pixels inward from the top and bottom light edges of every leaf column."""
    a = np.array(img)
    for x0 in range(0, a.shape[1], 32):
        for x in range(x0, x0 + SLOPE_COLS):
            ys = np.nonzero(np.all(a[:, x] == LIGHT_STEEL, axis=-1))[0]
            if len(ys):
                for y in (ys.min() + 1, ys.min() + 2, ys.max() - 1, ys.max() - 2):
                    if a[y, x, 3]:
                        a[y, x] = LIGHT_STEEL
    return Image.fromarray(a, 'RGBA')


def add_jamb(img):
    """Column JAMB_COL of every 32 px frame of the leaf sheet, outline pixels apart, in light steel."""
    a = np.array(img)
    for x in range(JAMB_COL, a.shape[1], 32):
        col = a[:, x]
        keep = (col[:, 3] == 0) | np.all(col == OUTLINE, axis=-1) | np.all(col == HOLE_LINE, axis=-1)
        col[~keep] = LIGHT_STEEL
    for x in range(SKIRT_COL, a.shape[1], 32):
        col = a[:, x]
        col[np.all(col == SEE_THROUGH, axis=-1)] = MID_STEEL
    return Image.fromarray(a, 'RGBA')


def build(tiles=TILES):
    for src, dst in SHEETS:
        out = greyed(Image.open(os.path.join(tiles, src)))
        if 'leaf' in src:
            out = add_jamb(thicken_slopes(out))
        out.save(os.path.join(tiles, dst))
        print('wrote', os.path.join(tiles, dst))


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else TILES)
