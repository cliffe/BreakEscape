#!/usr/bin/env python3
"""Placeholder water sheets for systems/atmosphere/water-lap.js, until the final art lands.

Writes three sheets to public/break_escape/assets/atmosphere/water/, 16 frames each in one row:
  sea_surface.png    64x64 frames: a copy of loop 1 (tools/eh_art/water_sources/sea_surface_64x64x16.png)
  shore_lap.png      64x16 frames: loop 2 candidate a, frames f00-f15 from a folder given with --shore
  channel_flow.png   64x24 frames: drawn here, pale current dashes drifting east, x-tileable in every frame

Usage: python3 tools/eh_art/water_placeholders.py --shore <dir with f00.png..f15.png>
"""
import argparse
import os

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public/break_escape/assets/atmosphere/water')
FRAMES = 16

# Channel palette: transparent water (the painted sheet shows through), three pale steps for the dashes
DASH = [(0x4a, 0x7a, 0x8f, 255), (0x6f, 0x9e, 0xa8, 255), (0x9c, 0xc4, 0xc4, 255)]
# Dash rows: (row, length, start x, speed in px per frame); speeds divide 64 so each frame tiles and the loop closes
DASHES = [(3, 6, 5, 4), (6, 4, 40, 8), (9, 7, 22, 4), (12, 5, 51, 8), (15, 6, 12, 4), (18, 4, 33, 8), (21, 5, 58, 4)]


def channel_sheet():
    sheet = Image.new('RGBA', (64 * FRAMES, 24), (0, 0, 0, 0))
    for f in range(FRAMES):
        for row, length, x0, speed in DASHES:
            head = (x0 + speed * f) % 64
            for i in range(length):
                x = (head - i) % 64
                # brightest at the head, a 3-step dither back along the tail
                step = 2 if i == 0 else (1 if i < length // 2 else 0)
                if step == 0 and (x + row) % 2:
                    continue
                sheet.putpixel((f * 64 + x, row), DASH[step])
    return sheet


def shore_sheet(src):
    sheet = Image.new('RGBA', (64 * FRAMES, 16), (0, 0, 0, 0))
    for f in range(FRAMES):
        frame = Image.open(os.path.join(src, f'f{f:02d}.png')).convert('RGBA')
        if frame.size != (64, 16):
            raise SystemExit(f'f{f:02d}.png is {frame.size}, expected (64, 16)')
        sheet.paste(frame, (f * 64, 0))
    return sheet


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shore', required=True, help='folder holding f00.png..f15.png (64x16 each)')
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    sea = Image.open(os.path.join(ROOT, 'tools/eh_art/water_sources/sea_surface_64x64x16.png')).convert('RGBA')
    if sea.size != (64 * FRAMES, 64):
        raise SystemExit(f'sea sheet is {sea.size}')
    sea.save(os.path.join(OUT, 'sea_surface.png'))
    shore_sheet(args.shore).save(os.path.join(OUT, 'shore_lap.png'))
    channel_sheet().save(os.path.join(OUT, 'channel_flow.png'))
    for name in ('sea_surface.png', 'shore_lap.png', 'channel_flow.png'):
        print(name, Image.open(os.path.join(OUT, name)).size)


if __name__ == '__main__':
    main()
