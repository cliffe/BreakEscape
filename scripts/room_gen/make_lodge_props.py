#!/usr/bin/env python3
"""
Grey-box props for the eh_lodge redress (room_lodge_* in room_gen/lodge_rooms.py), phase 0:
recolours of existing sprites plus a few tiny hand-drawn stand-ins. No PixelLab. A recolour
changes colours pixel for pixel (no rescaling), and each result is registered under its own
name (register_object.py). The lodge_gb_ prefix marks a grey-box placeholder that the phase-1
art replaces sprite for sprite (the real names, e.g. lodge_porter_desk1, stay free).

  lodge_gb_porter_desk1   reception_counter1, black and cyan recoloured to oak and brass
  lodge_gb_pew_row1       lecture_seat_row1, teal seats recoloured to oak and wine
  lodge_gb_cloth_table1   display_table1, cream top recoloured to a green baize cloth
  lodge_gb_coat_hooks1    m10_coat_hooks1, yellow vest recoloured to a brown coat
  lodge_gb_robe_hooks1    m10_coat_hooks1, yellow vest recoloured to a dark sea-green robe
  lodge_gb_sea_door1      m10_service_door1, steel recoloured to iron-bound oak
  lodge_gb_raffle_table1  hand-composed 96 x 68 baize table (the five raffle cards in two rows)
  lodge_gb_long_table1    hand-composed 100 x 40 baize table (the foyer's 'left for members' table)
  lodge_gb_wide_table1    hand-composed 116 x 40 baize table (the hall's AV table)
  lodge_gb_bench1         hce_bench1, black seat and chrome recoloured to oak and iron (terrace bench)
  lodge_gb_pedestal1      bedside_cabinet_slim1, white recoloured to oak (office drawer pedestal)
  lodge_gb_font1          hand-drawn low wide stone basin of green water (<= 32 px tall, G3)
  lodge_gb_longcase1      hand-drawn longcase clock (the hall's tide clock stand-in)
  lodge_gb_bar_counter1   hand-drawn 112 x 30 oak bar counter with a brass rail
  usb1                    usb_storage_swivel copied under a 'usb' base-type name (slot for the usb lever item)
  clipboard1              clipboard_chart1 copied under a 'clipboard' base-type name (slot)
  lodge_gb_stand1         hand-drawn stick/umbrella stand (foyer and cloakroom)
  lodge_gb_rope1          hand-drawn rope coil (terrace)
  T0 dressing (python3 make_lodge_props.py --t0): lodge_gb_cask1 (aes_drum1 as a tarred cask), lodge_gb_mooring1 (aes_bollard1
    as an iron post), lodge_gb_crate1 (m09_crate_alpha1 without the stencil), hand-drawn lodge_gb_umbrella1, _cane1, _pot1
    (lobster pot), _tidepost1, _bellpull1

Usage: python3 scripts/room_gen/make_lodge_props.py
       python3 scripts/room_gen/register_object.py lodge_gb_porter_desk1 ...   (once)
"""

import colorsys
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_uni_props import Canvas  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OBJ = ROOT / "public/break_escape/assets/objects"


def recolour(src, dst, rule):
    """rule(h, s, v, r, g, b) -> (r, g, b) or None to keep the pixel."""
    im = Image.open(OBJ / f"{src}.png").convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            out = rule(h * 360, s, v, r, g, b)
            if out:
                px[x, y] = (*out, a)
    im.save(OBJ / f"{dst}.png")
    print("wrote", dst, im.size)


def hsv(h, s, v):
    r, g, b = colorsys.hsv_to_rgb((h % 360) / 360, max(0, min(1, s)), max(0, min(1, v)))
    return int(r * 255), int(g * 255), int(b * 255)


def porter_desk(h, s, v, r, g, b):
    if 160 < h < 215 and s > 0.35:               # the cyan strip: brass
        return hsv(42, 0.55, 0.45 + v * 0.55)
    if s < 0.25 and v < 0.35:                    # black body: dark oak
        return hsv(26, 0.60, 0.22 + v * 0.7)
    if s < 0.25 and v >= 0.35:                   # grey fittings: warm oak top
        return hsv(30, 0.50, 0.40 + v * 0.45)
    return None


