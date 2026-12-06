#!/usr/bin/env python3
"""
Hand-drawn period props for the eh_lodge room dressing, round 1 fixes (cloakroom, vestry, sea steps).
No PixelLab (unavailable that round). Same palette and outline as make_lodge_props.py.

Redrawn in place (same name, same size, so the other lodge rooms keep their layout):
  lodge_gb_stand1 (14x26), lodge_gb_bench1 (60x31), lodge_gb_bellpull1 (8x40),
  lodge_gb_mooring1 (10x24), lodge_gb_crate1 (32x24)
  lodge_gb_rope1 is regenerated at 32x24 (was 22x12).
New:
  lodge_hook_board1 (84x14) numbered brass coat hooks     lodge_lost_property1 (56x34) LOST PROPERTY crate
  lodge_cable1 (30x10) black projector cable               lodge_codex_lectern1 (30x46) oak book lectern
  lodge_robing_chest1 (52x32) iron-bound chest             lodge_robe_row1 (52x40) three hooded robes on pegs
  lodge_sigil_banner1 (20x38) three waves over a sinking star        lodge_writing_desk1 (44x28) oak desk with a ledger
  lodge_log_terminal1 (26x20) brass-cased slim terminal    lodge_reader_panel1 (11x15) lit reader display
  lodge_tide_gauge1 (12x48) painted gauge post             lodge_sodden_robe1 (32x16) sea-green robe, decor
  lodge_rope_tail1 (16x14) rope from the post to the sea

Usage: python3 scripts/room_gen/make_lodge_dress_props.py   (then register_object.py the NEW names, once)
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_uni_props import Canvas, OBJ  # noqa: E402

OUT = (36, 26, 20)
OAK, OAK_D, OAK_L = (122, 82, 50), (84, 56, 34), (158, 112, 70)
BRASS, BRASS_D = (204, 168, 80), (140, 108, 46)
IRON, IRON_D = (88, 92, 98), (56, 58, 64)
ROBE, ROBE_D, ROBE_L = (46, 110, 98), (30, 78, 70), (74, 146, 130)
HEMP, HEMP_D = (196, 166, 104), (142, 112, 64)
PAPER = (226, 214, 180)


def save(c, name):
    c.img.save(OBJ / f"{name}.png")
    print("wrote", name, c.img.size)


def box(c, x0, y0, x1, y1, fill, edge=OUT, hi=None, lo=None):
    c.rect(x0, y0, x1, y1, edge)
    c.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill)
    if hi:
        c.hline(x0 + 1, x1 - 1, y0 + 1, hi)
    if lo:
        c.hline(x0 + 1, x1 - 1, y1 - 1, lo)


def stand():
    c = Canvas(14, 26)
    for x, top, col in ((3, 0, HEMP_D), (6, 2, (60, 80, 100)), (9, 1, OAK_L), (11, 4, (44, 44, 50))):
        c.rect(x, top, x, 14, col)
    c.rect(2, 0, 4, 0, OUT); c.rect(5, 2, 7, 2, (40, 60, 80))        # crook and furled umbrella tip
    box(c, 1, 12, 12, 22, IRON, hi=(130, 134, 140), lo=IRON_D)         # cast-iron body
    for x in (3, 6, 9):
        c.rect(x, 14, x, 20, IRON_D)                                   # rails
    c.hline(1, 12, 16, BRASS_D)
    box(c, 0, 22, 13, 25, IRON_D)                                      # drip tray
    c.hline(2, 11, 23, (92, 118, 122))                                 # a little water in it
    save(c, "lodge_gb_stand1")


def bench():
    c = Canvas(60, 31)
    # oak slatted seat seen from the front-above, iron end standards, a boot rack below
    box(c, 1, 3, 58, 7, OAK_L, hi=(184, 138, 90))                      # top slat edge
    for y in (8, 13):
        box(c, 1, y, 58, y + 3, OAK, hi=OAK_L, lo=OAK_D)
    c.hline(2, 57, 11, OAK_D)
    for x in (2, 54):
        c.rect(x, 3, x + 3, 28, OUT); c.rect(x + 1, 4, x + 2, 27, IRON); c.px(x + 1, 4, (130, 134, 140))
        c.rect(x - 1, 27, x + 4, 29, OUT); c.rect(x, 28, x + 3, 28, IRON_D)
    c.rect(6, 17, 53, 18, OUT)                                         # rack rail
    for x in range(8, 52, 5):
        c.rect(x, 18, x, 25, OAK_D)                                    # rack slats
        c.px(x, 19, OAK)
    c.rect(6, 25, 53, 26, OUT); c.hline(7, 52, 25, OAK)
    for x in (12, 20, 36):                                             # a boot or two on the rack
        c.rect(x, 22, x + 4, 24, (44, 32, 28)); c.hline(x, x + 4, 24, (20, 16, 14))
    save(c, "lodge_gb_bench1")


def pew():
    c = Canvas(61, 32)
    # seen from behind, facing north: the high back panel, a top rail with finials, the arm ends and the seat edge
    box(c, 1, 6, 59, 22, OAK, hi=OAK_L, lo=OAK_D)                      # back panel
    for x in range(6, 58, 10):                                         # panel mouldings
        c.rect(x, 9, x + 7, 19, OAK_D); c.rect(x + 1, 10, x + 6, 18, (100, 66, 40)); c.hline(x + 1, x + 6, 10, OAK_L)
    box(c, 0, 4, 60, 7, OAK_L, hi=(184, 138, 90), lo=OAK_D)             # top rail
    for x in (1, 57):                                                  # finials
        box(c, x, 0, x + 2, 5, OAK_L, hi=(190, 146, 98))
    box(c, 2, 22, 58, 25, OAK_D)                                       # seat rail underside
    for x in (3, 53):                                                  # bench ends reach the floor
        box(c, x, 22, x + 4, 30, OAK, hi=OAK_L, lo=OAK_D)
    c.hline(8, 52, 26, (60, 40, 28))                                   # shadow under the seat
    c.hline(6, 55, 29, OAK_D)                                          # kneeler shelf
    save(c, "lodge_pew1")


def bellpull():
    c = Canvas(8, 40)
    for y in range(0, 31):                                             # a twisted hemp rope from the ceiling
        c.px(3, y, HEMP if (y // 2) % 2 else HEMP_D); c.px(4, y, HEMP_D if (y // 2) % 2 else HEMP)
        c.px(2 if y % 4 < 2 else 5, y, OUT) if y % 4 == 0 else None
    c.rect(2, 0, 5, 1, IRON_D)                                         # the hole in the ceiling
    # the sally: a tufted wool grip, red white and blue
    for i, col in enumerate(((176, 40, 40), (236, 232, 224), (50, 80, 160))):
        y = 17 + i * 4
        c.rect(1, y, 6, y + 3, OUT); c.rect(2, y, 5, y + 3, col); c.px(2, y, tuple(min(255, v + 30) for v in col))
    c.rect(2, 29, 5, 30, OUT)
    for x in range(1, 7):                                              # the tuft below the grip
        c.rect(x, 31, x, 34 + x % 2 * 2, (176, 40, 40) if x % 2 else (206, 70, 60))
    save(c, "lodge_gb_bellpull1")


def mooring():
    """A squat dark iron bollard (mushroom-headed) with three turns of hemp rope wound round its neck."""
    c = Canvas(10, 24)
    IR, IRL, IRD = (52, 54, 60), (96, 100, 108), (34, 34, 40)
    c.rect(0, 22, 9, 23, OUT); c.rect(1, 22, 8, 22, IRD)                # a bolted base plate
    c.rect(1, 20, 8, 21, OUT); c.rect(2, 20, 7, 21, IR)                 # flared foot
    c.rect(2, 9, 7, 20, OUT); c.rect(3, 9, 6, 20, IR)                   # barrel
    c.rect(3, 10, 3, 19, IRL); c.rect(6, 10, 6, 19, IRD)                # lit and shaded edges
    for y in (10, 12, 14, 16):                                           # rope wound round the neck, twisted
        c.rect(1, y, 8, y + 1, OUT)
        for x in range(2, 8):
            c.px(x, y, HEMP if (x + y) % 2 else HEMP_D); c.px(x, y + 1, HEMP_D if (x + y) % 2 else HEMP)
    c.rect(0, 2, 9, 8, OUT)                                              # the domed head (wider than the barrel)
    c.rect(1, 3, 8, 8, IR); c.rect(2, 2, 7, 2, OUT); c.rect(2, 3, 7, 3, IRL)
    c.px(1, 4, IRL); c.px(2, 4, IRL); c.rect(7, 5, 8, 8, IRD)
    c.px(3, 20, (130, 76, 44)); c.px(6, 21, (130, 76, 44)); c.px(4, 8, (110, 70, 44))  # rust
    save(c, "lodge_gb_mooring1")


def crate():
    c = Canvas(32, 24)
    box(c, 0, 2, 31, 23, (150, 130, 96), hi=(184, 164, 124), lo=(104, 88, 62))
    for y in (8, 14):
        c.hline(1, 30, y, (96, 82, 58))
    for x in (4, 27):
        c.rect(x, 3, x + 1, 22, (110, 94, 66))
    c.rect(1, 15, 30, 22, (92, 100, 96))                               # sea-stained to the waterline
    c.hline(1, 30, 15, (70, 86, 84))
    for x in range(2, 30, 3):
        c.px(x, 16 + x % 3, (70, 86, 84))
    for hx in (9, 20):                                                 # rope handles
        c.rect(hx, 5, hx + 4, 7, OUT); c.rect(hx + 1, 6, hx + 3, 6, (56, 44, 30)); c.hline(hx, hx + 4, 8, HEMP); c.hline(hx, hx + 4, 9, HEMP_D)
    save(c, "lodge_gb_crate1")


def rope(w=32, h=24):
    c = Canvas(w, h)
    cx, cy = w // 2, h // 2 + 1
    import math
    for ring, (rx, ry) in enumerate(((15, 10), (11, 7), (7, 4))):       # three concentric coils of hemp
        for a in range(0, 360, 3):
            x = int(cx + rx * math.cos(math.radians(a)) + 0.5)
            y = int(cy + ry * math.sin(math.radians(a)) + 0.5)
            col = HEMP if (a // 12 + ring) % 2 else HEMP_D
            c.px(x, y, col); c.px(x, y + 1, HEMP_D)
            if rx > 7:
                c.px(x, y - 1, HEMP)
    for a in range(0, 360, 2):                                          # outline the outer ring
        x = int(cx + 16 * math.cos(math.radians(a)) + 0.5); y = int(cy + 11 * math.sin(math.radians(a)) + 0.5)
        if 0 <= y < h and c.p[x, y][3] == 0 if 0 <= x < w and 0 <= y < h else False:
            c.px(x, y, OUT)
    c.rect(cx - 2, cy - 1, cx + 2, cy + 1, (46, 40, 32))                # the dark eye
    c.rect(w - 9, h - 6, w - 2, h - 5, HEMP); c.rect(w - 3, h - 4, w - 1, h - 4, HEMP_D)   # the loose end
    save(c, "lodge_gb_rope1")


def rope_tail():
    """A thick twisted hemp rope from the post's cleat, over the lip and down into the sea (darker and wet at the end)."""
    c = Canvas(16, 14)
    pts = [(0, 2), (3, 2), (6, 3), (9, 5), (11, 8), (12, 11), (12, 13)]
    path = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0))
        for i in range(n):
            path.append((x0 + (x1 - x0) * i // n, y0 + (y1 - y0) * i // n))
    path.append(pts[-1])
    for i, (x, y) in enumerate(path):                                    # outline first (3 px thick body)
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                if abs(dx) + abs(dy) <= 2:
                    c.px(x + dx, y + dy, OUT)
    for i, (x, y) in enumerate(path):
        wet = y >= 10
        light, dark = ((112, 96, 62), (76, 64, 44)) if wet else (HEMP, HEMP_D)
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                if abs(dx) + abs(dy) <= 1 or (dx == dy == 0):
                    c.px(x + dx, y + dy, light if (i // 2 + dx + dy) % 2 == 0 else dark)   # a diagonal twist
    save(c, "lodge_rope_tail1")


def hook_board():
    """A rail of four numbered hooks (hooks hang from the plate row; the coats' pegs sit on the hooks)."""
    c = Canvas(84, 14)
    box(c, 0, 0, 83, 9, OAK, hi=OAK_L, lo=OAK_D)                        # the oak rail
    for i, x in enumerate((6, 28, 50, 72)):                             # four numbered hooks, 22 px apart
        c.rect(x - 1, 1, x + 6, 8, OUT); c.rect(x, 2, x + 5, 7, (222, 204, 150))          # a brass-edged number plate
        c.rect(x, 2, x + 5, 2, BRASS)
        for j, row in enumerate(DIG[i]):
            for k, ch in enumerate(row):
                if ch == "#":
                    c.px(x + 1 + k, 2 + j, (40, 30, 60)) if j < 5 else None
        c.rect(x + 2, 10, x + 3, 12, BRASS_D); c.rect(x + 2, 12, x + 5, 13, BRASS); c.px(x + 5, 11, BRASS)
    save(c, "lodge_hook_board1")


DIG = [[".#.", "##.", ".#.", ".#.", "###"], ["##.", "..#", ".#.", "#..", "###"],
       ["##.", "..#", ".#.", "..#", "##."], ["#.#", "#.#", "###", "..#", "..#"]]


def lost_property():
    c = Canvas(56, 34)
    box(c, 1, 12, 54, 33, (140, 112, 76), hi=(176, 146, 104), lo=(96, 74, 50))
    for y in (18, 25):
        c.hline(2, 53, y, (100, 78, 54))
    c.rect(1, 12, 3, 33, OAK_D); c.rect(52, 12, 54, 33, OAK_D)           # corner battens
    # spilling out of the top: a striped scarf, a glove, a bowler hat, a paper tag on string
    for x in range(8, 24):
        c.rect(x, 7 + (x % 3 == 0), x, 12, (176, 50, 50) if (x // 2) % 2 else (230, 224, 210)); c.px(x, 6, OUT)
    c.rect(24, 8, 28, 12, (170, 150, 120)); c.rect(25, 7, 27, 7, OUT); c.rect(25, 9, 27, 10, (130, 110, 84))
    c.rect(34, 3, 45, 12, (36, 36, 44)); c.rect(32, 10, 47, 12, (24, 24, 30)); c.hline(35, 44, 3, (72, 72, 84))  # bowler
    c.rect(36, 6, 43, 6, (60, 60, 72))
    c.rect(49, 9, 50, 14, OUT); c.rect(49, 14, 52, 17, OUT); c.rect(50, 15, 51, 16, PAPER)   # paper tag on string
    c.rect(8, 15, 47, 29, (212, 196, 150)); c.rect(7, 14, 48, 14, OUT); c.rect(7, 30, 48, 30, OUT)
    c.rect(7, 14, 7, 30, OUT); c.rect(48, 14, 48, 30, OUT)
    c.text_centred(8, 47, 17, "LOST", (60, 40, 30)); c.text_centred(8, 47, 24, "PROPERTY"[:8], (60, 40, 30))
    save(c, "lodge_lost_property1")


def cable():
    c = Canvas(30, 10)
    pts = [(1, 2), (6, 5), (12, 7), (18, 6), (23, 4), (28, 6)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i // n; y = y0 + (y1 - y0) * i // n
            c.px(x, y + 1, (14, 14, 18)); c.px(x, y, (52, 52, 60))
    c.rect(0, 1, 2, 3, (30, 30, 36)); c.rect(0, 1, 1, 2, (150, 150, 156))     # a plug
    c.rect(27, 5, 29, 8, (30, 30, 36))
    save(c, "lodge_cable1")


def lectern():
    c = Canvas(30, 46)
    # carved oak reading lectern: sloped desk with an open book, turned post, stepped base
    c.rect(1, 6, 28, 8, OUT)
    box(c, 3, 8, 26, 22, OAK, hi=OAK_L, lo=OAK_D)                       # the desk front
    c.rect(4, 3, 25, 7, OUT)                                            # the sloped top, seen from above
    c.rect(5, 4, 24, 7, OAK_L)
    c.rect(6, 1, 14, 7, OUT); c.rect(7, 2, 14, 7, PAPER); c.rect(15, 1, 23, 7, OUT); c.rect(15, 2, 22, 7, (214, 200, 164))
    c.rect(14, 1, 15, 7, OUT)                                           # the gutter
    for y in (3, 5):
        c.hline(8, 13, y, (140, 120, 90)); c.hline(16, 21, y, (140, 120, 90))
    c.rect(18, 6, 18, 12, (50, 130, 90)); c.px(18, 13, (50, 130, 90))   # the green ribbon
    c.rect(2, 7, 4, 8, BRASS); c.rect(25, 7, 27, 8, BRASS)              # brass strap ends
    for x, y in ((10, 12), (14, 12), (18, 12)):                         # carved wave motif
        c.px(x, y, OAK_D); c.px(x + 1, y + 1, OAK_D); c.px(x + 2, y, OAK_D)
    c.rect(11, 22, 18, 34, OUT); c.rect(12, 22, 17, 34, OAK); c.rect(12, 22, 13, 34, OAK_L)   # the turned post
    for y in (25, 29):
        c.rect(10, y, 19, y + 1, OAK_D)
    box(c, 6, 34, 23, 39, OAK, hi=OAK_L, lo=OAK_D)
    box(c, 3, 39, 26, 45, OAK_D, hi=OAK)
    save(c, "lodge_codex_lectern1")


def robing_chest():
    c = Canvas(52, 32)
    # a low iron-bound chest, front view: domed lid (a robe's green edge showing), body, brass lock plate
    c.rect(3, 3, 48, 12, OUT)
    for y in range(4, 12):
        inset = max(0, 3 - (y - 4)) if y < 7 else 0
        c.rect(4 + inset, y, 47 - inset, y, OAK_L if y < 6 else OAK)
    c.rect(12, 2, 22, 5, ROBE); c.hline(12, 22, 2, ROBE_L); c.rect(12, 5, 22, 5, ROBE_D)   # the robe edge in the lid
    c.rect(23, 3, 29, 6, HEMP)                                          # the rope belt trailing
    box(c, 2, 12, 49, 30, OAK, hi=OAK_L, lo=OAK_D)
    for x in (6, 16, 35, 44):                                           # iron bands
        c.rect(x, 3 if x in (6, 44) else 3, x + 2, 30, IRON_D); c.rect(x + 1, 4, x + 1, 30, IRON)
    c.hline(2, 49, 12, IRON_D)
    for y in (16, 21, 26):                                              # grain
        c.hline(9, 14, y, OAK_D); c.hline(38, 43, y, OAK_D); c.hline(19, 32, y + 1, OAK_D)
    box(c, 22, 13, 29, 21, BRASS, hi=(232, 204, 120), lo=BRASS_D)       # lock plate
    c.rect(25, 15, 26, 18, OUT)
    box(c, 0, 29, 51, 31, OAK_D)
    c.rect(0, 29, 1, 31, IRON_D); c.rect(50, 29, 51, 31, IRON_D)
    save(c, "lodge_robing_chest1")


def robe_row():
    c = Canvas(52, 40)
    box(c, 0, 0, 51, 3, OAK_D, hi=OAK)                                  # the rail
    for x in (2, 47):
        c.rect(x, 0, x + 2, 3, BRASS_D)                                  # carved tide-knot ends
    for i, x in enumerate((3, 19, 35)):
        c.rect(x + 6, 3, x + 8, 5, BRASS)                                # iron/brass peg
        # a hooded robe 14 wide, hem to y 39
        for y in range(5, 40):
            half = 4 if y < 12 else 5 + (y - 12) // 8
            x0, x1 = x + 7 - half - 1, x + 7 + half
            for xx in range(x0, x1 + 1):
                edge = xx in (x0, x1) or y == 39
                c.px(xx, y, OUT if edge else (ROBE_L if xx == x0 + 1 else (ROBE_D if (xx - x0) % 5 == 0 else ROBE)))
        c.rect(x + 4, 6, x + 9, 9, ROBE_D); c.rect(x + 5, 7, x + 8, 9, (14, 22, 22))   # the hood opening
        c.rect(x + 3, 19, x + 11, 19, HEMP); c.rect(x + 7, 20, x + 7, 25, HEMP)         # rope belt and its tail
        c.px(x + 7, 26, HEMP_D)
    save(c, "lodge_robe_row1")


def sigil_banner():
    """The Drowned Star: three wavy lines ON TOP, the star below, sinking and half under them."""
    c = Canvas(20, 38)
    c.rect(0, 0, 19, 1, BRASS_D); c.hline(0, 19, 0, BRASS)               # the pole
    for x in (0, 17):
        c.rect(x, 0, x + 2, 2, BRASS)
    box(c, 2, 2, 17, 33, (38, 74, 78), hi=(50, 96, 100))                 # sea-green cloth
    for y in range(3, 33, 3):
        c.px(2, y, (30, 60, 64)); c.px(17, y, (30, 60, 64))
    GOLD = (214, 184, 100)
    GOLD_D = (150, 124, 66)                                              # the part of the star under the water
    for y in (5, 9, 13):                                                 # three wavy lines at the top
        for x in range(4, 16):
            c.px(x, y + (1 if (x // 2) % 2 else 0), GOLD)
    pat = ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..#####..", ".###.###.", ".##...##."]
    for j, line in enumerate(pat):                                       # the star below, its top still showing and its foot drowned
        for i, ch in enumerate(line):
            if ch == "#":
                c.px(5 + i, 17 + j, GOLD if j < 5 else GOLD_D)
    for x in range(3, 17):                                               # a fourth ripple lapping over the star's upper points
        c.px(x, 19 + (1 if (x // 2) % 2 else 0), (38, 74, 78) if x % 2 else (60, 116, 120))
    for x in range(3, 17, 2):                                            # fringe
        c.rect(x, 34, x, 36, BRASS_D)
    save(c, "lodge_sigil_banner1")


def writing_desk():
    c = Canvas(44, 28)
    box(c, 0, 2, 43, 12, OAK_L, hi=(184, 138, 90), lo=OAK)               # top, from above
    c.rect(24, 4, 38, 10, (36, 60, 46)); c.rect(24, 4, 38, 4, OUT)       # a green leather inlay
    c.rect(26, 5, 31, 9, PAPER); c.rect(26, 5, 26, 9, OUT); c.hline(27, 31, 7, (120, 100, 80))   # open ledger
    c.rect(5, 4, 7, 7, OUT); c.rect(5, 5, 6, 6, (60, 70, 120))           # inkwell
    c.px(9, 5, (230, 230, 220)); c.px(10, 4, (230, 230, 220)); c.px(11, 3, (230, 230, 220))   # a quill
    box(c, 1, 12, 42, 16, OAK, lo=OAK_D)                                 # apron with drawer
    box(c, 17, 13, 26, 15, OAK_D); c.px(21, 14, BRASS); c.px(22, 14, BRASS)
    for x in (1, 38):                                                    # turned legs
        box(c, x, 16, x + 4, 27, OAK, hi=OAK_L, lo=OAK_D)
    save(c, "lodge_writing_desk1")


def log_terminal():
    c = Canvas(26, 20)
    box(c, 1, 1, 24, 12, BRASS_D, hi=BRASS)                              # brass case
    box(c, 3, 3, 22, 10, (14, 28, 22))
    for y in (4, 6, 8):
        c.hline(5, 14 + y % 5 * 2, y, (92, 214, 130))                    # green log text
    c.px(19, 9, (170, 255, 190))
    box(c, 8, 13, 17, 15, BRASS_D)                                       # neck
    box(c, 2, 15, 23, 19, IRON, hi=(130, 134, 140), lo=IRON_D)           # slim keyboard base
    for x in range(5, 21, 3):
        c.px(x, 17, (40, 42, 48))
    save(c, "lodge_log_terminal1")


def reader_panel():
    c = Canvas(11, 15)
    box(c, 0, 0, 10, 14, BRASS_D, hi=BRASS)
    c.rect(2, 2, 8, 6, (12, 30, 22)); c.hline(3, 7, 3, (96, 224, 140)); c.hline(3, 6, 5, (96, 224, 140))
    c.rect(3, 8, 7, 12, OUT); c.rect(4, 9, 6, 11, (200, 190, 170)); c.px(5, 10, (150, 140, 120))   # fingerprint pad
    c.px(1, 13, (96, 224, 140))
    save(c, "lodge_reader_panel1")


def tide_gauge():
    c = Canvas(12, 48)
    box(c, 3, 0, 8, 47, OAK, hi=OAK_L)                                   # a weathered post, half in the sea
    for y in range(4, 36, 4):
        c.hline(3, 7 if (y // 4) % 2 else 5, y, (236, 232, 216))        # painted depth marks
        if (y // 4) % 2:
            c.px(1, y, (236, 232, 216)); c.px(2, y, (236, 232, 216))
    c.rect(3, 6, 8, 7, (170, 50, 50))                                    # a red high-water band
    c.rect(2, 36, 9, 47, (22, 52, 62)); c.hline(1, 10, 36, (92, 150, 160))   # the waterline
    c.rect(2, 36, 9, 47, (24, 54, 64))
    c.hline(2, 9, 38, (60, 108, 120)); c.hline(3, 8, 44, (60, 108, 120))
    c.rect(3, 31, 8, 35, (40, 90, 60))                                   # weed at the tide mark
    save(c, "lodge_tide_gauge1")


def sodden_robe():
    """A soaked hooded robe slumped over the lower treads, seen from above: a rounded hood, a body full of dark wet
    folds, a sleeve trailing off to one side and a drip puddle spreading below it (32x16)."""
    c = Canvas(32, 16)
    W, WD, WL, WS = (34, 86, 80), (18, 52, 50), (52, 118, 108), (150, 206, 198)
    def blob(cx, cy, rx, ry, col):
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    c.px(x, y, col)
    def ring(cx, cy, rx, ry, fill):
        blob(cx, cy, rx + 1, ry + 1, OUT); blob(cx, cy, rx, ry, fill)
    PU, PUL = (26, 62, 74), (84, 140, 152)
    blob(15, 14, 13, 2, (30, 70, 80)); blob(15, 14, 9, 1, PU); c.hline(9, 18, 14, PUL)   # drip puddle (drawn first, under it)
    ring(20, 8, 9, 4, W)                                                  # the crumpled body
    ring(7, 7, 6, 4, W)                                                   # the shoulders, bunched
    ring(25, 4, 4, 3, WD)                                                 # the hood: a rounded cowl
    c.rect(24, 3, 27, 5, (8, 16, 18)); c.px(23, 4, (8, 16, 18))           # its dark opening
    c.hline(24, 27, 2, WL)
    ring(4, 11, 4, 2, W); c.hline(1, 6, 11, WD)                           # the trailing sleeve, flopped left over the stair
    folds = [(8, 6, 4), (12, 7, 5), (16, 6, 6), (20, 8, 5), (14, 10, 4), (10, 9, 3), (24, 9, 3)]
    for x, y, n in folds:                                                 # dark wet folds, slanting
        for i in range(n):
            c.px(x + i // 2, y + i, WD); c.px(x + 1 + i // 2, y + i, WD)
    for x, y in ((9, 4), (13, 5), (17, 4), (21, 6), (6, 5), (19, 9), (26, 7)):
        c.px(x, y, WS); c.px(x + 1, y, WL)                                # wet sheen on the ridges
    c.px(14, 12, PUL); c.px(15, 13, PUL); c.px(7, 13, PUL)               # drips falling to the puddle
    save(c, "lodge_sodden_robe1")


def main():
    stand(); bench(); pew(); bellpull(); mooring(); crate(); rope(); rope_tail(); hook_board(); lost_property()
    cable(); lectern(); robing_chest(); robe_row(); sigil_banner(); writing_desk(); log_terminal(); reader_panel()
    tide_gauge(); sodden_robe()


if __name__ == "__main__":
    main()
