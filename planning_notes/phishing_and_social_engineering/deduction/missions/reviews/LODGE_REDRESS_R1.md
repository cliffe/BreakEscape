# Review R1: LODGE_REDRESS_PLAN.md (93c543e03)

Reviewer: first review, read-only. Read: the plan; `OWNER_ANSWERS_2026-12-03b.md` (`lodge_lighting_taste`);
`.claude/skills/mission-room-dressing/SKILL.md` (the skill has no `references/` folder); `COMBAT_PLAN.md`;
`CULT_PENALTY_PLAN.md`; `DAGON_STORY_PLAN.md`; `ICON_BOARD_PLAN.md`; `EH_LODGE_PLAN.md` §5.3 and §6.1; the undercroft,
vestry and hall blocks of `scenarios/eh_lodge/scenario.json.erb`; `test/js/lodge-tide-sim.test.mjs` (lines 763-975);
`test/unit/scenario_object_tile_bounds_test.rb`; `tools/check_mapping_index_drift.rb`; `scripts/room_gen/catalog.json`.
Renders viewed: r1 `room_closet.png`; r2 `lodge_foyer-a`, `lodge_hall-a`, `lodge_undercroft-a`.

## Verdict: GO with changes

The survey is good. It used the in-game tour, it found the overdrawn bottom rows, the NPC tap frames and the door
mouths, and it matches what the renders show: an office park, with one occult closet used for three rooms. Ten
lodge-only map types are the right call. The changes are about three things:

1. **The undercroft plan breaks pinned finale geometry.** It moves the font, hooks, gate and Dreamer to fit the art.
   Those positions are pinned by the L7 live-run fixes and by `lodge-tide-sim` (G1 to G4). Dress around the
   pinned positions instead.
2. **The art list is about twice what the fun needs.** Most of it is decor in rooms the player passes through
   (A1). A trimmed budget of about 26 generations, capped at 30, is below.
3. **Gameplay should be proven before any art is made.** Build every room first with reused or recoloured props
   (B1), so the slot audit, lanes, carries and sim tests pass before the art budget is spent.

---

## Scope

**S1 (agree). Ten map types and one tileset family.** Each lodge room needs its own type. The rooms share stock
types with m01-m10, CyberAware and the hospital, and the closet type is used three times. A builder module
(`lodge_rooms.py`) makes the types cheap. The cost is in the art and in proving each room, not in the types. Keep
the ten. The ten sheets come from one script and only need about four material families: public (oak and green),
plain (cloakroom), outdoor (terrace) and stone (vestry, steps, undercroft). Per-room decals keep them distinct.
Check whether the m10 stone sheet (`make_m10_tileset.py`) can be the stone base before painting a new one.

**S2 (change). Put the effort where the player spends time.** Give full treatment to the foyer, hall, bar,
library and undercroft. The player lingers there, and the finale is in the undercroft. Give a light treatment to
the office, cloakroom, terrace, vestry and sea steps: a new sheet, reused or recoloured props, and at most one or
two new sprites per room where gameplay needs them (the terrace bench, the cloakroom peg rail, the vestry chest
and Codex). The sea steps need no PixelLab art: they are a sheet, decals, hand-drawn rail and lantern, and a
recoloured door.

**S3 (change). Reuse kits that already exist (checked in `catalog.json`):**

| Plan's new art | Reuse instead |
|---|---|
| `lodge_av_cupboard` | `drinks_cabinet1` (44x46) or `sideboard1` |
| `lodge_av_table`, `lodge_console_table` | `display_table1` or `sideboard1` (the scenario already uses `sideboard1`) |
| `lodge_side_desk`, `lodge_oak_desk` | `exec_desk_mahogany1` |
| `lodge_raffle_table` | `display_table1` recoloured, with a cloth |
| `lodge_display_case` | `trophy_cabinet1`, `hce_display_case1` or `display_case3` recoloured to oak |
| `lodge_seat_row` | a palette recolour of `lecture_seat_row1`, which the plan itself says. It is not a PixelLab job |
| `lodge_coat_hooks` | a palette recolour of `m10_coat_hooks1` |
| `lodge_card_cabinet` | `filing_cabinet` recoloured |
| `lodge_drawer_pedestal` | `bedside_cabinet_slim1` (16x27) recoloured |
| `lodge_vestment_cupboard` | `supply_shelves1` or `m09_shelves_half1` recoloured |
| `lodge_reader_log` | `m10_door_panel1` (18x26) or `m09_door_controller1` |
| `lodge_cloak_bench`, `lodge_bench_stack` | `hce_bench1` |
| `lodge_pigeonholes` | `m09_shelves_half1` recoloured |
| `lodge_sea_door` | `hce_cage_door1` or `m10_service_door1` recoloured |
| `lodge_umbrella_stand`, `lodge_stick_stand` | one hand-drawn stand, used in both rooms |

