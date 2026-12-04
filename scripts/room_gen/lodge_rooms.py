"""
eh_lodge (the Society's lodge, a converted Victorian seamen's chapel): the room_lodge_* builders.

Kept in their own module, like room_gen/m10_rooms.py: generate_rooms.main() calls register(module)
and merges the builders it returns. Each builder uses generate_rooms' own _Uni, make_obj and
build_room, then points the map's room6 tileset at its lodge sheet (room_gen/make_lodge_tileset.py).
Props: reused catalog sprites, recolours and hand-drawn stand-ins (room_gen/make_lodge_props.py,
lodge_gb_*). Phase 0 (grey box) of planning_notes/.../deduction/missions/LODGE_REDRESS_PLAN.md: no
PixelLab art; phase 1 replaces the lodge_gb_* stand-ins sprite for sprite.

Coordinates: x = left edge, y = feet (room pixels) for decor; a scenario slot is given as its
top-left in TILES (what the scenario's `position` is: rooms.js draws a slot-claiming object with
origin (0, 0) at tile * 32), so each _slot() line is the position to write into the scenario.
Every scenario object gets a conditional slot whose base type matches its `sprite` (else its
`type`); an unclaimed conditional slot is never drawn. NPC `position` is a centre in tiles.

Door rules (scripts/predict_door_sides.py): N and S doors in the left corner (x 32-64); E and W
doors on row 2 (mouth y 64-118, x 32-92 west, 228-288 east). Keep those lanes clear.

  python3 scripts/generate_rooms.py room_lodge_foyer     # one room
"""

G = None   # the generate_rooms module, set by register()

SHEETS = {
    "room_lodge_foyer": "room_lodge_foyer",
    "room_lodge_hall": "room_lodge_hall",
    "room_lodge_bar": "room_lodge_bar",
    "room_lodge_library": "room_lodge_library",
    "room_lodge_terrace": "room_lodge_terrace",
    "room_lodge_office": "room_lodge_office",
    "room_lodge_cloakroom": "room_lodge_cloakroom",
    "room_lodge_vestry": "room_lodge_vestry",
    "room_lodge_sea_steps": "room_lodge_sea_steps",
    "room_lodge_undercroft": ("room_lodge_undercroft_w", "room_lodge_undercroft_e"),   # 20x10: two 320 px halves
    "room_lodge_quay": ("room_lodge_quay_w", "room_lodge_quay_e"),                     # 20x10
    "room_lodge_porch": "room_lodge_porch",
    "room_lodge_culvert": "room_lodge_culvert",
}


def _build(r, name, template="10x10"):
    room = r.build(name, template)
    sheet = SHEETS[name]
    west, east = sheet if isinstance(sheet, tuple) else (sheet, None)
    for ts in room["tilesets"]:
        if ts.get("name") == "room6":
            ts["name"] = west
            ts["image"] = ts["image"].replace("room6.png", f"{west}.png")
        elif east and ts.get("name") == "room18":
            ts["name"] = east
            ts["image"] = ts["image"].replace("room18.png", f"{east}.png")
    return room


def _h(name):
    return G.lookup("objects", name)["h"]


def _kind(name):
    """'objects' or 'tables' (the catalog keeps desks like smalldesk1 in the tables pool)."""
    try:
        G.lookup("objects", name)
        return "objects"
    except KeyError:
        return "tables"


def _slot(r, name, tx, ty, table=False):
    """A scenario slot at tile top-left (tx, ty): drawn only when a scenario object claims it.
    rooms.js matches a slot by the BASE TYPE (image name minus trailing digits) of the object's
    `type` (a `sprite` key with trailing digits never matches), so `name` is a catalog sprite whose
    base equals the object's type and at most 4 px shorter than its `sprite`; the `sprite` override
    then swaps the texture, drawn from the slot's top-left at the object's explicit position.
    table=True: the conditional TABLE layer (the object joins the table it overlaps and draws
    over it)."""
    layer = r.conditional_table_items if table else r.conditional_items
    layer.append(G.make_obj("objects", name, round(tx * 32, 1), round(ty * 32, 1) + _h(name), r._next()))


