#!/usr/bin/env python3
"""The run deck (eh04k) on a glass-flat sea, and its bow waves as a separate layer.

The story has the sea flat calm, with no wind, until the ship gets under way. This script repaints the sea round
the bow as still green-black water (faint morning light near the horizon, the hull reflected along its side) and
lifts the bow waves and foam into room_eh04k_run_deck_wake.png: transparent, same size and alignment, drawn over
the calm picture once the ship is moving.

Reads the shipped sheet from BASE with `git show`, so running it again gives the same result.
Art only: nothing is resized; every ship pixel (deck, rail, objects, coaming) is kept as it was.

  python3 tools/eh_art/run_deck_calm.py [--preview DIR]
"""
import io, os, random, subprocess, sys
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = 'public/break_escape/assets/art_holding/eh04k'
RUN = f'{ART}/room_eh04k_run_deck.png'
WAKE = f'{ART}/room_eh04k_run_deck_wake.png'
BASE = '9acb098bcb'

SKY = 24            # rows 0-23 are sky and stay as they are; the sea starts at the horizon row
SIDES, SIDE = 143, 55   # from this row down the hull's sides are straight, at x 55 and 512 - 55
RAIL = {(183, 186, 184), (105, 106, 107), (98, 101, 101), (107, 110, 109), (93, 95, 95)}   # rail and stanchions
mirror = {}             # rail pixels under spray, taken from the other side of the bow: filled in by masks()
SLACK = 2               # foam within this many pixels of other foam counts as one wave
SPRAY_ROWS = 112        # above this row the bow wave throws spray onto the bulwark; below it these colours are rail
SPRAY = {(205, 218, 216), (186, 201, 199), (167, 181, 176), (161, 177, 170), (155, 171, 165), (149, 167, 160),
         (145, 163, 157)}

# Pass 6: the shared morning sea renders as (36, 54, 56) beside the rooms; this sheet renders as 1.02 * paint - 8, so
# the open water nearest the ship is painted (43, 61, 63), and it pales in steps towards the horizon
DEEP = (43, 61, 63)
BANDS = [           # (first row, colour): the morning light on the water fades from the horizon down
    (24, (88, 102, 100)),
    (25, (72, 88, 88)),
    (28, (63, 79, 80)),
    (36, (57, 73, 74)),
    (54, (52, 69, 70)),
    (84, (47, 65, 67)),
    (130, DEEP),
]
WATERLINE = (24, 33, 35)                    # the dark line where the hull meets still water
REFLECT = ((52, 62, 64), (58, 68, 70))      # the grey hull mirrored in the water, with faint ripple rows
RAIL_GLEAM = (74, 86, 86)                   # the light top rail, mirrored further out


def sheet(path):
    data = subprocess.run(['git', '-C', ROOT, 'show', f'{BASE}:{path}'], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(data)).convert('RGBA')