A palette recolour does not rescale anything, so it follows the skill's no-rescaling rule. Each recolour is
registered as its own name with `register_object.py`.

---

## Gameplay

**G1 (blocker). Undercroft: dress to the pinned positions; do not move positions to fit the dressing.**
`lodge-tide-sim.test.mjs:896-967` pins these rules:

- every hostile is at least 4 tiles from the stair arrival (1, 2.5), and at least 3 tiles from either door;
- the Dreamer is at least 6 tiles from the arrival;
- **every undercroft object is at least wake + 1 = 4 tiles from the Dreamer** (live run 3: reading hook B woke it);
- a doorman's 3.5-tile wake reaches hook B, but not the gate, the sea door or `dreamerStand` (5.8, 7.6);
- each wave is revealed at least 3 tiles from the player;
- spots are at least 0.9 tiles apart.

The plan breaks several of these:

- "Manifestation repositioned to the font's front" puts the font inside the Dreamer's wake.
- A font at the room centre (about 5.0, 4.7) is 0.5 tiles from `ded_l_robed_figure_1` (5.2, 4.2).
- Hooks on the back wall at x 96-160 are about 5.6 tiles from `doorman_1` (2.0, 6.2), so no doorman wakes at the
  hooks.

`DAGON_STORY_PLAN.md` line 52 also says "numbers, positions ... stay". Fix:

- Keep the font at (6.0, 3.5) and the Dreamer post at (7.0, 7.6), and paint the circle around the robed figures'
  posts.
- Make the story picture with a free floor decal: the brine channel runs from the font to a **flooded culvert pool
  in the south-east corner** where Dagon stands. He rises through the font's water and stands in the pool.
- Move hook A out of the west door mouth onto the **west wall strip below the lane** (x 12-30, about rows 4-6).
  The skill allows side-wall items up to 18 px wide, so a 16x36 hook fits. Hook B stays within 3.5 tiles of a
  doorman.
- Move the tide gate out of the east door mouth onto the back wall, right of centre, and update `SEA_SPOTS[1]`
  (7.4, 3.4) in the test to match.
- Every move is proven by `bin/test-js test/js/lodge-tide-sim.test.mjs` passing unchanged, apart from that one
  constant.

**G2 (blocker). Feet versus centre in the vertical budget.** The plan says "feet at y 256 or above" but proposes
tile `position`s, which are sprite centres (skill: "the feet sit about a tile lower"). Its proposed manifestation
y 7.2 has its feet at about 262 px, still overdrawn. Today's post (7.6) already has its feet at about 275.

- Write the rule in centres: a 64-px cast member's centre y must be about 7.0 or less.
- Dagon is drawn at 1.5x to 2x (`DAGON_STORY_PLAN` §4.1): his centre must be about 6.5 or less for a 96 px frame.
- Measure the real overdraw on the tour first. The NPC depth may draw over the room below, or may not.
- That puts the Dreamer post in conflict with the "6 tiles from the arrival" rule. (6.5, 6.5) to (7.5, 6.5) passes
  (about 6.9 tiles), but check every G1 rule after the move.
- Give the builder a written **arena box**: floor x 1-9 tiles, y 2-7 tiles (centres), and the fixed posts.

