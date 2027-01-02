#!/usr/bin/env python3
"""EH art layered test rooms: a plain repainted shell sheet, with the room dressing as separate prop sprites.

Four variants of room_lodge_library.json, the room_lodge_library sheet swapped for the shell:
  room_eh_layer_shell  shell only, original props unchanged
  room_eh_layer_a/c/d  shell, the three bookcases replaced by that variant's prop sprites, the wall portrait
                       removed, the oval table replaced (d: table, a: desk plus a candelabra)
Collision objects and all other objects are kept. Test-only: scenarios/test_eh_art_skeleton.

  python3 tools/eh_art/make_layer_rooms.py
"""
import copy
import json
import os
import shutil
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/room_gen"))
import map_guard  # noqa: E402

BASE_DIR = os.path.join(os.path.dirname(__file__), "..", "..")
ROOMS = os.path.join(BASE_DIR, "public", "break_escape", "assets", "rooms")
TILES = os.path.join(BASE_DIR, "public", "break_escape", "assets", "tiles", "rooms")
OBJECTS = os.path.join(BASE_DIR, "public", "break_escape", "assets", "objects")
SRC = "/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/eh-art/work/L"
BASE = "room_lodge_library"
SHELL = "room_eh_layer_shell"


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return struct.unpack(">II", head[16:24])


def retile(room, name):
    hits = 0
    for ts in room["tilesets"]:
        if ts.get("name") == BASE and ts.get("image", "").endswith(BASE + ".png"):
            ts["name"] = SHELL  # one shared sheet, so the texture key is the shell name
            ts["image"] = ts["image"].replace(BASE + ".png", SHELL + ".png")
            hits += 1
    assert hits == 1, (name, hits)


def maps_of(room, name):
    return {Path(ROOMS) / (name + ext): json.dumps(room) for ext in (".json", ".tmj")}


def layer(room, name):
    return next(l for l in room["layers"] if l["name"] == name)


def build_layer(room, variant, placement, props):
    """props: the placement entries for this variant (name -> spec)."""
    max_gid = max(ts["firstgid"] + ts["tilecount"] for ts in room["tilesets"])
    names = sorted(props)
    gid_of = {n: max_gid + i for i, n in enumerate(names)}
    room["tilesets"].append({
        "columns": 0, "firstgid": max_gid, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
        "margin": 0, "name": "objects/eh_layer_" + variant, "spacing": 0, "tilecount": len(names),
        "tileheight": max(props[n]["h"] for n in names), "tilewidth": max(props[n]["w"] for n in names),
        "tiles": [{"id": i, "image": "../objects/%s.png" % n,
                   "imageheight": props[n]["h"], "imagewidth": props[n]["w"]} for i, n in enumerate(names)],
    })

    def obj(n, oid):
        p = props[n]
        return {"gid": gid_of[n], "height": p["h"], "id": oid, "name": "", "rotation": 0, "type": "",
                "visible": True, "width": p["w"], "x": float(p["x"]), "y": float(p["y_bottom"])}

    items, tables = layer(room, "items"), layer(room, "tables")
    out = []
    for o in items["objects"]:
        if o["id"] in (1, 3, 5):
            out.append(obj("eh_layer_%s_bookcase%d" % (variant, {1: 1, 3: 2, 5: 3}[o["id"]]), o["id"]))
        elif o["id"] == 7:
            continue  # wall portrait would overlap the bookcases
        else:
            out.append(o)
    nxt = room["nextobjectid"]
    if variant == "a":
        out.append(obj("eh_layer_a_candelabra", nxt))
        room["nextobjectid"] = nxt + 1
    items["objects"] = out
    table = "eh_layer_d_table" if variant == "d" else "eh_layer_a_desk" if variant == "a" else None
    if table:
        tables["objects"] = [obj(table, 18) if o["id"] == 18 else o for o in tables["objects"]]


def main():
    overwrite, _ = map_guard.take_flag(sys.argv[1:])
    with open(os.path.join(ROOMS, BASE + ".json")) as f:
        base = json.load(f)
    with open(os.path.join(SRC, "props", "placement.json")) as f:
        placement = json.load(f)
    for n in placement:
        assert png_size(os.path.join(SRC, "props", n + ".png")) == (placement[n]["w"], placement[n]["h"]), n

    room = copy.deepcopy(base)
    retile(room, SHELL)
    rooms = {SHELL: room}
    for v in ("a", "c", "d"):
        room = copy.deepcopy(base)
        name = "room_eh_layer_" + v
        retile(room, name)
        build_layer(room, v, placement, {n: s for n, s in placement.items() if s["room"] == v})
        rooms[name] = room

    # Check every map before copying art: a kept map keeps its props, and the one shell sheet they all share
    left = [name for name, r in rooms.items() if map_guard.kept(name, maps_of(r, name), overwrite)]
    if not left:
        shutil.copyfile(os.path.join(SRC, "l1_shell.png"), os.path.join(TILES, SHELL + ".png"))
    kept_rooms = {name.rsplit("_", 1)[-1] for name in left}
    for n, spec in placement.items():
        if spec["room"] not in kept_rooms:
            shutil.copyfile(os.path.join(SRC, "props", n + ".png"), os.path.join(OBJECTS, n + ".png"))
    for name, r in rooms.items():
        if name not in left:
            map_guard.write_maps(name, maps_of(r, name), True)
            print("wrote", name)
    map_guard.exit_if_left(left)


if __name__ == "__main__":
    main()
