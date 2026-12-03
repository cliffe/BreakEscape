# eh_lodge: the lodge redress, rev 3 (a bigger lodge in three acts; plan only)

Status: PLAN, **rev 3** (3 Dec 2026). Replaces the rev 2 body (in git history at 7c59ecef7); §10, the phase-0 progress, is kept
as history at the end. Nothing here is applied: `scenarios/eh_lodge/scenario.json.erb`, the maps and the tests are untouched.
**No PixelLab run until the owner has seen a redone foyer**, and any batch goes back to the owner's form with a count (§8).
Next step: review rounds on this plan, then grey-box.

Source: `../OWNER_ANSWERS_2026-12-03c.md`, the lodge items, quoted exactly:
- `lodge_light_rooms` (b, CHANGED, full treatment for all ten): "Use multiple spaces, be ambitious with penty of rooms to give the
  player a good chance to feel immersed and also some spooky spaces that reward exploration (with clues), and some spaces with
  multiple NPCs feeling like office spaces with PCs and plenty of technology for gameplay purposes."
- `lodge_redress_art_budget` (b, see the foyer first): "Darker atmosphere than the LtH missions. Maybe the game should show some
  outdoors shots, if we are meant to be by the sea? Maybe multiple acts, were we start outdoors, and go indoors -- teleportation
  one way to indoors section (and set that as the respawn waypoint)?"
- `lodge_dagon_spot` (b, the middle): "Consider if some of the network ops features, such as PCs with weaknesses, can also be
  incorporated."
- Result line: "the redress becomes a bigger, more ambitious lodge (more rooms, an outdoor act, spooky clue rooms, office-like
  spaces with PCs and tech), planned with review rounds before art."

Read with: `reviews/LODGE_REDRESS_R1.md` (its G/C/S/B/L findings still bind unless §2.4 or §5 says otherwise),
`DAGON_STORY_PLAN.md` rev 2, `../CULT_PENALTY_PLAN.md` (final, 24435d3fe: Route A, Dagon cutscene at `dagon_post`),
`../ICON_BOARD_PLAN.md`, `LURE_JUDGE_PORT.md` rev 2, the persona reviews (`reviews/LODGE_PERSONA_*`, `LODGE_BLIND_1.md`), the
`mission-room-dressing` and `mission-office-life` skills, and the engine (`core/respawn-checkpoint.js`, `core/resume-spawn.js`,
`core/rooms.js` `calculateRoomPositions`, `systems/door-gates.js`, `minigames/network-view/`, `scenarios/demo_ops_terminal`).

---

## 1. The shape: three acts, 21 rooms

| Act | Rooms | Length | Job |
|---|---|---|---|
| **1, the harbour front** (outdoors, night) | quay (start), porch, chapel yard, boathouse | 3-6 min (a beeline about 90 s) | the opening beat the personas missed ("dropped on the foyer with no opening beat", `LODGE_BLIND_1.md:25`); the sea, the town, the chapel from outside; the briefing call; foreshadowing |
| **2, members' night** (indoors) | foyer, hall, bar, library, office, cloakroom, terrace, secretariat, AV room, kitchen, records room, organ loft, belfry, vestry, sea steps, culvert | the case, 35-50 min | the deduction, unchanged in logic; more places to look, more people at work |
| **3, below** | undercroft (20x10, Dagon in the middle) | 3-8 min | the finale, the fed cutscene, the tide gate |

Today the lodge has 10 rooms; the biggest campaign mission has 13 (m02). Rev 3 has **21**: 10 kept, 11 new. §7 splits the new
rooms into two tranches so the owner's ambition lands without one huge packet.

### 1.1 The map (cells are 10x10 tiles unless marked; N up; `|` an E-W door; `^` a N-S door)

```
r3                       [belfry 5x6]
                              ^
r2  [records][AV room]   [organ loft]  [vestry]  [ undercroft 20x10 ]  [culvert]
       ^        ^             ^           ^       W|              |E       ^
r1  [   secretariat 20x10   ]|[library]|[hall]|[bar]|[terrace]|[sea steps]
       ^                                   ^
r0  [kitchen]          [office]|[foyer]|[cloakroom 10x6]
                                   ^  (one-way: in only)
r-1                [chapel yard] [porch]
                         ^           ^
r-2                [      quay 20x10      ]|[boathouse]
```

