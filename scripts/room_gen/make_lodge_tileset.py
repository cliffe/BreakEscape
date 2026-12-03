#!/usr/bin/env python3
"""
Build the eh_lodge room sheets (tiles/rooms/room_lodge_*.png): repaints of room6.png for
the ten room_lodge_* maps (builders in room_gen/lodge_rooms.py), made the same way as
make_m10_tileset.py (whose helpers it imports; no other mission's sheet is touched).

The lodge is a converted Victorian seamen's chapel: dark oak dado, sea-green and slate
walls, brass, runner carpet, oak boards. Four material families:

  public   oak boards, sea-green wall, brass line over an oak dado
           foyer (marble chequer, a brass compass medallion at the spawn tile: NOT a star,
           nothing public may look cult-marked), hall (red runner up the aisle),
           bar (worn boards), library (oval rug), office (worn rug)
  plain    cloakroom: pale boards, cream wall, a boot mat by the foyer door
  outdoor  terrace: flagstones, whitewashed wall, slate side strips
  stone    vestry (cold flags), sea steps (wet dressed stone, brine runnel),
           undercroft (wet stone, wave lines round the font, a brine channel to a culvert
           pool in the SE corner; waves and flagstones, no closed bright ring)

Every sheet keeps room6's tile layout. Every sheet needs a this.load.image line in game.js.
Usage: python3 scripts/room_gen/make_lodge_tileset.py
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_uni_tileset import hashxy, shade  # noqa: E402
from make_aes_tileset import base_walls, paint_floor, paint_line, paint_wear, floor_at  # noqa: E402
from make_m09_tileset import paint_stain  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public/break_escape/assets/tiles/rooms"

BRASS = (196, 160, 74)
BRASS_DARK = (150, 118, 52)

PUBLIC_WALLS = dict(back=(98, 138, 124), side=(88, 124, 112), mortar=None,
                    brand=BRASS, skirting=(128, 88, 52), skirting_dark=(92, 62, 36))
PLAIN_WALLS = dict(back=(214, 208, 186), side=(196, 190, 168), mortar=None,
                   brand=(150, 140, 118), skirting=(140, 112, 80), skirting_dark=(104, 82, 58))
TERRACE_WALLS = dict(back=(222, 220, 208), side=(110, 132, 146), mortar=None,
                     brand=(150, 160, 160), skirting=(120, 126, 126), skirting_dark=(88, 94, 96))
VESTRY_WALLS = dict(back=(120, 128, 136), side=(108, 116, 124), mortar=(98, 106, 114),
                    brand=(96, 104, 112), skirting=(84, 90, 98), skirting_dark=(66, 72, 80))
STEPS_WALLS = dict(back=(98, 118, 118), side=(88, 108, 108), mortar=(112, 134, 134),
                   brand=(70, 104, 96), skirting=(70, 88, 90), skirting_dark=(54, 70, 72))
CROFT_WALLS = dict(back=(92, 112, 114), side=(82, 102, 106), mortar=(108, 132, 134),
                   brand=(64, 112, 104), skirting=(66, 84, 88), skirting_dark=(52, 68, 72))


# --- floor textures -----------------------------------------------------------

def oak_pixel(x, y, base=(168, 120, 70)):
    """Oak boards: 8 px boards running east-west, a dark seam, end joints staggered."""
    row = y // 8
    if y % 8 == 0:
        return shade(base, 0.72)
    if (x + (row * 37) % 64) % 64 == 0:
        return shade(base, 0.78)
    h = hashxy(x // 3, y)
    c = base
    if h % 4 == 0:
        c = shade(base, 0.95)
    elif h % 7 == 0:
        c = shade(base, 1.07)
    if hashxy(x, y) % 31 == 0:
        c = shade(base, 0.88)
    return c


def oak_worn_pixel(x, y):
    return oak_pixel(x, y, base=(158, 114, 68))


def marble_pixel(x, y):
    """Marble chequer: 32 px cream and sea-grey squares, veined."""
    dark = ((x // 32) + (y // 32)) % 2 == 1
    base = (120, 136, 134) if dark else (222, 218, 204)
    if x % 32 == 0 or (y % 32 == 0 and y != 64):
        return shade(base, 0.8 if not dark else 1.1)
    h = hashxy(x // 2, y // 2)
    if h % 11 == 0:
        return shade(base, 0.93)
    if (x + 2 * y) % 41 == 0 and h % 3 == 0:
        return shade(base, 0.88)
    return base


def pale_board_pixel(x, y):
    return oak_pixel(x, y, base=(190, 160, 112))


def flag_pixel(x, y, base=(150, 156, 152), seam=(104, 110, 108)):
    """Flagstones: irregular 48 x 32 slabs with offset courses, soft mottling."""
    course = y // 32
    xo = x + (24 if course % 2 else 0)
    if (y % 32 == 0 and y != 64) or xo % 48 == 0:
        return seam
    m = hashxy(xo // 5, y // 5) % 5
    c = shade(base, (0.94, 0.98, 1.0, 1.04, 0.96)[m])
    if hashxy(x, y) % 19 == 0:
        c = shade(c, 0.92)
    return c


def terrace_flag_pixel(x, y):
    return flag_pixel(x, y, base=(176, 174, 160), seam=(124, 124, 114))


def cold_flag_pixel(x, y):
    return flag_pixel(x, y, base=(142, 148, 152), seam=(100, 106, 112))


def wet_stone_pixel(x, y):
    c = flag_pixel(x, y, base=(124, 148, 146), seam=(88, 110, 112))
    if hashxy(x * 5 + 1, y * 3) % 9 == 0:
        c = shade(c, 0.9)
    return c


def croft_stone_pixel(x, y):
    c = flag_pixel(x, y, base=(124, 150, 148), seam=(84, 110, 112))
    if hashxy(x * 3 + 2, y * 7) % 8 == 0:
        c = shade(c, 0.92)
    return c


# --- decals -------------------------------------------------------------------

def paint_box(op, box, fn, width=320):
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            if floor_at(x, y, width):
                op[x, y] = (*fn(x, y), 255)


def paint_ellipse(op, cx, cy, rx, ry, fn, edge=None, width=320):
    for y in range(cy - ry - 1, cy + ry + 2):
        for x in range(cx - rx - 1, cx + rx + 2):
            if not floor_at(x, y, width):
                continue
            k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if k < 1:
                c = fn(x, y)
                if edge and k > 0.8:
                    c = edge
                op[x, y] = (*c, 255)


def paint_runner(op, x0, y0, x1, y1, width=320, colour=(150, 52, 50), edge=(196, 160, 74)):
    """A runner carpet: wine-red field, a brass-gold border, a faint weave."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not floor_at(x, y, width):
                continue
            d = min(x - x0, x1 - 1 - x)
            if d in (2, 3):
                c = edge
            elif d < 2:
                c = shade(colour, 0.8)
            else:
                c = shade(colour, 0.94) if (x + y) % 6 == 0 else colour
            op[x, y] = (*c, 255)