**G3 (high). The fed Dagon (190 speed) and solids in the arena.** `CULT_PENALTY_PLAN` gives the fed tier
chaseSpeed 190 (faster than the player's 150), a 2-tile ring, and `recoverOnLeash`, so the escape is leaving the
room through a door.

- Pillars "flanking the font's back arc" and benches along the west edge put solids on the escape line from the
  south-east post to the west door. NPC chase is pathfound on a 32 px grid, so a 1.5-2x body can catch on gaps the
  grid thinks are open.
- **No floor solids in the undercroft except the font.** Paint the pillars into the wall face of the sheet. Put the
  nets, benches and pots on the wall strips or in the hidden rows as decals.
- Keep the diagonal from the Dreamer post to both doors clear, at least 3 tiles wide.
- Keep the font no taller than about 32 px. The plan's own "no sprite taller than 40 px in the arena" already rules
  out its 56x44 font.
- Note for the cult-penalty owner, not this plan: `lodge-tide-sim.test.mjs:927` asserts every hostile's
  chaseSpeed is below 150, so the fed tier must change that test.

**G4 (high). The painted circle versus the ring tell.** A 160-px ring decal under the fight looks like the
area-attack ring telegraph. COMBAT_PLAN makes the telegraph draw the true hit zone, and the fed tier fires two
rings. If the floor circle is painted as a ring line, players will dodge the paint or ignore the real tell. Paint
the circle as wave lines and flagstones in sea-green and stone, with no closed bright ring, and keep it away from
the telegraph's colour. Check it in a lit screenshot with the ring wind-up showing.

**G5 (high). Hall seat rows across the door line.** In the hall the W and E doors are on row 2 (mouth y 64-118).
"Two blocks of lecture chairs ... floor, upper" sit across the library-to-bar line, and that line is the path for
four carries (Quayle and Hargreaves from the library, Oduya and Wrona from the bar).

- Put the seat rows below row 4 (feet y 140 or more), between the aisle and the accepts tables.
- Or use one short row a side.
- Re-run the carry play check after the hall changes. The plan already asks for that.

**G6 (medium). Carry objects: keep their tiles.** The four hall `accepts` objects stand at:

- the side table (7.6, 5.2);
- the signing table (7.4, 7.4);
- the display case (3.2, 6.9);
- the tide clock (3.2, 5.2).

Their stand points are on the aisle at x 4.7 / 5.9 / 6.1. The plan's list leaves out the signing table's (5.9,
7.4). Keep each accepts object within half a tile of where it is, and swap only its sprite, so the carry timing
holds. Drop the proposal to move the side table.

Correction: the plan says "`useSeconds` 4 stays". In the scenario the hall accepts objects use **10**
(`scenario.json.erb:975-1041`), and the foyer uses 4, 6 and 10. EH_LODGE_PLAN §5.3 condition 13 asks for 4. Either
the plan or the scenario has drifted: record what is true, and do not change it in a dressing pass.

**G7 (medium). Gwen's proposed move puts her in the cloakroom door mouth.** At (7.0, 3.4) her centre is (224, 109),
in the E door mouth (x 228-288, y 64-118). Her frame (x 184-264) also still covers a desk item at x 195. Keep Gwen
at (5.0, 3.6). Lay the three lever items on the desk's west end or on the raffle table, outside x 120-200. The
same check applies to Kwame: his frame covers the counter top from x 120 to 200, so the three lever items go
outside that span, still 32 px apart.

**G8 (medium). Bar counter versus the door lanes.** The side doors open into row 2, which is the back of the room.

- Give the counter a stated extent: about x 96-224, feet y 140 or more.
- Leave the row-2 W-E line behind it open.
- Keep the counter's front reachable from the player side for the lever items and for talking to Kwame.

**G9 (medium). Vestry checkpoint and contents.** The bare square at (256, 80) is right.

- Put the robing chest on the west half, not "near the E side". It must not sit near the arrival square of a
  player KO'd by the fed tier (CULT_PENALTY's "Go again / Pull out" confirm fires on `room_entered:lodge_vestry`).
- The plan says the doormen "stand on the vestry stairs". They are undercroft NPCs at the stair foot. Fix the
  wording.
- Cut the vestry's "dry stone font-bowl": C2.

**G10 (low). Cloakroom errand items.** "Errand items drawn from [the stand] so they land inside it" has no
mechanism. Give each of the five items an explicit tile `position` (or a slot of its own base type) on the stand,
the bench or the shelf, 32 px apart. Then confirm with `slot_audit.py` and `scenario_object_tile_bounds_test.rb`.
The room is 10x6.

