#!/usr/bin/env python3
"""Placeholder icons for the deduction icon board (ICON_BOARD_PLAN.md section 4, packet A2).

Draws all 63 icons at 32x32, transparent, 1 px dark outline, one 16-colour palette, no antialiasing.
Each icon is a distinct silhouette (shape) in a colour with a two-letter monogram, so the board is
playable by name before the final art (A3) replaces the same file names.

Usage: python3 tools/make_deduction_icons.py [outdir]
Default outdir: public/break_escape/assets/icons/deduction
"""
import os
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'break_escape', 'assets', 'icons', 'deduction')

PAL = {
    'ink': (24, 20, 37), 'white': (240, 240, 232), 'grey': (140, 143, 174), 'dgrey': (74, 84, 98),
    'red': (224, 60, 60), 'dred': (140, 32, 48), 'orange': (240, 140, 40), 'yellow': (250, 214, 72),
    'lime': (140, 210, 70), 'green': (38, 148, 80), 'teal': (40, 170, 170), 'cyan': (110, 214, 240),
    'blue': (48, 96, 210), 'navy': (40, 44, 110), 'purple': (140, 80, 190), 'pink': (240, 130, 170),
}
INK = PAL['ink']

# 3x5 pixel font
F = {
 'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011', 'D': '110101101101110',
 'E': '111100110100111', 'F': '111100110100100', 'G': '011100101101011', 'H': '101101111101101',
 'I': '111010010010111', 'J': '001001001101010', 'K': '101101110101101', 'L': '100100100100111',
 'M': '101111111101101', 'N': '110101101101101', 'O': '010101101101010', 'P': '110101110100100',
 'Q': '010101101110011', 'R': '110101110101101', 'S': '011100010001110', 'T': '111010010010010',
 'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101',
 'Y': '101101010010010', 'Z': '111001010100111', '?': '110001010000010', '+': '000010111010000',
 'N1': '', '1': '010110010010111', '0': '010101101101010',
}


def new():
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def text(d, s, x, y, col, shadow=True):
    for ch in s:
        g = F.get(ch.upper())
        if g:
            for i, b in enumerate(g):
                if b == '1':
                    px, py = x + i % 3, y + i // 3
                    d.point((px, py), fill=col)
        x += 4


def textw(s):
    return len(s) * 4 - 1


def outline(im):
    """Add a 1 px ink outline round every opaque pixel (4-neighbour), drawn under the art."""
    src = im.load()
    out = im.copy()
    o = out.load()
    for y in range(32):
        for x in range(32):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < 32 and 0 <= ny < 32 and src[nx, ny][3] and src[nx, ny] != INK + (255,):
                        o[x, y] = INK + (255,)
                        break
    return out


# shapes: each draws in the box x 4..27, y 3..22 (letters go under at y 24..28)
def sh_circle(d, c):
    d.ellipse((7, 3, 24, 20), fill=c)
def sh_square(d, c):
    d.rectangle((6, 4, 25, 21), fill=c)
def sh_diamond(d, c):
    d.polygon([(15, 2), (26, 12), (15, 22), (5, 12)], fill=c)
def sh_tri(d, c):
    d.polygon([(15, 3), (27, 21), (4, 21)], fill=c)
def sh_tri_down(d, c):
    d.polygon([(4, 3), (27, 3), (15, 21)], fill=c)
def sh_house(d, c):
    d.polygon([(15, 2), (27, 11), (4, 11)], fill=c); d.rectangle((7, 11, 24, 21), fill=c)
def sh_hex(d, c):
    d.polygon([(10, 3), (21, 3), (27, 12), (21, 21), (10, 21), (4, 12)], fill=c)
def sh_cross(d, c):
    d.rectangle((12, 2, 19, 22), fill=c); d.rectangle((5, 8, 26, 15), fill=c)
def sh_tall(d, c):
    d.rectangle((10, 2, 21, 22), fill=c)
def sh_wide(d, c):
    d.rectangle((3, 7, 28, 18), fill=c)
def sh_arch(d, c):
    d.ellipse((7, 2, 24, 16), fill=c); d.rectangle((7, 9, 24, 22), fill=c)
