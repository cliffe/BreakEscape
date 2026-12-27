"""
m01 "First Contact": the room_m01_* builders (Viral Dynamics Media: reception and
open-plan office; the office's layout notes are on room_m01_office).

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
    "room_m01_derek": "room_m01_derek",
    "room_m01_office": "room_m01_office",
    "room_m01_conference": "room_m01_conference",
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


def room_m01_derek():
    """
    1x1 GU (5x6) Derek Lawson's private office (m01 derek_office), on the sheet from
    room_gen/make_m01_derek_props.py: the reception's walls a shade dimmer, the shared
    pale oak floor a shade darker, a charcoal rug under the desk. Same company, but
    tidier and better furnished: a walnut credenza on the back wall under a framed
    print, and an executive desk facing the door with Derek's empty leather chair behind it. The cabinet and safe stand together against the back
    wall on the right, where the old map had them and a searcher sees them from the door.

    Template geometry as small_office_room1_1x1gu (walls, door layer); the room layer
    takes the template's cells from the m01 sheet, as room_hospital_waiting_1x1gu does.
    Floor x 32-127, y 64-159, but from y 128 down hallway_east's back wall draws over the
    room, so nothing the player should see goes below that. The one door is south, at x 96-128 (aligned with
    hallway_east's second north door); the east column x 102-130 stays open from that
    door up to the cabinet, and the desk's collision (bottom quarter, y 119-128) leaves the
    strip behind it free, so the player stands in front of the safe at y 76-90.
    Slots m01 claims: pc5 (Derek's Computer), notes1 and notes2 (the two encoded notes)
    on the desk, notes8 (calendar) on the credenza, safe6 (personal safe),
    filing_cabinet_locked3 (as-type:filing_cabinet_locked).
    """
    r = G._Uni()
    # back wall, left to right: the credenza (brass lamp, calendar, a photo on it) under
    # the print, the personal safe, the filing cabinet
    r.table("m01_credenza1", 33.0, 74.0, kind="objects")         # y 44-74, x 33-70
    r.item("m01_brass_lamp1", 36.0, 57.0, layer="table_items")
    r.item("m01_art_print1", 32.0, 40.0)                          # wall, y 16-40
    _cond(r, "safe6", 72.0, 74.0)                                # Derek's Personal Safe, x 72-95
    _cond(r, "filing_cabinet_locked3", 98.0, 76.0)               # Derek's Filing Cabinet
    # Derek's chair behind the desk, the computer to its right; the desk faces the door
    r.item("m01_exec_chair1", 40.0, 100.0)                        # y 66-100
    r.table("m01_exec_desk1", 34.0, 128.0, kind="objects")        # y 92-128, top y 92-107
    ct = "conditional_table_items"
    _cond(r, "pc5", 66.0, 105.0, ct)                              # Derek's Computer, x 66-99
    _cond(r, "notes1", 39.0, 110.0, ct)                           # Encoded Note (1)
    _cond(r, "notes2", 51.0, 107.0, ct)                           # Encoded Note (2)
    # the calendar on the credenza: after the desk notes, because rooms.js gives a room's
    # "notes" objects the notes slots in layer order (note 1, note 2, then the calendar)
    _cond(r, "notes8", 47.0, 57.0, ct)                            # Derek's Calendar, x 47-58
    tmpl = G.TEMPLATES["5x6"]
    room = G.build_room(
        name="room_m01_derek", template_key="5x6",
        tables=r.tables, items=r.items, table_items=r.table_items,
        conditional_items=r.conditional_items, conditional_table_items=r.conditional_table_items,
        room_override=[G.ROOM6_FIRSTGID + g - 1 if 1 <= g <= 100 else g for g in tmpl["room"]],
    )
    for ts in room["tilesets"]:
        if ts.get("name") == "room6":
            ts["name"] = M01_SHEETS["room_m01_derek"]
            ts["image"] = ts["image"].replace("room6.png", "room_m01_derek.png")
    return _sizes_from_disk(room)


OFFICE_LAMP_ID = 90   # the scenario's light key main_office_area_office-misc-lamp3_90


def room_m01_office():
    """
    2x2 GU (10x10) the open-plan office, main_office_area. room_office's geometry (the
    four desks, the six chairs, both doors' lanes, the filing cabinet slot) with m01's
    own desks, boards and shelf, desk dressing that says who sits where (video editor
    NW, recruiter SW, finance NE), a rug under each desk pod, and a ring light on a mat
    in the SE corner. room_office itself is shared and stays as it is.

    Order matters: pc8 (graham_pc) before pc6 (fatima_pc); bin11 (270,152) is the first
    bin (the scenario's); chalkboard5 before chalkboard4 (claim order); the NE desk lamp
    keeps Tiled id 90.
    Kept clear: row y 96-128 (Derek's walk), both north lanes, the E/W door lanes
    (y 64-96), the route from the south door, the centre (x 108-210) and the cooler spot
    (x 173-197, y 230-310).
    """
    r = G._Uni()
    for x, y in ((30, 205), (31, 157), (210, 156), (210.5, 205)):
        r.table("m01_desk1", x, y, kind="objects")

    def desk_top(name, x, y):
        r.item(name, x, y, layer="table_items")

    # NE: finance (Graham's screen is the first pc)
    desk_top("pc8", 212, 130.5)
    lamp = len(r.table_items)
    desk_top("office-misc-lamp3", 280.333, 130.667)
    desk_top("laptop5", 249, 131)
    desk_top("office-misc-pencils", 268, 129)
    # SW: recruitment (Fatima's screen is the second pc)
    desk_top("pc6", 72, 180)
    desk_top("m01_paper_tray1", 34, 178)
    desk_top("phone5", 53, 178)
    # NW: video editor
    desk_top("m01_editing_screen1", 70, 132)
    desk_top("laptop6", 48, 134)
    desk_top("m01_mug1", 37, 131)
    # SE
    desk_top("laptop1", 240, 180)
    desk_top("office-misc-fan", 214, 178)
    desk_top("office-misc-camera", 268, 178)
    _cond(r, "notes3", 65, 136, "conditional_table_items")
    _cond(r, "notes1", 218, 184, "conditional_table_items")

    r.item("bin11", 269.5, 152.5)                      # the scenario's bin: first in items
    r.item("bin11", 33, 203)
    r.item("chalkboard5", 210, 65)                 # claimed first: the east slot (screen)
    r.item("chalkboard4", 64, 68)
    r.item("bookcase2", 138, 66)
    r.item("chair-white-1-rotate7", 99.235, 228.373)
    r.item("chair-white-1-rotate8", 101.082, 114.246)
    r.item("chair-white-1-rotate6", 181.599, 114.246)      # finance; below the cabinet front (y 70)
    r.item("chair-white-2-rotate1", 211.147, 223.941)      # Graham's
    r.item("chair-white-2-rotate3", 233.795, 172.602)     # Graham's seat, clear of the Finance PC's screen
    r.item("chair-white-2-rotate6", 27.952, 172.971)       # Fatima's
    _cond(r, "safe2", 229, 66)                     # the Main Filing Cabinet

    # posters on the side walls, the filming corner
    r.item("m01_heart_poster1", 13, 150)
    r.item("m01_play_poster1", 291, 150)
    r.solid("m01_ring_light1", 251, 249, inset=3, depth=8)   # on the mat, clear of the desk front

    lamp_obj = r.table_items[lamp]
    room = _build(r, "room_m01_office")
    lamp_obj["id"] = OFFICE_LAMP_ID
    room["nextobjectid"] = OFFICE_LAMP_ID + 1
    # as room_office: the walls layer's two back-wall corner cells are empty
    for layer in room["layers"]:
        if layer["name"] == "walls":
            layer["data"][10] = layer["data"][19] = 0
    return room


def room_m01_conference():
    """
    2x2 GU (10x10) the conference room (m01 conference_room), on the sheet from
    room_gen/make_m01_conference_props.py: the reception's walls and floor with a
    charcoal rug under the table. A pitch room for a media company, just after a
    meeting: the deck still on screen, cups and papers left on the table, chairs
    pushed back, the pastries half gone.

    Doors: the one live door is north (break_room); the engine puts it at x 32-64 for
    m01, but parity can move a north door to x 256-288, so the back wall holds wall
    fixtures only between x 68 and 250. The lower strip (y 256-320) holds nothing.
    Kept clear: the NW door lane x 32-78 from y 64 down, the NE lane x 252-288 down to
    the east-end chair, the walk behind the north chairs (y 64-124).
    Slots m01 claims: notes7 (the Meeting Calendar, a wall planner by the door) and
    bin12 (the Paper Bin), both by base type from the items layer. Chairs are the
    open-plan room's tan swivel chairs (chair-white-1-rotateN: 1 N, 3 E, 5 S, 7 W).
    """
    r = G._Uni()
    # back wall, west to east: planner by the door, whiteboard, the pitch screen
    # centred over the table, the clock
    r.item("notes7", 70.0, 54.0)                                  # x 70-94, y 22-54 (level with the screen; higher is out of tap reach)
    r.item("m01_conf_whiteboard1", 100.0, 52.0)                   # x 100-144
    r.item("m01_conf_screen1", 146.0, 54.0)                       # x 146-218, centre 182
    r.item("m01_conf_clock1", 230.0, 34.0)                        # x 230-242
    # the table, x 110-254, top y 136-169
    r.table("m01_conf_table1", 110.0, 188.0, kind="objects")
    # north row, facing the table (one turned away, as its owner left)
    r.item("chair-white-1-rotate5", 118.0, 150.0)
    r.item("chair-white-1-rotate5", 152.0, 150.0)
    r.item("chair-white-1-rotate6", 190.0, 142.0)
    r.item("chair-white-1-rotate5", 220.0, 150.0)
    # south row: two tucked in by the west end, fixed, so the path grid routes round them
    # (loose, a walk from below shoved one against the table and stalled, "Can't reach it
    # from here"); the two to the east stay loose, so the strip under the table has a way out
    r.item("chair-white-1-rotate1", 122.0, 204.0, fixed=True)
    r.item("chair-white-1-rotate8", 158.0, 208.0, fixed=True)
    r.item("chair-white-1-rotate1", 192.0, 204.0)
    r.item("chair-white-1-rotate1", 226.0, 212.0)
    # the ends
    r.item("chair-white-1-rotate3", 80.0, 178.0)
    r.item("chair-white-1-rotate7", 254.0, 178.0)
    # SW: the refreshment cabinet and the paper bin beside it, above the lower strip
    r.table("m01_conf_side_table1", 36.0, 250.0, kind="objects")
    r.solid("bin12", 96.0, 250.0, inset=2, depth=6)
    # a framed print on the west side wall, above the lane
    r.item("picture4", 13.0, 150.0)
    # E wall below the end chair: the fig
    r.solid("planter_fig1", 254.0, 252.0, inset=8, depth=8)
    return _build(r, "room_m01_conference")


BUILDERS = {
    "room_m01_reception": room_m01_reception,
    "room_m01_derek": room_m01_derek,
    "room_m01_office": room_m01_office,
    "room_m01_conference": room_m01_conference,
}


def register(module):
    """Called from generate_rooms.main() with the generate_rooms module itself."""
    global G
    G = module
    return dict(BUILDERS)
