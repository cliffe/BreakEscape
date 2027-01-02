#!/usr/bin/env python3
"""Recolour a painted room sheet's white wall tops to the room's own wall grey, as a new file.

  python3 scripts/room_gen/grey_wall_tops.py SHEET.png OUT.png R G B

Every near-white pixel (all channels >= 235) within 10 px of the sheet's edge is scaled so that the usual
251 white becomes R G B (take it from the side wall). Outlines and everything inside the ring are left alone."""
import sys

from PIL import Image

RING, WHITE = 10, 251


def main():
    src, out, *rgb = sys.argv[1:]
    im = Image.open(src).convert("RGBA")
    px, (w, h) = im.load(), im.size
    n = 0
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if min(x, y, w - 1 - x, h - 1 - y) < RING and p[3] and min(p[:3]) >= 235:
                px[x, y] = tuple(round(c * int(t) / WHITE) for c, t in zip(p, rgb)) + (p[3],)
                n += 1
    im.save(out)
    print(f"{n} wall-top pixels recoloured -> {out}")


if __name__ == "__main__":
    main()