Connections that change (flagged, all layout-only): the foyer gains a S door (porch); the library gains a W door
(secretariat); the terrace's sea-steps door moves from N to **E** and the sea steps' undercroft door from W to **N via the
culvert** (the undercroft now spans the cells above the bar and terrace); the undercroft's E door leads to the culvert. Every
lock, key and requirement stays as it is, so the dungeon graph's lock/key diff is empty apart from the new rooms' own locks.
Cycles: hall-vestry-undercroft-culvert-sea steps-terrace-bar-hall is today's loop, re-routed; `validateNoOverlaps` and
`check_door_alignment.py` prove it (§6, S0c).

### 1.2 Critical path and optional rooms

- **Critical (every run):** quay -> porch -> foyer -> (hall, bar, library for talk and the bag levers) -> vestry -> undercroft.
- **Strong optional (one of the locked-fact routes):** office (Siobhan), and from rev 3 the secretariat/AV room network and the
  locked spooky rooms (§3).
- **Optional exploration:** chapel yard, boathouse, kitchen, records room, organ loft, belfry, cloakroom (favours), terrace,
  sea steps and culvert (the sea-door route after the tin favour).
- **Rule:** nothing in Act 1 is the only route to anything, because Act 1 cannot be re-entered. Every clue there is lore,
  foreshadowing or a second route to a free fact.

---

## 2. Where everything lives

### 2.1 Existing NPCs and clues (positions re-measured at build; ids unchanged)

| Room | NPCs | Objects (unchanged unless flagged) |
|---|---|---|
| foyer | Gwen (steward, post (5.0, 3.6), R1 G7); handler and secretary line are phone NPCs | case board, guest PC, portal PC, lodge phone, key safe, notice board, tide board, raffle drum and 5 cards, visitors' stand, AV cupboard, 3 lever items. **Re-proof:** the porch below now overdraws the bottom rows (phase-0 slots re-checked) |
| hall | Menon (5.5, 3.4) | coffee cup, lectern, 4 accepts objects (G6: tiles kept), tide clock, AV laptop, dock, Menon's bag |
| bar | Kwame (5.0, 3.0), Oduya, Wrona | sherry glass, fridge, nibbles, kettle, briefcase, Oduya's phone, duffel, 3 lever items |
| library | Quayle, Hargreaves | catalogue PC, handbag, tote, Hargreaves's phone, copier, printout. **New W door** (lane kept clear) |
| office (RFID) | Siobhan (4.0, 4.4) | mug, PC, dock, drawer, booking sheet, door log (`ops_log_terminal`). Chapel yard below: re-proof bottom rows |
| cloakroom (key) | none | coat rail, five favour items (G10 positions) |
| terrace | none | flask (`lodge_item_12`, critical, G11), smokers' bench. **Sea-steps door now E** |
| vestry (biometric) | none | reader log, reader display, robing chest (G9 west half), Codex lectern; respawn checkpoint (8.0, 2.5) kept |
| sea steps (RFID) | none | none. Doors now W (terrace) and N (culvert) |
| undercroft (RFID) | doormen, figures, backfire, Dagon's four tiers + fed | font, hooks A/B, tide gate: all re-placed in the 20x10 room (§5) |