def pews(h, s, v, r, g, b):
    if 150 < h < 220 and s > 0.2:                # teal seats and backs
        return hsv(18, 0.62, 0.30 + v * 0.55)
    return None


def baize(h, s, v, r, g, b):
    if 20 < h < 50 and s < 0.35 and v > 0.8:     # the cream top
        return hsv(150, 0.45, 0.35 + (v - 0.8) * 1.2)
    return None


def hooks(hue, sat, val_off, val_mul):
    def rule(h, s, v, r, g, b):
        if 40 < h < 75 and s > 0.4:              # the yellow vest
            return hsv(hue, sat, val_off + v * val_mul)
        return None
    return rule


def sea_door(h, s, v, r, g, b):
    if s < 0.3:                                  # grey steel: oak planks with iron bands
        return hsv(28, 0.55, 0.22 + v * 0.55)
    return None


def baize_table(name, w, h):
    """A baize-topped table, drawn at native size: cloth top, a dark oak edge, legs."""
    c = Canvas(w, h)
    cloth, cloth_l, cloth_d = (62, 128, 96), (80, 148, 112), (44, 100, 74)
    oak, oak_d, out = (126, 84, 50), (86, 56, 34), (36, 26, 20)
    top = h - 8
    c.rect(0, 0, w - 1, top, out)
    c.rect(1, 1, w - 2, top - 1, cloth)
    for y in range(2, top - 1, 4):
        for x in range(2 + (y // 4) % 2 * 2, w - 2, 4):
            c.px(x, y, cloth_l)
    c.rect(1, top - 3, w - 2, top - 1, cloth_d)
    c.rect(1, top + 1, w - 2, top + 3, oak)
    c.rect(1, top + 3, w - 2, top + 3, oak_d)
    for x in (2, w - 5):
        c.rect(x, top + 4, x + 2, h - 1, oak_d)
    c.img.save(OBJ / f"{name}.png")
    print("wrote", name, c.img.size)


def bench(h, s, v, r, g, b):
    if v < 0.5:                                  # the dark seat: oak planks
        return hsv(28, 0.58, 0.28 + v * 0.9)
    if s < 0.35:                                 # chrome legs: dark iron
        return hsv(210, 0.15, 0.20 + v * 0.35)
    return None


def pedestal(h, s, v, r, g, b):
    if s < 0.3 and v > 0.55:                     # white body: oak veneer
        return hsv(28, 0.50, 0.30 + v * 0.55)
    return None


def font_basin():
    """A low, wide stone basin of green sea water, 48 x 28 (G3: no taller than 32 px)."""
    w, h = 48, 28
    c = Canvas(w, h)
    stone, stone_d, stone_l = (132, 146, 142), (82, 96, 98), (170, 182, 176)
    water, water_l = (46, 128, 112), (96, 184, 160)
    out = (36, 48, 52)
    c.rect(2, 6, 45, 26, out)                    # rim and body outline
    c.rect(3, 7, 44, 24, stone)
    c.rect(3, 22, 44, 24, stone_d)               # shadowed front
    c.rect(3, 7, 44, 8, stone_l)                 # lit back rim
    c.rect(7, 10, 40, 19, out)                   # the basin
    c.rect(8, 11, 39, 18, water)
    for x in range(10, 38, 6):                   # wave glints
        c.hline(x, x + 2, 13, water_l)
        c.hline(x + 3, x + 5, 16, water_l)
    c.rect(0, 25, 47, 27, (0, 0, 0, 0))
    c.rect(4, 25, 43, 26, out)                   # plinth foot
    c.img.save(OBJ / "lodge_gb_font1.png")
    print("wrote lodge_gb_font1", c.img.size)


def longcase():
    """A longcase (grandfather) clock, 20 x 50: oak case, brass-edged dial, pendulum window."""
    w, h = 20, 50
    c = Canvas(w, h)
    out, oak, oak_d, oak_l, brass = (36, 24, 16), (120, 78, 46), (84, 54, 32), (150, 104, 62), (206, 170, 80)
    c.rect(5, 0, 14, 4, out)                    # hood crown
    c.rect(6, 1, 13, 4, oak_l)
    c.rect(3, 5, 16, 20, out)                   # hood
    c.rect(4, 6, 15, 19, oak)
    c.rect(6, 7, 13, 18, brass)                 # dial
    c.rect(7, 8, 12, 17, (236, 230, 208))
    for x, y in ((9, 9), (10, 9), (9, 16), (10, 16), (7, 12), (12, 12)):
        c.px(x, y, (40, 40, 40))
    c.rect(9, 12, 9, 12, (40, 40, 40)); c.rect(9, 11, 9, 12, (40, 40, 40)); c.rect(10, 12, 11, 12, (40, 40, 40))
    c.rect(5, 21, 14, 41, out)                  # trunk
    c.rect(6, 22, 13, 40, oak_d)
    c.rect(8, 24, 11, 36, (20, 16, 12))         # the pendulum window
    c.rect(9, 25, 10, 35, (60, 56, 40))
    c.rect(9, 33, 10, 35, brass)                # the bob
    c.rect(3, 42, 16, 49, out)                  # plinth
    c.rect(4, 43, 15, 48, oak)
    c.rect(4, 47, 15, 48, oak_d)
    c.img.save(OBJ / "lodge_gb_longcase1.png")
    print("wrote lodge_gb_longcase1", c.img.size)


def bar_counter():
    """The bar counter, 112 x 30: a polished oak top, a brass rail along the front edge,
    a panelled dark-oak front, a kick board."""
    w, h = 112, 30
    c = Canvas(w, h)
    out, top, top_l, front, front_d, brass = (34, 22, 14), (176, 124, 72), (200, 148, 90), (96, 60, 36), (68, 42, 26), (214, 176, 84)
    c.rect(0, 0, w - 1, 17, out)
    c.rect(1, 1, w - 2, 16, top)
    c.hline(2, w - 3, 2, top_l)
    c.hline(2, w - 3, 8, top_l)
    c.hline(1, w - 2, 15, brass)                  # the brass rail
    c.hline(1, w - 2, 16, (150, 118, 52))
    c.rect(0, 17, w - 1, h - 1, out)
    c.rect(1, 18, w - 2, h - 5, front)
    for x0 in range(4, w - 14, 18):                # raised panels
        c.rect(x0, 20, x0 + 13, h - 8, front_d)
        c.rect(x0 + 1, 21, x0 + 12, h - 9, (112, 72, 42))
    c.rect(1, h - 4, w - 2, h - 2, (50, 32, 20))
    c.img.save(OBJ / "lodge_gb_bar_counter1.png")
    print("wrote lodge_gb_bar_counter1", c.img.size)


def usb_alias():
    """usb1: the existing usb_storage_swivel under a name whose base type is 'usb' (a slot for
    the lodge's usb-typed lever item; rooms.js matches slots by base type)."""
    Image.open(OBJ / "usb_storage_swivel.png").save(OBJ / "usb1.png")
    print("wrote usb1")


def clipboard_alias():
    """clipboard1: clipboard_chart1 under a name whose base type is 'clipboard' (slot for the
    clipboard-typed lever item; rooms.js matches slots by base type)."""
    Image.open(OBJ / "clipboard_chart1.png").save(OBJ / "clipboard1.png")
    print("wrote clipboard1")


def stand():
    """A brass-banded oak stick and umbrella stand, 14 x 26."""
    w, h = 14, 26
    c = Canvas(w, h)
    out, oak, oak_d, brass = (40, 28, 20), (120, 80, 48), (84, 56, 34), (196, 160, 74)
    c.rect(2, 12, 11, 25, out)
    c.rect(3, 13, 10, 24, oak)
    c.rect(3, 22, 10, 24, oak_d)
    c.hline(3, 10, 15, brass)
    c.hline(3, 10, 21, brass)
    for x, top, col in ((4, 1, (150, 110, 60)), (7, 3, (70, 90, 110)), (9, 0, (110, 70, 40))):
        c.rect(x, top, x, 13, col)
    c.rect(6, 1, 8, 2, (50, 70, 90))
    c.img.save(OBJ / "lodge_gb_stand1.png")
    print("wrote lodge_gb_stand1", c.img.size)


def rope():
    """A coiled rope on the flags, 22 x 12."""
    w, h = 22, 12
    c = Canvas(w, h)
    out, rope1, rope2 = (50, 40, 28), (190, 160, 100), (150, 120, 70)
    for yy, (x0, x1) in enumerate(((6, 15), (3, 18), (1, 20), (1, 20), (1, 20), (3, 18), (6, 15))):
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or yy in (0, 6)
            c.px(x, 2 + yy, out if edge else (rope1 if (x + yy) % 3 else rope2))
    c.rect(8, 4, 13, 6, out)
    c.rect(9, 5, 12, 5, (110, 90, 60))
    c.img.save(OBJ / "lodge_gb_rope1.png")
    print("wrote lodge_gb_rope1", c.img.size)


# --- T0 dressing: quay, porch, cloakroom, sea steps (harbour props, the favour items) ---------

def cask(h, s, v, r, g, b):
    """aes_drum1 (a hazard drum) to a tarred oak cask: every coloured pixel to oak, the dark outline kept."""
    if s > 0.15 and v > 0.4:
        return hsv(27, 0.55, 0.24 + v * 0.42)
    if s < 0.2 and v > 0.5:                      # the white label and rim: iron hoop
        return hsv(210, 0.12, 0.28 + v * 0.3)
    return None


def mooring(h, s, v, r, g, b):
    """aes_bollard1 (yellow and black traffic bollard) to a dark iron mooring post."""
    if v > 0.35:
        return hsv(212, 0.14, 0.20 + v * 0.30)
    return None


def plain_crate():
    """m09_crate_alpha1 with the ALPHA stencil painted out: a plain slatted harbour crate."""
    im = Image.open(OBJ / "m09_crate_alpha1.png").convert("RGBA")
    px = im.load()
    for y in range(8, 17):                       # the stencil sits on a lighter panel: paint the letters in its colour
        for x in range(4, im.width - 4):
            r, g, b, a = px[x, y]
            if a and r < 60 and g < 60:
                px[x, y] = (196, 152, 100, 255)
    im.save(OBJ / "lodge_gb_crate1.png")
    print("wrote lodge_gb_crate1", im.size)


def umbrella():
    """A furled claret umbrella (bright, so it reads on the dark skirting) with a brass band and a crook handle, 10 x 30 (the Umbrella favour)."""
    w, h = 10, 30
    c = Canvas(w, h)
    out, cloth, cloth_l, brass = (40, 14, 16), (150, 36, 44), (212, 96, 96), (232, 196, 100)
    for y, (x0, x1) in enumerate(((4, 5), (3, 6), (3, 6), (2, 7), (2, 7), (2, 7), (2, 7), (3, 6), (3, 6), (4, 5))):
        for x in range(x0, x1 + 1):
            c.px(x, 2 + y, out if x in (x0, x1) else cloth)
    for y in range(3, 11):
        c.px(4, y, cloth_l)
    c.hline(3, 6, 12, brass)                     # the tie band
    c.rect(4, 13, 5, 23, (120, 80, 48))          # shaft
    c.px(4, 13, out); c.px(5, 13, out)
    for x, y in ((4, 24), (4, 25), (4, 26), (5, 27), (6, 27), (7, 26), (7, 25)):
        c.px(x, y, (84, 56, 34))                 # the crook
    c.px(6, 26, (120, 80, 48))
    c.img.save(OBJ / "lodge_gb_umbrella1.png")
    print("wrote lodge_gb_umbrella1", c.img.size)


def cane():
    """A walking cane lying flat, dark shaft and a brass head, 34 x 10 (the Cane favour)."""
    w, h = 34, 10
    c = Canvas(w, h)
    out, wood, wood_l, brass, brass_l = (30, 20, 14), (186, 140, 86), (224, 186, 124), (196, 160, 74), (240, 214, 120)
    c.rect(8, 5, 32, 7, out)
    c.rect(9, 6, 31, 6, wood)
    c.hline(10, 28, 6, wood_l)
    c.rect(32, 5, 33, 7, (70, 70, 74))           # the ferrule
    c.rect(1, 2, 9, 7, out)                      # the brass head
    c.rect(2, 3, 8, 6, brass)
    c.hline(3, 7, 3, brass_l)
    c.rect(1, 0, 4, 3, out); c.rect(2, 1, 3, 3, brass)
    c.hline(8, 10, 5, brass)                     # the collar
    c.img.save(OBJ / "lodge_gb_cane1.png")
    print("wrote lodge_gb_cane1", c.img.size)


def lobster_pot():
    """A wicker lobster pot, a half-barrel of slats with a funnel mouth and a rope loop, 26 x 18."""
    w, h = 26, 18
    c = Canvas(w, h)
    out, wick, wick_l, wick_d, rope = (44, 30, 20), (150, 112, 64), (184, 146, 90), (104, 74, 44), (200, 176, 120)
    rows = ((5, 20), (3, 22), (2, 23), (1, 24), (1, 24), (1, 24), (1, 24), (1, 24), (2, 23), (3, 22), (4, 21))
    for j, (x0, x1) in enumerate(rows):
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or j in (0, len(rows) - 1)
            c.px(x, 4 + j, out if edge else (wick_d if (x + j) % 4 == 0 else (wick_l if (x - j) % 5 == 0 else wick)))
    c.rect(10, 8, 15, 12, out)                   # the funnel mouth
    c.rect(11, 9, 14, 11, (22, 16, 12))
    c.hline(3, 22, 14, wick_d)                   # the lower hoop
    for x, y in ((9, 3), (8, 2), (9, 1), (12, 0), (15, 1), (16, 2), (16, 3)):
        c.px(x, y, rope)                         # the rope loop on top
    c.px(12, 1, rope); c.px(13, 0, rope); c.px(14, 0, rope)
    c.img.save(OBJ / "lodge_gb_pot1.png")
    print("wrote lodge_gb_pot1", c.img.size)


def dottle():
    """A little heap of knocked-out pipe ash and charred tobacco with a last ember, 12 x 7 (the Pipe dottle)."""
    w, h = 12, 7
    c = Canvas(w, h)
    out, ash, ash_l, char, ember = (30, 26, 24), (122, 116, 110), (170, 164, 156), (74, 50, 34), (230, 120, 50)
    rows = ((4, 7), (2, 9), (1, 10), (0, 11), (1, 10))
    for j, (x0, x1) in enumerate(rows):
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or j in (0, len(rows) - 1)
            c.px(x, 1 + j, out if edge else (ash_l if (x + j) % 3 == 0 else ash))
    for x, y in ((3, 4), (5, 3), (7, 4), (8, 3)):
        c.px(x, y, char)
    c.px(6, 3, ember)
    c.img.save(OBJ / "lodge_gb_dottle1.png")
    print("wrote lodge_gb_dottle1", c.img.size)


def tide_post():
    """The harbour tide post: a tall weathered post with a painted gauge (a bar every foot, a red
    mark at the high-water line) and a small lamp bracket, 14 x 48."""
    w, h = 14, 48
    c = Canvas(w, h)
    out, post, post_l, white, red = (30, 22, 16), (92, 66, 44), (128, 94, 62), (222, 220, 206), (190, 52, 46)
    c.rect(4, 2, 9, 47, out)
    c.rect(5, 3, 8, 46, post)
    c.rect(5, 3, 5, 46, post_l)
    for y in range(8, 44, 6):                    # the gauge: a white tick bar every six px, longer every other
        c.hline(2 if (y // 6) % 2 == 0 else 3, 11 if (y // 6) % 2 == 0 else 10, y, out)
        c.hline(3 if (y // 6) % 2 == 0 else 4, 10 if (y // 6) % 2 == 0 else 9, y + 1, white)
    c.hline(2, 11, 20, red); c.hline(2, 11, 21, red)   # the 21.13 high-water mark
    c.rect(3, 0, 10, 2, out)                     # the cap
    c.rect(4, 1, 9, 1, (150, 150, 140))
    c.rect(4, 44, 9, 47, (60, 70, 74))           # the weed-stained foot
    c.img.save(OBJ / "lodge_gb_tidepost1.png")
    print("wrote lodge_gb_tidepost1", c.img.size)


def bell_pull():
    """A bell-pull: a braided rope hanging down the door-jamb ending in a brass grip, 8 x 40."""
    w, h = 8, 40
    c = Canvas(w, h)
    out, rope1, rope2, brass, brass_l = (44, 34, 24), (200, 176, 120), (150, 124, 78), (196, 160, 74), (240, 214, 120)
    c.rect(1, 0, 6, 2, brass)
    c.hline(1, 6, 0, brass_l)
    for y in range(3, 30):
        c.px(3, y, out); c.px(4, y, out)
        c.px(3 if y % 2 else 4, y, rope1)
        c.px(4 if y % 2 else 3, y, rope2)
    c.rect(2, 30, 5, 37, out)                    # the grip
    c.rect(3, 31, 4, 36, brass)
    c.hline(3, 3, 32, brass_l)
    c.rect(2, 37, 5, 39, rope2)                  # the tassel
    c.hline(2, 5, 39, out)
    c.img.save(OBJ / "lodge_gb_bellpull1.png")
    print("wrote lodge_gb_bellpull1", c.img.size)


def hanging_garment(name, body, hood=False, trim=None):
    """A coat or a hooded robe hanging on a brass peg, 16 x 36: hanger, shoulders, sleeves down both
    sides, a dark opening line with three buttons (a robe: a cord and a hood), an A-line hem."""
    w, h = 16, 36
    c = Canvas(w, h)
    out = (26, 20, 20)
    dark = tuple(int(v * 0.68) for v in body)
    light = tuple(min(255, int(v * 1.25)) for v in body)
    brass = (196, 160, 74)
    c.rect(7, 0, 8, 1, brass)
    c.px(6, 2, brass); c.px(9, 2, brass)
    for y in range(3, 35):
        half = 4 if y < 5 else (5 if y < 9 else 5 + (y - 9) // 9)
        x0, x1 = 8 - half - 1, 7 + half + 1
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or y in (3, 34)
            c.px(x, y, out if edge else body)
        if y > 6:                                    # the sleeves: a shade line each side
            c.px(x0 + 3, y, dark); c.px(x1 - 3, y, dark)
        c.px(x0 + 1, y, light) if y > 4 and y < 33 else None
        c.px(7, y, dark); c.px(8, y, dark)           # the opening
    if hood:
        for y, (x0, x1) in enumerate(((5, 10), (4, 11), (4, 11), (5, 10))):
            for x in range(x0, x1 + 1):
                c.px(x, 3 + y, out if x in (x0, x1) or y == 0 else dark)
        c.rect(7, 5, 8, 6, (16, 14, 14))             # the shadowed face opening
        for y in range(15, 18):                      # a rope cord at the waist
            c.rect(5, y, 10, y, trim or (196, 176, 120))
        c.px(8, 18, trim or (196, 176, 120)); c.px(8, 19, trim or (196, 176, 120))
    else:
        for y in (12, 18, 24):
            c.px(8, y, brass)
        c.hline(4, 6, 8, light)                      # a lapel
        c.hline(9, 11, 8, light)
    c.img.save(OBJ / f"{name}.png")
    print("wrote", name, c.img.size)


def garments():
    hanging_garment("lodge_gb_coat1", (110, 76, 48))
    hanging_garment("lodge_gb_coat2", (46, 62, 100))
    hanging_garment("lodge_gb_coat3", (96, 102, 90))
    hanging_garment("lodge_gb_robe1", (46, 110, 98), hood=True)


def t0_props():
    recolour("aes_drum1", "lodge_gb_cask1", cask)
    recolour("aes_bollard1", "lodge_gb_mooring1", mooring)
    plain_crate()
    umbrella()
    cane()
    lobster_pot()
    dottle()
    tide_post()
    bell_pull()
    garments()


def main():
    recolour("reception_counter1", "lodge_gb_porter_desk1", porter_desk)
    recolour("lecture_seat_row1", "lodge_gb_pew_row1", pews)
    recolour("display_table1", "lodge_gb_cloth_table1", baize)
    recolour("m10_coat_hooks1", "lodge_gb_coat_hooks1", hooks(24, 0.55, 0.15, 0.6))
    recolour("m10_coat_hooks1", "lodge_gb_robe_hooks1", hooks(165, 0.5, 0.10, 0.5))
    recolour("m10_service_door1", "lodge_gb_sea_door1", sea_door)
    recolour("hce_bench1", "lodge_gb_bench1", bench)
    recolour("bedside_cabinet_slim1", "lodge_gb_pedestal1", pedestal)
    baize_table("lodge_gb_raffle_table1", 96, 68)
    baize_table("lodge_gb_long_table1", 100, 40)
    baize_table("lodge_gb_wide_table1", 116, 40)
    bar_counter()
    usb_alias()
    clipboard_alias()
    font_basin()
    longcase()
    stand()
    rope()


if __name__ == "__main__":
    if "--t0" in sys.argv:
        t0_props()
    else:
        main()
