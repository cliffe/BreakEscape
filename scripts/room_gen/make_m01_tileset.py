"""
m01 "First Contact": the room sheets for Viral Dynamics Media's reception and
open-plan office (room_m01_reception, room_m01_office, built by room_gen/m01_rooms.py).

A small media company's front desk at night: light oak plank floor, warm white
walls, charcoal skirting and one coral brand band along the foot of the back wall.

Walls come from make_aes_tileset.base_walls (room6 raised to the 64 px back wall),
so the wall geometry matches every other generated room exactly. The floor is a
PixelLab generation (pixellab/m01_reception_floor_pale.png, create_image_pro 256x256,
chunk 2's paler, lower-contrast try, chosen over chunk 1's more orange
pixellab/m01_reception_floor.png; cropped to the 256x244 floor at (32, 64)); without
that file the procedural oak plank below is used. The band just under the back wall keeps the plain floor so
check_room_walls reads one floor line at y 64.

Usage: python3 scripts/room_gen/make_m01_tileset.py
"""

import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_uni_tileset import hashxy, shade  # noqa: E402
from make_aes_tileset import base_walls, paint_floor  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public/break_escape/assets/tiles/rooms"
FLOOR_SRC = Path(__file__).resolve().parent / "pixellab/m01_reception_floor_pale.png"

CORAL = (226, 104, 88)
M01_WALLS = dict(back=(236, 230, 216), side=(196, 189, 175), mortar=None,
                 brand=CORAL, skirting=(74, 72, 70), skirting_dark=(52, 50, 50))

OAK = (214, 178, 128)


def oak_plank_pixel(x, y):
    """Light oak boards running east-west, 8 px wide, joints staggered per board."""
    board = y // 8
    length = 72 + (hashxy(board, 7) % 3) * 16
    offset = hashxy(board, 3) % length
    along = (x + offset) % length
    if y % 8 == 7:
        return shade(OAK, 0.80)                      # the seam between boards
    if along == 0:
        return shade(OAK, 0.84)                      # end joint
    tone = 0.93 + (hashxy(board, (x + offset) // length) % 7) * 0.018
    grain = hashxy(x // 3, y)
    if grain % 23 == 0:
        tone -= 0.05
    elif grain % 31 == 0:
        tone += 0.03
    return shade(OAK, tone)


def base_sheet():
    """Walls and the pale oak floor, shared by the reception and the open-plan office."""
    img = paint_floor(base_walls(M01_WALLS), oak_plank_pixel, shadow=0.9)
    if FLOOR_SRC.exists():
        plain = img.copy().load()
        src = Image.open(FLOOR_SRC).convert("RGBA").crop((0, 0, 256, 244))
        img.paste(src, (32, 64))
        op = img.load()
        for y in range(64, 67):                          # the shadow line under the back wall
            for x in range(32, 288):
                op[x, y] = plain[x, y]
    return img


def reception_sheet():
    img = base_sheet()
    paint_rug(img, *RUG)
    return img


# the open-plan office: a slate rug under each desk pod, a dark coral mat where staff film
OFFICE_RUGS = [(36, 112, 128, 232), (196, 112, 283, 232)]
FILM_MAT = (236, 236, 283, 270)
CORAL_WOOL = (160, 84, 74)


def office_sheet():
    img = base_sheet()
    for rug in OFFICE_RUGS:
        paint_rug(img, *rug)
    paint_rug(img, *FILM_MAT, wool=CORAL_WOOL)
    return img


RUG = (80, 240, 239, 305)                                # x0, y0, x1, y1 under the waiting area
SLATE = (84, 94, 104)


def paint_rug(img, x0, y0, x1, y1, wool=SLATE):
    """A wool rug (slate unless told): darker edge, a cream line inset 4 px, a faint woven texture."""
    p = img.load()
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            edge = min(x - x0, x1 - x, y - y0, y1 - y)
            if edge == 0:
                col = shade(wool, 0.72)
            elif edge == 4:
                col = (214, 204, 186)
            else:
                col = shade(wool, 0.97 if (x + y) % 2 else 1.0)
                if hashxy(x, y) % 29 == 0:
                    col = shade(wool, 1.06)
            p[x, y] = (*col[:3], 255)
    for x in range(x0 + 1, x1 + 2):                      # a 1 px shadow on the floor, south and east
        if y1 + 1 < img.height:
            p[x, y1 + 1] = (*shade(p[x, y1 + 1][:3], 0.85), 255)
    for y in range(y0 + 1, y1 + 2):
        p[x1 + 1, y] = (*shade(p[x1 + 1, y][:3], 0.85), 255)


def main():
    for name, sheet in (("room_m01_reception", reception_sheet), ("room_m01_office", office_sheet)):
        sheet().save(OUT_DIR / f"{name}.png")
        print(f"wrote {name}")


if __name__ == "__main__":
    main()