def _deco(r, name, x, ytop, layer="items"):
    """Decor by its top-left px."""
    r.item(name, float(x), float(ytop + _h(name)), layer=layer)


def _solid(r, name, x, ytop, inset=2, depth=10):
    r.solid(name, float(x), float(ytop + _h(name)), inset=inset, depth=depth)


def _table(r, name, x, ytop, collide=True, depth=None):
    """A table-layer object by top-left px, with an invisible collision over its footprint
    (the lower `depth` px, default the lower two thirds)."""
    kind = _kind(name)
    info = G.lookup(kind, name)
    h = info["h"]
    t = r.table(name, float(x), float(ytop + h), kind=kind)
    if collide:
        d = depth or int(h * 0.66)
        r.collision(float(x) + 1, float(ytop + h - d), info["w"] - 2, float(d))
    return t


def room_lodge_foyer():
    """
    2x2 GU (10x10) the foyer (lodge_foyer, the start room; Gwen): the chapel porch turned members'
    lobby. Marble chequer with a brass tide-chart medallion at the spawn tile (160,160): not a
    star (nothing public may look cult-marked). Oak and sea-green walls.
    Back wall: the case board (baize and cork) by the N door, the portraits and clock, the tide
    board over the porter's desk, the notice board. The porter's desk (placeholder
    lodge_gb_porter_desk1) against the back wall, Gwen (5.0, 3.6; frame x 120-200, y 44-124)
    in front of it, the lodge phone at its east end, outside her frame (x >= 201).
    West strip: the raffle table (five cards in two rows, 32 px apart, y >= 125 so clear of
    Gwen's frame). East strip: the 'left for members' table (three lever items, 32 px apart),
    the key safe, coat hooks. South row (against the south wall): the raffle drum (accepts),
    the members' portal desk (guest PC and portal PC), the visitors' stand (accepts), the AV
    cupboard (accepts). G7: Gwen stays. G6: every accepts object within half a tile of its
    scenario tile (drum (2.8,7.0), stand (6.1,7.7), AV (7.2,7.0)); their stand points (dy -1.5)
    fall on bare floor. Door lanes (W: x 32-92, E: x 228-288, N: x 32-64, y 64-118) are bare.
    T0 (LODGE_REDRESS_PLAN): the porch lies below (S door, left corner x 32-64) and its wall overdraws
    the foyer's rows y >= 256, so the south row was raised a tile; nothing stands lower than y 256.
    Slots (tile top-lefts): see the _slot lines.
    """
    r = G._Uni()
    # back wall
    _slot(r, "case-file", 2.2, 0.8)                                # Case board (sprite lw_baize_board1)
    _deco(r, "uni_portrait1", 116, 24)
    _deco(r, "wall_clock1", 182, 24)
    _slot(r, "notes5", 7.1, 0.8)                                  # Notice board (sprite notice_board1)
    _slot(r, "notes6", 4.8, 0.85)                                  # Brass tide board (sprite rota_board1)
    _deco(r, "uni_portrait1", 276, 24)
    # the porter's desk and what stands on it
    desk = r.table("lodge_gb_porter_desk1", 112.0, 108.0, kind="objects")
    r.collision(113.0, 84.0, 108.0, 22.0)
    r.on(desk, "bankers_lamp1", 0.04, 0.30)
    _slot(r, "phone1", 6.3, 2.2, table=True)                     # Lodge phone
    # west strip: the raffle table and its five cards
    raffle = _table(r, "lodge_gb_raffle_table1", 36, 120)
    del raffle
    for tx, ty in ((1.31, 3.91), (2.31, 3.91), (3.31, 3.91), (1.81, 4.91), (2.81, 4.91)):
        _slot(r, "hq_poster_postit1", tx, ty, table=True)        # the five raffle cards
    # east strip: 'left for members'
    _table(r, "lodge_gb_long_table1", 188, 122)
    _slot(r, "book1", 6.16, 3.92, table=True)                     # lever item
    _slot(r, "binders1", 7.16, 3.92, table=True)                  # lever item
    _slot(r, "book1", 8.16, 3.92, table=True)                     # lever item
    _slot(r, "safe2", 8.2, 5.4)                                  # Key safe
    _deco(r, "lodge_gb_coat_hooks1", 291, 168)
    _deco(r, "lodge_gb_stand1", 264, 214)                        # umbrella stand by the E door side
    _deco(r, "lodge_gb_coat_hooks1", 14, 200)
    # south row: the accepts objects and the portal desk
    # T0: the porch now lies below the foyer and overdraws its y >= 256 rows, so this row stands one tile higher
    # (every foot at or above y 256); the accepts objects' useFrom dy rose by the same tile (the stand points are unchanged)
    _slot(r, "sideboard1", 2.5, 6.45)                            # Raffle drum (accepts)
    _slot(r, "sideboard1", 6.1, 6.52)                          # Visitors' book stand (accepts; sprite lectern1)
    _slot(r, "filing_cabinet", 7.5, 6.25)                       # AV cupboard (accepts; sprite comms_cabinet1)
    pdesk = _table(r, "exec_desk_mahogany1", 128, 204)
    del pdesk
    _slot(r, "mail_terminal", 4.0, 6.66, table=True)              # Guest PC
    _slot(r, "pc4", 5.0, 6.8, table=True)                        # Members' portal PC
    return _build(r, "room_lodge_foyer")


