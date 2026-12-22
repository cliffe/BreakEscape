#!/usr/bin/env python3
"""Stone arch lodge door (owner's Q3 pick: arch A, stone remap, stone header). Deterministic PIL/numpy pixel work:
crops, pastes, per-pixel colour maps and whole-row trims. No resizing, no smoothing, no AI tools at build time.

  python3 tools/eh_art/make_lodge_stone_door.py [--out public/break_escape/assets/tiles] [--preview DIR]

Sources (tools/eh_art/stone_door_sources/):
  arch_a.png                    the shut door, 32x64: PixelLab inpaint of the oak door's rows 12-63 (Q3, arch A)
  header_undercroft_stone.png   32x12 crop of the undercroft wall top painted by wall-top-patterns.js (stone, seed 1)

  gate_a.png, hatch_a.png       arch A with only the leaf inpainted (Q3 A-family: barred gate, ship's hatch)

Writes door_eh_lodge_{stone,iron,plank}_ns.png, 192x64 each, the layout of door_eh_lodge_ns.png: frame 0 shut, 1-3
swing (SWING widths and trims as make_lodge_door.py; the hatch's two leaves each swing to their own jamb), 4 open (the
arched leaf area is transparent), 5 header only. Arch, jambs and sill always come from arch_a.png, so the three
styles share one alpha mask and one stone frame.

The sheet is NEUTRAL: stone and header pixels are grey (luma x STONE_LIFT), so one sheet serves every stone room through
the doorStyle tint (Phaser multiplies each channel by tint/255). tintFor(room) gives the tint that maps the neutral grey
onto that room's wall colour: k * wall_tint / STONE_LIFT, with wall_tint = mean wall-face colour / its luma and
k = room p60 wall luma / 92 * 1.1 (the Q3 stone_kit remap). The wood and iron of the leaf are divided by the mean tint
of STONE_ROOMS, so under those rooms' tints they come back close to the PixelLab colours.
Prints the tint for every lodge room sheet; a tint channel above 255 is clamped and flagged.
"""
import argparse
import colorsys
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
TILES = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'tiles')
ROOMS = os.path.join(TILES, 'rooms')
SRC = os.path.join(HERE, 'stone_door_sources')

FW, FH = 32, 64
SWING = [(23, 1), (18, 2), (9, 4)]       # as make_lodge_door.py
ARCH_ROWS = range(16, 24)                # the leaf's rounded top: the run through x 15 that is not stone
LEAF_ROWS = range(24, 61)                # straight sides: x 5-26 (dark edge columns included)
LEAF_X0, LEAF_X1 = 5, 26
STONE_LIFT = 1.2
STONE_ROOMS = ('undercroft', 'culvert')
HEADER_ROOM = 'undercroft'               # the room the header crop was painted on


def luma(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def is_stone(c):
    return colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)[1] < 0.15 and luma(c) > 40


def leaf_mask(img):
    """Boolean 64x32: the leaf (wood, iron and its dark edge) inside the arch."""
    m = np.zeros((FH, FW), dtype=bool)
    for y in ARCH_ROWS:
        x0 = x1 = 15
        while x0 - 1 >= 0 and not is_stone(img[y, x0 - 1]):
            x0 -= 1
        while x1 + 1 < FW and not is_stone(img[y, x1 + 1]):
            x1 += 1
        m[y, x0:x1 + 1] = True
    for y in LEAF_ROWS:
        m[y, LEAF_X0:LEAF_X1 + 1] = True
    return m


def room_tint(room):
    """(k * wall_tint) for a room sheet, before dividing by STONE_LIFT."""
    sheet = np.asarray(Image.open(os.path.join(ROOMS, f'room_eh_lodge_{room}.png')).convert('RGB')).astype(float)
    w = sheet.shape[1]
    face = sheet[14:58, 40:w - 40].reshape(-1, 3)
    mean = face.mean(axis=0)
    t = mean / luma(mean)
    lum = np.sort(0.299 * face[:, 0] + 0.587 * face[:, 1] + 0.114 * face[:, 2])
    k = lum[int(len(lum) * 0.6)] / 92 * 1.1
    return k * t


def tint_hex(kt):
    v = kt / STONE_LIFT * 255
    clamped = bool((v > 255.5).any())
    v = np.clip(np.round(v), 0, 255).astype(int)
    return '#%02x%02x%02x' % tuple(v), clamped


