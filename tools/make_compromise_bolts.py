#!/usr/bin/env python3
"""Draw the lightning that clings to a compromised machine's picture on the network map.

Each picture kind (pc, device, printer, phone, share) gets a row of three 32x32 frames, drawn over
its 24x24 picture with 4 px spare each side. The arcs are placed from the picture's own outline,
read from the map CSS, so they cross its edges wherever that kind's edges are. Frames 1 and 2 are
the flicker when a machine is first compromised; frame 3 is where the arcs settle.
Shown at this size or a whole-number scale, never resized.
"""
import math
import random
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / 'public/break_escape/css/network-view-map.css'
OUT = ROOT / 'public/break_escape/assets/icons/compromise-bolts.png'

FRAME = 32
PAD = 4  # the picture sits 4 px in from each side of a frame
KINDS = ['pc', 'device', 'printer', 'phone', 'share']

CORE = (250, 253, 255, 255)
PALE = (150, 214, 255, 255)
MID = (64, 140, 246, 255)


def outline(kind):
    """The picture's bounding box (x0, y0, x1, y1), inclusive, from its CSS gradient blocks."""
    block = re.search(r'\.nv-pic-' + kind + r'\b[^{]*\{(.*?)\}', CSS.read_text(), re.S).group(1)
    rects = [tuple(map(int, m)) for m in re.findall(r'(\d+)px (\d+)px / (\d+)px (\d+)px', block)]
    return (min(x for x, _, _, _ in rects), min(y for _, y, _, _ in rects),
            max(x + w for x, _, w, _ in rects) - 1, max(y + h for _, y, _, h in rects) - 1)


def jag(points, rng, amp, depth):
    """Midpoint displacement: each leg split and its middle pushed sideways, less each time."""
    for _ in range(depth):
        out = [points[0]]
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            dx, dy = bx - ax, by - ay
            n = math.hypot(dx, dy) or 1
            k = rng.uniform(-amp, amp)
            t = rng.uniform(0.35, 0.65)
            out += [(ax + dx * t - dy / n * k, ay + dy * t + dx / n * k), (bx, by)]
        points = out
        amp *= 0.55
    return [(round(x), round(y)) for x, y in points]


def raster(points):
    """Pixels of a polyline, 8-connected (Bresenham)."""
    px = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x1 > x0 else -1), (1 if y1 > y0 else -1)
        err = dx + dy
        while True:
            if not px or px[-1] != (x0, y0):
                px.append((x0, y0))
            if (x0, y0) == (x1, y1):
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy
    return px


def arc(rng, pts):
    """One arc through its guide points with a short fork: (white core, pale ends, blue tips)."""
    path = raster(jag(pts, rng, 1.8, 2))
    i = rng.randrange(len(path) // 3, max(len(path) // 3 + 1, 2 * len(path) // 3))
    (x, y), (nx, ny) = path[i], path[min(i + 1, len(path) - 1)]
    ang = math.atan2(ny - y, nx - x) + rng.choice((-1, 1)) * rng.uniform(0.7, 1.2)
    ln = rng.uniform(2.5, 4)
    fork = raster(jag([(x, y), (x + math.cos(ang) * ln, y + math.sin(ang) * ln)], rng, 0.8, 1))[1:]
    # the ends fade: white, then pale, then a blue tip
    tips = {path[0], path[-1]} | set(fork[-1:])
    pale = {path[1], path[-2]} | set(fork[-2:-1])
    core = (set(path) | set(fork)) - tips - pale
    return core, pale - tips, tips


# A narrow picture has room for two arcs, not three
NARROW = {'phone': {'l'}}


def frame(kind, shapes, seed):
    """One frame: the named arcs round this kind's outline."""
    x0, y0, x1, y1 = (v + PAD for v in outline(kind))
    w, h = x1 - x0, y1 - y0
    rng = random.Random(f'{kind}:{seed}')
    j = lambda: rng.randint(-1, 1)
    guides = {
        # across the top left corner: in from above, over the corner, out past the left side
        'tl': [(x0 + w * 0.55 + j(), y0 - 3), (x0 + w * 0.28, y0 + 2 + j()), (x0 + 1 + j(), y0 + 1), (x0 - 3, y0 + h * 0.28 + j())],
        # down the left side, in and out of the frame
        'l': [(x0 - 3, y0 + h * 0.6 + j()), (x0 + 2, y0 + h * 0.7 + j()), (x0 - 1, y0 + h * 0.84), (x0 + min(3, w * 0.2) + j(), y1 + 2)],
        # over the bottom right corner
        'br': [(x1 + 3, y0 + h * 0.5 + j()), (x1 - 2 + j(), y0 + h * 0.66), (x1 + 1, y1 - 1 + j()), (x1 - w * 0.4 + j(), y1 + 3)],
        # the flicker's other places
        'tr': [(x1 - w * 0.55 + j(), y0 - 3), (x1 - w * 0.25, y0 + 2 + j()), (x1 - 1 + j(), y0 + 1), (x1 + 3, y0 + h * 0.32 + j())],
        'bl': [(x0 - 3, y0 + h * 0.5 + j()), (x0 + 2 + j(), y0 + h * 0.68), (x0 - 1, y1 - 1 + j()), (x0 + w * 0.42 + j(), y1 + 3)],
        'r': [(x1 + 3, y0 + h * 0.15 + j()), (x1 - 2, y0 + h * 0.3 + j()), (x1 + 1, y0 + h * 0.45), (x1 - 1 + j(), y0 + h * 0.62)],
        't': [(x0 + w * 0.15, y0 - 2 + j()), (x0 + w * 0.4 + j(), y0 + 2), (x0 + w * 0.6, y0 - 1 + j()), (x0 + w * 0.85, y0 + 2 + j())],
    }
    core, pale, tips = set(), set(), set()
    for s in shapes:
        if s in NARROW.get(kind, ()):
            continue
        c, p, t = arc(rng, guides[s])
        core, pale, tips = core | c, pale | p, tips | t
    inside = lambda p: 0 <= p[0] < FRAME and 0 <= p[1] < FRAME
    drawn = core | pale | tips
    img = Image.new('RGBA', (FRAME, FRAME))
    # a thin, broken edge of pale blue beside the white
    for x, y in sorted(core):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in drawn and inside(q) and rng.random() < 0.38:
                img.putpixel(q, PALE)
                drawn.add(q)
    for colour, pixels in ((MID, tips), (PALE, pale), (CORE, core)):
        for q in pixels:
            if inside(q):
                img.putpixel(q, colour)
    return img


# The flicker's two frames, then where the arcs settle
FRAMES = [(('tr', 'bl'), 1), (('t', 'l', 'r'), 2), (('tl', 'l', 'br'), 3)]


def main():
    sheet = Image.new('RGBA', (FRAME * len(FRAMES), FRAME * len(KINDS)))
    for row, kind in enumerate(KINDS):
        for col, (shapes, seed) in enumerate(FRAMES):
            sheet.paste(frame(kind, shapes, seed), (col * FRAME, row * FRAME))
    sheet.save(OUT)
    print(OUT)


if __name__ == '__main__':
    main()