def room_lodge_hall():
    """
    2x2 GU (10x10) the Great Hall (lodge_hall; Menon at (5.5, 3.4), frame x 136-216, y 38-118): the
    old nave. A sea-green window and slide screen in the back wall, a red runner up the aisle
    (x 136-184), the lectern (as-type) beside the window. The AV table (placeholder baize table)
    sits in front of Menon (y >= 121, so the laptop, dock and cup are outside his frame) with a short
    pew row (lodge_gb_pew_row1, G5: feet y 140-160) to its west and his laptop bag to its east.
    West/east walls: the display case and pilots' tide clock (stand points on the aisle at x 150),
    the side table and signing table (stand points x 195 and 173). G6: every accepts object within
    half a tile of its scenario tile (side table (7.6,5.2), signing table (7.4,7.4), display case
    (3.2,6.9), tide clock (3.2,5.2)); the `table` objects claim their slot with position as-type:X.
    Hidden rows: y >= 256 lies under the foyer's wall, so nothing stands lower than that. Door
    lanes (W x 32-92, E x 228-288, y 64-118, N and S corner x 32-64) are bare.
    """
    r = G._Uni()
    # back wall
    _deco(r, "uni_portrait1", 72, 24)
    _slot(r, "lectern1", 3.2, 1.6)                               # Lectern (as-type:lectern)
    _deco(r, "lw_sash_window1", 140, 16)                         # the sea window (placeholder: lighting anchor)
    _deco(r, "whiteboard1", 186, 24)                             # the slide screen
    _deco(r, "uni_portrait1", 240, 24)
    # the AV table in front of Menon and what is on it
    _table(r, "lodge_gb_wide_table1", 108, 121)
    _slot(r, "laptop1", 3.56, 3.96, table=True)                  # AV laptop
    _slot(r, "notes6", 4.6, 3.96, table=True)                    # Coffee cup (sprite coffee_cups1)
    _slot(r, "pc4", 5.69, 4.02, table=True)                      # AV desk keyboard dock (sprite keyboard1)
    _slot(r, "suitcase8", 7.2, 4.1)                              # Menon's laptop bag (sprite bag3)
    # the short pew row, G5 (feet y 158)
    _solid(r, "lodge_gb_pew_row1", 34, 126, inset=3, depth=12)
    # accepts objects (positions are the slots': as-type)
    _slot(r, "sideboard1", 7.6, 5.2)                             # Side table by the lectern (as-type:sideboard)
    _slot(r, "lw_credenza1", 6.92, 6.94)                         # Signing table (as-type:lw_credenza)
    _slot(r, "display_case3", 2.72, 6.6)                         # Society display case (as-type:display_case)
    _slot(r, "lodge_gb_longcase1", 3.2, 5.2)                     # Pilots' tide clock (as-type:lodge_gb_longcase)
    return _build(r, "room_lodge_hall")