VARIANTS = {   # style suffix: (leaf source, swing, leaf recolour)
    'stone': ('arch_a.png', 'single', None),     # plank leaf (the Q3 pick itself)
    'iron': ('gate_a.png', 'single', 'iron'),    # barred gate on a dark backing plate (opaque, like every N/S leaf)
    'plank': ('hatch_a.png', 'double', None),    # ship's hatch: two plank leaves, each hinged at its own jamb
}


def ironise(c):
    """A brown bar pixel onto a cold iron grey of the same luma (the gate inpaint drew rusty brown bars)."""
    L = luma(c)
    return np.clip(np.round([L * 0.96, L * 0.95, L * 1.08]), 0, 255)


def neutral_frame0(leaf_src, recolour):
    arch = np.asarray(Image.open(os.path.join(SRC, 'arch_a.png')).convert('RGBA'))
    var = np.asarray(Image.open(os.path.join(SRC, leaf_src)).convert('RGBA'))
    hdr = np.asarray(Image.open(os.path.join(SRC, 'header_undercroft_stone.png')).convert('RGBA'))
    leaf = leaf_mask(arch)
    img = arch.copy()
    img[leaf] = var[leaf]                           # the arch, sill and jambs always come from arch A
    mean_kt = np.mean([room_tint(r) for r in STONE_ROOMS], axis=0) / STONE_LIFT
    out = img.copy()
    for y in range(12, FH):
        for x in range(FW):
            c = img[y, x]
            if c[3] == 0:
                continue
            if not leaf[y, x]:                      # arch, mortar joints, sill: all neutral (the tint colours them)
                g = min(255, round(luma(c) * STONE_LIFT))
                out[y, x, :3] = (g, g, g)
                continue
            if leaf[y, x] and recolour == 'iron' and colorsys.rgb_to_hsv(*(c[:3] / 255))[1] >= 0.15:
                c = np.array([*ironise(c), 255])
            out[y, x, :3] = np.clip(np.round(c[:3] / mean_kt), 0, 255)   # undo the mean stone-room tint
            out[y, x, 3] = 255                      # the leaf is opaque (the gate's gaps show its dark plate)
    hk = room_tint(HEADER_ROOM) / STONE_LIFT     # per channel, so the header comes back to its own colour under this tint
    out[:12, :, :3] = np.clip(np.round(hdr[:12, :, :3] / hk), 0, 255)
    out[:12, :, 3] = hdr[:12, :, 3]
    return out, leaf


def swing_leaf(f, f0, leaf, cols, width, trim, hinge_right, dark):
    """Paste `width` columns from the middle of `cols` (a leaf's columns) against its hinge, trimmed toward the free edge."""
    n = len(cols)
    width = min(width, n)
    src0 = (n - width) // 2
    for i in range(width):
        sx = cols[src0 + i]
        dx = cols[n - width + i] if hinge_right else cols[i]
        free = width - 1 - i if hinge_right else i      # 0 at the free edge
        t = round(trim * free / max(1, width - 1))
        rows = np.nonzero(leaf[:, dx])[0]
        if len(rows) == 0:
            continue
        top, bot = rows.min() + t, rows.max() - t
        srows = np.nonzero(leaf[:, sx])[0]
        for y in range(top, bot + 1):
            f[y, dx] = f0[y, sx] if leaf[y, sx] else f0[srows.min(), sx]
        f[top, dx, :3] = dark; f[bot, dx, :3] = dark
        if free == 0:
            f[top:bot + 1, dx, :3] = dark


