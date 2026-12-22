#!/usr/bin/env python3
"""
Hand-drawn props for m01 "First Contact" (room_m01_reception in room_gen/m01_rooms.py):
the front desk of Viral Dynamics Media, a trendy marketing agency.

  m01_reception_counter1  174x47, the same size as reception_table1, so the counter
                          keeps its footprint (x 75.7-249.7, feet 89.7) and its
                          collision box (legacy: bottom quarter, inset 10 px). Rows
                          0-11 stay clear, as the old counter's middle did, so
                          Sarah shows above the worktop. Honey oak worktop (rows
                          12-25) under the phone and the two notes slots, a white
                          lip, a fluted coral front panel, a charcoal plinth.
  m01_vdm_sign1           96x37 wall sign: the company mark (a coral disc with three
                          linked nodes) and VIRAL / DYNAMICS (10 px letters) / MEDIA
                          (5x7), on charcoal.
  fire_alarm_point2       16x20 manual call point: red case, white element with four
                          arrows to a centre dot. A symbol, no lettering.
  m01_signin_stand1       24x40 visitor sign-in kiosk: a tablet on a steel pole with
                          a round base. The screen shows a form layout, no text.

Drawn pixel by pixel at native size with the Canvas from
make_uni_props.py. Nothing is rescaled. PixelLab's counter try (174x48,
create_map_object) came back as a small box with almost no worktop, so the counter
is drawn here instead.

Writes PNGs into public/break_escape/assets/objects/; register new names with
register_object.py (tile ids 780+ for this set).

Usage: python3 scripts/room_gen/make_m01_props.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_uni_props import Canvas  # noqa: E402
from make_uni_tileset import hashxy  # noqa: E402

OBJ = Path(__file__).resolve().parents[2] / "public/break_escape/assets/objects"

OUTLINE = (48, 40, 40)
OAK = (198, 160, 112)
OAK_LIGHT = (218, 184, 138)
OAK_DARK = (180, 142, 98)
WHITE = (244, 240, 232)
WHITE_MID = (228, 222, 212)
WHITE_SHADE = (204, 198, 188)
CORAL = (226, 104, 88)
CORAL_LIGHT = (240, 132, 114)
CORAL_DARK = (192, 82, 70)
CORAL_SHADOW = (160, 66, 58)
CHARCOAL = (74, 72, 70)
CHARCOAL_DARK = (52, 50, 50)
STEEL = (156, 158, 164)
STEEL_LIGHT = (200, 202, 208)
SCREEN = (38, 44, 54)
SCREEN_LINE = (150, 170, 190)


def counter():
    w, h = 174, 47
    c = Canvas(w, h)
    # worktop: back edge, highlight, oak with grain streaks
    c.hline(0, w - 1, 12, OUTLINE)
    c.hline(1, w - 2, 13, OAK_LIGHT)
    for y in range(14, 26):
        for x in range(1, w - 1):
            g = hashxy(x // 9, y * 3 + 1)
            col = OAK
            if g % 11 == 0:
                col = OAK_DARK
            elif g % 13 == 0:
                col = OAK_LIGHT
            c.px(x, y, col)
    for y in range(12, 29):
        c.px(0, y, OUTLINE)
        c.px(w - 1, y, OUTLINE)
    c.px(1, 13, OAK)                       # soften the lit corner
    # white lip (the worktop's front edge)
    c.hline(1, w - 2, 26, WHITE)
    c.hline(1, w - 2, 27, WHITE_MID)
    c.hline(1, w - 2, 28, WHITE_SHADE)
    # front: white pilasters at the ends, a fluted coral panel between
    for y in range(29, 43):
        c.px(1, y, OUTLINE)
        c.px(w - 2, y, OUTLINE)
        for x in range(2, 5):
            c.px(x, y, WHITE_MID if x < 4 else WHITE_SHADE)
        for x in range(w - 5, w - 2):
            c.px(x, y, WHITE_MID if x > w - 5 else WHITE_SHADE)
        for x in range(5, w - 5):
            k = (x - 5) % 4
            col = CORAL_DARK if k == 0 else CORAL_LIGHT if k == 1 else CORAL
            if y == 29:
                col = CORAL_SHADOW              # shadow under the lip
            elif y == 30 and col != CORAL_DARK:
                col = CORAL_DARK
            c.px(x, y, col)
    c.hline(2, w - 3, 42, WHITE_SHADE)
    # charcoal plinth, set back a pixel
    for y in range(43, 46):
        c.hline(3, w - 4, y, CHARCOAL if y < 45 else CHARCOAL_DARK)
    c.hline(3, w - 4, 46, OUTLINE)
    c.save(OBJ, "m01_reception_counter1")


# The sign's own letter shapes. The name is 10 rows with 2 px strokes: N and M are wide
# enough to carry a real diagonal and a V. MEDIA is 5x7 with 1 px strokes.
def _rows(*pairs):
    return [row for row, n in pairs for _ in range(n)]


BIG = {
    "A": _rows(("######", 2), ("##..##", 2), ("######", 2), ("##..##", 4)),
    "C": _rows(("######", 2), ("##....", 6), ("######", 2)),
    "D": _rows(("####..", 2), ("##..##", 6), ("####..", 2)),
    "I": _rows(("####", 2), (".##.", 6), ("####", 2)),
    "L": _rows(("##....", 8), ("######", 2)),
    "R": _rows(("####..", 2), ("##..##", 2), ("####..", 2), ("##..##", 4)),
    "S": _rows(("######", 2), ("##....", 2), ("######", 2), ("....##", 2), ("######", 2)),
    "V": _rows(("##..##", 6), (".#..#.", 1), (".####.", 1), ("..##..", 2)),
    "Y": _rows(("##..##", 4), (".####.", 1), ("..##..", 5)),
    "N": ["##....##", "###...##", "###...##", "####..##", "##.#..##",
          "##..#.##", "##..####", "##...###", "##...###", "##....##"],
    "M": ["##......##", "###....###", "####..####", "##.####.##", "##..##..##",
          "##..##..##", "##......##", "##......##", "##......##", "##......##"],
}

SMALL = {
    "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    "D": ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
    "I": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
}


def lettering(c, x, y, s, col, font, gap):
    """Draw s left to right in the given glyphs; returns the x of the last column drawn."""
    for ch in s:
        glyph = font[ch]
        for j, row in enumerate(glyph):
            for i, v in enumerate(row):
                if v == "#":
                    c.px(x + i, y + j, col)
        x += len(glyph[0]) + gap
    return x - gap - 1


def sign():
    w, h = 96, 37
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    c.rect(1, 1, w - 2, h - 2, (60, 58, 60))
    c.hline(1, w - 2, 1, (84, 82, 84))           # lit top edge
    c.hline(1, w - 2, h - 2, (44, 42, 44))
    # the mark: coral disc, three white nodes linked to a centre
    cx, cy, r = 13, 16, 10
    for y in range(h):
        for x in range(28):
            d2 = (x - cx) ** 2 + (y - cy) ** 2
            if d2 <= r * r + 5:
                c.px(x, y, CORAL if d2 <= (r - 1) ** 2 + 4 else CORAL_DARK)
    nodes = [(9, 10), (18, 12), (12, 20)]
    centre = (13, 14)
    for nx, ny in nodes:
        steps = max(abs(nx - centre[0]), abs(ny - centre[1]))
        for s in range(steps + 1):
            c.px(round(centre[0] + (nx - centre[0]) * s / steps),
                 round(centre[1] + (ny - centre[1]) * s / steps), WHITE)
    for nx, ny in nodes:
        c.rect(nx - 1, ny - 1, nx + 1, ny + 1, WHITE)
    c.px(centre[0], centre[1], CORAL_LIGHT)
    # the name
    lettering(c, 27, 3, "VIRAL", WHITE, BIG, 2)
    lettering(c, 27, 15, "DYNAMICS", WHITE, BIG, 2)
    # MEDIA in coral, letter-spaced, ending level with DYNAMICS
    lettering(c, 60, 27, "MEDIA", CORAL_LIGHT, SMALL, 2)
    c.save(OBJ, "m01_vdm_sign1")


def signin_stand():
    w, h = 24, 40
    c = Canvas(w, h)
    # floor shadow and base plate
    for x in range(3, 21):
        c.px(x, 38, (0, 0, 0, 56))
    c.rect(5, 34, 18, 37, CHARCOAL)
    c.hline(6, 17, 34, (96, 94, 92))
    c.hline(5, 18, 37, CHARCOAL_DARK)
    c.px(4, 35, CHARCOAL_DARK)
    c.px(4, 36, CHARCOAL_DARK)
    c.px(19, 35, CHARCOAL_DARK)
    c.px(19, 36, CHARCOAL_DARK)
    # pole
    for y in range(20, 34):
        c.px(11, y, STEEL_LIGHT)
        c.px(12, y, STEEL)
    # tablet housing, tilted to the visitor
    c.rect(1, 1, 22, 20, OUTLINE)
    c.rect(2, 2, 21, 18, WHITE)
    c.hline(2, 21, 18, WHITE_MID)
    c.hline(2, 21, 19, WHITE_SHADE)
    # screen: a form, no words
    c.rect(4, 4, 19, 16, SCREEN)
    c.hline(4, 19, 4, CORAL)
    c.hline(4, 19, 5, CORAL)
    for y, x1 in ((7, 15), (9, 17), (11, 13)):
        c.hline(6, x1, y, SCREEN_LINE)
    c.rect(13, 14, 18, 15, CORAL_LIGHT)
    c.save(OBJ, "m01_signin_stand1")


# --- open-plan office (room_m01_office), tile ids 783+ ---------------------------------

TEAL = (72, 156, 160)
TEAL_DARK = (52, 118, 124)
MUSTARD = (232, 192, 88)
SLATE = (84, 94, 104)
SLATE_LIGHT = (120, 132, 144)
GOLD = (222, 180, 72)
GOLD_LIGHT = (248, 222, 132)
GOLD_DARK = (168, 128, 48)
BOARD_WHITE = (246, 246, 242)
SHADOW = (0, 0, 0, 56)


def vline(c, x, y0, y1, col):
    for y in range(y0, y1 + 1):
        c.px(x, y, col)


def line(c, x0, y0, x1, y1, col):
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    for s in range(steps + 1):
        c.px(round(x0 + (x1 - x0) * s / steps), round(y0 + (y1 - y0) * s / steps), col)


def desk():
    """78x39, desk1's silhouette (top rows 0-15, apron 16-18, end legs, a pedestal at
    x 30-47), so table_surfaces' desk1 footprint (foot 16) and the legacy box hold."""
    w, h = 78, 39
    c = Canvas(w, h)
    c.hline(0, w - 1, 0, OUTLINE)
    c.hline(1, w - 2, 1, OAK_LIGHT)
    for y in range(2, 13):
        for x in range(1, w - 1):
            g = hashxy(x // 7, y * 5 + 3)
            c.px(x, y, OAK_DARK if g % 11 == 0 else OAK_LIGHT if g % 13 == 0 else OAK)
    c.hline(1, w - 2, 13, WHITE)
    c.hline(1, w - 2, 14, WHITE_MID)
    c.hline(1, w - 2, 15, WHITE_SHADE)
    vline(c, 0, 0, 18, OUTLINE)
    vline(c, w - 1, 0, 18, OUTLINE)
    # apron: white steel frame
    c.hline(1, w - 2, 16, WHITE_SHADE)
    c.hline(1, w - 2, 17, (182, 176, 166))
    c.hline(1, w - 2, 18, OUTLINE)
    # end legs: white steel, outlined
    for x0 in (0, w - 4):
        for y in range(19, h):
            c.px(x0, y, OUTLINE)
            c.px(x0 + 1, y, WHITE_MID)
            c.px(x0 + 2, y, WHITE_SHADE)
            c.px(x0 + 3, y, OUTLINE)
        c.hline(x0, x0 + 3, h - 1, CHARCOAL_DARK)
    # drawer pedestal: white, coral pulls, charcoal plinth
    c.rect(30, 19, 47, h - 1, OUTLINE)
    c.rect(31, 19, 46, h - 3, WHITE_MID)
    vline(c, 46, 19, h - 3, WHITE_SHADE)
    c.hline(31, 46, 19, WHITE_SHADE)
    for y in (25, 31):
        c.hline(31, 46, y, WHITE_SHADE)
    for y in (22, 28, 34):
        c.hline(37, 40, y, CORAL)
        c.px(37, y + 1, CORAL_SHADOW)
        c.px(40, y + 1, CORAL_SHADOW)
    c.hline(31, 46, h - 2, CHARCOAL)
    c.save(OBJ, "m01_desk1")


def campaign_screen():
    """chalkboard5, 40x52: the scenario's east 'Office Chalkboard' as a display on a floor
    stand. A content calendar (coloured blocks, a coral header) and a rising engagement
    graph. Same size as chalkboard3, so it lands where that one did."""
    w, h = 40, 52
    c = Canvas(w, h)
    # stand: two steel uprights, charcoal feet on the floor
    for x in (9, 29):
        vline(c, x, 36, 49, STEEL_LIGHT)
        vline(c, x + 1, 36, 49, STEEL)
    c.hline(9, 30, 43, STEEL)
    for x0 in (5, 25):
        c.hline(x0, x0 + 9, 50, CHARCOAL)
        c.hline(x0, x0 + 9, 51, CHARCOAL_DARK)
    # bezel and screen
    c.rect(0, 0, w - 1, 35, OUTLINE)
    c.rect(1, 1, w - 2, 34, (60, 58, 60))
    c.hline(1, w - 2, 1, (84, 82, 84))
    c.rect(3, 3, w - 4, 32, SCREEN)
    c.hline(3, w - 4, 3, CORAL)
    c.hline(3, w - 4, 4, CORAL_DARK)
    c.px(w - 6, 3, WHITE)
    c.px(w - 8, 3, WHITE)
    # calendar: 3 columns x 4 rows of slots, some booked
    cols = [CORAL, TEAL, MUSTARD, SLATE_LIGHT, None]
    for row in range(4):
        for col in range(3):
            x0, y0 = 5 + col * 5, 8 + row * 6
            colour = cols[hashxy(col * 3 + 1, row * 7 + 2) % 5]
            c.rect(x0, y0, x0 + 3, y0 + 3, colour or (52, 60, 72))
            if colour:
                c.hline(x0, x0 + 3, y0, shade_rgb(colour, 1.15))
    # graph: axes, a gridline, a coral line rising to the right, a teal area under it
    vline(c, 21, 8, 29, SCREEN_LINE)
    c.hline(21, 35, 29, SCREEN_LINE)
    c.hline(22, 35, 18, (58, 68, 82))
    pts = [(22, 27), (25, 25), (27, 26), (30, 20), (32, 17), (35, 10)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        for x in range(x0, x1 + 1):
            yy = round(y0 + (y1 - y0) * (x - x0) / (x1 - x0))
            for y in range(yy + 1, 29):
                c.px(x, y, TEAL_DARK)
        line(c, x0, y0, x1, y1, CORAL_LIGHT)
    for x, y in pts[-2:]:
        c.px(x, y, WHITE)
    c.save(OBJ, "chalkboard5")


def network_board():
    """chalkboard4, 52x54: the scenario's west 'Office Chalkboard' (the one with the faded
    marker clue) as a mobile whiteboard: a hand-drawn share network (one coral hub, linked
    nodes) and three sticky notes. Same size as chalkboard."""
    w, h = 52, 54
    c = Canvas(w, h)
    # legs, crossbar, castors
    for x in (6, 44):
        vline(c, x, 38, 50, STEEL)
        vline(c, x + 1, 38, 50, (120, 122, 128))
    c.hline(6, 45, 46, STEEL)
    for x in (5, 8, 43, 46):
        c.rect(x, 51, x + 1, 53, CHARCOAL_DARK)
    # frame and board
    c.rect(0, 0, w - 1, 37, OUTLINE)
    c.rect(1, 1, w - 2, 36, STEEL_LIGHT)
    c.rect(2, 2, w - 3, 34, BOARD_WHITE)
    c.hline(2, w - 3, 35, STEEL)
    c.hline(14, 26, 36, (60, 60, 64))           # marker tray
    for x, col in ((16, CORAL), (21, TEAL_DARK)):
        c.px(x, 35, col)
        c.px(x + 1, 35, col)
    # network: hub, nodes, links in blue-grey marker
    hub = (19, 17)
    nodes = [(7, 7), (29, 6), (6, 27), (33, 28), (19, 30), (37, 15)]
    ink = (70, 92, 128)
    for n in nodes:
        line(c, hub[0], hub[1], n[0], n[1], ink)
    line(c, 29, 6, 37, 15, ink)
    line(c, 6, 27, 19, 30, ink)
    for nx, ny in nodes:
        c.rect(nx - 1, ny - 1, nx + 1, ny + 1, ink)
        c.px(nx, ny, BOARD_WHITE)
    c.rect(hub[0] - 2, hub[1] - 2, hub[0] + 2, hub[1] + 2, CORAL)
    for dx in (-2, 2):
        for dy in (-2, 2):
            c.px(hub[0] + dx, hub[1] + dy, BOARD_WHITE)
    # sticky notes down the right edge, scribble lines, no words
    for y0, col in ((4, MUSTARD), (14, CORAL_LIGHT), (24, (150, 206, 196))):
        c.rect(41, y0, 48, y0 + 7, col)
        c.hline(41, 48, y0 + 7, shade_rgb(col, 0.8))
        c.hline(42, 47, y0 + 2, shade_rgb(col, 0.6))
        c.hline(42, 45, y0 + 4, shade_rgb(col, 0.6))
    c.save(OBJ, "chalkboard4")


def awards_shelf():
    """bookcase2, 43x50: the scenario's 'Office Bookshelf' as a white shelving unit: two
    award trophies and a glass award, magazines, coral and slate binders, a plant.
    Same size as bookcase."""
    w, h = 43, 50
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    c.rect(1, 1, w - 2, h - 2, WHITE_MID)
    c.rect(3, 3, w - 4, h - 4, (214, 208, 196))           # back panel
    c.hline(1, w - 2, 1, WHITE)
    c.hline(1, w - 2, h - 2, CHARCOAL)
    shelves = [14, 26, 38]
    for y in shelves + [h - 4]:
        c.hline(3, w - 4, y, WHITE)
        c.hline(3, w - 4, y + 1, WHITE_SHADE)
    # top shelf: two gold cups, a glass award on a black base
    for x0 in (5, 26):
        c.rect(x0 + 1, 5, x0 + 5, 8, GOLD)
        c.hline(x0 + 1, x0 + 5, 5, GOLD_LIGHT)
        c.px(x0, 6, GOLD_DARK)
        c.px(x0 + 6, 6, GOLD_DARK)
        vline(c, x0 + 3, 9, 11, GOLD_DARK)
        c.rect(x0 + 1, 12, x0 + 5, 13, CHARCOAL)
    c.rect(16, 4, 20, 11, (176, 214, 222))
    vline(c, 16, 4, 11, (214, 236, 240))
    c.rect(15, 12, 21, 13, CHARCOAL_DARK)
    c.px(18, 6, CORAL)
    # magazines and books, upright
    x = 4
    for i, col in enumerate([CORAL, SLATE_LIGHT, MUSTARD, TEAL, WHITE, CORAL_DARK, SLATE, TEAL_DARK]):
        wd = 2 + hashxy(i, 5) % 2
        top = 17 + hashxy(i, 9) % 3
        c.rect(x, top, x + wd - 1, 25, col)
        c.px(x, top, shade_rgb(col, 1.15))
        x += wd + (1 if i == 3 else 0)
    c.rect(x + 2, 23, x + 12, 25, CORAL)                  # a lying stack
    c.rect(x + 3, 21, x + 11, 22, SLATE_LIGHT)
    # binders: coral and slate, labels left blank
    x = 4
    for i in range(7):
        col = CORAL if i % 3 == 0 else SLATE
        c.rect(x, 28, x + 3, 37, col)
        c.rect(x + 1, 30, x + 2, 32, BOARD_WHITE)
        x += 5
    # bottom: archive boxes and a small plant
    c.rect(4, 40, 15, 45, (198, 170, 128))
    c.hline(4, 15, 40, (220, 194, 152))
    c.rect(17, 41, 27, 45, (198, 170, 128))
    c.hline(17, 27, 41, (220, 194, 152))
    c.rect(32, 42, 37, 45, CHARCOAL)
    leaf = [".#.#.#.", "#######", ".#####.", "..###.."]
    for j, row in enumerate(leaf):
        for i, v in enumerate(row):
            if v == "#":
                c.px(31 + i, 38 + j, (92, 150, 84) if j < 2 else (72, 128, 68))
    c.save(OBJ, "bookcase2")


def ring_light():
    """m01_ring_light1, 22x44: a floor ring light on a tripod, a phone in the clamp."""
    w, h = 22, 44
    c = Canvas(w, h)
    cx, cy = 11, 10
    for y in range(0, 21):
        for x in range(w):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if 9.2 <= d <= 10.4:
                c.px(x, y, OUTLINE)
            elif 7.0 <= d < 9.2:
                c.px(x, y, (255, 250, 236) if y < cy else (236, 230, 214))
            elif 6.0 <= d < 7.0:
                c.px(x, y, OUTLINE)
    c.rect(9, 7, 13, 13, OUTLINE)                          # the phone in its clamp
    c.rect(10, 8, 12, 12, SCREEN)
    c.px(11, 8, CORAL)
    vline(c, 10, 21, 34, STEEL_LIGHT)
    vline(c, 11, 21, 34, STEEL)
    c.rect(9, 26, 12, 27, CHARCOAL)                        # height clamp
    line(c, 10, 34, 3, 42, CHARCOAL)
    line(c, 11, 34, 18, 42, CHARCOAL)
    vline(c, 10, 34, 42, CHARCOAL_DARK)
    for x in range(1, 21):
        c.px(x, 43, SHADOW)
    c.save(OBJ, "m01_ring_light1")


def framed(c, w, h):
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    c.rect(1, 1, w - 2, h - 2, CHARCOAL)
    c.hline(1, w - 2, 1, (96, 94, 92))


def heart_poster():
    """m01_heart_poster1, 16x22 side-wall print: a white heart on coral."""
    w, h = 16, 22
    c = Canvas(w, h)
    framed(c, w, h)
    c.rect(2, 2, w - 3, h - 3, CORAL)
    heart = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]
    for j, row in enumerate(heart):
        for i, v in enumerate(row):
            if v == "#":
                c.px(4 + i, 6 + j, WHITE)
    c.hline(4, 11, 15, CORAL_LIGHT)
    c.hline(4, 8, 17, CORAL_LIGHT)
    c.save(OBJ, "m01_heart_poster1")


def play_poster():
    """m01_play_poster1, 16x22 side-wall print: a play button on slate."""
    w, h = 16, 22
    c = Canvas(w, h)
    framed(c, w, h)
    c.rect(2, 2, w - 3, h - 3, SLATE)
    for y in range(5, 16):
        for x in range(3, 13):
            if (x - 7.5) ** 2 + (y - 10) ** 2 <= 20:
                c.px(x, y, TEAL)
    for j in range(7):
        half = 3 - abs(j - 3)
        for i in range(half + 1):
            c.px(7 + i, 7 + j, WHITE)
    c.hline(4, 11, 18, SLATE_LIGHT)
    c.save(OBJ, "m01_play_poster1")


def editing_screen():
    """m01_editing_screen1, 34x22: a wide monitor on a stand, a video frame over a
    three-track timeline."""
    w, h = 34, 22
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, 16, OUTLINE)
    c.rect(1, 1, w - 2, 15, (30, 32, 38))
    c.rect(2, 2, 16, 8, (120, 168, 208))                   # the frame being cut
    c.rect(2, 7, 16, 8, (96, 136, 96))
    c.rect(9, 4, 12, 8, CORAL)
    c.px(10, 3, WHITE_MID)
    c.rect(18, 2, w - 3, 8, (44, 48, 58))                  # bins panel
    for y in (3, 5, 7):
        c.hline(19, 22, y, SLATE_LIGHT)
        c.hline(24, w - 4, y, (70, 76, 88))
    tracks = [(10, [(2, 9, TEAL), (11, 20, TEAL), (22, 30, TEAL_DARK)]),
              (12, [(4, 15, CORAL), (17, 26, CORAL_LIGHT)]),
              (14, [(2, 30, (96, 150, 104))])]
    for y, clips in tracks:
        for x0, x1, col in clips:
            c.hline(x0, x1, y, col)
    vline(c, 19, 9, 15, WHITE)                             # playhead
    c.rect(15, 17, 18, 19, CHARCOAL)
    c.rect(10, 20, 23, 21, CHARCOAL_DARK)
    c.hline(11, 22, 20, CHARCOAL)
    c.save(OBJ, "m01_editing_screen1")


