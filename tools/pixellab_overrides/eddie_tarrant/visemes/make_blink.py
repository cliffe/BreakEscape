#!/usr/bin/env python3
"""Hand-drawn blink for eddie_tarrant: both lids shut, in colours the bust already uses.

    python3 tools/pixellab_overrides/eddie_tarrant/visemes/make_blink.py [bust.png] [out.png]

Defaults: assets eddie_tarrant_talk_init.png -> cells/blink.png (read by tools/viseme_touchups.py).
"""
import sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
# row: (first column, colours left to right)
PIXELS = {
    # eye on the left of the picture: lid, lash line, under-eye
    21: [(66, "6f4a37 805743 92654f 92654f 6f4a37"),
         # eye on the right
         (77, "6f4a37 805743 805743 6f4a37")],
    22: [(66, "805743 92654f a97961 a97961 92654f"),
         (77, "6f4a37 805743 92654f 805743 6f4a37")],
    23: [(66, "39261b 171614 171614 171614 2d1a13"),
         (77, "39261b 171614 171614 171614 2d1a13")],
}


def blink(bust):
    out = bust.convert("RGBA")
    palette = {c[:3] for _, c in out.getcolors(1 << 20) if c[3]}
    for y, runs in PIXELS.items():
        for x0, colours in runs:
            for x, h in enumerate(colours.split(), x0):
                rgb = tuple(bytes.fromhex(h))
                assert rgb in palette, f"{h} is not a bust colour"
                out.putpixel((x, y), rgb + (out.getpixel((x, y))[3],))
    return out


if __name__ == "__main__":
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else \
        REPO / "public/break_escape/assets/characters/eddie_tarrant_talk_init.png"
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "cells/blink.png"
    blink(Image.open(src)).save(dst)
