#!/usr/bin/env python3
"""Draw the chat choice-kind icons that the existing 16x16 set has no match for.

Kinds and their icons (js/minigames/helpers/choice-kinds.js):
  ask     mark-question.png   (existing)
  trick   choice-trick.png    (drawn here: a pale theatre mask with ribbons)
  help    choice-help.png     (drawn here: a lifebuoy)
  show    choice-show.png     (drawn here: a hand holding out a paper)
  accuse  choice-accuse.png   (drawn here: a finger pointing at a figure)
  tech    pc-desktop.png      (existing; shown as "Device")
  quest   kind-quest.png      (drawn here: an hourglass; also the task list and the casebook)
  favour  kind-favour.png     (drawn here: an open hand, palm out; the same places)
  con     kind-con.png        (drawn here: two playing cards, one behind the other)
  rapport kind-rapport.png    (drawn here: a post with a picture and a like)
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

ICONS = {
    # a pale theatre mask, empty eye holes, a sly mouth and ribbons: a pretence
    'choice-trick': {
        'palette': {
            'o': OUTLINE,
            'w': (240, 236, 225, 255),
            'g': (190, 182, 190, 255),
            'e': OUTLINE,
            'r': (225, 75, 100, 255),
        },
        'rows': [
            '................',
            '....oooooooo....',
            '..oowwwwwwwwoo..',
            '..owwwwwwwwwwo..',
            '.rowwwwwwwwwwor.',
            'rroweewwwweeworr',
            'r.oeeeewweeeeo.r',
            'r.oweewwwweewo.r',
            'r.owwwwwwwwwwo.r',
            'r.ogwwwwwwwego.r',
            'rr.ogweeeeewgo.r',
            '.rr.ogwwwwwgo.rr',
            '.r...oggggo...r.',
            'rr....oooo....rr',
            '................',
            '................',
        ],
    },
    # a red and white lifebuoy
    'choice-help': {
        'palette': {
            'o': OUTLINE,
            'w': (245, 245, 240, 255),
            's': (185, 190, 205, 255),
            'r': (225, 60, 55, 255),
            'd': (160, 35, 45, 255),
        },
        'rows': [
            '......oooo......',
            '....oowwwwoo....',
            '...orrwwwwrro...',
            '..orrrwwwwrrro..',
            '.orrrrwoowrrrro.',
            '.orrrro..orrrro.',
            'owwwwo....owwwso',
            'owwwo......owsso',
            'owwwo......ossso',
            'owwwwo....osssso',
            '.orrrro..oddddo.',
            '.orrrrwoosddddo.',
            '..orrrwwssdddo..',
            '...orrwsssddo...',
            '....oossssoo....',
            '......oooo......',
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
    # an hourglass, half run: a quest
    'kind-quest': {
        'palette': {
            'o': OUTLINE,
            'w': (150, 95, 50, 255),
            'd': (105, 62, 35, 255),
            'g': (205, 228, 240, 255),
            's': (245, 200, 80, 255),
            'k': (205, 150, 45, 255),
        },
        'rows': [
            '..oooooooooooo..',
            '..owwwwwwwwwwo..',
            '..oooooooooooo..',
            '...oggggggggo...',
            '...osssssssko...',
            '...osssssssko...',
            '....osssssko....',
            '.....osssko.....',
            '......osko......',
            '.....oggsgo.....',
            '....ogggsggo....',
            '...ogggssgggo...',
            '...ogssssssko...',
            '..oooooooooooo..',
            '..oddddddddddo..',
            '..oooooooooooo..',
        ],
    },
    # an open hand, palm out, four fingers and a thumb: a favour
    'kind-favour': {
        'palette': {
            'o': OUTLINE,
            's': SKIN,
            'k': SKIN_SHADE,
            'b': (70, 110, 170, 255),
        },
        'rows': [
            '.......ooo......',
            '....oooosoooo...',
            '...osososososo..',
            '...osososososo..',
            '...osososososo..',
            '...osososososoo.',
            'oo.ososososososo',
            'osoosssssssssoso',
            'ossossssssssssso',
            'osssssssskssssko',
            '.ossssskkssssko.',
            '..osssskssssko..',
            '...osssssskko...',
            '....oooooooo....',
            '....obbbbbbo....',
            '....oooooooo....',
        ],
    },
    # two playing cards, a spade on the front one: a con
    'kind-con': {
        'palette': {
            'o': OUTLINE,
            'w': (245, 245, 240, 255),
            's': (185, 190, 205, 255),
            'b': (70, 110, 170, 255),
            'l': (120, 160, 210, 255),
            'k': (45, 45, 65, 255),
        },
        'rows': [
            '.ooooooo........',
            'obbbbbbbo.......',
            'oblblblbo.......',
            'obbloooooooooo..',
            'oblowwwwwwwwwwo.',
            'obbowwwwkkwwwwo.',
            'oblowwwkkkkwwwo.',
            'obbowwkkkkkkwwo.',
            'oblowkkkkkkkkwo.',
            'obbowkkkkkkkkwo.',
            'oblowwkwkkwkwwo.',
            'obbowwwwkkwwwwo.',
            '.ooowwwkkkkwwwo.',
            '...owwwwwwwwwso.',
            '...osssssssssso.',
            '....oooooooooo..',
        ],
    },
    # a post: a picture, two lines of text and a like
    'kind-rapport': {
        'palette': {
            'o': OUTLINE,
            'w': (245, 245, 240, 255),
            'g': (150, 160, 175, 255),
            'c': (130, 195, 235, 255),
            'n': (80, 165, 90, 255),
            'y': (245, 200, 80, 255),
            'r': (225, 60, 85, 255),
        },
        'rows': [
            '.oooooooooooo...',
            'owwwwwwwwwwwwo..',
            'owccccccccyywo..',
            'owccccccccyywo..',
            'owccnnccccccwo..',
            'owcnnnnccnncwo..',
            'ownnnnnnnnnnwo..',
            'owwwwwwwwwwwwo..',
            'owggggggwoo.oo..',
            'owwwwwwworrorro.',
            'owggggworrrrrrro',
            'owwwwwworrrrrrro',
            '.oooooooorrrrro.',
            '..........orro..',
            '...........oo...',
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
