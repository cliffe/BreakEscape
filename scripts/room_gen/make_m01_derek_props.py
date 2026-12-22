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
Nothing is rescaled. Register the props with register_object.py (tile ids 793+).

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


def walnut_top(c, x0, x1, y0, y1, seed=1):
    """Walnut worktop rows y0..y1 with grain streaks."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            g = hashxy(x // 8, y * 3 + seed)
            c.px(x, y, WALNUT_DARK if g % 9 == 0 else WALNUT_LIGHT if g % 13 == 0 else WALNUT)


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
    w, h = 68, 36
    c = Canvas(w, h)
    c.hline(0, w - 1, 0, OUTLINE)
    c.hline(1, w - 2, 1, WALNUT_LIGHT)
    walnut_top(c, 1, w - 2, 2, 13)
    c.hline(1, w - 2, 14, WALNUT_DARK)                       # bevelled front edge
    c.hline(1, w - 2, 15, OUTLINE)
    vline(c, 0, 0, h - 1, OUTLINE)
    vline(c, w - 1, 0, h - 1, OUTLINE)
    # front: one charcoal modesty panel across, a coral inlay under the top
    c.rect(1, 16, w - 2, h - 3, CHARCOAL)
    c.hline(1, w - 2, 16, CHARCOAL_DARK)
    c.hline(2, w - 3, 18, CORAL_DARK)
    for x in range(2, w - 2, 6):                             # faint vertical grain
        vline(c, x, 20, h - 4, shade_rgb(CHARCOAL, 0.92))
    # drawer pedestal on the right: walnut fronts, steel pulls
    px0 = w - 22
    c.rect(px0, 20, w - 3, h - 4, OUTLINE)
    c.rect(px0 + 1, 21, w - 4, h - 5, WALNUT_DARK)
    for y in (27,):
        c.hline(px0 + 1, w - 4, y, OUTLINE)
    for y in (23, 30):
        c.hline(px0 + 7, px0 + 12, y, STEEL_LIGHT)
        c.hline(px0 + 7, px0 + 12, y + 1, STEEL)
    # plinth, set back
    c.hline(2, w - 3, h - 2, CHARCOAL_DARK)
    c.hline(2, w - 3, h - 1, OUTLINE)
    c.save(OBJ, "m01_exec_desk1")


def credenza():
    w, h = 56, 26
    c = Canvas(w, h)
    c.hline(0, w - 1, 0, OUTLINE)
    c.hline(1, w - 2, 1, WALNUT_LIGHT)
    walnut_top(c, 1, w - 2, 2, 6, seed=5)
    c.hline(1, w - 2, 7, WALNUT_DARK)
    c.hline(0, w - 1, 8, OUTLINE)
    vline(c, 0, 0, h - 4, OUTLINE)
    vline(c, w - 1, 0, h - 4, OUTLINE)
    c.rect(1, 9, w - 2, h - 5, CHARCOAL)
    # three doors with steel pulls
    for i in range(3):
        x0 = 2 + i * 18
        c.frame(x0, 10, x0 + 16, h - 6, CHARCOAL_DARK)
        c.hline(x0 + 1, x0 + 15, 10, shade_rgb(CHARCOAL, 1.12))
        vline(c, x0 + 8, 13, 16, STEEL_LIGHT)
    c.hline(1, w - 2, h - 4, OUTLINE)
    # short legs
    for x in (3, w - 5):
        c.rect(x, h - 3, x + 1, h - 1, CHARCOAL_DARK)
    c.save(OBJ, "m01_credenza1")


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
    """29x60 like filing_cabinet_locked2: floor-standing, four drawers, keypad lock."""
    w, h = 29, 60
    c = Canvas(w, h)
    c.rect(0, 0, w - 1, h - 1, OUTLINE)
    c.rect(1, 1, w - 2, h - 3, GRAPHITE)
    c.hline(1, w - 2, 1, GRAPHITE_LIGHT)                      # top face catches the light
    c.hline(1, w - 2, 2, GRAPHITE_LIGHT)
    c.hline(1, w - 2, 3, GRAPHITE_DARK)
    vline(c, w - 2, 4, h - 3, GRAPHITE_DARK)
    # the lock strip down the right edge, a keypad at the top
    vline(c, w - 4, 13, h - 5, CHARCOAL_DARK)
    keypad(c, w - 10, 4)
    # four drawers with pulls and label slots
    tops = [13, 24, 35, 46]
    for i, y0 in enumerate(tops):
        y1 = y0 + 9
        c.frame(2, y0, w - 6, y1, GRAPHITE_DARK)
        c.hline(3, w - 7, y0 + 1, GRAPHITE_LIGHT)
        c.rect(9, y0 + 3, 15, y0 + 4, STEEL_LIGHT)            # pull
        c.hline(9, 15, y0 + 5, STEEL)
        c.rect(9, y0 + 7, 15, y0 + 7, WHITE_MID)              # label slot
    c.hline(1, w - 2, h - 2, CHARCOAL_DARK)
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
# same coordinates on the 320x320 sheet.
RUG = (40, 82, 121, 151)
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
                col = CORAL_DARK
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
    art_print()
    filing_cabinet()
    safe()
    derek_sheet().save(T.OUT_DIR / "room_m01_derek.png")
    print("wrote room_m01_derek")


if __name__ == "__main__":
    main()
