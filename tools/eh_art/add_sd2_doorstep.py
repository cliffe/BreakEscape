"""C6 doorstep: paint a worn wooden step and a light jamb edge into the open frame of the sloped side door's leaf.

Edits frame 4 (x 128-159) of door_sd2_leaf.png, door_sd2_leaf_light.png, door_sd2_leaf_stone.png and
door_sd2_leaf_iron.png, identically in alpha. The opening is frame 4's see-through pixels (alpha 1-254, the 77 tint):
for each opening column the bottom STEP_ROWS opening rows become opaque (row 0 from the bottom a pale nosing, the
last row darker back grain, the rest base with a grain pixel where (x + 2y) % 7 == 0), then the last opening column's
remaining rows become a 1 px light edge beside the jamb outline. Frames 0-3 are left as they are.

Tones: oak (and the light sheet) use the oak tones below; stone and iron scale them by the sheet's own face tone
(its lightest opaque frame-4 tone) over the oak face 92,66,49, per channel, clamped at 255.

A sheet is taken as done, and left alone, when the pixel under its first opening column's lowest see-through pixel is
no longer the dark outline (it is the step's back row then), so a second run changes nothing.
Usage: python3 tools/eh_art/add_sd2_doorstep.py [tiles_dir]
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TILES = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'break_escape', 'assets', 'tiles'))
SHEETS = ['door_sd2_leaf.png', 'door_sd2_leaf_light.png', 'door_sd2_leaf_stone.png', 'door_sd2_leaf_iron.png']
FRAME, FW = 4, 32
STEP_ROWS = 7
OAK_FACE = (92, 66, 49)
OAK = {'nosing': (210, 180, 140), 'base': (182, 146, 108), 'grain': (158, 124, 90), 'edge': (222, 196, 158)}
OWN_FACE = {'door_sd2_leaf_stone.png', 'door_sd2_leaf_iron.png'}


def opening_mask(rgba):
    """Frame 4's see-through pixels, rows x 32 columns."""
    a = rgba[:, FRAME * FW:(FRAME + 1) * FW, 3]
    return (a > 0) & (a < 255)


def already_done(rgba):
    mask = opening_mask(rgba)
    cols = [x for x in range(FW) if mask[:, x].any()]
    if not cols:
        return True
    x = cols[0]
    y = int(np.nonzero(mask[:, x])[0].max()) + 1
    below = rgba[y, FRAME * FW + x]
    return not (below[3] == 255 and int(below[:3].sum()) < 40)


def step_tones(mask):
    """{(row, col): tone name} for the step and the jamb edge, from the opening mask."""
    out = {}
    cols = [x for x in range(FW) if mask[:, x].any()]
    for x in cols:
        bottom = int(np.nonzero(mask[:, x])[0].max())
        for i in range(STEP_ROWS):
            y = bottom - i
            if mask[y, x]:
                out[(y, x)] = 'nosing' if i == 0 else ('grain' if i == STEP_ROWS - 1 or (x + 2 * y) % 7 == 0 else 'base')
    edge = max(cols)
    for y in np.nonzero(mask[:, edge])[0]:
        out.setdefault((int(y), edge), 'edge')
    return out


def face_tone(rgba):
    """The lightest opaque tone in frame 4 (the leaf's face wood)."""
    f = rgba[:, FRAME * FW:(FRAME + 1) * FW]
    opaque = f[f[:, :, 3] == 255][:, :3]
    return tuple(int(v) for v in max(map(tuple, opaque), key=sum))


def palette(name, rgba):
    if name not in OWN_FACE:
        return OAK
    face = face_tone(rgba)
    return {k: tuple(min(255, round(t[i] * face[i] / OAK_FACE[i])) for i in range(3)) for k, t in OAK.items()}


def apply(tiles=TILES):
    sheets = {n: np.array(Image.open(os.path.join(tiles, n)).convert('RGBA')) for n in SHEETS}
    todo = {n: a for n, a in sheets.items() if not already_done(a)}
    if not todo:
        return []
    masks = {n: opening_mask(a) for n, a in todo.items()}
    ref = next(iter(masks.values()))
    for n, m in masks.items():
        if not np.array_equal(m, ref):
            raise SystemExit(f'{n}: frame 4 opening differs from the others; refusing to edit')
    px = step_tones(ref)
    done = []
    for n, a in todo.items():
        tones = palette(n, a)
        for (y, x), k in px.items():
            a[y, FRAME * FW + x] = (*tones[k], 255)
        Image.fromarray(a, 'RGBA').save(os.path.join(tiles, n))
        done.append((n, tones))
    return done


if __name__ == '__main__':
    for n, tones in apply(sys.argv[1] if len(sys.argv) > 1 else TILES):
        print(n, tones)
