#!/usr/bin/env python3
"""Two candidate redraws of the sloped side door (sd2), for the owner to choose between. Deterministic pixel
work at native size (no AI tools, no resizing). Nothing here touches public/ or registers a door style.

  python3 tools/eh_art/make_sd2_redraws.py [--out tools/eh_art/sd2_redraws] [--review DIR]

Seam geometry (east room at world x = X, west room painted on top of the shared 32 px column), from the live
AFTER crop of test_sloped_door x640 w2e: below the door the wall column reads
    X+20..21 grey line | X+22..29 white stripe | X+30..31 grey line
and X+0..19 is the west room's wall. The old door (leaf x 0-19, square x 20-31) crosses that pattern.

(a) NARROW, door_sd2n_leaf.png / door_sd2n_square.png: 20 px wide, filling X+0..19 and ending on the grey line.
    Slope x 0-9 (rise 1 px per px), level block x 10-19 (8 core + 2 px right frame). Nothing is drawn at
    X+20..31, so the whole stripe pattern stays. Same 32x64 frame registration as sd2, so the engine
    placement is unchanged (x offset 0).
(b) TOP, door_sd2t_leaf.png / door_sd2t_square.png: the existing 32 px door, but the level block is cut back
    to X+22..29, the white stripe slot. Its top frame rows now sit between the grey lines, which show through
    at X+20..21 and X+30..31 (those columns are transparent in the sheets) so the cap and stripe carry on
    above, beside and below the door.

Review images: a.png, b.png, both.png at 4x NEAREST. The background is the AFTER crop with the door area
refilled (wood for X+0..19, the stripe for X+20..31), so only the door differs between panels.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_sd2_door as md  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'sd2_redraws')
FRAME_ROW0 = 32          # frame row 0 sits on crop row 32 (square top, frame row 12, lands on crop row 44)
X0 = 8                   # the east room's x is column 8 of the 48 px wide reference crops
SCALE = 4
STRIPE = {'grey': (20, 21, 30, 31), 'white': tuple(range(22, 30))}
DOOR_ROWS = (44, 127)    # crop rows the door and its wall cut occupy in the reference

# narrow door
N_CORE = 18              # core columns 0-17, the 2 px frame makes 18-19
N_GREY = 10              # slope runs x 0-9, level block x 10-19
N_SWING = [(8, 2), (6, 4), (4, 6), (3, 8)]


def build_narrow(ramp):
    """(leaf frames[5], square) as 32x64 images with the door in columns 0-19 only."""
    sheet = Image.open(md.DOOR_SHEET).convert('RGBA')
    panel_w = md.oak(sheet.crop((0, 0, 32, 32)).transpose(Image.FLIP_LEFT_RIGHT), ramp)
    p28 = panel_w.crop((0, 2, 32, 30))
    ring = (md.scaled(ramp[0], 0.7), md.scaled(ramp[1], 0.95))
    hole_col = md.scaled(ramp[0], 0.45)
    rise = lambda x: int(min(x, N_GREY))

    def place(img, ytop):
        out = md.blank()
        for x in range(N_CORE):
            out.paste(img.crop((x, 0, x + 1, img.size[1])), (x, ytop - rise(x)))
        return out

    full = place(p28, md.Y0 + 2)
    full_mask = md.mask_of(full)
    leaf_cols = np.arange(32)[None, :] < N_GREY
    frame_of = lambda c: c.crop((0, md.FRAME_TOP, 32, md.FRAME_TOP + md.FRAME_H))
    closed = frame_of(md.framed(full, ring))
    frames = [closed]
    sq_core = md.clip_x(full, lambda x: x >= N_GREY)
    square = md.clip_x(closed, lambda x: x >= N_GREY)
    hole = md.blank()
    md.paint(hole, full_mask & leaf_cols, hole_col)
    for w, off in N_SWING:
        edge = md.blank()
        for x in range(N_GREY - w, N_GREY):
            sx = x + off
            edge.paste(panel_w.crop((sx, 2, sx + 1, 30)), (x, md.Y0 + 2 - rise(x)))
        both = md.framed(md.compose(hole, edge, sq_core), ring)
        frames.append(frame_of(md.clip_x(both, lambda x: x < N_GREY)))
    return frames, square


def build_top(tiles=None):
    """The existing sd2 sheets with the level block cut back to X+22..29."""
    tiles = tiles or md.TILES
    leaf = Image.open(os.path.join(tiles, 'door_sd2_leaf.png')).convert('RGBA')
    square = Image.open(os.path.join(tiles, 'door_sd2_square.png')).convert('RGBA')
    keep = lambda x: 22 <= x <= 29
    frames = [leaf.crop((32 * i, 0, 32 * i + 32, 64)) for i in range(5)]
    frames[0] = md.clip_x(frames[0], lambda x: x < 20 or keep(x))
    return frames, md.clip_x(square, keep)


def sheet_of(frames):
    s = Image.new('RGBA', (32 * len(frames), 64), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.paste(f, (32 * i, 0))
    return s


def reference(name):
    return Image.open(os.path.join(OUT, 'ref_%s_native.png' % name)).convert('RGBA')


def old_door_alpha():
    """Mask (64 x 32, frame rows) of every pixel the current sd2 sheets can cover: all leaf frames and the square."""
    leaf = np.asarray(Image.open(os.path.join(md.TILES, 'door_sd2_leaf.png')).convert('RGBA'))[:, :, 3] > 0
    square = np.asarray(Image.open(os.path.join(md.TILES, 'door_sd2_square.png')).convert('RGBA'))[:, :, 3] > 0
    m = square.copy()
    for i in range(5):
        m |= leaf[:, 32 * i:32 * i + 32]
    return m


def clean_background():
    """The AFTER crop with the old door and its wall cut removed, as the finished wall would read: pixels the
    old door covered keep the wall above them (X+0..19 rows above the door copy column X+0, so the wall
    moulding carries on), the wood below the door is the rows 130-145 tile, and the stripe at X+20..31 blends
    from the colour above the door (row 40) to the colour below the cut (row 135)."""
    bg = reference('after')
    src = bg.copy().load()
    px = bg.load()
    r0, r1 = DOOR_ROWS
    covered = old_door_alpha()
    for y in range(r0, r1 + 1):
        for x in range(32):
            if x >= 20:
                t = (y - r0) / float(r1 - r0)
                a, b = src[X0 + x, 40], src[X0 + x, 135]
                px[X0 + x, y] = tuple(int(round(a[k] + (b[k] - a[k]) * t)) for k in range(4))
            elif y < 64:
                if covered[y - FRAME_ROW0, x] or True:
                    px[X0 + x, y] = src[X0, y]
            else:
                px[X0 + x, y] = src[X0 + x, 130 + (y - r0) % 16]
    return bg


def composite(leaf_frame, square, bg):
    c = bg.copy()
    layer = Image.new('RGBA', c.size, (0, 0, 0, 0))
    layer.paste(square, (X0, FRAME_ROW0), square)
    layer.alpha_composite(leaf_frame, (X0, FRAME_ROW0))
    c.alpha_composite(layer)
    return c


def panel(im, label, rows=140):
    """Native image to a 4x NEAREST panel with a label strip."""
    im = im.convert('RGB').crop((0, 0, im.size[0], rows))
    big = im.resize((im.size[0] * SCALE, im.size[1] * SCALE), Image.NEAREST)
    out = Image.new('RGB', (big.size[0], big.size[1] + 36), (30, 30, 36))
    out.paste(big, (0, 36))
    d = ImageDraw.Draw(out)
    try:
        font = ImageFont.load_default(size=12)
    except TypeError:
        font = ImageFont.load_default()
    for i, line in enumerate(label.split('\n')):
        d.text((4, 3 + 13 * i), line, fill=(235, 235, 235), font=font)
    return out


def hstack(panels, gap=6):
    w = sum(p.size[0] for p in panels) + gap * (len(panels) - 1)
    out = Image.new('RGB', (w, max(p.size[1] for p in panels)), (60, 60, 70))
    x = 0
    for p in panels:
        out.paste(p, (x, 0))
        x += p.size[0] + gap
    return out


def render_all(out_dir, review_dir):
    ramp = md.sample_ramp()
    n_frames, n_square = build_narrow(ramp)
    t_frames, t_square = build_top()
    os.makedirs(out_dir, exist_ok=True)
    sheet_of(n_frames).save(os.path.join(out_dir, 'door_sd2n_leaf.png'))
    n_square.save(os.path.join(out_dir, 'door_sd2n_square.png'))
    sheet_of(t_frames).save(os.path.join(out_dir, 'door_sd2t_leaf.png'))
    t_square.save(os.path.join(out_dir, 'door_sd2t_square.png'))
    if not review_dir:
        return
    os.makedirs(review_dir, exist_ok=True)
    bg = clean_background()
    pa = [panel(composite(n_frames[0], n_square, bg), '(a) narrow 20 px\nSHUT'),
          panel(composite(n_frames[4], n_square, bg), '(a) narrow 20 px\nOPEN')]
    pb = [panel(composite(t_frames[0], t_square, bg), '(b) 32 px, top redrawn\nSHUT'),
          panel(composite(t_frames[4], t_square, bg), '(b) 32 px, top redrawn\nOPEN')]
    hstack(pa).save(os.path.join(review_dir, 'a.png'))
    hstack(pb).save(os.path.join(review_dir, 'b.png'))
    before, after = reference('before'), reference('after')
    both = hstack([panel(before, 'current door, BEFORE fix\nshut'), panel(after, 'current door, AFTER fix\nshut')] + pa + pb)
    both.save(os.path.join(review_dir, 'both.png'))


def register(tiles=None):
    """Write the (b) top-redrawn sheets over the registered sd2 sheets (same keys, same 32x64 frames), then
    rebuild the light variants from them with make_lodge_door_light, so nothing is hand edited. Run from the
    pristine oak sheets or from already registered ones: build_top() clips idempotently."""
    tiles = tiles or md.TILES
    frames, square = build_top(tiles)
    sheet_of(frames).save(os.path.join(tiles, 'door_sd2_leaf.png'))
    square.save(os.path.join(tiles, 'door_sd2_square.png'))
    import make_lodge_door_light as ml
    ml.build(tiles)
    return tiles


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--review', default=None, help='directory for a.png, b.png and both.png')
    ap.add_argument('--register', action='store_true', help='write the (b) sheets into assets/tiles and rebuild the light variants')
    args = ap.parse_args()
    if args.register:
        print('registered (b) sheets and light variants in', register())
        return
    render_all(args.out, args.review)
    print('wrote sheets to', args.out)


if __name__ == '__main__':
    main()
