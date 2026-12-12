#!/usr/bin/env python3
"""Two 48 px clue icons for eh_lodge (MISTAKES_COST_INFO_PLAN slice D): tidemark-degree and restricted-loan.

Drawn directly at 48x48 (no resizing, no antialiasing, one dark 1 px outline), in the palette of the PixelLab-made
icons beside them in public/break_escape/assets/icons/deduction/. The PixelLab route is metered, so these two were
drawn in code; swap the PNGs for PixelLab art later without touching any data (the file names are the contract).

Usage: python3 tools/make_lodge_clue_icons.py [outdir]
"""
import os
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'break_escape', 'assets', 'icons', 'deduction')

INK = (30, 24, 34, 255)
C = {
    'parch': (236, 220, 170, 255), 'parch_d': (200, 172, 112, 255), 'parch_l': (250, 240, 204, 255),
    'blue': (46, 128, 168, 255), 'blue_d': (28, 86, 124, 255), 'blue_l': (110, 190, 214, 255),
    'brass': (222, 176, 62, 255), 'brass_d': (152, 106, 40, 255), 'brass_l': (248, 220, 120, 255),
    'red': (150, 40, 52, 255), 'red_d': (98, 26, 40, 255), 'red_l': (190, 72, 76, 255),
    'grey': (150, 150, 168, 255), 'grey_d': (96, 98, 120, 255),
}


def outline(im):
    src = im.load()
    out = im.copy()
    o = out.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3]:
                        o[x, y] = INK
                        break
    return out


def rect(d, box, col):
    d.rectangle(box, fill=C[col] if isinstance(col, str) else col)


def tidemark_degree():
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # the sheet, with a rolled top and bottom edge
    rect(d, (11, 8, 36, 39), 'parch')
    rect(d, (11, 8, 13, 39), 'parch_d')
    rect(d, (34, 8, 36, 39), 'parch_d')
    rect(d, (8, 4, 39, 9), 'parch_l')
    rect(d, (8, 8, 39, 9), 'parch_d')
    rect(d, (8, 38, 39, 43), 'parch_l')
    rect(d, (8, 38, 39, 39), 'parch_d')
    rect(d, (8, 42, 39, 43), 'parch_d')
    # three wave lines, the Tidemark
    for row, y in enumerate((14, 19, 24)):
        for x in range(15, 33):
            dy = 0 if ((x - 15) // 3) % 2 == 0 else 1
            d.point((x, y + dy), fill=C['blue_d'])
            d.point((x, y + dy + 1), fill=C['blue'])
    # the seal on a ribbon
    d.polygon([(19, 33), (23, 33), (21, 41), (19, 41)], fill=C['red'])
    d.polygon([(26, 33), (30, 33), (30, 41), (28, 41)], fill=C['red'])
    d.ellipse((17, 28, 31, 36), fill=C['blue_d'])
    d.ellipse((18, 29, 30, 35), fill=C['blue'])
    d.line((20, 32, 22, 31), fill=C['blue_l'])
    d.line((22, 31, 24, 32), fill=C['blue_l'])
    d.line((24, 32, 26, 31), fill=C['blue_l'])
    d.line((26, 31, 28, 32), fill=C['blue_l'])
    return outline(im)


def restricted_loan():
    im = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # a ledger: red cover, darker spine, page edge along the bottom
    rect(d, (8, 5, 36, 40), 'red')
    rect(d, (8, 5, 13, 40), 'red_d')
    rect(d, (14, 5, 15, 40), 'red_l')
    rect(d, (8, 38, 36, 40), 'red_d')
    rect(d, (10, 41, 34, 42), 'parch')
    rect(d, (10, 42, 34, 43), 'parch_d')
    # a title label with lines of writing
    rect(d, (19, 10, 32, 20), 'parch')
    rect(d, (19, 10, 32, 10), 'parch_l')
    rect(d, (21, 13, 30, 13), 'grey_d')
    rect(d, (21, 16, 28, 16), 'grey_d')
    # brass corner
    rect(d, (30, 35, 36, 40), 'brass_d')
    rect(d, (31, 36, 35, 39), 'brass')
    # padlock over the lower edge, "restricted"
    d.arc((29, 24, 41, 36), 180, 360, fill=C['grey_d'], width=3)
    rect(d, (29, 30, 31, 33), 'grey_d')
    rect(d, (39, 30, 41, 33), 'grey_d')
    rect(d, (27, 32, 43, 45), 'brass_d')
    rect(d, (28, 33, 42, 44), 'brass')
    rect(d, (28, 33, 42, 34), 'brass_l')
    rect(d, (34, 37, 36, 41), 'red_d')
    d.point((35, 36), fill=C['red_d'])
    return outline(im)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    tidemark_degree().save(os.path.join(OUT, 'tidemark-degree.png'))
    restricted_loan().save(os.path.join(OUT, 'restricted-loan.png'))
    print('wrote tidemark-degree.png and restricted-loan.png to', OUT)
