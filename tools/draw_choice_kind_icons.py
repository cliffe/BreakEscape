#!/usr/bin/env python3
"""Draw the chat choice-kind icons that the existing 16x16 set has no match for.

Kinds and their icons (js/minigames/helpers/choice-kinds.js):
  ask     mark-question.png   (existing)
  trick   choice-trick.png    (drawn here: a smiling theatre mask)
  help    choice-help.png     (drawn here: two hands shaking)
  show    choice-show.png     (drawn here: a hand holding out a paper)
  accuse  choice-accuse.png   (drawn here: a finger pointing at a figure)
  tech    pc-desktop.png      (existing; shown as "Device")
  say     choice-say.png      (drawn here: a speech bubble; talk.png is 21x18, not 16x16)
  leave   pc-sign-out.png     (existing)

None of them may hint that a choice is right, wrong or risky.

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
SKIN_BROWN = (176, 112, 70, 255)
SKIN_BROWN_SHADE = (130, 80, 48, 255)

ICONS = {
    # a smiling theatre mask with eye holes: a pretence
    'choice-trick': {
        'palette': {
            'o': OUTLINE,
            'l': (250, 215, 110, 255),
            'p': (215, 160, 60, 255),
            'd': (110, 35, 40, 255),
            'r': (240, 130, 120, 255),
        },
        'rows': [
            '................',
            '................',
            '..oooooooooooo..',
            '.ollllllllllllo.',
            '.ollllllllllllo.',
            '.olloolllloollo.',
            '.oloooolloooolo.',
            '.olrllllllllrlo.',
            '.olollllllllolo.',
            '.olloddddddollo.',
            '..oppooooooppo..',
            '...oppppppppo...',
            '....oppppppo....',
            '.....oooooo.....',
            '................',
            '................',
        ],
    },
    # two hands shaking, two skin tones and sleeves
    'choice-help': {
        'palette': {
            'o': OUTLINE,
            's': SKIN,
            'k': SKIN_SHADE,
            't': SKIN_BROWN,
            'u': SKIN_BROWN_SHADE,
            'b': (70, 110, 170, 255),
            'g': (90, 150, 90, 255),
        },
        'rows': [
            '................',
            '................',
            '................',
            '.......ooo......',
            '......ossso.....',
            'ooooooosssoooooo',
            'bbosssssssottogg',
            'bbossssssstottog',
            'bbosoooooottttog',
            'bbosttototttttog',
            'bbokttttttuuuogg',
            'oooooooooooooooo',
            '................',
            '................',
            '................',
            '................',
        ],
    },
    # a hand holding out a sheet of paper
    'choice-show': {
        'palette': {
            'o': OUTLINE,
            'w': (245, 245, 240, 255),
            'g': (150, 160, 175, 255),
            's': SKIN,
            'k': SKIN_SHADE,
            'b': (70, 110, 170, 255),
        },
        'rows': [
            '................',
            '......oooooooo..',
            '......owwwwwwo..',
            '......owggggwo..',
            '......owwwwwwo..',
            '......owggggwo..',
            '......owwwwwwo..',
            '......owgggwwo..',
            '....oooowwwwwo..',
            '...ossssowwwwo..',
            '..osssskoooooo..',
            '.osssskkko......',
            'obsskkkkoo......',
            'obbokkoo........',
            'obbbo...........',
            'oooo............',
        ],
    },
    # a finger pointing at a head-and-shoulders figure
    'choice-accuse': {
        'palette': {
            'o': OUTLINE,
            's': SKIN,
            'k': SKIN_SHADE,
            'h': (150, 150, 165, 255),
            'c': (110, 110, 130, 255),
            'b': (70, 110, 170, 255),
        },
        'rows': [
            '................',
            '...........oo...',
            '..........ohho..',
            '.........ohhhho.',
            '.........ohhhho.',
            'ooooooooo.ohho..',
            'ossssssko..oo...',
            'osssoooo.oooooo.',
            'osssko..occcccco',
            'oskko..occcccccc',
            'oooo...occcccccc',
            'bbo....occcccccc',
            'bbo....occcccccc',
            'ooo....ooooooooo',
            '................',
            '................',
        ],
    },
    # a speech bubble with three dots: plain talk
    'choice-say': {
        'palette': {
            'o': OUTLINE,
            'w': (235, 240, 250, 255),
            's': (185, 198, 222, 255),
            'd': (60, 70, 95, 255),
        },
        'rows': [
            '................',
            '..oooooooooooo..',
            '.owwwwwwwwwwwwo.',
            'owwwwwwwwwwwwwwo',
            'owwwwwwwwwwwwwwo',
            'owwddwwddwwddwwo',
            'owwddwwddwwddwwo',
            'owwwwwwwwwwwwwwo',
            '.osssssssssssso.',
            '..oossoooooooo..',
            '...osso.........',
            '..osso..........',
            '..ooo...........',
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
