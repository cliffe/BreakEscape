#!/usr/bin/env python3
"""Matched door finishes for Licence to Hack (door styles lth_office, lth_steel, lth_wood, lth_secure).

Each finish has a north/south door, a sloped side door and a flat side door in one material, colour and hardware. All
sheets are scripted recolours of existing sheets at native size: same frames, same alpha, no resizing, no AI tools.

  N/S sheet   door_lth_<f>_ns.png    from door_sheet_32.png       (192x64: 0 shut, 1-3 swing, 4 header, 5 open leaf)
  flat side   door_lth_<f>_side.png  from door_side_sheet_32.png  (192x32: 0 shut, 1-4 open)
  sloped leaf door_sd2_leaf_<f>.png  from door_sd2_leaf_grey.png  (160x64, sd2's alpha mask)
  square      door_sd2_square_<f>.png from door_sd2_square_grey.png

The pale stock sheets are mapped by class: the outline grey (#494949) to the finish outline, the white frame and
header to the finish frame colour, and every face grey to the finish face scaled by its own lightness, so the stock
shading and grain carry over. The sloped sheets are a palette map of the grey (navy) sd2 sheets, which already have
the jamb, the 3 px light slope edges and no doorstep. An opaque colour outside a map raises.

lth_office keeps the stock N/S and flat side sheets (door_sheet_32, door_side_sheet_32): only its sloped side is new.
lth_steel keeps the navy sd2_grey leaf and square: only its N/S and flat side are new.
lth_secure adds one piece of hardware by class, not by hand: the panel lines inside the face are drawn in bright steel,
so the door reads as banded plate. Nothing in any finish depends on the lock state.

  python3 scripts/make_door_finishes.py [tiles_dir]
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TILES = os.path.normpath(os.path.join(HERE, '..', 'public', 'break_escape', 'assets', 'tiles'))


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# Per finish: outline, frame (light edge), face, step (second tone), seam, mid (jamb/skirting), hole line,
# band (secure only: colour of the panel lines inside the face).
FINISHES = {
    'office': dict(outline='#494949', frame='#ffffff', face='#d9d7d3', step='#c2c0bc', seam='#8f8d8a',
                   mid='#b0aeab', hole='#2e2e2e'),
    'steel': dict(outline='#10121a', frame='#a2b2c8', face='#324464', step='#24314b', seam='#161e30',
                  mid='#687894', hole='#0a0c12'),
    # Dark frame ring, as the old sd2 oak (door_sd2_leaf): the light walnut face reads inside it.
    'wood': dict(outline='#0e0906', frame='#33231a', face='#7a5538', step='#5c3f2a', seam='#2a1c14',
                 mid='#9a7452', hole='#0a0705'),
    # Safe green plate (vault doors), not steel's navy: a different hue at game size. Bright steel frame and bands.
    'secure': dict(outline='#0d1410', frame='#cfd5d9', face='#3e5c47', step='#2f4737', seam='#a9b3b8',
                   mid='#8fa096', hole='#070a08', band='#b4bec3'),
}

# Which sheets each finish makes (office keeps the stock N/S and flat side; steel keeps the navy sd2 leaf).
MAKE = {
    'office': ('sloped',),
    'steel': ('ns', 'flat'),
    'wood': ('ns', 'flat', 'sloped'),
    'secure': ('ns', 'flat', 'sloped'),
}

STOCK_OUTLINE = (73, 73, 73)
FACE_REF = 220.0   # lightness of the stock face that maps to the finish face exactly


def lightness(c):
    return (c[0] + c[1] + c[2]) / 3.0


def recolour_stock(img, f, face_box):
    """Class map of a pale stock sheet. face_box(x, y) is True inside a frame's face (for the secure bands)."""
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    outline, frame, face = rgb(f['outline']), rgb(f['frame']), rgb(f['face'])
    band = rgb(f['band']) if 'band' in f else None
    h, w = a.shape[:2]
    for y in range(h):
        for x in range(w):
            p = a[y, x]
            if p[3] == 0:
                continue
            c = tuple(int(v) for v in p[:3])
            if c == STOCK_OUTLINE:
                col = band if (band and face_box(x, y)) else outline
            elif lightness(c) >= 249:
                col = frame
            elif lightness(c) >= 150:
                k = lightness(c) / FACE_REF
                col = tuple(max(0, min(255, round(v * k))) for v in face)
            else:
                raise ValueError(f'colour {c} at {x},{y} is not in the class map')
            out[y, x, :3] = col
    return Image.fromarray(out, 'RGBA')


def ns_face(x, y):
    """Inside the leaf face of a door_sheet_32 frame: x 4-28 of the frame, rows 14-62 (the header and frame stay)."""
    fx = x % 32
    return 4 <= fx <= 28 and 14 <= y <= 62


def flat_face(x, y):
    """Inside the leaf face of a door_side_sheet_32 frame: x 14-29 of the frame, rows 4-27."""
    fx = x % 32
    return 14 <= fx <= 29 and 4 <= y <= 27


# The grey sd2 palette (scripts/make_grey_sd2_door.py) and the role of each colour.
SD2_GREY_ROLES = {
    (50, 68, 100, 255): 'face',
    (36, 49, 75, 255): 'step',
    (22, 30, 48, 255): 'seam',
    (162, 178, 200, 255): 'frame',
    (104, 120, 148, 255): 'mid',
    (16, 18, 26, 255): 'outline',
    (10, 12, 18, 255): 'hole',
}
SEE_THROUGH = (0, 0, 0, 77)


def recolour_sd2(img, f):
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    for c in set(map(tuple, a[a[..., 3] > 0].tolist())):
        if c == SEE_THROUGH:
            continue
        if c not in SD2_GREY_ROLES:
            raise ValueError(f'colour {c} is not in the sd2 grey palette')
        out[np.all(a == c, axis=-1)] = rgb(f[SD2_GREY_ROLES[c]]) + (255,)
    return Image.fromarray(out, 'RGBA')


def build(tiles=TILES):
    for name, f in FINISHES.items():
        jobs = []
        if 'ns' in MAKE[name]:
            jobs.append(('door_sheet_32.png', f'door_lth_{name}_ns.png', lambda im: recolour_stock(im, f, ns_face)))
        if 'flat' in MAKE[name]:
            jobs.append(('door_side_sheet_32.png', f'door_lth_{name}_side.png', lambda im: recolour_stock(im, f, flat_face)))
        if 'sloped' in MAKE[name]:
            jobs.append(('door_sd2_leaf_grey.png', f'door_sd2_leaf_{name}.png', lambda im: recolour_sd2(im, f)))
            jobs.append(('door_sd2_square_grey.png', f'door_sd2_square_{name}.png', lambda im: recolour_sd2(im, f)))
        for src, dst, fn in jobs:
            im = Image.open(os.path.join(tiles, src))
            out = fn(im)
            assert out.size == im.size
            assert (np.array(out)[..., 3] == np.array(im.convert('RGBA'))[..., 3]).all(), dst
            out.save(os.path.join(tiles, dst))
            print('wrote', dst)


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else TILES)
