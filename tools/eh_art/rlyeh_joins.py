#!/usr/bin/env python3
"""Blend the joins between R'lyeh rooms by painting the two room sheets on each side of a seam.

Reads the unblended sheets from BASE with `git show`, so running it again gives the same result.
Art only: nothing is resized, and no map, door or collision changes.

  python3 tools/eh_art/rlyeh_joins.py     (paints every join built so far)
"""
import io, os, random, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = 'public/break_escape/assets/art_holding'
BASE = 'e86e15354c'
BASIN = f'{ART}/eh04g/room_eh04g_basin.png'
DECK = f'{ART}/eh04c/room_eh04g_open_deck.png'
HUT = f'{ART}/eh04/rooms/room_eh04_lab_hut.png'
STEPS = f'{ART}/eh04e/rooms/room_eh04g_door_steps.png'
SQUARE = f'{ART}/eh04j/room_eh04j_square.png'


DONE = {}                                               # sheets already painted in this run


def sheet(path):
    if path in DONE:
        return DONE[path].copy()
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


def quay_lip(rng, above, below, x0, x1, blocks):
    """The north room's floor runs over the line and ends in a broken wall top above the south room's wall."""
    h = above.height
    edge = ragged(rng, x0, x1, 5, 15)
    for i, x in enumerate(range(x0, x1)):
        d = edge[i]
        for y in range(d):
            below.putpixel((x, y), above.getpixel((x, h - 20 + y)))
        for k, f in enumerate((0.35, 0.55, 0.75)):      # the broken lip throws a shadow down the drop
            shade(below, x, d + k, f)
    x = x0 - 2                                          # quay blocks: mostly standing, some dropped, some gone
    while x < x1:
        piece = blocks[rng.randrange(len(blocks))]
        if rng.random() < 0.5:
            piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
        w = min(piece.width, x1 + 2 - x)
        mid = edge[min(len(edge) - 1, max(0, x - x0 + w // 2))]
        sag = rng.choice((0, 0, 0, 0, 1, 3))
        below.alpha_composite(piece.crop((0, 0, w, piece.height)), (x, max(0, mid - 8 + sag)))
        x += piece.width + rng.choice((0, 0, 0, 0, 0, 14))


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

    quay_lip(rng, above, below, x0, x1, quay_blocks(square))

    # the stair: one flight from the square up into the basin, across the line
    flight = square.crop((30, 36, 74, 52))              # two treads with both cheek stones
    for y in (0, 16):
        below.paste(flight, (30, y))
    for y in (h - 32, h - 16):
        above.paste(flight, (30, y))
    cap = square.crop((30, 16, 74, 22))                 # the top stones, now at the basin end
    above.alpha_composite(cap, (30, h - 36))

    return {BASIN: above, SQUARE: below}


def steps_basin():
    """The door steps' ground runs over the line and ends as the top of the basin's back wall."""
    rng = random.Random(805)
    steps, basin, square = sheet(STEPS), sheet(BASIN), sheet(SQUARE)
    below = basin.copy()
    for x0, x1 in ((98, 344), (458, 512)):              # clear of the stair and the gangway
        quay_lip(rng, steps, below, x0, x1, quay_blocks(square))
    return {BASIN: below}


def basin_deck():
    """One ship's side instead of two: the ground runs up to the hull and in through a torn gap in the bulwark."""
    rng = random.Random(606)
    basin, deck = sheet(BASIN), sheet(DECK)
    west, east = basin.copy(), deck.copy()

    # the basin's own copy of the bulwark goes: ground and rock carry on to the line
    mud = basin.crop((288, 164, 328, 204))                      # plain basin ground
    tear = ragged(rng, 96, 290, 2, 10, 2)                       # anything cut off by the old post ends torn
    for i, y in enumerate(range(96, 290)):
        start = 490 - tear[i]
        for x in range(start, 512):
            west.putpixel((x, y), mud.getpixel((x % mud.width, y % mud.height)))
        r, g, b, a = basin.getpixel((start - 1, y))
        if r > g + 6:                                           # the rusty plate gets a dark torn edge
            west.putpixel((start - 1, y), (24, 18, 16, 255))
    for i, x in enumerate(range(486, 512)):                     # the rock carries on under where the post stood
        for y in range(226 + i * 3 % 7 + i, 290):
            west.putpixel((x, y), basin.getpixel((x - 22, y)))

    # the bare pale strip down the deck's edge becomes the shadowed side of the hull
    for y in range(96, 288):
        for x in range(0, 10):
            east.putpixel((x, y), (34, 42, 40, 255) if x > 1 else (22, 28, 27, 255))

    # the gap: deck plate, the two broken ends of the bulwark capped with its own top fitting
    top, bottom = 108, 180
    east.paste(deck.crop((64, top, 96, bottom)), (0, top))
    cap = deck.crop((10, 96, 32, 106))
    east.paste(cap.transpose(Image.FLIP_TOP_BOTTOM), (10, top - 10))
    east.paste(cap, (10, bottom))

    # silt washed in through the gap, thinning as it goes
    reach = ragged(rng, top - 4, bottom + 4, 14, 46)
    for i, y in enumerate(range(top - 4, bottom + 4)):
        for x in range(reach[i]):
            if (y < top or y >= bottom) and x >= 8:
                continue                                        # only spills past the post inside the gap
            if x > reach[i] - 9 and (x + y) % 2:
                continue                                        # dithered front edge
            east.putpixel((x, y), mud.getpixel((x % mud.width, (y - top) % mud.height)))
    weed = deck.crop((10, 190, 26, 212))
    mask = Image.new('RGBA', weed.size)
    for y in range(weed.height):
        for x in range(weed.width):
            r, g, b, a = weed.getpixel((x, y))
            if g - r > 12:                                      # just the weed, not the plate behind it
                mask.putpixel((x, y), (r, g, b, a))
    for xy in ((2, top + 2), (12, bottom - 16), (28, top + 40)):
        east.alpha_composite(mask, xy)
    return {BASIN: west, DECK: east}


def square_hut():
    """The hut gets weathered sheet walls like its door front outside, and the step's planks run on indoors."""
    rng = random.Random(1010)
    square, hut = sheet(SQUARE), sheet(HUT)
    inside = hut.copy()
    w, h = hut.size
    panel = (126, 138, 122)                                     # the pale panel round the LAB door
    for y in range(h):
        for x in range(w):
            r, g, b, a = hut.getpixel((x, y))
            if min(r, g, b) > 232 and (x < 12 or x >= w - 12 or y < 12 or y >= h - 12):
                seam = (x % 32 == 0 and (y < 12 or y >= h - 12)) or (y % 32 == 0 and (x < 12 or x >= w - 12))
                k = 0.62 if seam else rng.choice((0.94, 1.0, 1.0, 1.04))
                inside.putpixel((x, y), tuple(int(c * k) for c in panel) + (a,))
    for _ in range(70):                                         # rust runs and weed on the sheets
        x, y = rng.choice(((rng.randrange(1, 9), rng.randrange(12, h - 12)), (rng.randrange(w - 9, w - 1), rng.randrange(12, h - 12)),
                           (rng.randrange(12, w - 12), rng.randrange(h - 10, h - 1)), (rng.randrange(12, w - 12), rng.randrange(1, 9))))
        colour = rng.choice(((112, 82, 62), (112, 82, 62), (62, 84, 58)))
        for k in range(rng.randint(2, 5)):
            if y + k < h and min(inside.getpixel((x, y + k))[:3]) > 100:
                inside.putpixel((x, y + k), colour + (255,))
    boards = square.crop((488, 66, 504, 94))                    # the step's planks carry on through the doorway
    for x0 in (0, 16):
        inside.paste(boards, (x0, 66))
    end = ragged(rng, 66, 94, 30, 34, 4)
    for i, y in enumerate(range(66, 94)):
        for x in range(end[i], 32):
            inside.putpixel((x, y), hut.getpixel((x, y)))
    for y in range(92, 100):                                    # a stray bright sill under the doorway
        for x in range(8, 32):
            if min(inside.getpixel((x, y))[:3]) > 225:
                inside.putpixel((x, y), (48, 36, 28, 255))
    return {HUT: inside}


# (name, function); a later join paints on top of what earlier ones left
JOINS = {'basin_square': basin_square, 'steps_basin': steps_basin, 'basin_deck': basin_deck, 'square_hut': square_hut}


def main():
    for name, join in JOINS.items():
        DONE.update(join())
    for path, img in DONE.items():
        img.save(os.path.join(ROOT, path))
        print(path)


if __name__ == '__main__':
    main()
