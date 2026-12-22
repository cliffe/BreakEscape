#!/usr/bin/env python3
"""EH lodge water: 1x composites of the three waterLap loops over the room renders, one still
(frame 0) and one GIF per room, to judge the art in place. Viewing only: the engine does its own
placement (water-lap.js); rects here are the painted water measured in WATER_MAP.md.
  python3 tools/eh_art/make_water_composites.py <renders_dir> <out_dir> [--sheets DIR] [--rooms quay,culvert]
Sheets: sea_surface_256x128.png (256x128 frames), shore_lap.png (64x16), channel_flow.png (64x24), 16 frames in
one row. Shore tiles along a run step one frame per 64 px tile (stagger); the channel and the sea
are unstaggered, as in the engine, so their lines join across tiles. Rotations and flips are exact pixel transposes; the teal tint is a
multiply, as Phaser's setTint does. No resampling."""
import argparse
from pathlib import Path
from PIL import Image

SHEETS = Path(__file__).resolve().parents[2] / "public/break_escape/assets/atmosphere/water"
TEAL = (0xa8, 0xff, 0xe8)          # multiply tint for the undercroft's green brine
CH_ROWS = (9, 15)                  # the 6-row crop of the channel loop used in the undercroft


def frames(path, fw):
    sheet = Image.open(path).convert("RGBA")
    return [sheet.crop((i * fw, 0, (i + 1) * fw, sheet.height)) for i in range(sheet.width // fw)]


def tint(im, t):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (r * t[0] // 255, g * t[1] // 255, b * t[2] // 255, a)
    return im


def run(fr, i, length, stagger=1):
    """A strip `length` px long along the loop's x axis, tile k showing frame i - k * stagger."""
    out = Image.new("RGBA", (length, fr[0].height), (0, 0, 0, 0))
    for c in range(0, length, fr[0].width):
        out.paste(fr[(i - (c // fr[0].width) * stagger) % len(fr)], (c, 0))
    return out


def sea(fr, i, w, h):
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for y in range(0, h, fr[0].height):
        for x in range(0, w, fr[0].width):
            out.paste(fr[i % len(fr)], (x, y))
    return out


def place(room, layer, x, y, keep=None):
    """Alpha-composite layer at (x, y); keep(px, py) False drops a pixel (mask)."""
    if keep:
        lp = layer.load()
        for ly in range(layer.height):
            for lx in range(layer.width):
                if not keep(x + lx, y + ly):
                    lp[lx, ly] = (0, 0, 0, 0)
    room.alpha_composite(layer, (x, y))


def quay(room, S, i):
    place(room, sea(S["sea"], i, 608, 60), 32, 248)                 # open sea 32-640 x 248-307
    place(room, run(S["shore"], i, 608), 32, 248)                   # foam row 0 on the waterline


def sea_steps(room, S, i):
    landing = lambda px, py: not (px <= 208 and py >= 247)
    place(room, sea(S["sea"], i, 152, 166), 167, 129, landing)      # x 167-318, y 129-294
    sh = S["shore"]
    place(room, run(sh, i, 152), 167, 129)                          # N edge, foam up to y 129
    w_edge = run(sh, i, 128).transpose(Image.ROTATE_90)             # foam row 0 at the left
    place(room, w_edge.crop((0, w_edge.height - 118, 16, w_edge.height)), 167, 129)   # W edge y 129-246
    lip = run(sh, i + 3, 64).transpose(Image.ROTATE_90)
    place(room, lip.crop((0, lip.height - 47, 16, lip.height)), 209, 248)            # landing lip, x 209
    top = run(sh, i + 5, 42).transpose(Image.FLIP_TOP_BOTTOM)       # foam row 0 at the bottom, y 246
    place(room, top, 167, 231, lambda px, py: px >= 167)


def kerbs(room, x0, x1):
    """Per column, the painted kerb rows above and below the culvert channel (grey stone lines),
    gaps (stones, dashes) filled from the nearest measured column."""
    px = room.load()
    grey = lambda p: abs(p[1] - p[2]) <= 4 and p[1] - p[0] <= 22 and sum(p[:3]) >= 255
    cols = {}
    for x in range(x0, x1):
        t = [y for y in range(144, 170) if grey(px[x, y])]
        b = [y for y in range(172, 198) if grey(px[x, y])]
        if t and b and 24 <= min(b) - max(t) <= 30:
            cols[x] = (max(t), min(b))
    known = sorted(cols)
    return {x: cols[min(known, key=lambda k: abs(k - x))] for x in range(x0, x1)}


def culvert(room, S, i):
    # flows east, as the painted chevrons; each column follows the wavy bank (kerb row + 2) and is
    # clipped between the kerbs; the stepping stones (x 126-152) stay clear
    k = kerbs(room, 30, 330)
    strip = run(S["channel"], i, 300, 0)
    sp = strip.load()
    layer = Image.new("RGBA", (300, 60), (0, 0, 0, 0))
    lp = layer.load()
    for x in range(300):
        top, bot = k[30 + x]
        if 126 <= 30 + x <= 152:
            continue
        for y in range(strip.height):
            ry = top + 2 + y
            if top < ry < bot and sp[x, y][3]:
                lp[x, ry - 140] = sp[x, y]
    place(room, layer, 30, 140)


def undercroft(room, S, i):
    cx, cy, rx, ry = 318, 196, 50, 16                                # font interior, inside the rim
    font = lambda px, py: ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1
    place(room, tint(sea(S["sea"], i, 106, 38), TEAL), 265, 177, font)
    ch = [tint(f.crop((0, CH_ROWS[0], f.width, CH_ROWS[1])), TEAL) for f in S["channel"]]
    # brine flows from the E door (culvert) west, down, then west into the font
    place(room, run(ch, i, 96, 0).transpose(Image.FLIP_LEFT_RIGHT).crop((96 - 67, 0, 96, 6)), 541, 94)  # top run x 541-607, stops short of the E door lane
    down = run(ch, i, 128, 0).transpose(Image.ROTATE_270)          # flow east becomes flow south
    place(room, down.crop((0, 0, 6, 108)), 541, 101)                # x 541-546, y 101-208
    place(room, run(ch, i, 181, 0).transpose(Image.FLIP_LEFT_RIGHT), 366, 209)       # bottom run x 366-546


ROOMS = {"quay": (quay, 6), "sea_steps": (sea_steps, 6), "culvert": (culvert, 8), "undercroft": (undercroft, 8)}

ap = argparse.ArgumentParser()
ap.add_argument("renders")
ap.add_argument("out")
ap.add_argument("--sheets", default=str(SHEETS))
ap.add_argument("--rooms", default=",".join(ROOMS))
a = ap.parse_args()
sd = Path(a.sheets)
S = {"sea": frames(sd / "sea_surface_256x128.png", 256), "shore": frames(sd / "shore_lap.png", 64),
     "channel": frames(sd / "channel_flow.png", 64)}
out = Path(a.out)
out.mkdir(parents=True, exist_ok=True)
for name in a.rooms.split(","):
    fn, fps = ROOMS[name]
    base = Image.open(Path(a.renders) / f"room_eh_lodge_{name}.png").convert("RGBA")
    comp = []
    for i in range(16):
        r = base.copy()
        fn(r, S, i)
        comp.append(r.convert("RGB"))
    comp[0].save(out / f"{name}_f00.png")
    comp[0].save(out / f"{name}.gif", save_all=True, append_images=comp[1:], duration=int(1000 / fps), loop=0)
    print("wrote", out / f"{name}.gif", base.size, f"{fps} fps")
