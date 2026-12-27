#!/usr/bin/env python3
"""
Hand-drawn props and the room sheet for the conference room in m01 "First Contact"
(room_m01_conference, built by room_gen/m01_rooms.py).

Viral Dynamics Media's pitch room: the reception's pale oak, coral and charcoal, and
a meeting that has just broken up (cups left out, a deck fanned across the table,
laptops still open, chairs pushed back). No letters or words anywhere: 1x lettering
reads badly.

  m01_conf_table1       144x52 boardroom table: pale oak top with a darker oak inlay line,
                        charcoal apron and trestle ends. Baked on: a speakerphone, a
                        carafe and glasses, two open laptops, mugs and paper cups,
                        notepads, a printed deck, a crumpled sheet.
  m01_conf_screen1      72x42 wall screen with a conferencing camera on top, showing a
                        pitch slide: the company mark and a rising bar chart.
  m01_conf_whiteboard1  44x40 wall whiteboard: a storyboard (three frames, arrows),
                        sticky notes and a marker tray.
  notes7                24x30 wall planner (the scenario's "Meeting Calendar" claims it
                        by base type): coral header, a grid with most slots booked.
  m01_conf_clock1       12x12 wall clock.
  bin12                 16x22 paper recycling bin (the scenario's "Paper Bin").
  m01_conf_side_table1  56x40 refreshment cabinet: an airpot, cups, a plate of pastries
                        and bottled water on an oak top, charcoal doors below.

  room_m01_conference.png  the room sheet: the reception's walls and floor
                        (make_m01_tileset.base_sheet) with a charcoal rug and a muted
                        coral line under the table and chairs.

Drawn pixel by pixel at native size, palette and helpers from make_m01_props.py and
make_m01_derek_props.py. Nothing is rescaled. Registered with register_object.py
(tile ids 806+).

Usage: python3 scripts/room_gen/make_m01_conference_props.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_m01_props import (OBJ, OUTLINE, OAK, OAK_LIGHT, OAK_DARK, CORAL, CORAL_LIGHT,  # noqa: E402
                            CORAL_DARK, CORAL_SHADOW, CHARCOAL, CHARCOAL_DARK, STEEL,
                            STEEL_LIGHT, WHITE, WHITE_MID, WHITE_SHADE, SCREEN, TEAL,
                            TEAL_DARK, MUSTARD, SLATE, SLATE_LIGHT, BOARD_WHITE, vline,
                            line, shade_rgb)
from make_m01_derek_props import (GLASS, GLASS_EDGE, LED_RED, CREAM, paint_rug,  # noqa: E402
                                  CORAL_MUTED)
from make_uni_props import Canvas  # noqa: E402
from make_uni_tileset import hashxy  # noqa: E402
import make_m01_tileset as T  # noqa: E402

WATER = (176, 206, 222)
WATER_DARK = (140, 176, 198)
COFFEE = (92, 60, 40)
LED_GREEN = (96, 210, 120)
LCD = (70, 120, 170)
LCD_LIGHT = (120, 170, 210)
PAPER_LINE = (176, 180, 188)
PASTRY = (214, 160, 84)
PASTRY_DARK = (172, 114, 54)
PASTRY_LIGHT = (240, 200, 120)


def oak_grain(c, x0, x1, y0, y1, seed=1):
    """Pale oak, long grain streaks running along x."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            u = x + (y * 7 + seed * 5) % 17
            g = hashxy(u // 11, y + seed)
            col = OAK
            if g % 11 == 0:
                col = OAK_DARK
            elif g % 7 == 0:
                col = OAK_LIGHT
            c.px(x, y, col)


def mug(c, x, y, body=CORAL):
    """A 5x5 mug seen from above-front at (x, y) top-left, coffee showing, handle right."""
    c.rect(x, y, x + 4, y + 4, OUTLINE)
    c.rect(x + 1, y + 1, x + 3, y + 3, body)
    c.hline(x + 1, x + 3, y + 1, COFFEE)
    c.px(x + 1, y + 2, shade_rgb(body, 1.15))
    c.px(x + 5, y + 2, OUTLINE)
    c.px(x + 5, y + 3, OUTLINE)


def paper_cup(c, x, y):
    """A 4x6 takeaway cup: white lid, coral sleeve."""
    c.rect(x, y, x + 3, y + 5, OUTLINE)
    c.hline(x, x + 3, y, CHARCOAL)
    c.hline(x + 1, x + 2, y + 1, WHITE)
    c.rect(x + 1, y + 2, x + 2, y + 2, CORAL)
    c.rect(x + 1, y + 3, x + 2, y + 4, WHITE_MID)
    c.px(x + 1, y + 3, WHITE)


def notepad(c, x, y, w=9, h=7, pen=True):
    c.rect(x, y, x + w - 1, y + h - 1, PAPER_LINE)
    c.rect(x, y, x + w - 1, y + h - 2, BOARD_WHITE)
    c.hline(x, x + w - 1, y, CHARCOAL)                   # binding
    for yy in range(y + 2, y + h - 1, 2):
        c.hline(x + 1, x + w - 2 - (yy % 3), yy, PAPER_LINE)
    if pen:
        line(c, x + w - 3, y + 1, x + w + 1, y + h - 1, CHARCOAL_DARK)
        c.px(x + w + 1, y + h - 1, CORAL)


def deck(c, x, y, fan=0):
    """A printed slide deck: white sheet, coral title bar, a chart block; fanned copies."""
    for i in range(fan, -1, -1):
        ox, oy = x + i * 3, y + i
        c.rect(ox, oy, ox + 10, oy + 7, PAPER_LINE)
        c.rect(ox, oy, ox + 9, oy + 6, BOARD_WHITE)
        c.hline(ox + 1, ox + 8, oy + 1, CORAL)
        c.rect(ox + 5, oy + 3, ox + 6, oy + 5, TEAL)
        c.rect(ox + 7, oy + 2, ox + 8, oy + 5, CORAL_LIGHT)
        c.hline(ox + 1, ox + 3, oy + 4, PAPER_LINE)
    c.px(x + 1, y, STEEL)                                 # staple


def glass(c, x, y):
    """A 3x4 tumbler, part full."""
    c.rect(x, y, x + 2, y + 3, GLASS_EDGE)
    c.px(x + 1, y, GLASS)
    c.rect(x + 1, y + 1, x + 1, y + 2, WATER)


def conf_table():
    """144x52: oak top rows 0-33, lit front edge 34-35, charcoal apron 36-41, trestle
    ends and a stretcher 42-51."""
    w, h = 144, 52
    c = Canvas(w, h)
    top = 33
    c.hline(1, w - 2, 0, OUTLINE)
    vline(c, 0, 1, top + 2, OUTLINE)
    vline(c, w - 1, 1, top + 2, OUTLINE)
    oak_grain(c, 1, w - 2, 1, top, seed=4)
    c.hline(1, w - 2, 1, OAK_LIGHT)
    # the inlay: a thin darker-oak line inset 3 px (coral read as a selection outline)
    c.frame(4, 3, w - 5, top - 2, OAK_DARK)
    # front edge and apron
    c.hline(1, w - 2, top + 1, OAK_LIGHT)
    c.hline(1, w - 2, top + 2, OAK_DARK)
    c.hline(0, w - 1, top + 3, OUTLINE)
    c.rect(4, top + 4, w - 5, top + 8, CHARCOAL)
    c.hline(4, w - 5, top + 4, shade_rgb(CHARCOAL, 1.2))
    c.hline(4, w - 5, top + 8, CHARCOAL_DARK)
    vline(c, 3, top + 4, top + 8, OUTLINE)
    vline(c, w - 4, top + 4, top + 8, OUTLINE)
    # trestle ends: a charcoal slab each end, a foot bar, and a stretcher between
    for x0 in (8, w - 20):
        c.rect(x0, top + 9, x0 + 11, h - 3, CHARCOAL_DARK)
        vline(c, x0 + 1, top + 9, h - 3, CHARCOAL)
        vline(c, x0, top + 9, h - 3, OUTLINE)
        vline(c, x0 + 11, top + 9, h - 3, OUTLINE)
        c.hline(x0 - 3, x0 + 14, h - 2, CHARCOAL)
        c.hline(x0 - 3, x0 + 14, h - 1, OUTLINE)
    c.hline(20, w - 21, top + 12, CHARCOAL)
    c.hline(20, w - 21, top + 13, OUTLINE)

    # --- what the meeting left behind -----------------------------------------
    # centre: the speakerphone, a charcoal three-lobed puck with a green LED
    cx = w // 2
    c.rect(cx - 6, 14, cx + 6, 19, OUTLINE)
    c.rect(cx - 5, 13, cx + 5, 19, OUTLINE)
    c.rect(cx - 5, 14, cx + 5, 18, CHARCOAL)
    c.hline(cx - 4, cx + 4, 14, shade_rgb(CHARCOAL, 1.25))
    for dx in (-3, 0, 3):
        c.px(cx + dx, 16, STEEL)
    c.px(cx, 18, LED_GREEN)
    vline(c, cx, 20, 23, CHARCOAL_DARK)                   # its cable
    c.hline(cx, cx + 6, 23, CHARCOAL_DARK)
    # west end: the carafe and two glasses on a coaster tray
    c.rect(13, 12, 26, 21, shade_rgb(OAK, 0.88))
    c.rect(15, 7, 19, 19, GLASS_EDGE)                      # carafe, standing tall
    c.rect(16, 8, 18, 18, GLASS)
    c.rect(16, 12, 18, 18, WATER)
    vline(c, 16, 9, 17, WHITE)
    c.hline(16, 18, 7, OUTLINE)
    glass(c, 21, 14)
    glass(c, 22, 9)
    # north side, west seat: a deck fanned out and a notepad
    deck(c, 32, 7, fan=2)
    notepad(c, 50, 8)
    # north side, east seats: a laptop facing its north seat (lid back to us), a mug
    c.rect(88, 6, 103, 9, STEEL)                           # the keyboard half, behind
    c.rect(87, 10, 104, 17, OUTLINE)                       # the lid, its back to us
    c.rect(88, 10, 103, 16, STEEL_LIGHT)
    c.hline(88, 103, 10, WHITE_MID)
    c.rect(94, 12, 97, 14, CORAL)                          # a coral sticker
    mug(c, 108, 9, CORAL)
    paper_cup(c, 118, 6)
    notepad(c, 124, 11, w=8, h=6, pen=False)
    # south side, facing us: a laptop with its screen lit, a mug, a cup, paper
    c.rect(36, 18, 53, 25, OUTLINE)                        # lid, screen to us
    c.rect(37, 19, 52, 24, LCD)
    c.hline(37, 52, 19, LCD_LIGHT)
    c.rect(39, 21, 44, 23, CORAL_LIGHT)                    # the deck, on screen
    c.rect(46, 21, 50, 22, WHITE_MID)
    c.rect(35, 26, 54, 29, STEEL_LIGHT)                    # keyboard
    c.hline(37, 52, 27, STEEL)
    c.hline(42, 47, 29, STEEL)
    paper_cup(c, 58, 22)
    deck(c, 84, 21, fan=1)
    mug(c, 100, 22, TEAL)
    # a crumpled sheet and a lone pen
    c.rect(112, 22, 115, 24, BOARD_WHITE)
    c.px(113, 23, PAPER_LINE)
    c.px(116, 23, WHITE_SHADE)
    c.px(112, 25, WHITE_SHADE)
    line(c, 120, 26, 126, 23, CHARCOAL_DARK)
    c.px(126, 23, CORAL)
    notepad(c, 66, 25, w=8, h=5, pen=False)
    c.save(OBJ, "m01_conf_table1")


def logo_mark(c, cx, cy, r):
    """The company mark: a coral disc, three white nodes linked to a centre."""
    for y in range(cy - r - 1, cy + r + 2):
        for x in range(cx - r - 1, cx + r + 2):
            d2 = (x - cx) ** 2 + (y - cy) ** 2
            if d2 <= r * r + 2:
                c.px(x, y, CORAL if d2 <= (r - 1) ** 2 + 1 else CORAL_DARK)
    nodes = [(cx - 3, cy - 3), (cx + 4, cy - 2), (cx - 1, cy + 4)]
    for nx, ny in nodes:
        line(c, cx, cy, nx, ny, WHITE)
        c.px(nx, ny, WHITE)
        c.px(nx + 1, ny, WHITE)
        c.px(nx, ny + 1, WHITE)
        c.px(nx + 1, ny + 1, WHITE)


def conf_screen():
    """72x42: a conferencing camera bar on top, then a slim charcoal bezel round a
    pitch slide: an off-white page, coral header strip, the mark left, a bar chart
    right with the last bar in coral, slide dots at the foot."""
    w, h = 72, 42
    c = Canvas(w, h)
    # the camera bar, centred on the bezel
    c.rect(w // 2 - 9, 0, w // 2 + 8, 3, OUTLINE)
    c.rect(w // 2 - 8, 1, w // 2 + 7, 2, CHARCOAL)
    c.px(w // 2, 1, (120, 160, 200))
    c.px(w // 2 + 5, 1, LED_GREEN)
    y0 = 4
    c.rect(0, y0, w - 1, h - 1, OUTLINE)
    c.rect(1, y0 + 1, w - 2, h - 2, (60, 58, 60))
    c.hline(1, w - 2, y0 + 1, (88, 86, 88))
    # the slide
    sx0, sy0, sx1, sy1 = 3, y0 + 3, w - 4, h - 4
    c.rect(sx0, sy0, sx1, sy1, BOARD_WHITE)
    c.rect(sx0, sy0, sx1, sy0 + 3, CORAL)
    c.hline(sx0, sx1, sy0 + 3, CORAL_DARK)
    logo_mark(c, 15, 24, 8)
    # bar chart: axis, five bars rising, the last one coral, a trend arrow over them
    ax, ay = 30, sy1 - 4
    vline(c, ax, sy0 + 7, ay, SLATE)
    c.hline(ax, sx1 - 3, ay, SLATE)
    bars = [5, 8, 11, 15, 21]
    for i, bh in enumerate(bars):
        bx = ax + 3 + i * 7
        col = CORAL if i == len(bars) - 1 else TEAL
        c.rect(bx, ay - bh, bx + 4, ay - 1, col)
        c.hline(bx, bx + 4, ay - bh, shade_rgb(col, 1.2))
        vline(c, bx + 4, ay - bh + 1, ay - 1, shade_rgb(col, 0.8))
    pts = [(ax + 5, ay - 9), (ax + 19, ay - 15), (ax + 33, ay - 24)]
    for (x0, yy0), (x1, yy1) in zip(pts, pts[1:]):
        line(c, x0, yy0, x1, yy1, CHARCOAL)
    tx, ty = pts[-1]
    c.px(tx - 1, ty, CHARCOAL)
    c.px(tx - 2, ty, CHARCOAL)
    c.px(tx, ty + 1, CHARCOAL)
    c.px(tx, ty + 2, CHARCOAL)
    # slide dots
    for i in range(4):
        c.px(sx0 + 8 + i * 3, sy1 - 1, CORAL if i == 2 else PAPER_LINE)
    c.save(OBJ, "m01_conf_screen1")


def conf_whiteboard():
    """44x40: an aluminium-framed whiteboard. A storyboard of three frames joined by
    coral arrows, two sticky notes, a sketched rising line, and a tray with markers."""
    w, h = 44, 40
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 5, OUTLINE)
    c.rect(1, 1, w - 2, h - 6, STEEL_LIGHT)
    c.rect(2, 2, w - 3, h - 7, BOARD_WHITE)
    c.hline(2, w - 3, h - 7, WHITE_MID)
    # storyboard: three frames along the top, arrows between
    for i in range(3):
        fx = 4 + i * 13
        c.frame(fx, 4, fx + 8, 11, CHARCOAL)
        if i < 2:                                          # an arrow to the next frame
            c.hline(fx + 9, fx + 12, 8, CORAL)
            c.px(fx + 11, 7, CORAL)
            c.px(fx + 11, 9, CORAL)
            c.px(fx + 9, 8, BOARD_WHITE)
    # frame 1: a figure; frame 2: a phone; frame 3: a heart
    c.px(8, 6, CHARCOAL)
    vline(c, 8, 7, 9, CHARCOAL)
    c.px(7, 10, CHARCOAL)
    c.px(9, 10, CHARCOAL)
    c.rect(20, 5, 23, 10, SLATE)
    c.rect(21, 6, 22, 8, (150, 190, 220))
    for x, y in ((32, 6), (33, 7), (34, 6), (35, 6), (36, 7), (33, 8), (34, 9), (35, 8), (32, 7),
                 (34, 8), (36, 6), (37, 7), (36, 8), (35, 9), (34, 10)):
        c.px(x, y, CORAL)
    # below: a sketched growth line with a circled peak, two stickies
    pts = [(5, 26), (10, 24), (14, 25), (19, 20), (24, 16)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        line(c, x0, y0, x1, y1, TEAL_DARK)
    c.frame(22, 14, 26, 18, CORAL)
    c.px(22, 14, BOARD_WHITE)
    c.px(26, 18, BOARD_WHITE)
    for sx, sy, col in ((31, 16, MUSTARD), (35, 21, CORAL_LIGHT), (30, 24, TEAL)):
        c.rect(sx, sy, sx + 5, sy + 5, col)
        c.hline(sx, sx + 5, sy, shade_rgb(col, 1.12))
        c.hline(sx + 1, sx + 3, sy + 2, shade_rgb(col, 0.78))
    # marker tray and markers, the eraser
    c.rect(2, h - 5, w - 3, h - 3, STEEL)
    c.hline(2, w - 3, h - 5, STEEL_LIGHT)
    c.hline(1, w - 2, h - 2, OUTLINE)
    for mx, col in ((8, CORAL), (13, TEAL), (17, CHARCOAL_DARK)):
        c.hline(mx, mx + 3, h - 6, col)
        c.px(mx + 3, h - 6, WHITE_SHADE)
    c.rect(30, h - 7, 35, h - 6, CHARCOAL)
    c.hline(30, 35, h - 6, MUSTARD)
    c.save(OBJ, "m01_conf_whiteboard1")


def wall_planner():
    """notes7, 24x32: a pinned wall planner. Coral header, five days by six slots,
    most booked in teal, one coral (today's pitch), a few free, two markers below.
    32px on purpose: tap and E reach measure to the nearest part of a prop only from
    that height (interaction-reach.js TALL_PROP_PX); shorter ones use the top edge."""
    w, h = 24, 32
    c = Canvas(w, h)
    c.rect(0, 1, w - 1, h - 1, OUTLINE)
    c.rect(1, 2, w - 2, h - 2, BOARD_WHITE)
    c.rect(1, 2, w - 2, 7, CORAL)
    c.hline(1, w - 2, 7, CORAL_DARK)
    c.rect(w // 2 - 1, 0, w // 2, 1, CHARCOAL)             # the pin
    for col in range(5):
        x0 = 2 + col * 4
        c.hline(x0, x0 + 2, 9, PAPER_LINE)                   # day heads
        for row in range(6):
            y0 = 11 + row * 3
            g = hashxy(col * 5 + 3, row * 11 + 1) % 7
            if col == 2 and row == 2:
                fill = CORAL
            elif g == 0 or (col == 4 and row > 3):
                fill = None
            else:
                fill = TEAL if g % 3 else SLATE_LIGHT
            if fill:
                c.rect(x0, y0, x0 + 2, y0 + 1, fill)
            else:
                c.hline(x0, x0 + 2, y0 + 1, WHITE_MID)
    c.hline(3, 8, h - 3, TEAL)                              # markers on the ledge
    c.hline(11, 16, h - 3, CORAL)
    c.hline(1, w - 2, h - 2, WHITE_SHADE)
    c.save(OBJ, "notes7")


def wall_clock():
    """m01_conf_clock1, 12x12: white face, charcoal rim, hands at ten past ten."""
    w = 12
    c = Canvas(w, w)
    cx = cy = 5.5
    for y in range(w):
        for x in range(w):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if d <= 5.9:
                c.px(x, y, OUTLINE if d > 4.9 else BOARD_WHITE)
    c.px(5, 2, CHARCOAL)
    c.px(2, 5, CHARCOAL)
    c.px(9, 6, CHARCOAL)
    c.px(6, 9, CHARCOAL)
    line(c, 6, 6, 8, 4, CHARCOAL_DARK)
    line(c, 5, 6, 3, 4, CHARCOAL_DARK)
    c.px(7, 7, CORAL)
    c.px(8, 8, CORAL)
    c.px(5, 5, CHARCOAL_DARK)
    c.px(6, 5, CHARCOAL_DARK)
    c.save(OBJ, "m01_conf_clock1")


def recycling_bin():
    """bin12, 16x22: a slate paper-recycling bin, open top, sheets sticking out, a pale
    recycling triangle on the front."""
    w, h = 16, 22
    c = Canvas(w, h)
    # paper poking out of the top
    c.rect(3, 0, 7, 5, BOARD_WHITE)
    c.frame(3, 0, 7, 5, PAPER_LINE)
    c.rect(8, 2, 12, 6, WHITE_MID)
    c.px(9, 3, PAPER_LINE)
    c.px(11, 4, PAPER_LINE)
    c.px(6, 2, CORAL)
    # rim
    c.rect(0, 5, w - 1, 8, OUTLINE)
    c.rect(1, 6, w - 2, 7, SLATE_LIGHT)
    c.hline(2, w - 3, 7, (40, 40, 44))
    # body, slightly tapered
    for y in range(9, h - 1):
        inset = (y - 9) // 6
        c.hline(inset, w - 1 - inset, y, OUTLINE)
        c.hline(inset + 1, w - 2 - inset, y, SLATE)
        c.px(inset + 1, y, SLATE_LIGHT)
        c.px(w - 2 - inset, y, shade_rgb(SLATE, 0.8))
    c.hline(2, w - 3, h - 1, OUTLINE)
    # the recycling triangle
    for x, y in ((7, 12), (8, 12), (6, 13), (9, 13), (5, 14), (10, 14), (5, 15), (6, 15), (9, 15), (10, 15)):
        c.px(x, y, (190, 214, 206))
    c.px(7, 15, (190, 214, 206))
    c.save(OBJ, "bin12")


def side_table():
    """m01_conf_side_table1, 56x40: the refreshment cabinet. Rows 0-7 stand above the
    top (airpot, bottles); oak top 8-19; charcoal doors 20-37; a plinth."""
    w, h = 56, 40
    c = Canvas(w, h)
    t0, t1 = 8, 19
    c.hline(1, w - 2, t0, OUTLINE)
    vline(c, 0, t0 + 1, t1 + 1, OUTLINE)
    vline(c, w - 1, t0 + 1, t1 + 1, OUTLINE)
    oak_grain(c, 1, w - 2, t0 + 1, t1 - 1, seed=9)
    c.hline(1, w - 2, t0 + 1, OAK_LIGHT)
    c.hline(1, w - 2, t1, OAK_LIGHT)
    c.hline(1, w - 2, t1 + 1, OAK_DARK)
    c.hline(0, w - 1, t1 + 2, OUTLINE)
    # cabinet front: two doors, coral pulls
    c.rect(1, t1 + 3, w - 2, h - 3, CHARCOAL)
    vline(c, 0, t1 + 3, h - 3, OUTLINE)
    vline(c, w - 1, t1 + 3, h - 3, OUTLINE)
    vline(c, w // 2, t1 + 4, h - 4, CHARCOAL_DARK)
    c.hline(1, w - 2, t1 + 3, shade_rgb(CHARCOAL, 1.2))
    for px_ in (w // 2 - 3, w // 2 + 3):
        vline(c, px_, t1 + 7, t1 + 10, CORAL)
    c.rect(1, h - 2, w - 2, h - 1, CHARCOAL_DARK)
    c.hline(0, w - 1, h - 1, OUTLINE)
    # the airpot: a charcoal flask with a pump top, a drip on the top
    c.rect(4, 1, 11, 15, OUTLINE)
    c.rect(5, 2, 10, 14, STEEL)
    vline(c, 5, 3, 13, STEEL_LIGHT)
    c.rect(5, 1, 10, 3, CHARCOAL)
    c.rect(6, 0, 9, 0, OUTLINE)
    c.px(11, 5, OUTLINE)
    c.px(12, 5, OUTLINE)
    c.hline(5, 10, 9, CORAL)
    c.px(13, 16, COFFEE)
    # a stack of cups, one left out
    c.rect(15, 7, 19, 15, OUTLINE)
    c.rect(16, 8, 18, 14, WHITE)
    for y in (10, 12, 14):
        c.hline(16, 18, y, WHITE_SHADE)
    paper_cup(c, 21, 11)
    # the pastry plate: a white oval with croissants, one taken
    for y in range(10, 17):
        for x in range(26, 41):
            if ((x - 33) / 7.5) ** 2 + ((y - 13) / 3.6) ** 2 <= 1:
                c.px(x, y, WHITE_MID)
    for x in range(27, 40):
        c.px(x, 16, WHITE_SHADE)
    for bx in (28, 33):
        c.rect(bx, 12, bx + 4, 14, PASTRY)
        c.hline(bx + 1, bx + 3, 12, PASTRY_LIGHT)
        c.px(bx, 14, PASTRY_DARK)
        c.px(bx + 4, 14, PASTRY_DARK)
        c.px(bx + 2, 13, PASTRY_DARK)
    c.px(38, 13, PASTRY_DARK)                                # crumbs
    c.px(37, 15, PASTRY)
    # two water bottles
    for bx in (44, 49):
        c.rect(bx, 3, bx + 3, 15, GLASS_EDGE)
        c.rect(bx + 1, 4, bx + 2, 14, WATER)
        c.px(bx + 1, 4, WHITE)
        c.rect(bx + 1, 1, bx + 2, 2, TEAL if bx == 44 else CORAL)
        c.hline(bx, bx + 3, 9, WATER_DARK)
    c.save(OBJ, "m01_conf_side_table1")


RUG = (72, 108, 283, 226)


def conference_sheet():
    img = T.base_sheet()
    paint_rug(img, *RUG)
    return img


def main():
    conf_table()
    conf_screen()
    conf_whiteboard()
    wall_planner()
    wall_clock()
    recycling_bin()
    side_table()
    conference_sheet().save(T.OUT_DIR / "room_m01_conference.png")
    print("wrote room_m01_conference")


if __name__ == "__main__":
    main()
