#!/usr/bin/env python3
"""
Hand-drawn props and the room sheet for Derek Lawson's office in m01 "First Contact"
(room_m01_derek, built by room_gen/m01_rooms.py).

Same company as the reception (pale oak, coral, charcoal), but private and a
little off: dimmer walls, a charcoal rug, darker and better furniture, nothing
out of place. Nothing here gives a puzzle answer away or shows Derek's guilt.

  m01_exec_desk1          68x36 walnut-topped executive desk with a charcoal front
                          panel, a thin coral inlay and a drawer pedestal on the right.
  m01_credenza1           56x26 low walnut and charcoal sideboard for the back wall.
  m01_exec_chair1         26x34 high-backed charcoal leather chair, seen from the front.
  notes8                  12x13 desk calendar (takes a scenario "notes" slot).
  m01_art_print1          40x24 framed abstract print (wall): a coral disc over charcoal
                          and oak bands, no text.
  filing_cabinet_locked3  29x60 graphite four-drawer cabinet with a keypad and a red
                          LED; the same size as filing_cabinet_locked2, so a scenario
                          "as-type:filing_cabinet_locked" lands the same way.
  safe6                   24x30 charcoal floor safe with a keypad, red LED and handle.

  room_m01_derek.png      the room sheet: the reception's walls (make_m01_tileset's
                          M01_WALLS) a shade dimmer, the shared pale oak floor a shade
                          darker, and a charcoal rug painted where the 5x6 template
                          shows it under the desk (see RUG below).

Drawn pixel by pixel at native size, palette and helpers from make_m01_props.py.
Nothing is rescaled. m01_visitor_chair1 (22x26, back view) is registered for other rooms; Derek's does not
place it (its spot lies under hallway_east's back wall).

Register the props with register_object.py (tile ids 793+).

Usage: python3 scripts/room_gen/make_m01_derek_props.py
"""

import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_m01_props as P  # noqa: E402
from make_m01_props import (OBJ, OUTLINE, OAK, OAK_LIGHT, OAK_DARK, CORAL, CORAL_LIGHT,  # noqa: E402
                            CORAL_DARK, CHARCOAL, CHARCOAL_DARK, STEEL, STEEL_LIGHT,
                            WHITE, WHITE_MID, vline, shade_rgb)
from make_uni_props import Canvas  # noqa: E402
from make_uni_tileset import hashxy, shade  # noqa: E402
import make_m01_tileset as T  # noqa: E402

WALNUT = (122, 86, 62)
WALNUT_LIGHT = (148, 108, 78)
WALNUT_DARK = (96, 66, 48)
GRAPHITE = (92, 92, 96)
GRAPHITE_LIGHT = (118, 118, 124)
GRAPHITE_DARK = (66, 66, 70)
LEATHER = (58, 56, 58)
LEATHER_LIGHT = (84, 80, 82)
LEATHER_DARK = (40, 38, 40)
LED_RED = (236, 44, 36)
KEY = (196, 198, 204)
CREAM = (236, 228, 212)
EDGE_LIGHT = (176, 134, 100)
BRASS = (190, 148, 70)
BRASS_LIGHT = (230, 196, 116)
BRASS_DARK = (134, 98, 44)
SHADE = (236, 206, 150)
SHADE_LIT = (250, 230, 182)
SHADE_DARK = (204, 166, 108)
SHADE_RIM = (255, 240, 200)
GLASS = (206, 214, 214)
GLASS_EDGE = (150, 160, 162)
AMBER = (196, 120, 40)
AMBER_LIGHT = (232, 164, 70)
SKY = (150, 190, 220)
SEA = (60, 110, 150)
BLOTTER = (54, 76, 62)                                         # green desk leather
BLOTTER_LIGHT = (72, 98, 80)
BLOTTER_DARK = (38, 54, 44)
CORAL_MUTED = (134, 84, 76)                                    # coral sunk into charcoal


