#!/usr/bin/env python3
"""Build 8-frame swivel sets for office chairs that share chair-darkgray-1's shape.

chair-darkgreen-1 and chair-grey-2 are the darkgray-1 chair in another upholstery. This
recolours chair-darkgray-1-rotate1..8 (40x40, frames in 'ccw' order from south: S, SW, W,
NW, N, NE, E, SE) into each chair's palette. Only the upholstery changes: the arms, stem
and base keep the darkgray metal greys, as on the static sprites. Native size, no resizing.

Upholstery = 8-connected pixels of the darkgray fill colours, grown by one pixel into the
two dark outline greys. Colours map by luminance rank to the target's own palette (read off
the static sprite by eye); grey-2's speckle is a fixed-seed two-scale value noise between its
two fill greys, at about the static's ratio.

Usage: tools/recolour_chair_rotation.py [--out DIR]
"""
import argparse
import os
import random

from PIL import Image

OBJ = os.path.join(os.path.dirname(__file__), '..', 'public', 'break_escape', 'assets', 'objects')

FILL = {(53, 55, 67), (47, 50, 61)}
DARK = {(40, 42, 54), (36, 38, 49)}

TARGETS = {
    'chair-darkgreen-1': {
        (53, 55, 67): (56, 75, 54),
        (47, 50, 61): (45, 65, 43),
        (40, 42, 54): (39, 59, 37),
        (36, 38, 49): (39, 59, 37),
    },
    'chair-grey-2': {
        (53, 55, 67): 'speckle',
        (47, 50, 61): (71, 74, 85),
        (40, 42, 54): (61, 64, 75),
        (36, 38, 49): (61, 64, 75),
    },
}
SPECKLE = ((79, 82, 92), (86, 89, 99))   # static grey-2: about 60:40


def upholstery_mask(im):
    w, h = im.size
    px = im.load()
    fill = {(x, y) for y in range(h) for x in range(w) if px[x, y][3] and px[x, y][:3] in FILL}
    # largest 8-connected fill component(s): keep every component of 6+ pixels
    seen, keep = set(), set()
    for p in fill:
        if p in seen:
            continue
        comp, stack = [], [p]
        seen.add(p)
        while stack:
            x, y = stack.pop()
            comp.append((x, y))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q in fill and q not in seen:
                        seen.add(q)
                        stack.append(q)
        if len(comp) >= 6:
            keep.update(comp)
    grown = set(keep)
    for x, y in keep:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if 0 <= q[0] < w and 0 <= q[1] < h and px[q][3] and px[q][:3] in DARK:
                    grown.add(q)
    return grown


def noise(w, h, seed):
    rnd = random.Random(seed)

    def grid(cell):
        gw, gh = w // cell + 2, h // cell + 2
        g = [[rnd.random() for _ in range(gw)] for _ in range(gh)]

        def at(x, y):
            fx, fy = x / cell, y / cell
            x0, y0 = int(fx), int(fy)
            tx, ty = fx - x0, fy - y0
            a = g[y0][x0] * (1 - tx) + g[y0][x0 + 1] * tx
            b = g[y0 + 1][x0] * (1 - tx) + g[y0 + 1][x0 + 1] * tx
            return a * (1 - ty) + b * ty
        return at
    coarse, fine = grid(4), grid(2)
    return lambda x, y: 0.65 * coarse(x, y) + 0.35 * fine(x, y)


def recolour(src, mapping, seed):
    im = src.copy()
    px = im.load()
    n = noise(*im.size, seed)
    for x, y in upholstery_mask(im):
        to = mapping[px[x, y][:3]]
        if to == 'speckle':
            to = SPECKLE[1] if n(x, y) > 0.55 else SPECKLE[0]
        px[x, y] = to + (px[x, y][3],)
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=OBJ)
    args = ap.parse_args()
    for name, mapping in TARGETS.items():
        for i in range(1, 9):
            src = Image.open(os.path.join(OBJ, f'chair-darkgray-1-rotate{i}.png')).convert('RGBA')
            out = recolour(src, mapping, seed=1000 + i)
            path = os.path.join(args.out, f'{name}-rotate{i}.png')
            out.save(path)
            print(path)


if __name__ == '__main__':
    main()