def paint_medallion(op, cx, cy):
    """A brass tide-chart medallion: a ringed disc with a compass cross and tide ticks.
    Deliberately NOT a star: no pointed rose, no pentacle (the Drowned Star is the one
    sign that damns alone, so nothing in a public room may look cult-marked)."""
    r = 26
    for y in range(cy - r - 2, cy + r + 3):
        for x in range(cx - r - 2, cx + r + 3):
            d = math.hypot(x - cx + 0.5, y - cy + 0.5)
            if d < r - 6:
                op[x, y] = (*(188, 214, 204), 255)
            elif d < r - 3:
                op[x, y] = (*BRASS, 255)
            elif d < r:
                op[x, y] = (*BRASS_DARK, 255)
            elif d < r + 2:
                op[x, y] = (*(92, 74, 40), 255)
    for i in range(-(r - 8), r - 7):                   # a plain cross (the N-S, E-W axes)
        op[cx + i, cy] = (*(60, 96, 92), 255)
        op[cx, cy + i] = (*(60, 96, 92), 255)
    for a in range(0, 360, 30):                        # tide ticks round the ring
        x = int(cx + (r - 4) * math.cos(math.radians(a)))
        y = int(cy + (r - 4) * math.sin(math.radians(a)))
        op[x, y] = (*(60, 44, 24), 255)
    for y in range(cy - 2, cy + 3):                    # a small centre boss
        for x in range(cx - 2, cx + 3):
            op[x, y] = (*BRASS_DARK, 255)