def walnut_top(c, x0, x1, y0, y1, seed=1):
    """Walnut worktop rows y0..y1 with grain streaks."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g = hashxy(x // 8, y * 3 + seed)
            c.px(x, y, WALNUT_DARK if g % 9 == 0 else WALNUT_LIGHT if g % 13 == 0 else WALNUT)


def walnut_grain(c, x0, x1, y0, y1, seed=1):
    """Walnut rows y0..y1 with long grain streaks that drift across rows, and a knot."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            u = x + (y * 5 + seed * 7) % 13
            g = hashxy(u // 9, y + seed)
            col = WALNUT
            if g % 5 == 0:
                col = WALNUT_DARK
            elif g % 7 == 0:
                col = WALNUT_LIGHT
            if (u % 9 == 0 or u % 9 == 8) and col != WALNUT:      # soften streak ends
                col = WALNUT
            c.px(x, y, col)
    kx = x0 + (x1 - x0) * (2 + seed % 3) // 6                  # one knot
    ky = (y0 + y1) // 2
    if y1 - y0 >= 4:
        c.px(kx, ky, WALNUT_DARK)
        c.px(kx + 1, ky, WALNUT_DARK)
        c.px(kx - 1, ky, shade_rgb(WALNUT, 0.9))
        c.px(kx + 2, ky, shade_rgb(WALNUT, 0.9))


def keypad(c, x0, y0, led=True):
    """A 7x9 keypad: steel bezel, 3x3 keys, a red LED above."""
    c.rect(x0, y0, x0 + 6, y0 + 8, OUTLINE)
    c.rect(x0 + 1, y0 + 1, x0 + 5, y0 + 7, CHARCOAL_DARK)
    if led:
        c.px(x0 + 3, y0 + 1, LED_RED)
    for ky in (3, 5, 7):
        for kx in (1, 3, 5):
            c.px(x0 + kx, y0 + ky, KEY)


def exec_desk():
    """Walnut top with an overhang and a lit front edge, walnut end panels, a recessed
    charcoal modesty panel. On the top: a green leather blotter, a gold pen and a whisky
    tumbler (all part of the sprite, none of them interactive)."""
    w, h = 68, 36
    c = Canvas(w, h)
    # worktop, rows 0-15: back edge, grain, lit front edge, bevel
    c.hline(1, w - 2, 0, OUTLINE)
    vline(c, 0, 1, 15, OUTLINE)
    vline(c, w - 1, 1, 15, OUTLINE)
    c.hline(1, w - 2, 1, WALNUT_DARK)
    walnut_grain(c, 1, w - 2, 2, 12, seed=3)
    c.hline(1, w - 2, 13, WALNUT_LIGHT)                      # front edge catches the light
    c.hline(2, w - 3, 13, EDGE_LIGHT)
    c.hline(1, w - 2, 14, WALNUT_DARK)
    c.hline(1, w - 2, 15, OUTLINE)
    # leather blotter under where the papers lie, stitched edge
    c.rect(4, 4, 31, 11, BLOTTER)
    c.frame(4, 4, 31, 11, BLOTTER_DARK)
    c.hline(5, 30, 5, BLOTTER_LIGHT)
    vline(c, 4, 4, 11, OUTLINE)
    # a gold pen laid along the blotter's top edge
    c.hline(10, 16, 3, BRASS)
    c.hline(11, 15, 3, BRASS_LIGHT)
    c.px(17, 3, CHARCOAL_DARK)
    # a whisky tumbler, a finger of amber in it, at the right end beside the screen
    tx = 62
    c.frame(tx, 4, tx + 3, 9, GLASS_EDGE)
    c.rect(tx + 1, 5, tx + 2, 6, GLASS)
    c.rect(tx + 1, 7, tx + 2, 8, AMBER)
    c.px(tx + 1, 7, AMBER_LIGHT)
    # under the top: walnut end panels, the modesty panel set back in shadow
    for x0, x1 in ((1, 7), (w - 8, w - 2)):
        c.rect(x0, 16, x1, h - 2, WALNUT)
        vline(c, x0, 16, h - 2, WALNUT_LIGHT)
        vline(c, x1, 16, h - 2, WALNUT_DARK)
        for y in range(18, h - 3, 4):                         # vertical grain on the panel
            c.px(x0 + 3, y, WALNUT_DARK)
        c.hline(x0, x1, h - 1, OUTLINE)
        vline(c, x0 - 1 if x0 == 1 else x1 + 1, 16, h - 1, OUTLINE)
    vline(c, 8, 16, h - 4, OUTLINE)
    vline(c, w - 9, 16, h - 4, OUTLINE)
    c.rect(9, 16, w - 10, h - 4, CHARCOAL)
    c.hline(9, w - 10, 16, OUTLINE)                           # the top's shadow on the panel
    c.hline(9, w - 10, 17, CHARCOAL_DARK)
    c.hline(9, w - 10, 18, CHARCOAL_DARK)
    c.hline(10, w - 11, 20, CORAL_MUTED)                      # a thin inlay
    for x in range(14, w - 12, 8):                            # panel seams
        vline(c, x, 22, h - 5, shade_rgb(CHARCOAL, 0.88))
    c.hline(9, w - 10, h - 3, OUTLINE)
    c.save(OBJ, "m01_exec_desk1")


def credenza():
    """38x30: a low walnut and charcoal sideboard, two doors, and a small framed photo
    (a sailing boat) standing on its right end. Rows 0-3 hold only the frame's top."""
    w, h = 38, 30
    c = Canvas(w, h)
    t = 4                                                     # worktop's top row
    c.hline(1, w - 2, t, OUTLINE)
    vline(c, 0, t + 1, h - 4, OUTLINE)
    vline(c, w - 1, t + 1, h - 4, OUTLINE)
    c.hline(1, w - 2, t + 1, WALNUT_DARK)
    walnut_grain(c, 1, w - 2, t + 2, t + 5, seed=5)
    c.hline(1, w - 2, t + 6, WALNUT_LIGHT)
    c.hline(2, w - 3, t + 6, EDGE_LIGHT)
    c.hline(1, w - 2, t + 7, OUTLINE)
    c.rect(1, t + 8, w - 2, h - 5, CHARCOAL)
    c.hline(1, w - 2, t + 8, CHARCOAL_DARK)
    for i in range(2):                                        # two doors, steel pulls by the meeting stiles
        x0 = 2 + i * 17
        c.frame(x0, t + 9, x0 + 16, h - 6, CHARCOAL_DARK)
        c.hline(x0 + 1, x0 + 15, t + 10, shade_rgb(CHARCOAL, 1.12))
        vline(c, x0 + 1, t + 10, h - 7, shade_rgb(CHARCOAL, 1.06))
        px = x0 + 14 if i == 0 else x0 + 2
        vline(c, px, t + 12, t + 15, STEEL_LIGHT)
        vline(c, px, t + 16, t + 16, STEEL)
    c.hline(1, w - 2, h - 4, OUTLINE)
    for x in (3, w - 5):
        c.rect(x, h - 3, x + 1, h - 1, CHARCOAL_DARK)
    # the photo frame, standing on the top at the right end
    fx0, fy0, fx1, fy1 = w - 12, 0, w - 4, t + 4
    c.frame(fx0, fy0, fx1, fy1, OUTLINE)
    c.frame(fx0 + 1, fy0 + 1, fx1 - 1, fy1 - 1, BRASS)
    for y in range(fy0 + 2, fy1 - 1):
        for x in range(fx0 + 2, fx1 - 1):
            c.px(x, y, SKY if y < fy0 + 5 else SEA)
    c.px(fx0 + 4, fy0 + 3, WHITE)                              # a sail
    c.px(fx0 + 4, fy0 + 4, WHITE)
    c.px(fx0 + 3, fy0 + 4, WHITE_MID)
    c.hline(fx0 + 3, fx0 + 5, fy0 + 5, CHARCOAL_DARK)          # the hull
    c.save(OBJ, "m01_credenza1")


def brass_lamp():
    """12x22 table lamp: a warm cream drum shade, brass stem and domed base."""
    w, h = 12, 22
    c = Canvas(w, h)
    # drum shade, rows 0-9: outer extents per row (outline included), widening down
    rows = [(3, 8), (2, 9), (2, 9), (1, 10), (1, 10), (1, 10), (1, 10), (0, 11), (0, 11), (0, 11)]
    for y, (x0, x1) in enumerate(rows):
        for x in range(x0, x1 + 1):
            if y in (0, 9) or x in (x0, x1):
                col = OUTLINE
            elif x >= x1 - 2:
                col = SHADE_DARK
            elif x <= x0 + 3:
                col = SHADE_LIT
            else:
                col = SHADE
            c.px(x, y, col)
    c.hline(1, 10, 8, SHADE_RIM)                               # the lit rim
    vline(c, 5, 10, 17, BRASS_LIGHT)
    vline(c, 6, 10, 17, BRASS_DARK)
    vline(c, 4, 10, 16, OUTLINE)
    vline(c, 7, 10, 16, OUTLINE)
    c.rect(4, 14, 7, 14, BRASS)                                # a collar
    c.px(4, 14, BRASS_LIGHT)
    c.hline(3, 8, 18, BRASS_LIGHT)
    c.hline(2, 9, 19, BRASS)
    c.hline(2, 9, 20, BRASS_DARK)
    c.hline(2, 9, 21, OUTLINE)
    c.px(1, 19, OUTLINE)
    c.px(10, 19, OUTLINE)
    c.px(1, 20, OUTLINE)
    c.px(10, 20, OUTLINE)
    c.hline(3, 8, 17, OUTLINE)
    c.px(5, 17, BRASS_LIGHT)
    c.px(6, 17, BRASS_DARK)
    c.save(OBJ, "m01_brass_lamp1")


def visitor_chair():
    """22x26 visitor's chair pulled up to the desk, seen from behind: a charcoal leather
    back in a walnut frame, the seat's edge showing either side, four walnut legs."""
    w, h = 22, 26
    c = Canvas(w, h)
    # walnut frame round the back
    c.rect(3, 0, w - 4, 15, WALNUT)
    c.hline(4, w - 5, 0, OUTLINE)
    vline(c, 2, 1, 15, OUTLINE)
    vline(c, w - 3, 1, 15, OUTLINE)
    c.px(3, 0, OUTLINE)
    c.px(w - 4, 0, OUTLINE)
    c.hline(4, w - 5, 1, WALNUT_LIGHT)
    vline(c, 3, 1, 15, WALNUT_LIGHT)
    vline(c, w - 4, 1, 15, WALNUT_DARK)
    # the leather back panel
    c.rect(5, 3, w - 6, 13, LEATHER)
    c.hline(5, w - 6, 3, LEATHER_LIGHT)
    vline(c, 5, 3, 13, LEATHER_LIGHT)
    c.hline(5, w - 6, 13, LEATHER_DARK)
    vline(c, w - 6, 4, 13, LEATHER_DARK)
    # seat edge either side, under the back
    for x0, x1 in ((0, 2), (w - 3, w - 1)):
        c.rect(x0, 12, x1, 17, LEATHER)
        c.frame(x0, 11, x1, 18, OUTLINE)
        c.hline(x0 + 1, x1 - 1, 12, LEATHER_LIGHT)
    c.hline(2, w - 3, 16, OUTLINE)
    c.rect(3, 17, w - 4, 18, LEATHER_DARK)                     # seat's underside
    c.hline(1, w - 2, 19, OUTLINE)
    # legs: the back pair longer (nearer), the front pair just showing
    for x in (2, w - 4):
        c.rect(x, 20, x + 1, h - 1, WALNUT)
        vline(c, x + 1, 20, h - 1, WALNUT_DARK)
        c.px(x, h - 1, OUTLINE)
        c.px(x + 1, h - 1, OUTLINE)
    for x in (6, w - 8):
        c.rect(x, 20, x + 1, h - 4, WALNUT_DARK)
        c.px(x, h - 4, OUTLINE)
        c.px(x + 1, h - 4, OUTLINE)
    c.save(OBJ, "m01_visitor_chair1")


def calendar():
    """12x13 desk calendar: two wire rings, a red month band and a grid of days."""
    w, h = 12, 13
    c = Canvas(w, h)
    c.rect(0, 2, w - 1, h - 1, OUTLINE)
    c.rect(1, 3, w - 2, h - 2, WHITE)
    c.rect(1, 3, w - 2, 5, LED_RED)
    for x in (3, w - 4):                                       # rings
        vline(c, x, 0, 3, STEEL)
        c.px(x, 0, STEEL_LIGHT)
    for y in (7, 9):
        for x in (2, 4, 6, 8):
            c.px(x, y, GRAPHITE)
            c.px(x + 1, y, WHITE_MID)
    c.px(6, 9, LED_RED)                                        # a ringed date
    c.px(7, 9, LED_RED)
    c.save(OBJ, "notes8")


def exec_chair():
    w, h = 26, 34
    c = Canvas(w, h)
    # high back, rounded top, tufted with stitch lines
    c.rect(5, 1, w - 6, 18, LEATHER)
    c.hline(6, w - 7, 0, OUTLINE)
    vline(c, 4, 1, 18, OUTLINE)
    vline(c, w - 5, 1, 18, OUTLINE)
    c.px(5, 1, OUTLINE)
    c.px(w - 6, 1, OUTLINE)
    c.hline(6, w - 7, 1, LEATHER_LIGHT)
    vline(c, 5, 2, 18, LEATHER_LIGHT)
    for y in (6, 11):
        c.hline(7, w - 8, y, LEATHER_DARK)
    vline(c, w // 2, 3, 16, LEATHER_DARK)
    # arms
    for x0 in (1, w - 5):
        c.rect(x0, 13, x0 + 3, 21, LEATHER_DARK)
        c.frame(x0, 13, x0 + 3, 21, OUTLINE)
        c.hline(x0 + 1, x0 + 2, 14, LEATHER_LIGHT)
    # seat
    c.rect(5, 17, w - 6, 22, LEATHER)
    c.hline(5, w - 6, 17, LEATHER_LIGHT)
    c.hline(5, w - 6, 23, OUTLINE)
    vline(c, 4, 17, 23, OUTLINE)
    vline(c, w - 5, 17, 23, OUTLINE)
    # gas lift and a five-star chrome base, castors
    vline(c, w // 2 - 1, 24, 28, STEEL)
    vline(c, w // 2, 24, 28, STEEL_LIGHT)
    c.hline(4, w - 5, 29, STEEL)
    c.hline(6, w - 7, 30, STEEL_LIGHT)
    for x in (3, w // 2 - 1, w - 5):
        c.rect(x, 31, x + 1, 33, OUTLINE)
    c.save(OBJ, "m01_exec_chair1")


def art_print():
    w, h = 40, 24
    c = Canvas(w, h)
    c.frame(0, 0, w - 1, h - 1, OUTLINE)
    c.frame(1, 1, w - 2, h - 2, CHARCOAL_DARK)
    c.rect(2, 2, w - 3, h - 3, CREAM)
    # the image: oak and charcoal bands, a coral disc rising behind them
    ix0, iy0, ix1, iy1 = 5, 4, w - 6, h - 5
    for y in range(iy0, iy1 + 1):
        for x in range(ix0, ix1 + 1):
            col = (226, 218, 204)
            dx, dy = x - 23, y - 11
            if dx * dx + dy * dy <= 30:
                col = CORAL_LIGHT if dx * dx + dy * dy <= 8 else CORAL
            if y >= 13:
                col = OAK if y < 15 else CHARCOAL if y < 17 else GRAPHITE_DARK
            c.px(x, y, col)
    c.hline(ix0, ix1, 13, OAK_DARK)
    c.save(OBJ, "m01_art_print1")


def filing_cabinet():
    """29x60 like filing_cabinet_locked2: floor-standing, four drawers, keypad lock.
    Lit from the upper left: a pale top face, a light left edge, the right side and
    each drawer's lower lip in shadow, a dark kick plate."""
    w, h = 29, 60
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    for x in range(1, w - 1):                                 # body, darkening to the right
        col = GRAPHITE_LIGHT if x <= 2 else GRAPHITE if x < w - 6 else shade_rgb(GRAPHITE, 0.86)
        vline(c, x, 4, h - 3, col)
    vline(c, w - 2, 4, h - 3, GRAPHITE_DARK)
    vline(c, w - 3, 4, h - 3, shade_rgb(GRAPHITE, 0.8))
    # top face: pale, with a lit front edge and a shadow line under it
    c.rect(1, 1, w - 2, 2, shade_rgb(GRAPHITE_LIGHT, 1.1))
    c.hline(1, w - 2, 3, STEEL)
    c.hline(1, w - 2, 4, GRAPHITE_DARK)
    # the lock strip down the right edge, a keypad at the top
    vline(c, w - 4, 13, h - 7, CHARCOAL_DARK)
    keypad(c, w - 10, 5)
    # four drawers: lit top lip, shadowed bottom lip, a pull with its shadow, a label slot
    for y0 in (13, 24, 35, 46):
        y1 = y0 + 9
        c.frame(2, y0, w - 6, y1, GRAPHITE_DARK)
        c.hline(3, w - 7, y0 + 1, GRAPHITE_LIGHT)
        vline(c, 3, y0 + 1, y1 - 1, shade_rgb(GRAPHITE_LIGHT, 0.95))
        c.hline(3, w - 7, y1 - 1, shade_rgb(GRAPHITE, 0.84))
        c.hline(4, w - 7, y1 + 1, shade_rgb(GRAPHITE, 0.78))  # the drawer's shadow below
        c.rect(9, y0 + 3, 15, y0 + 3, STEEL_LIGHT)            # pull
        c.hline(9, 15, y0 + 4, STEEL)
        c.hline(10, 16, y0 + 5, GRAPHITE_DARK)                # pull's shadow
        c.rect(9, y0 + 7, 15, y0 + 7, WHITE_MID)              # label slot
    c.rect(1, h - 4, w - 2, h - 2, CHARCOAL_DARK)             # kick plate
    c.hline(1, w - 2, h - 4, CHARCOAL)
    c.save(OBJ, "filing_cabinet_locked3")


def safe():
    w, h = 24, 30
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    c.rect(1, 1, w - 2, h - 3, CHARCOAL)
    c.hline(1, w - 2, 1, GRAPHITE_LIGHT)
    c.hline(1, w - 2, 2, GRAPHITE)
    c.hline(1, w - 2, 3, CHARCOAL_DARK)
    # the door, inset, with a keypad and a handle
    c.frame(2, 5, w - 3, h - 4, CHARCOAL_DARK)
    c.rect(3, 6, w - 4, h - 5, GRAPHITE_DARK)
    c.hline(3, w - 4, 6, GRAPHITE)
    keypad(c, 5, 9)
    vline(c, 16, 11, 21, STEEL_LIGHT)                         # handle bar
    vline(c, 17, 11, 21, STEEL)
    c.px(16, 10, OUTLINE)
    c.px(16, 22, OUTLINE)
    for x in (4, w - 6):                                      # hinges
        c.rect(x if x > 4 else 3, 8, (x if x > 4 else 3), 9, STEEL)
    c.hline(1, w - 2, h - 2, CHARCOAL_DARK)
    c.save(OBJ, "safe6")


# --- the room sheet --------------------------------------------------------------

DEREK_WALLS = dict(T.M01_WALLS, back=(214, 205, 190), side=(176, 168, 155))
FLOOR_TONE = 0.92
# Rug, in room pixels. The 5x6 template shows sheet cells (row r, col c) for c < 4 at
# the same place for rows 0-4, so a rug inside x 32-127, y 64-159 is painted at the
# same coordinates on the 320x320 sheet. It ends at y 125 (with its shadow): from y 128
# down, hallway_east's back wall draws over this room.
RUG = (36, 80, 112, 124)
RUG_COL = (62, 64, 70)


def paint_rug(img, x0, y0, x1, y1):
    """A charcoal wool rug: darker edge, a coral line inset 3 px, a faint weave."""
    p = img.load()
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            edge = min(x - x0, x1 - x, y - y0, y1 - y)
            if edge == 0:
                col = shade(RUG_COL, 0.72)
            elif edge == 3:
                col = CORAL_MUTED
            else:
                col = shade(RUG_COL, 0.96 if (x + y) % 2 else 1.0)
                if hashxy(x, y) % 31 == 0:
                    col = shade(RUG_COL, 1.08)
            p[x, y] = (*col[:3], 255)
    for x in range(x0 + 1, x1 + 2):                          # 1 px shadow, south and east
        p[x, y1 + 1] = (*shade(p[x, y1 + 1][:3], 0.85), 255)
    for y in range(y0 + 1, y1 + 2):
        p[x1 + 1, y] = (*shade(p[x1 + 1, y][:3], 0.85), 255)


def derek_sheet():
    img = T.paint_floor(T.base_walls(DEREK_WALLS), T.oak_plank_pixel, shadow=0.9)
    if T.FLOOR_SRC.exists():
        plain = img.copy().load()
        src = Image.open(T.FLOOR_SRC).convert("RGBA").crop((0, 0, 256, 244))
        img.paste(src, (32, 64))
        op = img.load()
        for y in range(64, 67):
            for x in range(32, 288):
                op[x, y] = plain[x, y]
    p = img.load()
    for y in range(67, 308):                                 # the floor a shade darker
        for x in range(32, 288):
            r, g, b, a = p[x, y]
            p[x, y] = (*shade_rgb((r, g, b), FLOOR_TONE), a)
    paint_rug(img, *RUG)
    return img


def main():
    exec_desk()
    credenza()
    exec_chair()
    brass_lamp()
    visitor_chair()
    calendar()
    art_print()
    filing_cabinet()
    safe()
    derek_sheet().save(T.OUT_DIR / "room_m01_derek.png")
    print("wrote room_m01_derek")


if __name__ == "__main__":
    main()