def sh_pent(d, c):
    d.polygon([(15, 2), (27, 10), (22, 22), (9, 22), (4, 10)], fill=c)
def sh_star(d, c):
    d.polygon([(15, 1), (18, 9), (27, 9), (20, 14), (23, 22), (15, 17), (8, 22), (11, 14), (4, 9), (12, 9)], fill=c)
def sh_ring(d, c):
    d.ellipse((6, 3, 25, 21), fill=c); d.ellipse((11, 8, 20, 16), fill=(0, 0, 0, 0))
def sh_crescent(d, c):
    d.ellipse((6, 2, 25, 21), fill=c); d.ellipse((12, 0, 30, 18), fill=(0, 0, 0, 0))
def sh_sun(d, c):
    d.ellipse((9, 5, 22, 18), fill=c)
    for a, b in ((15, 1), (15, 22), (4, 11), (27, 11), (7, 3), (24, 3), (7, 20), (24, 20)):
        d.rectangle((a - 1, b - 1, a + 1, b + 1), fill=c)
def sh_key(d, c):
    d.ellipse((3, 5, 14, 16), fill=c); d.ellipse((6, 8, 11, 13), fill=(0, 0, 0, 0))
    d.rectangle((13, 9, 28, 12), fill=c); d.rectangle((23, 12, 25, 17), fill=c); d.rectangle((27, 12, 28, 15), fill=c)
def sh_keyring(d, c):
    d.ellipse((8, 2, 24, 18), fill=c); d.ellipse((12, 6, 20, 14), fill=(0, 0, 0, 0))
    d.rectangle((5, 16, 8, 22), fill=c); d.rectangle((14, 17, 17, 22), fill=c); d.rectangle((23, 16, 26, 22), fill=c)
def sh_keyhook(d, c):
    d.rectangle((3, 2, 28, 5), fill=PAL['dgrey']); d.rectangle((14, 5, 17, 9), fill=PAL['grey'])
    d.ellipse((10, 9, 21, 20), fill=c); d.ellipse((13, 12, 18, 17), fill=(0, 0, 0, 0))
def sh_fin(d, c):
    d.rectangle((8, 8, 24, 21), fill=c); d.polygon([(15, 0), (24, 8), (8, 8)], fill=c); d.polygon([(8, 8), (2, 3), (11, 8)], fill=c)
def sh_door(d, c):
    d.rectangle((8, 2, 23, 22), fill=c); d.rectangle((19, 11, 21, 13), fill=PAL['yellow'])
def sh_doorbell(d, c):
    sh_door(d, c); d.ellipse((12, 5, 18, 11), fill=PAL['yellow'])
def sh_chair(d, c):
    d.rectangle((9, 2, 12, 22), fill=c); d.rectangle((9, 12, 24, 15), fill=c); d.rectangle((21, 15, 24, 22), fill=c)
def sh_eye(d, c):
    d.ellipse((2, 5, 29, 19), fill=PAL['white']); d.ellipse((11, 6, 20, 18), fill=c)
def sh_keypad(d, c):
    d.rectangle((6, 1, 25, 22), fill=c)
    for i in range(3):
        for j in range(4):
            d.rectangle((9 + i * 6, 4 + j * 5, 11 + i * 6, 6 + j * 5), fill=PAL['white'])
def sh_book(d, c):
    d.rectangle((5, 3, 26, 21), fill=c); d.rectangle((14, 3, 17, 21), fill=PAL['white'])
def sh_page(d, c):
    d.polygon([(8, 2), (22, 2), (25, 6), (23, 10), (26, 14), (22, 22), (8, 22)], fill=c)
def sh_laptop(d, c):
    d.rectangle((5, 4, 26, 16), fill=c); d.rectangle((2, 17, 29, 20), fill=PAL['grey'])
def sh_phone(d, c):
    d.rectangle((10, 1, 21, 23), fill=c); d.rectangle((12, 3, 19, 17), fill=PAL['cyan'])
def sh_env(d, c):
    d.rectangle((3, 5, 28, 19), fill=c); d.line((3, 5, 15, 13), fill=INK); d.line((28, 5, 16, 13), fill=INK)
