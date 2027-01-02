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

Every finish has its own sheets; the stock and sd2_grey sheets, which other styles draw, are only read.
lth_secure adds one piece of hardware by class, not by hand: the panel lines inside the face are drawn in a second colour,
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
    # A step darker than the stock pale door, frame included, so it stands out from a pale wall.
    'office': dict(outline='#38383a', frame='#d3d1cc', face='#aeaba4', step='#989590', seam='#65635f',
                   mid='#858380', hole='#242424'),
    # Grey painted steel with a slight cool tint.
    'steel': dict(outline='#14161a', frame='#b6bdc4', face='#626a74', step='#4c535c', seam='#30353c',
                  mid='#868e98', hole='#0b0c0e'),
    # Dark frame ring, as the old sd2 oak (door_sd2_leaf): the light walnut face reads inside it.
    'wood': dict(outline='#0e0906', frame='#33231a', face='#7a5538', step='#5c3f2a', seam='#2a1c14',
                 mid='#9a7452', hole='#0a0705'),
    # Safe green plate (vault doors), not steel's grey: a different hue at game size. The second colour (frame,
    # bands, jamb and seams) is a darker green, no grey.
    # rim: a light sage on the door frame's thin light lines (the N/S and flat jamb and edge lines, the sloped
    # leaf's light slope edges), which the other finishes draw lighter than the face. In a dark room the lighting
    # multiplies everything by about #101424, and without it the green door came out darker than the dark wall
    # round it, a black hole; the rim keeps its outline at the wall's value.
    'secure': dict(outline='#0a100c', frame='#243b2d', face='#3e5c47', step='#2f4737', seam='#1e3326',
                   mid='#2c4636', hole='#060906', band='#223829', rim='#86ad95'),
}

# Which sheets each finish makes.
MAKE = {f: ('ns', 'flat', 'sloped') for f in FINISHES}

STOCK_OUTLINE = (73, 73, 73)
FACE_REF = 220.0   # lightness of the stock face that maps to the finish face exactly


def lightness(c):
    return (c[0] + c[1] + c[2]) / 3.0


def recolour_stock(img, f, face_box, keep_white=False, prep=None, rim_box=None):
    """Class map of a pale stock sheet. face_box(x, y) is True inside a frame's face (for the secure bands).

    keep_white leaves the near-white pixels white instead of mapping them to the frame colour. The flat side sheet's
    only near-white pixels are its cap strip (columns 2-9 of each frame), which systems/door-caps.js repaints with
    the room's wall-top band; in the frame colour DoorCaps found no cap and the strip stayed a finish-coloured bar
    across the wall, shut and open. prep(a, f) may redraw the stock pixels (same alpha) before the map. A finish with
    a rim colour takes it on the face-grey pixels where rim_box(x, y) is True (the frame's light lines)."""
    a = np.array(img.convert('RGBA'))
    if prep:
        a = prep(a, f)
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
                col = c if keep_white else frame
            elif lightness(c) >= 150 and 'rim' in f and rim_box and rim_box(x, y):
                col = rgb(f['rim'])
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


def ns_rim(x, y):
    """The N/S jamb's light lines: columns 2 and 30 of each frame and row 12, under the header."""
    return (x % 32 in (2, 30) and y >= 12) or y == 12


def flat_rim(x, y):
    """The flat side frame's light lines: column 12 of each frame (next to the cap) and rows 2 and 29."""
    return x % 32 == 12 or y in (2, 29)


# The flat leaf's face in frame 0 (shut): columns 14-31 of the frame, rows 4-27. The stock face has four 1 px
# vertical lines in the outline grey, which at game size read as the slats of a vent. FLAT_DOOR is drawn in their
# place: two recessed panels (shadow on the top and hinge edges, light on the bottom and latch edges) and a knob on
# the latch side, away from the wall. It is given in frame 0's face and warped onto the swing frames 1-3 by each
# column's own top and bottom, so the panels follow the leaf as it turns. Frames 4-5 (open) have no leaf.
FLAT_X0, FLAT_X1, FLAT_Y0, FLAT_Y1 = 14, 31, 4, 27
FLAT_PANELS = ((17, 6, 27, 14), (17, 17, 27, 25))   # x0, y0, x1, y1 of each panel's outer edge
FLAT_KNOB = ((29, 15), (30, 15), (29, 16), (30, 16))
STOCK_SHADOW = (180, 180, 180)    # in the face ramp: face x 0.82 after the map
STOCK_LIGHT = (240, 240, 240)     # face x 1.09, under the 249 frame class; no finish face x 1.09 reaches
                                  # DoorCaps' near-white (240 in every channel), so it is never painted as cap


