"""
m01 "First Contact": the room_m01_* builders (Viral Dynamics Media).

Kept in their own module, like room_gen/m10_rooms.py: generate_rooms.main() calls
register(module) and merges the builders it returns. The builder uses generate_rooms'
own _Uni, make_obj and build_room, then points the map's room6 tileset at the m01
sheet (room_gen/make_m01_tileset.py). room_reception (the shared, hand-maintained
map) stays as it is; m01 switches to room_m01_reception in its scenario.

Coordinates: x = left edge, y = feet (room pixels), copied from room_reception.json.

Fixed by the scenario (do not move): the counter (x 75.7-249.7, feet 89.7), the three
slots m01 claims on it (phone1 table_items (213,66.5); notes3 (194,65.8) and
notes1 (173,69.5), all east of Sarah's tap frame (x 88-168); conditional_table_items), Sarah's post behind the counter (centre
(128,72)), the one live door (north, NW corner, mouth x 32-64) and the player spawn
(room centre (160,144)). Keep clear: the NW door lane x 32-96 from y 64 down, and the
spawn box x 128-192, y 120-200.

Tile sizes: every object's width and height are read from its PNG on disk after the
build (_sizes_from_disk), never from catalog.json/tilesets_ref.json, whose heights for
some chairs and desks are stale.

  python3 scripts/generate_rooms.py room_m01_reception
"""

from pathlib import Path

from PIL import Image

G = None   # the generate_rooms module, set by register()

ROOT = Path(__file__).resolve().parents[2]
ROOMS_DIR = ROOT / "public/break_escape/assets/rooms"

M01_SHEETS = {
    "room_m01_reception": "room_m01_reception",
}


def _sizes_from_disk(room):
    """Set every embedded tile's imagewidth/imageheight (used or not, so the .tmj agrees with
    the exported .json) and every object's width/height from the PNG on disk."""
    dims = {}
    for ts in room["tilesets"]:
        for t in ts.get("tiles", []):
            path = (ROOMS_DIR / t.get("image", "")).resolve()
            if path.suffix == ".png" and path.exists():
                with Image.open(path) as im:
                    t["imagewidth"], t["imageheight"] = im.size
            dims[ts["firstgid"] + t["id"]] = (t.get("imagewidth"), t.get("imageheight"))
    for layer in room["layers"]:
        for o in layer.get("objects", []):
            if "gid" in o and o["gid"] in dims and dims[o["gid"]][0]:
                o["width"], o["height"] = dims[o["gid"]]
    return room


def _build(r, name, template="10x10"):
    room = r.build(name, template)
    sheet = M01_SHEETS[name]
    for ts in room["tilesets"]:
        if ts.get("name") == "room6":
            ts["name"] = sheet
            ts["image"] = ts["image"].replace("room6.png", f"{sheet}.png")
    return _sizes_from_disk(room)


def _cond(r, name, x, y, layer="conditional_items"):
    """A scenario slot: drawn only when a scenario object claims it."""
    getattr(r, layer).append(G.make_obj("objects", name, x, y, r._next()))


def room_m01_reception():
    """
    2x2 GU (10x10) Viral Dynamics Media's reception, the start room.
    Chunk 1 (Dec 2026): the sheet (pale oak floor, warm white walls, coral band) under
    room_reception's own layout, minus the unused optional slots the owner approved
    dropping (safe2, safe3, bag18, bag24, suitcase8, briefcase11, the fingerprint brush).
    Chunk 2: the reception set. A hand-drawn counter (oak worktop, fluted coral front)
    on the old counter's exact footprint, the company sign on the back wall east of
    Sarah, a CCTV camera on the wall west of Sarah, a sign-in kiosk right of the counter, the
    fire point and extinguisher on the east wall, a coffee machine below them, a
    brochure rack on the west wall, and a waiting area along the south edge on a
    slate rug painted into the sheet: a sofa facing a glass coffee table, a club
    chair either side facing in, fig trees in the south corners. Dropped: the orange
    chairs, the four big leaf plants, the pictures, the right-hand counter plant and lamp (they
    hid the sign), and the phone4 and key slots (inherited off-counter and on the back
    wall; m01 claims neither).
    Seats, plants, rack, coffee machine and kiosk block at their base (r.solid).
    Kept clear: the NW door lane (x 32-96) down to y 180, the spawn box (x 128-192,
    y 120-200).
    """
    r = G._Uni()
    # the counter: Sarah behind it, m01's three slots on it (174x47, as reception_table1)
    r.table("m01_reception_counter1", 75.7, 89.7, kind="objects")
    r.item("office-misc-lamp4", 86.0, 64.5, layer="table_items")
    r.item("plant-large6", 75.7, 54.7, layer="table_items")
    r.item("phone1", 213.0, 66.5, layer="table_items")             # reception_desk_phone
    ct = "conditional_table_items"
    _cond(r, "office-misc-box1", 209.8, 65.2, ct)
    _cond(r, "notes3", 194.0, 65.8, ct)                            # Building Directory
    _cond(r, "notes1", 173.0, 69.5, ct)                            # Visitor Sign-In Log
    _cond(r, "laptop6", 148.2, 62.2, ct)
    _cond(r, "laptop1", 170.0, 66.0, ct)
    _cond(r, "pc10", 98.7, 64.0, ct)
    # back wall: the company sign right of Sarah (her frame x 88-168; her figure ends well short of 160), the camera
    # west of her, on clear wall between the NW door cell (x 32-64) and her head (opaque x 117-139 from y 16)
    r.item("m01_vdm_sign1", 160.0, 49.0)              # x 160-256, y 12-49: inside the wall face
    r.item("cctv_camera1", 68.0, 30.0)                # x 68-91, y 12-30: above the counter plant (top y 31.7), lens down-left over the door lane
    # east side: sign-in kiosk by the counter's end, fire point, extinguisher, coffee
    r.solid("m01_signin_stand1", 262.0, 118.0)
    r.item("fire_alarm_point2", 292.0, 150.0)
    r.item("fire_extinguisher1", 270.0, 184.0)
    r.solid("coffee_station1", 258.0, 236.0)
    # west wall, below the door lane
    r.solid("brochure_rack1", 36.0, 228.0)
    # waiting area on the rug (sheet, x 80-239, y 240-305)
    r.solid("uni_sofa2", 129.0, 262.0, depth=12)                              # faces the table
    r.table("glass_coffee_table1", 134.0, 298.0, kind="objects")
    r.solid("club_chair_e1", 88.0, 298.0)                           # west of the table, facing in
    r.solid("club_chair_w1", 196.0, 298.0)                          # east of the table, facing in
    r.solid("planter_fig1", 36.0, 300.0)                            # SW corner
    r.solid("planter_fig1", 252.0, 300.0)                           # SE corner
    _cond(r, "bin2", 246.0, 77.0)
    return _build(r, "room_m01_reception")


BUILDERS = {
    "room_m01_reception": room_m01_reception,
}


def register(module):
    """Called from generate_rooms.main() with the generate_rooms module itself."""
    global G
    G = module
    return dict(BUILDERS)
