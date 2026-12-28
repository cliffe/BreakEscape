#!/usr/bin/env python3
"""Blend the joins between R'lyeh rooms by painting the two room sheets on each side of a seam.

Reads the unblended sheets from BASE with `git show`, so running it again gives the same result.
Art only: nothing is resized, and no map, door or collision changes.

  python3 tools/eh_art/rlyeh_joins.py     (paints every join built so far)
"""
import io, os, random, subprocess
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = 'public/break_escape/assets/art_holding'
BASE = 'e86e15354c'
BASIN = f'{ART}/eh04g/room_eh04g_basin.png'
DECK = f'{ART}/eh04c/room_eh04g_open_deck.png'
HUT = f'{ART}/eh04/rooms/room_eh04_lab_hut.png'
BRIDGE = f'{ART}/eh04j/room_eh04j_bridge.png'
CABIN = f'{ART}/eh04g/room_eh04g_captain_cabin.png'
MESS = f'{ART}/eh04d/room_eh04g_mess.png'
BRIG = f'{ART}/eh04/rooms/room_eh04_brig.png'
ENGINE = f'{ART}/eh04g/room_eh04g_engine.png'
STEPS = f'{ART}/eh04e/rooms/room_eh04g_door_steps.png'
SQUARE = f'{ART}/eh04j/room_eh04j_square.png'
RUN = f'{ART}/eh04k/room_eh04k_run_deck.png'
# Sheets repainted on another branch after BASE: read from there, or a run puts the older sheet back
BASES = {RUN: '470d785e57'}             # art1/run-deck-calm: the calm sea


SILT_END = 184  # the dry way from the basin onto the deck runs from y 64 to here; south of it the deck edge drops

OVERLAP = 64    # a south room is drawn over the bottom 64 px of the room above, so that room shows down to here

DONE = {}                                               # sheets already painted in this run


def sheet(path):
    if path in DONE:
        return DONE[path].copy()
    data = subprocess.run(['git', '-C', ROOT, 'show', f'{BASES.get(path, BASE)}:{path}'], check=True,
                          capture_output=True).stdout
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
                shade(block, x, y, 1.75 if y < 3 else 1.3)      # the lip catches the light
        out.append(block)
    return out


