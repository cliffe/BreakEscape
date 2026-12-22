#!/usr/bin/env python3
"""Draw the notice-paper 9-slice frames and the brass pin as native-size pixel art.

The notes viewer, the Mission Brief and written or posted observations (notices, posters,
letters, signs) show their text on a sheet of paper in the style of the porch notice
(assets/objects/lodge_pinned_notice1.png). The sheet is a 9-slice (CSS border-image) at a
whole-number scale; the pin is its own image so slicing never stretches it.

Outputs (public/break_escape/assets/mini-games/):
  notice_aged.png   tan sheet, torn and burnt edges          64x64, slice 8
  notice_paper.png  plain off-white sheet, nearly straight   64x64, slice 8
  notice_pin.png    brass drawing pin, with its hard shadow   9x9

Every edge and the centre repeat with a period of TILE pixels, so border-image-repeat: repeat
shows them at an exact multiple of the art. No writing is drawn: the real text goes on top.
Deterministic (fixed seeds), so a re-run gives the same bytes.

Usage: python3 tools/draw_notice_paper.py [--out DIR] [--preview SCALE]
"""
import argparse
import os
import random

from PIL import Image

SLICE = 8          # corner size (CSS border-image-slice)
TILE = 48          # period of the edges and the centre
SIZE = SLICE * 2 + TILE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'mini-games')

LOOKS = {
    'aged': {
        'seed': 7,
        'base': (226, 199, 150),
        'light': (236, 214, 171),
        'speckle': (207, 174, 120),
        'stain': (221, 193, 143),
        'edge': (92, 56, 30),       # burnt rim
        'edge2': (168, 122, 69),    # scorched band inside the rim
        'edge2_rate': 0.55,
        'shadow': (24, 14, 8, 170),
        'tear': [0, 1, 2, 3],       # how deep the tear bites, in pixels
        'tear_weights': [3, 4, 3, 2],
        'stains': 4,
        'change_rate': 0.6,
        'light_rate': 0.07,
        'speckle_rate': 0.05,
        'corner_cut': 3,
    },
    'paper': {
        'seed': 11,
        'base': (242, 238, 227),
        'light': (248, 246, 239),
        'speckle': (228, 222, 206),
        'stain': (236, 231, 218),
        'edge': (176, 168, 150),
        'edge2': (226, 220, 205),
        'edge2_rate': 0.25,
        'shadow': (10, 10, 14, 150),
        'tear': [0, 1],
        'tear_weights': [6, 1],
        'stains': 0,
        'change_rate': 0.12,
        'light_rate': 0.05,
        'speckle_rate': 0.025,
        'corner_cut': 1,
    },
}


def periodic_profile(rng, look):
    """Tear depth for one side: TILE values, read with (pos - SLICE) mod TILE, so it repeats.
    Neighbouring values differ by at most one pixel, wrap included, so the edge stays ragged
    without single-pixel spikes."""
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


def texture(rng, look):
    """TILE x TILE paper surface, repeating in both directions."""
    tex = [[look['base'] for _ in range(TILE)] for _ in range(TILE)]
    for _ in range(look['stains']):
        cx, cy = rng.randrange(TILE), rng.randrange(TILE)
        r = rng.choice([4, 5, 6])
        for y in range(TILE):
            for x in range(TILE):
                dx = min(abs(x - cx), TILE - abs(x - cx))
                dy = min(abs(y - cy), TILE - abs(y - cy))
                if dx * dx + dy * dy <= r * r:
                    tex[y][x] = look['stain']
    for y in range(TILE):
        for x in range(TILE):
            roll = rng.random()
            if roll < look['light_rate']:
                tex[y][x] = look['light']
            elif roll < look['light_rate'] + look['speckle_rate']:
                tex[y][x] = look['speckle']
    return tex


def draw_sheet(name):
    look = LOOKS[name]
    rng = random.Random(look['seed'])
    sides = {s: periodic_profile(rng, look) for s in ('top', 'bottom', 'left', 'right')}
    tex = texture(rng, look)
    idx = lambda p: (p - SLICE) % TILE
    last = SIZE - 1
    shadow_pad = 1  # the hard shadow takes the last column and row

    def paper(x, y):
        if not (0 <= x < SIZE and 0 <= y < SIZE):
            return False
        if y < sides['top'][idx(x)] or x < sides['left'][idx(y)]:
            return False
        if y > last - shadow_pad - sides['bottom'][idx(x)]:
            return False
        if x > last - shadow_pad - sides['right'][idx(y)]:
            return False
        # chamfered corners (drawn steps, not a CSS radius)
        cut = look['corner_cut']
        far = last - shadow_pad
        for cx, cy in ((0, 0), (far, 0), (0, far), (far, far)):
            if abs(x - cx) + abs(y - cy) < cut:
                return False
        return True

    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    px = img.load()
    for y in range(SIZE):
        for x in range(SIZE):
            if paper(x, y):
                rim = any(not paper(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                near = any(not paper(x + dx, y + dy) for dx in (-2, -1, 0, 1, 2) for dy in (-2, -1, 0, 1, 2)
                           if abs(dx) + abs(dy) <= 2)
                if rim:
                    px[x, y] = look['edge'] + (255,)
                elif near and rng.random() < look['edge2_rate']:
                    px[x, y] = look['edge2'] + (255,)
                else:
                    px[x, y] = tex[idx(y)][idx(x)] + (255,)
            elif paper(x - 1, y - 1):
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
