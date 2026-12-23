#!/usr/bin/env python3
"""Hand fixes for eddie_tarrant's walk south frames (override files, export size, whole pixels).

The cloth stays on the picture's left shoulder (as in idle south), the hip pouch shows in every
frame, the skin patch at the ankle is trouser colour and frame_001's mouth is shut. Safe to run
again. Then `pixellab_pipeline.py import eddie_tarrant --offline --force`.
"""
from pathlib import Path
from PIL import Image

FOLDER = Path(__file__).resolve().parent / "walk/south"
ims = [Image.open(FOLDER / f"frame_{i:03d}.png").convert("RGBA") for i in range(6)]


def rgb(h):
    return tuple(bytes.fromhex(h)) + (255,)


def copy(src, dst, points, dx, dy):
    for x, y in points:
        p = ims[src].getpixel((x, y))
        if p[3]:
            ims[dst].putpixel((x + dx, y + dy), p)


def box(x0, x1, y0, y1):  # inclusive
    return [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]


# cloth onto the left shoulder
copy(5, 0, box(22, 26, 20, 30), 0, 1)
copy(3, 2, box(22, 26, 20, 30), 0, 0)

# frame_000: jacket where the cloth was on the right shoulder
CLOTH = {rgb(h) for h in ("959386", "76695c", "a5997c", "b3b2a6", "aaa898", "e7dab6", "d7cbaa")}
for x, y in box(35, 39, 21, 30):
    if ims[0].getpixel((x, y)) in CLOTH:
        p = ims[2].getpixel((x, y - 1))
        ims[0].putpixel((x, y), p if p[3] and p not in CLOTH else rgb("3e513d"))

# hip pouch and tag from frame_003
POUCH = box(34, 36, 35, 35) + box(33, 37, 36, 42) + box(34, 36, 43, 43)
copy(3, 1, POUCH, -1, -1)
copy(3, 2, POUCH, -1, -1)

# closed mouth from frame_000
copy(0, 1, box(28, 33, 17, 19), -1, -1)

# ankle skin to trouser colour (light pixels lighter)
ANKLE = {"b77a5d": "303736", "a16d4f": "303736", "916d58": "2c3131", "936349": "2c3131",
         "984e3d": "1d2224", "784e39": "1d2224", "684433": "1d2224"}
TABLE = {rgb(a): rgb(b) for a, b in ANKLE.items()}
for im in ims:
    for x, y in box(18, 42, 49, 56):
        p = im.getpixel((x, y))
        if p in TABLE:
            im.putpixel((x, y), TABLE[p])

for i, im in enumerate(ims):
    im.save(FOLDER / f"frame_{i:03d}.png")
