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
_ART_MODE = False   # True only inside build_art(): decor sprites are dropped, every slot and collision is kept
_ART_DROP_TABLES = ()   # table sprite names the art path drops (a prop of the room's `props` replaces them); ids stay
_LEGACY = False     # True only while build_art() rebuilds a keep_decor (legacy) room: the old slot heights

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
    """Decor by its top-left px. Art path: the sprite is dropped (the new shell and props replace it)
    but an object id is still consumed, so every later slot keeps the id it has in the old map."""
    if _ART_MODE:
        r._next()
        return
    r.item(name, float(x), float(ytop + _h(name)), layer=layer)


def _solid(r, name, x, ytop, inset=2, depth=10):
    if _ART_MODE:
        # art path: keep the collision line exactly (same ids as the old map), drop the sprite
        y = float(ytop + _h(name))
        r._next()
        r.collision(x + inset, y - depth, G.lookup("objects", name)["w"] - 2 * inset, depth)
        return
    r.solid(name, float(x), float(ytop + _h(name)), inset=inset, depth=depth)


def _table(r, name, x, ytop, collide=True, depth=None):
    """A table-layer object by top-left px, with an invisible collision over its footprint
    (the lower `depth` px, default the lower two thirds)."""
    kind = _kind(name)
    info = G.lookup(kind, name)
    h = info["h"]
    t = r.table(name, float(x), float(ytop + h), kind=kind)
    if _ART_MODE and name in _ART_DROP_TABLES:
        r.tables.remove(t)    # the id stays used; the room's props place the new table in the same layer
    if collide:
        d = depth or int(h * 0.66)
        r.collision(float(x) + 1, float(ytop + h - d), info["w"] - 2, float(d))
    return t


def room_lodge_foyer():
    """
    2x2 GU (10x10) the foyer (lodge_foyer, the start room; Gwen): the chapel porch turned members'
    lobby. Marble chequer with a brass tide-chart medallion at the spawn tile (160,160): not a
    star (nothing public may look cult-marked). Oak and sea-green walls.
    Back wall: the portraits and clock (the case board moved into the carried casebook), the tide
    board over the porter's desk, the notice board. The porter's desk (placeholder
    lodge_gb_porter_desk1) against the back wall, Gwen (5.0, 3.6; frame x 120-200, y 44-124)
    in front of it, the lodge phone at its east end, outside her frame (x >= 201).
    West strip: the raffle table (five cards in two rows, 32 px apart, y >= 125 so clear of
    Gwen's frame). East strip: the 'left for members' table (three lever items, 40 px apart),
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
    _deco(r, "uni_portrait1", 116, 24)
    _deco(r, "wall_clock1", 182, 24)
    _slot(r, "notes5", 7.1, 0.8)                                  # Notice board (sprite notice_board1)
    _slot(r, "notes6", 4.8, 0.85)                                  # Brass tide board (sprite rota_board1)
    _deco(r, "uni_portrait1", 276, 24)
    # the porter's desk and what stands on it
    desk = r.table("lodge_gb_porter_desk1", 112.0, 108.0, kind="objects")
    r.collision(113.0, 84.0, 108.0, 22.0)
    r.on(desk, "bankers_lamp1", 0.04, 0.30)
    if _ART_MODE and "lodge_gb_porter_desk1" in _ART_DROP_TABLES:
        r.table_items.pop()    # the lamp is not on the new desk (nothing stands on it; the id stays used)
        r.tables.remove(desk)
    _slot(r, "phone1", 6.3, 2.2, table=True)                   # Lodge phone
    # west strip: the raffle table and its five cards
    raffle = _table(r, "lodge_gb_raffle_table1", 36, 120)
    del raffle
    for tx, ty in ((1.31, 3.85), (2.31, 3.85), (3.31, 3.85), (1.81, 4.85), (2.81, 4.85)):
        _slot(r, "hq_poster_postit1", tx, ty, table=True)        # the five raffle cards
    # east strip: 'left for members'
    _table(r, "lodge_gb_long_table1", 188, 122)
    _slot(r, "book1", 5.94, 3.82, table=True)                     # lever item (~1.2 tiles apart, 2 px clear of table x 188-288; y clears the kettle)
    _slot(r, "binders1", 7.13, 3.82, table=True)                  # lever item
    _slot(r, "book1", 8.36, 3.82, table=True)                     # lever item
    _slot(r, "safe2", 8.2, 5.4)                                  # Key safe
    _deco(r, "lodge_gb_coat2", 291, 168)
    _deco(r, "lodge_gb_stand1", 264, 214)                        # umbrella stand by the E door side
    _deco(r, "lodge_gb_coat1", 14, 200)
    # south row: the accepts objects and the portal desk
    # T0: the porch now lies below the foyer and overdraws its y >= 256 rows, so this row stands one tile higher
    # (every foot at or above y 256); the accepts objects' useFrom dy rose by the same tile (the stand points are unchanged)
    _slot(r, "sideboard1", 2.5, 6.45)                            # Raffle drum (accepts)
    _slot(r, "sideboard1", 6.1, 6.52)                          # Visitors' book stand (accepts; sprite lectern1)
    _slot(r, "filing_cabinet", 7.5, 6.25)                       # AV cupboard (accepts; sprite comms_cabinet1)
    pdesk = _table(r, "exec_desk_mahogany1", 128, 204)
    del pdesk
    _slot(r, "mail_terminal", 3.96875, 6.15625, table=True)        # Guest PC
    _slot(r, "pc4", 4.9375, 6.5625, table=True)                  # Members' portal PC
    return _build(r, "room_lodge_foyer")


def room_lodge_hall():
    """
    2x2 GU (10x10) the Great Hall (lodge_hall; Menon at (5.5, 3.4), frame x 136-216, y 38-118): the
    old nave. A sea-green window and slide screen in the back wall, a red runner up the aisle
    (x 136-184), the lectern (as-type) beside the window. The AV table (placeholder baize table)
    sits in front of Menon (y >= 121, so the laptop, dock and cup are outside his frame) with a short
    pew row (lodge_gb_pew_row1, G5: feet y 140-160) to its west and his laptop bag to its east.
    West/east walls: the display case and pilots' tide clock (the clock against the west wall, its
    stand point east of it, clear of the case),
    the side table and signing table (stand points x 195 and 173). G6: every accepts object within
    half a tile of its scenario tile (side table (7.6,5.2), signing table (7.4,7.4), display case
    (3.2,6.9)); the tide clock sits at (1.15,5.2), clear of the display case by design; the `table` objects claim their slot with position as-type:X.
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
    _slot(r, "lodge_gb_longcase1", 1.15, 5.2)                    # Pilots' tide clock (as-type:lodge_gb_longcase), against the west wall
    return _build(r, "room_lodge_hall")


