#!/usr/bin/env python3
"""A7: the undercroft's scripted props (no PixelLab calls). One stone pillar, 20x52, square to the wall, drawn from the
shell's own stone colours: a plain capital and base course, a shaft lit from the top left. Deterministic."""
import argparse
import os
import random

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'break_escape', 'assets', 'objects')
W, H = 20, 52
OUTLINE = (24, 34, 36, 255)
LIGHT = (112, 138, 136, 255)
MID = (86, 109, 108, 255)
DARK = (58, 76, 78, 255)
SHADE = (40, 54, 56, 255)
CAP = (100, 124, 122, 255)


def build_pillar(seed=20261227):
    _ = random.Random(seed)   # reserved: no random marks, a crack could read as writing
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = im.load()

    def box(x0, y0, x1, y1, col):
        for y in range(y0, y1):
            for x in range(x0, x1):
                px[x, y] = col

    # capital (y 0-7) and base (y 44-51) are one px wider than the shaft
    box(0, 0, W, 8, OUTLINE)
    box(1, 1, W - 1, 7, CAP)
    box(1, 1, W - 1, 2, LIGHT)
    box(1, 6, W - 1, 7, DARK)
    box(0, 44, W, H, OUTLINE)
    box(1, 45, W - 1, H - 1, MID)
    box(1, 45, W - 1, 46, LIGHT)
    box(1, H - 2, W - 1, H - 1, SHADE)
    # shaft x 2-17
    box(2, 8, W - 2, 44, OUTLINE)
    box(3, 8, W - 3, 44, MID)
    box(3, 8, 6, 44, LIGHT)          # lit left edge
    box(6, 8, 8, 44, (97, 122, 121, 255))
    box(W - 7, 8, W - 3, 44, DARK)   # shaded right side
    box(W - 4, 8, W - 3, 44, SHADE)
    # drum joints every 9 px
    for y in (16, 25, 34):
        for x in range(3, W - 3):
            px[x, y] = DARK if x < W - 7 else SHADE
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out-dir', default=OUT)
    a = ap.parse_args()
    os.makedirs(a.out_dir, exist_ok=True)
    build_pillar().save(os.path.join(a.out_dir, 'eh_lodge_stone_pillar.png'))


if __name__ == '__main__':
    main()