def room_lodge_bar():
    """
    2x2 GU (10x10) the Society's snug bar (lodge_bar): warm oak, sea-green walls. Kwame (5.0, 3.0;
    frame x 120-200, y 25-105) stands behind the counter (placeholder lodge_gb_bar_counter1, x 112-224,
    feet y 140: G8, in the tables layer, the front reachable); the back bar (credenza with the kettle at
    its west end, drinks cabinet, the fridge at the east end clear of the E lane) is along the back
    wall. The four counter items (Quayle's notes, the sherry glass, Menon's clicker, Siobhan's sheet)
    are 32 px apart at y >= 110, below Kwame's frame. Oduya (3.4, 5.6; frame x 69-149, y 108-188) and
    Wrona (6.4, 5.6; frame x 165-245, y 108-188) each have a round table and chairs south of the
    frames (y >= 190) with their bag and phone beside them, outside the frames. The snack dish (its
    stand point +1.5 tiles south) is on a small snug table between them at y >= 190. Kettle stand point
    (96,118) is clear (the counter starts at x 112). Hidden rows y >= 256: nothing lower. Door lanes
    (W x 32-92, E x 228-288, y 64-118) are bare.
    """
    r = G._Uni()
    # back wall
    _deco(r, "uni_dartboard1", 268, 26)
    _deco(r, "m10_caged_lamp1", 100, 22)
    _deco(r, "m10_caged_lamp1", 214, 22)
    _deco(r, "uni_portrait1", 74, 24)
    _deco(r, "victoria_portrait1", 134, 18)
    # back bar: credenza (kettle), drinks cabinets, the fridge
    cred = _table(r, "lw_credenza1", 92, 64, depth=24)
    del cred
    _slot(r, "kettle1", 3.0, 2.2, table=True)                    # Kettle
    _solid(r, "drinks_cabinet1", 160, 54, inset=2, depth=8)
    _slot(r, "undercounter_fridge1", 6.44, 2.22)                 # Bar fridge
    # the counter (G8) and what is on it (conditional TABLE slots)
    _table(r, "lodge_gb_bar_counter1", 112, 110, depth=20)
    _slot(r, "book1", 3.5, 3.5, table=True)                      # Quayle's spare speaker notes
    _slot(r, "notes6", 4.56, 3.5, table=True)                    # Sherry glass (sprite coffee_cups1)
    _slot(r, "usb1", 5.56, 3.6, table=True)                      # Menon's slide clicker
    _slot(r, "clipboard1", 6.56, 3.5, table=True)          # Siobhan's sign-in sheet
    # the snug table and the snack dish
    _table(r, "cafe_table_round1", 140, 184, depth=18)
    _slot(r, "notes6", 4.6, 5.9, table=True)                     # Empty snack dish (sprite coffee_cups1)
    # Oduya's table, chairs, briefcase and phone
    _table(r, "cafe_table_round1", 96, 206, depth=18)
    _slot(r, "phone1", 3.25, 6.63, table=True)                   # Oduya's phone
    _slot(r, "suitcase8", 2.19, 6.19)                            # Oduya's briefcase (sprite briefcase3)
    _deco(r, "lw_chair_e1", 80, 208)
    _deco(r, "lw_chair_w1", 134, 208)
    # Wrona's table and chairs, duffel
    _table(r, "cafe_table_round1", 204, 206, depth=18)
    _slot(r, "suitcase8", 7.62, 6.25)                            # Wrona's duffel (sprite bag7)
    _deco(r, "lw_chair_e1", 188, 208)
    _deco(r, "lw_chair_w1", 242, 208)
    return _build(r, "room_lodge_bar")


