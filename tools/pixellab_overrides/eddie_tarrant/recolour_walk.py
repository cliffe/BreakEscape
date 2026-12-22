#!/usr/bin/env python3
"""Colour fixes for eddie_tarrant's walk and idle frames, kept as overrides.

PixelLab drew the trousers blue (walk east, north), the skin red and a green patch at the collar
(walk east), a teal edge (breathing-idle north-west) and solid black patches for the far leg (walk
west). A strip with no override yet is first copied from the export cache. Run again after
replacing a strip, then `pixellab_pipeline.py import eddie_tarrant --offline --force`.
"""
import shutil
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
EXPORT = HERE.parents[2] / "tmp/pixellab/_export/eddie_tarrant/Idle/animations"
MAPS = {
    "walk/east": {"354457": "363d3b",                                       # trousers
                  "bb6c5b": "ad7759", "c98974": "b77a5d", "8e4c3d": "784e39", "77372d": "6a3322",  # skin
                  "3f9c42": "3e513d", "1d6020": "2a3a2a"},                  # green at the collar
    "walk/north": {"293d4e": "303736", "182f3e": "1d2224"},                 # trousers
    "walk/west": {},                                                        # far leg only
    "breathing-idle/north-west": {"012f2f": "2a3a2a", "18503d": "3e513d"},  # teal edge
}
CHARCOAL = (29, 34, 36)  # 1d2224


def far_leg(im):
    """Near-black pixels in the legs that form a solid 2x2 block away from the silhouette edge.
    One-pixel lines (the outline, and the line between the legs) are left alone."""
    w, h = im.size
    top = im.getbbox()[1] + int(0.6 * (im.getbbox()[3] - im.getbbox()[1]))

    def inner(x, y):
        r, g, b, a = im.getpixel((x, y))
        return a and r + g + b < 25 and all(im.getpixel(p)[3] for p in
                                            ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))
    out = set()
    for y in range(top, h - 2):
        for x in range(1, w - 2):
            block = ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
            if all(inner(*p) for p in block):
                out.update(block)
    return out


for strip, mapping in MAPS.items():
    folder = HERE / strip
    if not folder.exists():
        folder.mkdir(parents=True)
        for f in sorted((EXPORT / strip).glob("frame_*.png")):
            shutil.copy(f, folder / f.name)
    table = {tuple(bytes.fromhex(a)): tuple(bytes.fromhex(b)) for a, b in mapping.items()}
    for path in sorted(folder.glob("frame_*.png")):
        im = Image.open(path).convert("RGBA")
        changes = {p: CHARCOAL for p in far_leg(im)} if strip == "walk/west" else {}
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = im.getpixel((x, y))
                if a and (r, g, b) in table:
                    changes[(x, y)] = table[(r, g, b)]
        for p, rgb in changes.items():
            im.putpixel(p, rgb + (im.getpixel(p)[3],))
        if changes:
            im.save(path)
        print(f"{strip}/{path.name}: {len(changes)} px")
