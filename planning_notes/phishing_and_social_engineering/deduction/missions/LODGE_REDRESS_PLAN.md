# eh_lodge: the room redress and relight (plan only), rev 2

Status: PLAN, **rev 2** (answers every finding in `reviews/LODGE_REDRESS_R1.md`, GO with changes; the table in section 9 maps
finding to change). Nothing here is applied: `scenarios/eh_lodge/scenario.json.erb` and every map are untouched, and **no PixelLab
run is made until the owner approves the art budget (section 4)**. Source of the order: owner answer `lodge_lighting_taste`
(`../OWNER_ANSWERS_2026-12-03b.md`): "The rooms need complete redesigning created using the usual room dressing cycle", then lighting.
Method: `.claude/skills/mission-room-dressing/SKILL.md` (planning stage), then `L7L_LIGHTING_PLAN.md` rev 2 and `mission-room-lighting`.
The monster becomes Dagon (`DAGON_STORY_PLAN.md` rev 2): the lodge is a converted Victorian seamen's chapel, the undercroft font is fed
from the sea by a culvert nobody has found, and Dagon rises through the font at full tide.

Evidence: previews of every map in `/data/tmp/scratch/lodge-redress/r1/`; an in-game tour of the real scenario (keyless server :3116,
game 1684, `swap-scenario-game.rb test_seating eh_lodge --unlock-all`, server stopped by PID) in `/data/tmp/scratch/lodge-redress/r2/`.
`slot_audit.py --verbose`: **51 problems** (37 NO SLOT, 14 SIZE).

---

## 1. What is wrong, across the building

The lodge is dressed with stock maps from other missions, so it reads as an office park:

| Room | Stock map it borrows | Looks like now |
|---|---|---|
| foyer | `room_reception` | pink open-plan counter, purple carpet, garden plants, stacking chairs |
| hall | `room_meeting` | boardroom table, swivel chairs |
| bar | `room_ca20_cafe` | canteen: vending machine, bean bags, foosball, recycling bins |
| terrace | `room_lw_kitchen` | indoor green lobby, red steel fire door, waiting chairs; no sea |
| library | `room_break` | break room: sofas, stacked chairs, bare tables |
| office | `room_office` | three open-plan desks with PCs, two blackboards |
| cloakroom | `room_archive_1x2gu` | seven filing-drawer stacks |
| vestry, sea steps, undercroft | **one shared `room_closet`** | the same pentagram-and-rune closet three times; the steps have no objects |

Cross-cutting faults:

1. No theme and no shared look; ten rooms, eight stock sheets.
2. 37 scenario objects have no slot and land at random (raffle drum, visitors' stand, AV cupboard, four hall tables, bar fridge, bags, phone, catalogue PC, copier, door controller, reader log, tide gate, errand items); 14 notes slots carry 20-60 px sprites that hang off the slot's top-left.
3. Wrong sprites: hospital chart board as the case board, hospital chair as the smokers' bench, wall clock standing on the floor as the tide clock, a tape-deck vitrine as the display case, civil-defence yellow vests on the undercroft hooks.
4. **Hidden rows.** Hall, library, bar, vestry, sea steps and undercroft each have a room below that overdraws their bottom 64 px (seen in the tour). Foyer, terrace, office and cloakroom have nothing below.
5. **NPC tap frames** (80x80: x -40..+40, y -71..+9 round the centre = position x 32) sit on interactables: Gwen on the desk's lever items, Kwame on the counter top, Menon on the AV laptop and dock, Oduya and Wrona on their bags.
6. **Door mouths blocked:** the undercroft tide gate (7.4, 3.4) and robe hook A (1.8, 3.4) stand in the E and W door mouths; the terrace N and W doors share a corner.

### 1.1 Approach: ten lodge-only map types, four material families (S1)

Each lodge room gets its own map type (`room_lodge_foyer`, `_hall`, `_bar`, `_terrace`, `_library`, `_office`, `_cloakroom` (10x6), `_vestry`,
`_sea_steps`, `_undercroft`), so nothing touches m01-m10, CyberAware or the hospital rooms. New code, modelled on the m10 set:
`scripts/room_gen/make_lodge_tileset.py` (room6 layout, no rescaling), `make_lodge_props.py` (hand-drawn flat items), `lodge_rooms.py` (ten builders, registered like
`m10_rooms.py`). Registration per new type: `game.js` `tilemapTiledJSON`, the enum in `scripts/scenario-schema.json`, the room table in `README_scenario_design.md`, the list above `builders`
in `generate_rooms.py`, and the scenario room `type` (done at build, not now). New objects: `register_object.py [--wall]`; after each registration run `generate_rooms.py --check` on a sample of other
rooms, because it appends to the shared `objects_hospital_extras.tsx` (R1).

Only **four sheet families** are painted, with per-room decals: **public** (oak and green: foyer, hall, bar, library, office), **plain** (cloakroom), **outdoor** (terrace), **stone** (vestry, sea steps,
undercroft). First check whether the m10 stone sheet (`make_m10_tileset.py`) can be the stone base. Every sheet passes `check_room_walls.py` (floor at y 64; `raise_back_wall()` if not).

Look: a converted chapel: dark oak dado, sea-green and slate walls, brass, runner carpet, oak boards; warm and polished in public rooms, plain and worn in office and cloakroom, cold stone in the vestry,
wet dressed stone in the steps and undercroft, flagstone and sea wall on the terrace. Decals: foyer a **compass rose or tide-chart medallion at the spawn tile, not a star** (C1: the Drowned Star is the one sign
that damns alone; nothing in a public room may look cult-marked); hall a red runner up the aisle; library an oval rug; office a worn rug; cloakroom a boot mat; steps a brine runnel; undercroft see 2.10.

### 1.2 Two tiers (S2)

| Tier | Rooms | Treatment |
|---|---|---|
| **Full** (the player lingers; the finale) | foyer, hall, bar, library, undercroft | new sheet, new layout, the new art that sets the room's identity |
| **Light** | office, cloakroom, terrace, vestry, sea steps | new sheet, reused or recoloured props, at most one or two new sprites where gameplay needs them (terrace bench, cloakroom peg rail, vestry chest and Codex); sea steps need **no PixelLab art** |

### 1.3 Reuse before art (S3)

A palette recolour does not rescale, so it follows the no-rescaling rule; each recolour is registered under its own name.

| Need | Reuse or recolour (not PixelLab) |
|---|---|
| AV cupboard | `drinks_cabinet1` or `sideboard1` |
| AV table, console table | `display_table1` or `sideboard1` |
| side desk, oak desk, secretary's desk | `exec_desk_mahogany1` |
| raffle table | `display_table1` with a cloth |
| display case | `trophy_cabinet1` or `display_case3` recoloured to oak |
| lecture seat rows | palette recolour of `lecture_seat_row1` |
| coat hooks | recolour of `m10_coat_hooks1` |
| card cabinet | `filing_cabinet` recoloured |
| drawer pedestal | `bedside_cabinet_slim1` recoloured |
| vestment cupboard, pigeonholes | `supply_shelves1` or `m09_shelves_half1` recoloured |
| reader log panel | `m10_door_panel1` or `m09_door_controller1` |
| benches | `hce_bench1` |
| sea door | `hce_cage_door1` or `m10_service_door1` recoloured |
| umbrella and stick stands | one hand-drawn stand used in both rooms |

---

## 2. Per-room plan

Conventions: positions in room pixels (x left, y feet) unless a scenario `position` in tiles (x 32) is named; scenario `position` is a sprite **centre** (the feet sit about a tile lower, skill). All coordinates
are indicative and re-measured on a render at build. Rooms are 320x320 (cloakroom 320x192). Doors (`scripts/predict_door_sides.py`): N and S doors in the **left corner (x 32-64)**; E and W doors on row 2 (mouth
y 64-118; x 32-92 west, 228-288 east); keep each lane (two tiles in) clear of solids. **Hidden rows:** hall, library, bar, vestry, sea steps, undercroft lose y >= 256 (see the centre rule in 2.10).

### 2.1 Foyer (full; start room; Gwen)

**Wrong.** Pink desk, purple carpet, garden plants; 15 NO SLOT (case board, guest PC, raffle drum, visitors' stand, AV cupboard, three lever items, five raffle cards), 2 SIZE (notice board, tide board); cards and case board lie on floor.
**Target.** Chapel porch turned members' lobby: marble chequer, oak dado, the brass tide board, a porter's desk with bell, raffle table with the drum, coat hooks, pilot charts, lifebuoy. It sets the style.

| Zone | Prop | Source |
|---|---|---|
| Back wall left | N door lane; **case board** (cork and baize wall board, top-left y 24) | hand-drawn `lodge_case_board`, as-type onto the slot |
| Back wall centre | **porter's desk** (bell, ledger, phone, guest PC); Gwen stays behind it | **new `lodge_porter_desk`** (batch 1) |
| Back wall above desk | brass **tide board** (flat, y 16-42), framed chart, barometer | hand-drawn `lodge_tide_board` |
| Back wall right | members' portal PC on a side desk; key safe low beside it | `exec_desk_mahogany1` recoloured; `pc10`, `safe2` |
| Back wall left of desk | notice board (x 76-118, top-left y 24) | `notice_board1` as-type |
| Floor left (y >= 140) | **raffle table** carrying the five raffle cards in two rows, 32 px apart | `display_table1` recoloured with cloth |
| Floor right (y >= 130) | **"left for members" side table** carrying the three lever items, 32 px apart; AV cupboard and visitors' stand against the east wall below the E door lane | `sideboard1`/`drinks_cabinet1`, recolour; `lectern1` |
| Raffle drum | accepts object, brass drum | **new `lodge_raffle_drum`** (batch 1) |
| Front, E door side | coat hooks, umbrella stand, brass mat, two oak hall chairs facing the desk | recolour `m10_coat_hooks1`; hand-drawn stand; `lw_chair_*` |
| Decor | lifebuoy in the W wall strip, framed portraits, a desk lamp | hand-drawn `lodge_lifebuoy`; `uni_portrait1`, `victoria_portrait1`, `bankers_lamp1` |

**Scenario slots (build step).** Case board and tide board `as-type`; raffle drum, book stand and AV cupboard real sprites of their base types, `useFrom` dy -1.5 left alone (the stand point stays on clear floor). **G7: Gwen stays at (5.0, 3.6)**
(her centre (160, 115) is clear of the E door mouth; her frame covers x 120-200, so **the lever items and cards move, not Gwen**): the lever items and raffle cards get new tile positions on the two side tables, outside x 120-200 and 32 px apart (proposed scenario position edits at build; re-run the foyer lever carry).
**Constraints.** Key safe and lodge phone are on the critical path (reachable, not behind a plant or chair); W door lane (office) and E door lane (cloakroom) bare; the foyer is always loaded first, so the foyer `accepts` objects stay here (EH_LODGE_PLAN 5.3 condition 12). No solid within two tiles of either door mouth.

### 2.2 Great Hall (full; Menon)

**Wrong.** Boardroom table and swivel chairs; four `table` objects with no slot (side table, signing table, display case, tide clock), AV dock no slot, 2 SIZE (cup, lectern); the tide clock is a wall clock standing mid-floor; the display case is cut off by the foyer; Menon's frame covers the AV laptop and dock.
**Target.** The old nave: a pale green-glass **sea window** in the back wall, oak panelling, brass wall lamps, **one short row of lecture chairs**, a lectern on a low dais, the pilots' longcase tide clock, an oak display case, a signing table, a slide screen, and **a hand-drawn tide bell over the N door** (the vestry door; matches `door-vestry` in `ICON_BOARD_PLAN` 4.2, C4; check the `hall` icon (the sea window) the same way so the icon artist and builder share one picture).

**G6: keep every accepts object within half a tile of its scenario tile and swap only its sprite**, so carry timing holds. Stand points are on the aisle: side table (7.6, 5.2) stand x 6.1; signing table (7.4, 7.4) stand **x 5.9**; display case (3.2, 6.9) stand x 4.7; tide clock (3.2, 5.2) stand x 4.7. The proposal to move the side table is dropped.
Recorded drift (not changed in a dressing pass): hall `accepts` objects use `useSeconds` **10** (scenario lines 975-1041), foyer 4, 6, 10; EH_LODGE_PLAN 5.3 condition 13 says 4. Settle that at the next scenario packet.

| Zone | Prop | Source |
|---|---|---|
| Back wall left | lectern on a dais | `lectern1` as-type onto a real lectern |
| Back wall centre | **sea window**, green glass (the lighting emitter anchor and the board icon's picture) | **new `lodge_sea_window`** (batch 1) |
| Back wall right | slide screen; AV table with laptop, dock, cup as table items; Menon behind it | `display_table1`/`sideboard1`; table items |
| Floor | **G5: one short row of four to six chairs, feet y 140-160, with a central gap**, below row 4 and above the stand points (y >= 166); the library-bar line (row 2, y 64-118) stays clear | recolour of `lecture_seat_row1` |
| West wall mid | display case; **longcase tide clock** (floor-standing) | `trophy_cabinet1` recolour; **new `lodge_longcase_clock`** (batch 1) |
| East wall mid | side table (console, water jug); signing table (leather top, ledger, pen) | `sideboard1`; `display_table1` recolour |
| Floor | Menon's laptop bag (his `needsHome`) at the row's east end | sprite `bag3` |

**Constraints.** Four `accepts` objects; every stand point on clear floor within the visible 8 rows; the carry play check is re-run straight after. Four doors: one-tile lane between every pair of mouths; N door lane (locked vestry) open. The window glow steps down with right calls (plan 14) and anchors on `lodge_sea_window` and the tide clock.

### 2.3 Bar (full; Kwame, Oduya, Wrona)

**Wrong.** Canteen props; 11 NO SLOT (fridge, snack dish, briefcase, phone, duffel, notes, clicker, sheet...), sherry glass SIZE; frames cover the counter top and the bags and phone.
**Target.** The Society's snug bar: oak counter with brass rail, bottle-lined back bar with a mirror, round tables and club chairs by the panelling, dartboard, ship's bell, the harbour lamp (`m10_caged_lamp1`, kept for the lighting plan). The warmest, brightest room.

| Zone | Prop | Source |
|---|---|---|
| Back wall | **back bar**: bottles, mirror, kettle at the west end; `undercounter_fridge1` at the east end (the fridge lever) | **new `lodge_back_bar`** (batch 1); `kettle1` table item |
| Mid-back | **G8: bar counter, extent about x 96-224, feet y 140 or more**, in the **tables** layer; the row-2 W-E line behind it stays open; the counter's front is reachable from the player side | **new `lodge_bar_counter`** (batch 1) |
| Counter top | sherry glass (as-type `coffee_cups`); lever items (speaker's notes, clicker, sign-in sheet) **outside Kwame's frame span x 120-200**, 32 px apart (two at the counter ends, the third on a small snug table in front); proposed scenario position edits at build | table items |
| Floor left / right | Oduya's round table and stools; Wrona's window seat; bags and Oduya's phone **beside** (not under) the NPC frames | `cafe_table_round1`, `club_chair_w1`, `lw_oval_table1`; stools recoloured `aw_chair_*` |
| Walls | dartboard, bell, harbour photo, harbour lamp | `uni_dartboard1`, hand-drawn |

**Constraints.** Kwame (the pressable witness; takes lever items): post (5.0, 3.0) stays, reachable from both doors. Kettle and snack dish `useFrom` dy +1.5 need clear floor south of the back bar. Door lanes clear; nothing solid in the row-2 line between W and E doors.

### 2.4 Terrace (light; no NPC)

**Wrong.** Indoor lobby with a red office door, waiting chairs, water cooler; smokers' bench is a hospital chair; the flask floats on bare floor; both notes NO SLOT; N and W doors share a corner.
**Target.** Stone terrace at dusk: flags, low sea wall, harbour lamps, heavy bench, lifebuoy, rope coil, bollard, tide-height post, whitewashed wall with a lamp over the N door. The `terrace` icon (bench and sea wall) uses the same picture (C4).

Props: **new `lodge_bench`** (batch 1; oak and iron, in the **tables** layer, flask as a conditional table item at its east end); hand-drawn `lodge_tide_post`, `lodge_rope_coil`, `lodge_bollard`, lifebuoy; `outdoor-lamp1..4`; sea wall and posts in the sheet; lobster pots as decals, not sprites. Remove the red door.
**Constraints.** **The flask is a critical clue** (`hip_flask`): lit and visible in motion mode, at least 32 px from any other interactable's top-left, not under the bench's own back; observations keep "T.W. scratched on the cap". The bench stays the `fresh_air` affordance (`useFrom` dy +1.5, 10 s): keep 48 px of bare flags in front. W and N door lanes clear (N leads to the sea steps).

### 2.5 Library (full; Quayle, Hargreaves)

**Wrong.** Break-room sofas and bare tables; catalogue PC and copier no slot, the copier sits in the hidden rows.
**Target.** Panelled reading room: shelving on three walls, oval reading table with lamps and the catalogue PC, club chairs by Quayle, Hargreaves's oak desk, globe, card cabinet.

Props (reuse): three `bookcase` and `lw_ledger_shelves1` across the back; `club_chair_e1`, `lw_oval_table1` (tables layer, PC and `bankers_lamp1` on it), `exec_desk_mahogany1` for Hargreaves, `floor_globe1`, `periodicals_rack1`, recoloured `filing_cabinet` as the card cabinet. **Copier `photocopier1` against the east wall, feet y about 240** (above the hidden rows; stand point north of it clear). **No new PixelLab art** in this room (ladder cut).
**Constraints.** Both suspects carry lever items to the hall (leash and `useFrom` unchanged); E door lane clear; catalogue PC reachable, not behind a chair; bags outside the NPC frames.

### 2.6 Secretary's office (light; Siobhan; locked RFID)

**Wrong.** Open-plan desks and blackboards; door controller no slot; the drawer is a 61 px cabinet on a 30 px slot; three objects crowd one desk.
**Target.** One private oak desk with lamp, PC, mug, booking sheet; key cabinet, filing cabinet, sash window, tide calendar. Props: `exec_desk_mahogany1`, `lw_sash_window1`, `key_cabinet1`, `filing_cabinet`, recoloured `bedside_cabinet_slim1` as the drawer pedestal, `m09_door_controller1` as-type `ops_log_terminal` (wall item, top-left y <= 28), hand-drawn `lodge_tide_calendar`.
**Constraints.** Motion-sensor lighting: the controller, PC and drawer must read under the torch, 32 px apart. Siobhan's `needsHome` is her PC: the chair is `fixed`, placed where she sits, home within 25 px, clear straight line (skill, fixed chairs). `needsPrivateTo` unchanged; E door lane clear.

### 2.7 Cloakroom (light; no NPC; locked hatch)

**Wrong.** Archive stacks; five errand items land at random; coat rail 45 px on an 11 px slot.
**Target.** Narrow cloakroom: peg rails, hat shelf, pigeonholes, bench, lost-property box. **New `lodge_peg_rail`** (batch 2; fixes the coat rail SIZE line); recoloured `m09_shelves_half1` pigeonholes; `hce_bench1`; the shared hand-drawn stick/umbrella stand.
**G10: each of the five errand items gets an explicit tile `position` (or a slot of its own base type) on the stand, bench or shelf, 32 px apart**, confirmed by `slot_audit.py` and `test/unit/scenario_object_tile_bounds_test.rb` (the room is 10x6). W door lane clear; no `accepts` object here.

### 2.8 Vestry (light; locked biometric; respawn checkpoint)

**Wrong.** The undercroft's pentagram room again; reader log no slot; chest and Codex lectern SIZE.
**Target.** Cold robing room off the chapel: stone flags, robes on pegs with the Drowned Star edging, vestment cupboard, robing chest, brass-and-Bakelite reader panel, the Codex on its stand, a slit window. No pentagram; **no stone font-bowl** (C2: the only font is the undercroft's).
Art: **new `lodge_robe_hook` (robed and empty frames, shared with the undercroft), `lodge_robing_chest`, `lodge_codex_lectern`** (batch 2; use `DAGON_STORY_PLAN`'s prompts: fish-scale and wave carving with the Drowned Star, not squid); reuse `m10_slit_window1`, recoloured `supply_shelves1`, `m10_door_panel1`/`hq_badge_reader1` for the reader.
**Constraints.** **Respawn checkpoint (8.0, 2.5) = (256, 80):** bare floor x 224-290, y 64-110. **G9: the robing chest goes on the west half**, not near the arrival square of a KO'd player (the "Go again / Pull out" confirm fires on `room_entered:lodge_vestry`, CULT_PENALTY). The doormen are **undercroft NPCs at the stair foot**, not vestry NPCs (wording fixed). Reader panel reachable from the S door; the reader log is its own source (`vestry_reader`). Cold, flickering light (relight).

### 2.9 Sea steps (light; NPC-only until the close)

**Wrong.** No objects and the same map as the undercroft.
**Target.** Wet dressed-stone stair cut down from the terrace, ironwork rail, barnacle and weed, brine runnel, an iron-bound sea door, a lantern hook, torches. **No PixelLab art:** the stair, runnel, barnacle and kelp are sheet decals; hand-drawn rail and lantern; the sea door a recoloured `hce_cage_door1` or `m10_service_door1`; nets as a decal. **No scenario objects.** S and W door lanes clear: NPCs walk the stair when the close opens it. Visible through the door before entry (relight: the `lights` pool draws at 0.6 when off).

### 2.10 Undercroft (full; the finale arena; Dagon)

**Wrong.** Pentagram candle rings and rune rugs; font a notes slot on a 14 px sprite; yellow vests on the hooks; tide gate no slot and in the east door mouth; hook A in the west door mouth.
**Target.** The chapel's crypt over a sea cave, drowned and holy: low vaulted dressed stone, a **carved frieze of waves and fish-scales in the wall face**, the **font** brimming with green seawater, a **brine channel running across the floor from the font to a flooded culvert pool in the south-east corner** (where Dagon stands; he rises through the font's water and fights from the pool), pillars **painted into the wall face**, kelp-hung robe hooks, chapel benches, nets and pots as **wall-strip decals**. The Drowned Star is a **star sinking under wavy lines, not enclosed** (matches `DAGON_STORY_PLAN` rev 2 and `ICON_BOARD_PLAN`'s dominant-star icon, C3; a closed ring would be a pentacle). **G4: the floor "circle" is painted as wave lines and flagstones in sea-green and stone, with no closed bright ring** and nothing in the area-attack telegraph's colour (COMBAT_PLAN draws the true hit zone; check a lit shot with the ring wind-up showing and with the font at full stage). **Webbed handprints on the font's rim**; the idol of Dagon is **deferred** (C5: it must match a creature sprite that does not exist, and the frieze already does its job).

**G1: dress to the pinned positions; positions do not move to fit the dressing.** `test/js/lodge-tide-sim.test.mjs:896-967` pins: every hostile >= 4 tiles from the stair arrival (1, 2.5) and >= 3 tiles from either door; the Dreamer >= 6 tiles from the arrival; every undercroft object >= wake + 1 = 4 tiles from the Dreamer; a doorman's 3.5-tile wake reaches hook B but not the gate, the sea door or `dreamerStand` (5.8, 7.6); waves >= 3 tiles from the player; spots >= 0.9 apart. So:

- **Font stays at (6.0, 3.5); the Dreamer post stays at (7.0, 7.6)** (subject to G2's measurement); the circle's waves and the culvert pool are painted around the robed figures' posts ((5.2, 4.2), (5.6, 2.4)) and the other fixed posts (doormen (2.0, 6.2), (1.6, 7.8); backfire (3.4, 7.2), (3.4, 8.4)).
- **Hook A** moves out of the west door mouth onto the **west wall strip below the lane** (x 12-30, about rows 4-6; a 16x36 hook fits the strip's 18 px). **Hook B stays** within 3.5 tiles of a doorman.
- **Tide gate** moves out of the east door mouth onto the **back wall, right of centre** (top-left y <= 28, about x 244). The only test edit is `SEA_SPOTS[1]` (7.4, 3.4) to match. Every move is proven by `bin/test-js test/js/lodge-tide-sim.test.mjs` passing unchanged apart from that one constant. Any other failing assertion means a pinned position moved: stop and re-plan (R4).

**G2: the overdraw rule in sprite centres.** A scenario `position` is a centre and the feet sit about a tile lower: today's Dreamer post (7.6) has feet near y 275 and a proposed 7.2 still about 262, both overdrawn. Rule: a normal (64 px) cast member's **centre y must be about 7.0 or less**; Dagon, drawn 1.5x to 2x (`DAGON_STORY_PLAN` 4.1), **about 6.5 or less** for a 96 px frame. **Measure the real overdraw on the tour first** (the NPC depth may draw over the room below). If a post must move, (6.5, 6.5) to (7.5, 6.5) passes the 6-tile arrival rule (about 6.9), but every G1 rule is re-checked after the move, and `backfire_b` (3.4, 8.4) needs a decision. **Written arena box for the builder:** floor **x 1-9 tiles, y 2-7 tiles (centres)** plus the fixed posts above.

**G3: the fed Dagon (chaseSpeed 190, 2-tile ring, `recoverOnLeash`; the escape is leaving through a door).** **No floor solids in the undercroft except the font**, which stays **no taller than about 32 px** (so the planned 56x44 font becomes a low, wide basin). Pillars, benches, nets and pots are painted into the wall face or placed on the wall strips and hidden rows as decals. **Keep the diagonal from the Dreamer post to both doors clear, at least 3 tiles wide.** (Note for the cult-penalty owner: `lodge-tide-sim.test.mjs:927` asserts every hostile's chaseSpeed < 150, which the fed tier must change.)

**Constraints.** Robe hooks and font keep their `notes` text; both door lanes clear; the room is dark, so each sprite must read against the lit pools; reserve a 96x96 clear footprint for Dagon at the culvert pool.
**U1 / U2 split (B2).** **U1** (sheet, posts, arena box, wave and brine decals, culvert pool, wall-face pillars, hooks and gate moves with the `SEA_SPOTS[1]` edit) lands in **phase 0**, because COMBAT_PLAN P7 needs the arena fixed ("build only after the lodge redress lands"). **U2** (the final font and gate art) follows Dagon's art, so the redress does not wait on Dagon and the combat plan does not wait on the redress.
**R2:** the tile-bounds test flags only rooms with a `south` connection; the undercroft has none but is overdrawn, so the undercroft proof adds an explicit centre-y check.

---

## 3. Build order: grey-box first, then art (B1)

**Phase 0, grey-box (no PixelLab).** Build all ten sheets and rooms with **reused and recoloured props only** (placeholder porter's desk, counter, bench, font, tide gate, longcase clock, window, peg rail, hooks, chest, Codex), real slots for every scenario object, in this order: foyer, hall, bar, library, terrace, office, cloakroom, **vestry with the undercroft U1** (they share the stone sheet and the checkpoint and fed-tier flow, B4), sea steps. Phase 0 is done when the slot audit is 0 problems, the lanes, NPC frames and arena box are proven, the sim tests pass and the carry check is green.
**Phase 1, art.** Batch 1 then batch 2 (section 4) replace the placeholders sprite for sprite, each room re-proved. **U2** after Dagon's art.

### 3.1 Proof per room (B3), after each room

1. `generate_rooms.py --check <room>`; `check_room_walls.py` on its sheet.
2. `slot_audit.py --notes scenarios/eh_lodge/scenario.json.erb`: 0 problems for that room.
3. `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb`: 0 errors, with exactly the **eleven** expected accepts warnings (EH_LODGE_PLAN 5.3 condition 12).
4. `bin/test-js` for the six `test/js/lodge-*.test.mjs` files plus `validator-room-types` and `npc-area-attack`.
5. `bin/rails test test/unit/scenario_object_tile_bounds_test.rb` under `flock /home/deploy/BreakEscape/tmp/tests.lock` (positions against each new map's size and the hidden rows).
6. The carry play check after the foyer, hall, bar and library (28 s band, plan 6.1).
7. In-game screenshots with every room unlocked, **a dark and a lit render of that room** with its emitters re-anchored (L1, section 6), and the skill's step 4 playtest items.
8. `check_mapping_index_drift.rb` (R3: types, positions and `as-type`s only; no `eventMappings` inserted).
After the last room: `validate_scenario.rb` at 0 errors, dungeon graph unchanged (no lock or key changes).

## 4. New art budget (cap 30 generations; owner approval pending, no run yet)

**13 PixelLab objects, about 26 generations (two phrasings each), two batches, cap 30 including retries.** Prompts say "straight-on flat front view, square to the wall"; one canvas per batch; `contact.png`; `import_pixellab_objects.py`. Run `python3 tools/pixellab_pipeline.py balance` before and after each batch (it failed here: the default python has no numpy; use the interpreter the build machine uses).

| Batch | Objects (why each earns it) |
|---|---|
| 1, public rooms (7) | `lodge_porter_desk` (foyer anchor), `lodge_raffle_drum` (accepts object), `lodge_longcase_clock` (accepts object), `lodge_sea_window` (hall light anchor and icon), `lodge_bar_counter`, `lodge_back_bar` (the bar's identity and the lever surface), `lodge_bench` (flask clue and `fresh_air`) |
| 2, story and finale (6) | `lodge_peg_rail`, `lodge_robe_hook` (robed and empty frames, vestry and undercroft), `lodge_robing_chest`, `lodge_codex_lectern`, `lodge_font` (low, wide, 32 px or less), `lodge_tide_gate` |

Batch 2's undercroft items do not depend on Dagon's look. **Hand-drawn (free):** `lodge_case_board`, `lodge_tide_board`, `lodge_notice_board` art, `lodge_lifebuoy`, `lodge_tide_post`, `lodge_rope_coil`, `lodge_tide_calendar`, `lodge_wall_lamp`, `lodge_ship_model`, `lodge_iron_rail`, `lodge_lantern_hook`, the stick/umbrella stand, `lodge_bollard`, **the tide bell over the hall's N door**, net and kelp decals. **Cut:** `lodge_stone_bowl`, `lodge_pillar`, `lodge_library_ladder`, `lodge_lobster_pots`, `lodge_net_heap`, `lodge_bench_stack` (sprites), `lodge_dagon_idol` (deferred). Conversation backgrounds are not in this stage (`room-pov-background` runs after the redress and relight).

## 5. Constraints collected

- **Critical path objects:** key safe, lodge phone, members' portal PC; AV laptop and the four carry objects; bar fridge and Kwame's counter; the flask; the catalogue PC; Siobhan's PC, door controller and drawer; the five errand items; reader panel, log, robing chest and Codex; the font, hooks and tide gate.
- **NPC posts stay** (Gwen (5.0, 3.6) included); no interactable inside an NPC's 80x80 frame unless it is that NPC's own home item; item moves are scenario position edits at build.
- **Door lanes** bare in every room; **vestry checkpoint** square bare; **bench flask** lit and 32 px clear; **finale arena** per 2.10; **hidden rows** per the centre rule.
- `accepts` objects only in the foyer and hall; `useSeconds` as the scenario has it (10 in the hall; drift recorded in 2.2).

## 6. The relight

**L1: relight each room as it is dressed.** The lodge's emitters are keyed on sprite names (`spooky-candles`, `torch-`), so a renamed sprite loses its light, and BE work lands in trains. Each room's proof (3.1 step 7) therefore includes its emitter re-anchor and a dark and lit render, using `L7L_LIGHTING_PLAN.md` rev 2 as the base (evening members' night, `ambient` `#c2bcbc`, warm public rooms, motion-sensor office, cold flickering vestry as the only faulty room, sea-lit steps, dark undercroft).

**Final sweep** (after the last room and U2):
1. Re-run `scripts/lighting_lookup.rb` on the new types (new sprite names change the `/lamp/` matches).
2. Confirm every anchor: hall sea window and tide clock (`above` + `floorTint`, stepped down by `deduction_right`), bar fridge, vestry candles and torches, steps lantern and torches, undercroft braziers, the font, the tide gate.
3. **Dagon recolour of the undercroft:** sea-green and teal pools at the font, the brine channel and the culvert pool; warm brazier pools at the walls; `panels:false`; low ambient (`#4a526e`); the font is the brightest source and brightens with the tide stages, **checked so it does not wash out the ring telegraph (L2/G4)**.
4. Re-tour every room dark and lit on port 3116 (`lighting-tour.sh --check`, `--player` for motion rooms, `--globals` for late-case variants, `--show-npc` for hostiles); readability floor, the flask lit, the checkpoint visible in the cold vestry.
5. Check the existing `lighting_dip`s (each room keeps at least one `lights` entry; emitters hold).
6. Record the new room types in `docs/agents/LIGHTING_LOG.md`; then the `room-pov-background` pass.

## 7. Open points

1. **Owner:** approve about 26 generations (cap 30, two batches, no run before approval). Recommended yes.
2. **Owner:** Dagon rises from the font and fights from the culvert pool in the south-east corner, so the tested fight positions stay (recommended), or the font and fight move to mid-room (re-solves the L7 live-run fixes and the sim geometry).
3. **Owner:** full treatment for foyer, hall, bar, library, undercroft, light for the rest (recommended yes).
4. Item position edits at build (foyer lever items and cards, bar lever items and bags); the tide gate and hook A moves with the `SEA_SPOTS[1]` edit; a possible Dreamer or `backfire_b` move only if the overdraw measurement forces it. None is made by this plan.
5. The `useSeconds` drift (4 in the plan, 10 in the scenario hall) for the scenario owner. The cult-penalty owner must change the chaseSpeed < 150 assertion.

## 8. Assumptions log

- The in-game tour, not just previews, was used (previews omit sprite overrides, NPCs and doors); door sides from `predict_door_sides.py`; sizes from `catalog.json`; coordinates indicative.
- Sizes of new art are proposals; builders adjust. Sign text avoids the placeholder Society name.

## 9. Rev 2: review findings and where they are answered

| R1 finding | Answer |
|---|---|
| G1 pinned undercroft positions | 2.10: font, Dreamer, posts stay; hook A to the west strip; gate to the back wall with only `SEA_SPOTS[1]` edited; culvert pool decal |
| G2 centre versus feet | 2.10: 7.0 (normal) and 6.5 (Dagon) in centres, written arena box x 1-9, y 2-7 |
| G3 floor solids, fed tier | 2.10: no solids but a low (<= 32 px) font; clear 3-tile diagonal to both doors |
| G4 ring versus waves | 1.1, 2.10: waves and flagstones, not a closed ring; lit shot with the telegraph |
| G5 hall seat rows | 2.2: one short row at feet y 140-160 |
| G6 carry objects, `useSeconds` | 2.2: each accepts object within half a tile; drift recorded |
| G7 Gwen | 2.1: Gwen stays; items and cards move |
| G8 bar counter | 2.3: x 96-224, feet y >= 140, row-2 line open |
| G9, G10, G11 | 2.8, 2.7, kept in 2.4, 2.5, 2.6 and section 5 |
| C1 no star at the foyer | 1.1: compass rose or tide medallion |
| C2 one font | 2.8: bowl cut |
| C3 star under waves | 2.10 |
| C4 tide bell, hall and terrace icons | 2.2, 2.4 |
| C5 idol deferred | 2.10, section 4 |
| S1, S2, S3, A1 | 1.1, 1.2, 1.3, section 4 |
| B1, B2, B3, B4 | section 3, 2.10, 3.1 |
| L1, L2 | section 6 |
| R1 to R5 | 1.1, 2.10, 3.1, 2.10 (R4) |

---

## 10. Phase 0 progress (grey box, paused at the coordinator's request)

Built (commit d2ba71560 plus the terrace/office commit after it): kit (`make_lodge_tileset.py` ten sheets, `make_lodge_props.py` recolours and hand-drawn `lodge_gb_*` stand-ins, `lodge_rooms.py` builders registered in `generate_rooms.py`), and the maps `room_lodge_foyer`, `_hall`, `_bar`, `_library`, `_terrace`, `_office`, each wired into the scenario (room type, positions, sprites, as-type) and into `game.js`. Not built: cloakroom, vestry, undercroft U1, sea steps (sheets exist, no builders).
Findings for the next plan:
- rooms.js matches a slot by the BASE TYPE of the object's `type`; a `sprite` key with trailing digits never matches. So each object needs a slot whose base equals its type (size within 4 px of the `sprite`), or `"position": "as-type:X"` (then the slot's own position is used). Missing bases (usb, clipboard) got alias sprites `usb1`, `clipboard1`.
- A scenario `position` is the sprite TOP-LEFT in tiles (origin 0,0); the builder `_slot()` lines are the positions to write.
- Search order puts conditional_items before conditional_table_items, so two `notes` slots must be ordered to match scenario order.
- Sheets: dark neutral seams or mortar read as the floor line in `check_room_walls` (keep luma >= 100 or chroma >= 36).
- Hall/library/bar lose y >= 256; every object there was kept above it. Undercroft overdraw not yet measured.
- Carry timings (unlock-all game, port 3116): Menon hall->foyer away 38.5 s, Quayle library->hall 39 s: inside 20-40 but at the top, because hall/foyer accepts keep useSeconds 10 (drift in 2.2).
- Validator: 0 errors, exactly 11 accepts warnings, JS lodge tests and tile-bounds test green after each room. Dark/lit renders in /data/tmp/scratch/lodge-greybox/r (foyer, hall, bar, library).
- Terrace and office have static proof only (no renders, no carry yet).