def mug():
    """m01_mug1, 8x8: a coral mug, half drunk."""
    c = Canvas(8, 8)
    c.rect(0, 1, 5, 7, OUTLINE)
    c.rect(1, 2, 4, 6, CORAL)
    c.hline(1, 4, 2, (92, 60, 40))
    vline(c, 1, 3, 6, CORAL_LIGHT)
    c.px(6, 3, OUTLINE)
    c.px(7, 4, OUTLINE)
    c.px(6, 5, OUTLINE)
    c.save(OBJ, "m01_mug1")


def paper_tray():
    """m01_paper_tray1, 16x11: a wire tray stacked with CVs, a coral clip on top."""
    w, h = 16, 11
    c = Canvas(w, h)
    c.rect(0, 3, w - 1, h - 1, CHARCOAL)
    c.rect(1, 3, w - 2, h - 3, (40, 40, 44))
    for i, y in enumerate((2, 4, 6)):
        c.rect(2 + (i % 2), y, w - 3 - (i % 2), y + 1, BOARD_WHITE)
        c.hline(4, 10 - i, y, (168, 172, 180))
    c.rect(2, 0, w - 4, 1, BOARD_WHITE)
    c.hline(4, 9, 1, (168, 172, 180))
    c.rect(11, 0, 12, 2, CORAL)
    c.hline(1, w - 2, h - 1, CHARCOAL_DARK)
    c.save(OBJ, "m01_paper_tray1")