def sh_usb(d, c):
    d.rectangle((9, 2, 22, 9), fill=PAL['grey']); d.rectangle((11, 9, 20, 22), fill=c)
def sh_flask(d, c):
    d.rectangle((12, 1, 19, 8), fill=c); d.polygon([(12, 8), (19, 8), (27, 22), (4, 22)], fill=c)
def sh_coin(d, c):
    d.ellipse((4, 2, 27, 22), fill=c); d.ellipse((8, 6, 23, 18), outline=INK)
def sh_brief(d, c):
    d.rectangle((3, 7, 28, 21), fill=c); d.rectangle((11, 3, 20, 7), fill=c); d.rectangle((11, 4, 20, 5), fill=(0, 0, 0, 0)); d.rectangle((14, 12, 17, 15), fill=PAL['yellow'])
def sh_scroll(d, c):
    d.rectangle((6, 3, 25, 21), fill=c); d.ellipse((3, 1, 10, 6), fill=PAL['white']); d.ellipse((21, 18, 28, 23), fill=PAL['white'])
def sh_stairs(d, c):
    for i in range(5):
        d.rectangle((3 + i * 5, 18 - i * 4, 27, 21), fill=c)
def sh_shelf(d, c):
    d.rectangle((3, 3, 28, 6), fill=c); d.rectangle((3, 11, 28, 14), fill=c); d.rectangle((3, 19, 28, 22), fill=c); d.rectangle((3, 3, 5, 22), fill=c); d.rectangle((26, 3, 28, 22), fill=c)
def sh_desk(d, c):
    d.rectangle((2, 7, 29, 11), fill=c); d.rectangle((4, 11, 7, 22), fill=c); d.rectangle((24, 11, 27, 22), fill=c)
def sh_corridor(d, c):
    d.polygon([(2, 22), (11, 4), (20, 4), (29, 22)], fill=c); d.rectangle((13, 6, 18, 9), fill=PAL['white'])
def sh_terrace(d, c):
    d.rectangle((2, 12, 29, 22), fill=c); d.rectangle((2, 8, 5, 12), fill=c); d.rectangle((26, 8, 29, 12), fill=c); d.rectangle((14, 8, 17, 12), fill=c)
def sh_weir(d, c):
    d.rectangle((2, 3, 29, 9), fill=PAL['cyan']); d.polygon([(2, 9), (29, 9), (29, 22), (18, 22)], fill=c)
def sh_station(d, c):
    d.rectangle((3, 5, 28, 20), fill=c); d.rectangle((3, 3, 28, 5), fill=PAL['dgrey']); d.rectangle((6, 9, 11, 14), fill=PAL['white']); d.rectangle((20, 9, 25, 14), fill=PAL['white'])
def sh_wave(d, c):
    for i in range(3):
        d.arc((2 + i * 9 - 3, 4, 11 + i * 9, 18), 180, 360, fill=c, width=4)
    d.rectangle((2, 15, 29, 21), fill=c)
def sh_hand(d, c):
    d.rectangle((8, 9, 23, 22), fill=c)
    for i in range(4):
        d.rectangle((8 + i * 4, 2 + (i % 2) * 2, 10 + i * 4, 10), fill=c)
def sh_lantern(d, c):
    d.rectangle((13, 1, 18, 3), fill=PAL['dgrey']); d.rectangle((8, 4, 23, 21), fill=c); d.rectangle((12, 8, 19, 17), fill=PAL['yellow'])
def sh_parcel(d, c):
    d.rectangle((4, 5, 27, 21), fill=c); d.rectangle((14, 5, 17, 21), fill=PAL['white']); d.rectangle((4, 11, 27, 14), fill=PAL['white'])
def sh_handle(d, c):
    d.rectangle((3, 8, 28, 17), fill=c); d.rectangle((6, 11, 12, 14), fill=PAL['white'])
def sh_tag(d, c):
    d.rectangle((3, 6, 28, 19), fill=c); d.rectangle((6, 9, 25, 10), fill=PAL['white']); d.rectangle((6, 13, 18, 14), fill=PAL['white'])
