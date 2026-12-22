#!/usr/bin/env python3
"""A9 bar, office and cloakroom props, all by script (0 generations).

  python3 tools/eh_art/make_bar_office_cloak_props.py [--out-dir <dir>]

Recoloured old catalogue sprites (same size and alpha, never resized): counter, back shelf, spirits rack, chairs,
dartboard, filing cabinet, bookcase, low cupboard, settle, peg board. Repainted tables (A8 repaint_table): the three
round bar tables, the secretary desk, the side table. Peg board: its four numbered tags are blanked. Drawn: the dim sea
painting (bar and office), the clean night window (moving rain is the windowRain effect), the three hanging cloaks (one
with its hood up: a closed cowl, no face), the boot rack. Square to the walls. Deterministic.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_vestry_library_shells import recolour_oak  # noqa: E402
from make_foyer_hall_props import repaint_table, darken, _noise  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
OBJ = os.path.join(ROOT, "public", "break_escape", "assets", "objects")
TBL = os.path.join(ROOT, "public", "break_escape", "assets", "tables")

# key: (source sprite, folder, size, how)
RECOLOURS = {
    "eh_lodge_serving_counter": ("lodge_gb_bar_counter1", OBJ, (112, 30), 0.85),
    "eh_lodge_back_shelf": ("lw_credenza1", OBJ, (64, 36), 0.85),
    "eh_lodge_spirits_rack": ("drinks_cabinet1", OBJ, (44, 46), 0.8),
    "eh_lodge_snug_chair_e": ("lw_chair_e1", OBJ, (17, 32), 0.8),
    "eh_lodge_snug_chair_w": ("lw_chair_w1", OBJ, (17, 32), 0.8),
    "eh_lodge_dartboard_old": ("uni_dartboard1", OBJ, (16, 16), 0.55),
    "eh_lodge_filing_cabinet_oak": ("filing_cabinet", OBJ, (27, 54), 0.8),
    "eh_lodge_bookcase_low": ("bookcase", OBJ, (43, 50), 0.8),
    "eh_lodge_low_cupboard": ("lw_credenza1", OBJ, (64, 36), 0.8),
    "eh_lodge_settle": ("lodge_gb_bench1", OBJ, (60, 31), 0.8),
    "eh_lodge_peg_board": ("lodge_hook_board1", OBJ, (84, 14), 0.75),
}
TABLES = {   # repaint_table
    "eh_lodge_round_table": ("cafe_table_round1", OBJ, (34, 31), 3),
    "eh_lodge_secretary_desk": ("lodge_gb_wide_table1", OBJ, (116, 40), 7),
    "eh_lodge_side_table": ("smalldesk2", TBL, (32, 41), 9),
}


def seat_oxblood(img):
    """Chair seats: the lighter, red-leaning pixels of the recoloured chair go to dark oxblood."""
    a = np.array(img).astype(int)
    lum = a[:, :, :3].sum(axis=2) // 3
    m = (a[:, :, 3] > 0) & (lum > 50)
    a[m, 0] = np.minimum(255, a[m, 0] + 22)
    a[m, 1] = np.maximum(0, a[m, 1] - 12)
    a[m, 2] = np.maximum(0, a[m, 2] - 12)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def make_sash_window():
    """40x40 night window: oak frame, clean black glass with a faint cold sheen and a faint diagonal reflection of the
    room, a cross of glazing bars, a stone sill. Square to the wall. The panes hold no rain: the windowRain
    atmosphere effect draws moving drops over them (systems/atmosphere/window-rain.js)."""
    w = h = 40
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    frame, lit, line = (74, 50, 32), (112, 80, 52), (14, 9, 6)
    for y in range(h):
        for x in range(w):
            px[x, y] = line + (255,)
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            px[x, y] = frame + (255,)
    for x in range(1, w - 1):
        px[x, 1] = lit + (255,)
    for y in range(1, h - 4):
        px[1, y] = lit + (255,)
    for y in range(36, 39):                                  # sill
        for x in range(0, w):
            px[x, y] = (96, 94, 92, 255) if y == 36 else (62, 60, 60, 255)
    for y in range(5, 34):
        for x in range(5, 35):
            n = _noise(x, y, 4)
            px[x, y] = (10 + max(0, n) // 3, 16 + max(0, n) // 2, 26 + max(0, n)) + (255,)
    for y in range(5, 34):                                  # faint room reflection: a 2-step dithered diagonal band
        for x in range(5, 35):
            d = (x - 5) + (33 - y)
            if 24 <= d <= 29 and (d in (26, 27) or (x + y) % 2 == 0):
                r, g, b, _ = px[x, y]
                px[x, y] = (r + 4, g + 5, b + 6, 255)
    for x in range(5, 35):                                  # glazing bars
        px[x, 19] = px[x, 20] = frame + (255,)
    for y in range(5, 34):
        px[19, y] = px[20, y] = frame + (255,)
    return im


CLOAK = {"coal": ((22, 24, 28), (34, 38, 44), (12, 13, 16)),
         "green": ((24, 32, 28), (36, 48, 42), (13, 18, 16)),
         "brown": ((38, 28, 22), (54, 41, 32), (20, 15, 12))}


def make_hooded_cloak(base, lit, dark):
    """A9 fix 1 (Q2 a, E3): 16x36 cloak on a hook with its hood UP. The hood is a rounded cowl over the peg (rows 1-12),
    its front is an empty oval of near-black shadow: no face, eyes, nose or skin tone, just cloth lining. Below it the
    shoulders slump and the cloth hangs a little limp (one side sags lower, a wavy hem), so it reads as a garment on a
    hook and not as a figure."""
    w, h = 16, 36
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    cx = 7.5
    for y in range(1, h):
        if y <= 12:                                           # rounded hood: a half-ellipse dome, widest at row 9
            t = (y - 1) / 8.0
            half = 7.2 * (1 - (1 - min(t, 1.0)) ** 2) ** 0.5 if y <= 9 else 7.2 - (y - 9) * 0.3
        elif y <= 15:                                         # shoulders slump out
            half = 6.4 + (y - 12) * 0.2
        else:
            half = 7.0 + min(1.0, (y - 15) / 14.0)
        for x in range(w):
            if abs(x - cx) < half:
                n = _noise(x, y, 7)
                c = base
                if x < cx - half + 2:
                    c = lit
                if y > 15 and (x - 3) % 5 == 0:
                    c = dark                                  # vertical folds
                px[x, y] = tuple(max(0, v + n // 4) for v in c) + (255,)
    for x in range(w):                                        # limp hem: the right side hangs shorter, wavy
        short = 3 if x > 10 else 0
        wave = 1 if x % 4 in (1, 2) else 0
        for y in range(h - 1 - short - wave, h):
            px[x, y] = (0, 0, 0, 0)
    for y in range(h):                                        # outline
        for x in range(w):
            if px[x, y][3] and (x in (0, w - 1) or not px[x - 1, y][3] or not px[x + 1, y][3]
                                or y == 1 or not px[x, y + 1 if y + 1 < h else y][3] or y == h - 1):
                px[x, y] = (8, 8, 10, 255)
    # the hollow: a tall oval of shadow, brown-black, with a dark lining rim, no features inside
    for y in range(3, 12):
        for x in range(w):
            dx, dy = (x - cx) / 3.3, (y - 7.2) / 4.4
            d = dx * dx + dy * dy
            if d <= 1.0 and px[x, y][3]:
                px[x, y] = (3, 3, 4, 255) if d < 0.62 else (11, 12, 10, 255)
    for x in range(4, 12):                                    # the rim where the hood edge folds over the shoulders
        if px[x, 13][3]:
            px[x, 13] = dark + (255,)
    for x in (6, 7, 8, 9):                                    # peg head showing above the hood
        px[x, 0] = (90, 90, 96, 255)
    return im


def make_cloak(kind, hood=False):
    """16x36 long hanging garment: a peg head at the top (iron), a narrow shoulder, cloth falling to the hem with two
    folds and a lit left edge. hood=True: a closed cowl bunched over the pegs, wider and deeper, a darker fold line and
    no opening, no face."""
    w, h = 16, 36
    base, lit, dark = CLOAK[kind]
    if hood:
        return make_hooded_cloak(base, lit, dark)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y in range(h):
        if hood and y < 9:
            half = 3 + y // 2 if y < 5 else 5 + (y - 5) // 4
        elif y < 3:
            half = 3 + y
        else:
            half = 5 + min(2, (y - 3) // 12)
        for x in range(8 - half, 8 + half):
            if 0 <= x < w:
                n = _noise(x, y, 7)
                c = base
                if x < 8 - half + 2:
                    c = lit
                if (x - 3) % 5 == 0 and y > 8:
                    c = dark
                px[x, y] = tuple(max(0, v + n // 4) for v in c) + (255,)
    for y in range(h):                                        # outline
        for x in range(w):
            if px[x, y][3] and (x in (0, w - 1) or not px[x - 1, y][3] or not px[x + 1, y][3] or y in (h - 1,)):
                px[x, y] = (8, 8, 10, 255)
    if hood:
        for x in range(4, 12):                                # a seam where the cowl folds, no opening
            px[x, 6] = dark + (255,)
    for x in (6, 7, 8, 9):                                    # peg head
        px[x, 0] = (90, 90, 96, 255)
        px[x, 1] = (60, 60, 66, 255)
    return im


def make_boot_rack():
    """40x14 low oak tray on the floor with three pairs of dark boots seen from above, toes to the wall."""
    w, h = 40, 14
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y in range(h):
        for x in range(w):
            edge = x in (0, w - 1) or y in (0, h - 1)
            px[x, y] = ((16, 11, 8) if edge else (58, 40, 28)) + (255,)
    for i in range(3):
        x0 = 4 + i * 12
        for dx, col in ((0, (26, 22, 20)), (5, (30, 25, 22))):
            for y in range(3, 12):
                for x in range(x0 + dx, x0 + dx + 4):
                    px[x, y] = col + (255,)
            for x in range(x0 + dx, x0 + dx + 4):
                px[x, 11] = (12, 10, 9, 255)
            px[x0 + dx, 3] = (58, 48, 40, 255)
    return im


def blank_tags(img):
    """Fix 2 minor 3: the old peg board carries four small tags, each with a dark digit 1-4. They read as cloakroom
    tickets or a code, so every tag is repainted blank. A tag is a run of columns with a light (luma > 80) pixel in rows
    3-7; its first column is clean (the digits sit inside a margin), so each row of the run is filled from that column."""
    a = np.array(img)
    lum = a[:, :, :3] @ np.array([0.299, 0.587, 0.114])
    light = ((lum[3:8, :] > 80) & (a[3:8, :, 3] > 0)).any(axis=0)
    x, w = 0, a.shape[1]
    while x < w:
        if not light[x]:
            x += 1
            continue
        x1 = x
        while x1 + 1 < w and light[x1 + 1]:
            x1 += 1
        for y in range(2, 8):
            a[y, x:x1 + 1, :3] = a[y, x, :3]
        x = x1 + 1
    return Image.fromarray(a, "RGBA")


PAINTING_W, PAINTING_H = 28, 34


def make_sea_painting():
    """Fix 2 minor 1: 28x34 dim oil painting for the bar and the office (the A8 portrait was near black and read as a
    dark screen). Same lit oak frame as the A8 portrait, and a canvas of a pale night sea: a hazy sky, a low moon with a
    halo, a horizon line, wave strokes and the moon's path on the water, a dark spit of land with one small hooded
    figure on it, no face. Square to the wall. Scripted from the A8 portrait recipe, original, no generation."""
    from make_foyer_hall_props import P
    im = Image.new("RGBA", (PAINTING_W, PAINTING_H), (0, 0, 0, 0))
    px = im.load()

    def box(x0, y0, x1, y1, col):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px[x, y] = col + (255,)
    box(0, 0, 27, 33, P["line"])
    box(1, 1, 26, 32, P["frame"])
    box(1, 1, 26, 2, P["lit"])
    box(1, 1, 2, 32, P["lit"])
    box(3, 3, 24, 30, P["inner"])
    mx, my = 17, 9                                              # the moon
    for y in range(4, 17):                                      # sky: a pale haze that deepens upwards
        for x in range(4, 24):
            t = (y - 4) / 12.0
            n = _noise(x, y, 11) // 4
            d = ((x - mx) ** 2 + (y - my) ** 2) ** 0.5
            glow = max(0.0, 1.0 - d / 7.0) * 46
            c = (34 + 34 * t + glow * 0.9, 46 + 36 * t + glow, 62 + 36 * t + glow * 0.9)
            px[x, y] = tuple(int(min(255, max(0, v + n))) for v in c) + (255,)
    for y in range(my - 2, my + 3):                             # the moon disc
        for x in range(mx - 2, mx + 3):
            if (x - mx) ** 2 + (y - my) ** 2 <= 5:
                px[x, y] = (214, 218, 200, 255)
    for x in range(4, 24):
        px[x, 16] = (118, 138, 150, 255)                        # horizon
    for y in range(17, 30):                                     # sea: pale near the horizon, darker below
        for x in range(4, 24):
            t = (y - 17) / 12.0
            n = _noise(x, y, 13) // 4
            c = (58 - 26 * t, 84 - 32 * t, 100 - 30 * t)
            px[x, y] = tuple(int(max(0, v + n)) for v in c) + (255,)
    for y in range(17, 30):                                     # wave strokes, longer towards the front
        ln = 2 + (y - 17) // 4
        for k in range(3):
            x0 = 4 + (y * 7 + k * 8 + (y % 3) * 2) % 17
            for x in range(x0, min(24, x0 + ln)):
                px[x, y] = (122, 150, 162, 255) if (y + k) % 2 == 0 else (88, 114, 128, 255)
    for y in range(17, 30):                                     # the moon's path on the water
        for x in (mx - 1, mx, mx + 1):
            if (y + x) % 2 == 0 or y < 21:
                px[x, y] = (196, 204, 190, 255) if abs(x - mx) == 0 else (150, 166, 168, 255)
    box(4, 25, 12, 29, (16, 20, 22))                            # a dark spit of land, bottom left
    box(4, 24, 9, 24, (16, 20, 22))
    box(7, 19, 9, 24, (8, 9, 11))                               # one small hooded figure standing on it
    box(8, 18, 8, 18, (8, 9, 11))
    return im


DESK_LUMA = 46                     # fix 2 minor 6: secretary desk mean luma (was ~37; tables 30-40 elsewhere)
COUNTER_FRONT_LUMA = 28            # fix 2 (M3): lifted from ~24
COUNTER_TOP_ROWS = (1, 17)         # rows of the 112x30 counter sprite that are the top surface (row 0 and 17 outline)


def lift_counter_top(img, seed=5):
    """A9 fix 1: repaint the counter's top band (rows 1-16) as warm, oiled oak, in the A8 table recipe: a lit back lip,
    planks along x with a seam every 7 rows, grain noise and a darker front edge. Same alpha, same size. The front
    (rows 17+) is untouched, so the top reads clearly brighter than the front."""
    a = np.array(img)
    y0, y1 = COUNTER_TOP_ROWS
    front = a[y1:, :, 3] > 0
    # fix 2 (M3): the front used to be scaled x0.7 (mean luma ~24, near black). It is lifted to FRONT_LUMA so the
    # counter reads as a counter; the top stays ~45 luma brighter, so the top/front step is still clear.
    cur = (a[y1:, :, :3][front].astype(float) @ np.array([0.299, 0.587, 0.114])).mean()
    a[y1:, :, :3][front] = np.clip(a[y1:, :, :3][front] * (COUNTER_FRONT_LUMA / cur), 0, 255).astype(np.uint8)
    for y in range(y0, y1):
        rel = y - y0
        for x in range(a.shape[1]):
            if not a[y, x, 3]:
                continue
            n = _noise(x, y, seed)
            if rel == 0:
                c = (128, 92, 60)                                   # lit back lip
            elif rel == 1:
                c = (110, 78, 50)
            elif y == y1 - 1:
                c = (70, 48, 31)                                    # shaded front edge
            else:
                seam = rel % 7 == 0
                grain = 4 if ((x // 9 + rel) % 5 == 0) else 0
                c = tuple(max(0, v - (14 if seam else 0) + grain + n // 2) for v in (71, 49, 31))     # fix 3: top mean ~56.7 (was 60.6 with (76,53,34)): Menon's clicker (stock usb_storage_swivel, luma 87.7, shared so not edited) then clears the 25 luma gate by 5+
            a[y, x, :3] = [int(min(255, max(0, v))) for v in c]
    return Image.fromarray(a, "RGBA")


def tuned(img, mean):
    """Scale RGB so the opaque mean luma is `mean` (tables 30-40)."""
    a = np.array(img).astype(float)
    m = a[:, :, 3] > 0
    cur = (a[m][:, :3] @ np.array([0.299, 0.587, 0.114])).mean()
    return darken(img, mean / cur) if cur else img


def build_all():
    out = {}
    for key, (src, folder, size, mul) in RECOLOURS.items():
        img = recolour_oak(os.path.join(folder, src + ".png"))
        assert img.size == size, (key, img.size)
        img = darken(img, mul)
        if key.startswith("eh_lodge_snug_chair"):
            img = seat_oxblood(img)
        if key in ("eh_lodge_serving_counter", "eh_lodge_back_shelf", "eh_lodge_low_cupboard", "eh_lodge_settle"):
            img = tuned(img, 34)
        if key == "eh_lodge_serving_counter":
            img = lift_counter_top(img)
        if key == "eh_lodge_peg_board":
            img = blank_tags(img)
        out[key] = img
    for key, (src, folder, size, seed) in TABLES.items():
        img = Image.open(os.path.join(folder, src + ".png")).convert("RGBA")
        assert img.size == size, (key, img.size)
        out[key] = repaint_table(recolour_oak(os.path.join(folder, src + ".png")), seed=seed)
        if key == "eh_lodge_secretary_desk":
            out[key] = tuned(out[key], DESK_LUMA)     # fix 2 minor 6: the desk read as near black beside the counter
    out["eh_lodge_sash_window"] = make_sash_window()
    out["eh_lodge_painting_sea"] = make_sea_painting()
    out["eh_lodge_hanging_cloak_a"] = make_cloak("coal")
    out["eh_lodge_hanging_cloak_b"] = make_cloak("brown")
    out["eh_lodge_hanging_cloak_hooded"] = make_cloak("green", hood=True)
    out["eh_lodge_boot_rack"] = make_boot_rack()
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=OBJ)
    a = ap.parse_args(argv)
    for key, img in build_all().items():
        path = os.path.join(a.out_dir, key + ".png")
        img.save(path)
        print("wrote", key, img.size)


if __name__ == "__main__":
    sys.exit(main())
