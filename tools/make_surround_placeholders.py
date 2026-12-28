#!/usr/bin/env python3
"""Placeholder art for scenarios/test_outdoor_surround (outdoor.surround engine test).

Plain colour bands with a 32 px grid and a bright frame 48 px in from each edge, so any parallax shift, a wrong
depth or a scaled draw shows at a glance. Not game art: real scenery is painted to
tmp/handover/be0-surround/CONTRACT.md and registered in its own art set.

  python3 tools/make_surround_placeholders.py   # writes public/break_escape/assets/art_holding/test_surround/*.png
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public/break_escape/assets/art_holding/test_surround'

# key: (width, height, band colours top to bottom, grid colour, frame colour or None, transparent above row)
LAYERS = {
    # parallax 0.3: a wide sea with horizon bands; 48 px spare on every edge (the frame marks it)
    'test_surround_far': (1088, 768, [(18, 30, 54), (24, 46, 78), (30, 62, 98), (36, 78, 112)], (60, 100, 140), (255, 210, 60)),
    # parallax 0.15: an island block beyond the water
    'test_surround_mid': (288, 192, [(52, 70, 48), (64, 86, 56), (78, 100, 64)], (110, 140, 90), (255, 120, 200)),
    # parallax 0: a quay edge touching the room's south side (no frame: it must not move)
    'test_surround_near': (448, 64, [(92, 88, 80), (70, 66, 60)], (130, 124, 112), None),
}


def make(key, w, h, bands, grid, frame):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 255))
    d = ImageDraw.Draw(img)
    bh = h / len(bands)
    for i, c in enumerate(bands):
        d.rectangle([0, round(i * bh), w - 1, round((i + 1) * bh) - 1], fill=c + (255,))
    for x in range(0, w, 32):
        d.line([(x, 0), (x, h - 1)], fill=grid + (255,))
    for y in range(0, h, 32):
        d.line([(0, y), (w - 1, y)], fill=grid + (255,))
    if frame:
        d.rectangle([48, 48, w - 49, h - 49], outline=frame + (255,), width=2)
    # a corner marker (top-left) so a flipped or offset draw is obvious
    d.rectangle([0, 0, 15, 15], fill=(255, 255, 255, 255))
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f'{key}.png')
    print(f'{OUT / key}.png {w}x{h}')


if __name__ == '__main__':
    for k, (w, h, bands, grid, frame) in LAYERS.items():
        make(k, w, h, bands, grid, frame)