def shade_rgb(col, k):
    return tuple(max(0, min(255, round(v * k))) for v in col[:3])


def fire_point():
    w, h = 16, 20
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, (110, 24, 28))
    c.rect(1, 1, w - 2, h - 2, (214, 40, 40))
    c.hline(1, w - 2, 1, (244, 92, 80))
    c.hline(1, w - 2, h - 2, (158, 30, 34))
    c.rect(2, 4, 13, 15, WHITE)
    ink = (40, 32, 32)
    c.rect(7, 9, 8, 10, ink)                     # the press point
    for k, half in ((0, 2), (1, 1)):             # four arrows pointing in at it
        c.hline(7 - (half - 1), 8 + (half - 1), 5 + k, ink)
        c.hline(7 - (half - 1), 8 + (half - 1), 14 - k, ink)
        for y in range(9 - (half - 1), 11 + (half - 1)):
            c.px(3 + k, y, ink)
            c.px(12 - k, y, ink)
    c.save(OBJ, "fire_alarm_point2")


def main():
    fire_point()
    counter()
    sign()
    signin_stand()
    desk()
    campaign_screen()
    network_board()
    awards_shelf()
    ring_light()
    heart_poster()
    play_poster()
    editing_screen()
    mug()
    paper_tray()


if __name__ == "__main__":
    main()
