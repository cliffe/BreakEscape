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
LIP, SHADE, DARK = h('8c4e2e'), h('7d452c'), h('1a100b')   # rest-sheet muted lip tone, lower-lip shadow, mouth dark
r = cell(0)
# Pursed "oo", centred on rest's mouth column x=66: 3px top lip, 5px middle rows with a 3x2 dark opening, 3px lower lip
# in a slightly darker shadow tone. Corners left out so the ring reads round. (v3b, after the first O looked like a tongue.)
px = {}
for x in (65, 66, 67): px[(x, 28)] = LIP
for y in (29, 30):
    px[(64, y)] = LIP; px[(68, y)] = LIP
    for x in (65, 66, 67): px[(x, y)] = DARK
for x in (65, 66, 67): px[(x, 31)] = SHADE
for (x, y), c in px.items(): r.putpixel((x, y), c)
r.save(D + 'round.png')
