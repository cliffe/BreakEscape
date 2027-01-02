#!/usr/bin/env python3
"""EH art oblique test rooms: a PixelLab oblique room picture (walls lean up and left) as the room sheet.

  room_eh_oblique    room_lodge_library layout, sheet swapped for the oblique picture
  room_eh_oblique_c  room_eh_layer_c (c bookcase sprites) on the oblique sheet
Extra collision rectangles keep the player on the painted floor (x 64..288, y 64..256):
the leaning west wall face (x 32..64, y 64..288) and the strip below the floor (y 256..288, x 32..288).
Engine doors are not moved. Test-only: scenarios/test_eh_art_skeleton. Run make_layer_rooms.py first.

  python3 tools/eh_art/make_oblique_rooms.py
"""
import copy
import json
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/room_gen"))
import map_guard  # noqa: E402

BASE_DIR = os.path.join(os.path.dirname(__file__), "..", "..")
ROOMS = os.path.join(BASE_DIR, "public", "break_escape", "assets", "rooms")
TILES = os.path.join(BASE_DIR, "public", "break_escape", "assets", "tiles", "rooms")
SHEET_SRC = "/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/eh-art/work/O/o1_sheet320.png"
SHEET = "room_eh_oblique"


def retile(room, old):
    hits = 0
    for ts in room["tilesets"]:
        if ts.get("name") == old and ts.get("image", "").endswith(old + ".png"):
            ts["name"] = SHEET
            ts["image"] = ts["image"].replace(old + ".png", SHEET + ".png")
            hits += 1
    assert hits == 1, (old, hits)


def add_collision(room):
    layer = next(l for l in room["layers"] if l["name"] == "Object Layer 1")
    nxt = room["nextobjectid"]
    for (x, y, w, h) in ((32, 64, 32, 224), (32, 256, 256, 32)):
        layer["objects"].append({"height": h, "id": nxt, "name": "collision", "rotation": 0, "type": "",
                                 "visible": True, "width": w, "x": x, "y": y})
        nxt += 1
    room["nextobjectid"] = nxt


def build(src, old, name):
    with open(os.path.join(ROOMS, src + ".json")) as f:
        room = json.load(f)
    retile(room, old)
    add_collision(room)
    return {Path(ROOMS) / (name + ext): json.dumps(room) for ext in (".json", ".tmj")}


def main():
    overwrite, _ = map_guard.take_flag(sys.argv[1:])
    rooms = {"room_eh_oblique": build("room_lodge_library", "room_lodge_library", "room_eh_oblique"),
             "room_eh_oblique_c": build("room_eh_layer_c", "room_eh_layer_shell", "room_eh_oblique_c")}
    # Both maps share the sheet, so it stays as it is if either is kept
    left = [name for name, maps in rooms.items() if map_guard.kept(name, maps, overwrite)]
    if not left:
        shutil.copyfile(SHEET_SRC, os.path.join(TILES, SHEET + ".png"))
    for name, maps in rooms.items():
        if name not in left:
            map_guard.write_maps(name, maps, True)
            print("wrote", name)
    map_guard.exit_if_left(left)


if __name__ == "__main__":
    main()
