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


OVERLAP = 64    # a south room is drawn over the bottom 64 px of the room above, so that room shows down to here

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
    for x0, x1 in ((98, 344), (458, 512)):              # clear of the stair and the gangway
        quay_lip(rng, steps, below, x0, x1, quay_blocks(square))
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
    for box, turn, xy in (((0, 0, 20, 5), None, (352, 82)), ((2, 5, 16, 10), Image.ROTATE_90, (384, 96)),
                          ((6, 2, 24, 7), None, (372, 108))):
        board = planks.crop(box)
        board = board.transpose(turn) if turn else board
        for x in range(board.width):
            shade(img, xy[0] + x, xy[1] + board.height, 0.55)
        img.paste(board, xy)
    draw = ImageDraw.Draw(img)                              # the rope rails hang loose over the drop
    for line in (((364, 37), (362, 44), (362, 53), (364, 59)), ((390, 50), (389, 57), (391, 63))):
        draw.line(line, fill=(104, 96, 78, 255))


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
        for x in range(reach[i]):
            if x > reach[i] - 4 and (x + y) % 2:
                continue
            deck.putpixel((x, y), mud.getpixel((x % mud.width, y % mud.height)))
    for xy in ((32, 70), (56, 96), (34, 150), (60, 206), (38, 232), (50, 268)):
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
    for n, x in enumerate((112, 150, 205, 238, 296, 476)):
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
JOINS = {'basin_square': basin_square, 'steps_basin': steps_basin, 'basin_deck': basin_deck, 'square_hut': square_hut, 'ship_walls': ship_walls,
         'deck_break': deck_break, 'thick_bulkhead': thick_bulkhead, 'basin_edges': basin_edges}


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


if __name__ == '__main__':
    main()
