#!/usr/bin/env python3
"""Draw the notice-paper 9-slice frames and the brass pin as native-size pixel art.

The notes viewer, the Mission Brief and written or posted observations (notices, posters,
letters, signs) show their text on a sheet of paper in the style of the porch notice
(assets/objects/lodge_pinned_notice1.png). The sheet is a 9-slice (CSS border-image) at a
whole-number scale; the pin is its own image so slicing never stretches it.

Outputs (public/break_escape/assets/mini-games/):
  notice_aged.png   tan sheet, burnt corners, torn edges, two larger tears   128x128, slice 16
  notice_paper.png  plain off-white sheet, straight edge, one dog-eared corner   128x128, slice 16
  notice_pin.png    brass drawing pin, with its hard shadow   9x9

The edges and the centre repeat with a period of TILE pixels (border-image-repeat: repeat) and are
nearly flat, so text sits on them and no repeat shows; the burns, tears and the dog-ear live in
the corner slices, which are drawn once. No writing is drawn: the real text goes on top.
Deterministic (fixed seeds), so a re-run gives the same bytes.

Usage: python3 tools/draw_notice_paper.py [--out DIR] [--preview SCALE]
"""
import argparse
import os
import random

from PIL import Image

SLICE = 16         # corner size (CSS border-image-slice); the corners hold the burns and tears
TILE = 96          # period of the edges and the centre: long, so a repeat is not seen
SIZE = SLICE * 2 + TILE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'mini-games')

LOOKS = {
    'aged': {
        'seed': 7,
        'base': (229, 205, 160),
        'mark': (219, 193, 146),      # faint, sparse marks behind the text
        'mark_rate': 0.006,
        # from the rim inwards: charred, burnt, scorched, browned, then the base
        'levels': [(52, 30, 16), (94, 56, 29), (140, 92, 50), (178, 132, 82), (205, 172, 120), (218, 190, 141)],
        'depth_scale': 1.35,          # how fast the burn fades from the rim
        'noise': 1.3,                 # ragged boundary between burn levels
        'corner_burn': 10.0,          # extra burn reaching in from each corner
        'corner_radius': 15,
        'shadow': (24, 14, 8, 170),
        'tear': [0, 1, 2],            # gentle rag along the long edges
        'tear_weights': [5, 4, 1],
        'change_rate': 0.45,
        'corner_cut': 4,
        # larger tears, all in corner slices so they never repeat: (side, start, length, depth)
        # start counts along the side from its top or left end, in art pixels
        'tears': [('left', SLICE + TILE + 1, 12, 8), ('bottom', SLICE + TILE + 2, 9, 6)],
        'dog_ear': 0,
    },
    'paper': {
        'seed': 11,
        'base': (244, 241, 232),
        'mark': (236, 232, 221),
        'mark_rate': 0.003,
        'levels': [(150, 144, 130), (228, 223, 210)],
        'depth_scale': 1.0,
        'noise': 0.0,
        'corner_burn': 0.0,
        'corner_radius': 0,
        'shadow': (10, 10, 14, 150),
        'tear': [0],
        'tear_weights': [1],
        'change_rate': 0.0,
        'corner_cut': 1,
        'tears': [],
        'dog_ear': 9,                 # one corner folded over, bottom right
        'flap': (226, 221, 207),
    },
}


def periodic_profile(rng, look):
    """Rag depth for one side: TILE values, read with (pos - SLICE) mod TILE, so it repeats.
    Neighbouring values differ by at most one pixel, wrap included."""
    while True:
        vals = [rng.choices(look['tear'], look['tear_weights'])[0]]
        for _ in range(TILE - 1):
            prev = vals[-1]
            if rng.random() > look['change_rate']:
                vals.append(prev)
                continue
            options = [v for v in look['tear'] if abs(v - prev) <= 1]
            weights = [look['tear_weights'][look['tear'].index(v)] for v in options]
            vals.append(rng.choices(options, weights)[0])
        if abs(vals[0] - vals[-1]) <= 1:
            return vals


def tear_bite(side, start, length, depth):
    """Pixels removed by one stepped tear: deepest in the middle, square steps to the ends."""
    out = set()
    last = SIZE - 2  # the last column and row are the shadow
    for i in range(length):
        edge_dist = min(i, length - 1 - i)
        d = min(depth, 1 + edge_dist * 2)
        for k in range(d):
            pos = start + i
            if side == 'left':
                out.add((k, pos))
            elif side == 'right':
                out.add((last - k, pos))
            elif side == 'top':
                out.add((pos, k))
            else:
                out.add((pos, last - k))
    return out


