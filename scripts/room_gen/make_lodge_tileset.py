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
from make_aes_tileset import base_walls, paint_floor, paint_line, paint_wear, floor_at, split_wide  # noqa: E402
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
HARBOUR_WALLS = dict(back=(96, 112, 130), side=(84, 100, 118), mortar=(112, 128, 146),
                     brand=(128, 144, 156), skirting=(58, 88, 112), skirting_dark=(42, 66, 90))
PORCH_WALLS = dict(back=(112, 118, 120), side=(98, 106, 110), mortar=(86, 94, 98),
                   brand=(150, 150, 140), skirting=(78, 84, 88), skirting_dark=(58, 62, 66))
CAVE_WALLS = dict(back=(48, 96, 88), side=(40, 84, 78), mortar=None,
                  brand=(70, 120, 110), skirting=(30, 76, 68), skirting_dark=(24, 62, 56))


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
    c = flag_pixel(x, y, base=(124, 150, 148), seam=(104, 132, 134))
    if hashxy(x * 3 + 2, y * 7) % 8 == 0:
        c = shade(c, 0.92)
    return c


def cobble_pixel(x, y):
    """Wet harbour cobbles: rounded 14 x 10 setts, offset courses, dark wet seams, a blue sheen."""
    course = y // 10
    xo = x + (7 if course % 2 else 0)
    if y % 10 == 0 or xo % 14 == 0:
        return (60, 78, 104)
    m = hashxy(xo // 14, course) % 5
    base = ((112, 122, 128), (104, 116, 126), (118, 124, 126), (108, 120, 132), (100, 112, 122))[m]
    if hashxy(x, y) % 17 == 0:
        base = shade(base, 1.12)           # wet glint
    return base


def porch_flag_pixel(x, y):
    return flag_pixel(x, y, base=(128, 134, 134), seam=(84, 90, 92))


def cave_rock_pixel(x, y):
    """Wet cave rock: broken dark slabs, green slick."""
    c = flag_pixel(x, y, base=(78, 96, 94), seam=(40, 54, 54))
    if hashxy(x * 3 + 1, y * 5 + 2) % 7 == 0:
        c = shade(c, 0.85)
    if hashxy(x // 4, y // 4) % 9 == 0:
        c = (c[0] - 6, c[1] + 10, c[2] + 2)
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
    """A coir mat: woven brown fibre with a paler binding round the edge and a dark rim."""
    x0, y0, x1, y1 = box

    def coir(x, y):
        if x in (x0, x1 - 1) or y in (y0, y1 - 1):
            return (58, 44, 30)                                         # the rim
        if x < x0 + 3 or x >= x1 - 3 or y < y0 + 3 or y >= y1 - 3:
            return (176, 150, 100) if (x + y) % 4 else (150, 126, 84)   # the binding
        c = (116, 88, 56) if (x // 2 + y) % 2 else (96, 72, 46)         # woven fibre
        return shade(c, 0.85) if hashxy(x * 3, y * 5) % 11 == 0 else c
    paint_box(op, box, coir, width)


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


def paint_frieze(img, width=320, pillars=(70, 160, 250)):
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
    for px in pillars:                                        # painted pillars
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


def shade_band(op, y0, y1, f, x0=32, x1=288):
    """Darken the floor rows y0-y1 (the wall's shadow on the flags), so a grey wall and a grey floor
    stay distinguishable at the floor line (check_room_walls.py)."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = op[x, y]
            op[x, y] = (*shade((r, g, b), f), a)


def vestry_sheet():
    img = paint_floor(base_walls(VESTRY_WALLS), cold_flag_pixel, shadow=0.9)
    op = img.load()
    shade_band(op, 64, 72, 1.22)
    paint_wear(op, (232, 70, 290, 112), strength=0.94)  # the arrival square stays plain
    # a worn runner of wine matting down the aisle between the pews to the lectern
    def runner(x, y):
        if x in (187, 207):
            return (70, 28, 32)
        if x in (188, 206):
            return (176, 150, 92)                                       # the gold edging
        c = (118, 46, 50) if (x // 2 + y // 2) % 2 else (104, 38, 44)
        return shade(c, 0.88) if hashxy(x * 7, y * 3) % 9 == 0 else c  # worn patches
    paint_box(op, (187, 124, 208, 256), runner)
    return img


def _put(op, x, y, c):
    if 0 <= x < 320 and 0 <= y < 320:
        op[x, y] = (*c, 255)


def paint_sea_stone(op):
    """The sea steps' wet look, all floor and wall paint (no depth issues): a dark tide band with a ragged
    top edge and weed along the foot of the back wall and the stair's west cheek, glossy highlights and green
    slime on the lower treads, weed along the landing edge, a drip streak, and wet footprints coming up
    the stair from the landing to the door (the sodden robe, a decor sprite, lies on the treads)."""
    weed = (46, 90, 58)
    weed_l = (74, 128, 78)
    for x in range(36, 285):                                             # the tide line along the back wall
        top = 49 + int(2 * math.sin(x / 9.0)) + hashxy(x, 1) % 2
        for y in range(top, 61):
            r, g, b, a = op[x, y]
            op[x, y] = (*shade((r, g, b), 0.6 if y > top else 0.5), 255)
        _put(op, x, top - 1, (150, 176, 168) if hashxy(x, 5) % 3 == 0 else (118, 142, 138))   # the wet edge
        if hashxy(x, 2) % 6 == 0:                                        # a strand of weed standing on the band
            for k in range(3 + hashxy(x, 3) % 5):
                _put(op, x + (k % 2), top - 1 - k, weed if k % 2 else weed_l)
    for x in (150, 251, 83):                                             # drip streaks down the wall to the floor
        for y in range(40, 50):
            _put(op, x, y, (128, 156, 154))
            _put(op, x + 1, y, (104, 128, 128))
    for x in (149, 150, 151, 152, 82, 83, 84):                           # ...and the splash and puddle under each
        _put(op, x, 66 + x % 2, (156, 186, 188))
    paint_stain(op, 150, 70, 8, 3, f=0.8)
    for y in range(200, 250, 1):                                         # weed and a dark tide band up the stair's cheek
        _put(op, 60 + (y % 2), y, (40, 62, 60))
        if hashxy(y, 9) % 4 == 0:
            _put(op, 59 + hashxy(y, 4) % 2, y, weed)
            _put(op, 58, y, weed_l)
    for i, ty in enumerate(range(128, 248, 12)):                         # lower treads: slime and a glossy sheen
        if i < 5:
            continue
        for x in range(64, 160):
            if hashxy(x, ty) % 7 == 0:
                _put(op, x, ty + 1 + hashxy(x, 2 + ty) % 6, (72, 118, 82) if i > 7 else (96, 150, 132))
        for x in range(70 + (i % 3) * 9, 156, 29):                       # gloss streaks
            for k in range(7):
                _put(op, x + k, ty + 3, (190, 214, 208))
    for x in range(62, 206):                                             # weed along the landing edge
        if hashxy(x, 11) % 5 == 0:
            for k in range(2 + hashxy(x, 12) % 4):
                _put(op, x, 251 + k, weed if k % 2 else weed_l)
    for x in range(166, 204):                                            # wet gloss on the flags by the water
        if hashxy(x, 13) % 6 == 0:
            for k in range(5):
                _put(op, x + k, 262 + hashxy(x, 14) % 6, (176, 204, 200))
    # wet footprints: pairs of dark prints climbing the stair and on to the W door
    prints = []
    for i, y in enumerate(range(244, 126, -13)):
        prints.append((78 + (i % 2) * 11 + (i // 4), y))
    for j, (px, py) in enumerate([(74, 116), (62, 106), (66, 96), (56, 88)]):
        prints.append((px, py))
    for px, py in prints:
        for dx, dy in ((0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (0, 2), (1, 2), (2, 2), (1, 3), (1, 4)):
            _put(op, px + dx, py + dy, (56, 78, 84))
        _put(op, px, py, (150, 182, 186))                                # a glint on the toe


def steps_sheet():
    """The sea steps (10x10): a narrow wet stair (three tiles wide, treads every 12 px, each lower tread
    darker) running south from the door ledge to a flagged landing at the water's edge. East of the
    stair the sea comes in against a stone lip (an invisible collision in the builder keeps the player
    on the stone). Wet patches where the brine runs off. No rugs, no ring, nothing ritual."""
    img = paint_floor(base_walls(STEPS_WALLS), wet_stone_pixel, shadow=0.88)
    op = img.load()
    shade_band(op, 64, 72, 1.22)
    paint_box(op, (164, 128, 288, 296), lambda x, y: (14, 24, 34) if (x // 9 + y // 5) % 5 else (22, 38, 50))   # the sea
    for y in range(130, 296, 11):                                       # a few ripples on the water
        for x in range(170 + (y // 11) % 3 * 7, 286, 23):
            paint_box(op, (x, y, x + 8, y + 1), lambda xx, yy: (58, 92, 110))
    paint_box(op, (160, 126, 166, 296), lambda x, y: (150, 170, 166) if x < 163 else (44, 62, 66))             # the stone lip
    paint_box(op, (60, 126, 64, 250), lambda x, y: (52, 70, 72))                                                 # the stair's west cheek
    for i, ty in enumerate(range(128, 248, 12)):                        # treads, getting darker going down
        k = 1.0 - 0.30 * i / 10
        tread = (int(142 * k), int(166 * k), int(162 * k))
        riser = (int(58 * k), int(78 * k), int(80 * k))
        paint_box(op, (64, ty, 160, ty + 9), lambda x, y, c=tread: c if (x // 7 + y) % 9 else shade(c, 0.9))
        paint_box(op, (64, ty + 9, 160, ty + 12), lambda x, y, c=riser: c)
    paint_box(op, (60, 248, 206, 288), lambda x, y: (112, 128, 124) if (x // 18 + y // 14) % 2 else (104, 120, 116))  # the landing
    paint_box(op, (60, 248, 206, 250), lambda x, y: (150, 168, 164))
    paint_box(op, (204, 248, 208, 288), lambda x, y: (52, 70, 72))
    for cx, cy, rx in ((46, 150, 9), (44, 210, 8), (120, 268, 22), (170, 274, 14)):   # wet patches: the brine runs off the stair
        paint_stain(op, cx, cy, rx, 6, f=0.78)
    paint_wear(op, (32, 64, 96, 120))
    paint_sea_stone(op)
    return img


def quay_sheet():
    """The quay (20x10, outdoors, night): wet cobbles, a granite kerb along the south edge, black
    harbour water beyond it with three moored hulls (decal; the builder's collision keeps the
    player on the cobbles)."""
    W = 640
    img = paint_floor(base_walls(HARBOUR_WALLS, width=W), cobble_pixel, width=W, shadow=0.9)
    op = img.load()
    paint_box(op, (32, 240, 608, 247), lambda x, y: (150, 152, 144) if y < 243 else (104, 108, 104), W)   # the granite kerb
    paint_box(op, (32, 247, 608, 308), lambda x, y: (14, 24, 34) if (x // 9 + y // 5) % 5 else (22, 36, 48), W)  # black water
    for cx, cy, rx in ((150, 276, 52), (330, 282, 44), (500, 274, 58)):                   # moored hulls
        paint_ellipse(op, cx, cy, rx, 11, lambda x, y: (46, 34, 28) if (y // 3) % 2 else (58, 42, 32),
                      edge=(120, 100, 70), width=W)
        paint_line(op, cx - rx + 8, cy - 2, cx + rx - 8, cy, c=(30, 24, 22), width=W)
    paint_wear(op, (32, 150, 220, 230), width=W, strength=0.92)
    paint_stain(op, 400, 130, 22, 8, width=W, f=0.85)
    paint_stain(op, 240, 190, 18, 7, width=W, f=0.85)
    paint_wear(op, (548, 64, 608, 120), width=W)           # the E lane, worn
    return img


def porch_sheet():
    """The porch (10x10): the chapel's west front. Worn stone flags, a stone step band under the
    great door (N), a puddle."""
    img = paint_floor(base_walls(PORCH_WALLS), porch_flag_pixel, shadow=0.92)
    op = img.load()
    paint_box(op, (32, 64, 288, 92), lambda x, y: (150, 152, 146) if (x // 24) % 2 else (140, 144, 138))  # the step under the door
    paint_stain(op, 200, 190, 24, 9, f=0.82)
    paint_wear(op, (32, 64, 96, 120))
    return img


def culvert_sheet():
    """The culvert (10x10): wet cave rock, the sea's channel across the floor, a tide line."""
    img = paint_floor(base_walls(CAVE_WALLS), cave_rock_pixel, shadow=0.85)
    op = img.load()
    paint_runnel(op, [(40, 168), (110, 176), (180, 164), (250, 178), (280, 170)], w=9)
    paint_waves(op, 160, 172, 100, 20)
    paint_line(op, 32, 40, 288, 42, c=(30, 74, 70))        # the tide line, above head height
    paint_wear(op, (232, 70, 290, 112), strength=0.94)
    return img


def undercroft_sheet():
    """The undercroft at 20x10 (640 px, cut into two halves): wet stone, the carved frieze, the
    sunken font under Dagon at tile (10, 6) as a floor decal (G3: no solid), waves round it, a
    brine channel from the font to the culvert door (E)."""
    W = 640
    img = paint_floor(base_walls(CROFT_WALLS, width=W), croft_stone_pixel, width=W, shadow=0.86)
    paint_frieze(img, width=W, pillars=(96, 224, 416, 544))
    op = img.load()
    paint_runnel(op, [(360, 188), (420, 170), (480, 140), (540, 104), (600, 92)], w=4, width=W)
    paint_ellipse(op, 320, 204, 60, 34, lambda x, y: (40, 108, 100) if (x // 4 + y // 4) % 2 else (52, 124, 112),
                  edge=(128, 156, 148), width=W)                        # the sunken font, Dagon's basin
    paint_waves(op, 320, 200, 120, 52, width=W)
    paint_wear(op, (32, 64, 96, 120), width=W, strength=0.94)
    paint_wear(op, (548, 64, 608, 120), width=W, strength=0.94)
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
    "room_lodge_porch": porch_sheet,
    "room_lodge_culvert": culvert_sheet,
}

# 640 px sheets, cut into the west and east halves the map's room6 and room18 tilesets point at
WIDE_SHEETS = {
    "room_lodge_quay": quay_sheet,
    "room_lodge_undercroft": undercroft_sheet,
}


def main(only=None):
    for name, fn in SHEETS.items():
        if only and name not in only:
            continue
        fn().save(OUT_DIR / f"{name}.png")
        print("wrote", name)
    for name, fn in WIDE_SHEETS.items():
        if only and name not in only:
            continue
        west, east = split_wide(fn())
        west.save(OUT_DIR / f"{name}_w.png")
        east.save(OUT_DIR / f"{name}_e.png")
        print("wrote", name, "(w, e)")


if __name__ == "__main__":
    main(sys.argv[1:] or None)
