# eh_lodge: the lodge redress, rev 4 (a bigger lodge in three acts; plan only)

Status: PLAN, **rev 4** (3 Dec 2026; rev 3 is 0db92cc90, rev 2 is 7c59ecef7). §10, the phase-0 progress, is kept as history.
Nothing here is applied: the scenario, maps and tests are untouched by this plan. **No PixelLab run until the owner has seen a
redone foyer**; every batch goes back to the owner's form with a count (§8). Cites are at 785ee55e7 (`erb` =
`scenarios/eh_lodge/scenario.json.erb`; its line numbers move often, so the key is the real anchor).

Source: `../OWNER_ANSWERS_2026-12-03c.md`, the lodge items, quoted exactly:
- `lodge_light_rooms` (b, CHANGED, full treatment for all ten): "Use multiple spaces, be ambitious with penty of rooms to give the
  player a good chance to feel immersed and also some spooky spaces that reward exploration (with clues), and some spaces with
  multiple NPCs feeling like office spaces with PCs and plenty of technology for gameplay purposes."
- `lodge_redress_art_budget` (b, see the foyer first): "Darker atmosphere than the LtH missions. Maybe the game should show some
  outdoors shots, if we are meant to be by the sea? Maybe multiple acts, were we start outdoors, and go indoors -- teleportation
  one way to indoors section (and set that as the respawn waypoint)?"
- `lodge_dagon_spot` (b, the middle): "Consider if some of the network ops features, such as PCs with weaknesses, can also be
  incorporated."
- Result: "the redress becomes a bigger, more ambitious lodge (more rooms, an outdoor act, spooky clue rooms, office-like
  spaces with PCs and tech), planned with review rounds before art."

Read with: `reviews/LODGE_REDRESS_R1.md` (its G/C/S/B/L findings bind unless §3.4 or §5 says otherwise), `DAGON_STORY_PLAN.md`
rev 2, `../CULT_PENALTY_PLAN.md` (final: Route A, the Dagon cutscene at the ERB local `dagon_post`), `../ICON_BOARD_PLAN.md`,
`LURE_JUDGE_PORT.md` rev 2, the persona reviews, the `mission-room-dressing` and `mission-office-life` skills, and the engine.

---

## 1. The shape: three acts, 21 rooms

| Act | Rooms | Length | Job |
|---|---|---|---|
| **1, the harbour front** (outdoors, night) | quay (start), porch, chapel yard, boathouse | 3-6 min (beeline about 90 s) | the opening beat the personas missed ("dropped on the foyer with no opening beat", `LODGE_BLIND_1.md:25`); the sea and the town; the briefing call; foreshadowing |
| **2, members' night** (indoors) | foyer, hall, bar, library, office, cloakroom, terrace, secretariat, AV room, kitchen, records room, organ loft, vestry, belfry, sea steps, culvert | the case, 35-50 min | the deduction, logic unchanged; more places to look, more people at work |
| **3, below** | undercroft (20x10, Dagon in the middle) | 3-8 min | the finale, the fed cutscene, the tide gate |

Today 10 rooms; the biggest campaign mission has 13 (m02). Rev 4 has **21** (10 kept, 11 new), built in tranches (§6.3).
The harbour act is also the natural home for the owner's Innsmouth note (deep ones, a decayed fishing town): the quay's
fishermen and the town's old bargain carry that flavour here; the creature seeds stay in the EH planning notes for later
missions.

### 1.1 The map (cells 10x10 unless marked; N up; `|` an E-W door; `^` a N-S door)

```
r3                                    [belfry 5x6]
                                           ^
r2  [records][AV room]   [organ loft]  [vestry]|[ undercroft 20x10 ]|[culvert]
       ^        ^             ^           ^                                 ^
r1  [   secretariat 20x10   ]|[library]|[hall]|[bar]|[terrace]|[sea steps]
       ^                                   ^
r0  [kitchen]          [office]|[foyer]|[cloakroom 10x6]
                                   ^  (one-way: in only)
r-1                [chapel yard] [porch]
                         ^           ^
r-2                [      quay 20x10      ]|[boathouse]
```

