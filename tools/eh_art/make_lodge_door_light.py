#!/usr/bin/env python3
"""Light-base lodge door sheets (owner pick (b), doors). Deterministic PIL/numpy pixel work: a palette map over
the existing oak sheets, no smoothing, no resizing, no AI tools. Same frame sizes and the same alpha mask as the
oak sheets; only the wood colours change. Outlines (darkest shadows) and the iron straps, rivets and handle keep
their exact oak colours, so a tint (Phaser setTint multiplies every channel by tint/255) can only darken them:
the iron is already near black and stays dark under every tint, with no second overlay sheet and no engine change.

  python3 tools/eh_art/make_lodge_door_light.py [--tiles public/break_escape/assets/tiles]
  python3 tools/eh_art/make_lodge_door_light.py --preview tmp/handover/eh-art/work/doors_b/strip.png

Reads door_eh_lodge_ns.png, door_sd2_leaf.png, door_sd2_square.png; writes door_eh_lodge_light_ns.png (registered as
door style eh_lodge_light), door_sd2_leaf_light.png and door_sd2_square_light.png (made for a later sloped variant;
not registered, because doors.js draws the sloped square from DOOR_STYLES.sd2).
An opaque colour that is not in the map raises, so a changed oak sheet cannot slip through half-converted.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
TILES = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'tiles')

# oak colour -> light-base colour. Absent from the map on purpose (kept as is): outlines (14,10,7), (10,7,5), (6,4,3),
# the iron (46,44,50), the iron highlight (104,100,108) and the sd2 wedge tint (0,0,0 at 30%, make_sd2_wedge.py).
KEEP = [(14, 10, 7), (10, 7, 5), (6, 4, 3), (46, 44, 50), (104, 100, 108), (0, 0, 0)]
WOOD = {
    (28, 19, 14): (112, 86, 64),     # seams, worn base
    (27, 18, 13): (110, 84, 62),     # sd2 leaf edge shade
    (54, 40, 30): (178, 150, 118),   # flat sheet: panel boards
    (70, 51, 37): (200, 172, 138),   # flat sheet: frame and header; sd2: leaf second step
    (92, 66, 49): (230, 206, 172),   # flat sheet: highlight; sd2: main leaf wood
}
# The sd2 sheets use their own steps: main leaf wood is (92,66,49) and (70,51,37) the lower step, so the order must
# stay light-above-mid there too. The flat map above already keeps (92)>(70)>(54)>(28).
SHEETS = [
    ('door_eh_lodge_ns.png', 'door_eh_lodge_light_ns.png'),
    ('door_sd2_leaf.png', 'door_sd2_leaf_light.png'),
    ('door_sd2_square.png', 'door_sd2_square_light.png'),
]

# Starting tints: documentation and the test scenario only, nothing in the engine reads this table.
TINTS = {
    'sea_green': '#82aaa2',
    'oak': '#d2ac7e',
    'tarred_red': '#9c5a4e',
    'iron_grey': '#8a8f98',
}


def lighten(img):
    """RGBA image -> RGBA image: wood colours mapped, everything else (and the alpha) unchanged."""
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    seen = set(map(tuple, a[a[..., 3] > 0][:, :3]))
    for c in seen:
        if c not in WOOD and c not in KEEP:
            raise ValueError(f'colour {c} is not in the palette map')
    for src, dst in WOOD.items():
        m = (a[..., 3] > 0) & np.all(a[..., :3] == src, axis=-1)
        out[m, :3] = dst
    return Image.fromarray(out, 'RGBA')


def tint(img, hexcol):
    """What Phaser setTint does: each channel times tint/255, rounded down."""
    c = int(hexcol[1:], 16)
    t = np.array([(c >> 16) & 255, (c >> 8) & 255, c & 255], dtype=np.uint32)
    a = np.array(img.convert('RGBA'))
    out = a.copy()
    out[..., :3] = ((a[..., :3].astype(np.uint32) * t) // 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def build(tiles=TILES):
    written = []
    for src, dst in SHEETS:
        im = Image.open(os.path.join(tiles, src)).convert('RGBA')
        out = lighten(im)
        assert out.size == im.size
        p = os.path.join(tiles, dst)
        out.save(p)
        written.append(p)
    return written


def luma(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def preview(path, tiles=TILES, scale=4):
    """Closed (frame 0) and open (frame 4) lodge doors on a crop of the lodge wall: old oak, light base, four tints."""
    oak = Image.open(os.path.join(tiles, 'door_eh_lodge_ns.png')).convert('RGBA')
    light = Image.open(os.path.join(tiles, 'door_eh_lodge_light_ns.png')).convert('RGBA')
    shell = Image.open(os.path.join(tiles, 'rooms', 'room_eh_layer_shell.png')).convert('RGBA')
    cells = [('old oak', oak)] + [('light', light)] + [(k, tint(light, v)) for k, v in TINTS.items()]
    cw, ch, pad = 48, 80, 4
    W = len(cells) * (cw + pad) + pad
    H = 2 * (ch + pad) + pad
    canvas = Image.new('RGBA', (W, H), (20, 18, 24, 255))
    bg = shell.crop((100, 16, 100 + cw, 16 + ch))      # wall frieze and boards behind the door
    for i, (_, sheet) in enumerate(cells):
        for row, frame in enumerate((0, 4)):
            x0 = pad + i * (cw + pad)
            y0 = pad + row * (ch + pad)
            canvas.paste(bg, (x0, y0))
            f = sheet.crop((frame * 32, 0, frame * 32 + 32, 64))
            canvas.alpha_composite(f, (x0 + 8, y0 + 8))
    big = canvas.resize((W * scale, H * scale), Image.NEAREST)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    big.save(path)
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tiles', default=TILES)
    ap.add_argument('--preview', help='write the 4x NEAREST preview strip to this path')
    args = ap.parse_args()
    for p in build(args.tiles):
        print('wrote', p)
    if args.preview:
        print('wrote', preview(args.preview, args.tiles))


if __name__ == '__main__':
    sys.exit(main())