def masks(img):
    """(ship, sea): ship is the one big 8-connected body of non-sea colours below the sky; sea is the rest."""
    W, H = img.size
    px = img.load()
    edge = [(x, y) for x in list(range(0, 45)) + list(range(470, W)) for y in range(SKY, H)]
    sea_colours = {px[p][:3] for p in edge}
    ship_colours = {px[x, y][:3] for x in range(70, 442) for y in range(150, H)}
    ship_colours |= {px[x, y][:3] for x in range(140, 372) for y in range(70, 150)}
    ship_colours |= {px[x, y][:3] for x in list(range(55, 65)) + list(range(448, 458)) for y in range(150, H)}
    sea_only = sea_colours - ship_colours

    cand = [[y >= SKY and px[x, y][:3] not in sea_only for x in range(W)] for y in range(H)]
    seen = [[False] * W for _ in range(H)]
    best = []
    for y0 in range(SKY, H):
        for x0 in range(W):
            if seen[y0][x0] or not cand[y0][x0]:
                continue
            seen[y0][x0] = True
            q, pts = [(x0, y0)], []
            while q:
                x, y = q.pop()
                pts.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        a, b = x + dx, y + dy
                        if 0 <= a < W and SKY <= b < H and not seen[b][a] and cand[b][a]:
                            seen[b][a] = True
                            q.append((a, b))
            if len(pts) > len(best):
                best = pts
    body = [[False] * W for _ in range(H)]
    for x, y in best:
        body[y][x] = True

    # foam specks that touch the hull join that body; the hull is mirror-symmetric (x <-> 512 - x), so on each row
    # the side that reaches less far out is the hull, and anything beyond it is spray. Below row SIDES the sides run
    # straight at x 55 and 457.
    ship = [[False] * W for _ in range(H)]
    for y in range(SKY, H):
        xs = [x for x in range(W) if body[y][x]]
        if not xs:
            continue
        left = SIDE if y >= SIDES else max(min(xs), W - max(xs))
        for x in xs:
            if left <= x <= W - left:
                ship[y][x] = True
    sea = [[y >= SKY and not ship[y][x] for x in range(W)] for y in range(H)]
    spray = {(x, y) for y in range(SKY, SPRAY_ROWS) for x in range(W) if ship[y][x] and px[x, y][:3] in SPRAY}
    mirror.clear()
    # spray lying on water (more water than dry ship round it) becomes water; the rest lies on the bulwark.
    # Settled from the outside in, so a clump of spray over the water turns to water a ring at a time.
    changed = True
    while changed:
        changed = False
        for x, y in sorted(spray):
            if not ship[y][x]:
                continue
            wet = dry = 0
            for b in range(max(SKY, y - 2), min(H, y + 3)):
                for a in range(max(0, x - 2), min(W, x + 3)):
                    if sea[b][a]:
                        wet += 1
                    elif ship[b][a] and (a, b) not in spray:
                        dry += 1
            if wet > dry or dry == 0:
                ship[y][x], sea[y][x] = False, True
                changed = True
    spray = {p for p in spray if ship[p[1]][p[0]]}

    # where foam hid the rail or hull, the bow is mirror-symmetric (x <-> 512 - x): take them back from the other side
    for y in range(SKY, SIDES):
        for x in range(W):
            m = W - x
            if (sea[y][x] and 0 <= m < W and ship[y][m] and (m, y) not in spray and px[m, y][:3] not in SPRAY
                    and px[x, y][1] >= 65):
                ship[y][x], sea[y][x] = True, False
                spray.add((x, y))
                mirror[(x, y)] = px[m, y]
    return ship, sea, spray


def distance(ship, sea, W, H):
    """Steps (8-way) from each sea pixel to the nearest ship pixel."""
    INF = 10 ** 6
    d = [[INF] * W for _ in range(H)]
    q = deque()
    for y in range(SKY, H):
        for x in range(W):
            if ship[y][x]:
                d[y][x] = 0
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                a, b = x + dx, y + dy
                if 0 <= a < W and SKY <= b < H and sea[b][a] and d[b][a] > d[y][x] + 1:
                    d[b][a] = d[y][x] + 1
                    q.append((a, b))
    return d


def band(y, x):
    """The base colour of open water at row y, the band edges dithered over two rows."""
    colour = BANDS[0][1]
    for i, (start, c) in enumerate(BANDS):
        if y >= start:
            colour = c
            nxt = BANDS[i + 1][0] if i + 1 < len(BANDS) else None
            if nxt is not None and y >= nxt - 2 and start != 24 and (x + y) % 2 == 0:
                colour = BANDS[i + 1][1]
    return colour


def lighter(c, k):
    return tuple(min(255, int(v + k)) for v in c)


def dry(orig, ship, spray):
    """The bulwark under the spray: each spray pixel takes the commonest dry ship colour within two pixels."""
    out = orig.copy()
    src, px = orig.load(), out.load()
    for x, y in sorted(spray):
        if (x, y) in mirror:
            px[x, y] = mirror[(x, y)]
            continue
        seen = {}
        for r in (2, 3, 4):
            for b in range(y - r, y + r + 1):
                for a in range(x - r, x + r + 1):
                    if 0 <= a < orig.width and SKY <= b < orig.height and ship[b][a] and (a, b) not in spray:
                        c = src[a, b]
                        seen[c] = seen.get(c, 0) + 1
            if seen:
                break
        px[x, y] = max(sorted(seen), key=lambda c: seen[c])
    return out


