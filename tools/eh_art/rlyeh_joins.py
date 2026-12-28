#!/usr/bin/env python3
"""Blend the joins between R'lyeh rooms by painting the two room sheets on each side of a seam.

Reads the unblended sheets from BASE with `git show`, so running it again gives the same result.
Art only: nothing is resized, and no map, door or collision changes.

  python3 tools/eh_art/rlyeh_joins.py [join ...]     (default: every join built so far)
"""
import io, os, random, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = 'public/break_escape/assets/art_holding'
BASE = 'e86e15354c'
BASIN = f'{ART}/eh04g/room_eh04g_basin.png'
SQUARE = f'{ART}/eh04j/room_eh04j_square.png'


def sheet(path):
    data = subprocess.run(['git', '-C', ROOT, 'show', f'{BASE}:{path}'], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(data)).convert('RGBA')


def ragged(rng, x0, x1, lo, hi, step=3):
    """A broken edge: a depth for every column, wandering in short flat runs."""
    depth, out = (lo + hi) // 2, []
    for x in range(x0, x1):
        if (x - x0) % step == 0:
            depth = max(lo, min(hi, depth + rng.choice((-3, -2, -1, 0, 1, 2, 3))))
        out.append(depth)
    return out


def shade(img, x, y, factor):
    r, g, b, a = img.getpixel((x, y))
    img.putpixel((x, y), (int(r * factor), int(g * factor), int(b * factor), a))


def quay_blocks(square):
    """Dressed blocks from the wall top beside the lab door: (image, width) for each."""
    out = []
    for box in ((406, 46, 424, 61), (424, 46, 447, 61), (447, 47, 465, 62)):
        block = square.crop(box)
        for y in range(block.height):
            for x in range(block.width):
                shade(block, x, y, 1.35 if y < 3 else 1.15)     # the lip catches the light
        out.append(block)
    return out


def basin_square():
    """The basin's ground ends at a ruined quay edge above the sunken city, and the stair carries through."""
    rng = random.Random(904)
    basin, square = sheet(BASIN), sheet(SQUARE)
    above, below = basin.copy(), square.copy()
    h = basin.height
    x0, x1 = 80, 470                                    # from the stair's flank to the lab door

    # the flat brick behind the drop becomes plain shadow that thins into the haze of the view
    top, haze = (13, 20, 19), 44
    for y in range(haze):
        for x in range(x0, x1):
            t = y / haze
            keep = t * t
            if ((x + y) % 2) and keep > 0.35:           # dither, so the fade has no band
                keep = min(1.0, keep + 0.08)
            r, g, b, a = square.getpixel((x, y))
            below.putpixel((x, y), (int(top[0] + (r - top[0]) * keep), int(top[1] + (g - top[1]) * keep),
                                    int(top[2] + (b - top[2]) * keep), a))

    # the basin's mud and flags spill over the edge
    edge = ragged(rng, x0, x1, 5, 15)
    for i, x in enumerate(range(x0, x1)):
        d = edge[i]
        for y in range(d):
            below.putpixel((x, y), basin.getpixel((x, h - 20 + y)))
        for k, f in enumerate((0.35, 0.55, 0.75)):      # the broken lip throws a shadow down the drop
            shade(below, x, d + k, f)

    # quay blocks along the lip: mostly standing, some dropped, some gone
    blocks = quay_blocks(square)
    x = x0 - 2
    while x < x1:
        piece = blocks[rng.randrange(len(blocks))]
        if rng.random() < 0.5:
            piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
        w = min(piece.width, x1 + 2 - x)
        mid = edge[min(len(edge) - 1, max(0, x - x0 + w // 2))]
        sag = rng.choice((0, 0, 0, 0, 1, 3))
        below.alpha_composite(piece.crop((0, 0, w, piece.height)), (x, max(0, mid - 8 + sag)))
        x += piece.width + rng.choice((0, 0, 0, 0, 0, 14))

    # the stair: one flight from the square up into the basin, across the line
    flight = square.crop((30, 36, 74, 52))              # two treads with both cheek stones
    for y in (0, 16):
        below.paste(flight, (30, y))
    for y in (h - 32, h - 16):
        above.paste(flight, (30, y))
    cap = square.crop((30, 16, 74, 22))                 # the top stones, now at the basin end
    above.alpha_composite(cap, (30, h - 36))

    return {BASIN: above, SQUARE: below}


JOINS = {'basin_square': basin_square}


def main(argv):
    for name in argv or JOINS:
        for path, img in JOINS[name]().items():
            img.save(os.path.join(ROOT, path))
            print(name, '->', path)


if __name__ == '__main__':
    main(sys.argv[1:])
