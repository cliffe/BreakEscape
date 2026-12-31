#!/usr/bin/env python3
"""R'lyeh's moving Door: four pictures per leaf from the two closed leaves.

    python3 tools/rlyeh_door_states.py LEFT.png RIGHT.png
        LEFT and RIGHT are the closed leaves, 120 x 224 px each. Writes
        public/break_escape/assets/objects/rlyeh_door_<left|right>_<shut|ajar|opening|gaping>.png

    python3 tools/rlyeh_door_states.py --standin [--force]
        Until the art is in: cuts the two leaves from today's door_steps room picture, writes the eight
        pictures, and writes the stand-in room picture behind them (a new file; today's is left alone).
        If that room picture already exists (it may be the final art by now), nothing is written unless
        --force is given.

Each state is the closed leaf moved outwards by a whole number of pixels on the same canvas. What passes the
jamb is cut off and the vacated strip is transparent. No resizing, no smoothing.
"""
import sys
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / 'public/break_escape/assets'
OUT = ASSETS / 'objects'
ROOMS = ASSETS / 'art_holding/eh04e/rooms'
TODAY = ROOMS / 'room_eh04g_door_steps.png'
STANDIN = ROOMS / 'room_eh04m_door_steps.png'

LEAF_W, LEAF_H = 120, 224
LEFT_X, RIGHT_X = 134, 254                      # where the closed leaves sit in the room picture
SHIFTS = (('shut', 0), ('ajar', 4), ('opening', 12), ('gaping', 24))


def states(left, right):
    for side, leaf, sign in (('left', left, -1), ('right', right, 1)):
        if leaf.size != (LEAF_W, LEAF_H):
            sys.exit(f'{side} leaf is {leaf.size[0]} x {leaf.size[1]}; it must be {LEAF_W} x {LEAF_H}')
        for name, shift in SHIFTS:
            canvas = Image.new('RGBA', (LEAF_W, LEAF_H), (0, 0, 0, 0))
            canvas.paste(leaf, (sign * shift, 0))    # paste clips at the canvas edge and copies pixels exactly
            canvas.save(OUT / f'rlyeh_door_{side}_{name}.png')


def standin_room(room):
    """Black gap down the seam, plain dark stone over the rest of the opening, rock over the old carving's edge."""
    out = room.copy()
    # A patch of the left pillar's face, darkened, tiled over the opening.
    patch = room.crop((80, 96, 112, 144))
    dark = Image.eval(patch.convert('RGB'), lambda v: v * 45 // 100).convert('RGBA')
    opening = Image.new('RGBA', (2 * LEAF_W, LEAF_H))
    for y in range(0, LEAF_H, dark.height):
        for x in range(0, opening.width, dark.width):
            opening.paste(dark, (x, y))
    out.paste(opening, (LEFT_X, 0))
    out.paste((0, 0, 0, 255), (226, 0, 282, LEAF_H))
    out.paste(room.crop((398, 0, 421, LEAF_H)), (374, 0))
    out.save(STANDIN)


def main(argv):
    if argv in (['--standin'], ['--standin', '--force']):
        # Checked before anything is written: the leaf pictures would be replaced along with the room.
        if STANDIN.exists() and '--force' not in argv:
            sys.exit(f'{STANDIN.name} already exists; nothing written. Use --standin --force to overwrite it and the leaves.')
        room = Image.open(TODAY).convert('RGBA')
        states(room.crop((LEFT_X, 0, LEFT_X + LEAF_W, LEAF_H)), room.crop((RIGHT_X, 0, RIGHT_X + LEAF_W, LEAF_H)))
        standin_room(room)
    elif len(argv) == 2:
        states(*(Image.open(p).convert('RGBA') for p in argv))
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