def calm(orig, ship, sea, spray):
    W, H = orig.size
    out = dry(orig, ship, spray)
    px = out.load()
    d = distance(ship, sea, W, H)
    rng = random.Random(4417)

    for y in range(SKY, H):
        for x in range(W):
            if sea[y][x]:
                px[x, y] = band(y, x) + (255,)

    # morning light on still water: long thin streaks, thicker near the horizon, a step lighter than the band
    for y in range(SKY + 1, H):
        chance = 0.07 if y < 40 else 0.04 if y < 90 else 0.022
        x = 0
        while x < W:
            if rng.random() < chance:
                length = rng.randrange(4, 18 if y < 60 else 11)
                for i in range(length):
                    if x + i < W and sea[y][x + i] and d[y][x + i] > 7:
                        px[x + i, y] = lighter(band(y, x + i), 6 if y > 60 else 10) + (255,)
                x += length + rng.randrange(6, 30)
            else:
                x += 1

    # the hull mirrored in the water: a dark waterline, then a grey band with faint ripple rows, fading out
    for y in range(SKY + 1, H):
        for x in range(W):
            if not sea[y][x]:
                continue
            k = d[y][x]
            if k == 1:
                px[x, y] = WATERLINE + (255,)
            elif 2 <= k <= 6:
                px[x, y] = (REFLECT[1] if y % 4 == 0 and (x // 3) % 3 else REFLECT[0]) + (255,)
                if k == 5 and y % 3 and (x // 5) % 2:
                    px[x, y] = RAIL_GLEAM + (255,)
            elif k == 7 and (x + y) % 2 == 0:
                px[x, y] = REFLECT[0] + (255,)
    return out


def wake_layer(orig, ship, sea, spray):
    """The original's bow waves and foam only: light sea pixels near the hull or running out of the picture."""
    W, H = orig.size
    src = orig.load()
    foam = [[sea[y][x] and y > SKY and src[x, y][1] >= 65 for x in range(W)] for y in range(H)]

    # group the foam (with SLACK px of slack) and keep the groups that touch the hull or leave the picture
    near = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if foam[y][x]:
                for b in range(max(0, y - SLACK), min(H, y + SLACK + 1)):
                    for a in range(max(0, x - SLACK), min(W, x + SLACK + 1)):
                        near[b][a] = True
    d = distance(ship, sea, W, H)
    seen = [[False] * W for _ in range(H)]
    keep = [[False] * W for _ in range(H)]
    for y0 in range(H):
        for x0 in range(W):
            if seen[y0][x0] or not near[y0][x0]:
                continue
            seen[y0][x0] = True
            q, pts = [(x0, y0)], []
            while q:
                x, y = q.pop()
                pts.append((x, y))
                for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= a < W and 0 <= b < H and not seen[b][a] and near[b][a]:
                        seen[b][a] = True
                        q.append((a, b))
            touches_hull = any(sea[y][x] and d[y][x] <= 4 for x, y in pts) or any(
                not sea[y][x] and y >= SKY for x, y in pts)
            if touches_hull:
                for x, y in pts:
                    keep[y][x] = True

    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    o = out.load()
    for y in range(H):
        for x in range(W):
            if foam[y][x] and keep[y][x]:
                o[x, y] = src[x, y][:3] + (255,)
    for x, y in spray:
        o[x, y] = src[x, y][:3] + (255,)
    return out


def main():
    orig = sheet(RUN)
    ship, sea, spray = masks(orig)
    still = calm(orig, ship, sea, spray)
    wake = wake_layer(orig, ship, sea, spray)
    assert still.size == orig.size == wake.size
    still.save(os.path.join(ROOT, RUN))
    wake.save(os.path.join(ROOT, WAKE))
    if '--preview' in sys.argv:
        out = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(out, exist_ok=True)
        orig.save(os.path.join(out, 'before.png'))
        still.save(os.path.join(out, 'after.png'))
        both = still.copy()
        both.alpha_composite(wake)
        both.save(os.path.join(out, 'after_plus_wake.png'))
        wake.save(os.path.join(out, 'wake_only.png'))
        mask = Image.new('RGB', orig.size)
        mask.putdata([(255, 255, 255) if ship[y][x] else (0, 0, 0) for y in range(orig.height) for x in range(orig.width)])
        mask.save(os.path.join(out, 'ship_mask.png'))


if __name__ == '__main__':
    main()