Connection changes (layout only): the foyer gains a S door (porch); the library a W door (secretariat); the vestry a N door
(belfry: the tower stands over the vestry and the tide bell's rope hangs down into it, so the bell, the vestry door and the
board's `door-vestry` icon, ICON_BOARD_PLAN §4.2, are one place); the terrace's sea-steps door moves from N to **E**; the sea
steps' undercroft door moves to **N, via the culvert**; the undercroft's E door leads to the culvert. Locks and requirements
are unchanged, but **`lock_key_diff.rb` is not empty**: the phone NPCs' holder rows move to the quay (§4), and the undercroft
and sea-steps edges change. Those rows are listed and accepted at T0; any other row is a bug. Today's loop
(hall-vestry-undercroft-sea steps-terrace-bar-hall) is re-routed through the culvert; S0c proves the layout.

### 1.2 Critical path and optional rooms

- **Critical:** quay -> porch -> foyer -> hall, bar, library (talk and the bag levers) -> vestry -> undercroft.
- **Strong optional:** the office (Siobhan); the secretariat and AV room network (§3.2).
- **Optional exploration:** chapel yard, boathouse, kitchen, records room, organ loft, belfry, cloakroom (favours), terrace,
  sea steps and culvert (the sea-door route, open only after Finish and the tin favour, `erb:4527`).
- **Rule:** nothing in Act 1 is the only route to anything, because Act 1 cannot be re-entered. Act 1 holds lore,
  foreshadowing and pointers.

---

## 2. Where everything lives

### 2.1 Existing NPCs and clues (positions re-measured at build; ids unchanged)

| Room | NPCs | Objects (unchanged unless flagged) |
|---|---|---|
| quay | **`ded_l_handler` and `ded_l_secretary_line`, moved from the foyer unchanged and in their existing order** (§4) | (new) |
| foyer | Gwen (5.0, 3.6) (R1 G7) | case board, guest PC, portal PC, lodge phone, key safe, notice board, tide board, raffle drum and five cards, visitors' stand, AV cupboard, three lever items. The porch below now overdraws its bottom rows: phase-0 slots re-proved |
| hall | Menon | coffee cup, lectern, four accepts objects (G6: tiles kept), tide clock, AV laptop, dock, Menon's bag |
| bar | Kwame, Oduya, Wrona | sherry glass, fridge, nibbles, kettle, briefcase, Oduya's phone, duffel, three lever items |
| library | Quayle, Hargreaves | catalogue PC, handbag, tote, Hargreaves's phone, copier, printout. New W door, lane clear |
| office (RFID) | Siobhan | mug, PC, dock, drawer, booking sheet, door log. The chapel yard below: bottom rows re-proved |
| cloakroom (key) | none | coat rail, five favour items (G10) |
| terrace | none | flask (critical, G11), smokers' bench. Sea-steps door now E |
| vestry (biometric) | none | reader log, reader display, robing chest (G9), Codex lectern, the bell rope; checkpoint (8.0, 2.5) kept |
| sea steps (RFID) | none | none; doors W (terrace) and N (culvert) |
| undercroft (RFID) | doormen, figures, backfire, Dagon's four tiers and the fed stage | font plaque, hooks A and B, tide gate: re-placed in the 20x10 room (§5) |

Suspects stay put (office-life D78). The board's eleven cells, its icons and the three place pictures (R1 C4) do not change;
no new fact id is added. Where a new object repeats a fact, its grant names that cell's icon so the find popup
(ICON_BOARD_PLAN's examine-shows-the-icon addendum) shows it.

### 2.2 New NPCs: six ambient, reused atlases, no new PixelLab characters

| Room | NPC | Class | Behaviour |
|---|---|---|---|
| quay | net-mender | optional flavour | chatter only ("Tide's making early tonight."); points at the chapel and the sea wall |
| secretariat | membership clerk, treasurer, IT volunteer | ambient | `needsHome` at desks (seated; fixed chairs), `needsRooms` kitchen; **line of sight**: seeing the player at a staff PC plays a voiced bark ("Can I help you with that?") and ends that PC's window |
| AV room | AV technician | ambient | CCTV desk; breaks to the kitchen only (no route through the hall or library carry lanes) |
| kitchen | caterer | ambient | urn and trays; kitchen-only unless the carry check stays green with a route to the bar |

All six are `koImmune: true` (as Gwen, Kwame and Siobhan, `erb:159`, `:1265`, `:2363`). The carry check re-runs after T1.
Seated staff use atlases already imported with seated frames.

---

## 3. The new rooms and what they reward

### 3.1 Act 1, outdoors (sheet family **harbour**: wet cobbles, granite quay edge, black water, harbour lamps)

- **Quay** (20x10, `startRoom`, `startPosition` about (3.0, 6.0), re-measured on the render). Moored boats (a decal),
  bollards, lobster pots, a harbour lamp (outdoor precedent: `room_m10_forward`), and the **harbour tide post**: the tide bar
  appears against a real gauge, as the side note asked ("the tide gauge should warn well before the undercroft"). The briefing
  call rings at load (the existing `game_loaded` `timedConversation`, `erb:305`), so the player takes it on the quay. Under
  the lodge's terrace wall at the E end: **pipe dottle** knocked out on the cobbles, a pointer to someone who smokes a pipe on
  the terrace (Wrona, `erb:3973`). It proves no time, so it grants nothing.
- **Porch** (10x10): the chapel's west front, a lit notice case, the bell-pull; the front door is the one-way entry (§4).
- **Chapel yard** (10x10, optional, spooky): drowned sailors' stones (1846 and after), a lych gate, the **culvert outlet** in
  the sea wall with wax on the bars. Lore (the sea gets in under the chapel) and a torn ringers' card, "Rung at the turn, as
  the Codex keeps it": it teaches why 21:13 matters before the door log asks.
- **Boathouse** (10x10, optional, spooky): the old lifeboat house, the gig, oilskins on pegs, one with the Drowned Star badge
  and its name tape cut out. Lore and foreshadowing; sets the flavour global `eh_sea_door_seen`, which lets a close hint say
  "the circle comes and goes by water, as the boathouse showed". No fact.

### 3.2 Office-like tech spaces (sheet family **public**, plain-office variant)

- **Secretariat** (20x10, W of the library; open): three desks with PCs, printer, pigeonholes, wall planner, a network
  cabinet with a live wall port. Office-life with `officePresets: true`, needs, chatter, and **security windows as levers**
  (the clerk's tea break; an errand that sends her to the kitchen), each measured.
  - Clerk's PC (login, open in her window): the subscriptions list, showing Hargreaves's forum account in her own name
    (repeats the free `own_name` fact).
  - Treasurer's PC (login; password by keylogger from the existing kit, or on the blotter): the dues ledger, "DeepOne
    Antiquarian Books" paying the forum's hosting. Repeats Oduya's free DeepOne fact and grants the lure pretext fact behind
    `lodge_forum_hosting` by the server-recorded path the lure packet chooses (LURE_JUDGE_PORT). Nothing here decides a
    suspect, so the blotter password is safe under DL8's "code given freely" rule.
- **AV room** (10x10, N of the secretariat; open): racks, the CCTV screen, projector spares, the technician, and the
  **network drop box** on the bench (a found item). Network ops on the "Society office network" (`hosts`, `networks`,
  `techniques`; pattern `scenarios/demo_ops_terminal/scenario.json.erb:330-372`): plug in, scan, test, confirm.
  - `lodge_booking_srv` (headless): `default_creds` -> session -> the key-loan records: Menon signed out the spare ring for
    the AV set-up. **A new route to Menon's spare-keys fact (`lodge_menon_have_1`)**, granted only through a **server-owned
    global written by the confirmed ops step** and named as the route's requirement, because an object or trigger claim
    checks only `player_reached_room?` (`deduction_case.rb:1049`, `game.rb:581`) and both rooms are open. A Rails test
    refuses a forged claim. If S0f finds the ops confirm cannot be server-recorded, the record is shown with no grant. Menon
    is clear, so DL8 is not at stake.
  - `lodge_cctv_nvr`: `unpatched` -> stills: a man with a pipe on the terrace at 21:13 (repeats Wrona's free terrace fact)
    and a hooded figure at the sea-steps door at 21:22 (lore; the door log's anomaly seen from outside).
  - `lodge_print_srv`: `misconfig` -> the print history ("Tidings notice", from Oduya's laptop: repeats DeepOne).
  - One decoy per host (`falseBecause`). The ops engine has no NPC reaction; the staff's sight lines are the tension.
- **Kitchen** (10x10, S of the secretariat): urn, kettle, fridge; the staff's break target. No clue.

### 3.3 Spooky exploration rooms (families **timber**: dusty boards; **cave**: wet rock)

Dark (no lights, or motion-sensor with the torch), cold sounds. **Flicker in two rooms:** the vestry (as now) and the organ
loft (new). Each room rewards with clues that repeat or point, never decide (§3.4 L2):
- **Organ loft** (10x10, N of the library; key lock, pickable): pipes, the console under a dust sheet, a hymn board set to
  "TIDE 21.13", a screen over the hall that looks at the vestry door. The organist's note: "Someone through the vestry door at
  the bell, in a long coat. The door box will have them." A pointer to the door log; no fact.
- **Belfry** (5x6, N of the vestry, reached from the vestry): the tide bell, its rope wet with seawater though the tower is
  dry, kelp on the wheel, the ringers' book signed with the Drowned Star at tonight's date. Lore; no fact.
- **Records room** (10x10, N of the secretariat's W half; key lock, pickable; the clerk's key in her drawer is the other way):
  chapel registers of drowned crews and the Codex's provenance file: "Leaf 14 removed; sold privately, 2019", the buyer's name
  torn away, a dealer's stamp "antiquarian stock". A pointer to whoever deals in old books; no fact.
- **Culvert** (10x10, on the sea-door route; reachable only after Finish): the sea's way into the font, a tide line above head
  height, the gate mechanism behind a grille. **Lore plus the gate tip** (`eh_gate_known`, today the cane favour's reward).
  That changes scoring: the gate tip completes "Find the tide gate", which lifts LOST from 55 to 65
  (`CULT_PENALTY_PLAN.md:194-195`) and weakens the cane favour's bait. Owner Q6; until it is answered, the culvert gives lore
  only.

### 3.4 Case-logic changes (each flagged; the solution is unchanged)

| # | Change | Why | Guard |
|---|---|---|---|
| L1 | `startRoom` lodge_quay; the call rings there | an opening beat and the sea | `eh_briefing_done` unchanged; drift starts there (about 2 ft spent outside, capped at 35 as now); the brief lines that send the player to "the case board on the foyer wall" are reworded (§6.4) |
| L2 | spooky rooms give **pointers and repeats only** | exploration pays without making the case trivial | the player starts with a lockpick (`erb:80`) and Quayle's tattoo is free, so a pickable room holding her at-vestry fact would decide her within minutes; DL8's opening walk (`scripts/validate_social/deduction.rb:2222`) does not model picking, so it cannot catch this. Proof: `DeductionEval` with **every pickable lock counted as open**; the minimal sets must equal today's. Real cells need non-pickable locks with keys earned by a real step (Q2) |
| L3 | the booking server is a new route to Menon's keys | the network kit earns a real cell | server-owned global plus route requirement (§3.2); Menon is clear |
| L4 | sea route: terrace -> sea steps -> culvert -> undercroft | the 20x10 arena and a spooky room on the route | same RFID seal and `eh_sea_door_known` gate |
| L5 | `lodge_font`'s text moves to a back-wall plaque, id kept | the font becomes the sunken basin Dagon rises from | §5 |

---

## 4. The one-way entry, the waypoints and the phone NPCs

**Engine facts.** Room layout is a BFS from `startRoom` (`core/rooms.js:1835`), so Act 1 must be joined by a door. Rooms load
once and never unload (`loadRoomOnce`, `rooms.js:975`). **Phone NPCs register only with the start room's NPCs**
(`game.js:1933`; the resume path at `:2346-2352`; `scripts/validate_scenario.rb:4767`), and the brief call is the handler's
`game_loaded` `timedConversation` (`erb:305`). So `ded_l_handler` and `ded_l_secretary_line` move into `lodge_quay.npcs`
**unchanged and in their existing order** (their mappings keep their indices). The foyer's lodge phone keeps dialling
`ded_l_secretary_line` by `npcIds`.

**The entry (S0a, landed in 46b4fc81a).** A gate door on the door entry into the porch, with `openFor: []` and
`playerMayPassIf` naming a global nothing sets, is a one-way door between two unlocked rooms (`scenarios/test_one_way_door`,
`test/js/door-gates-one-way.test.mjs`); no `oneWay` key is needed. The lodge copies it. On `room_entered:lodge_foyer`, once (a
top-level trigger `t_lodge_NN`): `lighting_dip`, the hint "The door booms shut behind you. Members' night is in session.",
`set_global lodge_inside`.

**Respawn and reload (E-SP, being built now; this plan only uses it).** `combat.respawnCheckpoint` as a list and
`resumeSpawn.room` (`resume-spawn.js:12-17`, `game.js:2346`). Lodge data: respawn `[{room: lodge_foyer, x: 2.0, y: 6.0,
whenGlobal: lodge_inside}, {room: lodge_vestry, x: 8.0, y: 2.5, whenGlobal: lodge_gone_below}]`; `resumeSpawn {room:
lodge_foyer, x: 2.0, y: 6.0, whenGlobal: lodge_inside}`. The foyer point is two tiles in from the S door, clear of the lane and
Gwen's frame. E-SP owns its kept focused scenario, its live proof (reload in the foyer, KO in the foyer, the refused-room
fallback) and the schema and validator rules for `resumeSpawn.room` (the room exists, the point is on floor).

**Server position.** The gate is client-side access control (`door-gates.js:69-75`); bypassing it reaches only Act 1, which
holds nothing required. A forged `lodge_inside` only moves the spawn to a room the server would serve anyway: `room` serves
the start room or an unlocked room only (`games_controller.rb:605-619`). New player state: one global (`lodge_inside`) plus the
network-ops session state, which the ops engine bounds.

**S0d (spike, after E-SP):** the lodge's phone NPCs on the quay in a copy of the lodge data. The handler's brief call fires on
a fresh game; after `lodge_inside` and a reload into the foyer, the handler and Siobhan's line answer, with texts and read
state restored; the foyer is served on resume.

---

## 5. The undercroft: Dagon in the middle (20x10)

In today's 10x10 room the middle is about 4.5 tiles from the stair arrival, which breaks the pinned "Dagon at least 6 tiles
from the arrival" rule (`lodge-tide-sim.test.mjs:914`). A 20x10 room (template `20x10`) keeps every rule with a middle post.
Rules stay; constants change.

**Posts** (scenario `position` values as the sim reads them; a `position` is the sprite top-left (§10), so the overdraw check
is measured on a render). Stair arrival (1, 2.5) as now; sea arrival **(19, 2.5)**; doors (0, 2.5) and **(20, 2.5)**. Wakes:
Dagon 96 px = 3 tiles; doormen 112 px = 3.5; figures and backfire 192 px = 6.

| What | Post | Rules met |
|---|---|---|
| **Dagon, all five (`dagon_post`)** | **(10.0, 6.0)** | 9.7 tiles from the stair arrival (>= 6); the back-wall lane (y 2.5) passes 3.5 away (> wake), so the plaque, hooks and gate are read with him asleep |
| sunken font | under Dagon (sheet decal, no solid, no object) | G3: no floor solids |
| `lodge_font` (inscription plaque) | (10, 1.0) | 5.0 from Dagon (>= wake + 1) |
| tide gate | (15, 1.0) | 7.1 from Dagon; 4.3 from the sea arrival |
| hooks A, B (west wall strip) | (0.5, 4.0), (0.5, 6.0) | 9.7 and 9.5 from Dagon; B within 3.5 of doorman 2, so reading it wakes him |
| doormen 1, 2 | (3.2, 5.6), (2.5, 7.0) | 3.80 and 4.74 from the arrival (>= 3.7); >= 3 from the door; >= 3.9 from the sea door, gate and fight spot |
| robed figures 1, 2 | (6.5, 3.0), (13.5, 3.0) | >= 4 from both arrivals; 4.6 from Dagon (>= 3.5); >= 3 from the doormen |
| backfire a, b | (6.0, 7.0), (14.0, 7.0) | 4.1 from Dagon; 4.0 from the figures; >= 3 from every player spot |

`dreamerStand` becomes (8.8, 6.0). Dressing: stone sheet, vaults painted in the wall face, the wave-and-fish-scale frieze, a
brine channel from the font to the culvert door, the Drowned Star sinking under waves (no closed ring, R1 C3/G4), wall-strip
decals, webbed handprints on the font's rim, clear 3-tile lanes from Dagon to both doors.

**The fed cutscene's framing.** The fed Dagon (non-hostile, Route A) is revealed at the same post, and the chat opens after
`lodge_fed_speaks` (CULT_PENALTY §3). Dagon is 9 tiles from either arrival, and the visible width varies with the window and
zoom (`main.js:300-328`: base 640x480, integer scale plus `zoomStep`), so he may be off screen. **S0e:** screenshots from both
arrivals at 1366x768 with zoom +1 and at the default. If he is off screen, the speak step must wait until the player is about
3 tiles into the room. No floor-zone or proximity event exists in data today (checked), so the fix is then a small engine key
(a trigger zone, `zone_entered:<id>`, with a JS test) owned by the CP engine packet, or an arrival hint telling the player to
walk in, with the 45 s fallback timer unchanged. The boss bar (COMBAT_PLAN P7) is unaffected by the room; the fed Dagon has no
bar.

**Tests that change (constants only).** `SEA_SPOTS` (`:763`) -> [(19, 2.5), the gate's spot]; the door list and sea arrival in
the arrival test (`:907-921`); `dreamerStand` and the sea-door point (`:934-937`); the S2 "old posts" comparison (`:941-946`)
is rebased on the rev 4 posts or retired with a note. `:927` stays (no fed hostile). Any other failure means a rule broke: stop
and re-plan.

**Order against the cult penalty.** CP-D lands first, with `dagon_post` at the 10x10 room's centre; T0 then rebuilds the room
at 20x10 and moves `dagon_post` and every post above in one packet, with the sim edits.

---

## 6. Build: reuse, kit, order, proof

### 6.1 Reuse from phase 0 (§10)

Keep the kit (`make_lodge_tileset.py`, `make_lodge_props.py`, `lodge_rooms.py`) and the six built maps. Re-prove the foyer and
office (rooms now below them), the library (new W door) and the terrace (door to E). Keep every §10 lesson.

### 6.2 New kit

- **Sheets** (script-made): four new families in `make_lodge_tileset.py`: **harbour** (quay, porch), **yard** (chapel yard),
  **timber** (boathouse, organ loft, belfry), **cave** (culvert); and a **plain-office** variant of public (secretariat, AV
  room, kitchen, records room). Each passes `check_room_walls.py`.
- **Builders** in `lodge_rooms.py`: `room_lodge_quay` (20x10), `_porch`, `_chapel_yard`, `_boathouse`, `_secretariat` (20x10),
  `_av_room`, `_kitchen`, `_records`, `_organ_loft`, `_belfry` (5x6), `_culvert`, `_undercroft` at 20x10, plus the three
  unbuilt phase-0 rooms: cloakroom (10x6), vestry, sea steps. Registration as §10.
- **Props:** reuse first: office kits (uni, hospital), racks (m10, hq), kitchen (lw), recoloured shelves, outdoor lamps,
  `m10_coat_hooks1` or `aes_hivis_hook1` (robe hooks), `lectern1` (Codex lectern), `cafe_counter1` or `m09_hatch_counter1`
  (bar counter), `hce_bench1` (terrace bench); stand-ins drawn with the grid-extract method.

### 6.3 Order and tranches (grey box first, no art)

| Step | Work | Model | Depends |
|---|---|---|---|
| S0a | one-way door: **done** (46b4fc81a) | - | - |
| S0b | E-SP engine: **being built** | Sonnet | - |
| S0c | layout spike: the 21 rooms as connections only, through `calculateRoomPositions`, `validateNoOverlaps`, `check_door_alignment.py`, `predict_door_sides.py` | Sonnet | - |
| S0d | phone NPCs on the quay, resume into the foyer (§4) | Sonnet | S0b |
| S0e | cutscene framing (§5) | Haiku | T0 |
| S0f | can a confirmed ops step write a server-owned global? (§3.2) | Sonnet | - |
| **T0** | quay, porch, the waypoints, the phone NPCs moved; finish cloakroom, vestry, sea steps; undercroft at 20x10 with the §5 posts and the sim edits | Sonnet | S0a-S0d, CP-D |
| **T1** | secretariat, AV room, kitchen: office-life (the skill's plan with its five review rounds) and network ops | Sonnet; reviews opus55 | T0, S0f |
| perf | frame time after T1 with lights, emitters and about 15 NPCs ticking needs (or stand-ins), every room visited | Haiku | T1 |
| **T2** | organ loft, culvert (lore only until Q6) | Sonnet | T0 |
| **T3** | chapel yard, boathouse, records room, belfry | Sonnet | T1 for the records key |
| dialogue | §6.4 | opus55 writes, Sonnet wires | per tranche |
| light | relight each room as built: darker than LtH (lower ambient in public rooms, moonlight outside, torch-only spooky rooms) | Sonnet | per room |
| art | foyer sample to the owner (§8), then the batches | owner | T0 |

### 6.4 Dialogue and hooks

- **Ink packet:** the handler's brief knots (`ded_l_handler.ink:105`, `:111`, `:124`, `:130`) say "The case board on the
  foyer wall ... Start at the board". Reword them for a call taken on the quay ("when you're inside, the case board is on the
  foyer wall"). New lines: the clerk's errand, the staff barks and exchanges, the net-mender, the new hints. Then run the
  `npc-dialog-review` skill on the new and changed lines, then a TTS top-up (`tts-audio`).
- **Hooks:** every new hook is a top-level trigger with an id (`t_lodge_NN`, next free numbers). Anything added to an existing
  NPC's `eventMappings` is appended last; the moved phone NPCs keep their order. Run `check_mapping_index_drift.rb` after each
  packet that touches mappings.

### 6.5 Tests and pins per packet

- **Foyer-start pins:**
  - `lodge-tide-sim.test.mjs:979-980` reads the secretary line from `lodge_foyer.npcs`: it changes to the quay.
  - `:556` reads the tide board in the foyer: it stays.
  - `test/controllers/break_escape/lodge_office_card_test.rb:18` and `lodge_p10_profiles_test.rb:18` build player state in the
    foyer: checked against the quay start (the foyer must be in `unlockedRooms`, or the test adds it).
  - The lodge playtest and route scripts under `tools/playtest` start from the foyer: each takes the walk in, or a
    `lodge_inside` resume.
- **Per packet:** T0 the sim, the moved-phone test, the waypoint data against E-SP's validator rules; T1 the forged-claim Rails
  test for the booking route, the office-life proof, an ops end-to-end check (confirm the true weaknesses, refuse the decoys);
  T2-T3 `DeductionEval` with pickable locks counted open, minimal sets unchanged.

### 6.6 Proof per room (rev 2 §3.1 kept, plus)

1. `generate_rooms.py --check`, `check_room_walls.py`, `slot_audit.py --notes`: 0 problems.
2. `validate_scenario.rb`: 0 errors; the accepts warnings stay eleven; new warnings listed by name.
3. `bin/test-js` lodge files, `validator-room-types`, `npc-area-attack`, `door-gates-one-way`; the tile-bounds Rails test under
   the lock.
4. `check_door_alignment.py`; door lanes clear two tiles in; waypoints on bare floor.
5. Dark and lit renders; in-game screenshots; the carry check after foyer, hall, bar and library, and again after T1.
6. Office-life rooms: `--office-summary` diff, `__test.needs.state` polling, each window and each line-of-sight bark measured.
7. Act 1: beeline under 2 minutes; a reload after entering spawns in the foyer; a KO before the close respawns in the foyer,
   after it in the vestry.
8. `lock_key_diff.rb`: only the rows §1.1 lists.

---

## 7. Risks

- **Scope.** Eleven new rooms double the lodge. T0 delivers the outdoor act, the waypoint and Dagon in the middle; T1 the
  office spaces and network ops; T2-T3 the spooky rooms. Each tranche can stop without touching the case.
- **Performance.** Rooms never unload, so the cost is cumulative: the perf step after T1 measures the real load. Budget six
  emitters per room and six new NPCs. If it fails, T3 is trimmed first.
- **Door lanes and layout.** The 20-wide rooms and the re-routed sea loop are the likeliest overlap or door failures: S0c.
- **One-way entry.** A player stranded outside is the failure: E-SP, S0d and proof 7 cover it.
- **Phone NPCs.** Moving them is the riskiest data change: S0d proves the call, the resume and the foyer phone.
- **Cutscene framing.** S0e decides; the fallback timer keeps LOST reachable either way.
- **Save compatibility.** No players. Room ids are unchanged; old dev saves without `lodge_inside` resume on the quay and walk
  in. Playtests use new games.

---

## 8. Art budget estimate (owner approval later; no run now)

Tilesets are script-made (0 generations); characters reuse atlases (0); Dagon's sprite is DAGON_STORY_PLAN's. PixelLab objects,
two phrasings each, with prompts that say "orthogonal top-down, straight-on front, square to the walls":

| Batch | Objects | Gens |
|---|---|---|
| **A, foyer sample** (to the owner first) | `lodge_porter_desk`, `lodge_raffle_drum` | 4 |
| B, public rooms | `lodge_longcase_clock`, `lodge_sea_window`, `lodge_back_bar` | 6 |
| C, story and finale | `lodge_peg_rail`, `lodge_robing_chest`, `lodge_tide_gate` | 6 |
| D, new rooms | `lodge_gig` (boathouse), `lodge_organ_console`, `lodge_tide_bell` (belfry) | 6 |

**11 objects, about 22 generations, cap 30 with retries.** Reused instead: robe hooks, Codex lectern, bar counter, bench
(§6.2). Dropped: `lodge_font` (a sheet decal), the moored boat (a decal). Hand-drawn: headstones, lych gate, culvert grate,
bollards, pots, the small tide bell over the hall's N door, nets and kelp. Batch A goes to the form with its count; B-D go
together with theirs after the foyer is approved. Run `pixellab_pipeline.py balance` before and after each batch.

---

## 9. Owner questions

1. **The one-way entry.** (a) The front door, walked through and barred behind, with a fade and "The door booms shut behind
   you" (no new engine; proven in S0a). (b) A true teleport (a new action, and the outdoor block laid out apart from the
   lodge). **Recommend (a).**
2. **What the spooky rooms give.** (a) Pointers and repeats only: the organ loft points at the door log, the records room at an
   antiquarian dealer; no new cells. (b) Real cells (Quayle at the vestry, Oduya's leaf). Those then need **non-pickable**
   locks with keys earned by a real step: the player starts with a lockpick and Quayle's tattoo is free, so a pickable loft
   would decide Quayle within minutes, and DL8 cannot see it. **Recommend (a):** the case stays fair and the rooms still reward
   looking; (b) costs new key chains.
3. **Scope.** (a) All 21 rooms in tranches T0-T3. (b) Stop after T1 (17 rooms: the outdoor act, Dagon, the office spaces).
   **Recommend (a)**, with T3 the first cut if performance or time runs short.
4. **Art.** (a) Batch A (the foyer sample, 4 generations) after the grey box, then about 18 more once you have seen the foyer
   (cap 30). (b) Grey box only for now. **Recommend (a).**
5. **Should office staff react to the player at their PCs?** (a) Yes: a staff member who sees the player at a staff PC says a
   line and the window closes (no penalty beyond that). (b) No reaction. **Recommend (a):** it makes the windows matter.
6. **May the culvert's gate tip change the LOST score?** (a) Yes: the culvert grants the gate tip, so a LOST player who came by
   sea can score 65. (b) No: the culvert is lore only and the gate tip stays the cane favour's reward. **Recommend (b):** it
   keeps the cane favour's bait and today's score bands.

---

## 10. Phase 0 progress (grey box, paused at the coordinator's request; history, kept from rev 2)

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