def paint_boot_mat(op, box, width=320):
    paint_box(op, box, lambda x, y: (74, 70, 62) if (x // 3 + y // 3) % 2 else (88, 82, 72), width)


def paint_runnel(op, pts, w=5, width=320):
    """A brine runnel: a dark-green channel between points, a lighter wet lip."""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            cx = x0 + (x1 - x0) * i // n
            cy = y0 + (y1 - y0) * i // n
            for dy in range(-w, w + 1):
                for dx in range(-w, w + 1):
                    x, y = cx + dx, cy + dy
                    if not floor_at(x, y, width):
                        continue
                    d = math.hypot(dx, dy)
                    if d <= w - 2:
                        op[x, y] = (*((44, 96, 92) if (x + y) % 5 else (60, 120, 112)), 255)
                    elif d <= w:
                        op[x, y] = (*(150, 178, 170), 255)


def paint_waves(op, cx, cy, rx, ry, width=320):
    """Wave lines round the font (G4): short sine runs in two sea-greens over the flags, rows
    of broken strokes filling an irregular patch. No outline, no closed ring."""
    for y in range(cy - ry, cy + ry + 1, 6):
        for x in range(cx - rx - 6, cx + rx + 7):
            k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            # ragged edge: the patch breaks up instead of forming a ring
            if k > 1.0 or hashxy(x // 5, y // 3) % 4 == 0:
                continue
            yy = y + int(round(2 * math.sin((x + y) / 4.0)))
            if floor_at(x, yy, width):
                op[x, yy] = (*((58, 138, 122) if (x // 8) % 2 else (88, 168, 148)), 255)


def paint_frieze(img, width=320):
    """Undercroft: a carved frieze of waves and fish-scales in the back-wall face (y 18-34) and
    painted pillars (two-tone shafts with capitals) between, all in the wall face (G3: no solids)."""
    op = img.load()
    for x in range(14, width - 14):
        for y in range(20, 34):
            if (y - 20) < 8:                                  # wave band
                yy = 24 + int(round(2.2 * math.sin(x / 5.0)))
                if abs(y - yy) <= 1:
                    op[x, y] = (62, 128, 116, 255)
                elif abs(y - yy) <= 2:
                    op[x, y] = (84, 104, 108, 255)
            else:                                             # fish-scale band
                r = y - 28
                px = (x + (4 if (r // 2) % 2 else 0)) % 8
                if (px == 0 or px == 7) and r % 2 == 0:
                    op[x, y] = (46, 92, 100, 255)
                elif px in (3, 4) and r % 2 == 1:
                    op[x, y] = (110, 142, 136, 255)
    for px in (70, 160, 250):                                 # painted pillars
        for y in range(36, 58):
            for x in range(px - 7, px + 8):
                lit = x < px - 2
                c = (128, 152, 146) if lit else (96, 120, 120)
                if abs(x - px) >= 7 or y in (36, 57):
                    c = (40, 88, 96)
                op[x, y] = (*c, 255)
        for x in range(px - 9, px + 10):                      # capital and base
            for y in (34, 35, 58):
                op[x, y] = (*(150, 170, 160), 255)


# --- sheets ---------------------------------------------------------------------

def foyer_sheet():
    img = paint_floor(base_walls(PUBLIC_WALLS), marble_pixel, shadow=0.92)
    op = img.load()
    paint_medallion(op, 160, 160)                       # the spawn tile (160,144): the tide medallion
    paint_wear(op, (32, 64, 96, 120))
    paint_wear(op, (224, 64, 288, 120))
    return img


def hall_sheet():
    img = paint_floor(base_walls(PUBLIC_WALLS), oak_pixel, shadow=0.9)
    op = img.load()
    paint_runner(op, 136, 64, 184, 300)                 # the aisle, door to door
    paint_wear(op, (32, 64, 96, 120))
    paint_wear(op, (224, 64, 288, 120))
    return img


def bar_sheet():
    img = paint_floor(base_walls(PUBLIC_WALLS), oak_worn_pixel, shadow=0.88)
    op = img.load()
    paint_wear(op, (96, 150, 224, 200), strength=0.9)   # the floor in front of the counter
    paint_wear(op, (32, 64, 96, 120))
    paint_wear(op, (224, 64, 288, 120))
    paint_stain(op, 150, 190, 22, 8, f=0.88)
    return img


def library_sheet():
    img = paint_floor(base_walls(PUBLIC_WALLS), oak_pixel, shadow=0.9)
    op = img.load()
    paint_ellipse(op, 140, 222, 66, 36, lambda x, y: (86, 50, 56) if (x + y) % 5 else (100, 62, 66),
                  edge=(190, 150, 80))                  # the oval reading rug
    paint_wear(op, (32, 64, 96, 120))
    return img


def office_sheet():
    img = paint_floor(base_walls(PUBLIC_WALLS), oak_worn_pixel, shadow=0.9)
    op = img.load()
    paint_ellipse(op, 128, 150, 52, 34, lambda x, y: (112, 100, 62) if (x + y) % 5 else (124, 110, 70),
                  edge=(150, 130, 80))                  # a worn rug at the desk
    paint_wear(op, (224, 64, 288, 120))
    return img


def cloakroom_sheet():
    img = paint_floor(base_walls(PLAIN_WALLS), pale_board_pixel, shadow=0.92)
    op = img.load()
    paint_boot_mat(op, (36, 70, 92, 112))               # by the W door (the foyer side)
    paint_wear(op, (32, 64, 96, 120))
    return img


def terrace_sheet():
    img = paint_floor(base_walls(TERRACE_WALLS), terrace_flag_pixel, shadow=0.94)
    op = img.load()
    # a low sea wall along the south edge: coping, then the dark sea beyond is off the floor
    paint_box(op, (32, 282, 288, 288), lambda x, y: (150, 150, 140) if y < 284 else (112, 112, 104))
    paint_stain(op, 200, 230, 20, 8, f=0.9)
    paint_wear(op, (32, 64, 96, 120))
    return img


def vestry_sheet():
    img = paint_floor(base_walls(VESTRY_WALLS), cold_flag_pixel, shadow=0.9)
    op = img.load()
    paint_wear(op, (232, 70, 290, 112), strength=0.94)  # the arrival square stays plain
    return img


def steps_sheet():
    img = paint_floor(base_walls(STEPS_WALLS), wet_stone_pixel, shadow=0.88)
    op = img.load()
    paint_runnel(op, [(40, 120), (96, 140), (150, 190), (210, 220), (270, 250)], w=4)
    # the stair itself: treads running down the room (lighter nosing every 24 px)
    for ty in range(160, 290, 24):
        paint_line(op, 96, ty, 288, ty + 2, c=(150, 176, 172))
        paint_line(op, 96, ty + 2, 288, ty + 4, c=(62, 84, 86))
    return img


def undercroft_sheet():
    img = paint_floor(base_walls(CROFT_WALLS), croft_stone_pixel, shadow=0.86)
    paint_frieze(img)
    op = img.load()
    # the brine channel from the font (192,112) across the floor to the culvert pool, SE
    paint_runnel(op, [(200, 128), (222, 162), (246, 196), (262, 226)], w=4)
    # the culvert pool: dressed-stone rim then green sea water (Dagon's stand, reserved 96x96)
    paint_ellipse(op, 258, 250, 40, 34, lambda x, y: (40, 108, 100) if (x // 4 + y // 4) % 2 else (52, 124, 112),
                  edge=(128, 156, 148))
    paint_waves(op, 192, 128, 74, 58)                   # waves and flagstones round the font
    paint_waves(op, 258, 250, 34, 26)
    paint_wear(op, (32, 64, 96, 120), strength=0.94)
    paint_wear(op, (224, 64, 288, 120), strength=0.94)
    return img


SHEETS = {
    "room_lodge_foyer": foyer_sheet,
    "room_lodge_hall": hall_sheet,
    "room_lodge_bar": bar_sheet,
    "room_lodge_library": library_sheet,
    "room_lodge_terrace": terrace_sheet,
    "room_lodge_office": office_sheet,
    "room_lodge_cloakroom": cloakroom_sheet,
    "room_lodge_vestry": vestry_sheet,
    "room_lodge_sea_steps": steps_sheet,
    "room_lodge_undercroft": undercroft_sheet,
}


def main(only=None):
    for name, fn in SHEETS.items():
        if only and name not in only:
            continue
        fn().save(OUT_DIR / f"{name}.png")
        print("wrote", name)


if __name__ == "__main__":
    main(sys.argv[1:] or None)
