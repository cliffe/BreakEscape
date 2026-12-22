#!/usr/bin/env python3
"""Recolour eddie_tarrant's walk east and north overrides to the south strip's shades.

PixelLab drew the trousers blue (east, north) and the skin red (east). Exact colour-for-colour
mapping onto colours the south strip uses; run again after replacing either strip, then
`pixellab_pipeline.py import eddie_tarrant --offline --force`.
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
MAPS = {
    "east": {"354457": "363d3b",                                            # trousers
             "bb6c5b": "ad7759", "c98974": "b77a5d", "8e4c3d": "784e39", "77372d": "6a3322"},  # skin
    "north": {"293d4e": "303736", "182f3e": "1d2224"},                      # trousers
}

for direction, mapping in MAPS.items():
    table = {tuple(bytes.fromhex(a)): tuple(bytes.fromhex(b)) for a, b in mapping.items()}
    for path in sorted((HERE / "walk" / direction).glob("frame_*.png")):
        im = Image.open(path).convert("RGBA")
        n = 0
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = im.getpixel((x, y))
                if a and (r, g, b) in table:
                    im.putpixel((x, y), table[(r, g, b)] + (a,))
                    n += 1
        if n:
            im.save(path)
        print(f"{direction}/{path.name}: {n} px")