def flat_door_pattern():
    p = {}
    for x0, y0, x1, y1 in FLAT_PANELS:
        for x in range(x0, x1 + 1):
            p[(x, y0)] = 'shadow'
            p[(x, y1)] = 'light'
        for y in range(y0 + 1, y1):
            p[(x0, y)] = 'shadow'
            p[(x1, y)] = 'light'
    for xy in FLAT_KNOB:
        p[xy] = 'knob'
    return p


def redraw_flat_leaf(a, f):
    """Replace the stock slats with FLAT_DOOR on frames 0-3 of a door_side_sheet_32 array."""
    a = a.copy()
    h, w = a.shape[:2]
    opaque = a[..., 3] > 0
    light = a[..., :3].astype(int).sum(axis=-1) / 3.0
    is_outline = opaque & np.all(a[..., :3] == STOCK_OUTLINE, axis=-1)
    is_face = opaque & ~is_outline & (light >= 150) & (light < 249)
    # Banded finishes (secure) keep their band colour in the panel shadows: the outline grey inside the face is
    # mapped to the band.
    shadow = np.array(STOCK_OUTLINE if 'band' in f else STOCK_SHADOW)
    pattern = flat_door_pattern()
    for fr in range(4):
        ox = fr * 32
        # Slats: runs of at most 2 outline pixels with face on both sides, right of the leaf's hinge outline.
        for y in range(h):
            x = ox + 15
            while x < ox + 32:
                if not is_outline[y, x]:
                    x += 1
                    continue
                e = x
                while e + 1 < ox + 32 and is_outline[y, e + 1]:
                    e += 1
                if e - x <= 1 and is_face[y, x - 1] and e + 1 < w and e + 1 < ox + 32 and is_face[y, e + 1]:
                    a[y, x:e + 1, :3] = a[y, x - 1, :3]
                    is_outline[y, x:e + 1] = False
                    is_face[y, x:e + 1] = True
                x = e + 1
        # Each column's leaf face: the face run below the first outline row under the top edge.
        cols = {}
        for x in range(ox + FLAT_X0, ox + 32):
            y = 2
            while y < h and not is_outline[y, x]:
                y += 1
            top = y + 1
            bot = top
            while bot < h and is_face[bot, x]:
                bot += 1
            if bot - top >= 4:
                cols[x] = (top, bot - 1)
        if not cols:
            continue
        x1 = max(cols)
        for x, (top, bot) in cols.items():
            u = (x - ox - FLAT_X0) / max(1, x1 - ox - FLAT_X0)
            for y in range(top, bot + 1):
                v = (y - top) / max(1, bot - top)
                k = pattern.get((round(FLAT_X0 + u * (FLAT_X1 - FLAT_X0)), round(FLAT_Y0 + v * (FLAT_Y1 - FLAT_Y0))))
                if k == 'shadow':
                    a[y, x, :3] = shadow
                elif k == 'light':
                    a[y, x, :3] = STOCK_LIGHT
                elif k == 'knob':
                    a[y, x, :3] = STOCK_OUTLINE
    return a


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
        role = SD2_GREY_ROLES[c]
        if role == 'frame' and 'rim' in f:
            role = 'rim'   # the light slope edges
        out[np.all(a == c, axis=-1)] = rgb(f[role]) + (255,)
    return Image.fromarray(out, 'RGBA')


def build(tiles=TILES):
    for name, f in FINISHES.items():
        jobs = []
        if 'ns' in MAKE[name]:
            jobs.append(('door_sheet_32.png', f'door_lth_{name}_ns.png', lambda im: recolour_stock(im, f, ns_face,
                                                                                                    rim_box=ns_rim)))
        if 'flat' in MAKE[name]:
            jobs.append(('door_side_sheet_32.png', f'door_lth_{name}_side.png', lambda im: recolour_stock(
                im, f, flat_face, keep_white=True, prep=redraw_flat_leaf, rim_box=flat_rim)))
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
