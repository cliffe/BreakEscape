# eh_lodge: the room redress and relight (plan only)

Status: PLAN, nothing applied. `scenarios/eh_lodge/scenario.json.erb` and every map are untouched. Source of the
order: owner answer `lodge_lighting_taste` (`../OWNER_ANSWERS_2026-12-03b.md`): "The rooms need complete redesigning
created using the usual room dressing cycle", then lighting. Method: `.claude/skills/mission-room-dressing/SKILL.md`
(its planning stage: survey, critique, and the fix list and asset list), then the relight (`L7L_LIGHTING_PLAN.md`,
`mission-room-lighting`). The monster becomes Dagon (`DAGON_STORY_PLAN.md`, another agent): the lodge is a converted
Victorian seamen's chapel, the undercroft font is fed by a seawater culvert nobody has found, and Dagon rises through the
font at full tide. This plan dresses the undercroft for that.

Evidence: static previews of every map (`render_room_preview.py --grid`, scale 2) in `/data/tmp/scratch/lodge-redress/r1/`,
and an in-game tour of the real scenario (keyless server on :3116, game 1684 made with
`swap-scenario-game.rb test_seating eh_lodge --unlock-all`, headless, HUD hidden; a lighting-tour copy at
`/data/tmp/scratch/lodge-redress/tour.sh`) in `/data/tmp/scratch/lodge-redress/r2/`. Server stopped by PID (1145412).
`slot_audit.py --verbose` on the scenario: **51 problems** (37 "NO SLOT", 14 "SIZE"), listed per room below. Disk stayed
above the stop lines (/ about 570 MB, /data about 2.4 GB).

---

## 1. The big picture: what is wrong with all ten rooms

The lodge is dressed with the stock corporate maps of other missions, so it reads as an office park, not a seaside members' lodge:

| Lodge room | Map type it borrows | What it looks like now |
|---|---|---|
| foyer | `room_reception` | a pink open-plan reception counter, purple office carpet, garden plants, stacking waiting chairs |
| hall | `room_meeting` | a corporate boardroom table with swivel chairs on purple carpet |
| bar | `room_ca20_cafe` | an office canteen: vending machine, bean bags, foosball, recycling bins, strip-lit kitchenette |
| terrace | `room_lw_kitchen` | an indoor hospital-green lobby with a red steel door and waiting chairs; nothing outdoors |
| library | `room_break` | a break room: sofas, stacked chairs and four tables |
| office | `room_office` | an open-plan office of three desks with PCs, two blackboards |
| cloakroom | `room_archive_1x2gu` | a records archive of seven filing-drawer stacks |
| vestry, sea steps, undercroft | **one shared `room_closet`** | the same occult room three times: pentagram candle ring, rune rugs. No lodge, no sea, nothing that tells a vestry from a stair from the finale arena |

Problems that cut across the rooms:

1. **No theme, no shared look.** Ten rooms, eight stock sheets, no oak, no brass, no sea. A visitor cannot tell it is one building.
2. **Objects without slots land at random.** 37 scenario objects have no free map sprite (raffle drum, visitors' book, AV cupboard, side table, signing table, display case, tide clock, bar fridge, three bags, phone, catalogue PC, copier, door controller, vestry reader log, tide gate, errand items...). In the tour the raffle cards float on bare floor, the "case board" is a clipboard on the floor, the tide clock is a wall clock standing mid-room and the library copier is clipped by the room's bottom edge.
3. **14 SIZE mismatches.** Notes slots (11-16 px) carry 20-60 px sprites (the lectern, coat rail, font, robe hooks, the office drawer, the robing chest). They hang off the slot's top-left like dropped clutter.
4. **Wrong sprites for the fiction.** A hospital chart board for the case board, a hospital chair for the smokers' bench, a wall clock for the tide clock, a tape-deck vitrine for the Society's display case, yellow civil-defence vests on the undercroft robe hooks (`m10_coat_hooks1`), a red office fire door on the terrace.
5. **Three rooms with one face.** Vestry, sea steps and undercroft share a map; the sea steps have **no objects at all**; the pentagram ring is "satanic", not Dagon.
6. **Bottom two rows are hidden.** Hall, library, bar, vestry, sea steps and undercroft each have a room below them that overdraws their bottom 64 px (confirmed in the tour: the display case in the hall and the undercroft's lower rugs are cut off). Everything solid or readable must have feet at y 256 or above in those six rooms. Foyer, terrace, office and cloakroom have nothing below.
7. **NPC tap frames sit on interactables** (an NPC's frame is 80x80: x -40..+40, y -71..+9 around its centre = position x 32): Gwen's frame covers all three lever items on her desk; Kwame's frame covers the sherry glass; Menon's covers the AV laptop and keyboard dock; Oduya's and Wrona's frames cover their own bags and Oduya's phone. Each tap gives a pick-one menu with the NPC in it (skill, "Interactables need room").
8. **Door mouths are blocked or crowded.** The undercroft tide gate (7.4, 3.4) and robe hook A (1.8, 3.4) stand inside the E and W door mouths; the terrace's N and W doors share a corner.

### 1.1 The approach: ten lodge-only map types, one tileset family

Per the skill ("One map type, several rooms"): split each lodge room into its own map type, so nothing a lodge room changes touches
m01-m10, the CyberAware set or the hospital rooms that share the stock types. New types:
`room_lodge_foyer`, `_hall`, `_bar`, `_terrace`, `_library`, `_office`, `_cloakroom` (10x6, like `room_archive_1x2gu`), `_vestry`, `_sea_steps`, `_undercroft`.

New code (modelled on the m10 set, `scripts/room_gen/m10_rooms.py`, `make_m10_tileset.py`, `make_m10_props.py`):

- `scripts/room_gen/make_lodge_tileset.py`: repaints the room6 layout (same tile layout, no rescaling) into ten sheets
  `tiles/rooms/room_lodge_*.png`; every sheet passes `check_room_walls.py` (floor at y 64, `raise_back_wall()` if not).
- `scripts/room_gen/make_lodge_props.py`: hand-drawn flat items (free; the m10 props file is the model).
- `scripts/room_gen/lodge_rooms.py`: the ten builders, registered like `m10_rooms.py` (`register(module)` in `generate_rooms.main()`).
- Registration of each new map type: `game.js` `tilemapTiledJSON`, the enum in `scripts/scenario-schema.json`, the room table in
  `README_scenario_design.md`, the hand-maintained list above `builders` in `generate_rooms.py`, and the scenario room `type`
  (the one scenario edit, done at build time, not now).
- New art goes through `register_object.py [--wall]`.

### 1.2 Palette and materials (one look for the whole building)

A chapel converted by a learned society in 1890-1920: **dark oak panelling to the dado, deep sea-green and slate upper walls,
brass fittings, red or green runner carpet, oak boards, a brass tide star inlay**. The decay creeps in with depth: public rooms
(foyer, hall, bar, library) warm and polished; office and cloakroom plain and worn; vestry cold stone-flag; sea steps and
undercroft wet dressed stone, barnacle, kelp and green-black water. The terrace is flagstone, sea wall and dusk.

| Sheet | Walls | Floor | Floor decal |
|---|---|---|---|
| `room_lodge_foyer` | oak dado, slate-green wall | black-and-white marble chequer | brass tide star at the spawn tile |
| `room_lodge_hall` | oak dado, deep green | oak boards | red runner up the aisle |
| `room_lodge_bar` | oak panelling, brass rail line | dark boards, worn bar-front path | none |
| `room_lodge_library` | oak, tall shelving tone | green carpet | oval rug under the reading table |
| `room_lodge_office` | oak dado, cream above | oak boards | worn rug under the desk |
| `room_lodge_cloakroom` | painted match-boarding | scuffed boards | wet-boot mat by the door |
| `room_lodge_terrace` | whitewashed lodge wall N, low sea wall E/S/W | flagstone, wet patches | none |
| `room_lodge_vestry` | whitewashed stone, vestment-cupboard tone | stone flags | none |
| `room_lodge_sea_steps` | wet dressed stone, barnacle | wet stone | brine runnel |
| `room_lodge_undercroft` | old dressed stone, carved wave frieze on the wall face | flags with a brine channel | the circle (wave ring and Drowned Star inlay) painted into the sheet, so it draws under every sprite |

---

## 2. Per-room plan

Conventions: positions are room pixels, x = left edge, y = feet unless the scenario slot says top-left; tiles x 32 for scenario
`position`. Every position below is **indicative and must be re-measured on a render at build time** (the skill: read every image).
Rooms are 320x320 (cloakroom 320x192). Doors (from `scripts/predict_door_sides.py`): N and S doors are in the **left corner (x 32-64)**;
E and W doors are on row 2 (mouth y 64-118; x 32-92 on the west, 228-288 on the east). Keep each door's lane (two tiles straight in from the
mouth) clear of solids, and the back-wall corner where a north door is drawn clear.

Reuse first (the skill's catalogue rule): each room lists existing sprites by name; new art is called `lodge_*`. Art costs are in section 4.

### 2.1 Foyer (`lodge_foyer`; start room; Gwen)

**What is wrong.** Pink reception desk and purple carpet; garden plants (the skill bans garden plants as theme-misfits); waiting chairs
stacked in two columns; 15 NO SLOT objects (case board, guest PC, raffle drum, visitors' stand, AV cupboard, three lever items, five raffle cards) and
2 SIZE (notice board, brass tide board). Raffle cards and the case board lie on bare floor. Gwen's tap frame covers all three lever
items on the desk.

**Target look.** A Victorian chapel porch turned members' lobby: marble chequer, oak panelled dado, the brass tide board as the first thing
seen, a porter's desk with a bell and a cloak hatch, a raffle table with the drum, coat hooks, framed pilot charts and a lifebuoy.
It sets the style for the rest.

**Layout and props** (back wall y 12-58, floor from 64; N door left corner, W door to the office and E door to the cloakroom on row 2):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall, left | N door (x 32-64); beside it the **case board** (`lodge_board`) | new `lodge_case_board` (cork and green baize, 46x30, hung at top-left y 24) | a wall item, reachable; replaces the floor clipboard |
| Back wall, centre | **porter's desk** with bell, ledger, phone (`lodge_phone`) and the guest PC | new `lodge_porter_desk` (about 110x44, straight on, oak, brass rail); table items on it | Gwen stands behind it |
| Back wall above desk | framed pilot chart, barometer, brass **tide board** (`lodge_tide_board`) | hand-drawn `lodge_tide_board` (flat, 44x26, hung y 16-42), as-type onto it | fixes the SIZE line; readable display |
| Back wall, right | Members' portal PC on a side desk, **key safe** (`lodge_key_safe`) low beside it | `pc10` on new `lodge_side_desk` (56x40); `safe2` kept | the safe stays within reach of the PC desk; nothing in front of it |
| West wall | **notice board** (`lodge_notice_board`) | `notice_board1` (42x31), as-type onto it, on the **back wall** left of the desk (x 76-118, top-left y 24; the side strip is too narrow) | fixes the SIZE line |
| Floor, left | **raffle table** (cloth, drum) with the five raffle cards in a row on its top, `lodge_raffle_drum` on its end | new `lodge_raffle_table` (64x36); drum: `sideboard` slot sprite `lodge_raffle_drum` (brass drum, 24x30) | cards `hq_poster_postit`/`qr_card` keep their own sprite; spacing at least 32 px apart so each tap is single |
| Floor, right | **visitors' book stand** (`lectern1` as-type onto a real `lectern` slot) and the **AV cupboard** (`filing_cabinet_steel1` replaced by `lodge_av_cupboard`, an oak cupboard 30x56) against the east wall below the E door lane | | keep the E door mouth (x 228-288, y 64-118) clear; cupboard feet y >= 130 |
| Floor, front | umbrella stand and coat hooks by the E door (the cloak hatch side), a brass doormat, two oak hall chairs (`lw_chair_*`, facing the desk) | `lodge_umbrella_stand` (14x24); `m10_coat_hooks1` is the wrong colour: new `lodge_coat_hooks` (16x36, wooden pegs) | |
| Decor | lifebuoy on the W wall (hand-drawn, 18x18, in the green strip), two framed charts, an oil lamp on the desk | `lodge_lifebuoy`, `uni_portrait1`, `victoria_portrait1` (reuse), `bankers_lamp1` (reuse) | |

**Scenario slots to settle (build step).** Case board `as-type:lodge_case_board`; tide board `as-type:lodge_tide_board`; raffle drum, book stand and
AV cupboard each a real sprite of its base type with `useFrom` dy -1.5 left alone (the NPC stands 1.5 tiles above: keep that point on clear floor, which it is
if the three pieces stand on the front half); lever items (catalogue, tide table, speaker's book) as **table_items on the porter's desk but Gwen moved
to the desk's east end** (proposed scenario change: Gwen (5.0, 3.6) -> about (7.0, 3.4), so her 80x80 frame clears the three items at x 124-195; her post is not in any carry,
check the foyer lever carry after); five raffle cards in a row on the raffle table instead of five floor scatters (proposed positions, build step).

**New art.** `lodge_porter_desk`, `lodge_side_desk`, `lodge_raffle_table`, `lodge_av_cupboard`, `lodge_raffle_drum`, `lodge_umbrella_stand`, `lodge_coat_hooks` (PixelLab);
`lodge_case_board`, `lodge_tide_board`, `lodge_lifebuoy`, `lodge_notice_board` art (hand-drawn, free).

**Gameplay constraints.** Gwen's post and the lever carries (items stay takeable and reachable); the key safe and the lodge phone are on the critical path (pretext call,
key-safe code): both reachable from open floor, the phone not under a plant. W door lane to the locked office and E door lane to the cloakroom hatch clear.
Foyer is always loaded first: carries to `accepts` objects (raffle drum, book stand, AV cupboard) stay here, one door from the drop rooms (plan 5.3 condition 12).
No solid within two tiles of either door mouth.

### 2.2 Great Hall (`lodge_hall`; Menon)

**What is wrong.** Boardroom table and swivel chairs (a lecture hall has audience rows); 4 `table` objects with NO SLOT (side table, signing table, display case, tide clock),
`pc` AV dock NO SLOT, and 2 SIZE (coffee cup, lectern). The tide clock is a wall clock standing mid-floor; the display case is a hospital-looking vitrine cut off by the foyer overdrawing the bottom 64 px;
Menon's frame covers the laptop and dock; one of the room's three windows is a landscape painting.

**Target look.** The old nave: a pale stained-glass **sea window** (green glass) in the back wall, oak panelling, brass wall lamps, rows of lecture chairs facing a lectern on a low dais,
the pilots' longcase tide clock, a glass-top display case of the Society's finds, a signing table with a visitors' pen, a slide screen.

**Layout and props** (N door left corner x 32-64 leads to the vestry; S door left corner from the foyer; W door to library; E door to bar; **y >= 256 is hidden**):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall, left of centre | lectern on a low dais (`lodge_lectern` slot) | `lectern1` (30x46) as-type onto a real lectern, feet y about 96 | fixes SIZE |
| Back wall, centre | the **sea window**, green stained glass, 48x40 | new `lodge_sea_window` (replaces the landscape painting); lighting emitter anchors here (relight, section 5) | |
| Back wall, right | slide screen (`aw`/hospital screen reuse) and the AV table with the laptop, dock, a coffee cup, Menon behind it | new `lodge_av_table` (oak trestle 90x30); `laptop`, `keyboard1`, `coffee_cups1` table items, each as-type | all three are table_items on the trestle: no more notes-on-floor |
| Floor, upper | two blocks of lecture chairs facing north, a central aisle at x 147-198 | `lecture_seat_row1` recoloured to oak (new `lodge_seat_row`, 61x32), 2 rows per side | **aisle stays clear**: the NPC stand points of the four `accepts` objects are on it |
| West wall, mid | **display case** (`lodge_display_case`, glass case with an ammonite and a ship model) and the **pilots' tide clock** (longcase) | new `lodge_display_case` (44x40), `lodge_longcase_clock` (26x56) | both `table` objects with `useFrom` dx +1.5 (NPC stands east): keep x 4.7 tiles clear |
| East wall, mid | **side table by the lectern** (a console table with a water jug) and the **signing table** (a leather-topped table, ledger and pen) | new `lodge_console_table` (40x28), `display_table1` (reuse, recoloured as `lodge_signing_table`) | `useFrom` dx -1.5: x 6.1 tiles stays clear |
| Floor, east | Menon's laptop bag on the floor by the chair (it is his `needsHome`) | sprite `bag3` (the scenario's override), locked | |
| Decor | two brass wall lamps, a ship's model on a bracket, the speaker's poster (no garden plants) | `lodge_wall_lamp` (flat, hand-drawn), `lodge_ship_model` (hand-drawn flat 36x18) | |

**Scenario slots to settle.** Lectern `as-type:lectern`; coffee cup `as-type:coffee_cups` on the trestle; side table, signing table, display case and tide clock each a
`table`-layer sprite that matches their `type`; AV laptop and dock as table_items. Propose moving the side table near the lectern (it is "by the lectern") or the lectern to the east
side; leave to the build step so the carry geometry is re-measured. Menon (5.5, 3.4) already stands behind the AV table; the table items are inside his frame by design (accept the menu or
move him to (5.5, 3.0) and the items to the trestle's far ends).

**Gameplay constraints.** Four `accepts` objects with `useSeconds` 4 and `useFrom` offsets: every stand point (x 4.7 and 6.1 tiles at y 5.2 and 6.9, plus the east and west ones) must be clear
floor within the visible 8 rows; the carry play check (plan 6.1, 28 s band) is re-run after the redress. The window glow steps down with right calls (plan 14) and the window must be where the
lighting emitter anchors. The hall is a through-room (four doors): keep a one-tile lane between every pair of door mouths. N door lane to the locked vestry (biometric) stays open.

### 2.3 Bar (`lodge_bar`; Kwame, Oduya, Wrona)

**What is wrong.** A corporate canteen: vending machine, bean bags, foosball, recycling bins, a white fridge, a fire extinguisher. 11 NO SLOT objects (fridge, snack dish, briefcase, phone, duffel,
speaker's notes, slide clicker, sign-in sheet, and others) and the sherry glass on a SIZE line. Kwame's frame covers the sherry glass; Oduya's and Wrona's frames cover their own bags and Oduya's phone.
The lever items "left on the bar" have no bar to be on.

**Target look.** The Society's snug bar: oak bar counter with brass rail and taps, a bottle-lined back bar with a mirror, a hanging harbour lamp, a few round tables and leather club chairs by the
panelled wall, a dartboard and a ship's bell. It is the warmest, brightest room.

**Layout and props** (W door from the hall, E door to the terrace, both on row 2; **y >= 256 hidden**):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | **back bar**: shelves of bottles, a mirror, the kettle and the slide-clicker shelf; fridge under it | new `lodge_back_bar` (about 112x56 wall piece), `undercounter_fridge1` kept at the east end (the bar fridge, a lever) | kettle `kettle1` as table_item at the west end |
| Mid-back | **bar counter**, brass rail, taps, 144 px wide, Kwame behind it at (5.0, 3.0) | new `lodge_bar_counter` (144x40) in the **tables** layer so glasses, notes, the slide clicker, the speaker's notes and the sign-in sheet sit on it | the three lever items (x 3.5, 5.7, 6.8 tiles) are table_items **spread at least 32 px apart** along the counter top |
| Floor, left | round table, two stools, **Oduya's** spot; briefcase and phone beside, not under, the NPC frame | `cafe_table_round1` (reuse), new `lodge_bar_stool` (16x24) | |
| Floor, right | window-seat bench and small table for **Wrona**; the duffel on the floor beside it | `club_chair_w1`, `lw_oval_table1` (reuse) | |
| Walls | dartboard (`uni_dartboard1`), a ship's bell, a framed harbour photo, the harbour lamp (`m10_caged_lamp1`, kept for the lighting plan) | reuse | |
| Floor edge | bin, coat peg, no extinguisher in front of anything readable | `lodge_umbrella_stand` as a bin substitute | |

**Scenario slots to settle.** Fridge, briefcase, phone, duffel, notes, clicker, sheet: each a real slot of its base type; snack dish a flavour table item; sherry glass `as-type:coffee_cups` on the counter.
Oduya (3.4, 5.6) and Wrona (6.4, 5.6): move the bags 40 px beside the NPC frame (proposed, build step).

**Gameplay constraints.** Kwame is the pressable witness and takes lever items: his post at the counter stays reachable from the player side and the counter must not block the line from either door to Kwame.
The kettle's `useFrom` dy +1.5 (NPCs stand south of it) and the snack dish's dy +1.5 need clear floor in front of the back bar. W and E door lanes (row 2) clear: the long counter sits in the middle, not across the door-to-door line.

### 2.4 Terrace (`lodge_terrace`; no NPC, Wrona's pipe visits)

**What is wrong.** An indoor lobby with a red office fire door, waiting chairs, a water cooler and recycling bins; no sea, no sky. The smokers' bench is a hospital chair; the **flask** is a note on bare floor
at (5.6, 4.4), floating above the bench's top-left; both `notes` objects NO SLOT. The N and W doors are in one corner.

**Target look.** An outdoor stone terrace at dusk: flags, a low sea wall with the harbour lamps, a heavy wooden bench, a lifebuoy and coiled rope, lobster pots, a bollard, a tide-height post, the lodge's whitewashed wall behind with
a lamp over the N door to the sea steps.

**Layout and props** (N door left corner x 32-64 to the sea steps; W door row 2 from the bar; the whole room is visible):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | whitewashed lodge wall, the N door lane; harbour lamp (`outdoor-lamp2`), tide-height post painted on the wall, a notice | `lodge_tide_post` (hand-drawn flat, 10x44) | remove the red steel door |
| Floor, mid | **smokers' bench** (heavy oak and iron, front on), in the **tables** layer, with the **flask** as a conditional table_item at its east end | new `lodge_bench` (64x30); flask is the existing flask object, `as-type` a `flask` flavour slot | stand point (x 4.0, y 5.0 + 1.5 tiles) is the **front of the bench**; keep 48 px of clear flags |
| Floor, east | lobster pots, rope coil, bollard, a crate | new `lodge_lobster_pots` (28x24), `lodge_rope_coil` (hand-drawn), `lodge_bollard` (14x18) | |
| Edge | low sea wall and posts along the south and east edges (in the sheet), two `outdoor-lamp` posts, an ash tin on the wall | reuse `outdoor-lamp1..4` | |

**Gameplay constraints.** **The bench flask is a critical clue** (`hip_flask`: "Tomasz Wrona keeps a hip flask on him"): it stays lit and reachable in motion mode, visible, **at least 32 px from any other interactable's top-left**,
not behind the bench's own back or a sprite that overdraws it, and its observations keep "T.W. scratched on the cap". The bench stays the `fresh_air` affordance (`useFrom` dy +1.5; `useSeconds` 10). W door lane clear; N door lane clear (it leads to the sea steps the close opens).

### 2.5 Library (`lodge_library`; Quayle, Hargreaves)

**What is wrong.** A break room: pink sofa pair, four plain tables, stacked red chairs, garden plants; 3 NO SLOT (catalogue PC and copier; the copier sits on the bottom rows that the office overdraws). The only bookcase is the back wall run;
the reading tables are blank.

**Target look.** Panelled reading room: floor-to-ceiling shelving round three walls, a rolling ladder, an oval reading table with lamps and the catalogue terminal, leather club chairs by a hearth, a globe, a card-index cabinet, a quiet desk for Hargreaves.

**Layout and props** (E door row 2 only; **y >= 256 hidden**):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | **bookcase run**: three `bookcase` (43x50) and `lw_ledger_shelves1`, wall lamp between | reuse | the existing wall run was fine; make it the whole back wall |
| West wall | card-index cabinet | new `lodge_card_cabinet` (30x56) | |
| Floor, upper left | **Quayle's club chair** (`club_chair_e1`) and side table; her **handbag** (`suitcase5`) beside it | reuse | she stands near it, bag outside her frame |
| Floor, centre | **oval reading table** (`lw_oval_table1`) with the **catalogue PC** (a PC as `osint-workstation`) and `bankers_lamp1`, the printout | reuse + `pc` base type sprite | table in the **tables** layer so table items group |
| Floor, right | **Hargreaves's desk** (`marble_desk1` recoloured to oak), her tote, her phone charging | reuse + new `lodge_oak_desk` (60x44) | |
| Floor, lower right | **copier** (`photocopier1`) against the east wall **above y 256**, feet y about 240 | reuse | its `useFrom` dy -1.5: the stand point is north of it, clear floor |
| Decor | floor globe (`floor_globe1`), periodicals rack, ladder (new `lodge_library_ladder`, 14x50) | reuse | |

**Gameplay constraints.** Quayle and Hargreaves are suspects with lever items carried to the hall (`useFrom` and the leash stay); the copier is `satisfies: print`. E door lane (x 228-288, y 64-118) clear. The catalogue PC is the forum/"Tidings" OSINT: reachable, not behind a chair.

### 2.6 Secretary's office (`lodge_office`; Siobhan, locked RFID)

**What is wrong.** Three open-plan desks with PCs and fans, two blackboards, a swivel chair in the walkway; `ops_log_terminal` "Door controller" NO SLOT; the safe-drawer ("Siobhan's desk drawer") is a 61 px filing cabinet on a 30 px slot (SIZE);
the three booking-sheet/mug/keyboard objects share one crowded desk.

**Target look.** A small private office: one oak desk with a lamp, a typewriter and the PC, a wall key cabinet, a filing cabinet, a window, a calendar of tides, a kettle shelf. The player breaks in here, so it should look like a place a person
works in alone.

**Layout and props** (E door row 2 only; whole room visible):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | window (`lw_sash_window1`), tide calendar (hand-drawn), **door controller** (the access panel, `m09_door_controller1` as-type `ops_log_terminal` slot) at the east side | reuse + `lodge_tide_calendar` (flat 22x28) | the controller is a wall interactable: top-left y <= 28 |
| Floor, centre | **Siobhan's oak desk** (`exec_desk_mahogany1`, 60x53), PC, keyboard, lamp, mug, booking sheet; chair behind it (`fixed` chair, as the skill's seating rules) | reuse; PC `pc8`, keyboard `keyboard2`, mug `as-type coffee_cups` | table items on the desk with 32 px spacing |
| East wall | **desk drawer** as a real drawer (a small locked pedestal `lodge_drawer_pedestal`, 24x30) at the desk's side | new, replaces the 61 px filing cabinet | `safe`-type container with its note |
| West wall | key cabinet (`key_cabinet1`), filing cabinet (`filing_cabinet`), a hat rack | reuse | |
| Floor | worn rug (in the sheet), visitor chair (`lw_chair_s1`) | | |

**Gameplay constraints.** Locked by RFID (the player clones Siobhan's card or uses the key-safe spare). **Motion-sensor lighting** (relight) means the break-in is dark when Siobhan is away: the door controller, the PC and the drawer must be readable under the torch,
keep them close to one another but 32 px apart. Siobhan's `needsHome` is her PC: the chair is `fixed` and placed exactly at her sitting position, home within 25 px, clear straight line to it (skill, "Fixed chairs"). Her private-room rule (`needsPrivateTo`) stays. E door lane clear.

### 2.7 Cloakroom (`lodge_cloakroom`; locked hatch; no NPC)

**What is wrong.** A seven-column records archive and two modern desks; 5 NO SLOT errand items (cane, projector cable, umbrella, tobacco tin, notebook) land at random in the 10x6 floor; the coat rail is a 45 px coat stand on an 11 px slot (SIZE).
Door is the foyer's E door (W door here), cut off by the room's narrow 6-row height.

**Target look.** A narrow cloakroom: rows of coat pegs, a long hat shelf, numbered pigeonholes for umbrellas and sticks, a bench, a lost-property shelf; scuffed boards, damp-boot mat.

**Layout and props** (W door row 2; the room is 10x6, floor from y 64 to about 176; whole room visible):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | coat-peg run and hat shelf (flat wall piece, 64x32, three copies along x 76-290), **coat rail** (`lodge_coat_rail`) as the readable peg run | new `lodge_peg_rail` (64x34) | as-type onto it: fixes SIZE |
| Floor, back | umbrella and walking-stick stand; **cane** and **umbrella** stand in it | new `lodge_stick_stand` (22x30) | errand items drawn from it so they land inside it |
| Floor, mid | long bench along the east half, the **tobacco tin** and **notebook** on it, a lost-property box under | new `lodge_cloak_bench` (64x24) | |
| Floor, right | pigeonhole wall (numbered cubbies) with the **projector cable** coiled on top | new `lodge_pigeonholes` (50x56) | |

**Gameplay constraints.** Errand items are takeable favour objects (5): each on a distinct visible surface, 32 px apart, none behind another; the player needs to see them quickly. The hatch lock puzzle (`lodge_cloak_lock`, lockpick or Gwen's keys) is on the door, not the room. W door lane clear. No `accepts` object here (a carry destination in an unloaded room never starts).

### 2.8 Vestry (`lodge_vestry`; locked biometric; the respawn checkpoint)

**What is wrong.** Same room as the undercroft: pentagram candle ring, rune rugs, blood stain, two candle stands on the floor. The reader log (`ops_log_terminal`) is NO SLOT; the robing chest is a 33 px safe on a 26 px slot (SIZE); the Codex lectern a 46 px lectern on a 16 px slot (SIZE); the biometric reader display a notes slot. Nothing says "robing room".

**Target look.** A cold, narrow robing room off the old chapel: stone flags, a hanging row of dark robes on pegs (with the Drowned Star edging), a vestment cupboard, the **robing chest**, the reader's brass-and-Bakelite panel by the door, the **Codex** on its stand, one stained-glass slit, a plain stone font-bowl (dry) to the side. Spare, a little unnerving; no pentagram.

**Layout and props** (S door left corner x 32-64 from the hall; E door row 2 to the undercroft; **y >= 256 hidden**):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Back wall | robe pegs with three robes, a vestment cupboard (`lodge_vestment_cupboard`, 50x58), one slit window (`m10_slit_window1`, reuse) | new `lodge_robe_pegs` (48x40), `lodge_vestment_cupboard` | |
| West wall | **reader panel** (`hq_badge_reader1`, 8x12, as-type `lodge_reader_display`) and the **reader log terminal** (`ops_log_terminal` slot, a brass Bakelite panel, 20x26) | new `lodge_reader_log` | both wall items on the west strip or back wall left, 32 px apart |
| Floor, east | **robing chest** (`lodge_robing_chest`, 36x32, iron-bound) near the E side but **clear of the checkpoint** | new | `safe`-type container; its contents stay |
| Floor, centre-right | **Codex lectern** with a heavy book and a brass reading lamp | new `lodge_codex_lectern` (30x46) | `notes` readDisplay slot |
| Floor | bench, a dry stone bowl | `hce_bench1` (reuse) + new `lodge_stone_bowl` | |

**Gameplay constraints.** **The respawn checkpoint is (8.0, 2.5) = (256, 80)**, in the E door mouth: the **square x 224-290, y 64-110 stays bare floor** so a respawned player never lands in a prop, and the door's lane is clear. Doormen (hidden hostiles) stand on the vestry stairs: nothing between them and that lane.
Biometric reader reachable from outside the door's lane; the player arrives through the S door (bottom left) and must walk to the reader. Biometric lock: the three print objects are on the hall/foyer/office, not here. The vestry reader log is its own log source (`vestry_reader`).
Cold flickering lighting (relight): the room is where the player spends a short, tense time.

### 2.9 Sea steps (`lodge_sea_steps`; NPC-only until the close)

**What is wrong.** No objects, and it is literally the same map as the undercroft (candles and rune rugs). A wet stair with no stair.

**Target look.** A narrow flight of wet stone steps cut down from the terrace to the sea cave, ironwork handrail, barnacled walls, weed, a brine runnel on the floor, an iron-bound sea door at the top, a lantern on a hook, torches on the wall. It is mostly lit by the sea.

**Layout and props** (S door left corner from the terrace; W door row 2 to the undercroft; **y >= 256 hidden**): stair flight painted into the sheet (steps from the S door up and across to the W door, **walkable floor, not blocking**: steps drawn as the floor), an iron handrail along the north edge (`lodge_iron_rail`, hand-drawn), two wall torches (`torch-1`, reuse) and one lantern (`lodge_lantern_hook`, 10x22), barnacle and kelp decals (in the sheet), a shut sea door in the back wall right (`lodge_sea_door`, 36x56, new), rope-and-net heap in a corner (`lodge_net_heap`, 36x24, new).

**Gameplay constraints.** It is NPC-only until the close (`lodge_sea_seal`): no scenario objects, no interactables, so no slot problems. Keep both door lanes (S left corner, W row 2) free: NPCs walk the stair when the close opens it, and robed NPCs must not stick on props. Keep decor outside any NPC route. The room is visible through the door before entry (relight: its `lights` pool draws at 0.6 when off).

### 2.10 Undercroft (`lodge_undercroft`; the finale arena; Dagon)

**What is wrong.** Pentagram candle rings, rune rugs, stacked placement; the font a notes slot on a 14 px sprite, hooks are civil-defence vests, the tide gate (`emergency-button`) NO SLOT and in the east door mouth, hook A in the west door mouth; three manifestations at (7.0, 7.6) are far from the font (6.0, 3.5) and the visible area ends at y 256, so the lowest backfire NPC (3.4, 8.4 = y 269) is overdrawn by the bar.

**Target look.** The chapel's crypt over a sea cave, **drowned and holy**: low vaulted dressed stone with a carved frieze of waves and fish-scales, a **baptismal font** brimming with green seawater in the middle, a **culvert** (grille and brine channel) from the east wall to the font, the **Drowned Star** inlaid in the flags as the circle, barnacled pillars, kelp-hung robe hooks, rotting chapel benches stacked against the wall, nets and pots, wall braziers and candle stands in the seawater green. A weathered fish-headed idol of Dagon on a plinth in the back wall niche. Wet, cold, sacred.

**Layout and props** (W door row 2 from the vestry and E door row 2 from the sea steps; **y >= 256 hidden**, so the arena is 8 rows):

| Zone | Prop | Sprite | Notes |
|---|---|---|---|
| Centre | **the circle** (floor decal in the sheet, ring about 160 px across, centred about (160, 150)) and the **font** at its centre, a stone basin 56x44 with a green water surface and a two-frame shimmer | new `lodge_font` (56x44, `uni_fountain` as-type replaced), optional animated water | Dagon rises here; the manifestation should be repositioned to the font's front (build step) |
| Back wall, centre | niche with the **idol of Dagon** on a plinth, 40x56, between two wall braziers | new `lodge_dagon_idol`; `spooky-candles` reuse as braziers | a wall piece, not a floor prop |
| Back wall, left | **two robe hooks** (the empty places) with robes hanging, x 96-160, top-left y <= 28 | new `lodge_robe_hook` (16x36, as-type onto the hook slots) | moves them out of the W door mouth (they stand at x 58 and 96, y 109 now) |
| Back wall, right | **tide gate**: a bronze sluice wheel set in the wall at about x 244, top-left y 24 | new `lodge_tide_gate` (24x30) | replaces `esd-pushbutton`; out of the E door mouth |
| East wall base | culvert grille and brine channel to the font (floor decal in the sheet) | sheet | |
| Edges only | stacked chapel benches (new `lodge_bench_stack`, 40x30) along the west edge below the W lane, nets and pots in the SE corner above y 256, two pillars flanking the font's back arc | `lodge_pillar` (20x60) | **no solid inside the ring or in either door lane** |

**Gameplay constraints.** **The finale arena**: the circle and the floor within about 7 tiles of the font stay open; no sprite taller than 40 px inside it. Hidden hostiles (`ded_l_robed_figure_1/2` at (5.2, 4.2) and (5.6, 2.4), doormen at (2.0, 6.2), (1.6, 7.8), backfire a/b at (3.4, 7.2) and (3.4, 8.4), the manifestation at (7.0, 7.6)) must stand on open floor **with feet at y 256 or above**
(the two lowest are overdrawn now: propose y 7.4 for backfire_b and 7.2 for the manifestation, build step, with the combat plan's EP3 ring radius in view). The tide gate must be reachable once the manifestation is weakened (reach 32 px from the gate's top-left; the player's path to it crosses the ring, so it must not be the far side of the font).
Robe hooks and the font keep their `notes` readable text. Both door lanes (W and E) clear. The room is dark; a sprite must read against the lit pools (relight).
Dagon's sprite size is the other agent's call: reserve a 96x96 clear footprint at the font until the art lands.

---

## 3. Build order

Order is by dependency, not by room position:

0. **Shared kit** (no room yet): `make_lodge_tileset.py` and `make_lodge_props.py`; the lodge art batch A (section 4); the `lodge_rooms.py` scaffold with the ten empty map types so each room can be built and audited alone. Run `check_room_walls.py` on every sheet. Owner approval is needed before batches (skill: ask before about 20 generations).
1. **Foyer**: the start room, the most NO SLOTs and the most shared props; sets the palette, porter's desk and wall-board conventions.
2. **Great Hall**: the four carry objects and the window the lighting needs; re-run the carry play check straight after.
3. **Bar**: reuses the foyer set (oak counter family); the lever and witness constraints.
4. **Library**: mostly reuse; quick.
5. **Terrace**: the flask clue and the outdoor sheet; art batch B.
6. **Secretary's office**: reuse of the foyer desk family.
7. **Cloakroom**: five small errand items; art batch B.
8. **Vestry**: checkpoint and cold look; art batch C starts earlier in parallel.
9. **Sea steps**: no objects, so it is a sheet and decor job; do it with the undercroft so the stair and the room read as one place.
10. **Undercroft**: last, because Dagon's sprite and size, the EP3 area-attack ring and the story rewrite (`DAGON_STORY_PLAN.md`) all land around it, and it is the room with the most gameplay constraints.

After each room: `generate_rooms.py --check`, the slot audit (target 0 problems for that room), a preview render, an in-game screenshot with every room unlocked, and the skill's step 4 playtest items.
After the last: `validate_scenario.rb` at 0 errors, the walkthrough and dungeon graph unchanged (no lock or key changes).

## 4. New art (PixelLab per the skill; hand-drawn where it is flat)

PixelLab prompts say **"straight-on flat front view, square to the wall"**, one canvas per batch of similar size, two phrasings each, `contact.png`, then `import_pixellab_objects.py`. No rescaling. Check `python3 tools/pixellab_pipeline.py balance` before and after each batch (it failed here: the default python has no numpy; use the interpreter the pipeline's other users have). Estimated generations: about 24 + 16 + 14 = **about 54, in three batches; ask first for each**.

| Batch | Objects |
|---|---|
| A (foyer, hall, bar, library, office; about 24) | `lodge_porter_desk`, `lodge_side_desk`, `lodge_raffle_table`, `lodge_av_cupboard`, `lodge_raffle_drum`, `lodge_umbrella_stand`, `lodge_coat_hooks`, `lodge_av_table`, `lodge_seat_row`, `lodge_console_table`, `lodge_display_case`, `lodge_longcase_clock`, `lodge_sea_window`, `lodge_bar_counter`, `lodge_back_bar`, `lodge_bar_stool`, `lodge_card_cabinet`, `lodge_oak_desk`, `lodge_drawer_pedestal`, `lodge_library_ladder` |
| B (terrace, cloakroom; about 16) | `lodge_bench`, `lodge_lobster_pots`, `lodge_bollard`, `lodge_peg_rail`, `lodge_stick_stand`, `lodge_cloak_bench`, `lodge_pigeonholes` |
| C (vestry, steps, undercroft; about 14) | `lodge_robe_pegs`, `lodge_vestment_cupboard`, `lodge_reader_log`, `lodge_robing_chest`, `lodge_codex_lectern`, `lodge_stone_bowl`, `lodge_sea_door`, `lodge_net_heap`, `lodge_font`, `lodge_dagon_idol`, `lodge_robe_hook`, `lodge_tide_gate`, `lodge_bench_stack`, `lodge_pillar` |
| Hand-drawn, free (PIL, native size) | `lodge_case_board`, `lodge_tide_board`, `lodge_notice_board`, `lodge_lifebuoy`, `lodge_tide_post`, `lodge_rope_coil`, `lodge_tide_calendar`, `lodge_wall_lamp`, `lodge_ship_model`, `lodge_iron_rail`, `lodge_lantern_hook` |

Reuse (no new art): `bookcase`, `lw_ledger_shelves1`, `lectern1`, `club_chair_e1/w1`, `leather_chair1`, `lw_oval_table1`, `cafe_table_round1`, `bankers_lamp1`, `floor_globe1`, `periodicals_rack1`, `exec_desk_mahogany1`, `key_cabinet1`, `filing_cabinet`, `lw_sash_window1`, `m10_slit_window1`, `uni_dartboard1`, `uni_portrait1`, `victoria_portrait1`, `outdoor-lamp1..4`, `torch-1`, `spooky-candles`, `hq_badge_reader1`, `undercounter_fridge1`, `kettle1`, `photocopier1`, `hce_bench1`.
Conversation backgrounds (`chatBackground`) are **not** in this stage: the `room-pov-background` skill runs only after the redress and the relight are finished.

Registration: `python3 scripts/room_gen/register_object.py [--wall] <names>` (catalog, tilesets_ref, extras tileset, `game.js` preload, validator wall list).

## 5. Gameplay and engine constraints, collected

- **Critical path objects** (never lost, never buried): key safe, lodge phone, members' portal PC (foyer); AV laptop and the four carry objects (hall); the bar fridge and Kwame's counter (bar); the flask (terrace); the catalogue PC (library); Siobhan's PC, door controller and drawer (office); five errand items (cloakroom); reader panel, reader log, robing chest, Codex (vestry); the font, hooks and tide gate (undercroft).
- **NPC posts**: Gwen, Menon, Kwame, Oduya, Wrona, Quayle, Hargreaves, Siobhan keep their positions (changes are proposals only, with a re-test); tap frames are 80x80, so no interactable inside an NPC's frame unless it is that NPC's own home item.
- **Door lanes**: each door's two-tile approach is bare floor in every room; hall has four doors.
- **Respawn checkpoint** `lodge_vestry (8.0, 2.5)`: bare floor 66 px square around it.
- **Bench flask** (terrace): lit, visible, 32 px from every other interactable.
- **Finale arena** (undercroft): ring and font open; manifestation, doormen, figures and backfire NPCs at feet y <= 256; tide gate off the E door mouth and reachable.
- **Hidden bottom rows**: hall, library, bar, vestry, sea steps and undercroft lose y >= 256.
- **`accepts` objects** only in foyer and hall (carry destinations are loaded first); `useSeconds` 4 stays.
- **Validator**: slot audit to 0 problems; `validate_scenario.rb` 0 errors; the dungeon graph's locks and keys unchanged. The scenario edits needed (types, `as-type`, a few positions) are listed per room and made at build, not now.

## 6. The relight step (after the redress)

The existing plan, `L7L_LIGHTING_PLAN.md` rev 2 (owner answer `lodge_lighting_taste`: accepted, but only after the redress), was written against the stock maps. It stays the base: evening members' night, `ambient` `#c2bcbc`, warm public rooms, motion-sensor office, cold flickering vestry (the only faulty room), sea-lit steps, dark undercroft lit by the rite. The redress changes what the emitters attach to, so the relight is a second pass in this order:

1. **Re-run the lookup** (`scripts/lighting_lookup.rb` on the lodge) on the new map types: new sprite names change what the engine treats as "light-looking" (the `/lamp/` match; `lodge_wall_lamp`, `lodge_lantern_hook`, harbour lamps).
2. **Re-anchor the emitters** to the new objects: hall sea-window glow (`above` + `floorTint`, stepped down by `deduction_right` variants) on `lodge_sea_window`, with the tide clock beside it; the bar fridge glow; vestry candles and torches; steps lantern and torches; undercroft braziers, the font, and the tide gate.
3. **Dagon recolour of the undercroft**: replace the candle-warm ring with **sea-green and teal pools** around the font and circle, a low green `floorTint` on the brine channel, warm brazier pools at the walls and the idol niche, `panels:false`, low ambient (`#4a526e` kept as the start). The font is the brightest source and brightens with the tide stages (waking, risen, stands); the Dagon sprite must read against it.
4. **Re-render every room dark and lit** with `tools/playtest/lighting-tour.sh` (port 3116; `--check`; `--player` shots for the motion rooms; `--globals` for the late-case variants; `--show-npc` for the hostiles), review every screenshot, and fix: readability floor (clues readable in lit rooms), the flask lit on the terrace, the checkpoint visible in the cold vestry, no muddy floor.
5. **Check the existing dips** (`lighting_dip` triggers in the ERB): they only show where light comes from panels, ambient or `lights`, so each room keeps at least one `lights` entry; emitters (candles, glows) hold.
6. **Record** in `docs/agents/LIGHTING_LOG.md` the new room types and any config worth reusing; then run the `room-pov-background` pass on the finished rooms.

## 7. Open points for the owner or other agents

1. Approve the three PixelLab batches (about 54 generations) before any are run.
2. Dagon art and size (the other agent): reserved footprint 96x96 at the font; the idol is ours and should match his design when it lands.
3. Proposed scenario moves, each to be re-tested: Gwen to the desk's east end; the bar bags beside Oduya and Wrona; the hall side table near the lectern; hooks, tide gate and the manifestation set in the undercroft. None is made by this plan.
4. EP3 (the area attack) and the combat plan review may change the arena clear radius.
5. `tools/pixellab_pipeline.py balance` needs a Python with numpy; the plan assumes the usual interpreter on the build machine.

## 8. Assumptions log

- The in-game tour, not just previews, was used for the critique (the preview does not draw scenario sprite overrides, NPCs or doors).
- Door sides come from `predict_door_sides.py`; hidden-row analysis from the tour screenshots and the layout grid.
- Sprite sizes come from `scripts/room_gen/catalog.json`; coordinates in the tables are indicative.
- Names and sizes of new `lodge_*` art are proposals; PixelLab may not return those exact sizes, and the room builders adjust.
- The R'lyeh Society name is a placeholder in the story plan and is not used on any new sign (signs say "Members only", "Vestry", "Cloaks").