def quay_lip(rng, above, below, x0, x1, blocks):
    """The north room's floor runs over the line and ends in a broken wall top above the south room's wall."""
    seam = above.height - OVERLAP
    edge = ragged(rng, x0, x1, 8, 28, step=5)       # deep enough that the line between the rooms is lost
    for i, x in enumerate(range(x0, x1)):
        d = edge[i]
        for y in range(d):
            below.putpixel((x, y), above.getpixel((x, seam - 20 + y)))
        for k, f in enumerate((0.35, 0.55, 0.75)):      # the broken lip throws a shadow down the drop
            shade(below, x, d + k, f)
    x = x0 - 2                                          # quay blocks: mostly standing, some dropped, some gone
    while x < x1:
        piece = blocks[rng.randrange(len(blocks))]
        if rng.random() < 0.5:
            piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
        w = min(piece.width, x1 + 2 - x)
        mid = edge[min(len(edge) - 1, max(0, x - x0 + w // 2))]
        sag = rng.choice((-5, -2, 0, 0, 3, 7))           # settled and heaved, so no two sit level
        below.alpha_composite(piece.crop((0, 0, w, piece.height)), (x, max(0, mid - 8 + sag)))
        x += piece.width + rng.choice((0, 0, 0, 0, 7, 16))
    x = x0 + rng.randrange(8, 24)                       # broken stone lying across the line, half in each room
    while x < x1 - 12:
        w, hh = rng.randrange(7, 12), rng.randrange(5, 8)
        outline = [(1, rng.randrange(0, 3)), (w - 3, 0), (w - 1, rng.randrange(1, hh - 1)), (w - 2, hh - 1),
                   (rng.randrange(1, 4), hh - 1), (0, hh // 2)]
        mask = Image.new('L', (w, hh), 0)
        ImageDraw.Draw(mask).polygon(outline, fill=255)
        stone = blocks[rng.randrange(len(blocks))].crop((2, 0, 2 + w, hh))
        piece = Image.new('RGBA', (w, hh))
        piece.paste(stone, (0, 0), mask)
        ImageDraw.Draw(piece).line(outline[3:5], fill=(14, 22, 20, 255))
        up = hh // 2                                    # rows of the stone that lie in the north room
        above.alpha_composite(piece.crop((0, 0, w, up)), (x, seam - up))
        below.alpha_composite(piece.crop((0, up, w, hh)), (x, 0))
        x += rng.randrange(26, 56)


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
    seam = h - OVERLAP
    for y in (seam - 32, seam - 16):
        above.paste(flight, (30, y))
    cap = square.crop((30, 16, 74, 22))                 # the top stones, now at the basin end
    above.alpha_composite(cap, (30, seam - 36))

    return {BASIN: above, SQUARE: below}


def steps_basin():
    """The door steps' ground runs over the line and ends as the top of the basin's back wall."""
    rng = random.Random(805)
    steps, basin, square = sheet(STEPS), sheet(BASIN), sheet(SQUARE)
    below = basin.copy()
    quay_lip(rng, steps, below, 98, 344, quay_blocks(square))  # clear of the stair, west of the Orme's bow
    quay_lip(rng, steps.copy(), below.copy(), 458, 512, quay_blocks(square))  # thrown away: nothing lies on her
    for x, d in enumerate(ragged(rng, 60, 98, 2, 12, step=4), 60):     # silt washed down over the stair's masonry
        for y in range(d):
            below.putpixel((x, y), steps.getpixel((x, steps.height - OVERLAP - 20 + y)))
        shade(below, x, d, 0.5)
    stair_path(steps, quay_blocks(square))
    return {STEPS: steps, BASIN: below}


def stair_path(steps, blocks):
    """Worn flags leading to the head of the stair, which can't be seen from above the line."""
    seam = steps.height - OVERLAP
    for i, (dx, dy) in enumerate(((44, -78), (34, -60), (40, -43), (33, -26), (37, -10))):
        flag = blocks[i % len(blocks)].copy()
        for y in range(flag.height):
            for x in range(flag.width):
                edge = min(x, flag.width - 1 - x) + min(y, flag.height - 1 - y)
                r, g, b, a = flag.getpixel((x, y))
                floor = steps.getpixel((dx + x, seam + dy + y))
                keep = 0.0 if edge < 3 + (x + y + i) % 2 else 0.55 + 0.06 * i    # chipped corners, clearer towards the drop
                if keep and y == flag.height - 1:
                    r, g, b = r // 2, g // 2, b // 2                             # sunk into the silt
                flag.putpixel((x, y), tuple(int(f + (c - f) * keep) for c, f in zip((r, g, b), floor)) + (a,))
        steps.paste(flag, (dx, seam + dy))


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
    broken_gangway(rng, west, basin.crop((372, 62, 396, 76)), mud)
    return {BASIN: west, DECK: east}


def broken_gangway(rng, img, planks, mud):
    """The gangway's lower span is gone, so it no longer offers a way up: the way east is the flat floor."""
    span = Image.new('1', img.size)
    ImageDraw.Draw(span).polygon(((334, 56), (369, 32), (424, 62), (376, 118), (352, 118), (336, 90)), fill=1)
    end = ragged(rng, 330, 430, 0, 9, 4)                    # splintered boards along the break
    for y in range(20, 122):
        for x in range(330, 430):
            if not span.getpixel((x, min(y, 121))) or (y < 64 and not span.getpixel((x, y - end[x - 330]))):
                continue
            r, g, b, a = img.getpixel((x, y))
            if g > r + 8 and g > b + 8:                     # the weed stays
                continue
            if y >= 64:
                img.putpixel((x, y), mud.getpixel((x % mud.width, y % mud.height)))
            else:
                img.putpixel((x, y), (13, 20, 19, 255) if y > 34 + end[x - 330] else (22, 30, 29, 255))
    for x in range(336, 446):                               # the foot of the wall carries on under the hole
        for y in (62, 63):
            img.putpixel((x, y), (10, 14, 14, 255)) if img.getpixel((x, y))[:3] == (13, 20, 19) else None
    # (no loose boards on the mud: the Orme's own brow, painted by orme_hull, is whole)


def weed_clump(deck):
    weed = deck.crop((10, 190, 26, 212))
    out = Image.new('RGBA', weed.size)
    for y in range(weed.height):
        for x in range(weed.width):
            r, g, b, a = weed.getpixel((x, y))
            if g - r > 12:
                out.putpixel((x, y), (r, g, b, a))
    return out


def basin_edges():
    """Break the straight edges left round the basin: beside the gangway, along the deck line and above the wall."""
    rng = random.Random(1228)
    basin, deck, steps = sheet(BASIN), sheet(DECK), sheet(STEPS)
    square = sheet(SQUARE)

    # the hull's two square sides become torn plate and broken rock, interlocked
    for y in range(0, 64):                                  # first lose the hull's ruled right-hand rim
        for x in range(443, 448):
            basin.putpixel((x, y), basin.getpixel((885 - x, y)))
    plain = basin.copy()
    for edge, reach in ((344, 14), (445, 9)):
        lean = ragged(rng, 0, 64, -reach, reach, 4)
        for y in range(0, 64):
            cut = edge + lean[y]
            for x in range(min(edge, cut), max(edge, cut)):
                basin.putpixel((x, y), plain.getpixel((2 * edge - x - 1, y)))
            shade(basin, cut, y, 0.45)
            shade(basin, cut - 1, y, 0.7)
    tip = ragged(rng, 64, 108, 0, 7, 3)                     # and the plate end below the wall is torn too
    for i, y in enumerate(range(64, 108)):
        for x in range(447 - tip[i], 448):
            basin.putpixel((x, y), plain.getpixel((x + 24, y)))
    torn = basin.copy()                                     # one more tear where the colour still stopped on a ruled line
    lean = ragged(random.Random(448), 0, 64, -9, 9, 4)
    for y in range(0, 64):
        cut = 448 + lean[y]
        for x in range(min(448, cut), max(448, cut)):
            basin.putpixel((x, y), torn.getpixel((895 - x, y)))
    clump = weed_clump(deck)
    for xy in ((334, 40), (340, 8), (440, 30), (437, 4)):
        basin.alpha_composite(clump, xy)

    # silt lies in uneven tongues over the deck plates, down the whole line
    mud = plain.crop((288, 164, 328, 204))
    reach = ragged(rng, 60, 300, 34, 88, 7)     # the game hides the sheet's first 32 px, so start past them
    for i, y in enumerate(range(60, 300)):
        if y >= SILT_END:                       # south of the dry way the deck stands above the mud: no silt
            break
        if y > SILT_END - 16:
            reach[i] = 32 + (reach[i] - 32) * (SILT_END - y) // 16
        for x in range(reach[i]):
            if x > reach[i] - 4 and (x + y) % 2:
                continue
            deck.putpixel((x, y), mud.getpixel((x % mud.width, y % mud.height)))
    for xy in ((32, 70), (56, 96), (34, 150)):
        deck.alpha_composite(clump, xy)

    # one floor above the wall: lose the light rule along the basin's top edge, and let loose stone lie over the seam
    seam = steps.height - OVERLAP
    for y in range(3):
        for x in range(98, basin.width):
            basin.putpixel((x, y), basin.getpixel((x, y + 4)))
    for y in range(1, 13):                                  # the game darkens rows 1 to 12 of a room: lift the mud to meet it
        for x in range(98, basin.width):
            r, g, b, a = basin.getpixel((x, y))
            if abs(r - g) <= 6 and 0 <= g - b <= 8 and 60 < g < 100:
                basin.putpixel((x, y), (round(r * 1.18), round(g * 1.18), round(b * 1.18), a))
    stones = quay_blocks(square)
    for n, x in enumerate((112, 150, 205, 238, 296)):      # none over the Orme: nothing lies on her rail
        stone = stones[n % 3].crop((2, 2, 2 + rng.choice((9, 12, 15)), 11))
        for cx, cy in ((0, 0), (1, 0), (0, 1), (stone.width - 1, 0), (stone.width - 2, 0), (stone.width - 1, 1),
                       (0, 8), (1, 8), (0, 7), (stone.width - 1, 8), (stone.width - 2, 8), (stone.width - 1, 7)):
            stone.putpixel((cx, cy), (0, 0, 0, 0))
        for y in range(stone.height):
            for sx in range(stone.width):
                shade(stone, sx, y, 0.75)
        top = rng.randrange(3, 7)
        steps.alpha_composite(stone, (x, seam - top))
        basin.alpha_composite(stone.crop((0, top, stone.width, stone.height)), (x, 0))
    return {BASIN: basin, DECK: deck, STEPS: steps}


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


def bulkhead(rng, img):
    """The bright blank frame round a ship room becomes one weathered steel bulkhead, the same in every room."""
    out = img.copy()
    w, h = img.size
    steel = (108, 116, 110)
    for y in range(h):
        for x in range(w):
            r, g, b, a = img.getpixel((x, y))
            side, end = x < 12 or x >= w - 12, y < 12 or y >= h - 12
            if min(r, g, b) > 232 and (side or end):
                joint = (end and x % 64 == 0) or (side and y % 64 == 0)
                rivet = (end and x % 16 == 8 and y in (4, 5, h - 5, h - 6)) or (side and y % 16 == 8 and x in (4, 5, w - 5, w - 6))
                k = 0.6 if joint else 1.25 if rivet else rng.choice((0.95, 1.0, 1.0, 1.03))
                out.putpixel((x, y), tuple(min(255, int(c * k)) for c in steel) + (a,))
    for _ in range((w + h) // 6):                               # rust runs and a little weed
        if rng.random() < 0.5:
            x, y = rng.choice((rng.randrange(1, 9), rng.randrange(w - 9, w - 1))), rng.randrange(12, h - 12)
        else:
            x, y = rng.randrange(12, w - 12), rng.choice((rng.randrange(1, 7), rng.randrange(h - 10, h - 5)))
        colour = rng.choice(((110, 76, 58), (110, 76, 58), (58, 80, 56)))
        for k in range(rng.randint(2, 5)):
            if y + k < h and abs(out.getpixel((x, y + k))[1] - steel[1]) < 10:
                out.putpixel((x, y + k), colour + (255,))
    return out


def companionway(img, x0=33, x1=63, y0=12, y1=60):
    """The black block in a back wall becomes a stair going up through a steel coaming."""
    def fill(a, b, c, d, colour):
        img.paste(colour + (255,), (a, b, c, d))
    fill(x0 - 3, y0 - 3, x1 + 3, y1 + 2, (38, 42, 40))          # outline, frame, inner shadow
    fill(x0 - 2, y0 - 2, x1 + 2, y1 + 1, (112, 120, 114))
    fill(x0, y0, x1, y1, (14, 18, 18))
    y, step = y1, 0
    while y - 7 >= y0 + 4:                                      # treads climbing into the dark
        k = max(0.25, 1.0 - step * 0.14)
        inset = 3 + step // 2
        fill(x0 + inset, y - 7, x1 - inset, y - 5, tuple(int(c * k) for c in (134, 136, 122)))
        fill(x0 + inset, y - 5, x1 - inset, y - 1, tuple(int(c * k) for c in (70, 74, 68)))
        y, step = y - 7, step + 1
    for a in (x0 + 1, x1 - 3):                                  # hand rails
        fill(a, y0 + 8, a + 2, y1, (120, 100, 70))
    fill(x0 - 2, y1, x1 + 2, y1 + 3, (146, 150, 138))           # sill


def ship_walls():
    """Ship rooms share one bulkhead colour, their hatches lead somewhere, and the pale mess wall is toned down."""
    rng = random.Random(1111)
    out = {path: bulkhead(rng, sheet(path)) for path in (BRIDGE, CABIN, MESS, BRIG, ENGINE)}
    mess = out[MESS]
    for y in range(12, 64):
        for x in range(12, mess.width - 12):
            r, g, b, a = mess.getpixel((x, y))
            mess.putpixel((x, y), (int(r * 0.78), int(g * 0.8), int(b * 0.8), a))
    companionway(mess)
    companionway(out[BRIG])
    return out


def deck_break():
    """The run deck ends at a break in the deck: the yellow line closes across it, then a drain gutter and grating."""
    run = sheet(RUN)
    seam = run.height - OVERLAP
    d = ImageDraw.Draw(run)
    x0, x1 = 67, 445                                        # between the two side lines
    d.rectangle([x0, seam - 17, x1, seam - 15], fill=run.getpixel((68, seam - 40)))
    d.rectangle([66, seam - 9, 446, seam - 1], fill=(30, 35, 36, 255))       # gutter
    for x in range(x0 + 2, x1 - 2, 6):
        d.line([(x, seam - 7), (x, seam - 3)], fill=(92, 100, 98, 255))       # grating bars
    d.line([(66, seam - 10), (446, seam - 10)], fill=(130, 138, 134, 255))    # lit edge of the deck plate
    rng = random.Random(909)
    for _ in range(9):                                      # rust where the gutter drains
        x = rng.randrange(x0, x1 - 6)
        d.line([(x, seam - 10), (x + rng.randrange(2, 6), seam - 10)], fill=(98, 62, 44, 255))
        d.point((x + 1, seam - 11), fill=(98, 62, 44, 255))
    return {RUN: run}


def thick_bulkhead():
    """The bridge and the cabin stand back to back: their two frames and the dark line between become one bulkhead."""
    rng = random.Random(707)
    bridge, cabin = sheet(BRIDGE), sheet(CABIN)
    w, h = bridge.size
    wide, depth = 24, 12                                        # 12 px of frame from each room
    plate = Image.new('RGBA', (wide, h), (108, 116, 110, 255))
    d = ImageDraw.Draw(plate)
    for x, colour in ((0, (62, 68, 66)), (1, (132, 140, 134)), (wide - 2, (86, 94, 90)), (wide - 1, (62, 68, 66))):
        d.line([(x, 0), (x, h - 1)], fill=colour + (255,))
    for y in range(32, h - depth, 64):                          # plates lapped across the whole width
        d.line([(2, y), (wide - 3, y)], fill=(72, 80, 76, 255))
        d.line([(2, y + 1), (wide - 3, y + 1)], fill=(130, 138, 132, 255))
        for x in (5, 11, 17):
            d.rectangle([x, y + 4, x + 1, y + 5], fill=(138, 146, 140, 255))
            d.rectangle([x, y - 5, x + 1, y - 4], fill=(138, 146, 140, 255))
    for _ in range(26):                                         # rust runs
        x, y = rng.randrange(3, wide - 3), rng.randrange(2, h - 10)
        d.line([(x, y), (x, y + rng.randint(1, 4))], fill=(110, 76, 58, 255))
    for y in (0, h - depth):                                    # the deckheads run straight across the top and foot
        plate.paste(bridge.crop((w - 44, y, w - 20, y + depth)), (0, y))
    bridge.paste(plate.crop((0, 0, depth, h)), (w - depth, 0))
    cabin.paste(plate.crop((depth, 0, wide, h)), (0, 0))
    return {BRIDGE: bridge, CABIN: cabin}


# (name, function); a later join paints on top of what earlier ones left
# The Orme's hull, painted on the basin's back wall strip (y 0-64), from just west of the gangway to the deck
HULL = (38, 43, 43)
HULL_SEAM, HULL_HI = (20, 23, 23), (58, 63, 62)
RUST, RUST2 = (104, 58, 34), (78, 46, 30)
ANTIFOUL = (74, 42, 34)
STAIN = (50, 56, 40)
WATER, WATER2, WATER_HI = (21, 29, 26), (9, 17, 23), (44, 58, 54)
WET_MUD = (56, 58, 53)
RAIL_HI, RAIL, RAIL_LO = (176, 182, 174), (128, 134, 128), (70, 74, 70)


def blend(c, d, t):
    return tuple(round(a + (b - a) * t) for a, b in zip(c, d)) + (255,)


TOPSIDE = (126, 132, 126)                                       # pale topside plating, the deckhouse's own paint
DECK_RUST, DECK_RUST2 = (121, 106, 92), (108, 92, 76)           # the rust the deckhouse wears
STEM_TOP, STEM_FOOT = 334, 368                                  # the stem: the top overhangs, the forefoot curves back
BROW = (384, 458, 7)                                            # the stowed brow: x from, x to, top row (pass 6)


def hull_west(y):
    """The stem: near upright under the rail, curving back to the forefoot, so the bow reads as a curve."""
    t = y / 63
    return STEM_TOP + round((STEM_FOOT - STEM_TOP) * (0.15 * t + 0.85 * t ** 2.2))


def hull_u(x, y):
    """Distance along the plating: squeezed near the stem, where the bow turns away."""
    import math
    w = hull_west(y)
    if x >= w + 44:
        return x - 330
    return w + 44 - 330 + 44 * math.asin(max(-1.0, (x - w - 44) / 44))


def orme_hull():
    rng = random.Random(1912)
    basin, deck, steps = sheet(BASIN), sheet(DECK), sheet(STEPS)
    px = basin.putpixel
    mud = sheet(BASIN).crop((288, 164, 328, 204))
    x1 = 512                                                    # the hull runs to the deck's side
    gap = (-9, -9)                                              # (pass 4's brow stood in a gap in her rail; stowed now)
    plate = {}
    for y in range(0, 64):
        for x in range(hull_west(y), x1):
            if y < 6:                                           # the rail on top: handrail, stanchions, light between
                if gap[0] <= x <= gap[1]:
                    c = RAIL_HI if x in (gap[0], gap[1]) else (34, 37, 36)
                elif y == 0:
                    c = RAIL_HI
                elif y == 1:
                    c = RAIL
                elif (x - 3) % 9 in (0, 1):
                    c = RAIL if y < 4 else RAIL_LO
                else:
                    c = (52, 56, 54) if y < 4 else (40, 44, 42)
                px((x, y), c + (255,))
                continue
            if y < 11:                                          # pale topside plating, level with the deckhouse's top
                c = TOPSIDE
                if y == 6:
                    c = (150, 156, 150)                         # the gunwale catches the light
                elif (x - 6) % 48 == 0:
                    c = (92, 98, 92)                            # plate joint
                elif y == 8 and (x - 6) % 12 == 6:
                    c = (146, 152, 146)                         # rivet
                px((x, y), c + (255,))
                continue
            if y == 11:
                px((x, y), HULL_SEAM + (255,))                  # the sheer line where the dark paint starts
                continue
            row = 0 if y < 36 else 1
            u = round(hull_u(x, y))
            off = 15 if row else 0
            col = (u + off) // 31
            key = (row, col)
            if key not in plate:
                plate[key] = rng.randint(-4, 4)
            t = plate[key]
            c = tuple(v + t for v in HULL)
            if y in (12, 36) or (u + off) % 31 == 0:
                c = HULL_SEAM
            elif y in (13, 37) or (u + off) % 31 == 1:
                c = HULL_HI if (x + y) % 3 else c               # rivet row beside each seam
            if y >= 47:                                         # below the old waterline: stained, then antifouling
                c = blend(c[:3], STAIN, 0.55)[:3] if y < 53 else blend(ANTIFOUL, (60, 52, 44), (y - 53) / 12)[:3]
            px((x, y), c + (255,))
    # rust from the topside's joints, the same runs the deckhouse has
    for x in range(hull_west(10) + 2, x1, 5):
        if rng.random() < 0.4:
            for y in range(7, 7 + rng.randint(2, 4)):
                px((x, y), (DECK_RUST if y < 9 else DECK_RUST2) + (255,))
    # the stain's top edge is ragged, and green weed hangs from it
    for x in range(hull_west(47), x1):
        top = 47 - rng.choice((0, 0, 1, 2))
        for y in range(top, 47):
            px((x, y), blend(basin.getpixel((x, y))[:3], STAIN, 0.6))
        if rng.random() < 0.08:
            for y in range(47, 47 + rng.randint(2, 7)):
                px((x, y), (47, 66, 40, 255) if y % 3 else (36, 54, 32, 255))
    # rust runs from the rivets and the portholes, down the plate
    holes = [382, 440, 470, 498]
    starts = [(x, 14) for x in range(372, x1, 7) if rng.random() < 0.45] + [(h + 2, 24) for h in holes]
    for x, y0 in starts:
        n = rng.randint(5, 22)
        for y in range(y0, min(60, y0 + n)):
            c = basin.getpixel((x, y))[:3]
            px((x, y), blend(c, RUST if y - y0 < n // 2 else RUST2, 0.7 - 0.5 * (y - y0) / n))
    # portholes, two faintly lit (it is morning: lamps still on inside)
    for i, hx in enumerate(holes):
        lit = i in (1, 3)
        for dy in range(6):
            for dx in range(6):
                if (dx, dy) in ((0, 0), (5, 0), (0, 5), (5, 5)):
                    continue
                rim = dx in (0, 5) or dy in (0, 5)
                if rim:
                    c = (110, 112, 104) if dx + dy < 5 else (60, 62, 58)
                elif lit:
                    c = (150, 132, 84) if (dx, dy) in ((2, 2), (3, 2)) else (104, 92, 62)
                else:
                    c = (18, 24, 28) if dx + dy > 4 else (44, 56, 60)
                px((hx + dx, 18 + dy), c + (255,))
    # draught ticks, no numbers: near the bow and by the deck
    for tx in (hull_west(40) + 12, x1 - 10):
        for ty in range(26, 62, 6):
            for k in range(3 if ty % 12 == 2 else 2):
                px((tx + k, ty), (164, 160, 146, 255))
    # the bow turns away: darker towards the stem, plates squeezed (hull_u), a lit stem bar on the edge
    for y in range(0, 64):
        w = hull_west(y)
        for k in range(44):
            shade(basin, w + k, y, 0.3 + 0.7 * (k / 44) ** 0.7)
        px((w, y), blend(basin.getpixel((w, y))[:3], RAIL, 0.35))
        px((w - 1, y), (14, 16, 16, 255))
    # the hollow under the overhang: west of the stem, the stone behind is in her shadow
    for y in range(8, 64):
        w = hull_west(y)
        reach = w - STEM_TOP
        for k in range(1, reach + 1):
            depth = (1 - k / (reach + 1)) * (0.4 + 0.6 * y / 63)
            shade(basin, w - 1 - k, y, 1 - 0.7 * depth)
    # the corner: her plating meets the deckhouse's shaded end with a dark joint, no bright post
    for y in range(11, 64):
        px((x1 - 1, y), blend(basin.getpixel((x1 - 1, y))[:3], (14, 16, 16), 0.6))
    # under the deckhouse, a few pixels of her dark hull where it meets the deck
    for y in range(61, 64):
        for x in range(32, 470):
            r, g, b, a = deck.getpixel((x, y))
            if 60 < g < 110:                                    # its grey skirting only, not weed or rust
                deck.putpixel((x, y), blend(HULL, HULL_SEAM, 0.5) if y == 63 else HULL + (255,))
    # mud holds her: banked up against the plates, piled high at the stem, wet at the line
    for x in range(400, 452):                                   # the old brow's foot plate goes: it is mud now
        for y in range(64, 80):
            r, g, b, a = basin.getpixel((x, y))
            if g < 60 and not (g > r + 8 and g > b + 8):
                px((x, y), mud.getpixel((x % mud.width, y % mud.height)))
    h = 4
    for x in range(STEM_TOP - 4, 512):
        if x % 4 == 0:
            h = max(2, min(8, h + rng.choice((-2, -1, 0, 1, 2))))
        pile = max(0, 16 - abs(x - STEM_FOOT) * 16 // 22)       # a heap against the stem
        hh = max(h if x >= hull_west(63) - 6 else 0, pile)
        if not hh:
            continue
        for y in range(64 - hh, 64):
            c = mud.getpixel((x % mud.width, y % mud.height))[:3]
            px((x, y), blend(c, WET_MUD, 0.5 if y == 64 - hh else 0.2))
        px((x, 64 - hh - 1), blend(basin.getpixel((x, 64 - hh - 1))[:3], (16, 18, 17), 0.6))
    stowed_brow(basin)
    brow_rest(basin, mud)
    dry_way(basin, deck, mud)
    deck_edge(basin)
    beyond_rail(steps)
    deck_topside(deck)
    return {BASIN: basin, DECK: deck, STEPS: steps}


def stowed_brow(img):
    """The brow is stowed: lashed flat along her side just under the rail, nothing reaching down to the mud. Seen
    from outboard we look at its underside: two steel stringers with the treads' ends between them."""
    timber, timber_lo, gapc = (122, 104, 78), (84, 70, 52), (26, 28, 27)
    steel, steel_hi, steel_dk = (70, 74, 70), (128, 134, 128), (38, 40, 38)
    rope, rope_dk = (150, 140, 110), (104, 96, 74)
    x0, x1, top = BROW
    bottom = top + 9
    for x in range(x0, x1):
        for y in range(top, bottom + 1):
            if y in (top, bottom):
                c = steel_hi if y == top else steel_dk          # the stringers: lit top edge, dark under edge
            elif y in (top + 1, bottom - 1):
                c = steel
            else:
                step = (x - x0) % 4
                c = timber if step in (0, 1) else timber_lo if step == 2 else gapc
                if step == 0 and (x * 3 + y) % 7 == 0:
                    c = (98, 82, 62)                            # worn grain
            img.putpixel((x, y), c + (255,))
        for k, f in ((1, 0.45), (2, 0.6), (3, 0.8)):            # its shadow on the plating below
            if k < 3 or x % 2:
                shade(img, x, bottom + k, f)
    for x in (x0, x0 + 1, x1 - 2, x1 - 1):                      # steel end caps
        for y in range(top, bottom + 1):
            img.putpixel((x, y), (steel_dk if x in (x0, x1 - 1) else steel) + (255,))
    for lx in (x0 + 14, x1 - 16):                               # two rope lashings from the rail round the brow
        for y in range(1, bottom + 2):
            img.putpixel((lx, y), (rope if y % 3 else rope_dk) + (255,))
            img.putpixel((lx + 1, y), rope_dk + (255,))
        for y in (top + 3, top + 6):                            # the turns round the stringers
            for dx in (-1, 2):
                img.putpixel((lx + dx, y), rope_dk + (255,))


def brow_rest(img, mud):
    """Where pass 4's brow foot stood (still a 24 x 20 collision box at x 396, y 64), mud banked up against her plates,
    so the block has something to be."""
    import math
    for x in range(386, 430):
        t = (x - 408) / 22
        hh = int(15 * math.sqrt(max(0.0, 1 - t * t)))          # banked up her plates, like the heap at the stem
        if not hh:
            continue
        for y in range(64 - hh, 64):
            c = mud.getpixel((x % mud.width, y % mud.height))[:3]
            img.putpixel((x, y), blend(c, WET_MUD, 0.5 if y == 64 - hh else 0.15))
        img.putpixel((x, 64 - hh - 1), blend(img.getpixel((x, 64 - hh - 1))[:3], (16, 18, 17), 0.6))
        for y in range(64, 64 + int(hh * 1.4)):                 # and spreading out over the ground, a shade paler
            if y > 64 + hh and (x + y) % 2:
                continue
            c = img.getpixel((x, y))
            if mud_like(c):
                img.putpixel((x, y), tuple(min(255, int(v * 1.05)) for v in c[:3]) + (255,))


def mud_like(c):
    r, g, b = c[:3]
    return abs(r - g) <= 10 and abs(g - b) <= 10 and 50 < g < 130


def dry_way(basin, deck, mud):
    """The dry ground east, the real way aboard: no debris lying on it, and a touch lighter, fading out at its edges."""
    for y in range(124, 186):                                   # the loose rusty plate on the way goes
        for x in range(444, 494):
            r, g, b, a = basin.getpixel((x, y))
            if b >= r + 10:
                continue                                        # the puddle beside it stays
            basin.putpixel((x, y), mud.getpixel((x % mud.width, y % mud.height)))
    for img, x0, x1 in ((basin, 420, 512), (deck, 0, 96)):
        for y in range(64, SILT_END):
            for x in range(x0, x1):
                c = img.getpixel((x, y))
                if not mud_like(c):
                    continue
                w = min(1.0, (x - x0) / 24) if img is basin else min(1.0, (x1 - x) / 24)
                w = min(w, (y - 64) / 12 + 0.5, (SILT_END - y) / 16)
                if w <= 0 or (w < 0.5 and (x + y) % 2):
                    continue
                k = 1 + 0.09 * max(w, 0.5)
                img.putpixel((x, y), tuple(min(255, int(v * k)) for v in c[:3]) + (c[3],))


def deck_edge(img):
    """South of the dry way the deck's side is a drop: her rail seen from above and a dark line below it."""
    for y in range(SILT_END, 300):
        for x in range(498, 512):
            k = 511 - x
            if y < SILT_END + 6:                                # the bulwark's capped end beside the dry way
                c = (RAIL_HI if y == SILT_END else RAIL if x < 511 else RAIL_LO) if x >= 503 else None
            elif k < 6:
                c = (RAIL_LO, RAIL, RAIL_HI, RAIL, RAIL_LO, (24, 26, 25))[k]
            elif k < 11:
                c = (12, 16, 16)                                # the drop: one clear dark band below her rail
            else:
                c = None
            if c:
                img.putpixel((x, y), c + (255,))


def deck_topside(deck):
    """Below her rail on the open deck's south side (collision, not walkable: y 280-320): her topside plating, the
    same pale paint and rust as the basin hull's topside, ending in the dark sheer line level with the bridge's.
    The surround's flank carries on below it with the dark plates."""
    rng = random.Random(2203)
    y0, y1 = 289, 320
    for x in range(0, deck.width):
        for y in range(y0, y1):
            if y == y0:
                c = (34, 37, 36)                                # the rail's foot: a dark waterway line
            elif y == y0 + 1:
                c = (128, 134, 128)                             # the gunwale catches the light
            elif y >= 318:
                c = HULL_SEAM if y == 319 else (70, 70, 70)     # the sheer line, as on the bridge
            else:                                               # topside paint, toned to the bridge's lit wall
                c = (100, 106, 100) if (y - y0) % 13 else (90, 96, 90)
                if (x - 6) % 48 == 0:
                    c = (76, 82, 76)                            # plate joint
                elif y in (y0 + 3, y0 + 15) and (x - 6) % 12 == 6:
                    c = (120, 126, 120)                         # rivet rows
                elif y > 314:
                    c = blend(c, (78, 80, 76), 0.6)[:3]         # the plating turns under towards the sheer line
            deck.putpixel((x, y), c + (255,))
    for x in range(2, deck.width, 4):                          # rust runs down from the rail's foot and the joints
        if rng.random() < 0.35:
            n = rng.randint(3, 14)
            for y in range(y0 + 2, min(317, y0 + 2 + n)):
                if rng.random() < 0.9:
                    deck.putpixel((x, y), (DECK_RUST if y < y0 + 2 + n - 3 else DECK_RUST2) + (255,))
    for x in range(0, deck.width):                             # a little weed from the old waterway
        if rng.random() < 0.04:
            for y in range(y0 + 1, y0 + rng.randint(2, 6)):
                deck.putpixel((x, y), (47, 66, 40, 255) if y % 2 else (36, 54, 32, 255))


def beyond_rail(steps):
    """What shows over her rail is mud lower down beyond her, not mud lying on her: a drop and her shadow."""
    seam = steps.height - OVERLAP
    for x in range(STEM_TOP - 1, 512):
        for k, f in ((1, 0.35), (2, 0.5), (3, 0.62), (4, 0.75), (5, 0.86), (6, 0.93)):
            if k > 3 and (x + k) % 2:
                continue                                        # dithered, so the shadow has no band
            shade(steps, x, seam - k, f)


CHANNEL_TOP, OLD_WATER, NEW_WATER, WATER_FLOOR = 44, 112, 98, 134    # the square's drowned channel: open from row 44, water raised to 98
CHANNEL_GAPS = ((148, 56, 97), (291, 80, 98), (361, 58, 98))   # (x, top, bottom): breaks in the stair and the long ramp


def channel_span(y):
    """(left, right) of the channel's open water or air at row y, a couple of pixels inside the rim stones."""
    if y < 60:
        left = 109
    else:
        left = 109 + (y - 60) * 8 // 37
    right = 401 - max(0, y - 52) * 12 // 46
    if y > NEW_WATER:
        left, right = 115 + (y - NEW_WATER) * 8 // 15, 389 - (y - NEW_WATER) * 9 // 15 - (3 if y > OLD_WATER else 0)
    return left, right


def drowned_channel():
    """The square's drowned channel: its fallen ramps and stair looked like walkways. The water rises over their feet,
    each is broken through, and the whole sunken city behind sits further back in the mist. All of it is collision
    already (x 96-416, y 64-160); nothing here changes where anyone can walk."""
    rng = random.Random(4096)
    sq = sheet(SQUARE)
    src = sq.copy()

    def lum(c):
        return c[0] + c[1] + c[2]

    fog = {}                                                    # each row's mist colour: the paler half's median
    for y in range(CHANNEL_TOP, NEW_WATER + 1):
        l, r = channel_span(y)
        row = sorted((src.getpixel((x, y))[:3] for x in range(l, r)), key=lum)
        pale = row[len(row) // 2:]
        fog[y] = pale[len(pale) // 2]

    # the water rises over the feet of everything in the channel: still water with a few long faint ripples
    water, ripple, surface = (35, 52, 57), (43, 60, 64), (66, 84, 82)
    for y in range(NEW_WATER, WATER_FLOOR):
        l, r = channel_span(y)
        x = l
        while x < r:
            c = src.getpixel((x, y))
            if y <= OLD_WATER or not (c[2] >= c[0] + 10):        # above the old surface, or a ramp standing in it
                sq.putpixel((x, y), (surface if y == NEW_WATER else water) + (255,))
            x += 1
        if y > NEW_WATER + 1 and y <= OLD_WATER + 2:
            x = l + rng.randrange(0, 12)
            while x < r - 4:
                for i in range(rng.randrange(3, 10)):
                    if x + i < r:
                        sq.putpixel((x + i, y), ripple + (255,))
                x += rng.randrange(14, 40)
    for x in range(*channel_span(NEW_WATER + 1)):                 # the surface line broken where something stands
        if rng.random() < 0.15:
            sq.putpixel((x, NEW_WATER), water + (255,))
    for y in range(NEW_WATER + 2, NEW_WATER + 9):               # a broken reflection of what stands over it
        if y % 2:
            continue
        l, r = channel_span(y)
        for x in range(l, r):
            above = src.getpixel((x, 2 * NEW_WATER - y))
            if lum(above) < lum(fog[NEW_WATER]) - 60 and (x // 3 + y) % 3:
                sq.putpixel((x, y), blend(sq.getpixel((x, y))[:3], above[:3], 0.3 - 0.03 * (y - NEW_WATER)))

    # breaks: each span torn through, mist showing between dark broken ends
    for gx, top, bottom in CHANNEL_GAPS:
        edge = ragged(rng, top, bottom, 0, 4, 2)
        for i, y in enumerate(range(top, bottom)):
            x0, x1 = gx + edge[i] - 2, gx + 5 + edge[(i + 3) % len(edge)]
            for x in range(x0, x1):
                if lum(src.getpixel((x, y))) < lum(fog[y]) - 40:
                    sq.putpixel((x, y), fog[y] + (255,))
            for x, f in ((x0 - 1, 0.55), (x1, 0.55)):
                if lum(src.getpixel((x, y))) < lum(fog[y]) - 40:
                    shade(sq, x, y, f)

    # further back: everything standing in the channel takes on the mist, more towards its top
    for y in range(CHANNEL_TOP, NEW_WATER):
        l, r = channel_span(y)
        k = 0.42 - 0.14 * (y - CHANNEL_TOP) / (NEW_WATER - CHANNEL_TOP)
        for x in range(l - 6, r + 6):                           # fading in over the rim's inner edge, no hard line
            c = sq.getpixel((x, y))
            side = min(1.0, (x - l + 7) / 14, (r + 6 - x) / 14)
            if side < 1.0 and (x + y) % 2:
                side *= 0.6
            if lum(c) < lum(fog[y]) - 12 and not (side < 0.5 and lum(c) > 200):
                sq.putpixel((x, y), blend(c[:3], fog[y], side * (k if (x + y) % 2 else k + 0.04)))
    return {SQUARE: sq}


SEA_RENDER = (36, 54, 56)         # the shared sea colour as the game shows it next to the rooms (pass 6)
LIGHT = {BASIN: (0.90, -3.5), STEPS: (1.02, -7), SQUARE: (1.02, -8), DECK: (0.77, 14)}   # render = a * sheet + b
# where each sheet's water lies: (x0, y0, x1, y1) boxes; the colour test inside them picks the water out
WATER_BOXES = {
    BASIN: [(0, 64, 48, 320), (48, 64, 512, 320)],
    STEPS: [(0, 140, 70, 275), (455, 100, 512, 280), (64, 284, 512, 448)],
    SQUARE: [(64, 64, 512, 320)],
    DECK: [(0, 64, 512, 280)],
}


def water_mask(a, box):
    import numpy as np
    x0, y0, x1, y1 = box
    sub = a[y0:y1, x0:x1].astype(int)
    r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
    m = np.zeros(a.shape[:2], bool)
    m[y0:y1, x0:x1] = (b >= r + 10) & (r < 52) & (g < 76) & (b >= g - 3)
    return m


def water_lift():
    """Lift every sheet's water (the sea at the basin's and door steps' edges, puddles, the drowned channel) so it
    renders as the shared morning sea colour: paint = (render - b) / a. Each box moves as one, so ripples keep their
    contrast; the darkest sea (the basin's west strip) gets a little extra contrast back so it does not go flat."""
    import numpy as np
    out = {}
    for path, boxes in WATER_BOXES.items():
        img = sheet(path)
        a = np.array(img).astype(float)
        ka, kb = LIGHT[path]
        target = np.array([(c - kb) / ka for c in SEA_RENDER])
        for box in boxes:
            m = water_mask(a, box)
            if m.sum() < 20:
                continue
            mean = a[m][:, :3].mean(0)
            spread = 1.25 if mean[1] < 30 else 1.0
            a[m, :3] = np.clip(target + (a[m][:, :3] - mean) * spread, 0, 255)
        out[path] = Image.fromarray(a.round().astype('uint8'), 'RGBA')
    return out


def surround_sky(wy):
    """The surround's sea/mist/sky level at world row(s) wy inside a room (rlyeh_surround.sea_field, d = 0)."""
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import rlyeh_surround as rs
    lift, sky, m = rs.horizon(wy)
    return lift * (1 - m) + sky * m


STEPS_EAST = (262, 384)        # door steps rows whose ground ran to x 512 (live check 25: a ruler-straight shore)
STEPS_EAST_BOXES = []          # (x, y, w, h) collision boxes over the new water, filled in by steps_east()


def steps_east():
    """The door steps' ground ended in a straight upright cut at x 512 (rows 280-384), with loose specks above it.
    East of a broken edge (x ~458-484, in chunks 4-11 rows tall) the ground goes: the sea shows through, the
    edge has a dark outer pixel, a south face where the next chunk steps back and a waterline on the water, and a
    few loose stones lie off it. The sheet's slanted cut above (x ~479 at row 261) carries on into the first chunk."""
    import numpy as np
    a = np.array(sheet(STEPS)).astype(float)
    rng = random.Random(2512)
    dark = np.array((24, 36, 30), float)
    wl = np.array((20, 31, 33), float)
    y0, y1 = STEPS_EAST
    a[y0 - 1, 480:, :] = 0                                                     # two loose specks off the slanted cut
    edges, y, e = [], y0, 479
    while y < y1:
        h = rng.randint(4, 11)
        lo, hi = (462, 474) if y < 340 else (458, 484)
        e = max(lo, min(hi, e + rng.choice((-8, -6, -4, -2, 2, 4, 6))))
        rows = list(range(y, min(y + h, y1)))
        for j, yy in enumerate(rows):
            ee = e + rng.choice((-1, 0, 0, 1))
            if j == 0 or j == len(rows) - 1:
                ee -= 1 + (rng.random() < 0.5)
            edges.append((yy, ee, j == len(rows) - 1))
        y += h
    for i, (yy, ee, last) in enumerate(edges):
        a[yy, ee:, :] = 0
        a[yy, ee - 1, :3] = a[yy, ee - 1, :3] * 0.45 + dark * 0.55              # the edge's outer pixel
        nxt = edges[i + 1][1] if i + 1 < len(edges) else ee
        if last and nxt < ee:                                                  # south face where the next steps back
            a[yy, nxt:ee - 1, :3] = a[yy, nxt:ee - 1, :3] * 0.6 + dark * 0.4
        a[yy, ee, :3], a[yy, ee, 3] = wl, 140                                  # meets the still water
    # loose stones off the edge: a lit top-left, a dark foot, a waterline under
    stone = np.array([(56, 74, 66), (69, 88, 79), (84, 103, 93)], float)
    for _ in range(7):
        yy, ee, _l = edges[rng.randrange(4, len(edges) - 6)]
        sx, sw, sh = ee + rng.randint(3, 16), rng.randint(2, 4), rng.randint(2, 3)
        if sx + sw >= 508:
            continue
        for dy in range(sh):
            for dx in range(sw):
                c = stone[1] if dy or dx else stone[2]
                if dy == sh - 1:
                    c = c * 0.6 + dark * 0.4
                a[yy + dy, sx + dx, :3], a[yy + dy, sx + dx, 3] = c, 255
        a[yy + sh, sx:sx + sw, :3], a[yy + sh, sx:sx + sw, 3] = wl, 140
    # collision over the water: one box per band of rows, from the band's nearest edge pixel, 2 px of slack
    STEPS_EAST_BOXES.clear()
    for b0 in range(270, y1, 38):
        b1 = min(y1, b0 + 38)
        emin = min(ee for yy, ee, _l in edges if b0 <= yy < b1)
        STEPS_EAST_BOXES.append((emin - 2, b0, 496 - (emin - 2), b1 - b0))
    return {STEPS: Image.fromarray(a.round().clip(0, 255).astype('uint8'), 'RGBA')}


SQUARE_TL = (30, 43, 56)      # the square's top-left corner west of the stair rail: x < 30, edge between rows 43 and 56


def square_tl():
    """West of the stair the square's sheet was a flat near-black block (x 0-29, rows 0-~47) with a straight top and
    side against the sea (live check 25, A). It goes: the sea shows through down to a broken edge a little above the
    coping, with a dark outer pixel on the stone and a waterline on the water (no loose stones: out in open water
    they read as stray specks). The basin's
    collision box (0,140,34,180) already covers all of it, so nothing changes where anyone can walk."""
    import numpy as np
    a = np.array(sheet(SQUARE)).astype(float)
    rng = random.Random(2530)
    dark = np.array((18, 26, 24), float)
    wl = np.array((20, 31, 33), float)
    w, lo, hi = SQUARE_TL
    depth, d = [], hi - 4
    while len(depth) < w:                                       # broken blocks 3-7 px wide, each its own height
        d = max(lo, min(hi, d + rng.choice((-6, -4, -3, 3, 4, 6))))
        depth += [d + rng.choice((0, 0, 1))] * rng.randint(3, 7)
    depth = depth[:w]
    for x, d in enumerate(depth):
        if x >= w - 2:
            d = min(d, depth[w - 3] - 1)                       # meet the rail a step higher, no notch against it
        a[:d, x, :] = 0
        a[d, x, :3] = a[d, x, :3] * 0.45 + dark * 0.55         # the edge's outer pixel
        a[d - 1, x, :3], a[d - 1, x, 3] = wl, 140              # meets the still water
    for x in range(w - 1):                                      # a south face where the edge steps down
        if depth[x + 1] > depth[x] + 1:
            for y in range(depth[x] + 1, depth[x + 1]):
                a[y, x, :3] = a[y, x, :3] * 0.6 + dark * 0.4
    return {SQUARE: Image.fromarray(a.round().clip(0, 255).astype('uint8'), 'RGBA')}


# The square's north wall cap (systems/lighting.js wallRegions: rows y..y+12, the square's north side is not open)
# darkens whatever shows there, the sea too: over the drowned top-left it read as a hard strip (~0.81x, live5
# square_tl.png). Those cap rows take the surround sea's own pixels, opaque, lifted by the cap's measured factor, so
# under the cap they render as the open sea beside them. rlyeh_surround.py treats SQUARE_CAP as water (no edge).
SQUARE_CAP = (0, 0, 30, 12)                     # sheet x0, y0, x1, y1
SQUARE_CAP_LIVE = (26 / 32, 39 / 47, 39 / 48)   # live: sea under the cap / sea beside it (R, G, B)


def square_cap():
    import numpy as np
    a = np.array(sheet(SQUARE)).astype(float)
    sea = np.array(Image.open(os.path.join(ROOT, f'{ART}/eh04_surround/eh04_surround_square_sea.png')).convert('RGBA'),
                   dtype=float)
    ox, oy = -960 - 512, 256 - 320                              # square sea layer origin (x -16, y -10 tiles)
    x0, y0, x1, y1 = SQUARE_CAP
    for y in range(y0, y1):
        for x in range(x0, x1):
            if a[y, x, 3] > 0:
                continue
            c = sea[256 + y - oy, -960 + x - ox, :3]
            a[y, x, :3], a[y, x, 3] = c / np.array(SQUARE_CAP_LIVE), 255
    return {SQUARE: Image.fromarray(a.round().clip(0, 255).astype('uint8'), 'RGBA')}


def steps_sky():
    """The door steps sheet's pale green sky either side of the Door takes the grey-green of the sky round it: each
    pale pixel's light is kept, its colour moved onto the surround's sky ramp (painted through the render factor)."""
    import sys
    import numpy as np
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import rlyeh_surround as rs
    img = sheet(STEPS)
    a = np.array(img).astype(float)
    ka, kb = LIGHT[STEPS]
    ry = -384
    for x0, x1 in ((0, 80), (452, 512)):
        sub = a[:150, x0:x1, :3]
        ren = sub * ka + kb
        lum = ren @ np.array([0.3, 0.55, 0.15])
        green = ren[..., 1] - (ren[..., 0] + ren[..., 2]) / 2
        w = rs.smooth(lum, 95, 140) * rs.smooth(green, 6, 14)            # pale and green-tinged: the painted sky
        lv = surround_sky(ry + np.arange(150))[:, None]
        # light relative to this sheet's sky (~198 rendered) mapped onto the surround's, with the contrast squeezed
        lv2 = np.clip(lv + (lum - 198) / 14, 0, len(rs.SEA) - 1.001)
        lo = np.floor(lv2).astype(int)
        f = (lv2 - lo)[..., None]
        tgt = rs.SEA[lo] * (1 - f) + rs.SEA[np.minimum(lo + 1, len(rs.SEA) - 1)] * f
        new = ren * (1 - w[..., None]) + tgt * w[..., None]
        a[:150, x0:x1, :3] = np.clip((new - kb) / ka, 0, 255)
    return {STEPS: Image.fromarray(a.round().astype('uint8'), 'RGBA')}


RUN_LIGHT = (1.02, -8)


def run_horizon():
    """The run deck sheet's top was a straight bar of pale mist (rows 0-23) on dark water. Its open water and mist
    are painted towards the surround's own horizon field (rlyeh_surround.horizon) by the field's mist share, so at
    its top row the sheet is the scenery's colour and the mist thins down into the water over ~100 rows, each column
    a little higher or lower (flat runs), the water's sheen kept. Ship pixels (rails, jackstaff, deck) are left."""
    import sys
    import numpy as np
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import rlyeh_surround as rs
    img = sheet(RUN)
    a = np.array(img).astype(float)
    ka, kb = RUN_LIGHT
    h, w = 130, a.shape[1]
    sub = a[:h, :, :3]
    ren = sub * ka + kb
    r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
    yy = np.mgrid[0:h, 0:w][0].astype(float)
    slum = sub @ np.array([0.3, 0.55, 0.15])
    fog = (yy < 30) & (slum > 100) & (g - r >= 10)
    water = (b >= r + 8) & (b >= g - 4) & (slum < 120)
    rng = random.Random(77)
    jit = np.zeros(w)
    x, cur = 0, 0
    while x < w:
        run = rng.randint(4, 16)
        cur = min(6, max(-6, cur + rng.choice((-3, -2, -1, 0, 1, 2, 3))))
        jit[x:x + run] = cur
        x += run
    # Live check 25 (bow.png): one column offset for all rows read as upright stripes (tower reflections) through the
    # mist. Each band of 2-4 rows reads the runs from its own place along them, so the steps between runs never line
    # up from row to row: short level wave marks.
    shift = np.zeros(h, int)
    y, s = 0, 0
    while y < h:
        band = rng.randint(2, 4)
        s = rng.randrange(w)
        shift[y:y + band] = s
        y += band
    jit2 = jit[(np.arange(w)[None, :] + shift[:, None]) % w]
    wy = -256 + yy + jit2
    lift, sky_lv, m = rs.horizon(wy)
    lv = np.clip(lift * (1 - m) + sky_lv * m, 0, len(rs.SEA) - 1.001)
    lo = np.floor(lv).astype(int)
    f = (lv - lo)[..., None]
    tgt = rs.SEA[lo] * (1 - f) + rs.SEA[np.minimum(lo + 1, len(rs.SEA) - 1)] * f
    wm = water & (yy > 26)
    mean = np.array([ren[i][wm[i]].mean(0) if wm[i].any() else ren[i].mean(0) for i in range(h)])
    ripple = np.where(water[..., None], ren - mean[:, None, :], 0)
    mm = np.clip(m + (rs.bayer(m.shape, 1, 2) / 16 - 0.47) * 0.12, 0, 1) * (m > 0.01)
    mix = ren * (1 - mm[..., None]) + (tgt + ripple * (1 - mm[..., None])) * mm[..., None]
    paint = fog | water
    a[:h, :, :3] = np.where(paint[..., None], np.clip((mix - kb) / ka, 0, 255), sub)
    return {RUN: Image.fromarray(a.round().astype('uint8'), 'RGBA')}


def _cut(a, mask):
    """Make the masked pixels fully transparent (RGB zeroed too, so no colour bleeds under filtering)."""
    a[mask] = 0


def open_cut():
    """The outdoor sheets' own sky and open water go transparent on their open sides, cut exactly at the line of the
    solid thing (pillar outline, shore, rail), no fade: the surround's fixed sea and sky show there instead, so no
    room shows as a rectangle. Pixels are only cleared, never moved or redrawn.
      door_steps: everything outside the two pillars' outer outlines, down to the water's south shore
      basin:      the open water strip along the west edge, up to the first stone or mud pixel of each row
      run_deck:   the mist rows above its horizon (rows 0-23) round the bow tip. Its sea is kept: the Cthulhu fight
                  (cthulhu-scenery.js drawWorld) paints no sea inside the picture below the waterline, so the
                  sheet's own lit sea must stay there; its top rows are under the fight's sky anyway.
    open_deck and square have no open water or sky on an outside edge: left as they are."""
    import numpy as np
    out = {}

    # door steps
    a = np.array(sheet(STEPS))
    rgb = a[..., :3].astype(int)
    lum = rgb @ np.array([30, 55, 15]) // 100
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    water = (b >= g - 3) & (g >= r + 10) & (lum < 110)
    h, w = lum.shape
    left, right = np.zeros(h, int), np.zeros(h, int)
    for y in range(h):                       # outer outlines: lines fitted to the 1 px dark outline, snapped to it
        for arr, line in ((left, 77.4 - 0.14 * y), (right, 454 + 0.085 * y)):
            x0 = int(round(line))
            dark = [x for x in range(x0 - 3, x0 + 4) if 0 <= x < w and lum[y, x] <= 26]
            arr[y] = min(dark, key=lambda x: abs(x - line)) if dark else x0
    shore = np.zeros(w, int)
    for x in range(w):
        rows = np.where(water[100:300, x])[0]
        shore[x] = 100 + rows.max() + 1 if len(rows) else 0
    for x in range(w):                        # a column with no water of its own takes its neighbours' shore
        if shore[x] == 0:
            near = [shore[k] for k in range(max(0, x - 6), min(w, x + 7)) if shore[k]]
            shore[x] = max(near) if near else 0
    yy, xx = np.mgrid[0:h, 0:w]
    side = (xx < left[yy]) | (xx > right[yy])
    cut = side & (yy < shore[None, :]) & (yy < 300)
    _cut(a, cut)
    out[STEPS] = Image.fromarray(a, 'RGBA')

    # basin: west water strip
    a = np.array(sheet(BASIN))
    rgb = a[..., :3].astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    water = (b >= g - 4) & (g >= r + 8) & (rgb.sum(-1) < 360)
    water[:, 48:] = False
    cut = np.zeros_like(water)
    cut[:, 0] = water[:, 0]
    while True:                              # grow from the west edge through connected water (the stair foot too)
        grow = cut.copy()
        grow[1:] |= cut[:-1]; grow[:-1] |= cut[1:]; grow[:, 1:] |= cut[:, :-1]; grow[:, :-1] |= cut[:, 1:]
        grow &= water
        if (grow == cut).all():
            break
        cut = grow
    _cut(a, cut)
    out[BASIN] = Image.fromarray(a, 'RGBA')

    # run deck: mist rows over the bow tip
    a = np.array(sheet(RUN))
    rgb = a[:24, :, :3].astype(int)
    med = np.median(rgb, axis=1)
    ship = np.abs(rgb - med[:, None, :]).sum(-1) > 24
    a[:24][~ship] = 0
    # the fight draws room_eh04k_run_deck_hull.png (tools/eh_art/run_deck_hull.py) in place of this sheet's ship: take
    # its ship pixels (the rail without mist on it, the bow's top rail) so nothing changes on the deck when it swaps
    hull_path = os.path.join(ROOT, f'{ART}/eh04k/room_eh04k_run_deck_hull.png')
    if os.path.exists(hull_path):
        hull = np.array(Image.open(hull_path).convert('RGBA'))
        solid = hull[..., 3] == 255
        a[solid] = hull[solid]
    out[RUN] = Image.fromarray(a, 'RGBA')
    return out


# The way aboard: duckboards the crew laid over the mud from the middle of the basin to her side, round the standing
# stones through the open ground under her hull (the stones' sprites hide anything lower), and a lit lantern hung on
# her plates over the place they meet the deck. Legs are (x0, y0, x1, y1); the slats run across the way. Walkable
# ground only: way_aboard() refuses a leg that touches a collision box in the basin's map. The basin draws the column
# it shares with the open deck (x 480-512 = deck x 0-32: the engine hides the east room's copy), so all of it is here.
WAY_LEGS = [(240, 136, 304, 149),                              # from the middle to the fallen slab, a stepping stone
            (358, 99, 372, 121),                               # off the slab's top edge
            (358, 86, 512, 99)]                                # east under her side and up to her deck plating
LANTERN = (496, 47)                                            # basin sheet: on her plates, over the end of the boards
BOARD = ((118, 108, 88), (106, 98, 80), (96, 88, 72))          # weathered grey timber, a slat at a time
BOARD_HI, BOARD_GAP, BOARD_NAIL, BOARD_END = (134, 124, 100), (40, 38, 33), (74, 68, 56), (70, 64, 52)
LAMPLIGHT = (232, 178, 100)


def map_boxes(room):
    import json
    with open(os.path.join(ROOT, f'public/break_escape/assets/rooms/{room}.json')) as f:
        data = json.load(f)
    return [(o['x'], o['y'], o['x'] + o['width'], o['y'] + o['height'])
            for layer in data['layers'] if layer.get('name') == 'Object Layer 1' for o in layer['objects']]


def boards(rng, img, legs, room):
    for x0, y0, x1, y1 in legs:
        for bx0, by0, bx1, by1 in map_boxes(room):
            if x0 - 1 < bx1 and bx0 < x1 + 1 and y0 - 1 < by1 and by0 < y1 + 1:
                raise SystemExit(f'way_aboard: boards {x0, y0, x1, y1} on collision {bx0, by0, bx1, by1} in {room}')
    cells = {}
    for x0, y0, x1, y1 in legs:
        across = (x1 - x0) >= (y1 - y0)                         # the long side is the way; slats lie across it
        along, wide = (range(x0, x1), (y0, y1)) if across else (range(y0, y1), (x0, x1))
        end, k, off, tone = along.start, 0, 0, BOARD[0]
        for n in along:
            if n >= end:                                        # a new section, a little out of line with the last
                if n < end + 2 and n > along.start:
                    continue                                    # mud between sections
                end, k, off = n + rng.randint(16, 24), 0, rng.choice((-1, 0, 0, 0, 1))
            step, k = k % 4, k + 1
            if step == 0:
                tone = rng.choice(BOARD)
                gone = rng.random() < 0.04                      # a slat gone: the mud shows through
            lo, hi = wide[0] + off, wide[1] + off
            for m in range(lo, hi):
                x, y = (n, m) if across else (m, n)
                edge = m in (lo, hi - 1)
                c = BOARD_GAP if step == 3 else BOARD_HI if step == 0 else tone
                if gone and step != 3:
                    continue
                if edge and step != 3:
                    c = BOARD_END                               # the bearers under the slats' ends
                elif step == 1 and m in (lo + 2, hi - 3):
                    c = BOARD_NAIL
                elif rng.random() < 0.06:
                    c = blend(c, WET_MUD, 0.55)[:3]             # mud off boots
                cells[(x, y)] = c
    for (x, y), c in cells.items():
        img.putpixel((x, y), c + (255,))
    for x, y in cells:                                          # where the boards sit down in the mud
        for dx, dy, f in ((0, 1, 0.55), (1, 0, 0.8), (0, 2, 0.8)):
            p = (x + dx, y + dy)
            if p not in cells and p[0] < img.width and p[1] < img.height and (dy == 1 or (x + y) % 2):
                shade(img, *p, f)
    return set(cells)


def glow(img, cx, cy, radius, colour, strength, keep=lambda x, y: True):
    """Warm lamplight round the lantern, fading out in a dither."""
    for y in range(max(0, cy - radius), min(img.height, cy + radius + 1)):
        for x in range(max(0, cx - radius), min(img.width, cx + radius + 1)):
            d = ((x - cx) ** 2 + ((y - cy) * 1.3) ** 2) ** 0.5 / radius
            if d >= 1 or (d > 0.65 and (x + y) % 2) or not keep(x, y):
                continue
            r, g, b, a = img.getpixel((x, y))
            if a:
                img.putpixel((x, y), blend((r, g, b), colour, strength * (1 - d) ** 1.3)[:3] + (a,))


def lantern(img, x, y):
    """A hurricane lantern hung from a bracket on her plates: dark frame and bail, lit glass, a bright core."""
    frame, glass, core, hi = (24, 22, 19), (232, 180, 88), (255, 242, 182), (250, 214, 130)
    art = ['..f..',
           '.f.f.',
           'fffff',
           'fgggf',
           'fgcgf',
           'fgchf',
           'fgggf',
           'fffff']
    for j, row in enumerate(art):
        for i, ch in enumerate(row):
            c = {'f': frame, 'g': glass, 'c': core, 'h': hi}.get(ch)
            if c:
                img.putpixel((x + i, y + j), c + (255,))
    for i in range(-3, 1):                                     # the bracket out from her plates
        img.putpixel((x + 2 + i, y - 1), frame + (255,))
    img.putpixel((x - 1, y), frame + (255,))
    for i in range(5):                                         # its shadow on the plating below it
        shade(img, x + i, y + len(art), 0.6)


def way_aboard():
    rng = random.Random(1414)
    basin, deck = sheet(BASIN), sheet(DECK)
    cx, cy = LANTERN[0] + 2, LANTERN[1] + 4
    glow(basin, cx, cy, 20, LAMPLIGHT, 0.55, lambda x, y: y < 64)  # on her plates round it
    boards(rng, basin, WAY_LEGS, 'room_eh04g_basin')
    glow(basin, cx, cy + 40, 40, LAMPLIGHT, 0.38, lambda x, y: y >= 64)    # the pool of light on the boards' end
    glow(deck, cx - 480, cy + 40, 40, LAMPLIGHT, 0.38, lambda x, y: x >= 32 and y >= 64)  # and on her deck plating
    lantern(basin, *LANTERN)
    return {BASIN: basin, DECK: deck}


PASSAGE = (64, SILT_END)        # rows of the dry way from the basin onto the open deck


def deck_passage():
    """Live check 25, C: west of the open deck a dim flat block. The way aboard is flat mud (83) on both sheets, and
    the game draws the basin's strip x 480-512 (shown in the deck's hidden first column) darker than the deck's own
    pixels (live 64 against 78), so the strip read as a hard-edged block with a straight step at the seam. Now: the
    basin's mud lifts towards its east edge and the deck's mud dims towards its west edge (dithered ramps, meeting at
    about the same shade), both take a little grit, and the plating's straight left edge gets ragged tongues of mud.
    Art only: no collision changes."""
    import numpy as np
    rng = random.Random(2533)
    basin, deck = np.array(sheet(BASIN)).astype(float), np.array(sheet(DECK)).astype(float)
    y0, y1 = PASSAGE
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
    lum = lambda c: c[:3].mean()
    mud = lambda c: abs(c[0] - c[1]) <= 12 and abs(c[1] - c[2]) <= 12 and 60 < lum(c) < 96

    def ramp(img, x, y, k):                                     # k: full factor at the seam; dithered steps of 1/4
        t = bayer[y % 4, x % 4]
        f = 1 + (k - 1) * (1.0 if t < 0.5 else 0.75)
        img[y, x, :3] = np.clip(img[y, x, :3] * f, 0, 255)

    # the plating's straight left edge: ragged tongues of mud onto it, dithered at the tip
    tongue = ragged(rng, y0, y1, 0, 8, 3)
    for i, y in enumerate(range(y0 + 2, y1 - 2)):
        start = next((x for x in range(32, 90) if all(lum(deck[y, x + j]) > 96 for j in range(3))), None)
        if start is None:
            continue
        src = next((deck[y, x, :3].copy() for x in range(start - 6, 31, -1) if mud(deck[y, x])), None)
        if src is None:                                         # no plain mud in reach (weed, stone): no tongue
            continue
        for x in range(start, start + tongue[i]):
            if x >= start + tongue[i] - 2 and (x + y) % 2:
                continue
            deck[y, x, :3] = src
    for img, x0, x1, k, east in ((basin, 470, 512, 1.10, True), (deck, 0, 66, 0.88, False)):   # deck x < 32: hidden
        for y in range(y0, y1):
            fade = min(1.0, (y - y0) / 6, (y1 - 1 - y) / 6)     # thins out at the rail and at the deck edge
            for x in range(x0, x1):
                c = img[y, x]
                if c[3] < 255 or not mud(c):
                    continue
                w = (x - x0) / (x1 - x0) if east else min(1.0, (x1 - x) / (x1 - 32))
                ramp(img, x, y, 1 + (k - 1) * w * fade)
                r = rng.random()                                # grit: a few darker specks and paler crumbs
                if r < 0.07:
                    img[y, x, :3] *= 0.86
                elif r < 0.10:
                    img[y, x, :3] = np.clip(img[y, x, :3] * 1.08, 0, 255)
    out = lambda a: Image.fromarray(a.round().clip(0, 255).astype('uint8'), 'RGBA')
    return {BASIN: out(basin), DECK: out(deck)}


JOINS = {'basin_square': basin_square,'steps_basin': steps_basin, 'basin_deck': basin_deck, 'square_hut': square_hut, 'ship_walls': ship_walls,
         'deck_break': deck_break, 'thick_bulkhead': thick_bulkhead, 'basin_edges': basin_edges,
         'orme_hull': orme_hull, 'drowned_channel': drowned_channel, 'water_lift': water_lift,
         'steps_sky': steps_sky, 'steps_east': steps_east, 'square_tl': square_tl, 'square_cap': square_cap, 'run_horizon': run_horizon,
         'open_cut': open_cut, 'deck_passage': deck_passage, 'way_aboard': way_aboard}   # passage before the lantern's glow


# The doorless doorways (eh_gap*) are opaque crops of the owner room's sheet, drawn over it: cut them again from the
# painted sheet, or they put the old pixels back. (door image, sheet, x, y, height), six identical 32 px frames.
GAP_DOORS = [('basin_ns', BASIN, 32, 0, 64), ('j_ns', SQUARE, 32, 0, 64), ('deck_side', DECK, 32, 64, 32)]


def gap_doors():
    for name, path, x, y, h in GAP_DOORS:
        crop = sheet(path).crop((x, y, x + 32, y + h))
        out = Image.new('RGBA', (192, h))
        for i in range(6):
            out.paste(crop, (i * 32, 0))
        if name == 'deck_side':                                 # a silted doorway, not a square of plate laid in the mud
            mud = sheet(BASIN).crop((288, 164, 320, 196))
            for i in range(6):
                out.paste(mud, (i * 32, 0))
        out.save(os.path.join(ROOT, f'public/break_escape/assets/tiles/door_eh_gap_{name}.png'))


def main():
    for name, join in JOINS.items():
        DONE.update(join())
    for path, img in DONE.items():
        img.save(os.path.join(ROOT, path))
        print(path)
    gap_doors()
    print('steps_east collision boxes (door steps map, Object Layer 1):', STEPS_EAST_BOXES)


if __name__ == '__main__':
    main()