All five suspects stay where the plot needs them (office-life D78: suspects in a whodunnit are not free). The board's eleven
icon cells do not change; no new fact type is added; the three place icons keep their pictures (R1 C4: tide bell over the
hall's N door, the sea window, the terrace bench and sea wall).

### 2.2 New NPCs (ambient only, reused character atlases, no new PixelLab characters)

| Room | NPC | Class (office-life cast audit) | Needs and job |
|---|---|---|---|
| quay | a net-mender (fisherman) | optional flavour | chatter pool only ("Tide's making early tonight."); points at the chapel and the sea wall |
| secretariat | membership clerk, treasurer, IT volunteer | ambient | `needsHome` at their desks (seated, fixed chairs), `needsRooms` kitchen for tea, chatter and once-only exchanges about members' night |
| AV room | AV technician | ambient | at the CCTV desk; breaks to the hall to fix the projector |
| kitchen | caterer | ambient | kettle, urn, trays to the bar (a moving body, not a witness) |

Six new NPCs, none in the case, none needed. Ambient lines are scenario data under 40 characters (TTS-voiceable; top-up later
with the tts-audio skill). Seated staff need atlases with seated frames: pick from those already imported with `--sit-from`.

---

## 3. The new rooms and what they reward

### 3.1 Act 1, outdoors (sheet family **harbour**: wet cobbles, granite quay edge, black water, harbour lamps)

- **Quay** (20x10, start; `startRoom` becomes `lodge_quay`, flagged). Moored boats, bollards, lobster pots, a harbour lamp
  (m10 precedent: `room_m10_forward` is an outdoor night room), the **harbour tide post** (the tide bar is introduced against a
  real gauge as the briefing call lands, answering the side note "the tide gauge should warn well before the undercroft"), and,
  at the E end under the lodge's terrace wall, cigarette ends and a match book initialled T.W. (a second, free route to
  Wrona's terrace cell, `lodge_wrona_where`; corroborating). The briefing (`eh_briefing_done`) happens here: the phone rings as
  the player walks up from the boats.
- **Porch** (10x10): the chapel's west front at the top of the quay steps, a lit glass notice case, the bell-pull. The front
  door is the **one-way entry** (§4).
- **Chapel yard** (10x10, optional, spooky): drowned sailors' stones (1846 and after), a lych gate, and in the sea wall the
  **culvert outlet**, a barred grate breathing cold air, with wax drips on the bars. Rewards: lore (the sea gets in under the
  chapel; DAGON_STORY_PLAN §1.2) and a hint note, a torn ringers' card: "Rung at the turn, as the Codex keeps it". It teaches why
  21:13 matters before the door log asks about it.
- **Boathouse** (10x10, optional, spooky): the Society's old lifeboat house, the gig on its trolley, oilskins on pegs; one has
  the Drowned Star badge with its name tape cut out. Rewards: lore and foreshadowing (the circle comes and goes by water), which
  sets a flavour global `eh_sea_door_seen`; the close hints may add "you saw the sea door from the quay". No fact.

### 3.2 Office-like tech spaces (sheet family **public**, plain variant)

- **Secretariat** (20x10, W of the library; open). The Society office working late: three desks with PCs, a printer, a
  network cabinet with a **live wall port**, pigeonholes, a wall planner. Office-life: `officePresets: true` (kettle in the
  kitchen, photocopier here), needs, chatter, and **security windows** as levers, not schedules (the clerk's tea break leaves
  her PC unlocked for a measured window; the player can also send her for tea with a lost-property style errand).
  - Clerk's PC (login, unlocked in her window): the subscriptions list, which shows Hargreaves's forum account in her own name
    (corroborates `own_name`).
  - Treasurer's PC (login; password on the desk blotter, or a keylogger from the existing kit on his dock): the dues ledger,
    "DeepOne Antiquarian Books" paying the forum's hosting. Corroborates Oduya's DeepOne and grants the lure pretext fact
    behind `lodge_forum_hosting` (LURE_JUDGE_PORT: use the server-recorded grant path that packet chooses).
- **AV room** (10x10, N of the secretariat; open). Racks, the CCTV recorder screen, the projector spares, the technician.
  The **network drop box** lies on the bench (a found item, not a start item). Network ops (`hosts`, `networks`,
  `techniques`, the m-mission-free demo pattern in `scenarios/demo_ops_terminal/scenario.json.erb:330-372`): plug the box into
  the secretariat or AV room port, scan the "Society office network", test findings, confirm the true ones:
  - `lodge_booking_srv` (headless): weakness `default_creds` -> session -> the room-booking and **key-loan** records:
    Menon signed out the spare ring for the AV set-up. **A new route to Menon's spare-keys fact (`lodge_menon_have_1`).**
  - `lodge_cctv_nvr`: weakness `unpatched` -> stills: a man smoking on the terrace at 21:13 (Wrona, corroborating) and a
    hooded figure at the sea-steps door at 21:22 (the door log's anomaly seen from outside; lore, no fact).
  - `lodge_print_srv`: weakness `misconfig` -> the print history ("Tidings notice", from Oduya's laptop: corroborates DeepOne).
  - One decoy per host (`falseBecause`), as the demo teaches: "a scanner's write-up is only a report".
  Weaknesses never gate the case. The ops engine has no NPC reaction (checked); the staff's presence is the tension.
- **Kitchen** (10x10, S of the secretariat; open). Urn, kettle, fridge, trays: the staff's break target and the caterer.
  No clue; it makes the windows work.

### 3.3 Spooky exploration rooms (sheet families **timber**: dusty loft boards; **cave**: wet rock)

Dark (no lights or motion-sensor with a torch), cold sounds, flicker in one room only (the vestry today; the organ loft
gains the second, flagged). Each rewards with a clue, never a required one.
- **Organ loft** (10x10, N of the library; key lock, pickable, flagged): pipes, the console under a dust sheet, a hymn board
  set to "TIDE 21.13", a screen that looks down on the vestry door. The organist's pencilled note on the music desk: "Prof. Q.
  through the vestry door at the bell. Again." **A new route to Quayle's at-vestry fact (`lodge_quayle_where`).**
- **Belfry** (5x6 closet, N of the organ loft; open from the loft): the tide bell's rope, wet with seawater though the tower is
  dry; kelp on the wheel; the ringers' book signed only with the Drowned Star at tonight's date. Lore and the "who rang the
  bell?" chill. No fact.
- **Records room** (10x10, N of the secretariat's W half; key lock, the clerk's key in her drawer or a pick, flagged): old
  chapel registers of drowned crews, the Codex's provenance file: "Leaf 14 removed; sold privately, 2019, O. Oduya (dealer)".
  **A new route to Oduya's Codex-leaf fact (`lodge_oduya_have_1`).**
- **Culvert** (10x10, between the sea steps and the undercroft; on the sea-door route only): the sea's way into the font, a
  tunnel with a tide line above head height, the gate's mechanism through a grille. Reward: a second route to the gate tip
  (`eh_gate_known`, today the cane favour's reward). Optional because the sea route itself needs the tin favour.

### 3.4 Case-logic changes (each flagged; the solution is unchanged)

| # | Change | Why it is more fun | Guard |
|---|---|---|---|
| L1 | `startRoom` lodge_quay; the briefing on the quay | an opening beat and the sea, as the owner asked | `eh_briefing_done` unchanged; the drift still starts there (about 2 ft of drift spent outside; capped at 35 as now) |
| L2 | three new routes to the three locked facts (organ loft, booking server, records room) | exploration and the network kit pay off with real cells | each sits behind a lock or an ops step, so EH_LODGE_R1 B1 (DL8: opening rooms must not decide a guilty suspect) still holds; `DeductionEval` re-run; the validator's "two award paths" warnings rise and are recorded |
| L3 | corroborating routes (T.W. match book, CCTV, ledgers, print history) | the board fills from many angles | free facts only; no new fact ids |
| L4 | the sea route goes terrace -> sea steps -> culvert -> undercroft | the 20x10 arena (§5) and a spooky room on the route | same RFID seal, same `eh_sea_door_known` gate |
| L5 | `lodge_font`'s text moves to a plaque on the back wall (id kept) | the font becomes a sunken basin with Dagon in it | §5 |

---

## 4. The outdoor act's one-way entry and the respawn waypoint

**Engine check.** No teleport action and no one-way door exist. Room layout is a BFS over `connections` from `startRoom`
(`core/rooms.js:1835`), so an outdoor block must be joined by a door anyway. `combat.respawnCheckpoint` is **one** object
(`respawn-checkpoint.js:23-35`; the lodge uses it for the vestry after `lodge_gone_below`). A reload spawns at `startRoom`
(`resumeSpawn` names no room, `resume-spawn.js:34-43`), so **with the quay as `startRoom`, a reload would put an indoor player
outside a one-way door**. That must be fixed before Act 1 ships.

**The entry.** The porch's front door is the foyer's S door, walked through, made one-way, then dressed as a beat: on
`room_entered:lodge_foyer` once, a `lighting_dip` and the hint "The door booms shut behind you. Members' night is in session.",
and `set_global lodge_inside`.
- **One-way, first choice (no engine):** a gate door (`door-gates.js`) on the door entry into the porch, with `playerMayPassIf`
  naming a global that is never set: "a player inside the secured room is never barred" and outside it he is barred. Spike S0a
  proves it works on an unlocked room and that the inward click opens it.
- **Fallback (small engine, E-OW):** a door key `oneWay: "in"` that keeps the body solid for a player crossing back, with a JS
  test and a validator rule (only on a door whose far side is the `startRoom` block).

**Respawn and reload (engine packet E-SP, Sonnet, opt-in, m01-m10 untouched):**
- `combat.respawnCheckpoint` also accepts a **list**; the last entry whose `whenGlobal` is set wins. Lodge:
  `[{room: lodge_foyer, x: 2.0, y: 6.0, whenGlobal: lodge_inside}, {room: lodge_vestry, x: 8.0, y: 2.5, whenGlobal: lodge_gone_below}]`.
- `resumeSpawn` gains an optional `room` (and the same list form); the room path reuses the checkpoint's boot code
  (`game.js:2283-2308`, server-refused room falls back to `startRoom`). Lodge: the foyer waypoint after `lodge_inside`.
- Tests: `respawn-checkpoint` and `resume-spawn` unit tests for the list, the room and both absent; a grep test that no m01-m10
  scenario uses the list form; schema and README rows.
- The foyer waypoint is two tiles in from the S door, clear of the door lane and Gwen's frame (proved on a render).

---

## 5. The undercroft: Dagon in the middle (20x10)

Why 20x10: in today's 10x10 room the middle is about 4.5 tiles from the stair arrival, which breaks the pinned "Dagon at least
6 tiles from the arrival" rule (`lodge-tide-sim.test.mjs:914`). A 20x10 room (template `20x10`) keeps every rule with the
middle post. The rules stay; only constants change.

**Posts** (scenario `position` values as the sim reads them; §10 found a `position` is the sprite top-left, so G2's overdraw
check is measured on a render, not assumed): stair arrival (1, 2.5) as now; sea arrival **(19, 2.5)**; doors (0, 2.5) and
**(20, 2.5)**.

| What | Post | Rules met (wake: Dagon 96 px = 3 tiles; doormen 3.5; figures 6) |
|---|---|---|
| **Dagon, all five (`dagon_post`, the CP ERB local)** | **(10.0, 6.0)** | 9.7 tiles from the stair arrival (>= 6); the back-wall lane (y 2.5) passes 3.5 away (> wake), so the hooks, plaque and gate are read with him asleep |
| sunken font (sheet decal, no solid, no object) | under Dagon | he rises through it (DAGON_STORY_PLAN 1.2); G3: no floor solids |
| `lodge_font` (now the inscription plaque, back wall) | (10, 1.0) | 5 tiles from Dagon (>= wake + 1) |
| tide gate (back wall) | (15, 1.0) | 7.1 from Dagon; 4.3 from the sea arrival |
| hook A, hook B (west wall strip) | (0.5, 4.0), (0.5, 6.0) | 9.7, 9.5 from Dagon; B within a doorman's 3.5 (a doorman wakes at the hooks) |
| doormen 1, 2 | (3.2, 5.6), (2.5, 7.0) | 3.8 and 4.9 from the arrival (>= 3.7); >= 3 from the door; out of reach of the sea door, gate and the Dagon fight spot |
| robed figures 1, 2 | (6.5, 3.0), (13.5, 3.0) | >= 4 from both arrivals; 4.6 from Dagon (>= 3.5); >= 3 from the doormen |
| backfire a, b | (6.0, 7.0), (14.0, 7.0) | 4.1 from Dagon; 4.0 from the figures; >= 3 from every player spot |

Dagon fight spot (`dreamerStand`) becomes (8.8, 6.0). The fed cutscene (CULT_PENALTY §3) reveals `ded_l_manifest_fed` at the
same post; its "middle is on screen from either door" assumption must be checked on this wider room (S0c screenshot from each
door). If the middle is off screen at the W door, the stair arrival moves the player in (the arrival hint) rather than
moving Dagon. The boss bar (COMBAT_PLAN P7: `bossBar`, poise, `keepDamageOnRespawn`) is unaffected by the room; the fed
Dagon has no bar (not hostile, Route A).

**Tests that change (constants only, by the CP-S/redress test packet):** `SEA_SPOTS` (`:763`) -> [(19, 2.5), the gate's
spot]; the door list and the sea arrival in the arrival test (`:907-921`); `dreamerStand` and the sea-door point (`:934-937`);
the S2 "old posts" comparison (`:941-946`) renders the rev 2 posts, so it is rebased on the new ones or retired with a note.
Every assertion's rule text is unchanged. Any other failure means a rule broke: stop and re-plan (R1 R4).
`:927` (every foe under 150) stays: Route A has no fed hostile.

**Dressing.** Stone sheet: low vaults painted in the wall face, the wave-and-fish-scale frieze, the brine channel from the
font to the culvert door, the Drowned Star as a star sinking under waves (no closed ring, R1 C3/G4), benches and nets as
wall-strip decals, webbed handprints on the font's rim. Clear 3-tile lanes from Dagon to both doors.

---

## 6. Build: reuse, kit, and the order of work

### 6.1 Reuse from phase 0 (§10)

Keep `make_lodge_tileset.py`, `make_lodge_props.py`, `lodge_rooms.py` and the six built maps (foyer, hall, bar, library,
terrace, office). Re-prove: foyer and office (a room now sits below each: hidden rows), library (new W door), terrace (door
moves to E: rebuild its door side). Keep every §10 lesson: slot by base type or `as-type`; top-left positions; slot order;
sheet seam luma; carry timing at the top of the band.

### 6.2 New kit

- **Sheets** (script-made, no PixelLab): add four families to `make_lodge_tileset.py`: **harbour** (quay, porch), **yard**
  (chapel yard: grass, gravel, headstone rows in the sheet), **timber** (boathouse, organ loft, belfry), **cave** (culvert),
  plus a **plain-office** variant of public (secretariat, AV room, kitchen, records room). Each passes `check_room_walls.py`.
- **Builders** in `lodge_rooms.py`: `room_lodge_quay` (20x10), `_porch`, `_chapel_yard`, `_boathouse`, `_secretariat`
  (20x10), `_av_room`, `_kitchen`, `_records`, `_organ_loft`, `_belfry` (5x6), `_culvert`, and `_undercroft` rebuilt at
  20x10; plus the four unbuilt phase-0 rooms (cloakroom 10x6, vestry, sea steps). Registration as §10 (game.js, schema enum,
  README room table, `generate_rooms.py` list).
- **Props:** reuse first (R1 S3): desks and PCs from the uni/hospital office kits, racks from m10/hq, kitchen from lw, shelves
  recoloured, `m10_caged_lamp1` and outdoor lamps; hand-drawn `lodge_gb_*` stand-ins for the rest.

### 6.3 Order (grey box first, no art)

| Step | Work | Model | Depends |
|---|---|---|---|
| S0a | spike: gate door as a one-way door on an unlocked room (scratch `test_` scenario) | Sonnet | none |
| S0b | E-SP engine: checkpoint list, `resumeSpawn.room`, tests | Sonnet | none |
| S0c | spike: the 21-room layout as connections only (empty rooms) through `calculateRoomPositions`, `validateNoOverlaps`, `check_door_alignment.py`, `predict_door_sides.py`; frame-time with all rooms loaded | Sonnet | none |
| G1 | finish phase 0: cloakroom, vestry, sea steps (new doors), undercroft 20x10 U1 with §5 posts and the sim constant edits | Sonnet | S0c |
| G2 | Act 1: quay, porch, chapel yard (tranche 1), boathouse (tranche 2); `startRoom`, `lodge_inside`, the waypoints | Sonnet | S0a, S0b |
| G3 | secretariat, AV room, kitchen with office-life (the skill's plan and its 5 review rounds) and network ops | Sonnet; reviews opus55 | G1 |
| G4 | organ loft, culvert (tranche 1); records room, belfry (tranche 2); the L2/L3 grants | Sonnet | G3 for records |
| G5 | relight every room (darker than LtH: lower ambient in public rooms, moonlight outside, torch-only spooky rooms) | Sonnet | per room |
| A1 | **foyer art sample** to the owner (§8), then the batches | owner | G1 |

### 6.4 Proof per room (rev 2 §3.1 kept, plus)

1. `generate_rooms.py --check`, `check_room_walls.py`, `slot_audit.py --notes`: 0 problems.
2. `validate_scenario.rb`: 0 errors; the accepts warnings stay **eleven**; new "two award paths" warnings listed by name.
3. `bin/test-js` lodge files plus `validator-room-types`, `npc-area-attack`; the tile-bounds Rails test under the lock.
4. `check_door_alignment.py`, door lanes clear two tiles in; the respawn and resume waypoints on bare floor.
5. Dark and lit renders; in-game screenshots; the carry check after foyer, hall, bar, library.
6. Office-life rooms: the skill's proof (`--office-summary` diff, `lock_key_diff.rb` empty, `__test.needs.state` polling,
   each security window measured).
7. Network ops: scan, test, confirm each true weakness and refuse each decoy end to end; the grant reaches the board.
8. Act 1: a beeline from spawn to the foyer under 2 minutes; a reload after entering spawns in the foyer; a KO before the
   close respawns in the foyer, after it in the vestry.
9. After G4: `DeductionEval` minimal sets re-printed; DL8 holds; the dungeon graph shows only the new rooms' locks.

---

## 7. Risks

- **Scope.** Eleven new rooms is double the lodge. Tranche 1 (quay, porch, chapel yard, secretariat, AV room, kitchen, organ
  loft, culvert, undercroft 20x10) meets every owner ask; tranche 2 (boathouse, records room, belfry) can follow or be cut
  without touching the case (L2's Oduya route moves to tranche 1's treasurer PC if the records room is cut).
- **Performance.** 21 rooms is past any shipped mission (13). Rooms lazy-load, but lights, ambient NPCs and needs ticks add
  up: S0c measures frame time with every room visited; budget at most six emitters per room and six new NPCs.
- **Door lanes and layout.** Multi-door 20-wide rooms (quay, secretariat, undercroft) and the re-routed sea loop are the
  likeliest overlap or misaligned-door failures; S0c finds them before any art.
- **One-way entry.** A reload or KO outside the waypoint logic strands the player: S0b and proof item 8 cover it; nothing in
  Act 1 is required (§1.2).
- **Pinned finale.** §5 keeps every sim rule; the CP packet's `dagon_post` local makes the move one edit.
- **Easier case.** L2 adds routes to the three locked facts; each sits behind a lock or an ops step, and the owner may keep
  them corroboration-only (Q2).
- **Save compatibility.** No players yet. Room ids are unchanged; old dev saves resume on the quay without `lodge_inside` and
  can walk in again. Playtests use new games. The sim's rendered positions change once, in G1.

---

## 8. Art budget estimate (owner approval later; no run now)

Tilesets are script-made (0 generations); characters reuse existing atlases (0); Dagon's sprite is DAGON_STORY_PLAN's, not
here. PixelLab objects, two phrasings each:

| Batch | Objects | Gens |
|---|---|---|
| **A, foyer sample** (to the owner first) | `lodge_porter_desk`, `lodge_raffle_drum` | 4 |
| B, public rooms | `lodge_longcase_clock`, `lodge_sea_window`, `lodge_bar_counter`, `lodge_back_bar`, `lodge_bench` | 10 |
| C, story and finale | `lodge_peg_rail`, `lodge_robe_hook`, `lodge_robing_chest`, `lodge_codex_lectern`, `lodge_tide_gate` (`lodge_font` dropped: the font is a sheet decal) | 10 |
| D, new rooms | `lodge_moored_boat` (quay), `lodge_gig` (boathouse), `lodge_organ_console`, `lodge_tide_bell` (belfry) | 8 |

**16 objects, about 32 generations, cap 40 with retries** (rev 2: 13 and 26-30). Hand-drawn and free: headstones, lych gate,
culvert grate, bollards, lobster pots, the hall's small tide bell, nets and kelp decals, plus rev 2's list. Batch A goes to
the form with its count; B-D go together with their count once the foyer is approved. `pixellab_pipeline.py balance` before
and after each batch.

---

## 9. Owner questions (four, with recommendations)

1. **The one-way entry.** (a) The front door, walked through and barred behind, with a fade and "The door booms shut behind
   you" (no new engine if the gate spike works). (b) A true teleport (a new action and a disconnected outdoor block in the
   layout). **Recommend (a):** the same feel, far less engine.
2. **New routes to the locked facts.** (a) The organ loft, the booking server and the records room each give a real cell
   (Quayle at the vestry, Menon's keys, Oduya's leaf), behind a lock or an ops step. (b) Corroboration only: they repeat free
   facts. **Recommend (a):** exploration and the network kit pay off, and DL8 still holds.
3. **Scope.** (a) 21 rooms in two tranches (tranche 1 meets every ask; tranche 2 follows). (b) All 21 at once. (c) Stop at
   tranche 1 (18 rooms). **Recommend (a).**
4. **Art.** (a) Batch A (the foyer sample, 4 generations) after the grey box, then about 28 more for the rest once you have
   seen the foyer (cap 40 in all). (b) Grey box only for now. **Recommend (a).**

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
