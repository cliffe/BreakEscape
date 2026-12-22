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


if __name__ == "__main__":
    main()
