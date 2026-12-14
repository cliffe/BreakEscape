#!/usr/bin/env python3
"""SD2 sloped side door assets (R4 slice S5). Deterministic, pure PIL/numpy pixel work: no AI tools and
no resizing (only crops, pastes and per-column shifts).

  python3 tools/eh_art/make_sd2_door.py [--slope 1.0] [--out public/break_escape/assets/tiles]

Writes
  door_sd2_leaf.png    5 frames of 32x64 in a row (160x64): 0 shut (leaf + square), 1-3 swing,
                       4 open (dark hole plus a 3 px leaf edge). Frames 1-4 hold the leaf side only (x 0-19):
                       the square is its own image, so it stays in place while the leaf swings.
  door_sd2_square.png  one 32x64 frame in the same registration, square only (x 20-31).

Frame row = room-local y - 32 for a lone door centred at local row 80 (doorY - 48 .. doorY + 15).

Geometry, from the owner's SD2 square mock (make_sd2b.py / make_r4_door.py):
  - the leaf rises int(slope * x) px for x 0-19, then the block x 20-31 is level (12 px wide);
  - the door keeps the original 32 px height including its 2 px dark frame (a 28 row panel plus the frame).

Colours: the five-step ramp is sampled from the oak wall tops of the built shell sheet (printed on every run).
To colour a variant, pass --ramp r,g,b:r,g,b:... (five dark-to-light colours) and a different --prefix.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TILES = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'tiles')
SHELL = os.path.join(TILES, 'rooms', 'room_eh_layer_shell.png')
DOOR_SHEET = os.path.join(TILES, 'door_side_sheet_32.png')
WALL_TOP = (32, 16, 288, 56)       # the oak wall-top frieze of the 320x320 shell sheet (x0, y0, x1, y1)
GREY = 20                          # x where the slope ends and the square block starts (leaf is x 0-19)
Y0 = 64                            # local row of the door's top at x = 0 (door centre 80)
CH = 128                           # working canvas height (room-local rows 0-127)
FRAME_TOP = 32                     # frame row 0 = local row 32
FRAME_H = 64
SQUARE_W = 12                      # x 20-31, fixed by the owner's mock
SQUARE_H = 32                      # rows including the frame, fixed by the mock
# swing frames 1-3 and open frame 4: (visible leaf width up to the hinge at x 19, source column offset in the panel)
SWING = [(14, 2), (9, 5), (6, 7), (3, 9)]


def sample_ramp(sheet=SHELL, box=WALL_TOP):
    """Five dark-to-light colours from the oak wall tops: two shadow steps and three sampled oak steps."""
    reg = Image.open(sheet).convert('RGBA').crop(box)
    cols = np.array([p[:3] for p in reg.getdata() if p[3] == 255], dtype=float)
    lum = cols @ np.array([0.30, 0.59, 0.11])
    order = np.argsort(lum, kind='stable')
    cols = cols[order]
    n = len(cols)
    pick = lambda q: tuple(int(round(v)) for v in cols[min(n - 1, int(q * n))])
    dark = cols[0]
    shadow = lambda f: tuple(int(round(v * f)) for v in dark)
    return [shadow(0.28), shadow(0.55), pick(0.10), pick(0.55), pick(0.98)]


def parse_ramp(text):
    ramp = [tuple(int(v) for v in c.split(',')) for c in text.split(':')]
    assert len(ramp) == 5 and all(len(c) == 3 for c in ramp), 'ramp needs 5 colours r,g,b'
    return ramp


def scaled(col, f):
    return tuple(int(round(v * f)) for v in col)


def oak(im, ramp):
    """Recolour by luminance into the ramp (the same bucketing the original mock used)."""
    im = im.copy()
    px = im.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            lum = (r * 30 + g * 59 + b * 11) // 100
            px[x, y] = ramp[min(4, lum * 5 // 256)] + (a,)
    return im


def blank():
    return Image.new('RGBA', (32, CH), (0, 0, 0, 0))


def mask_of(im):
    return np.asarray(im)[:, :, 3] > 0


def dilate(m, n):
    for _ in range(n):
        p = np.pad(m, 1)
        m = m | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def paint(layer, mask, col):
    px = layer.load()
    ys, xs = np.nonzero(mask)
    for y, x in zip(ys, xs):
        px[x, y] = col + (255,)


def compose(*layers):
    c = blank()
    for layer in layers:
        c.alpha_composite(layer)
    return c


def framed(layer, ring):
    """2 px dark reveal round the door shape: outer ring near black, inner ring dark brown."""
    m = mask_of(layer)
    m1, m2 = dilate(m, 1), dilate(m, 2)
    ring_l = blank()
    paint(ring_l, m2 & ~m1, ring[0])
    paint(ring_l, m1 & ~m, ring[1])
    return compose(ring_l, layer)


def clip_x(im, keep):
    """Keep only the columns for which keep(x) is true."""
    a = np.asarray(im).copy()
    for x in range(32):
        if not keep(x):
            a[:, x, :] = 0
    return Image.fromarray(a)


def build(slope, ramp):
    """Returns (leaf_frames[5] as 32x64 images, square as a 32x64 image)."""
    sheet = Image.open(DOOR_SHEET).convert('RGBA')
    panel_w = oak(sheet.crop((0, 0, 32, 32)).transpose(Image.FLIP_LEFT_RIGHT), ramp)   # east wall: flipped
    p28 = panel_w.crop((0, 2, 32, 30))      # 28 rows, so the 2 px frame lands inside the original 32 px
    ring = (scaled(ramp[0], 0.7), scaled(ramp[1], 0.95))
    hole_col = scaled(ramp[0], 0.45)

    def rise(x):
        return int(slope * min(x, GREY))

    def place(img, ytop, cols=None, src_off=0, x_lo=0):
        out = blank()
        for x in range(x_lo, 32):
            sx = x + src_off
            if sx > 31:
                continue
            out.paste(img.crop((sx, 0, sx + 1, img.size[1])), (x, ytop - rise(x)))
        return out

    full = place(p28, Y0 + 2)
    full_mask = mask_of(full)
    leaf_cols = np.arange(32)[None, :] < GREY

    def frame_of(canvas):
        return canvas.crop((0, FRAME_TOP, 32, FRAME_TOP + FRAME_H))

    closed = frame_of(framed(full, ring))
    frames = [closed]
    # the square block: shape of the full door at x >= GREY
    sq_core = clip_x(full, lambda x: x >= GREY)
    square = clip_x(closed, lambda x: x >= GREY)    # cut from the shut frame, so it matches it exactly
    # In the mock the frame around the open door is drawn round leaf + square together, so build that
    # composite, then keep the leaf side only.
    hole = blank()
    paint(hole, full_mask & leaf_cols, hole_col)
    for w, off in SWING:
        x_lo = GREY - w
        edge = blank()
        for x in range(x_lo, GREY):
            sx = x + off
            edge.paste(panel_w.crop((sx, 2, sx + 1, 30)), (x, Y0 + 2 - rise(x)))
        both = framed(compose(hole, edge, sq_core), ring)
        frames.append(frame_of(clip_x(both, lambda x: x < GREY)))
    return frames, square


def measure(frames, square):
    """Lowest and highest opaque row per column over all leaf frames and the square (frame rows)."""
    lows, highs = [], []
    for x in range(32):
        low, high = -1, 99
        for im in frames + [square]:
            col = np.asarray(im)[:, x, 3]
            ys = np.nonzero(col)[0]
            if len(ys):
                low, high = max(low, int(ys.max())), min(high, int(ys.min()))
        lows.append(low)
        highs.append(high)
    return lows, highs


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--slope', type=float, default=1.0)
    ap.add_argument('--out', default=TILES)
    ap.add_argument('--prefix', default='door_sd2', help='file prefix, so a colour variant sits beside the default')
    ap.add_argument('--ramp', help='five dark-to-light colours r,g,b:r,g,b:... instead of the sampled oak')
    ap.add_argument('--sheet', default=SHELL, help='built room sheet to sample the oak wall tops from')
    args = ap.parse_args()
    sampled = sample_ramp(args.sheet)
    print('sampled oak ramp (dark to light):', sampled)
    ramp = parse_ramp(args.ramp) if args.ramp else sampled
    if args.ramp:
        print('using --ramp:', ramp)
    frames, square = build(args.slope, ramp)
    lows, highs = measure(frames, square)
    assert min(highs) >= 0, 'door rises above the 64 row frame at this slope'
    assert lows[0] <= FRAME_H - 1, 'door runs below the frame'
    sq_rows = [(highs[x], lows[x]) for x in range(GREY, 32)]
    assert len(set(sq_rows)) == 1, 'square must be level'
    height = sq_rows[0][1] - sq_rows[0][0] + 1
    print('square: x %d-%d (%d wide), frame rows %d-%d (%d high)' % (GREY, 31, SQUARE_W, sq_rows[0][0], sq_rows[0][1], height))
    assert height == SQUARE_H, 'square must stay %d rows including its frame (mock), got %d' % (SQUARE_H, height)
    os.makedirs(args.out, exist_ok=True)
    sheet = Image.new('RGBA', (32 * 5, FRAME_H), (0, 0, 0, 0))
    for i, im in enumerate(frames):
        sheet.paste(im, (32 * i, 0))
    sheet.save(os.path.join(args.out, args.prefix + '_leaf.png'))
    square.save(os.path.join(args.out, args.prefix + '_square.png'))
    print('wrote', os.path.join(args.out, args.prefix + '_leaf.png'), 'and', os.path.join(args.out, args.prefix + '_square.png'))


if __name__ == '__main__':
    sys.exit(main())