**G11 (agree).** The terrace flask rules, the office motion-light readability, the library copier above y 256, the
sea steps having no objects, and the critical-path list in §5 are all correct and complete.

---

## Consistency

**C1 (change). No star in the foyer floor.** In `DAGON_STORY_PLAN` H4 the handler says "A Drowned Star in a members'
lodge. That's Dagon's seal". In `ICON_BOARD_PLAN` the sigil is the one sign that "damns alone" and is drawn as a
dominant five-point star. A brass star inlaid at the foyer spawn makes the public lodge look cult-marked and blurs
that clue. Use a compass rose or a tide-chart medallion instead.

**C2 (change). One font.** The story's font is in the undercroft ("the chapel's font ... fed from the sea"). A
second, dry stone bowl in the vestry gives players a wrong target. Cut it; that also saves a generation.

**C3 (change). The undercroft star must not be a pentagram.** The plan rejects the stock pentagram ring and then
asks for "the Drowned Star inlaid ... as the circle". That is a star in a ring, which is a pentacle. Follow the
icon spec: a star sinking under wavy lines, not enclosed. This also helps G4.

**C4 (add). The vestry door icon.** `ICON_BOARD_PLAN` §4.2 draws `door-vestry` as "a chapel door with the tide bell
above it". Hang a hand-drawn tide bell above the hall's N door, which is the vestry door. It costs nothing, and the
board's icon then matches a real place. Do the same light check for the `hall` icon (the sea window) and the
`terrace` icon (the bench and sea wall), so the icon artist and the room builder use the same picture.

**C5 (agree, with a note).** The seamen's chapel reading, the culvert, the robes' Drowned Star edging and the
chapel benches all fit `DAGON_STORY_PLAN`. Use its prompt changes for the Codex lectern and robing chest
(fish-scale and wave carving with the Drowned Star, not squid), and webbed handprints on the font's rim.
**Defer the Dagon idol**:

- it has to match a creature sprite that does not exist yet;
- it adds a figure that reads like an NPC;
- a carved wave and fish-scale frieze in the sheet already does the job.

---

## Art (A1): trimmed budget

The plan has 41 PixelLab objects and estimates about 54 generations. **Trimmed: 13 objects, about 26 generations
(two phrasings each), in two batches, capped at 30 including retries.** Run `pixellab_pipeline.py balance` before
and after each batch.

