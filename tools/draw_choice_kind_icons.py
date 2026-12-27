#!/usr/bin/env python3
"""Draw the chat choice-kind icons that the existing 16x16 set has no match for.

Kinds and their icons (js/minigames/helpers/choice-kinds.js):
  ask     mark-question.png   (existing)
  trick   choice-trick.png    (drawn here: an eye mask)
  help    choice-help.png     (drawn here: a heart held in cupped hands)
  show    npc-printout.png    (existing)
  accuse  choice-accuse.png   (drawn here: a pointing hand)
  tech    pc-desktop.png      (existing)
  leave   pc-sign-out.png     (existing)

16x16, native size, in the same style as the npc-/pc- icons: a dark 1 px outline
(16, 20, 30), flat fills, one lighter and one darker shade. Each silhouette differs so
the kinds can be told apart without colour.

  python3 tools/draw_choice_kind_icons.py [out_dir]
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'public/break_escape/assets/icons'

OUTLINE = (16, 20, 30, 255)
SKIN = (240, 190, 150, 255)
SKIN_SHADE = (205, 145, 110, 255)

ICONS = {
    'choice-trick': {
        'palette': {
            'o': OUTLINE,
            'l': (190, 130, 220, 255),
            'p': (140, 80, 170, 255),
            'd': (95, 50, 120, 255),
        },
        'rows': [
            '................',
            '................',
            '................',
            '..ooooo..ooooo..',
            '.ollllloolllllo.',
            'oppppppppppppppo',
            'oppooooppooooppo',
            'oppo..oppo..oppo',
            'oddooooddooooddo',
            'oddddddooddddddo',
            '.odddo....odddo.',
            '..ooo......ooo..',
            '................',
            '................',
            '................',
            '................',
        ],
    },
    'choice-help': {
        'palette': {
            'o': OUTLINE,
            'r': (232, 96, 72, 255),
            'w': (250, 160, 90, 255),
            's': SKIN,
            'k': SKIN_SHADE,
        },
        'rows': [
            '................',
            '................',
            '.....oo..oo.....',
            '....owroorro....',
            '....orrrrrro....',
            '....orrrrrro....',
            '.....orrrro.....',
            '......orro......',
            '.oo....oo....oo.',
            'osso........osso',
            'ossoooooooooosso',
            'osssssssssssssso',
            '.osskkkookkkkso.',
            '..okkkkookkkko..',
            '...oooooooooo...',
            '................',
        ],
    },
    'choice-accuse': {
        'palette': {
            'o': OUTLINE,
            's': SKIN,
            'k': SKIN_SHADE,
        },
        'rows': [
            '................',
            '................',
            '................',
            '................',
            '...ooooo........',
            '..osssssoooooooo',
            '.ossssssssssssso',
            '.osssssskkkkkkko',
            '.osssssoooooooo.',
            '.ossssko........',
            '.osssoo.........',
            '.ossssko........',
            '..oooooo........',
            '................',
            '................',
            '................',
        ],
    },
}


def draw(name, spec):
    rows = spec['rows']
    assert len(rows) == 16, f'{name}: {len(rows)} rows'
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        assert len(row) == 16, f'{name} row {y}: {len(row)} wide: {row!r}'
        for x, ch in enumerate(row):
            if ch != '.':
                img.putpixel((x, y), spec['palette'][ch])
    path = OUT / f'{name}.png'
    img.save(path)
    print(path)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, spec in ICONS.items():
        draw(name, spec)
