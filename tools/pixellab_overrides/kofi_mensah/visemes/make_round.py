"""Kofi v3 (3 Dec 2026, owner option b): the old round cell becomes small_open; round is hand drawn on the rest cell.

Run from the repo root with the OLD sheet at argv[1] (the sheet as it was before v3):
  python3 tools/pixellab_overrides/kofi_mensah/visemes/make_round.py <old_visemes.png>
Six new talk takes (round_t04..t06, 3 generations) did not move the mouth, so round is drawn, no further spend.
"""
import sys
from PIL import Image
old = Image.open(sys.argv[1]).convert('RGBA')
cell = lambda i: old.crop((i * 128, 0, i * 128 + 128, 128))
D = 'tools/pixellab_overrides/kofi_mensah/visemes/cells/'
cell(2).save(D + 'small_open.png')           # old round -> small_open
h = lambda c: tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
LIP, LIP2, DARK, BEARD = h('b07084'), h('aa5e62'), h('1a100b'), h('492a1e')
r = cell(0)
px = {}
px[(65, 28)] = LIP; px[(66, 28)] = LIP; px[(67, 28)] = BEARD   # upper lip pulled in to 2px (pursed)
px[(64, 29)] = LIP2; px[(65, 29)] = DARK; px[(66, 29)] = DARK; px[(67, 29)] = LIP2   # ring, dark centre
px[(65, 30)] = LIP2; px[(66, 30)] = LIP2                  # lower lip
for (x, y), c in px.items(): r.putpixel((x, y), c)
r.save(D + 'round.png')
