#!/usr/bin/env python3
"""Draw the two small found-note sprites as native-size pixel art.

A note the player finds (a scenario item drawn with notes5, the picture with the word "Notes"
on it) is shown with one of these instead, matched to the sheet it opens on
(tools/draw_notice_paper.py): notes5 stays the player's own Notepad only.

Outputs (public/break_escape/assets/objects/):
  found_note_paper.png  off-white sheet, grey edge, dog-eared corner, blue handwriting   19x24
  found_note_aged.png   tan sheet, burnt rim and corner, torn foot, brown handwriting     19x24

Each is an 18x23 sheet with a 1 px hard shadow right and below, so it reads as paper on a dark
tray and on a pale desk. No anti-aliasing, no resizing. Deterministic (fixed seeds), so a
re-run gives the same bytes.

Usage: python3 tools/draw_found_notes.py [--out DIR] [--preview SCALE]
"""
import argparse
import os
import random

from PIL import Image

W, H = 18, 23                 # the sheet; the canvas adds the 1 px shadow
SHADOW = (10, 10, 14, 150)    # the notice sheets' hard shadow

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'break_escape', 'assets', 'objects')

LOOKS = {
    'paper': {
        'seed': 3,
        'base': (244, 241, 232),   # notice_paper.png's centre
        'shade': (228, 223, 210),  # its inner shade
        'edge': (120, 114, 102),   # darker than the sheet's rim so the note holds on a pale desk
        'ink': (58, 72, 112),
        'ink_light': (120, 130, 160),
    },
    'aged': {
        'seed': 5,
        'base': (229, 205, 160),   # notice_aged.png's centre
        'shade': (205, 172, 120),
        'edge': (94, 56, 29),
        'char': (52, 30, 16),
        'scorch': (178, 132, 82),
        'ink': (92, 58, 30),
        'ink_light': (150, 112, 70),
    },
}


def handwriting(px, look, rng, left, right, top, bottom):
    """Rows of short strokes every 3 px: a written page seen from above, not legible text."""
    y = top
    row = 0
    while y <= bottom:
        x = left + (1 if row == 0 else 0)
        end = right - rng.choice([0, 1, 2, 4]) if row else right - 3
        if y + 3 > bottom:
            end = left + (right - left) // 2   # a short last line
        while x <= end:
            word = rng.choice([2, 3, 3, 4, 5])
            for i in range(word):
                if x + i <= end:
                    px[x + i, y] = look['ink'] + (255,) if rng.random() > 0.15 else look['ink_light'] + (255,)
            x += word + 1
        y += 3
        row += 1


def draw(name):
    look = LOOKS[name]
    rng = random.Random(look['seed'])
    img = Image.new('RGBA', (W + 1, H + 1), (0, 0, 0, 0))
    px = img.load()
    inside = set()
    for y in range(H):
        for x in range(W):
            inside.add((x, y))

    if name == 'paper':
        # dog-ear, bottom right: the corner is folded over, so it is cut away here
        for y in range(H - 4, H):
            for x in range(W - 4, W):
                if (W - 1 - x) + (H - 1 - y) <= 2:
                    inside.discard((x, y))
    else:
        # torn foot: a ragged bottom edge, and a bite out of the top-right corner
        for x in range(W):
            depth = rng.choice([0, 0, 1, 1, 2])
            for d in range(depth):
                inside.discard((x, H - 1 - d))
        for (x, y) in [(W - 1, 0), (W - 2, 0), (W - 1, 1)]:
            inside.discard((x, y))

    def on_rim(x, y):
        return any((x + dx, y + dy) not in inside for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    # shadow first: every sheet pixel casts one right and below
    for (x, y) in inside:
        sx, sy = x + 1, y + 1
        if (sx, sy) not in inside:
            px[sx, sy] = SHADOW

    for (x, y) in inside:
        if on_rim(x, y):
            px[x, y] = look['edge'] + (255,)
        else:
            px[x, y] = look['base'] + (255,)

    if name == 'paper':
        # the folded flap: a small triangle in the shade colour with its own edge
        for y in range(H - 5, H):
            for x in range(W - 5, W):
                d = (W - 1 - x) + (H - 1 - y)
                if (x, y) in inside and 3 <= d <= 5 and x >= W - 5 and y >= H - 5 and (W - 1 - x) <= 4 and (H - 1 - y) <= 4:
                    if d == 3 or x == W - 5 or y == H - 5:
                        px[x, y] = look['edge'] + (255,)
                    elif d >= 4 and (W - 1 - x) <= 3 and (H - 1 - y) <= 3:
                        px[x, y] = look['shade'] + (255,)
        # a faint shade line under the top edge (the sheet's thickness)
        for x in range(1, W - 1):
            px[x, 1] = look['shade'] + (255,)
        handwriting(px, look, rng, 2, W - 3, 4, H - 4)
    else:
        # burnt rim: char on the rim at random, a scorched band just inside
        for (x, y) in inside:
            if on_rim(x, y):
                px[x, y] = (look['char'] if rng.random() < 0.45 else look['edge']) + (255,)
            elif any(not ((x + dx, y + dy) in inside and not on_rim(x + dx, y + dy))
                     for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                if rng.random() < 0.55:
                    px[x, y] = (look['scorch'] if rng.random() < 0.6 else look['shade']) + (255,)
        # a burnt top-right corner reaching in
        for (x, y) in [(W - 3, 1), (W - 2, 1), (W - 2, 2), (W - 3, 2), (W - 4, 1)]:
            if (x, y) in inside:
                px[x, y] = look['scorch'] + (255,)
        handwriting(px, look, rng, 3, W - 4, 4, H - 5)
    return img


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--preview', type=int, default=0, help='also write <name>_preview.png at this scale')
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    for name in LOOKS:
        img = draw(name)
        path = os.path.join(args.out, f'found_note_{name}.png')
        img.save(path, optimize=False)
        print(path, img.size)
        if args.preview:
            big = img.resize((img.width * args.preview, img.height * args.preview), Image.NEAREST)
            big.save(os.path.join(args.out, f'found_note_{name}_preview.png'))


if __name__ == '__main__':
    main()
