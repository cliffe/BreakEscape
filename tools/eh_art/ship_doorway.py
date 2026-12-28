#!/usr/bin/env python3
"""Backing image for an open north/south ship doorway (door_eh_ship_ns_through.png, 32x64).

The engine cuts the room art under a doorway, so this is what shows through the open frame:
dark at the far end, a little deck plate near the sill, and a raised steel sill to step over.
It reads the same from either side, because one sprite serves north and south walls.
"""
import random
from PIL import Image, ImageDraw

OUT = 'public/break_escape/assets/tiles/door_eh_ship_ns_through.png'
X0, X1, Y0, Y1 = 4, 29, 11, 64  # inside the posts, under the lintel
DARK = (9, 13, 15)
PLATE = (92, 108, 106)


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def main():
    rng = random.Random(1228)
    im = Image.new('RGBA', (32, 64), (0, 0, 0, 0))
    px = im.load()
    for y in range(Y0, Y1):
        # 0 at the top of the opening, 1 at the sill; stepped so it stays pixel art
        t = max(0.0, (y - 26) / 28)
        t = round(min(1.0, t) * 5) / 5
        for x in range(X0, X1):
            c = mix(DARK, PLATE, t)
            if x in (X0, X1 - 1) or y < Y0 + 3:
                c = mix(c, DARK, 0.6)  # shadow of the frame
            elif rng.random() < 0.08:
                c = mix(c, DARK, 0.35)
            px[x, y] = c + (255,)
    d = ImageDraw.Draw(im)
    # deck plate joints
    for y, t in ((40, 0.4), (47, 0.7)):
        d.line([(X0 + 1, y), (X1 - 2, y)], fill=mix(DARK, PLATE, t * 0.45) + (255,))
        d.line([(X0 + 1, y + 1), (X1 - 2, y + 1)], fill=mix(DARK, PLATE, min(1.0, t + 0.3)) + (255,))  # lit tread edge
    # raised sill: lit top edge, face, shadow underneath
    d.line([(X0, 54), (X1 - 1, 54)], fill=(188, 196, 188, 255))
    d.rectangle([X0, 55, X1 - 1, 58], fill=(124, 134, 130, 255))
    d.line([(X0, 59), (X1 - 1, 59)], fill=(30, 34, 36, 255))
    d.rectangle([X0, 60, X1 - 1, Y1 - 1], fill=(80, 94, 94, 255))
    for x in range(X0 + 2, X1 - 1, 6):
        d.point((x, 56), fill=(204, 210, 200, 255))
    im.save(OUT)


if __name__ == '__main__':
    main()
