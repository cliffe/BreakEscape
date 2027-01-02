#!/usr/bin/env python3
"""EH art skeleton test rooms: copies of existing room maps with one room sheet swapped.

PixelLab dresses the room's existing wall skeleton (same 10x10 frame, door lanes, wall collision,
furniture and props); only the 320x320 floor/wall sheet differs. Test-only: scenarios/test_eh_art_skeleton.

  python3 tools/eh_art/make_skeleton_rooms.py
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
SRC = "/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/eh-art/work/S"

# name -> (source sheet, base room map, tileset name to swap, its image file name)
VARIANTS = {
    "library": ("s3_edit_library.png", "room_lodge_library", "room_lodge_library", "room_lodge_library.png"),
    "vestry": ("s5_edit_vestry.png", "room_lodge_vestry", "room_lodge_vestry", "room_lodge_vestry.png"),
    "library_chunky": ("s1_edit_library.png", "room_lodge_library", "room_lodge_library", "room_lodge_library.png"),
    "office": ("s2_edit_office.png", "room_office", "office-updated", "room1.png"),
}


def build(short, spec, overwrite=False):
    sheet, base, ts_name, ts_image = spec
    name = "room_eh_skel_" + short
    with open(os.path.join(ROOMS, base + ".json")) as f:
        room = copy.deepcopy(json.load(f))
    hits = 0
    for ts in room["tilesets"]:
        if ts.get("name") == ts_name and ts.get("image", "").endswith(ts_image):
            ts["name"] = name
            ts["image"] = ts["image"].replace(ts_image, name + ".png")
            hits += 1
    assert hits == 1, (name, hits)
    maps = {Path(ROOMS) / (name + ext): json.dumps(room) for ext in (".json", ".tmj")}
    if not map_guard.write_maps(name, maps, overwrite):
        return name  # kept, and so is its sheet
    shutil.copyfile(os.path.join(SRC, sheet), os.path.join(TILES, name + ".png"))
    print("wrote", name)


if __name__ == "__main__":
    overwrite, _ = map_guard.take_flag(sys.argv[1:])
    map_guard.exit_if_left([left for short, spec in VARIANTS.items() if (left := build(short, spec, overwrite))])
