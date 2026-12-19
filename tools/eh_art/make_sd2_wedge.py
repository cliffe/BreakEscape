#!/usr/bin/env python3
"""Sloped door (sd2) open-leaf wedge, pick (c): a see-through gap with a dark tint and a darker edge line.

Frames 1-4 of door_sd2_leaf.png hold the open doorway as a near-black hole (6,4,3) inside the leaf's dark ring.
This turns the hole into black at TINT_ALPHA (30%), so the room behind shows through darkened, and keeps a 1 px
opaque near-black line on every hole pixel that touches a non-hole pixel, so the wedge outline still reads.
Every other pixel is unchanged, and every hole pixel stays non-transparent, so the alpha mask (and with it the
sd2 cut profile and the light twin's mask) does not move.

Idempotent: a pixel already tinted counts as hole. Run make_lodge_door_light.py afterwards to rebuild
door_sd2_leaf_light.png from the edited sheet.

    python3 tools/eh_art/make_sd2_wedge.py [--tiles DIR]
"""
import argparse
import os
import sys

from PIL import Image

TILES = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'break_escape', 'assets', 'tiles')
FW, FH = 32, 64
HOLE = (6, 4, 3, 255)        # the old opaque hole colour; the edge line keeps it
TINT = (0, 0, 0, 77)         # 30% black over whatever room lies behind
OPEN_FRAMES = (1, 2, 3, 4)


def is_hole(px):
    return px == HOLE or px == TINT


def wedge(im):
    """RGBA sheet -> new RGBA sheet with the hole of frames 1-4 tinted and edged."""
    out = im.copy()
    src = im.load()
    dst = out.load()
    for f in OPEN_FRAMES:
        x0 = f * FW
        for y in range(FH):
            for x in range(x0, x0 + FW):
                if not is_hole(src[x, y]):
                    continue
                edge = False
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if nx < x0 or nx >= x0 + FW or ny < 0 or ny >= FH or not is_hole(src[nx, ny]):
                        edge = True
                        break
                dst[x, y] = HOLE if edge else TINT
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tiles', default=TILES)
    args = ap.parse_args()
    p = os.path.join(args.tiles, 'door_sd2_leaf.png')
    im = Image.open(p).convert('RGBA')
    assert im.size == (5 * FW, FH), im.size
    wedge(im).save(p)
    print('wrote', p)


if __name__ == '__main__':
    sys.exit(main())