| Batch | PixelLab objects (why each earns it) |
|---|---|
| 1, public rooms (7) | `lodge_porter_desk` (the foyer's centrepiece and style anchor), `lodge_raffle_drum` (an accepts object; nothing like it exists), `lodge_longcase_clock` (an accepts object; the wall clock is wrong), `lodge_sea_window` (the hall's light anchor and board icon), `lodge_bar_counter`, `lodge_back_bar` (the bar's whole identity and the surface for the lever items), `lodge_bench` (the terrace flask clue and the `fresh_air` affordance) |
| 2, story and finale (6) | `lodge_peg_rail` (fixes the cloakroom SIZE line), `lodge_robe_hook` (two frames, robed and empty, used for the vestry pegs and the undercroft hooks), `lodge_robing_chest`, `lodge_codex_lectern` (both already have story prompts), `lodge_font`, `lodge_tide_gate` |

- **Recolour or reuse (free):** everything in the S3 table.
- **Hand-drawn (free):** the plan's eleven items, plus the stick and umbrella stand, the bollard, the tide bell (C4)
  and rope or net decals.
- **Cut:** `lodge_stone_bowl` (C2), `lodge_pillar` (G3: paint them into the sheet), `lodge_library_ladder`,
  `lodge_lobster_pots`, `lodge_net_heap` and `lodge_bench_stack` as sprites (use decals), and `lodge_dagon_idol`
  (deferred, C5).

Batch 2's undercroft items can be generated before Dagon's art, because they do not depend on his look.

---

## Build order and proof

**B1 (change). Grey-box first.** Phase 0 builds all ten sheets and all ten rooms with **reused and recoloured
props only**: placeholder porter's desk, counter and font, real slots for every scenario object. Phase 0 is done
when:

- the slot audit shows 0 problems;
- the door lanes, NPC frames and arena box are proven;
- the sim tests pass;
- the carry check is green.

Then the art batches replace placeholders sprite for sprite. This catches every gameplay break before any
generation is spent. It also stops batch A from blocking the foyer.

**B2 (change). Split the undercroft into two steps.** **U1** (sheet, posts, arena box, decals) lands in phase 0,
because `COMBAT_PLAN` P7 says "build only after the lodge redress lands" and needs the arena fixed. **U2** (the
font and gate art, and later the idol if wanted) follows Dagon's art. Without the split, the redress waits on
Dagon and the combat plan waits on the redress.

**B3 (add). Proof per room.** Add these to the plan's list:

- `ruby scripts/validate_scenario.rb` at 0 errors with exactly the **eleven** expected accepts warnings
  (EH_LODGE_PLAN §5.3 condition 12);
- `bin/test-js` for the six `test/js/lodge-*.test.mjs` files, plus `validator-room-types` and `npc-area-attack`;
- `bin/rails test test/unit/scenario_object_tile_bounds_test.rb` under the lock (it checks positions against each
  new map's size and the hidden rows);
- `check_room_walls.py` on the room's sheet;
- the carry play check after the foyer, hall, bar and library;
- **a dark and a lit render of that room** (L1).

**B4 (low).** The order is fine. Do the vestry with the undercroft, not before the terrace and cloakroom, because
it shares the stone sheet and the checkpoint and fed-tier flow.

---

## Lighting

**L1 (change). Relight each room as it is dressed, not only in one pass at the end.** The lodge's emitters are
keyed on sprite names (`spooky-candles`, `torch-` in the vestry today). A dressed room with renamed sprites loses
its light until the relight, and since BE work lands in trains, a half-dressed lodge would ship with dark or
unlit rooms. Each room's proof includes its emitter re-anchor and the dark and lit render. The full §6 pass
(lookup, the Dagon recolour, `lighting_dip` check, LIGHTING_LOG) stays as the final sweep.

**L2 (agree).** Using L7L rev 2 as the base, the sea-green undercroft with warm wall pools, the font as the
brightest source, the flask kept lit, and the POV backgrounds after both passes are all correct. One addition:
check that the font's brightening with the tide stages does not wash out the ring telegraph (G4).

---

## Risks

- **R1, slot_audit:** the target of 0 per room is right. The ten types are lodge-only, so no other scenario is
  affected. `register_object.py` appends to the shared `objects_hospital_extras.tsx`: after each registration run
  `generate_rooms.py --check` on a sample of other rooms to confirm their gids still resolve.
- **R2, overdraw:** see G2. The tile-bounds test flags only rooms with a `south` connection. The undercroft has none
  but is overdrawn by the room below, so the test will not catch an undercroft breach. Add an explicit check to the
  undercroft proof.
- **R3, mapdrift:** `check_mapping_index_drift.rb` checks the order of `eventMappings`. The redress changes room
  `type`s, `position`s and `as-type`s only, so the risk is nil as long as no mapping is inserted. State that in the
  build notes.
- **R4, lodge sim tests that pin positions:** these are the main risk (G1, G2, G6). The only test edit the redress
  should need is `SEA_SPOTS[1]` (the gate). Any other failing assertion means a pinned position moved, so stop and
  re-plan.
- **R5, saved games:** existing games keep their scenario snapshot and the stock map types stay registered, so
  nothing breaks. New games get the new rooms.

---

## Owner questions (three, with recommendations)

1. **Art budget.** Approve about 26 PixelLab generations (13 objects, two batches, cap 30), with the rest reused,
   recoloured or hand-drawn, instead of the plan's about 54? **Recommend yes.** The trimmed list keeps every object
   the player uses or that sets a room's identity.
2. **Where Dagon stands.** Dagon rises from the font, but stands and fights at a flooded culvert pool in the far
   corner: the fight positions stay as tested, and the decal costs nothing. Or move the font and fight to the
   middle of the room, which means re-solving the L7 live-run fixes and the sim geometry. **Recommend the corner
   pool.**
3. **Depth of treatment.** Full redesign for the foyer, hall, bar, library and undercroft, and a lighter one (a new
   sheet with reused props) for the office, cloakroom, terrace, vestry and sea steps? **Recommend yes.** All ten
   still stop looking like offices, and the art goes where players spend their time.