def room_lodge_bar():
    """
    2x2 GU (10x10) the Society's snug bar (lodge_bar): warm oak, sea-green walls. Kwame (5.0, 3.0;
    frame x 120-200, y 25-105) stands behind the counter (placeholder lodge_gb_bar_counter1, x 112-224,
    feet y 140: G8, in the tables layer, the front reachable); the back bar (credenza with the kettle at
    its west end, drinks cabinet, the fridge at the east end clear of the E lane) is along the back
    wall. The four counter items (Quayle's notes, the sherry glass, Menon's clicker, Siobhan's sheet)
    (the sherry glass, Menon's clicker, Siobhan's sheet on the counter, 40 px apart; Quayle's notes start on Wrona's table) are at y >= 110, below Kwame's frame. Oduya (3.4, 5.6; frame x 69-149, y 108-188) and
    Wrona (5.9, 5.6, moved west in S8c so his tablet case and duffel clear his frame; his table and chairs sit under him, x 189) each have a round table and chairs south of the
    frames (y >= 190) with their bag and phone beside them, outside the frames. The snack dish (its
    stand point +1.5 tiles south) is on a small snug table between them at y >= 190. Kettle stand point
    (96,118) is clear (the counter starts at x 112). Hidden rows y >= 256: nothing lower. Door lanes
    (W x 32-92, E x 228-288, y 64-118) are bare.

    This builder is the OLD 10x10 layout and still defines every slot, collision id and position. Since A9 the
    art path (ART["lodge_bar"], 11x10, room_eh_lodge_taproom, twin only; the real bar's room_eh_lodge_bar is LEGACY_ART) draws on top of it: BAR_PROPS replaces the placeholder
    sprites (drop_tables: credenza, counter, round table), so the sprite names above are the old ones. The art
    back shelf keeps the credenza collision (id 7) and the counter keeps id 13; the spirits rack re-fits id 10.
    The twin adds five static crowd stand-ins (t_bar_<who>), two wall lanterns and a table surface list.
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
    _slot(r, "kettle1", 3.0 if _LEGACY else 3.09375, 2.2 if _LEGACY else 1.6875, table=True)                    # Kettle
    _solid(r, "drinks_cabinet1", 160, 54, inset=2, depth=8)
    _slot(r, "undercounter_fridge1", 6.44, 2.22)                 # Bar fridge
    # the counter (G8) and what is on it (conditional TABLE slots)
    _table(r, "lodge_gb_bar_counter1", 112, 110, depth=20)
    _slot(r, "book1", 6.16, 6.56 if _LEGACY else 6.4375, table=True)                    # Quayle's spare speaker notes (live: Wrona's table, not the counter)
    _slot(r, "notes6", 3.8, 3.5 if _LEGACY else 3.3125, table=True)                     # Sherry glass (sprite coffee_cups1); counter items 1.25 tiles apart
    _slot(r, "usb1", 5.16, 3.6, table=True)                      # Menon's slide clicker
    _slot(r, "clipboard1", 6.4, 3.5 if _LEGACY else 3.3125, table=True)           # Siobhan's sign-in sheet
    # the snug table and the snack dish
    _table(r, "cafe_table_round1", 140, 184, depth=18)
    _slot(r, "notes6", 4.6, 5.9 if _LEGACY else 5.75, table=True)                     # Empty snack dish (sprite coffee_cups1)
    # Oduya's table, chairs, briefcase and phone
    _table(r, "cafe_table_round1", 96, 206, depth=18)
    _slot(r, "phone1", 3.25, 6.63 if _LEGACY else 6.53125, table=True)                   # Oduya's phone
    _slot(r, "suitcase8", 2.19, 6.19)                            # Oduya's briefcase (sprite briefcase3)
    _deco(r, "lw_chair_e1", 80, 208)
    _deco(r, "lw_chair_w1", 134, 208)
    # Wrona's table and chairs, duffel
    _table(r, "cafe_table_round1", 189, 206, depth=18)
    _slot(r, "suitcase8", 7.62, 6.25)                            # Wrona's duffel (sprite bag7)
    _deco(r, "lw_chair_e1", 173, 208)
    _deco(r, "lw_chair_w1", 227, 208)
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
    if _ART_MODE and "lw_oval_table1" in _ART_DROP_TABLES:
        r.table_items.pop()    # the lamp is part of the new reading table's art
    # Hargreaves's desk, her phone and tote
    _table(r, "exec_desk_mahogany1", 186, 200, depth=34)
    _slot(r, "phone1", 5.94, 6.44, table=True)                   # Hargreaves's phone (sprite phone3)
    _slot(r, "suitcase8", 7.46875, 7.25)                         # Hargreaves's tote (sprite bag11), on the floor at the desk's front-right
    return _build(r, "room_lodge_library")


def room_lodge_terrace():
    """
    2x2 GU (10x10) the terrace (lodge_terrace; no NPC; motion light): flagstones at dusk, a low sea
    wall painted along the south edge, harbour lamps, the heavy oak and iron bench (placeholder
    lodge_gb_bench1) with the pipe-tobacco TIN (item_12) just east of it, clear of the bench's pixels so a tap opens one or the
    other (critical clue: lit, visible, 66 px from the bench's own top-left, the bench's stand point
    (128,208) and 48 px of flags in front kept bare), a
    rope coil, a bollard and two crates by the sea wall. W door (to the bar) and, on the art map, E door
    (to the sea steps; check_door_alignment pairs it with the sea steps' W door): both mouths y 64-118 stay bare. No
    objects below y 256 matter (nothing is south of the terrace).
    Slot order: the tin's notes slot comes before the bench's, so the first scenario object (the
    tin) claims it. The tin stands on the flags just east of the bench (off the seat, so the two are separate taps).
    """
    r = G._Uni()
    # back wall: lamps (the motion light anchors at tile (6.5, 1.5) = the first lamp)
    _deco(r, "outdoor-lamp1", 204, 16)
    _deco(r, "outdoor-lamp2", 268, 14)
    _deco(r, "m10_caged_lamp1", 76, 24)
    # the bench and the tobacco tin beside it
    _slot(r, "notes1", 6.06, 5.38)                               # Tobacco tin (sprite notes), just east of the bench
    _slot(r, "notes5", 4.0, 5.0)                                 # Smokers' bench (sprite lodge_gb_bench1)
    # the sea edge
    _deco(r, "lodge_gb_rope1", 236, 240)
    _solid(r, "lodge_gb_mooring1", 272, 238, inset=1, depth=6)
    _solid(r, "lodge_gb_crate1", 40, 246, inset=2, depth=8)
    _solid(r, "lodge_gb_crate1", 78, 250, inset=2, depth=8)
    return _build(r, "room_lodge_terrace")


def room_lodge_office():
    """
    2x2 GU (10x10) the secretary's office (lodge_office; Siobhan at (4.0, 4.4), frame x 88-168,
    y 70-150; locked RFID; motion light): one private desk (placeholder baize-top desk) along the
    back wall with her PC, keyboard and mug on it (x 100, 140, 180: 40 px apart), the drawer
    pedestal at its east end (x 212, clear of the E lane), her fixed chair south of the PC where she sits
    (a walkTo chair: she walks to it from her home, 45 to 84 px; straight line clear), the booking sheet on a small side table outside her
    frame, the door controller on the back wall by the E door, a key cabinet, sash window and
    filing cabinet. Only an E door (lane x 228-288, y 64-118: bare). Nothing is south of the office.

    This builder is the OLD 10x10 layout and still defines every slot and collision id. Since A9 the art path
    (ART["lodge_office"], 11x10, room_eh_lodge_office) draws on top of it with OFFICE_PROPS: the desk (id 7) and
    the side table (id 14) keep their collision rects, the art replaces ids 17 and 19, and the rug sits at about
    x 98-190, y 105-155. The sprite names above are the old placeholders. Siobhan's catch zone (48 px round her
    post) and her desk items' elevation are unchanged.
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
    _slot(r, "pc10", 3.94, 1.65625, table=True)                  # Siobhan's PC
    _slot(r, "pc4", 3.125, 2.3125, table=True)                   # Siobhan's keyboard (sprite keyboard2)
    _slot(r, "notes6", 5.55, 2.2, table=True)                    # Mug (sprite coffee_cups1)
    _slot(r, "safe2", 6.63, 2.2)                                 # Siobhan's desk drawer (sprite lodge_gb_pedestal1)
    # her chair: fixed (never shoved), and walkTo: she walks to it from her post (seating.js FIXED_WALK_RANGE)
    r.item("chair-oak-rotate5", 115.0, 148.0, fixed=True, walkTo=True)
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
    the sheet), iron mooring posts along the kerb, the harbour tide post by the start, a crate
    and a stack of plain crates and a cask by the harbour wall, a coil of rope, two lamps.
    The briefing call rings here (the handler is a phone contact registered with this room).
    The net-mender patrols the kerb walk. Pipe dottle (a notes slot) lies at the east end under
    the lodge's terrace wall. Door: N to the porch (left corner x 32-64, y 64-118 bare). Nothing
    is south. The east end (x 548-608, y 64-118) is kept bare for the boathouse door (T3).
    The player starts at about (3.0, 6.0) = (96, 192): the crate and cask stand west of it (x <= 76), the tide
    post east of it.
    Slots: lodge_gb_dottle1 (the dottle), lodge_gb_tidepost1 (the tide post).
    """
    r = G._Uni()
    # back wall: harbour lamps
    _deco(r, "outdoor-lamp1", 232, 18)
    _deco(r, "outdoor-lamp2", 452, 16)
    # the kerb: iron mooring posts and the water's edge (collision from y 244 down, the whole quay width)
    for x in (130, 330, 470):
        _solid(r, "lodge_gb_mooring1", x, 216, inset=1, depth=6)
    r.collision(32.0, 244.0, 576.0, 64.0)
    # the harbour tide post, at the kerb a few steps from the start
    _slot(r, "lodge_gb_tidepost1", 5.9, 5.8)                      # the tide post (sprite lodge_gb_tidepost1)
    # a crate by the harbour wall (W end), a rope coil and a cask beside it
    _solid(r, "lodge_gb_crate1", 44, 150, inset=2, depth=8)
    _deco(r, "lodge_gb_rope1", 42, 198)
    _solid(r, "lodge_gb_cask1", 78, 140, inset=2, depth=8)
    # plain crates and a cask mid-quay, a crate and a coil by the second mooring post
    _solid(r, "lodge_gb_crate1", 300, 170, inset=2, depth=8)
    _solid(r, "lodge_gb_crate1", 334, 176, inset=2, depth=8)
    _solid(r, "lodge_gb_cask1", 372, 168, inset=2, depth=8)
    _solid(r, "lodge_gb_crate1", 396, 188, inset=2, depth=8)
    _deco(r, "lodge_gb_rope1", 436, 214)
    # pipe dottle under the terrace wall, east end
    _slot(r, "lodge_gb_dottle1", 16.5, 4.5)                        # Pipe dottle (sprite lodge_gb_dottle1)
    if _ART_MODE:
        # art path: the widened map's new floor column (x 608-640) has water below the kerb like the rest
        r.collision(608.0, 244.0, 32.0, 64.0)
    return _build(r, "room_lodge_quay", "20x10_wide")


def room_lodge_porch():
    """
    2x2 GU (10x10) the porch (lodge_porch): the chapel's west front, the one-way entry. Wet flags
    under a pointed arch; a lit notice case on the back wall, the bell-pull hanging down the
    door-jamb beside the great door (the N door in the left corner, x 32-64) and a caged lamp
    each side, an oak and iron bench under the notice case's wall, a stick stand and a rain cask in the east
    corner. S door to the quay and N door (the gate door) to the foyer, both in the left corner.
    Hidden rows y >= 256 lie under the quay's wall: nothing stands lower.
    Slots: notes5 (the notice case), lodge_gb_bellpull1 (the bell-pull).
    """
    r = G._Uni()
    _deco(r, "m10_caged_lamp1", 119, 30)
    _deco(r, "m10_caged_lamp1", 250, 30)
    _slot(r, "notes5", 4.4, 0.85)                                  # Notice case (sprite notice_board1)
    _slot(r, "lodge_gb_bellpull1", 3.35, 0.55)                     # the bell-pull (3.35 tiles = 107 px: 43 px clear of the door, so a click on the door opens no chooser) (sprite lodge_gb_bellpull1)
    _solid(r, "lodge_gb_bench1", 150, 196, inset=2, depth=12)      # a waiting bench
    _solid(r, "lodge_gb_cask1", 258, 136, inset=2, depth=8)        # a rain cask
    _deco(r, "lodge_gb_stand1", 236, 100)                          # a stick and umbrella stand by the cask
    return _build(r, "room_lodge_porch")


def room_lodge_cloakroom():
    """
    10x6 (3x1 GU, the stock room_archive_1x2gu's size) the cloakroom (lodge_cloakroom; no NPC; key
    lock; motion light): pale boards and a boot mat by the W door (the foyer, lane x 32-92, y 64-118
    bare). Back wall: a stick and umbrella stand with the Umbrella leaning on it (x 98, 116), a run
    of four coats on their hooks (x 136-202) with the Projector cable trailing from a pocket on the
    floor under them, and a low credenza at the east end holding the Tobacco tin and the Notebook
    (38 px apart). An oak and iron bench mid-floor with the Cane laid on it, and a coat tree east
    of it (the Coat rail). Hidden: nothing is south, rows to y 180 are floor.
    Slots: coat_stand1, lodge_lost_property1 (flavour), lodge_gb_umbrella1, lodge_gb_cane1 (on the bench), cable, qdc_collection_tin1
    and notes_notebook1 (on the credenza).
    """
    r = G._Uni()
    # back wall: the stand and its umbrella, the coats
    _deco(r, "lodge_gb_stand1", 98, 44)
    _slot(r, "lodge_gb_umbrella1", 3.375, 1.25)                    # the Umbrella, leaning on the stand (overlaps it 4 px)
    _deco(r, "lodge_hook_board1", 136, 13)                         # the numbered hook rail the coats hang from
    for x, n in ((136, 1), (158, 2), (180, 3), (202, 1)):
        _deco(r, f"lodge_gb_coat{n}", x, 22)
    _slot(r, "cable", 5.0, 2.0)                                    # Projector cable on the floor under the coats (sprite lodge_cable1)
    _slot(r, "lodge_lost_property1", 1.125, 4.4375)                # Lost property (sprite lodge_lost_property1, 56x34): flavour only
    r.collision(38.0, 164.0, 52.0, 12.0)                           # its footprint (what _solid(inset=2, depth=12) gave)
    # the credenza and what is on it
    _table(r, "lw_credenza1", 222, 34, depth=26)
    _slot(r, "qdc_collection_tin1", 7.0, 0.9375, table=True)       # Tobacco tin
    _slot(r, "notes_notebook1", 8.35, 0.9375, table=True)          # Notebook (38 px from the tin's centre)
    # the bench and the cane
    _table(r, "lodge_gb_bench1", 120, 112, depth=14)
    _slot(r, "lodge_gb_cane1", 3.95, 3.55, table=True)             # the Cane (sprite lodge_gb_cane1)
    # the coat tree
    _slot(r, "coat_stand1", 7.85, 3.1)                             # Coat rail (sprite coat_stand1)
    return _build(r, "room_lodge_cloakroom", "10x6_hall")


def room_lodge_vestry():
    """
    2x2 GU (10x10) the vestry (lodge_vestry; biometric lock; motion light with a flicker): cold
    flags (the NW corner x 32-64 is kept bare for the T2 belfry door), the robing press (the Robing chest, a safe with a drawer press sprite) and the Codex
    lectern beside a candle stand on the back wall, a bell-pull from the tower, the reader's
    log desk and the reader on the west wall, two short pews. Doors: S to the hall (left
    corner, hidden rows), E to the undercroft (row 2, lane x 228-288 bare; the respawn checkpoint
    (8.0, 2.5) is in it). Hidden rows y >= 256 lie under the hall: nothing stands lower.
    Slots: lodge_robing_chest1 (the Robing chest), lodge_codex_lectern1 (the Codex lectern), pc (the
    log terminal, on the writing desk), notes1 (the reader display, sprite lodge_reader_panel1).
    """
    r = G._Uni()
    # back wall, west to east: the robes on their pegs, the bell-rope, the robing chest, the Codex lectern,
    # the candle stand, the sigil banner (the NW corner x 32-64 stays bare for the T2 belfry door)
    _deco(r, "lodge_robe_row1", 66, 14)                            # three hooded sea-green robes on a rail
    _deco(r, "lodge_gb_bellpull1", 119, 14)                        # the tide bell's rope, from the tower
    _slot(r, "lodge_robing_chest1", 3.9375, 1.09)                  # Robing chest (sprite lodge_robing_chest1, 52x32)
    _deco(r, "torch-1", 148, 12)
    _slot(r, "lodge_codex_lectern1", 5.6875, 0.625)                # Codex lectern (sprite lodge_codex_lectern1, 30x46)
    _deco(r, "spooky-candles", 214, 14)
    _deco(r, "lodge_sigil_banner1", 266, 14)                       # the lodge's sigil: three wavy lines over a star sinking under them
    # the log desk and the reader, west wall
    _table(r, "lodge_writing_desk1", 36, 132, depth=20)
    _slot(r, "pc", 1.45, 3.75, table=True)                         # Vestry reader log terminal (sprite lodge_log_terminal1)
    _slot(r, "notes1", 0.6, 2.7)                                  # Reader display (sprite lodge_reader_panel1)
    # two rows of chapel pews facing the lectern (it stands at x 182-212: a 24 px aisle at x 185-209, matted)
    for y in (150, 194):
        _solid(r, "lodge_pew1", 124, y, inset=3, depth=12)
        _solid(r, "lodge_pew1", 209, y, inset=3, depth=12)
    return _build(r, "room_lodge_vestry")


def room_lodge_sea_steps():
    """
    2x2 GU (10x10) the sea steps (lodge_sea_steps; RFID lock; motion light; no NPC and no scenario
    object): a narrow wet stair (x 64-160, y 128-248) down to a flagged landing at the sea's edge
    (y 248-288), the sea beyond a stone lip to the east (an invisible collision keeps the player on
    the stone: it ends at the landing's drawn edge, x 207), two wall torches, an iron mooring post and a crate on the landing and a
    coil of rope. Doors: W (the terrace, row 2 lane x 32-92, y 64-118) and N (the culvert, left
    corner x 32-64): both stay bare. No rugs, no candles, no ring.
    """
    r = G._Uni()
    _deco(r, "torch-1", 112, 24)
    _deco(r, "torch-1", 224, 24)
    r.collision(164.0, 126.0, 124.0, 122.0)                        # the sea beside the stair (down to the landing)
    r.collision(208.0, 248.0, 80.0, 48.0)                          # the sea beyond the landing's drawn edge (x 207)
    _deco(r, "lodge_tide_gauge1", 176, 204)                        # a painted tide gauge on a post in the water by the landing
    _deco(r, "lodge_sodden_robe1", 100, 214)                       # a sodden robe dropped on the lower treads (decor only)
    _solid(r, "lodge_gb_mooring1", 190, 244, inset=1, depth=6)
    _deco(r, "lodge_rope_tail1", 198, 254)                         # the mooring rope, over the lip into the sea
    _solid(r, "lodge_gb_crate1", 118, 256, inset=2, depth=8)
    _solid(r, "lodge_gb_pot1", 154, 264, inset=2, depth=6)         # a lobster pot
    _deco(r, "lodge_gb_rope1", 70, 258)                            # a coil of hemp rope (32x24)
    if _ART_MODE:
        # art path: the widened map's new floor column (x 288-320) is more sea; keep the player out of it
        r.collision(288.0, 126.0, 32.0, 170.0)
    return _build(r, "room_lodge_sea_steps")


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
    _slot(r, "notes5", 0.5, 4.0)                                   # Robe hook A (sprite lodge_gb_robe1, a hooded sea-green robe: 36 px on a 32 px slot)
    _slot(r, "notes5", 0.5, 6.0)                                   # Robe hook B (the same sprite)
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
    _solid(r, "lodge_gb_cask1", 250, 210, inset=2, depth=8)
    return _build(r, "room_lodge_culvert")


BUILDERS = {
    "room_lodge_foyer": room_lodge_foyer,
    "room_lodge_hall": room_lodge_hall,
    "room_lodge_bar": room_lodge_bar,
    "room_lodge_library": room_lodge_library,
    "room_lodge_terrace": room_lodge_terrace,
    "room_lodge_office": room_lodge_office,
    "room_lodge_cloakroom": room_lodge_cloakroom,
    "room_lodge_vestry": room_lodge_vestry,
    "room_lodge_sea_steps": room_lodge_sea_steps,
    "room_lodge_quay": room_lodge_quay,
    "room_lodge_porch": room_lodge_porch,
    "room_lodge_undercroft": room_lodge_undercroft,
    "room_lodge_culvert": room_lodge_culvert,
}


# ---------------------------------------------------------------------------------------------------------
# Art rollout (slice A1 of ROLLOUT_PLAN_V2, section 3). Everything below is opt-in: generate_rooms.py with no
# arguments builds only the old room_lodge_* maps above (byte-identical), and an art map is built only when its
# type is named on the command line, e.g.  python3 scripts/generate_rooms.py room_eh_lodge_bar
# ---------------------------------------------------------------------------------------------------------
import json as _json
import os as _os
import struct as _struct

_BASE = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), "..", ".."))
ASSETS = _os.path.join(_BASE, "public", "break_escape", "assets")
TILES_DIR = _os.path.join(ASSETS, "tiles", "rooms")
OBJECTS_DIR = _os.path.join(ASSETS, "objects")

TILE = 32
BACK_WALL_PX = 64            # the top two rows (lighting.js BACK_WALL_PX)
OVERLAP_PX = 64              # rows shared with the neighbour above or below

# Door lanes (px, room-local), plan section 1. N and S doors sit in the left corner; W doors on row 2.
LANE_NS = (32, 64)           # x range, y 64-118
LANE_W = (32, 92)            # x range, y 64-118
LANE_Y = (64, 118)


def e_lane(width_tiles):
    """East door lane x range: the east wall column is the last 32 px, the mouth is 60 px wide inside it
    (10 wide 228-288, 11 wide 260-320, 20 wide 548-608, 21 wide 580-640)."""
    return (width_tiles * TILE - 92, width_tiles * TILE - 32)


E_LANE_11 = e_lane(11)       # (260, 320): the lane moves with the wall when a room is widened

# The art table: scenario room id -> new type, old type, old and new width in tiles. The new floor column is a
# copy of the old second-to-last column, so every slot, NPC and light keeps its tile position. `shell` is the
# sheet the room will use once it exists in assets/tiles/rooms (None until then: the old sheets are the baseline).
# `props` are painted collection-tileset props (see _art_props); the A3-A9 slices fill them in.
# Sea steps props (A3). Tops and bases are room-local px; sizes come from the PNGs. The torch box top is y 26
# (box y 26-61) with the flame on the light point (see FIXTURES). No gauge, robe or rope tail is painted: those are
# scenario objects. The rope coil stays: it is plain scenery with no object of that name, no interaction and no
# collision, and it lies beside the bollard (a mooring line reads as fixed). The landing (x 62-207, y 248-288) is
# keep-clear in the plan: only the bollard stands on it, at the water's edge; the crate and the creels moved to the
# upper floor strip (y 64-126), clear of the W and N lanes. `replaces` is the id of an old decor collision that
# becomes this prop's base (same id, new rect), so no old collision is lost and none sticks out of the art.
SEA_STEPS_PROPS = [
    {"key": "torch-eh_lodge_wall", "x": 105, "y_top": 26, "layer": "items", "base": 0},
    {"key": "torch-eh_lodge_wall", "x": 217, "y_top": 26, "layer": "items", "base": 0},
    {"key": "eh_lodge_iron_bollard", "x": 178, "y_top": 256, "layer": "items", "base": 7, "replaces": 8},
    {"key": "eh_lodge_rope_coil", "x": 152, "y_top": 256, "layer": "items", "base": 0},
    {"key": "eh_lodge_crate", "x": 236, "y_top": 84, "layer": "items", "base": 8, "replaces": 11},
    {"key": "eh_lodge_pot_stack", "x": 124, "y_top": 88, "layer": "items", "base": 6, "replaces": 13},
    # EH2 batch D. The animated water overlay covers the pool (WATER_MAP.md): every prop stays 8 px or more clear of
    # it, so the bollard and its rope moved down and west on the landing (bollard 10 px from the lip at x 208, both
    # 9 px below the water at y 247). Decor only, no collision: a weedy barrel by the crate on the upper strip (10 px
    # above the water), the mooring chains and a weed-hung lifebuoy on the back wall, a heap of net beside the stair.
    {"key": "lodge_barrel1", "x": 270, "y_top": 90, "layer": "items", "base": 0},
    {"key": "lodge_uc_chains1", "x": 150, "y_top": 27, "layer": "items", "base": 0},
    {"key": "lodge_lifebuoy1", "x": 262, "y_top": 22, "layer": "items", "base": 0},
    {"key": "lodge_uc_net1", "x": 34, "y_top": 206, "layer": "items", "base": 0},
]

# Quay and porch props (A4; props_sheet.png). Bases replace old decor collisions of the same id (same rule as A3), so
# no old collision is lost. Lantern boxes: the quay lanterns stand with their flame on the (moved) light point, box top
# y 66, clear of the open join rows (y 0-64). The porch lanterns hang on the back wall (box y 21-57). Bollards stand on
# the kerb at the two iron rings (x 170 and x 470); the rope coils lie beside them.
QUAY_PROPS = [
    {"key": "eh_lodge_storm_lantern", "x": 228, "y_top": 66, "layer": "items", "base": 8, "inset": 6},
    {"key": "eh_lodge_storm_lantern", "x": 446, "y_top": 66, "layer": "items", "base": 8, "inset": 6},
    {"key": "eh_lodge_net_stack", "x": 34, "y_top": 124, "layer": "items", "base": 8, "replaces": 12},
    {"key": "eh_lodge_cask", "x": 88, "y_top": 118, "layer": "items", "base": 8, "replaces": 15},
    {"key": "eh_lodge_crate", "x": 301, "y_top": 166, "layer": "items", "base": 8, "replaces": 17},
    # Batch C: the middle three-quarter crate is now a stack of fish boxes (feet kept at 200). lodge_gb_crate1 was
    # tried for two crates and dropped: pale beige with a face-like latch band, it read as a chest to open.
    {"key": "lodge_fish_boxes1", "x": 335, "y_top": 172, "layer": "items", "base": 8, "replaces": 19},
    {"key": "eh_lodge_cask", "x": 366, "y_top": 152, "layer": "items", "base": 8, "replaces": 21},
    {"key": "eh_lodge_crate", "x": 397, "y_top": 184, "layer": "items", "base": 8, "replaces": 23},
    {"key": "eh_lodge_iron_bollard", "x": 160, "y_top": 216, "layer": "items", "base": 6, "replaces": 4},
    {"key": "eh_lodge_iron_bollard", "x": 460, "y_top": 216, "layer": "items", "base": 6, "replaces": 8},
    {"key": "eh_lodge_rope_coil", "x": 128, "y_top": 216, "layer": "items", "base": 0},
    {"key": "eh_lodge_rope_coil", "x": 432, "y_top": 216, "layer": "items", "base": 0},
    # Batch C: the bare east end. Fish boxes and a pot stack against the terrace wall (tops y >= 122, below the
    # boathouse lane y 64-118), tarpaulins and a weedy barrel lower down. Everything stays 32 px or more outside the
    # dottle slot (528-540, y 144-151) and its feet stay at y 233 or above: the kerb face starts at y 240 and the
    # animated water overlay covers y 248-307, so nothing stands on or across the water edge.
    {"key": "lodge_fish_boxes1", "x": 604, "y_top": 122, "layer": "items", "base": 8},
    {"key": "eh_lodge_pot_stack", "x": 576, "y_top": 128, "layer": "items", "base": 6},
    {"key": "lodge_tarpaulins1", "x": 576, "y_top": 188, "layer": "items", "base": 12, "inset": 2},
    {"key": "lodge_barrel1", "x": 550, "y_top": 207, "layer": "items", "base": 6},
]
PORCH_PROPS = [
    {"key": "eh_lodge_caged_lantern", "x": 120, "y_top": 21, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 241, "y_top": 21, "layer": "items", "base": 0},
    {"key": "eh_lodge_stool", "x": 152, "y_top": 192, "layer": "items", "base": 10, "replaces": 6},
    {"key": "eh_lodge_stool", "x": 184, "y_top": 192, "layer": "items", "base": 10},
    {"key": "eh_lodge_stick_stand", "x": 226, "y_top": 92, "layer": "items", "base": 6},
    {"key": "eh_lodge_cask", "x": 266, "y_top": 124, "layer": "items", "base": 8, "replaces": 8},
    # Batch C: a lifebuoy on the back wall between the notice case and the second lantern; a stack of chapel kneelers
    # by the S door (x 82, 18 px E of the N-S lane x 32-64); a dead planter and a pail in the SE corner. Urns (read as
    # breakable pots) and the pot stack (reads as a small chest here) were tried and dropped. Feet stay above y 256.
    {"key": "lodge_lifebuoy1", "x": 196, "y_top": 24, "layer": "items", "base": 0},
    {"key": "eh_lodge_kneeler_stack", "x": 82, "y_top": 210, "layer": "items", "base": 8},
    {"key": "lodge_dead_planter1", "x": 290, "y_top": 216, "layer": "items", "base": 8},
    {"key": "lodge_uc_bucket1", "x": 262, "y_top": 228, "layer": "items", "base": 6},
]

# Terrace props (A5). Two caged wall lanterns (the first has its flame on the light point (6.5, 1.5) = (208, 48)), a
# bollard and two crates by the sea wall (bases replace the old decor collisions of the same id). Nothing stands on the
# smoker's seat, the tobacco tin, the seat's stand point (128, 208) with 48 px in front of it, or the W lane; no sprite at
# the mid-floor light (5.0, 4.6), which stays a sourceless glow.
TERRACE_PROPS = [
    {"key": "eh_lodge_caged_lantern", "x": 199, "y_top": 24, "layer": "items", "base": 0},
    # A5 (549ebc081c) dropped the unlit second lantern at x 90; the one lit lantern above stays.
    {"key": "eh_lodge_iron_bollard", "x": 268, "y_top": 238, "layer": "items", "base": 6, "replaces": 8},
    # N1 (batch C): the crates moved west (40 -> 36, 78 -> 63) to clear the seat's stand point (128, 208).
    {"key": "eh_lodge_crate", "x": 36, "y_top": 244, "layer": "items", "base": 8, "replaces": 10},
    {"key": "eh_lodge_crate", "x": 63, "y_top": 246, "layer": "items", "base": 8, "replaces": 12},
    # Batch C: dead planters below the W (bar) and E (sea steps) door mouths, clear of both lanes (y 64-118), folded
    # deckchairs against the W wall, a cafe set in the SE quarter (40 px east of the tin), a rope coil by the bollard.
    {"key": "lodge_dead_planter1", "x": 38, "y_top": 124, "layer": "items", "base": 8},
    {"key": "lodge_dead_planter1", "x": 290, "y_top": 124, "layer": "items", "base": 8},
    {"key": "lodge_deckchairs1", "x": 40, "y_top": 182, "layer": "items", "base": 8},
    {"key": "lodge_cafe_set1", "x": 250, "y_top": 169, "layer": "items", "base": 10, "inset": 4},
    {"key": "lodge_rope_coil1", "x": 236, "y_top": 236, "layer": "items", "base": 0},
]
# Culvert props (A5). The cask stands south of the channel by the E wall (base replaces the old cask collision); the
# pipe run and the ladder stub hang on the rock back wall (no collision). The grille slot (6.4, 2.0) and the S and W
# lanes stay bare. No new light sprite.
CULVERT_PROPS = [
    {"key": "eh_lodge_cask", "x": 248, "y_top": 194, "layer": "items", "base": 8, "inset": 6, "replaces": 4},
    {"key": "eh_lodge_wall_conduit", "x": 112, "y_top": 30, "layer": "items", "base": 0},
    {"key": "eh_lodge_ladder_stub", "x": 240, "y_top": 26, "layer": "items", "base": 0},
    # EH2 batch D, decor only. The water overlay covers the channel (y 155-190 with its kerbs): everything stays 8 px
    # or more clear of it. The walking line from the S door to the stepping stones (x 126-152) and on to the W lane
    # stays bare, so the rubble sits east of it by the cask; a net washed up below the E grate; chains on the rock wall.
    {"key": "lodge_uc_chains1", "x": 74, "y_top": 29, "layer": "items", "base": 0},
    {"key": "lodge_uc_bucket1", "x": 286, "y_top": 96, "layer": "items", "base": 0},
    {"key": "lodge_uc_rubble1", "x": 196, "y_top": 222, "layer": "items", "base": 0},
    {"key": "lodge_uc_net1", "x": 286, "y_top": 200, "layer": "items", "base": 0},
]

# Vestry props (A6). Collision ids are the old pew collisions (13, 15 row 1; 17, 19 row 2). The pew is one 45x28 sprite
# (top-down, back rest on the south side) placed four times, the left column at x 140-185 and the right at x 209-254
# (24 px aisle at x 185-209); the sprite bottoms stay at y 175 and 225, and its collision is the lower 24 px (A6 fix). The candle
# stand's flame is on the light point (7.4, 1.4) = (236.8, 44.8): the light moved up 1.0 tile (A6 measured: at the old
# y 2.4 the box covered the respawn (7.6, 3.0) and no sideways step clears both the lectern slot and the respawn).
# The log desk is the old writing desk recoloured to dark oak (eh_lodge_writing_desk, same 44x28 footprint). Nothing in the NW corner, the S lane
# (x 32-64) or the E lane (x 260-320, y 64-118).
VESTRY_PROPS = [
    {"key": "eh_lodge_pew", "x": 140, "y_top": 147, "layer": "items", "base": 24, "inset": 3, "replaces": 13},
    {"key": "eh_lodge_pew", "x": 209, "y_top": 147, "layer": "items", "base": 24, "inset": 3, "replaces": 15},
    {"key": "eh_lodge_pew", "x": 140, "y_top": 197, "layer": "items", "base": 24, "inset": 3, "replaces": 17},
    {"key": "eh_lodge_pew", "x": 209, "y_top": 197, "layer": "items", "base": 24, "inset": 3, "replaces": 19},
    {"key": "eh_lodge_writing_desk", "x": 36, "y_top": 132, "layer": "tables", "base": 0},
    {"key": "eh_lodge_chair_stack", "x": 84, "y_top": 190, "layer": "items", "base": 10, "inset": 4},
    {"key": "eh_lodge_kneeler_stack", "x": 264, "y_top": 196, "layer": "items", "base": 10, "inset": 4},
    {"key": "spooky-candles-eh_lodge_stand", "x": 226, "y_top": 40, "layer": "items", "base": 8, "inset": 6},
    # EH2 batch D: cult hangings and the idol. Wall items stay on the face (y 12-58); nothing in the NW corner.
    {"key": "eh_lodge_side_table", "x": 69, "y_top": 34, "layer": "tables", "base": 8, "inset": 3},
    {"key": "lodge_idol1", "x": 74, "y_top": 14, "layer": "table_items", "base": 0},
    {"key": "lodge_sigil_banner1", "x": 104, "y_top": 20, "layer": "items", "base": 0},
    {"key": "lodge_weed_garland1", "x": 255, "y_top": 13, "layer": "items", "base": 0},
]
# Library props (A6). Collision ids: bookcases 2, 4, 6; globe 12; rack 14; reading table 19. The exec desk keeps the old
# collision (id 22, same footprint x 187-245). Bookcase 3 stops at x 258 so its base never reaches the E lane (x 260+).
LIBRARY_PROPS = [
    {"key": "eh_layer_c_bookcase1", "x": 66, "y_top": 7, "layer": "items", "base": 6, "inset": 2, "replaces": 2},
    {"key": "eh_layer_c_bookcase2", "x": 128, "y_top": 11, "layer": "items", "base": 6, "inset": 2, "replaces": 4},
    {"key": "eh_layer_c_bookcase3", "x": 196, "y_top": 7, "layer": "items", "base": 6, "inset": 2, "replaces": 6},
    {"key": "eh_lodge_globe", "x": 40, "y_top": 90, "layer": "items", "base": 10, "inset": 5, "replaces": 12},
    {"key": "eh_lodge_periodicals_rack", "x": 240, "y_top": 119, "layer": "items", "base": 8, "inset": 2, "replaces": 14},
    {"key": "eh_lodge_reading_table_lamp", "x": 118, "y_top": 182, "layer": "tables", "base": 22, "inset": 3, "replaces": 19},
    {"key": "eh_lodge_exec_desk", "x": 187, "y_top": 195, "layer": "tables", "base": 0},
    {"key": "eh_lodge_catalogue_desk", "x": 164, "y_top": 64, "layer": "tables", "base": 0},
    {"key": "spooky-candles-eh_lodge_candelabra", "x": 262, "y_top": 190, "layer": "items", "base": 6, "inset": 8},
    {"key": "eh_lodge_tall_lantern", "x": 292, "y_top": 195, "layer": "items", "base": 8, "inset": 5},
    # B2: the squid engraving fills the bare W back-wall corner (above the lectern cupboard at (38, 67)); a wing chair in
    # the W strip between the globe (bottom y 143) and the copier (top y 192), west of Quayle's frame (x 75+) and her
    # handbag (x 90); a stack of books on the floor by the E wall, below the periodicals rack and clear of the E lane.
    {"key": "lodge_squid_print1", "x": 28, "y_top": 20, "layer": "items", "base": 0},
    {"key": "lodge_wing_chair1", "x": 32, "y_top": 140, "layer": "items", "base": 10, "inset": 3},
    {"key": "lodge_book_stack1", "x": 290, "y_top": 160, "layer": "items", "base": 0},
]

# Undercroft props (A7). Three scripted stone pillars (20x52: a pair west, one east centred in the free gap x 564-608) stand on the back wall in rows 0-1 (y 12-64, wall layer, base 0,
# no collision), two either side of the altar run, clear of the plaque, the altars (x 192-564), the tide gate and the
# doors. The candle cluster (34x30, flame (17, 12)) stands on the free floor light (5.0, 6.5) = (160, 208), base 0:
# the combat floor takes no solids. Nothing on the hooks (x 16-41), the doormen's frames or the rite figures.
# Q7 dressing, all base 0 and all outside the arena (x 200-480, y 120-280): wall chains (230) and niche (400), an urn
# between the west pillars, a basin by the gate; bucket, net, rubble and a crate/cask/rope heap on the east side, bones SW.
UNDERCROFT_PROPS = [
    {"key": "eh_lodge_stone_pillar", "x": 100, "y_top": 12, "layer": "items", "base": 0},
    {"key": "eh_lodge_stone_pillar", "x": 150, "y_top": 12, "layer": "items", "base": 0},
    {"key": "eh_lodge_stone_pillar", "x": 586, "y_top": 12, "layer": "items", "base": 0},
    {"key": "spooky-candles-eh_lodge_cluster", "x": 143, "y_top": 196, "layer": "items", "base": 0},
    {"key": "lodge_uc_chains1", "x": 230, "y_top": 23, "layer": "items", "base": 0},
    {"key": "lodge_uc_niche1", "x": 413, "y_top": 25, "layer": "items", "base": 0},
    {"key": "lodge_uc_urn1", "x": 124, "y_top": 55, "layer": "items", "base": 0},
    {"key": "lodge_uc_basin1", "x": 440, "y_top": 67, "layer": "items", "base": 0},
    {"key": "lodge_uc_bucket1", "x": 600, "y_top": 127, "layer": "items", "base": 0},
    {"key": "lodge_uc_net1", "x": 590, "y_top": 190, "layer": "items", "base": 0},
    {"key": "lodge_uc_bones1", "x": 48, "y_top": 230, "layer": "items", "base": 0},
    {"key": "lodge_uc_rubble1", "x": 618, "y_top": 228, "layer": "items", "base": 0},
    {"key": "lodge_gb_crate1", "x": 520, "y_top": 230, "layer": "items", "base": 0},
    {"key": "lodge_gb_cask1", "x": 556, "y_top": 230, "layer": "items", "base": 0},
    {"key": "lodge_gb_rope1", "x": 500, "y_top": 150, "layer": "items", "base": 0},
]

# Foyer props (A8, all scripted from the old catalogue sprites, recoloured: tools/eh_art/make_foyer_hall_props.py). The
# four tables keep the old collisions (the old table sprites are dropped by drop_tables; ids stay). The kettle table is
# the long table: nothing stands on it and Gwen's path to (8.5, 4.5) stays open. Two caged wall lanterns have their
# flames on the twin's foyer lights (3.0, 1.4) and (8.7, 1.4). The east coat rack sits on the new east wall column.
FOYER_PROPS = [
    {"key": "eh_lodge_porter_desk", "x": 112, "y_top": 64, "layer": "tables", "base": 0},
    {"key": "eh_lodge_trestle_table", "x": 36, "y_top": 120, "layer": "tables", "base": 0},
    {"key": "eh_lodge_long_table", "x": 188, "y_top": 122, "layer": "tables", "base": 0},
    {"key": "eh_lodge_low_cupboard", "x": 126, "y_top": 221, "layer": "tables", "base": 0},
    {"key": "eh_lodge_coat_rack_b", "x": 322, "y_top": 126, "layer": "items", "base": 0},   # Batch A: off the east frame
    {"key": "eh_lodge_coat_rack", "x": 14, "y_top": 200, "layer": "items", "base": 0},
    {"key": "eh_lodge_portrait", "x": 184, "y_top": 22, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 87, "y_top": 21, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 270, "y_top": 21, "layer": "items", "base": 0},
    # Batch A (EH2): the gilt mirror on the bare west wall run (x 32-87), the barometer over the porter's desk between
    # the lantern and the tide board. No desk lamp (its only spot covers the front desk PC) and no aspidistra (the SE
    # corner is the key safe's drawn box, the SW corner the S door's walk-in line). in the SE corner, south of the safe and east of the AV cupboard, clear of Gwen's path to the kettle.
    # R1 fix: the mirror moves off the N door (x 32-64) into the gap between the west lantern and the tide board; the
    # barometer moves west of that lantern (x 66-80, 80 px from the tide board), clear of the door.
    {"key": "lodge_gilt_mirror1", "x": 113, "y_top": 22, "layer": "items", "base": 0},
    {"key": "lodge_barometer1", "x": 66, "y_top": 22, "layer": "items", "base": 0},
]
# Hall props (A8). The AV table keeps the old collision; the pew replaces the old pew-row collision (id 13). One caged
# lantern west of the sea window (flame on the twin's hall light (2.5, 1.4)). One only: the window frame (x 134-186),
# Menon's frame (x 197-277) and the NE door corner (x >= 288) leave no 18 px gap for an east one. No portrait: Menon's frame and the lanterns leave no clear wall.
HALL_PROPS = [
    {"key": "eh_lodge_wide_table", "x": 108, "y_top": 121, "layer": "tables", "base": 0},
    {"key": "eh_lodge_pew", "x": 40, "y_top": 130, "layer": "items", "base": 24, "inset": 3, "replaces": 13},
    {"key": "eh_lodge_caged_lantern", "x": 71, "y_top": 21, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 231, "y_top": 21, "layer": "items", "base": 0},
    # No picture between the sea window and the E lantern: the scenario's flood alarm panel hangs there (x 184-217).
    # B2: the sigil banner hangs over the lectern (x 106-126, bottom y 58: clear of the wall-top strip, its fringe behind the lectern slot at y 51.2), east
    # of the N door corner (x 32-64); a second past master (lodge_portrait2) between the E lantern and the NE door corner.
    {"key": "lodge_sigil_banner1", "x": 106, "y_top": 20, "layer": "items", "base": 0},
    {"key": "lodge_portrait2", "x": 253, "y_top": 20, "layer": "items", "base": 0},
]

# Bar props (A9; tools/eh_art/make_bar_office_cloak_props.py, all scripted). The counter, back shelf and the three round
# tables keep the old table collisions (ids 13, 7, 19, 22, 28: the old table sprites go through drop_tables). The spirits
# rack replaces the old drinks cabinet collision (id 10, rect (172, 91, 40, 8): x, y, w, h); the till (x 154) stands just
# west of it. Four chairs are new collisions (base 8). Two caged wall lanterns flank the back bar (flames on the twin's
# bar lights (2.8, 1.4) and (8.2, 1.4)); the portrait and dartboard hang between them with 4 px or more of wall between
# boxes. Nothing stands in the W lane (x 32-92, y 64-118) or the E lane (x 260-320, y 64-118).
BAR_PROPS = [
    {"key": "eh_lodge_serving_counter", "x": 112, "y_top": 110, "layer": "tables", "base": 0},
    {"key": "eh_lodge_back_shelf", "x": 92, "y_top": 64, "layer": "tables", "base": 0},
    {"key": "eh_lodge_spirits_rack", "x": 170, "y_top": 53, "layer": "items", "base": 8, "inset": 2, "replaces": 10},
    {"key": "eh_lodge_round_table", "x": 140, "y_top": 184, "layer": "tables", "base": 0},
    {"key": "eh_lodge_round_table", "x": 96, "y_top": 206, "layer": "tables", "base": 0},
    {"key": "eh_lodge_round_table", "x": 189, "y_top": 206, "layer": "tables", "base": 0},
    {"key": "eh_lodge_snug_chair_e", "x": 80, "y_top": 216, "layer": "items", "base": 8, "inset": 3},
    {"key": "eh_lodge_snug_chair_w", "x": 134, "y_top": 210, "layer": "items", "base": 8, "inset": 3},
    {"key": "eh_lodge_snug_chair_e", "x": 173, "y_top": 208, "layer": "items", "base": 8, "inset": 3},
    {"key": "eh_lodge_snug_chair_w", "x": 225, "y_top": 208, "layer": "items", "base": 8, "inset": 3},
    {"key": "eh_lodge_dartboard_old", "x": 216, "y_top": 26, "layer": "items", "base": 0},
    {"key": "eh_lodge_painting_sea", "x": 104, "y_top": 25, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 81, "y_top": 21, "layer": "items", "base": 0},
    {"key": "eh_lodge_caged_lantern", "x": 253, "y_top": 21, "layer": "items", "base": 0},
    # B2: harbour-pub dressing. Net with glass floats on the back wall between the painting (x 104-132) and the dartboard
    # (x 216-232), 11 px or more of wall each side and 4 px above the spirits rack's bottles (the W corner left it
    # touching the lantern at x 81), the
    # weedy lifebuoy in the E corner (the room's one odd thing), pewter tankards on the back shelf between the kettle
    # (x 96-111) and the till (x 154), 2 px clear of the painting, a settle against the E wall south of Wrona's duffel (244, 200) and a barrel in
    # the SW corner below Oduya's briefcase. Nothing in the lanes, the counter front (y 140-176) or the hidden rows.
    {"key": "lodge_float_net1", "x": 144, "y_top": 12, "layer": "items", "base": 0},
    {"key": "lodge_lifebuoy1", "x": 290, "y_top": 25, "layer": "items", "base": 0},
    {"key": "lodge_tankards1", "x": 122, "y_top": 61, "layer": "table_items", "base": 0},
    {"key": "eh_lodge_settle", "x": 258, "y_top": 224, "layer": "items", "base": 10, "inset": 3},
    {"key": "lodge_barrel1", "x": 38, "y_top": 228, "layer": "items", "base": 8, "inset": 3},
]
# Office props (A9). The desk, side table and Siobhan's fixed chair keep their old footprints and collisions (her catch
# zone and sight lines do not change); the old chair is an object, not decor, so it stays. The filing cabinet and
# bookcase replace the old collisions 17 and 19. The sash window and portrait hang on the back wall. No lantern: the
# office light (173, 83) is a sourceless desk glow. The shell's rug is RUG_BOX (98, 105, 93, 51) (x, y, w, h), under Siobhan's chair.
OFFICE_PROPS = [
    {"key": "eh_lodge_secretary_desk", "x": 96, "y_top": 64, "layer": "tables", "base": 0},
    {"key": "eh_lodge_side_table", "x": 196, "y_top": 132, "layer": "tables", "base": 0},
    {"key": "eh_lodge_filing_cabinet_oak", "x": 258, "y_top": 155, "layer": "items", "base": 8, "inset": 2, "replaces": 17},
    {"key": "eh_lodge_bookcase_low", "x": 40, "y_top": 150, "layer": "items", "base": 6, "inset": 2, "replaces": 19},
    {"key": "eh_lodge_sash_window", "x": 40, "y_top": 19, "layer": "items", "base": 0},
    # Batch A (EH2): the mounted conger eel over the desk, clear of Siobhan's wall post-it (x about 92); the sea painting
    # moves east of it; the pressed seaweed frame hangs east of the door controller slot.
    {"key": "lodge_conger_eel1", "x": 124, "y_top": 19, "layer": "items", "base": 0},
    {"key": "eh_lodge_painting_sea", "x": 204, "y_top": 19, "layer": "items", "base": 0},
    {"key": "lodge_seaweed_frame1", "x": 272, "y_top": 19, "layer": "items", "base": 0},
    # the bare south-west quarter: a chaise longue and a wicker basket, well south of her catch zone (48 px round
    # (128, 141)) and out of her lines to the desk, drawer and E door
    {"key": "lodge_chaise1", "x": 58, "y_top": 207, "layer": "items", "base": 14, "inset": 4},
    {"key": "lodge_wicker_basket1", "x": 123, "y_top": 238, "layer": "items", "base": 0},
]
# Cloakroom props (A9). The peg board and three cloaks (one hooded, faceless, static, never tappable) hang on the back
# wall clear of the lantern-free plaster; the shell's dark floor grating (x 36-92, y 70-110) lies in the W lane, flat, no
# collision. The low cupboard (old credenza) and settle (old seat) keep the old collisions 12 and 16. The boot rack lies
# well east of the coat tree box (x 251-272, y 99-144) and south of it.
CLOAK_PROPS = [
    {"key": "eh_lodge_peg_board", "x": 136, "y_top": 15, "layer": "items", "base": 0},
    {"key": "eh_lodge_hanging_cloak_a", "x": 140, "y_top": 24, "layer": "items", "base": 0},
    {"key": "eh_lodge_hanging_cloak_hooded", "x": 162, "y_top": 24, "layer": "items", "base": 0},
    {"key": "eh_lodge_hanging_cloak_b", "x": 196, "y_top": 24, "layer": "items", "base": 0},
    {"key": "eh_lodge_low_cupboard", "x": 222, "y_top": 34, "layer": "tables", "base": 0},
    {"key": "eh_lodge_settle", "x": 120, "y_top": 112, "layer": "tables", "base": 0},
    {"key": "eh_lodge_boot_rack", "x": 276, "y_top": 160, "layer": "items", "base": 6},
    # Batch A (EH2): the bowler-hat shelf fills the bare west wall run (west of the Umbrella slot at x 108); black
    # galoshes stand by the boot rack, south of the coat tree box (x 251-272, y 99-144). The foyer has the mirror.
    {"key": "lodge_bowler_shelf1", "x": 38, "y_top": 16, "layer": "items", "base": 0},
    {"key": "lodge_galoshes1", "x": 256, "y_top": 158, "layer": "items", "base": 0},
]

ART = {
    "lodge_quay":     {"old": "room_lodge_quay",      "type": "room_eh_lodge_quay",      "old_w": 20, "w": 21, "h": 10, "shell": "room_eh_lodge_quay", "props": QUAY_PROPS},
    "lodge_porch":     {"old": "room_lodge_porch",     "type": "room_eh_lodge_porch",     "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_porch", "props": PORCH_PROPS},
    "lodge_terrace":   {"old": "room_lodge_terrace",   "type": "room_eh_lodge_terrace",   "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_terrace", "props": TERRACE_PROPS},
    "lodge_sea_steps": {"old": "room_lodge_sea_steps", "type": "room_eh_lodge_sea_steps", "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_sea_steps", "props": SEA_STEPS_PROPS},
    "lodge_culvert":   {"old": "room_lodge_culvert",   "type": "room_eh_lodge_culvert",   "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_culvert", "props": CULVERT_PROPS},
    "lodge_vestry":    {"old": "room_lodge_vestry",    "type": "room_eh_lodge_vestry",    "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_vestry", "props": VESTRY_PROPS, "drop_tables": ("lodge_writing_desk1",)},
    "lodge_library":   {"old": "room_lodge_library",   "type": "room_eh_lodge_library",   "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_library", "props": LIBRARY_PROPS, "drop_tables": ("smalldesk1", "lw_oval_table1", "exec_desk_mahogany1")},
    "lodge_undercroft": {"old": "room_lodge_undercroft", "type": "room_eh_lodge_undercroft", "old_w": 20, "w": 21, "h": 10, "shell": "room_eh_lodge_undercroft", "props": UNDERCROFT_PROPS},
    # the bar. A9 fix 2 (B1): the A9 art lives in its OWN twin-only type, room_eh_lodge_taproom, because the real
    # eh_lodge erb still uses room_eh_lodge_bar (A5: 11 wide, old decor, no new art; see LEGACY_ART below) and the
    # real lodge must not change until B4 switches it (H/DOOR_DRIFT_FOR_58.md).
    "lodge_bar":       {"old": "room_lodge_bar",       "type": "room_eh_lodge_taproom",   "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_taproom", "props": BAR_PROPS, "drop_tables": ("lw_credenza1", "lodge_gb_bar_counter1", "cafe_table_round1")},
    # phase 3 (approved, held until A8/A9)
    "lodge_foyer":     {"old": "room_lodge_foyer",     "type": "room_eh_lodge_foyer",     "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_foyer", "props": FOYER_PROPS, "drop_tables": ("lodge_gb_porter_desk1", "lodge_gb_raffle_table1", "lodge_gb_long_table1", "exec_desk_mahogany1")},
    "lodge_hall":      {"old": "room_lodge_hall",      "type": "room_eh_lodge_hall",      "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_hall", "props": HALL_PROPS, "drop_tables": ("lodge_gb_wide_table1",)},
    "lodge_office":    {"old": "room_lodge_office",    "type": "room_eh_lodge_office",    "old_w": 10, "w": 11, "h": 10, "shell": "room_eh_lodge_office", "props": OFFICE_PROPS, "drop_tables": ("lodge_gb_wide_table1", "smalldesk2")},
    "lodge_cloakroom": {"old": "room_lodge_cloakroom", "type": "room_eh_lodge_cloakroom", "old_w": 10, "w": 11, "h": 6,  "shell": "room_eh_lodge_cloakroom", "props": CLOAK_PROPS, "drop_tables": ("lw_credenza1", "lodge_gb_bench1")},
}
ART_BY_TYPE = {v["type"]: k for k, v in ART.items()}

# Art types the REAL eh_lodge uses that the twin has replaced with a newer type: scenario room id -> spec. Only the bar
# (A5, main 409e5ad860): 11 wide, old decor kept, no shell, no props. Its map files in assets/rooms are main's and
# must stay byte-identical until B4; build_art(..., spec=LEGACY_ART[...]) rebuilds them exactly.
LEGACY_ART = {
    "lodge_bar": {"old": "room_lodge_bar", "type": "room_eh_lodge_bar", "old_w": 10, "w": 11, "h": 10, "shell": None, "props": [], "keep_decor": True},
}

# The light moves agreed with 58 (plan section 2 step 4): (room, light index) -> new (x, y) in tiles.
LIGHT_MOVES = {
    ("lodge_quay", 0): (7.5, 2.8),
    ("lodge_quay", 1): (14.3, 2.8),
    ("lodge_sea_steps", 0): (3.6, 1.1),
    ("lodge_sea_steps", 1): (7.1, 1.1),
    # A6 measured: the vestry candle stand's light moves up 1.0 tile (y 2.4 -> 1.4). At (7.4, 2.4) its 23x39 box
    # (x 226-249, y 72-111) covers the respawn (7.6, 3.0); no sideways step clears the lectern slot (x 182-212) and
    # the respawn together, and east runs into the E lane. Base lights and the variant copy move together.
    ("lodge_vestry", 0): (7.4, 1.4),
}
# Sea steps: the lights sit 1.1 tiles down (35 px), so the full 16x35 torch hangs at box y 26-61 (owner pick, 15 Dec).
# Vestry: the candle light moves up 1.0 tile (A6, measured); the torch light at (150, 64) stays a sourceless glow.

# The library block of the TEST scenario only (the real eh_lodge gets it in B2): a dim warm room lit by the reading lamp
# (automatic emitter, no entry here), the candelabra (`emitters`, the vestry form), the tall lantern and the exec desk.
TEST_LIGHTING = {
    # A8: the foyer's lights (new block, twin only: B4 needs EH1/58's OK). Two caged wall lanterns on the back wall;
    # the ambient is no darker than the porch's (#5c6c92) so the first room indoors stays easy to read.
    "lodge_foyer": {
        "mode": "on", "panels": False, "ambient": "#6a6c8a",
        "lights": [
            {"x": 3.0, "y": 1.4, "color": "#ffd9a0", "radius": 100, "intensity": 0.55},    # west lantern flame (96, 45)
            {"x": 8.7, "y": 1.4, "color": "#ffd9a0", "radius": 100, "intensity": 0.55},    # east lantern flame (278, 45)
        ],
    },
    "lodge_library": {
        "mode": "on", "panels": False, "ambient": "#6e625c",
        "lights": [
            {"x": 8.6, "y": 6.09, "color": "#ffb066", "radius": 90, "intensity": 0.5},     # candelabra flame (275, 195)
            {"x": 9.47, "y": 7.13, "color": "#ffb066", "radius": 70, "intensity": 0.4},    # tall lantern flame (303, 228)
            {"x": 6.75, "y": 7.0, "color": "#ffc27a", "radius": 70, "intensity": 0.4},     # pool on the exec desk
        ],
        "emitters": {"spooky-candles": [{"color": "#ffb066", "radius": 26, "intensity": 0.6, "effect": "fire",
                                         "flames": 3, "above": True, "floorTint": 0.1}]},
    },
}

# A8: lights ADDED to a room's real lighting block in the twin (the real block keeps its own lights, indices 0..n-1;
# these append). The hall's two lantern lights flank the sea window and Menon's frame. A8 fix M4: intensity 0.55 (was 0.45) stands in for a lower ambient: the real hall ambient (#b6b2b8, luma 179) is kept above the luma-175 floor of the L7L lighting review.
TEST_LIGHTING_EXTRA = {
    "lodge_hall": {"lights": [
        {"x": 2.5, "y": 1.4, "color": "#ffd9a0", "radius": 70, "intensity": 0.55},         # west lantern flame (80, 45)
        {"x": 7.5, "y": 1.4, "color": "#ffd9a0", "radius": 70, "intensity": 0.55},         # east lantern flame (240, 45)
    ]},
    # A9 (EH2 Q1 (a), twin only, B4 needs EH1/58's OK): the bar's two caged lanterns either side of the back bar, indices
    # 2 and 3 after the real block's two lights. Listed in H/DOOR_DRIFT_FOR_58.md.
    "lodge_bar": {"lights": [
        {"x": 2.8, "y": 1.4, "color": "#ffd9a0", "radius": 70, "intensity": 0.5},          # west lantern flame (90, 45)
        {"x": 8.2, "y": 1.4, "color": "#ffd9a0", "radius": 70, "intensity": 0.5},          # east lantern flame (262, 45)
    ]},
}

# A6 fix 2: lighting.js centres an emitter's glow and flame tongues on the OBJECT'S CENTRE (+ offsetX/offsetY), not on
# the flame. A tall candle prop's flames are near its top, so without an offset the glow sat at the cups and arms. These
# offsets (px from the sprite centre) put the glow on the flame: flame y minus half the sprite height. Keyed by room,
# then by the emitter key (texture-key prefix). The real eh_lodge vestry needs the same offsetY in B2.
EMITTER_OFFSETS = {
    # radius 26: lighting.js spreads the flame tongues +-0.45 * radius sideways; the inherited 46 (variant 34) put one
    # 18 px clear of the stand in the proof2 lit shot. 26 keeps them inside the 23 px sprite, as in the library.
    "lodge_vestry": {"spooky-candles": {"offsetY": -14, "radius": 26}},   # stand 23x39, flame (11, 5): 5 - 19.5 = -14.5
    "lodge_library": {"spooky-candles": {"offsetY": -25}},     # candelabra 25x60, flame (13, 5): 5 - 30
    # A7: cluster 34x30, flame (17, 12): 12 - 15 = -3. Radius 36 keeps the flame tongues (+-0.45 * radius = 16 px) inside
    # the 34 px sprite (the real block says 42, which would put them 19 px out).
    "lodge_undercroft": {"spooky-candles": {"offsetY": -3, "radius": 36}},
}


def anchor_emitters(room_id, lighting):
    """A deep copy of a room's `lighting` with EMITTER_OFFSETS merged into the matching emitter entries of the base
    block and of every variant (same keys, so a variant's glow stays on its flame)."""
    import copy
    out = copy.deepcopy(lighting)
    if not out:
        return out
    for blk in [out] + list(out.get("variants", [])):
        for key, off in EMITTER_OFFSETS.get(room_id, {}).items():
            for d in (blk.get("emitters", {}).get(key) or []):
                d.update(off)
    return out


def placed_fixture_points(room_id, fx, lighting):
    """What the engine draws for a fixture, from the PLACED prop (not from the light point): the flame point
    (slot x + flame, y_top + flame), and the emitter glow centre (sprite centre + offsets) when the fixture key matches an
    emitter of `lighting`, else None. Room-local px."""
    prop = next(p for p in ART[room_id]["props"] if p["key"] == fx["key"])
    w, h = fx["size"]
    flame = (prop["x"] + fx["flame"][0], prop["y_top"] + fx["flame"][1])
    glow = None
    for key, defs in (lighting.get("emitters") or {}).items():
        if fx["key"].startswith(key) and defs:
            d = defs[0]
            glow = (prop["x"] + w / 2 + d.get("offsetX", 0), prop["y_top"] + h / 2 + d.get("offsetY", 0))
    return flame, glow


# A respawn checkpoint a painted fixture must not cover (room-local px, a 20 x 32 player body centred on the point).
RESPAWNS = {"lodge_vestry": (7.6 * TILE, 3.0 * TILE)}

# Bands the fixtures must keep clear that the map does not show (room-local px, (x, y, w, h)).
# Quay net-mender patrol: y 4.8 tiles from x 5 to 13, a tile either side (plan section 2 table).
PATROL_BANDS = {"lodge_quay": [(5 * TILE, int(4.8 * TILE) - TILE, 8 * TILE, 2 * TILE)]}
# The quay is the south room of an open join with the porch: its rows y 0-64 show the porch and stay unpainted.
OPEN_JOIN_BANDS = {"lodge_quay": [(0, 0, 352, OVERLAP_PX)]}

# Fixtures (lantern, torch, candle boxes against light points; plan section 2 step 4). `flame` is the flame centre
# inside the sprite (px from its top-left, measured on the A2a art). `kind` wall: the box stays on the back wall
# (y 0-64) and its flame is within 8 px of the light point. `kind` floor: the flame is at the point (2 px) and a base
# collision rect stands under it. `place` is how the box is placed: "flame" puts the flame on the light point,
# (x, y) gives a box top-left in px. `expect` is None, or a short reason when the check is known to fail today.
FIXTURES = {
    "lodge_quay": [
        # A4: the storm lantern (24x41, flame centre (12, 24)) replaces the pole lantern; the lights moved 0.3 tile
        # down (y 2.8 = 89.6 px) so the box clears the open join rows (box top y 65.6)
        {"id": "harbour_lantern_1", "key": "eh_lodge_storm_lantern", "size": (24, 41), "flame": (12, 24), "kind": "floor", "light": 0, "place": "flame", "base": 8, "expect": None},
        {"id": "harbour_lantern_2", "key": "eh_lodge_storm_lantern", "size": (24, 41), "flame": (12, 24), "kind": "floor", "light": 1, "place": "flame", "base": 8, "expect": None},
    ],
    "lodge_vestry": [
        {"id": "candle_stand", "key": "spooky-candles-eh_lodge_stand", "size": (23, 39), "flame": (11, 5), "kind": "floor", "light": 0, "place": "flame", "base": 8, "expect": None},
    ],
    # A6: the library's lights are in TEST_LIGHTING (the real eh_lodge gets its block in B2). The reading lamp is lit by
    # lighting.js's automatic "lamp" emitter and has no `lights` entry.
    "lodge_library": [
        {"id": "candelabra", "key": "spooky-candles-eh_lodge_candelabra", "size": (25, 60), "flame": (13, 5), "kind": "floor", "light": 0, "place": "flame", "base": 6, "expect": None},
        {"id": "tall_lantern", "key": "eh_lodge_tall_lantern", "size": (26, 51), "flame": (11, 33), "kind": "floor", "light": 1, "place": "flame", "base": 8, "expect": None},
    ],
    "lodge_undercroft": [
        # A7: the cluster (34x30, flame (17, 12)) on the free floor light L3 (5.0, 6.5); base 0, no floor solid
        {"id": "candle_cluster", "key": "spooky-candles-eh_lodge_cluster", "size": (34, 30), "flame": (17, 12), "kind": "floor", "light": 3, "place": "flame", "base": 0, "expect": None},
    ],
    "lodge_sea_steps": [
        # A3 torch (owner pick, 15 Dec): the full A2a torch (16x35, flame centre (10, 9)) on the back wall, flame on the
        # light point at y 1.1 tiles (35 px), box y 26-61.
        {"id": "torch_1", "key": "torch-eh_lodge_wall", "size": (16, 35), "flame": (10, 9), "kind": "wall", "light": 0, "place": "flame", "base": 0, "expect": None},
        {"id": "torch_2", "key": "torch-eh_lodge_wall", "size": (16, 35), "flame": (10, 9), "kind": "wall", "light": 1, "place": "flame", "base": 0, "expect": None},
    ],
    # Planned boxes from the plan (no sprite yet): box top-left and flame inside it.
    "lodge_porch": [
        {"id": "caged_lantern_1", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 0, "place": "flame", "base": 0, "expect": None},
        {"id": "caged_lantern_2", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 1, "place": "flame", "base": 0, "expect": None},
    ],
    "lodge_foyer": [
        {"id": "caged_lantern_1", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 0, "place": "flame", "base": 0, "expect": None},
        {"id": "caged_lantern_2", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 1, "place": "flame", "base": 0, "expect": None},
    ],
    "lodge_hall": [
        {"id": "caged_lantern_1", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 1, "place": "flame", "base": 0, "expect": None},
        {"id": "caged_lantern_2", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 2, "place": "flame", "base": 0, "expect": None},
    ],
    "lodge_bar": [
        # A9: two caged lanterns on the back wall, flames on the twin's added bar lights 2 (90, 45) and 3 (262, 45)
        {"id": "caged_lantern_1", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 2, "place": "flame", "base": 0, "expect": None},
        {"id": "caged_lantern_2", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 3, "place": "flame", "base": 0, "expect": None},
    ],
    "lodge_terrace": [
        # A5: the caged lantern (18x36, flame (9, 24)) on the back wall, flame on the light point (208, 48): box y 24-60
        {"id": "wall_lantern", "key": "eh_lodge_caged_lantern", "size": (18, 36), "flame": (9, 24), "kind": "wall", "light": 0, "place": "flame", "base": 0, "expect": None},
    ],
}

# One-line looks of the new prop keys, for the echo check (plan section 2 step 6). Keys come from A2a.
PROP_LOOKS = {
    "spooky-candles-eh_lodge_stand": "iron candle stand with a few lit candles",
    "spooky-candles-eh_lodge_cluster": "cluster of lit candles, wax run down",
    "torch-eh_lodge_wall": "torch on an iron bracket",
    "torch-eh_lodge_wall_short": "short torch on an iron bracket",
    "eh_lodge_stone_pillar": "plain round stone pillar",
    "eh_lodge_iron_bollard": "short iron bollard, plain and unmarked",
    "eh_lodge_crate": "plain wooden crate, weathered",
    "eh_lodge_pot_stack": "stack of netted lobster creels",
    "eh_lodge_rope_coil": "coil of old rope",
    "eh_lodge_iron_pole_lantern": "iron pole lantern on a short standard",
    "eh_lodge_storm_lantern": "lit iron storm lantern on the ground",
    "eh_lodge_caged_lantern": "small caged iron lantern, lit",
    "eh_lodge_net_stack": "heap of old fishing net",
    "eh_lodge_cask": "hooped wooden cask",
    "eh_lodge_stool": "three-legged wooden stool",
    "eh_lodge_stick_stand": "stand of walking sticks and boathooks",
    "eh_lodge_wall_conduit": "run of rusty iron conduit on two brackets",
    "eh_lodge_ladder_stub": "short rusty iron ladder bolted to the rock",
    "eh_lodge_pew": "dark wooden chapel pew",
    "eh_lodge_kneeler_stack": "stack of worn padded kneelers",
    "eh_lodge_chair_stack": "stack of folding wooden chairs",
    "eh_lodge_reading_table_lamp": "reading table with open pages and a green shaded reading lamp",
    "eh_lodge_tall_lantern": "tall iron lantern with a lit candle",
    "eh_lodge_periodicals_rack": "wooden stand of old journals",
    "eh_lodge_globe": "old globe on a wooden stand",
    "eh_lodge_exec_desk": "dark wooden desk with a quill and papers",
    "eh_lodge_exec_desk_bare": "dark wooden desk with a bare top",
    "eh_lodge_catalogue_desk": "small dark oak desk",
    "eh_lodge_porter_desk": "long dark oak desk, bare top",
    "eh_lodge_trestle_table": "dark oak trestle table with a plain dark cloth",
    "eh_lodge_long_table": "long dark oak table with a plain dark cloth",
    "eh_lodge_wide_table": "wide dark oak table with a plain dark cloth",
    "eh_lodge_coat_rack": "row of iron pegs with a dark garment hanging",
    "eh_lodge_coat_rack_b": "row of iron pegs with a dark garment hanging",
    "eh_lodge_portrait": "dark framed oil painting of a shadowed sitter",
    "eh_lodge_writing_desk": "small dark oak writing desk",
    "spooky-candles-eh_lodge_candelabra": "tall iron candelabra with three lit candles",
    # A9 bar, office, cloakroom
    "eh_lodge_serving_counter": "long dark oak counter with a scarred top",
    "eh_lodge_back_shelf": "dark oak unit with plain doors",
    "eh_lodge_spirits_rack": "tiers of dusty dark bottles",
    "eh_lodge_round_table": "small round dark oak table",
    "eh_lodge_snug_chair_e": "dark oak chair with an oxblood seat",
    "eh_lodge_snug_chair_w": "dark oak chair with an oxblood seat",
    "eh_lodge_dartboard_old": "old cracked dartboard",
    "eh_lodge_secretary_desk": "dark oak desk with a leather inlay and a bare top",
    "eh_lodge_side_table": "small dark oak table",
    "eh_lodge_filing_cabinet_oak": "tall narrow oak unit with small handles",
    "eh_lodge_bookcase_low": "low oak bookcase of ledgers, no labels",
    "eh_lodge_sash_window": "black night window with clean dark glass",
    "eh_lodge_painting_sea": "dim framed oil painting of a moonlit sea",
    "eh_lodge_peg_board": "dark oak plank with iron pegs",
    "eh_lodge_hanging_cloak_a": "long dark garment hanging from a peg",
    "eh_lodge_hanging_cloak_b": "long dark garment hanging from a peg",
    "eh_lodge_hanging_cloak_hooded": "long dark hooded garment hanging from a peg",
    "eh_lodge_low_cupboard": "low dark oak unit with plain doors",
    "eh_lodge_settle": "high-backed dark oak settle",
    "eh_lodge_boot_rack": "low slatted oak stand for wet boots",
    # Batch 0 room props
    "lodge_barometer1": "banjo barometer in dark oak, blank dial",
    "lodge_gilt_mirror1": "gilt mirror gone green-black",
    "lodge_aspidistra1": "aspidistra in a tarnished pot",
    "lodge_squid_print1": "framed old engraving of a squid",
    "lodge_portrait2": "dim oil painting of an elderly woman in black",
    "lodge_wing_chair1": "worn green wing armchair",
    "lodge_dead_planter1": "stone planter with a dead shrub",
    "lodge_seaweed_frame1": "framed pressed seaweed",
    "lodge_lifebuoy1": "blank weedy lifebuoy",
    "lodge_book_stack1": "small pile of old books",
    "lodge_fish_boxes1": "stacked wooden fish boxes",
    "lodge_tankards1": "row of pewter tankards",
    "lodge_deckchairs1": "folded wooden deckchairs",
    "lodge_idol1": "small carved octopus idol",
    "lodge_rope_coil1": "coil of tarred rope",
    "lodge_barrel1": "weedy old barrel",
    "lodge_desk_lamp1": "green-shaded desk lamp",
    "lodge_wicker_basket1": "small wicker basket",
    "lodge_galoshes1": "pair of black rubber boots",
    "lodge_conger_eel1": "stuffed conger eel mounted on dark oak",
    "lodge_chaise1": "faded green velvet chaise longue",
    "lodge_tarpaulins1": "folded green tarpaulins tied with rope",
    "lodge_cafe_set1": "iron cafe table and two chairs, peeling green paint",
    "lodge_lost_box1": "open crate of forgotten gloves, scarves and a hat",
    "lodge_float_net1": "fishing net hung with green and amber floats",
    "lodge_bowler_shelf1": "row of dusty bowler hats on oak brackets",
    "lodge_weed_garland1": "garland of dried seaweed",
}
# Generic furniture words that really occur in object names, with the reason each is allowed. Never `bench`
# (a terrace puzzle object: a prop must not echo it) and never `post` (the tide post).
ECHO_ALLOW = {
    "net": "occupation of the quay NPC, no puzzle role",
    "desk": "furniture word (porter desk, AV desk, writing desk), no clue attached",
    "stand": "furniture word (visitors stand, candle stand, lantern standard)",
    "table": "furniture word (hall tables, reading table)",
    "crate": "plain storage, no object carries the word",
    "cask": "plain storage, no object carries the word",
}
ECHO_IGNORE = {"a", "an", "the", "of", "on", "in", "with", "and", "to", "for", "eh", "lodge", "as", "type"}


def _png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return _struct.unpack(">II", head[16:24])


def _layer(room, name):
    return next(layer for layer in room["layers"] if layer["name"] == name)


def _widen(room, w):
    """Widen a built room map from its width to `w` tiles: the new floor columns copy the old second-to-last
    column (walls and room layers) and the old last column (the east wall) moves to the new last column; the doors
    layer gets nothing in the new floor columns. Objects do not move: every slot, NPC and light keeps its tile
    position (the plan's stacking rule; the make_sloped_rooms.py widen_walls method). Returns the room."""
    old_w, h = room["width"], room["height"]
    if w == old_w:
        return room
    assert w > old_w, (w, old_w)

    def src(c, is_doors):
        if c < old_w - 1:
            return c
        if c == w - 1:
            return old_w - 1
        return None if is_doors else old_w - 2

    for layer in room["layers"]:
        if layer["type"] != "tilelayer":
            continue
        is_doors = layer["name"] == "doors"
        old = layer["data"]
        assert len(old) == old_w * h, (layer["name"], len(old))
        out = []
        for row in range(h):
            for c in range(w):
                sc = src(c, is_doors)
                out.append(0 if sc is None else old[row * old_w + sc])
        layer["data"] = out
        layer["width"] = w
    room["width"] = w
    return room


def _use_shell(room, shell, w, h, tiles_dir=None):
    """Point the `room` tile layer at a single new shell sheet (w*32 x h*32, identity gids), the way
    make_sloped_rooms.py does. The old room tilesets are replaced; the other tilesets keep their gids."""
    tiles_dir = tiles_dir or TILES_DIR
    path = _os.path.join(tiles_dir, shell + ".png")
    assert _png_size(path) == (w * TILE, h * TILE), (shell, _png_size(path), (w * TILE, h * TILE))
    keep = [t for t in room["tilesets"] if not t.get("image", "").endswith(tuple(f"/{n}.png" for n in _sheet_names(room)))]
    first = _prop_gid_base(room)
    keep.append({"columns": w, "firstgid": first, "image": f"../tiles/rooms/{shell}.png", "imageheight": h * TILE,
                 "imagewidth": w * TILE, "margin": 0, "name": shell, "spacing": 0, "tilecount": w * h,
                 "tileheight": TILE, "tilewidth": TILE})
    room["tilesets"] = keep
    _layer(room, "room")["data"] = [first + r * w + c for r in range(h) for c in range(w)]
    return room


def _sheet_names(room):
    """Names of the lodge sheets a built room uses (its old per-room sheet and any east half)."""
    return [n for n in (ts.get("name", "") for ts in room["tilesets"]) if n.startswith("room_lodge_")]


def _gid_extent(ts):
    """How many gids a tileset occupies. A collection tileset (`tiles` with image per tile) spans its highest tile
    id + 1, which can exceed `tilecount` (objects/hospital_extras: ids to 751, tilecount 742)."""
    ids = [t["id"] for t in ts.get("tiles", []) if "id" in t]
    return max(ts.get("tilecount", 0), (max(ids) + 1) if ids else 0)


def _prop_gid_base(room):
    return max(t["firstgid"] + _gid_extent(t) for t in room["tilesets"])


def _art_props(r, room, spec=None, objects_dir=None):
    """Write the painted props of `spec["props"]` into a built room as tile objects of one collection tileset
    (`eh_lodge_props`, the make_layer_rooms.py pattern). Each prop is {key, x, y_top, layer: items|tables,
    base: px of collision under it (0 = none)}; sizes come from the PNG on disk, never from the table, so a prop
    that is the wrong size cannot be placed. Returns the list of placed (key, x, y_top, w, h) for the tests. A prop
    ALSO needs one load.image in game.js, in the commit that adds its PNG (review R3 m2)."""
    spec = spec if spec is not None else ART[_room_id_of(room)]
    props = spec.get("props") or []
    if not props:
        return []
    objects_dir = objects_dir or OBJECTS_DIR
    keys = sorted({p["key"] for p in props})
    sizes = {k: _png_size(_os.path.join(objects_dir, k + ".png")) for k in keys}
    base = _prop_gid_base(room)
    gid_of = {k: base + i for i, k in enumerate(keys)}
    room["tilesets"].append({
        "columns": 0, "firstgid": base, "grid": {"height": 1, "orientation": "orthogonal", "width": 1}, "margin": 0,
        "name": "objects/eh_lodge_props", "spacing": 0, "tilecount": len(keys),
        "tileheight": max(sizes[k][1] for k in keys), "tilewidth": max(sizes[k][0] for k in keys),
        "tiles": [{"id": i, "image": f"../objects/{k}.png", "imageheight": sizes[k][1], "imagewidth": sizes[k][0]}
                  for i, k in enumerate(keys)],
    })
    placed = []
    for p in props:
        w, h = sizes[p["key"]]
        oid = room["nextobjectid"]
        room["nextobjectid"] = oid + 1
        _layer(room, p.get("layer", "items"))["objects"].append(
            {"gid": gid_of[p["key"]], "height": h, "id": oid, "name": "", "rotation": 0, "type": "", "visible": True,
             "width": w, "x": float(p["x"]), "y": float(p["y_top"] + h)})   # Tiled y is the bottom edge
        base_rect = None
        if p.get("base"):
            inset = p.get("inset", 1)
            base_rect = (float(p["x"] + inset), float(p["y_top"] + h - p["base"]), float(w - 2 * inset), float(p["base"]))
        if base_rect and p.get("replaces"):
            old_obj = next(o for o in _layer(room, "Object Layer 1")["objects"] if o["id"] == p["replaces"])
            old_obj["x"], old_obj["y"], old_obj["width"], old_obj["height"] = base_rect
        elif base_rect:
            cid = room["nextobjectid"]
            room["nextobjectid"] = cid + 1
            _layer(room, "Object Layer 1")["objects"].append(
                {"height": base_rect[3], "id": cid, "name": "collision", "rotation": 0, "type": "", "visible": True,
                 "width": base_rect[2], "x": base_rect[0], "y": base_rect[1]})
        placed.append((p["key"], p["x"], p["y_top"], w, h))
    return placed


def _room_id_of(room):
    return ART_BY_TYPE[room["_art_type"]]


def build_art(old_type, art=True, tiles_dir=None, objects_dir=None, spec=None):
    """Build the art map for `old_type` (an old room_lodge_* type). art=True runs the old builder with the decor
    sprites dropped and every _slot, _solid and collision line kept (same ids), widens it to the new width
    (E lane and east wall move, objects do not), points the room layer at the room's shell sheet when one exists,
    and writes the room's painted props. The old builders and maps are never touched."""
    global _ART_MODE, _ART_DROP_TABLES, _LEGACY
    room_id = next(k for k, v in ART.items() if v["old"] == old_type)
    spec = spec if spec is not None else ART[room_id]
    if not art:
        return BUILDERS[old_type]()
    _ART_MODE = not spec.get("keep_decor")    # the bar keeps its old decor sprites: it is widened with no new art
    _ART_DROP_TABLES = tuple(spec.get("drop_tables", ()))
    _LEGACY = bool(spec.get("keep_decor"))
    try:
        room = BUILDERS[old_type]()
    finally:
        _ART_MODE = False
        _ART_DROP_TABLES = ()
        _LEGACY = False
    _widen(room, spec["w"])
    shell = spec.get("shell")
    if shell:
        shell_png = _os.path.join(tiles_dir or TILES_DIR, shell + ".png")
        if not _os.path.exists(shell_png):    # never fall back to the old sheet: an art type must ship its shell
            raise FileNotFoundError(f"{room_id}: shell sheet is missing: {shell_png}")
        _use_shell(room, shell, spec["w"], spec["h"], tiles_dir)
    room["_art_type"] = spec["type"]
    _art_props(None, room, spec, objects_dir)
    del room["_art_type"]
    room["editorsettings"] = {"export": {"format": "json", "target": spec["type"] + ".json"}}
    return room


def _make_art_builder(old_type, spec=None):
    def builder():
        return build_art(old_type, spec=spec)
    builder.__name__ = (spec or ART[next(k for k, v in ART.items() if v["old"] == old_type)])["type"]
    return builder


def register_art(module):
    """Art builders by their new type name. NOT merged into the default run: generate_rooms.main() builds them only
    when their type is named on the command line."""
    global G
    G = module
    out = {spec["type"]: _make_art_builder(spec["old"]) for spec in ART.values()}
    out.update({spec["type"]: _make_art_builder(spec["old"], spec) for spec in LEGACY_ART.values()})
    return out


# --- light moves, fixtures and the echo check (used by the builder test and the test scenario) ---------------

def test_lighting(room_id, lighting):
    """The room's `lighting`, or this tool's TEST_LIGHTING block when the real scenario has none yet (library)."""
    import copy
    out = lighting or copy.deepcopy(TEST_LIGHTING.get(room_id)) or lighting
    extra = TEST_LIGHTING_EXTRA.get(room_id)
    if extra and out:
        out = copy.deepcopy(out)
        out.setdefault("lights", []).extend(copy.deepcopy(extra["lights"]))
    return out


def moved_lights(room_id, lighting):
    """A deep copy of a room's `lighting` with the agreed light moves applied to the base lights and to every
    variant's lights at the same index (the vestry has none)."""
    import copy
    out = copy.deepcopy(lighting)
    if not out:
        return out
    for (rid, idx), (x, y) in LIGHT_MOVES.items():
        if rid != room_id:
            continue
        for lst in [out.get("lights", [])] + [v.get("lights", []) for v in out.get("variants", [])]:
            if idx < len(lst):
                lst[idx]["x"], lst[idx]["y"] = x, y
    return out


def fixture_box(fx, point):
    """(x, y, w, h) of a fixture box with its flame on `point` (px), or `flame_dy` px below it when the fixture
    sets one (negative = the flame sits above the point, as the short sea steps torch does)."""
    w, h = fx["size"]
    return (point[0] - fx["flame"][0], point[1] + fx.get("flame_dy", 0) - fx["flame"][1], w, h)


def _overlap(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


def keep_clear_rects(room_id, room_json, npcs, connections, w_tiles):
    """Named rects a painted fixture must not cover (room-local px): scenario slots (the conditional layers of the
    map), NPC homes (32 px square centred on the home), patrol bands, door lanes and the overlap rows."""
    out = []
    for lname in ("conditional_items", "conditional_table_items"):
        for o in _layer(room_json, lname)["objects"]:
            out.append((f"slot {o['id']}", (o["x"], o["y"] - o["height"], o["width"], o["height"])))
    for n in npcs:
        pos = n["position"]
        out.append((f"npc {n['id']}", (pos["x"] * TILE - 16, pos["y"] * TILE - 16, 32, 32)))
    for i, b in enumerate(PATROL_BANDS.get(room_id, [])):
        out.append((f"patrol band {i}", b))
    if room_id in RESPAWNS:
        rx, ry = RESPAWNS[room_id]
        out.append(("respawn", (rx - 10, ry - 16, 20, 32)))
    for i, b in enumerate(OPEN_JOIN_BANDS.get(room_id, [])):
        out.append((f"open join rows {i}", b))
    h_px = room_json["height"] * TILE
    if "south" in connections:
        out.append(("south overlap rows", (0, h_px - OVERLAP_PX, w_tiles * TILE, OVERLAP_PX)))
        out.append(("south door lane", (LANE_NS[0], LANE_Y[0], LANE_NS[1] - LANE_NS[0], LANE_Y[1] - LANE_Y[0])))
    if "north" in connections:
        out.append(("north door lane", (LANE_NS[0], LANE_Y[0], LANE_NS[1] - LANE_NS[0], LANE_Y[1] - LANE_Y[0])))
    if "west" in connections:
        out.append(("west door lane", (LANE_W[0], LANE_Y[0], LANE_W[1] - LANE_W[0], LANE_Y[1] - LANE_Y[0])))
    if "east" in connections:
        lo, hi = e_lane(w_tiles)
        out.append(("east door lane", (lo, LANE_Y[0], hi - lo, LANE_Y[1] - LANE_Y[0])))
    return out


def check_fixture(fx, point, clear):
    """Problems (a list of strings) for one fixture whose flame sits on `point`: the light-point gap rule and every
    overlap against the keep-clear rects. The base collision rect of a floor fixture counts as part of its box."""
    probs = []
    box = fixture_box(fx, point)
    fx_flame = (box[0] + fx["flame"][0], box[1] + fx["flame"][1])
    gap = max(abs(fx_flame[0] - point[0]), abs(fx_flame[1] - point[1]))
    limit = 8 if fx["kind"] == "wall" else 2
    if gap > limit:
        probs.append(f"flame {gap:.0f} px from the light point (limit {limit})")
    if fx["kind"] == "wall":
        if box[1] < 0:
            probs.append("wall box top above y 0")
        if box[1] + box[3] > BACK_WALL_PX:
            probs.append("wall box bottom below y 64")
    if box[0] < 0:
        probs.append("box left of the room")
    for name, rect in clear:
        if _overlap(box, rect):
            probs.append(f"overlaps {name}")
    return probs


def echo_words(text):
    import re
    return {w for w in re.split(r"[^a-z]+", text.lower()) if len(w) > 1} - ECHO_IGNORE


def echo_problems(prop_key, look, scenario_words, allow=None):
    """Words a new prop (its key or one-line look) shares with the interactable ids, names and types of its room
    or a neighbour, minus the allow-list. Empty means the prop echoes nothing."""
    allow = ECHO_ALLOW if allow is None else allow
    return sorted((echo_words(prop_key) | echo_words(look)) & scenario_words - set(allow))


def prop_type_clash(prop_key, object_types):
    """m10 (review R3): the item pool pairs a scenario object with a painted item by base type, so no prop key may
    equal or start with any scenario object `type`. Returns the clashing types."""
    return sorted(t for t in set(object_types) if t and (prop_key == t or prop_key.startswith(t)))


def missing_loads(prop_keys, game_js_text):
    """m2 (review R3): one `load.image('<key>'` line per prop key in the commit that adds its PNG."""
    return [k for k in prop_keys if f"this.load.image('{k}'" not in game_js_text]


def register(module):
    """Called from generate_rooms.main() with the generate_rooms module itself."""
    global G
    G = module
    return dict(BUILDERS)
