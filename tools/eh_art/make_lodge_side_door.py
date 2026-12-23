#!/usr/bin/env python3
"""Dark oak flat side door for the Eldritch Hacker lodge: a palette recolour of the stock sheet.

tiles/door_side_sheet_32.png (six 32x32 frames) is recoloured pixel for pixel by brightness into browns taken from
tiles/door_sd2_leaf.png. Alpha is copied unchanged, nothing is resized and no image service is used. The stock white
wall-top cap becomes oak too: lodge rooms paint their own wall tops and set no `wallTop`, so door-caps.js would leave
it white.

  python3 tools/eh_art/make_lodge_side_door.py [--compare out.png]   (--compare: 4x old/new sheet)
"""
import os
import sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TILES = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'tiles')
SOURCE = os.path.join(TILES, 'door_side_sheet_32.png')
PALETTE = os.path.join(TILES, 'door_sd2_leaf.png')
OUT = os.path.join(TILES, 'door_side_sheet_oak.png')

OUTLINE, SHADOW, DEEP, OAK = (6, 4, 3), (28, 19, 14), (70, 51, 37), (92, 66, 49)


def colour_for(lum):
    """Stock brightness to oak: black outline, grey frame, panel shading, panel face, then the white wall-top cap."""
    if lum < 40:
        return OUTLINE
    if lum < 100:
        return SHADOW
    if lum < 213:
        return DEEP
    if lum < 240:
        return OAK
    return DEEP


def build():
    leaf = {p[:3] for p in Image.open(PALETTE).convert('RGBA').getdata() if p[3] == 255}
    missing = [c for c in (OUTLINE, SHADOW, DEEP, OAK) if c not in leaf]
    assert not missing, f'not in door_sd2_leaf.png: {missing}'
    src = Image.open(SOURCE).convert('RGBA')
    out = Image.new('RGBA', src.size)
    out.putdata([(*colour_for((r * 30 + g * 59 + b * 11) // 100), a) if a else (0, 0, 0, 0)
                 for r, g, b, a in src.getdata()])
    return src, out


def compare(src, out, path):
    """Both sheets at 4x, old above new, on a mid grey so clear pixels read."""
    w, h = src.size
    sheet = Image.new('RGBA', (w, h * 2 + 4), (128, 128, 128, 255))
    sheet.alpha_composite(src, (0, 0))
    sheet.alpha_composite(out, (0, h + 4))
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(path)


if __name__ == '__main__':
    stock, oak = build()
    oak.save(OUT)
    if '--compare' in sys.argv:
        compare(stock, oak, sys.argv[sys.argv.index('--compare') + 1])
