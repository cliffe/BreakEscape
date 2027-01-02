#!/usr/bin/env python3
"""Build the grey duty chair (chair-duty-rotate1..8) from the executive chair's frames.

Same 38x64 canvas, silhouette and frame order (clockwise from south); only the dark blue
greys change. The pure blacks (base, castors, seat underside) stay. Native size.

Usage: tools/recolour_exec_chair.py [--out DIR]
"""
import argparse
import os

from PIL import Image

OBJ = os.path.join(os.path.dirname(__file__), '..', 'public', 'break_escape', 'assets', 'objects')

# exec chair colour -> duty chair colour (greys near chair-grey-2's)
MAPPING = {
    (8, 15, 33): (40, 42, 54),
    (32, 37, 50): (71, 74, 85),
    (48, 55, 71): (86, 89, 99),
    (55, 63, 80): (100, 103, 113),
    (62, 70, 89): (114, 117, 127),
}


def recolour(src):
    im = src.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in MAPPING:
                px[x, y] = MAPPING[(r, g, b)] + (a,)
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=OBJ)
    args = ap.parse_args()
    for i in range(1, 9):
        src = Image.open(os.path.join(OBJ, f'chair-exec-rotate{i}.png')).convert('RGBA')
        path = os.path.join(args.out, f'chair-duty-rotate{i}.png')
        recolour(src).save(path)
        print(path)


if __name__ == '__main__':
    main()