def room_lodge_library():
    """
    2x2 GU (10x10) the library (lodge_library): a panelled reading room, oak boards and an oval
    rug under the reading table. Quayle (3.6, 4.0; frame x 75-155, y 57-137) by the west
    shelves; Hargreaves (6.6, 5.4; frame x 171-251, y 102-182) at her oak desk (placeholder:
    exec desk, south of her, y >= 200) with her phone and tote on it; both bags and the phone sit
    outside the frames. Shelving across the back wall (bookcases), the catalogue PC on a small desk
    at x 164-214 (y 64-105, clear of both frames), the copier against the WEST wall (feet y 238,
    above the hidden rows; stand point (36,144) clear), the printout beside it, the oval reading
    table with a lamp south of Quayle, a globe and a periodicals rack. Only an E door (lane x 228-288,
    y 64-118: bare). Hidden rows y >= 256: nothing lower. No new PixelLab art.
    """
    r = G._Uni()
    # shelving across the back wall (feet y 68, just below the floor line)
    for x in (68, 112):
        _solid(r, "bookcase", x, 18, inset=2, depth=6)
    _solid(r, "bookcase", 222, 18, inset=2, depth=6)
    _deco(r, "uni_portrait1", 160, 20)
    # the catalogue PC desk
    _table(r, "smalldesk1", 164, 64, depth=24)
    _slot(r, "osint-workstation", 5.2, 2.2, table=True)          # Catalogue PC
    # west and east strips
    _solid(r, "floor_globe1", 36, 88, inset=6, depth=10)
    _solid(r, "periodicals_rack1", 240, 126, inset=2, depth=8)
    # the copier and the printout (west wall, feet y 238)
    _slot(r, "photocopier1", 1.12, 6.0)                          # Copier
    _slot(r, "notes1", 2.4, 6.44)                                # Printout
    # Quayle's handbag, south of her frame
    _slot(r, "suitcase8", 2.8, 5.2)                              # Quayle's handbag (sprite bag5)
    # the oval reading table with a lamp
    oval = _table(r, "lw_oval_table1", 100, 200, depth=24)
    r.on(oval, "bankers_lamp1", 0.40, 0.35)
    # Hargreaves's desk, her phone and tote
    _table(r, "exec_desk_mahogany1", 186, 200, depth=34)
    _slot(r, "phone1", 5.94, 6.44, table=True)                   # Hargreaves's phone (sprite phone3)
    _slot(r, "suitcase8", 6.94, 6.44, table=True)                # Hargreaves's tote (sprite bag11)
    return _build(r, "room_lodge_library")


def room_lodge_terrace():
    """
    2x2 GU (10x10) the terrace (lodge_terrace; no NPC; motion light): flagstones at dusk, a low sea
    wall painted along the south edge, harbour lamps, the heavy oak and iron bench (placeholder
    lodge_gb_bench1) with the FLASK on it at its east end (critical clue: lit, visible, 35 px from the
    bench's own top-left, the bench's stand point (128,208) and 48 px of flags in front kept bare), a
    rope coil, a bollard and two crates by the sea wall. N door (to the sea steps, corner x 32-64) and
    W door (to the bar, mouth y 64-118, x 32-92) share the NW corner: that whole block is bare. No
    objects below y 256 matter (nothing is south of the terrace).
    Slot order: the flask's notes slot comes before the bench's, so the first scenario object (the
    flask) claims it. The flask's feet are lower than the bench's so it draws over the seat.
    """
    r = G._Uni()
    # back wall: lamps (the motion light anchors at tile (6.5, 1.5) = the first lamp)
    _deco(r, "outdoor-lamp1", 204, 16)
    _deco(r, "outdoor-lamp2", 268, 14)
    _deco(r, "m10_caged_lamp1", 76, 24)
    # the bench and the flask on it
    _slot(r, "notes1", 4.95, 5.56)                               # Flask (sprite notes)
    _slot(r, "notes5", 4.0, 5.0)                                 # Smokers' bench (sprite lodge_gb_bench1)
    # the sea edge
    _deco(r, "lodge_gb_rope1", 236, 240)
    _solid(r, "aes_bollard1", 272, 238, inset=1, depth=6)
    _solid(r, "m10_kit_crate1", 40, 246, inset=2, depth=8)
    _solid(r, "m09_crate_alpha1", 78, 250, inset=2, depth=8)
    return _build(r, "room_lodge_terrace")