def build(variant='stone'):
    leaf_src, swing, recolour = VARIANTS[variant]
    f0, leaf = neutral_frame0(leaf_src, recolour)
    frames = [f0]
    xs = np.nonzero(leaf.any(axis=0))[0]
    dark = tuple(int(v) for v in f0[40, LEAF_X0, :3])      # the leaf's own dark edge colour
    for width, trim in SWING:
        f = f0.copy()
        f[leaf] = 0
        if swing == 'single':
            swing_leaf(f, f0, leaf, list(xs), width, trim, True, dark)
        else:
            half = len(xs) // 2
            swing_leaf(f, f0, leaf, list(xs[:half]), width // 2, trim, False, dark)
            swing_leaf(f, f0, leaf, list(xs[half:]), width // 2, trim, True, dark)
        frames.append(f)
    f4 = f0.copy()
    f4[leaf] = 0
    frames.append(f4)
    f5 = f0.copy()
    f5[12:] = 0
    frames.append(f5)
    return frames


def build_sd2():
    """Sloped side twins: a colour map over door_sd2_leaf.png / door_sd2_square.png, so the alpha masks equal sd2's
    (doors.js cuts the wall from sd2's own masks). The square (the door's end post) becomes neutral stone at arch A's
    stone luma; the leaf stays oak (stone and plank styles) or turns iron (iron style), both undone by the mean
    stone-room tint like the N/S leaves. Outlines (luma <= 25) keep their colour, undone by the same tint."""
    leaf = np.asarray(Image.open(os.path.join(TILES, 'door_sd2_leaf.png')).convert('RGBA'))
    square = np.asarray(Image.open(os.path.join(TILES, 'door_sd2_square.png')).convert('RGBA'))
    arch = np.asarray(Image.open(os.path.join(SRC, 'arch_a.png')).convert('RGBA'))
    am = leaf_mask(arch)
    stone_l = np.median([luma(arch[y, x]) for y in range(12, FH) for x in range(FW)
                         if arch[y, x, 3] and not am[y, x] and is_stone(arch[y, x])])
    sq_l = np.median([luma(square[y, x]) for y in range(FH) for x in range(FW) if square[y, x, 3] and luma(square[y, x]) > 25])
    mean_kt = np.mean([room_tint(r) for r in STONE_ROOMS], axis=0) / STONE_LIFT

    def mapped(img, kind):
        out = img.copy()
        for y, x in zip(*np.nonzero(img[..., 3])):
            c = img[y, x, :3].astype(float)
            L = luma(c)
            if (kind == 'stone' or 20 <= x < 32) and L > 25:     # leaf frame 0 holds the square at x 20-31
                g = min(255, round(L * stone_l / sq_l * STONE_LIFT))
                out[y, x, :3] = (g, g, g)
                continue
            if kind == 'iron' and L > 25:
                c = ironise(c)
            out[y, x, :3] = np.clip(np.round(c / mean_kt), 0, 255)
        return out
    return {'door_sd2_leaf_stone.png': mapped(leaf, 'oak'), 'door_sd2_leaf_iron.png': mapped(leaf, 'iron'),
            'door_sd2_square_stone.png': mapped(square, 'stone')}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=TILES)
    ap.add_argument('--preview', help='also write a native-size preview strip per stone room (tint applied) here')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    sheets = {}
    for v in VARIANTS:
        sheet = np.zeros((FH, FW * 6, 4), dtype=np.uint8)
        for i, f in enumerate(build(v)):
            sheet[:, i * FW:(i + 1) * FW] = f
        sheets[v] = sheet
        path = os.path.join(args.out, f'door_eh_lodge_{v}_ns.png')
        Image.fromarray(sheet, 'RGBA').save(path)
        print('wrote', path, sheet.shape[1], 'x', sheet.shape[0])
    for name, img in build_sd2().items():
        path = os.path.join(args.out, name)
        Image.fromarray(img, 'RGBA').save(path)
        print('wrote', path, img.shape[1], 'x', img.shape[0])
    rooms = sorted(f[len('room_eh_lodge_'):-4] for f in os.listdir(ROOMS) if f.startswith('room_eh_lodge_') and f.endswith('.png'))
    for r in rooms:
        hx, clamped = tint_hex(room_tint(r))
        print(f'  tint {r:12s} {hx}{"  (clamped)" if clamped else ""}{"  stone room" if r in STONE_ROOMS else ""}')
    if args.preview:
        os.makedirs(args.preview, exist_ok=True)
        for r in STONE_ROOMS:
            hx, _ = tint_hex(room_tint(r))
            t = np.array([int(hx[i:i + 2], 16) for i in (1, 3, 5)]) / 255
            for v, sheet in sheets.items():
                tinted = sheet.copy().astype(float)
                tinted[..., :3] *= t
                Image.fromarray(np.round(tinted).astype(np.uint8), 'RGBA').save(os.path.join(args.preview, f'{v}_{r}.png'))


if __name__ == '__main__':
    sys.exit(main())
