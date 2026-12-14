#!/usr/bin/env python3
"""Oak N/S door sheet for the Eldritch Hacker lodge (slice A2a). Deterministic PIL/numpy pixel work:
no AI tools and no resizing. Open frames are built only by cropping whole columns of the closed
door panel, pasting them, and trimming whole rows per column (m8: never shear, rotate or resample).

  python3 tools/eh_art/make_lodge_door.py [--out public/break_escape/assets/tiles] [--ramp r,g,b:...]

Writes door_eh_lodge_ns.png: 6 frames of 32x64 in a row (192x64), the same layout as
door_sheet_32.png (engine key door_sheet):
  0 shut door; 1-3 swing (leaf narrows towards the hinge on the right); 4 open (jambs only);
  5 the 12 px header on its own (the door top the engine keeps drawn above an open door).
Rows 0-11 are the header (all frames), rows 12-13 the lintel, rows 14-62 the 25 px wide panel
(cols 4-28), row 63 the sill line. Registration matches the default sheet pixel for pixel.

Colours: the five-step oak ramp sampled from the shell's wall tops (make_sd2_door.sample_ramp).
The door is NOT registered in door-styles.js or game.js here (slice E1 does that).
"""
import argparse
import importlib.util
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
TILES = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'tiles')

spec = importlib.util.spec_from_file_location('make_sd2_door', os.path.join(HERE, 'make_sd2_door.py'))
sd2 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sd2)

FW, FH = 32, 64
PX0, PX1 = 4, 28          # panel columns (inclusive)
PY0, PY1 = 14, 62         # panel rows (inclusive)
PW, PH = PX1 - PX0 + 1, PY1 - PY0 + 1
# swing frames 1-3: (visible leaf width kept at the hinge side, max rows trimmed top and bottom at the free edge)
SWING = [(23, 1), (18, 2), (9, 4)]
IRON = (46, 44, 50)
IRON_HI = (104, 100, 108)


def build_panel(ramp):
    """The closed door panel (PW x PH): four oak boards, seams, grain, two iron straps with rivets, a ring handle."""
    seam = ramp[1]
    base = ramp[2]
    lite = ramp[3]
    shade = ramp[1]
    p = np.zeros((PH, PW, 3), dtype=np.uint8)
    seams = {6, 12, 18}
    for x in range(PW):
        for y in range(PH):
            c = base
            if x in seams:
                c = seam
            elif (x - 1) in seams or x == 0:
                c = lite                      # lit left edge of each board
            else:
                h = (x * 7 + y * 13 + (x // 6) * 5) % 23
                if h == 0 and y % 3 != 0:
                    c = shade                 # sparse grain dashes
                elif h == 1:
                    c = lite
            if y >= PH - 2:
                c = ramp[1] if c != seam else ramp[0]   # worn base
            p[y, x] = c
    for ys in (5, 38):                        # iron straps with a rivet row
        for y in range(ys, ys + 3):
            for x in range(PW):
                p[y, x] = IRON
        for x in range(2, PW, 5):
            p[ys + 1, x] = IRON_HI
    # ring handle on the free (left) edge, between the straps
    for (x, y) in [(2, 22), (3, 22), (1, 23), (4, 23), (1, 24), (4, 24), (2, 25), (3, 25)]:
        p[y, x] = IRON
    p[22, 2] = IRON_HI
    p[23, 4] = IRON_HI
    return p


def structure(ramp):
    """Header, lintel and jambs as (rgba array 64x32 per frame kind): returns (header_rows, jamb)."""
    dark = ramp[0]
    light = ramp[3]
    img = np.zeros((FH, FW, 4), dtype=np.uint8)

    def put(x, y, c):
        img[y, x] = (*c, 255)
    for x in range(FW):
        for y in (0, 1, 10, 11):
            put(x, y, dark)
        for y in range(2, 10):
            put(x, y, light)
        put(x, 2, ramp[4])                    # lit top of the header
        put(x, 9, ramp[2])                    # shadow under it
    for x in (0, 1, 30, 31):
        for y in range(2, 10):
            put(x, y, dark)
    # panelled motif in the header: five recessed oak panels, ramp only
    for x0 in range(4, 28, 5):
        for x in range(x0, x0 + 3):
            put(x, 4, ramp[2]); put(x, 7, ramp[4])
    # lintel rows 12-13
    for x in range(FW):
        put(x, 12, dark if x in (0, 1, 31) else ramp[3])
        put(x, 13, ramp[3] if x in (2, 30) else dark)
    for y in range(14, 63):
        put(0, y, dark); put(1, y, dark); put(2, y, ramp[3]); put(3, y, dark)
        put(29, y, dark); put(30, y, ramp[3]); put(31, y, dark)
    for x in range(FW):
        put(x, 63, dark)
    return img


def paste_panel(img, panel, x_off_src, width, x_dst0, trim_max, dark):
    """Paste `width` whole columns of the panel (from source column x_off_src) at x_dst0.., hinge on the right.
    Each column loses trim rows at top and bottom (whole rows, no resampling); the free edge column is dark."""
    for i in range(width):
        sx = x_off_src + i
        dx = x_dst0 + i
        t = round(trim_max * (width - 1 - i) / max(1, width - 1))
        top, bot = PY0 + t, PY1 - t
        for y in range(top, bot + 1):
            img[y, dx] = (*panel[y - PY0, sx], 255)
        img[top, dx] = (*dark, 255)
        img[bot, dx] = (*dark, 255)
    img[PY0 + trim_max:PY1 - trim_max + 1, x_dst0] = (*dark, 255)


def build(ramp):
    panel = build_panel(ramp)
    base = structure(ramp)
    frames = []
    # frame 0: shut
    f0 = base.copy()
    for y in range(PH):
        for x in range(PW):
            f0[PY0 + y, PX0 + x] = (*panel[y, x], 255)
    frames.append(f0)
    # frames 1-3: leaf columns at the hinge (right) side
    for width, trim in SWING:
        f = base.copy()
        f[PY0:PY1 + 1, PX0:PX1 + 1] = 0          # the doorway behind the leaf is open
        src = (PW - width) // 2
        paste_panel(f, panel, src, width, PX1 + 1 - width, trim, ramp[0])
        frames.append(f)
    # frame 4: open (jambs and lintel only)
    f4 = base.copy()
    f4[PY0:PY1 + 1, PX0:PX1 + 1] = 0
    frames.append(f4)
    # frame 5: the header alone
    f5 = base.copy()
    f5[12:, :] = 0
    frames.append(f5)
    return frames


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=TILES)
    ap.add_argument('--ramp', help='five dark-to-light colours r,g,b:r,g,b:... instead of the sampled oak')
    ap.add_argument('--sheet', default=sd2.SHELL)
    args = ap.parse_args()
    ramp = sd2.parse_ramp(args.ramp) if args.ramp else sd2.sample_ramp(args.sheet)
    print('oak ramp (dark to light):', ramp)
    frames = build(ramp)
    sheet = np.zeros((FH, FW * 6, 4), dtype=np.uint8)
    for i, f in enumerate(frames):
        sheet[:, i * FW:(i + 1) * FW] = f
    os.makedirs(args.out, exist_ok=True)
    path = os.path.join(args.out, 'door_eh_lodge_ns.png')
    Image.fromarray(sheet, 'RGBA').save(path)
    print('wrote', path, sheet.shape[1], 'x', sheet.shape[0])


if __name__ == '__main__':
    sys.exit(main())