def room_lodge_office():
    """
    2x2 GU (10x10) the secretary's office (lodge_office; Siobhan at (4.0, 4.4), frame x 88-168,
    y 70-150; locked RFID; motion light): one private desk (placeholder baize-top desk) along the
    back wall with her PC, keyboard and mug on it (x 100, 140, 180: 40 px apart), the drawer
    pedestal at its east end (x 212, clear of the E lane), her fixed chair south of the PC where she sits
    (home within 25 px, straight line clear), the booking sheet on a small side table outside her
    frame, the door controller on the back wall by the E door, a key cabinet, sash window and
    filing cabinet. Only an E door (lane x 228-288, y 64-118: bare). Nothing is south of the office.
    """
    r = G._Uni()
    # back wall
    _deco(r, "lw_sash_window1", 40, 16)
    _deco(r, "key_cabinet1", 90, 30)
    _deco(r, "chart2", 128, 28)
    _deco(r, "uni_portrait1", 160, 22)
    _slot(r, "m09_door_controller1", 7.7, 0.85)                  # Door controller (as-type:m09_door_controller)
    # her desk and what is on it (pc10 first: the PC claims the first 'pc' slot, the keyboard the second)
    _table(r, "lodge_gb_wide_table1", 96, 64, depth=26)
    _slot(r, "pc10", 3.2, 2.06, table=True)                      # Siobhan's PC
    _slot(r, "pc4", 4.5, 2.5, table=True)                        # Siobhan's keyboard (sprite keyboard2)
    _slot(r, "notes6", 5.55, 2.2, table=True)                    # Mug (sprite coffee_cups1)
    _slot(r, "safe2", 6.63, 2.2)                                 # Siobhan's desk drawer (sprite lodge_gb_pedestal1)
    # her chair: fixed, where she sits
    r.item("chair-exec-rotate5", 112.0, 164.0, fixed=True)
    # the booking sheet on a small side table, outside her frame
    _table(r, "smalldesk2", 196, 132, depth=20)
    _slot(r, "notes1", 6.3, 4.2, table=True)                     # Booking sheet
    # east and west strips
    _solid(r, "filing_cabinet", 258, 132, inset=2, depth=8)
    _solid(r, "bookcase", 40, 150, inset=2, depth=6)
    return _build(r, "room_lodge_office")


def room_lodge_quay():
    """
    4x2 GU (20x10) the harbour quay (lodge_quay, the start room; T0 of the redress): wet cobbles
    under a tarred harbour wall (N), a granite kerb along the south edge with the black water
    beyond (an invisible collision strip keeps the player on the cobbles; the three hulls are on
    the sheet), bollards along the kerb, lobster pots and crates by the harbour wall, two lamps.
    The briefing call rings here (the handler is a phone contact registered with this room).
    The net-mender patrols the kerb walk. Pipe dottle (a notes slot) lies at the east end under
    the lodge's terrace wall. Door: N to the porch (left corner x 32-64, y 64-118 bare). Nothing
    is south. The east end (x 548-608, y 64-118) is kept bare for the boathouse door (T3).
    Slots: notes1 (the dottle).
    """
    r = G._Uni()
    # back wall: harbour lamps
    _deco(r, "outdoor-lamp1", 232, 18)
    _deco(r, "outdoor-lamp2", 452, 16)
    # the kerb: bollards and the water's edge (collision from y 244 down, the whole quay width)
    for x in (130, 280, 430):
        _solid(r, "aes_bollard1", x, 216, inset=1, depth=6)
    r.collision(32.0, 244.0, 576.0, 64.0)
    # lobster pots and crates by the harbour wall (W end), a stack mid-quay
    for x, y in ((46, 150), (62, 160), (50, 176)):
        _solid(r, "aes_drum1", x, y, inset=2, depth=8)
    _solid(r, "m09_crate_alpha1", 92, 168, inset=2, depth=8)
    _solid(r, "m10_kit_crate1", 330, 176, inset=2, depth=8)
    _deco(r, "lodge_gb_rope1", 392, 196)
    # pipe dottle under the terrace wall, east end
    _slot(r, "notes1", 16.5, 4.5)                                 # Pipe dottle
    return _build(r, "room_lodge_quay", "20x10_wide")


