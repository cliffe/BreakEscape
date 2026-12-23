#!/usr/bin/env python3
"""Unlit candle sprites for candle-out (EH2 slice C). Deterministic PIL/numpy pixel work: no AI tools, no resizing.

  python3 tools/eh_art/make_candle_out.py [--out public/break_escape/assets/objects] [--check]

Each <key>_out.png is the lit <key>.png on the same canvas with its flames taken away. Flame colours overlap the
wax highlights (the candelabra's flame core is the same colour as its wax), so flames are found by fixed boxes,
one per flame, read from a character map of each sprite: every bright pixel (r+g+b >= BRIGHT) inside a box is a
flame pixel. The dark wick under each flame is below its box and stays, so the candle reads as snuffed.
A box marked 'refill' sits in front of wax (the cluster's two front flames): its pixels are painted with the
nearest kept pixel on the same row (left first, then right), so the wax shows through instead of a hole.
Elsewhere flame pixels become transparent.
Afterwards no pixel of the output may be a flame colour (FLAME_TEST); --check only verifies existing outputs.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'break_escape', 'assets', 'objects')
BRIGHT = 300

# key -> list of (y0, y1, x0, x1, mode), inclusive, mode 'clear' or 'refill'
FLAMES = {
    'spooky-candles-eh_lodge_stand': [          # 23x39: centre, left, right candles
        (1, 4, 10, 12, 'clear'),
        (6, 9, 3, 5, 'clear'),
        (5, 8, 17, 19, 'clear'),
    ],
    'spooky-candles-eh_lodge_cluster': [        # 34x30: five candles, two flames in front of the big candle's wax
        (1, 5, 14, 16, 'clear'),
        (10, 14, 6, 8, 'clear'),
        (8, 11, 21, 23, 'clear'),
        (16, 18, 27, 29, 'clear'),
        (16, 19, 11, 13, 'refill'),
        (16, 19, 16, 18, 'refill'),
    ],
    'spooky-candles-eh_lodge_candelabra': [     # 25x60: centre, left, right arms
        (1, 3, 11, 13, 'clear'),
        (8, 10, 3, 4, 'clear'),
        (9, 10, 20, 21, 'clear'),
    ],
    'eh_lodge_caged_lantern': [                 # 18x36: the wall lantern; its candle stub and wick (rows 27 on) stay
        (21, 26, 7, 10, 'clear'),
    ],
}
SIZES = {'spooky-candles-eh_lodge_stand': (23, 39), 'spooky-candles-eh_lodge_cluster': (34, 30),
         'spooky-candles-eh_lodge_candelabra': (25, 60),
         'eh_lodge_caged_lantern': (18, 36)}
ORANGE = (219, 146, 66)    # the candelabra's flame edge colour


def flame_test(a):
    """Pixels in a flame colour: saturated orange-yellow (r >= 225, r - b >= 140) or the candelabra's flame edge."""
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    warm = (r >= 225) & (r - b >= 140)
    orange = (r == ORANGE[0]) & (g == ORANGE[1]) & (b == ORANGE[2])
    return (al > 0) & (warm | orange)


def unlit(a, boxes):
    out = a.copy()
    rgb = a[..., :3].astype(int).sum(axis=2)
    gone = np.zeros(a.shape[:2], dtype=bool)
    for y0, y1, x0, x1, _ in boxes:
        box = np.zeros_like(gone)
        box[y0:y1 + 1, x0:x1 + 1] = True
        gone |= box & (a[..., 3] > 0) & (rgb >= BRIGHT)
    for y0, y1, x0, x1, mode in boxes:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if not gone[y, x]:
                    continue
                if mode == 'clear':
                    out[y, x] = (0, 0, 0, 0)
                    continue
                fill = None
                for xs in (range(x - 1, -1, -1), range(x + 1, a.shape[1])):
                    for xx in xs:
                        if a[y, xx, 3] and not gone[y, xx]:
                            fill = a[y, xx]
                            break
                    if fill is not None:
                        break
                out[y, x] = fill if fill is not None else (0, 0, 0, 0)
    return out, int(gone.sum())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--check', action='store_true', help='verify the existing _out files only')
    args = ap.parse_args()
    bad = 0
    for key, boxes in FLAMES.items():
        a = np.array(Image.open(os.path.join(OUT, f'{key}.png')).convert('RGBA'))
        assert (a.shape[1], a.shape[0]) == SIZES[key], f'{key}: canvas {a.shape[1]}x{a.shape[0]}'
        path = os.path.join(args.out, f'{key}_out.png')
        if args.check:
            o = np.array(Image.open(path).convert('RGBA'))
            removed = None
        else:
            o, removed = unlit(a, boxes)
            Image.fromarray(o, 'RGBA').save(path)
        left = int(flame_test(o).sum())
        if o.shape != a.shape or left:
            bad += 1
        print(f'{key}_out.png {o.shape[1]}x{o.shape[0]} removed={removed} flame_pixels_left={left}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