def draw_sheet(name):
    look = LOOKS[name]
    rng = random.Random(look['seed'])
    sides = {s: periodic_profile(rng, look) for s in ('top', 'bottom', 'left', 'right')}
    idx = lambda p: (p - SLICE) % TILE
    last = SIZE - 1
    far = last - 1  # the hard shadow takes the last column and row
    bites = set()
    for t in look['tears']:
        bites |= tear_bite(*t)
    ear = look['dog_ear']

    def sheet(x, y):
        if not (0 <= x <= far and 0 <= y <= far):
            return False
        if (x, y) in bites:
            return False
        if y < sides['top'][idx(x)] or x < sides['left'][idx(y)]:
            return False
        if y > far - sides['bottom'][idx(x)] or x > far - sides['right'][idx(y)]:
            return False
        cut = look['corner_cut']
        for cx, cy in ((0, 0), (far, 0), (0, far), (far, far)):
            if abs(x - cx) + abs(y - cy) < cut:
                return False
        if ear and (far - x) + (far - y) < ear:
            return False  # folded away
        return True

    # distance from the nearest gap in the sheet, for the burn and the rim
    depth = {}
    frontier = []
    for y in range(SIZE):
        for x in range(SIZE):
            if sheet(x, y) and any(not sheet(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                depth[(x, y)] = 0
                frontier.append((x, y))
    d = 0
    while frontier and d < 10:
        d += 1
        nxt = []
        for (x, y) in frontier:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in depth and sheet(*q):
                    depth[q] = d
                    nxt.append(q)
        frontier = nxt

    levels = look['levels']
    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    px = img.load()
    for y in range(SIZE):
        for x in range(SIZE):
            if sheet(x, y):
                dd = depth.get((x, y), 99)
                lvl = dd * look['depth_scale']
                if look['corner_radius']:
                    r = min(((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 for cx, cy in ((0, 0), (far, 0), (0, far), (far, far)))
                    lvl -= look['corner_burn'] * max(0.0, 1 - r / look['corner_radius'])
                if dd > 0:
                    lvl += (rng.random() - 0.5) * look['noise']
                lvl = 0 if dd == 0 else max(1 if look['noise'] else 0, int(lvl))
                if lvl < len(levels):
                    col = levels[lvl]
                elif rng.random() < look['mark_rate']:
                    col = look['mark']
                else:
                    col = look['base']
                px[x, y] = col + (255,)
            elif sheet(x - 1, y - 1):
                px[x, y] = look['shadow']
    if ear:
        # the folded flap: the cut-off corner mirrored over the fold line, its back a shade darker
        for y in range(SIZE):
            for x in range(SIZE):
                a, b = far - x, far - y
                if 0 <= a <= ear and 0 <= b <= ear and a + b >= ear:
                    rim = a + b == ear or a == ear or b == ear or a == 0 or b == 0
                    px[x, y] = (levels[0] if rim else look['flap']) + (255,)
        # hard shadow under the flap's diagonal, on the cut-away corner
        for y in range(SIZE):
            for x in range(SIZE):
                a, b = far - x, far - y
                if a >= 0 and b >= 0 and a + b == ear - 1 and px[x, y][3] == 0:
                    px[x, y] = look['shadow']
    return img


def draw_pin():
    """A brass drawing pin seen from above: 7px head, highlight top-left, shadow down-right."""
    img = Image.new('RGBA', (9, 9), (0, 0, 0, 0))
    px = img.load()
    rim, body, hi, glint = (110, 78, 22, 255), (200, 155, 46, 255), (240, 210, 104, 255), (255, 246, 196, 255)
    shadow = (20, 12, 6, 160)
    head = set()
    for y in range(7):
        for x in range(7):
            if (x - 3) ** 2 + (y - 3) ** 2 <= 10:
                head.add((x, y))
    for (x, y) in head:
        sx, sy = x + 2, y + 2
        if (sx - 2, sy - 2) in head and (sx, sy) not in head:
            px[sx, sy] = shadow
    for (x, y) in head:
        edge = any((x + dx, y + dy) not in head for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        px[x, y] = rim if edge else body
    for (x, y) in ((2, 2), (3, 2), (2, 3)):
        px[x, y] = hi
    px[2, 2] = glint
    return img


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--preview', type=int, default=0, help='also write *_preview.png at this scale to the out dir')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    made = {'notice_aged.png': draw_sheet('aged'), 'notice_paper.png': draw_sheet('paper'), 'notice_pin.png': draw_pin()}
    for fname, img in made.items():
        path = os.path.join(args.out, fname)
        img.save(path, optimize=True)
        print(path, img.size)
        if args.preview:
            big = img.resize((img.width * args.preview, img.height * args.preview), Image.NEAREST)
            big.save(os.path.join(args.out, fname.replace('.png', '_preview.png')))


if __name__ == '__main__':
    main()