def room_lodge_porch():
    """
    2x2 GU (10x10) the porch (lodge_porch): the chapel's west front, the one-way entry. Wet flags
    under a pointed arch; a lit notice case on the back wall, a bell-pull rope and a caged lamp
    beside the great door. S door to the quay and N door (the gate door) to the foyer, both in the
    left corner (x 32-64). Hidden rows y >= 256 lie under the quay's wall: nothing stands lower.
    Slots: notes5 (the notice case).
    """
    r = G._Uni()
    _deco(r, "m10_caged_lamp1", 92, 30)
    _deco(r, "m10_caged_lamp1", 250, 30)
    _slot(r, "notes5", 4.4, 0.85)                                  # Notice case (sprite notice_board1)
    _deco(r, "lodge_gb_rope1", 190, 40)                            # the bell-pull
    _solid(r, "aes_bollard1", 252, 150, inset=1, depth=6)
    _solid(r, "m09_crate_alpha1", 236, 190, inset=2, depth=8)      # a crate left by the door
    return _build(r, "room_lodge_porch")


def room_lodge_undercroft():
    """
    4x2 GU (20x10) the undercroft (lodge_undercroft; LODGE_REDRESS_PLAN section 5): wet stone, the
    carved frieze along the back wall, the sunken font painted under Dagon's post (10, 6) as a floor
    decal (G3: no floor solids), waves round it, a brine channel to the culvert door (E).
    Doors: W (the vestry stair, arrival (1, 2.5)) and E (the culvert, sea arrival (19, 2.5)), both on
    row 2 (lanes bare). Wall strip: the robe hooks A and B on the west wall at (0.5, 4.0) and
    (0.5, 6.0), the inscription plaque (the font's text) at (10, 1.0), the tide gate at (15, 1.0).
    Slots (tile top-lefts): notes1 plaque, notes5 hook A, notes5 hook B, emergency-button gate.
    """
    r = G._Uni()
    _slot(r, "notes1", 10.0, 1.0)                                  # lodge_font: the inscription plaque (sprite plaque1)
    _slot(r, "notes5", 0.5, 4.0)                                   # Robe hook A (sprite m10_coat_hooks1)
    _slot(r, "notes5", 0.5, 6.0)                                   # Robe hook B (sprite m10_coat_hooks1)
    _slot(r, "emergency-button", 15.0, 1.0)                        # Tide gate
    return _build(r, "room_lodge_undercroft", "20x10_wide")


def room_lodge_culvert():
    """
    2x2 GU (10x10) the culvert (lodge_culvert; T0 grey box, lore only): the sea's way into the font.
    Wet cave rock, a channel of black water across the floor (painted, walkable shallows), a tide
    line above head height, a rusted grille over the gate's mechanism. S door (from the sea steps,
    left corner x 32-64) and W door (to the undercroft, row 2). Slots: notes1 (the grille).
    """
    r = G._Uni()
    _slot(r, "notes1", 6.4, 2.0)                                   # The grille (sprite aes_floor_grate1)
    _deco(r, "lodge_gb_rope1", 80, 220)
    _solid(r, "aes_drum1", 250, 210, inset=2, depth=8)
    return _build(r, "room_lodge_culvert")


BUILDERS = {
    "room_lodge_foyer": room_lodge_foyer,
    "room_lodge_hall": room_lodge_hall,
    "room_lodge_bar": room_lodge_bar,
    "room_lodge_library": room_lodge_library,
    "room_lodge_terrace": room_lodge_terrace,
    "room_lodge_office": room_lodge_office,
    "room_lodge_quay": room_lodge_quay,
    "room_lodge_porch": room_lodge_porch,
    "room_lodge_undercroft": room_lodge_undercroft,
    "room_lodge_culvert": room_lodge_culvert,
}


def register(module):
    """Called from generate_rooms.main() with the generate_rooms module itself."""
    global G
    G = module
    return dict(BUILDERS)