def sh_will(d, c):
    d.rectangle((6, 2, 25, 22), fill=c); d.rectangle((9, 6, 22, 7), fill=INK); d.rectangle((9, 10, 22, 11), fill=INK); d.rectangle((9, 14, 16, 15), fill=INK)
def sh_laptopshield(d, c):
    sh_laptop(d, c); d.polygon([(15, 6), (22, 8), (21, 14), (15, 18), (9, 14), (8, 8)], fill=PAL['yellow'])
def sh_mark(d, c):
    d.rectangle((0, 0, 0, 0), fill=c)

SHAPES = {k[3:]: v for k, v in globals().items() if k.startswith('sh_')}

# name: (shape, colour, two-letter monogram)
CLUE = {
 'corridor': ('corridor', 'blue', 'CO'), 'eye': ('eye', 'purple', 'EY'), 'keypad': ('keypad', 'dgrey', 'KP'),
 'will': ('will', 'white', 'WI'), 'briefcase': ('brief', 'orange', 'BC'), 'coin': ('coin', 'yellow', 'CN'),
 'ring': ('ring', 'yellow', 'RG'), 'lantern-tattoo': ('lantern', 'pink', 'LT'), 'bare-hand': ('hand', 'white', 'BH'),
 'stairs': ('stairs', 'grey', 'ST'), 'hall': ('house', 'teal', 'HL'), 'lantern-book': ('book', 'dred', 'LB'),
 'book': ('book', 'navy', 'BK'), 'shelf': ('shelf', 'orange', 'SH'), 'desk': ('desk', 'green', 'DK'),
 'handle': ('handle', 'blue', 'HD'), 'name-tag': ('tag', 'lime', 'NM'), 'parcel-signed': ('parcel', 'orange', 'PS'),
 'door-closed': ('door', 'dgrey', 'DC'), 'chair-empty': ('chair', 'grey', 'CE'), 'key': ('key', 'yellow', 'KY'),
 'moon': ('crescent', 'navy', 'MN'), 'sun': ('sun', 'yellow', 'SN'), 'usb': ('usb', 'red', 'US'),
 'phone': ('phone', 'dgrey', 'PH'), 'laptop-shield': ('laptopshield', 'blue', 'LS'), 'envelope-out': ('env', 'white', 'EO'),
 'key-hook': ('keyhook', 'yellow', 'KH'), 'weir': ('weir', 'teal', 'WR'), 'station': ('station', 'red', 'SA'),
 'door-vestry': ('doorbell', 'purple', 'DV'), 'terrace': ('terrace', 'green', 'TR'), 'handle-fin': ('fin', 'teal', 'HF'),
 'forum': ('hex', 'cyan', 'FO'), 'sigil': ('star', 'dred', 'SG'), 'wave-tattoo': ('wave', 'cyan', 'WT'),
 'leaf': ('page', 'lime', 'LF'), 'flask': ('flask', 'purple', 'FK'), 'keyring': ('keyring', 'yellow', 'KR'),
}
SLOTS = {
 'slot-where': ('arch', 'teal', 'WH'), 'slot-when': ('circle', 'orange', 'WN'), 'slot-access': ('square', 'blue', 'AC'),
 'slot-money': ('hex', 'yellow', 'MO'), 'slot-online': ('diamond', 'cyan', 'ON'), 'slot-has': ('tall', 'green', 'HS'),
 'slot-sign': ('pent', 'pink', 'SI'), 'slot-want': ('tri', 'red', 'WA'), 'slot-device': ('wide', 'purple', 'DE'),
 'slot-sent': ('tri_down', 'lime', 'SD'),
}


def monogram(d, letters, col):
    x = (32 - textw(letters)) // 2
    d.rectangle((x - 1, 24, x + textw(letters), 30), fill=INK)
    text(d, letters, x, 25, col)


def make_clue(shape, colour, letters):
    im, d = new()
    SHAPES[shape](d, PAL[colour] + (255,))
    # transparent holes drawn as (0,0,0,0) are already handled by fill
    im = outline(im)
    d = ImageDraw.Draw(im)
    monogram(d, letters, PAL['white'])
    return im


