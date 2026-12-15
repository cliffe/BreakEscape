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
SRC4 = os.path.join(HERE, 'a4_sources')
SRC6 = os.path.join(HERE, 'a6_sources')

# texture key -> (source candidate, animated)
PROPS = {
    'spooky-candles-eh_lodge_stand':   ('gen2_c0.png', True),     # floor candle stand, 3 candles (vestry)
    'spooky-candles-eh_lodge_cluster': ('gen2_c1.png', True),     # candle cluster (undercroft)
    'torch-eh_lodge_wall':             ('gen2_c2.png', True),     # wall torch on a bracket
    'eh_lodge_iron_pole_lantern':      ('gen2_c3.png', False),    # floor lantern on an iron standard (quay), 40 px
    # A3: the same torch with the handle cut off below the bracket arm, by whole rows (a crop, never a resize):
    # 23 opaque rows + the 1 px top margin = 24 px, so a wall box can end on the back wall base at y 64.
    'torch-eh_lodge_wall_short':       ('gen2_c2.png', True, 23),
    # A4 (quay and porch props, a4_sources/cand, create_image_pro_from_style 0ee6e206). Names starting 'a4/' are read
    # from a4_sources. The storm lantern is the only animated one: its flame sits inside the glass, so it flickers
    # by whole-pixel swaps (see frame_glass). No key contains lamp or post.
    'eh_lodge_storm_lantern':        ('a4/cand/c3.png', True),      # lit hurricane lantern on the quay floor, 22x40
    'eh_lodge_caged_lantern':          ('a4/cand/c2.png', False),     # caged iron lantern for the porch wall, 18x36
    'eh_lodge_net_stack':              ('a4/cand/c6.png', False),     # heap of netting, 47x40
    'eh_lodge_cask':                   ('a4/cand/c11.png', False),    # hooped cask, 29x40
    'eh_lodge_stool':                  ('a4/cand/c15.png', False),    # three-legged seat, 25x35
    'eh_lodge_stick_stand':             ('a4/cand/c17.png', False),    # stand of walking sticks and boathooks, 39x47
}
# A6 (vestry and library props; a6_sources/cand_v = create_image_pro_from_style 4bbbdb98, cand_l = 1dd8ccf4, both
# native 64x64 candidates cropped to their opaque box). Names starting 'a6/' are read from a6_sources. The candelabra is
# the work/L library candelabra (a6_sources/candelabra_src.png), animated like the A2 stands. The reading table's key keeps
# the word lamp on purpose: lighting.js adds its own warm emitter for it (no `lights` entry).
PROPS.update({
    'eh_lodge_pew':                 ('a6/cand_v/c1.png', False),   # tarred-wood pew, 45x45
    'eh_lodge_kneeler_stack':       ('a6/cand_v/c4.png', False),   # stack of padded kneelers
    'eh_lodge_chair_stack':         ('a6/cand_v/c6.png', False),   # folding chairs leaning together
    'eh_lodge_reading_table_lamp':  ('a6/cand_l/c0.png', False),   # reading table, open book, green shaded lamp
    'eh_lodge_tall_lantern':        ('a6/cand_l/c2.png', False),   # tall iron lantern with a candle inside
    'eh_lodge_periodicals_rack':    ('a6/cand_l/c3.png', False),   # magazine and newspaper rack
    'eh_lodge_globe':               ('a6/cand_l/c8.png', False),   # floor globe
    'eh_lodge_exec_desk':           ('a6/cand_l/c9.png', False),   # writing desk with papers and a quill
    'spooky-candles-eh_lodge_candelabra': ('a6/candelabra_src.png', True),   # three-candle iron candelabra
})
GLASS = {'eh_lodge_storm_lantern'}     # flame inside glass: animate with frame_glass, not frame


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
    im = Image.open(os.path.join(SRC4, name[3:]) if name.startswith('a4/') else os.path.join(SRC6, name[3:]) if name.startswith('a6/') else os.path.join(SRC, name)).convert('RGBA')
    box = im.getbbox()
    crop = im.crop(box)
    if rows:
        crop = close_cut(crop.crop((0, 0, crop.width, rows)))
    if not animated:
        return crop
    out = Image.new('RGBA', (crop.width + 2, crop.height + 1), (0, 0, 0, 0))
    out.paste(crop, (1, 1))
    return out


ORANGE_FLAME = {'spooky-candles-eh_lodge_candelabra': (219, 146, 66)}   # flame edge colour of a sprite whose flames are not >= 225 red


def flame_mask(a, rgb=None):
    if rgb:
        return (a[..., 3] > 0) & (a[..., 0] == rgb[0]) & (a[..., 1] == rgb[1]) & (a[..., 2] == rgb[2])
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


def core_mask(a):
    """The brightest yellow pixels (the flame core) of a lantern sprite."""
    return (a[..., 3] > 0) & (a[..., 0] >= 240) & (a[..., 1] >= 190)


def frame_glass(a, k):
    """Frame k of a lantern whose flame sits inside glass (there is no free air above it for `frame`). The flame core
    (the connected bright group with the lowest centre of the two or three groups, else all core pixels) moves by
    whole pixels: 0 as drawn, 1 one px left, 2 one px up, 3 one px right. Each pixel it lands on is swapped into the
    cell it left, so the frame holds exactly the same pixels (same mean luma) and no outline or empty cell is touched."""
    if k == 0:
        return a.copy()
    dy, dx = {1: (0, -1), 2: (-1, 0), 3: (0, 1)}[k]
    core = core_mask(a)
    groups = components(core, np.zeros_like(core))
    if not groups:
        return a.copy()
    g = min(groups, key=lambda grp: sum(y for y, _ in grp) / len(grp))   # the upper group is the flame, the lower the glow block
    def lands(y, x):
        return 0 <= y < a.shape[0] and 0 <= x < a.shape[1] and a[y, x, 3] > 0 and a[y, x, :3].astype(int).sum() > 300
    cells = set(g)
    for _ in range(len(g)):       # drop flame pixels whose target is empty or outline, until every move is clean
        keep = {(y, x) for y, x in cells if (y + dy, x + dx) in cells or lands(y + dy, x + dx)}
        if keep == cells:
            break
        cells = keep
    if len(cells) < 3:
        return a.copy()
    targets = {(y + dy, x + dx) for y, x in cells}
    gone = sorted(cells - targets)          # cells the flame leaves
    came = sorted(targets - cells)          # cells the flame enters
    out = a.copy()
    for (ty, tx), (sy, sx) in zip(came, gone):
        out[sy, sx], out[ty, tx] = a[ty, tx].copy(), a[sy, sx].copy()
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
        groups = components(flame_mask(a, ORANGE_FLAME.get(key)), a[..., 3] > 0)
        sheet = np.zeros((a.shape[0], a.shape[1] * 4, 4), dtype=np.uint8)
        for k in range(4):
            sheet[:, k * a.shape[1]:(k + 1) * a.shape[1]] = frame_glass(a, k) if key in GLASS else frame(a, groups, k)
        Image.fromarray(sheet, 'RGBA').save(os.path.join(args.out, key + '_flame4.png'))
        print('  flames:', len(groups), 'sheet', sheet.shape[1], 'x', sheet.shape[0])


if __name__ == '__main__':
    sys.exit(main())
