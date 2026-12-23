#!/usr/bin/env python3
"""Turn eddie_tarrant's pink lower lip brown in the talk init, talk sheet and viseme sheet.

    python3 tools/pixellab_overrides/eddie_tarrant/portrait_lips.py

Same colour-for-colour map everywhere, inside the lip box only, onto colours the bust already uses.
Writes every mouth cell to visemes/cells/ so a visemes re-pick keeps the fix, then redraws the
blink cell from the fixed talk init. Run it again after `pick ... bust` or `pick ... talk`. To
choose new mouth frames, move visemes/cells/*.png aside first, then pick and run this.
"""
import runpy
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[2] / "public/break_escape/assets/characters"
LIPS = (69, 34, 79, 41)  # x0, y0, x1, y1 within one 128px cell
MAP = {"d490a9": "a97961", "c4969a": "a97961",
       "be728f": "92654f", "ba7085": "92654f", "ae727a": "92654f", "ac7696": "92654f", "a66979": "92654f",
       "8d4963": "805743", "a26060": "805743", "a25c76": "805743", "9b566c": "805743",
       "945b6e": "805743", "a75186": "805743",
       "7d535a": "6f4a37", "6d4d54": "6f4a37", "4a212f": "39261b"}
TABLE = {tuple(bytes.fromhex(a)): tuple(bytes.fromhex(b)) for a, b in MAP.items()}


def fix(im):
    n = 0
    for y in range(im.height):
        for x in range(im.width):
            if LIPS[0] <= x % 128 < LIPS[2] and LIPS[1] <= y % 128 < LIPS[3]:
                r, g, b, a = im.getpixel((x, y))
                if a and (r, g, b) in TABLE:
                    im.putpixel((x, y), TABLE[(r, g, b)] + (a,))
                    n += 1
    return n


for name in ("talk_init", "talk", "visemes"):
    path = ASSETS / f"eddie_tarrant_{name}.png"
    im = Image.open(path).convert("RGBA")
    print(f"{path.name}: {fix(im)} px")
    im.save(path)
cells = HERE / "visemes/cells"
cells.mkdir(parents=True, exist_ok=True)
sheet = Image.open(ASSETS / "eddie_tarrant_visemes.png").convert("RGBA")
for i, shape in enumerate(("rest", "teeth", "round", "small_open", "medium_open", "wide_open")):
    sheet.crop((i * 128, 0, (i + 1) * 128, 128)).save(cells / f"{shape}.png")
runpy.run_path(str(HERE / "visemes/make_blink.py"), run_name="__main__")
sheet.paste(Image.open(cells / "blink.png"), (6 * 128, 0))
sheet.save(ASSETS / "eddie_tarrant_visemes.png")
