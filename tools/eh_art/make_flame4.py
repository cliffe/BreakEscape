#!/usr/bin/env python3
"""Lodge light props and their 4-frame flame sheets (slice A2a). Deterministic PIL/numpy pixel work:
no AI tools and no resizing.

  python3 tools/eh_art/make_flame4.py [--out public/break_escape/assets/objects]

1. Base sprites: the chosen PixelLab candidates in tools/eh_art/a2_sources/ (48x48 canvases from
   create_image_pro_from_style, native size) are cropped to their opaque box by whole pixels, plus a 1 px
   transparent margin on the three sides a flame may lean into (animated props only).
2. Flame sheets (<key>_flame4.png, 4 frames side by side, each the size of the static sprite): every flame
   is a connected group of bright warm pixels. Frames are the base sprite with the flame's top rows moved
   by whole pixels: 0 as drawn, 1 leans left, 2 flicks the tip up one row, 3 leans right. Pixels are only
   moved, never recoloured or added, so every frame holds exactly the same pixels and the same mean
   luma (test/js/prop-animations.test.mjs and test/js/eh-lodge-flame-assets.test.mjs check it).
   Play at 4 fps = a 1 Hz loop, well under the 3 flashes a second limit.
The iron pole lantern keeps its flame inside the glass (too small to read), so it is static.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
OUT = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'objects')
SRC = os.path.join(HERE, 'a2_sources')

# texture key -> (source candidate, animated)
PROPS = {
    'spooky-candles-eh_lodge_stand':   ('gen2_c0.png', True),     # floor candle stand, 3 candles (vestry)
    'spooky-candles-eh_lodge_cluster': ('gen2_c1.png', True),     # candle cluster (undercroft)
    'torch-eh_lodge_wall':             ('gen2_c2.png', True),     # wall torch on a bracket
    'eh_lodge_iron_pole_lantern':      ('gen2_c3.png', False),    # floor lantern on an iron standard (quay), 40 px
    # A3: the same torch with the handle cut off below the bracket arm, by whole rows (a crop, never a resize):
    # 23 opaque rows + the 1 px top margin = 24 px, so a wall box can end on the back wall base at y 64.
    'torch-eh_lodge_wall_short':       ('gen2_c2.png', True, 23),
}


CUT_OUTLINE = (10, 6, 4, 255)      # the sprite's own darkest outline tone (0a0604, near the 050100 edge pixels)


def close_cut(im):
    """A sprite cut by whole rows has an open edge (the backplate and the arm just stop). Paint the outline colour
    along the new bottom row on every opaque pixel, so the cut reads as the bottom edge of the bracket."""
    im = im.copy()
    y = im.height - 1
    for x in range(im.width):
        if im.getpixel((x, y))[3]:
            im.putpixel((x, y), CUT_OUTLINE)
    return im


def base_sprite(name, animated, rows=None):
    im = Image.open(os.path.join(SRC, name)).convert('RGBA')
    box = im.getbbox()
    crop = im.crop(box)
    if rows:
        crop = close_cut(crop.crop((0, 0, crop.width, rows)))
    if not animated:
        return crop
    out = Image.new('RGBA', (crop.width + 2, crop.height + 1), (0, 0, 0, 0))
    out.paste(crop, (1, 1))
    return out


def flame_mask(a):
    return (a[..., 3] > 0) & (a[..., 0] >= 225) & (a[..., 0].astype(int) - a[..., 2].astype(int) >= 60)


def components(mask, mask_alpha):
    """8-connected groups of True pixels, each a list of (y, x)."""
    seen = np.zeros_like(mask)
    groups = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        stack = [(y0, x0)]
        seen[y0, x0] = True
        g = []
        while stack:
            y, x = stack.pop()
            g.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < mask.shape[0] and 0 <= xx < mask.shape[1] and mask[yy, xx] and not seen[yy, xx]:
                        seen[yy, xx] = True
                        stack.append((yy, xx))
        groups.append(g)
    # a flame has free air above its tip (wax highlights inside a candle body do not)
    def free_tip(g):
        top = min(y for y, _ in g)
        return all(y == 0 or not mask_alpha[y - 1, x] for y, x in g if y == top)
    return [g for g in groups if len(g) >= 3 and free_tip(g)]


def frame(a, groups, k):
    """Frame k of the base array a (H x W x 4)."""
    if k == 0:
        return a.copy()
    out = a.copy()
    for g in groups:
        ys = sorted({y for y, _ in g})
        h = len(ys)
        n_top = max(1, h // 3)
        top_rows = set(ys[:n_top])
        moved = [(y, x) for y, x in g if y in top_rows]
        if k == 2:
            tip = [(y, x) for y, x in g if y == ys[0]]
            if len(tip) > 2:
                continue
            moved, dy, dx = tip, -1, 0
        else:
            dy, dx = 0, (-1 if k == 1 else 1)
        cols = {(y, x): a[y, x].copy() for y, x in moved}
        targets = {(y + dy, x + dx) for y, x in moved}
        # leave the frame alone if a move would land on an opaque pixel that is not itself moving
        if any(not (0 <= ty < a.shape[0] and 0 <= tx < a.shape[1]) or (a[ty, tx, 3] > 0 and (ty, tx) not in cols) for ty, tx in targets):
            continue
        for y, x in moved:
            out[y, x] = 0
        for (y, x), c in cols.items():
            out[y + dy, x + dx] = c
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default=OUT)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    for key, (src, animated, *rest) in PROPS.items():
        im = base_sprite(src, animated, *rest)
        im.save(os.path.join(args.out, key + '.png'))
        print('wrote', key + '.png', im.size)
        if not animated:
            continue
        a = np.array(im)
        groups = components(flame_mask(a), a[..., 3] > 0)
        sheet = np.zeros((a.shape[0], a.shape[1] * 4, 4), dtype=np.uint8)
        for k in range(4):
            sheet[:, k * a.shape[1]:(k + 1) * a.shape[1]] = frame(a, groups, k)
        Image.fromarray(sheet, 'RGBA').save(os.path.join(args.out, key + '_flame4.png'))
        print('  flames:', len(groups), 'sheet', sheet.shape[1], 'x', sheet.shape[0])


if __name__ == '__main__':
    sys.exit(main())
