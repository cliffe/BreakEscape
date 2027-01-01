#!/usr/bin/env python3
"""Draw the bolts wrapped round a compromised machine's picture on the network map.

36x28 art pixels over the 24x24 picture: 6 past each side, 2 above and below.
Shown at that size or a whole-number scale, never resized.
"""
from pathlib import Path
from PIL import Image, ImageDraw

W, H = 36, 28
CORE = (240, 253, 255, 255)
LIGHT = (104, 208, 255, 255)
DEEP = (40, 112, 240, 255)
OUTLINE = (6, 10, 26, 255)

# Jagged paths: long slants broken by short kicks back, one each side, and a strand under
BOLTS = [
    [(11, 1), (4, 10), (9, 11), (3, 19), (7, 19), (3, 26)],
    [(31, 1), (28, 8), (33, 9), (25, 18), (30, 18), (24, 26)],
    [(3, 26), (10, 24), (15, 26), (20, 24), (24, 26)],  # the strand passing under, from one side to the other
]


def lines(shift=(0, 0)):
    mask = Image.new('1', (W, H))
    d = ImageDraw.Draw(mask)
    for bolt in BOLTS:
        d.line([(x + shift[0], y + shift[1]) for x, y in bolt], fill=1)
    return {(x, y) for x in range(W) for y in range(H) if mask.getpixel((x, y))}


def main():
    core = lines()
    light = lines((-1, 0)) - core
    deep = lines((1, 0)) - core - light
    body = core | light | deep
    edge = {(x + dx, y + dy) for x, y in body for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))} - body
    img = Image.new('RGBA', (W, H))
    for colour, pixels in ((OUTLINE, edge), (DEEP, deep), (LIGHT, light), (CORE, core)):
        for x, y in pixels:
            if 0 <= x < W and 0 <= y < H:
                img.putpixel((x, y), colour)
    out = Path(__file__).resolve().parent.parent / 'public/break_escape/assets/icons/compromise-bolts.png'
    img.save(out)
    print(out)


if __name__ == '__main__':
    main()