def frame(fill, edge, size=44):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, size - 1, size - 1), fill=edge)
    d.rectangle((2, 2, size - 3, size - 3), fill=fill)
    return im


def badge(fill, glyph, gcol='white', size=16):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((0, 0, size - 1, size - 1), fill=INK)
    d.ellipse((1, 1, size - 2, size - 2), fill=PAL[fill])
    if glyph == 'x':
        d.line((5, 5, 10, 10), fill=PAL[gcol], width=2); d.line((10, 5, 5, 10), fill=PAL[gcol], width=2)
    elif glyph == 'tick':
        d.line((4, 8, 7, 11), fill=PAL[gcol], width=2); d.line((7, 11, 12, 4), fill=PAL[gcol], width=2)
    elif glyph == 'plus':
        d.rectangle((7, 4, 8, 11), fill=PAL[gcol]); d.rectangle((4, 7, 11, 8), fill=PAL[gcol])
    else:
        text(d, glyph, 7 - (len(glyph) * 4 - 1) // 2 + 0, 5, PAL[gcol])
    return im


def interface():
    out = {}
    out['tile-found'] = frame(PAL['white'], PAL['dgrey'])
    t = frame(PAL['grey'], PAL['dgrey'])
    d = ImageDraw.Draw(t)
    for i in range(2, 42, 4):  # dotted inner edge
        for p in ((i, 3), (i, 40), (3, i), (40, i)):
            d.point(p, fill=PAL['dgrey'])
    text(d, '?', 20, 19, INK)
    d.rectangle((20, 19, 22, 23), outline=None)
    out['tile-unknown'] = t
    t = frame(PAL['dgrey'], INK)
    d = ImageDraw.Draw(t)
    for i in range(-44, 44, 6):
        d.line((i, 43, i + 43, 0), fill=PAL['dred'])
    out['tile-destroyed'] = t
    out['badge-new'] = badge('red', 'N')
    out['badge-recovered'] = badge('green', 'R')
    out['badge-count'] = badge('blue', '1')
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.line((4, 28, 28, 4), fill=PAL['red'], width=4)
    d.line((4, 28, 28, 4), fill=PAL['red'], width=4)
    out['overlay-none'] = outline(im)
    im = Image.new('RGBA', (44, 20), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 43, 19), fill=INK); d.rectangle((2, 2, 41, 17), fill=PAL['dred'])
    # no baked word: the chip's word is DOM text (strings.leafNo, which a case can say in its own words)
    out['chip-no'] = im
    out['suspect-guilty'] = make_clue('arch', 'dgrey', 'GU')
    out['suspect-clear'] = make_clue('circle', 'green', 'CL')
    out['tide'] = make_clue('wave', 'blue', 'TD')
    out['magnifier'] = make_clue('ring', 'cyan', 'MG')
    # row-full: a row bar with a corner lock
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i in range(3):
        d.rectangle((2 + i * 10, 14, 9 + i * 10, 28), fill=PAL['grey'])
    d.rectangle((19, 2, 30, 13), fill=PAL['yellow'])      # lock body, top-right corner
    d.arc((20, -3, 29, 8), 180, 360, fill=PAL['yellow'], width=2)  # shackle
    d.rectangle((24, 6, 25, 9), fill=INK)
    im = outline(im); d = ImageDraw.Draw(im)
    monogram(d, 'FU', PAL['white'])
    out['row-full'] = im
    out['lightbulb'] = make_clue('circle', 'yellow', 'BU')
    # lightbulb: add a base so it differs from slot-when
    d = ImageDraw.Draw(out['lightbulb']); d.rectangle((12, 20, 19, 22), fill=PAL['grey'])
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    icons = {}
    for n, (s, c, l) in {**CLUE, **SLOTS}.items():
        icons[n] = make_clue(s, c, l)
    icons.update(interface())
    assert len(icons) == 63, len(icons)
    for n, im in icons.items():
        im.save(os.path.join(OUT, n + '.png'), optimize=True)
    print('wrote', len(icons), 'icons to', os.path.abspath(OUT))


if __name__ == '__main__':
    main()
