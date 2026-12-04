# eh_lodge: the lodge redress, rev 7 (a bigger lodge in three acts; plan only)

Status: PLAN, **rev 7** (3 Dec 2026; rev 6 is a5d5df51f, rev 5 3f56a3a1a, rev 4 cb8d49b87, rev 3 0db92cc90, rev 2 7c59ecef7). §10, the phase-0 progress, is kept
as history. Nothing here is applied: the scenario, maps and tests are untouched by this plan. **No PixelLab run until the owner
has seen a redone foyer**; every batch goes back to the owner's form with a count (§8). Cites are at 82a515bae (`erb` =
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

Today 10 rooms; the biggest campaign mission has 13 (m02). Rev 7 has **21** (10 kept, 11 new), built in tranches (§6.3).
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
| secretariat | membership clerk, treasurer, IT volunteer | ambient | `needsHome` at their own desk PCs (seated; fixed chairs), `needsRooms` kitchen; **owner-return**: a staff member who comes back and finds the player at their own PC fires `npc_caught_at_post:<npcId>` (`npc-needs.js:3751-3764`, as the lodge already does for Menon, `erb:931`), which plays a voiced bark ("Can I help you with that?"). The window ends when the owner reaches the desk and sits down
(the PC is in use again); the event only emits and no action closes an open PC screen, so the bark is the player's warning. Staff do not react to the player at someone else's PC (no witness feature exists; not planned) |
| AV room | AV technician | ambient | CCTV desk; breaks to the kitchen only (no route through the hall or library carry lanes) |
| kitchen | caterer | ambient | urn and trays; kitchen-only unless the carry check stays green with a route to the bar |

All six are `koImmune: true` (as Gwen, Kwame and Siobhan, `erb:159`, `:1265`, `:2363`). The carry check re-runs after T1.
Sprites come from the cyber awareness course cast (standing rule D53), all with seated frames (`sit_east`), chosen to vary
ethnicity and age against the lodge cast (which uses the generic `_v2` sheets): net-mender `hamza_iqbal`, clerk
`yasmin_chaudhry`, treasurer `nilesh_solanki`, IT volunteer `jun_watanabe`, AV technician `ama_owusu`, caterer
`camila_ospina`. None of the six sheets is used in any m01-m10 or eh_* scenario (`thandiwe_moyo` and `lerato_dlamini` are named NPCs in m05
and m06, so they are not used here). Ages are checked on the
atlas previews at build, and a pick swaps within the unused course cast (`anjali_rao`, `chidi_okeke`, `lorna_easton`) if two read alike.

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
  - Treasurer's PC (login; password by keylogger from the existing kit, or on the blotter): the dues ledger, "Oduya Books"
    (her shop's own name, `erb:3617`) paying the forum's hosting. Repeats Oduya's free DeepOne fact and grants the lure pretext fact behind
    `lodge_forum_hosting` by the server-recorded path the lure packet chooses (LURE_JUDGE_PORT). That fact's subject is
    Menon (`erb:4158-4170`): he runs the forum's host, and the hosting lure (`lodge_lure_forum`) targets him. The ledger shows
    Oduya's side of the lent login: her shop pays the bill for the forum Menon administers. Nothing here decides a suspect, so
    the blotter password is safe under DL8's "code given freely" rule.
- **AV room** (10x10, N of the secretariat; open): racks, the CCTV screen, projector spares, the technician, and the
  **network drop box** on the bench (a found item). Network ops on the "Society office network" (`hosts`, `networks`,
  `techniques`; pattern `scenarios/demo_ops_terminal/scenario.json.erb:330-372`): plug in, scan, test, confirm, use.
  Beside the drop box lies one **technique card**, "Default sign-ins": an item of type `technique_card` (`lodge_card_default_creds`,
  `technique_card: "default_signins"`), pointing at a `techniques` registry entry `default_signins` that carries
  `worksOn: { "class": "default_creds" }` (the demo's shape, `scenarios/demo_ops_terminal/scenario.json.erb:46-55`, `:421-424`).
  It is the only card in the lodge: `use_technique!` refuses without a held card whose technique matches the finding
  (`network_ops.rb:511-519`).
  - `lodge_booking_srv`: a `type: "pc"`, `headless: true`, `lockType: "login"` sign-in object in the AV room's rack (the
    demo's pattern at `:331-341`; session grants need a `pc` kind, `network_ops.rb:565`, so a bare `hosts` entry would refuse
    with `no_grant`), with one service carrying the `default_creds` weakness and one decoy. `default_creds` -> session -> the
    key-loan records: Menon signed out the spare ring for
    the AV set-up. **A new route to Menon's spare-keys fact (`lodge_menon_have_1`)**. An object or trigger claim checks only
    `player_reached_room?` (`deduction_case.rb:1049`, `game.rb:581`) and both rooms are open, so the route uses a new claim
    via **`ops`** in `CLAIM_VIAS` (`deduction_case.rb:21`), checked against the server-owned `opsUsed` that
    `use_technique!` writes (`network_ops.rb:636-637`) when the `default_creds` session is granted. The session's account is
    the IT volunteer `ded_l_staff_it`, who has `creds.username` (`"rhys.it"`; an account needs a non-empty username,
    `game.rb:2663-2668`), is listed in the box's `access.people`, and is granted at `access: "user"` (`network_ops.rb:564-565`),
    so `ops_grant_of` (`:557-572`) admits it. The route's id is the **full finding id**,
    `lodge_booking_srv.<service>.<weaknessId>` (`lib/break_escape/network_model.rb:396`), and the branch checks
    `Array(player_state['opsUsed']).include?(route['id'])`. No new global and no synced
    state: forging it needs scan, check and use in order from a held foothold, which is playing the step. Server packet
    **E-OPS** (Sonnet): the via with an explicit `when 'ops'` branch in `deduction_claim_ok?` (which ends `else true`,
    `deduction_case.rb:1052`), the route requirement form, schema and validator rows, and Rails tests that refuse the claim
    without the `opsUsed` entry, accept it with one, and refuse a claim whose `opsUsed` entry names a decoy host's finding. Menon is clear, so DL8 is not at stake.
  - `lodge_cctv_nvr` and `lodge_print_srv` carry **decoys only** (`falseBecause`: an old firmware banner that is only a
    label; a print share that turns out read-only), so the scan teaches "test before you trust" and no second card is needed.
    The booking server has one decoy too. Their content is physical instead: the CCTV monitor in the AV room shows stills of a
    man with a pipe on the terrace at 21:13 (repeats Wrona's free terrace fact) and a hooded figure at the sea-steps door at
    21:22 (lore; the door log's anomaly seen from outside); the printer's front panel lists the print history ("Tidings
    notice", from Oduya's laptop: repeats DeepOne).
  - The ops engine has no NPC reaction; the owner-return barks are the tension.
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
  chapel registers of drowned crews and the Codex's provenance file: "Leaf 213 removed for conservation, 2019. Whereabouts
  not recorded." No buyer, no stamp. The number is deliberate: it matches the insurer's "leaf 213" (`erb:1742`), so it pays
  off only for a player who has already found the locked leaf, and on its own it points at no one. Lore; no fact.
- **Culvert** (10x10, on the sea-door route; reachable only after Finish): the sea's way into the font, a tide line above head
  height, the gate mechanism behind a grille. **Lore plus the gate tip** (`eh_gate_known`, today the cane favour's reward).
  That changes scoring: the gate tip completes "Find the tide gate", which lifts LOST from 55 to 65
  (`CULT_PENALTY_PLAN.md:194-195`) and weakens the cane favour's bait. Owner Q6; until it is answered, the culvert gives lore
  only. The culvert itself is unlocked, so the server serves it at any time (`games_controller.rb:605-619`); that is harmless
  while it holds lore only. If Q6 becomes (a), the culvert gets a lock that Finish opens (an `unlock_door` row beside the sea
  steps' at `erb:4525-4527`).

### 3.4 Case-logic changes (each flagged; the solution is unchanged)

| # | Change | Why | Guard |
|---|---|---|---|
| L1 | `startRoom` lodge_quay; the call rings there | an opening beat and the sea | `eh_briefing_done` unchanged; drift starts there (about 2 ft spent outside, capped at 35 as now); the brief lines that send the player to "the case board on the foyer wall" are reworded (§6.4) |
| L2 | spooky rooms give **pointers and repeats only** | exploration pays without making the case trivial | the player starts with a lockpick (`erb:80`) and Quayle's tattoo is free, so a pickable room holding her at-vestry fact would decide her within minutes. DL8's walk (`scripts/validate_social/deduction.rb:2264-2352`, `lock_open?` at `:2341`) never counts the lockpick, so validator packet **V-PK** (Sonnet) adds a "pickable counts open" mode: **every `lockType: key` lock, room or container, counts as open** when the start inventory holds a lockpick, because the server lets the pick open any key lock (`game.rb:5320-5325`; `puzzle_graph_unlocks`, `erb:83`, is only a graph annotation, `generate_dungeon_graph.rb:179`). V-PK runs DL8's own decision check (`EVAL.evaluate_all(opening_facts ...)`, `deduction.rb:2629-2643`) in pick mode, on a fresh `d` or its own memo keys (`:pick_opening`, `:pick_opening_facts`), because `opening` and `opening_facts` are memoised (`:2265`, `:2619`). A key lock is `lockType: "key"`, or `locked: true` with no `lockType` (the server treats it as key, `game.rb:5158-5164`); the lockpick is any start item whose `type` (or `scenarioData.type`) is `lockpick` (`game.rb:936-937`). The baseline is **pick mode on today's lodge**, recorded first: it already opens the five bags, and Oduya's briefcase with her free DeepOne fact probably decides her. The rule: no suspect decided beyond that baseline. A fixture with a pickable room holding a deciding fact must fail it. Real cells would need non-pickable locks with keys earned by a real step (Q2) |
| L3 | the booking server is a new route to Menon's keys | the network kit earns a real cell | the `ops` claim via checked against `opsUsed` (§3.2, E-OPS); Menon is clear |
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

**Respawn and reload (E-SP, landed; this plan only uses it).** `combat.respawnCheckpoint` as a list and
`resumeSpawn.room` (`resume-spawn.js:12-17`, `game.js:2346`). Lodge data: respawn `[{room: lodge_foyer, x: 2.0, y: 6.0,
whenGlobal: lodge_inside}, {room: lodge_vestry, x: 8.0, y: 2.5, whenGlobal: lodge_gone_below}]`; `resumeSpawn {room:
lodge_foyer, x: 2.0, y: 6.0, whenGlobal: lodge_inside}`. The foyer point is two tiles in from the S door, clear of the lane and
Gwen's frame. E-SP owns its kept focused scenario, its live proof (reload in the foyer, KO in the foyer, the refused-room
fallback) and the schema and validator rules for `resumeSpawn.room`. The validator's `check_spawn_entry`
(`scripts/validate_scenario.rb:642`) checks only the room bounds below the wall rows, not bare floor, so proof 6.6 item 4
checks each waypoint on a render by hand.

**Server position.** The gate is client-side access control (`door-gates.js:69-75`); bypassing it reaches only Act 1, which
holds nothing required. A forged `lodge_inside` only moves the spawn to a room the server would serve anyway: `room` serves
the start room or an unlocked room only (`games_controller.rb:605-619`). New player state: one global (`lodge_inside`) plus the
network-ops session state, which the ops engine bounds.

**E-SP has landed** as specified (the refused-room fallback at `game.js:2305-2316`; the last matching list entry wins).

**S0d (spike):** the lodge's phone NPCs and the net-mender (a walking start-room NPC) on the quay in a copy of the lodge data.
The handler's brief call fires on a fresh game; after `lodge_inside` and a reload into the foyer, the handler and Siobhan's line
answer, with texts and read state restored; the foyer is served on resume; and the net-mender is neither duplicated nor left
as a ghost sprite (the start room's NPC definitions register on resume although the quay is not built).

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
| backfire a, b | (5.8, 7.0), (14.0, 7.0) | 4.3 and 4.1 from Dagon; 4.1 and 4.0 from the figures; >= 3 from every player spot, including the fight spot (3.2) |

**Rule: `chaseRange` 700 on every undercroft hostile.** The default chase range is 400 px, which no longer covers the 20-wide floor
(doorman 2 at (2.5, 7.0) to the far corner (19.5, 2.5) is about 563 px). The 10 hostiles (doormen, figures, backfire) carry
`chaseRange: 700`, so the "10x10 intent" holds: a hostile chases anywhere on its floor and gives up at the door. The leash test
pins it. Any hostile added to the undercroft takes the same value.

**The culvert is a second refuge.** It is unlocked and next to the undercroft's east door, so a player who never learned the sea
door can step out of a leashed fight 5 tiles from the gate, as the vestry already allows. Accepted: the leash rule permits it.

`dreamerStand` becomes (8.8, 6.0). The doormen's deferred patrol waypoints (`erb:3114`, `:3125`; today (2.4, 3.4) and
(2.2, 4.4)) are rebased on the new posts with the same offsets, about (3.6, 2.8) and (3.1, 3.6), and the sim's walk-past and
patrol cases re-run on them. Dressing: stone sheet, vaults painted in the wall face, the wave-and-fish-scale frieze, a
brine channel from the font to the culvert door, the Drowned Star sinking under waves (no closed ring, R1 C3/G4), wall-strip
decals, webbed handprints on the font's rim, clear 3-tile lanes from Dagon to both doors.

**The fed cutscene's framing and timing.** The fed Dagon (non-hostile, Route A) is revealed at the same post, and the chat opens
on `lodge_fed_speaks` (CULT_PENALTY §3). Dagon is 9 tiles from either arrival. At 1366x768 with zoom +1 the scale is 3, about
14x8 tiles visible (half-width about 7), so he is **off screen from the door** (`main.js:300-328`). So `lodge_fed_speaks` gets
two writers, whichever comes first:
1. **the zone:** the player about 3 tiles into the room. No zone or proximity event exists in data (checked), so this is a small
   engine key, a trigger zone firing `zone_entered:<id>`, with a JS test, in the **CP engine packet** (that packet owns it, not S0e). Its trigger is **fed-only and
   once only**: condition `globalVars.lodge_fed_below === true && globalVars.lodge_fed_speaks !== true`. A JS test runs a
   non-fed finale through the zone and asserts no fed chat opens;
2. **a 6 s timer** from `lodge_fed_below` (`lodge_fed_rise_t`). The chat's talk portrait is Dagon, so a player still at the door
   sees him.

**The end of the scene.** The voiced chat runs about 25-35 s and the timers run on wall time.
- **The chat-open marker.** The fed knot's first line sets `lodge_fed_chat_open` (a `#set_global` tag), so "the chat really
  opened" is known, not assumed from `lodge_fed_speaks`.
- **The 45 s fallback** (`lodge_fed_end_t`) sets `lodge_lost` only when the chat never opened: `cancelOnGlobal:
  "lodge_fed_chat_open"` (timers also take conditions, `ui/scenario-timer-dispatcher.js`). A chat that fails to open ends LOST
  at 45 s.
- **The backstop** (`lodge_fed_backstop_t`, from `lodge_fed_chat_open`) sets `lodge_lost` for a chat that opened and never
  reached its end, with `cancelOnGlobal: "lodge_lost"`, so it never fires after the knot's own `~ lodge_lost = true` (the
  dispatcher re-emits `global_variable_changed` even for a value already set, and would re-fire `t_lodge_fed_lost` or the LOST
  music over the card or the credits). Its length is **S0e's longest measured chat plus 30 s**; 120 s is the placeholder.
- **A reload mid-chat** does not replay the chat (its mapping is `onceOnly`): the scene ends there, LOST on the backstop's
  resumed wall-time timer.

**What T0 changes in CP-D.** CP-D is being built with the 6 s timer and a fallback conditioned on `lodge_fed_speaks`. T0 keeps
the 6 s timer and changes four things: the knot's first line sets `lodge_fed_chat_open`; the 45 s fallback cancels on
`lodge_fed_chat_open` instead of reading `lodge_fed_speaks`; the backstop timer is added with `cancelOnGlobal: "lodge_lost"`; and
`dagon_post` moves (above), with the zone trigger once the zone key exists. The CP plan's "the room is small enough that the
middle is on screen from either door" (`CULT_PENALTY_PLAN.md:66-67`) and its fallback paragraph (`:80`, including "a reload
mid-chat ends there") are rewritten to match.

**S0e** (after T0): screenshots from both arrivals at 1366x768 with zoom +1 and at the default; the zone firing; the timer firing
for a player who stands still; and the chat timed end to end twice, fully voiced with five mistakes, once at normal pace and
once for a **slow clicker** who waits out every line; the slower time sizes the backstop. The boss bar (COMBAT_PLAN P7) is
unaffected by the room; the fed Dagon has no bar.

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
| S0b | E-SP engine: **landed** | - | - |
| S0c | layout spike: the 21 rooms as connections only, through `calculateRoomPositions`, `validateNoOverlaps`, `check_door_alignment.py`, `predict_door_sides.py` | Sonnet | - |
| S0d | phone NPCs on the quay, resume into the foyer (§4) | Sonnet | S0b |
| S0e | cutscene framing (§5) | Haiku | T0 |
| E-OPS | the `ops` claim via against `opsUsed` (§3.2), Rails test | Sonnet | - |
| V-PK | validator "pickable counts open" mode running DL8's own check against a pick-mode baseline of today's lodge, fixture test (§3.4 L2) | Sonnet | - |
| **T0** | quay, porch, the waypoints, the phone NPCs and net-mender on the quay; finish cloakroom, vestry, sea steps; undercroft at 20x10 with the §5 posts, patrol waypoints and sim edits; **culvert grey box** (lore only), because the sea route runs through it from T0 on; the live one-way door proof (proof 7) | Sonnet | S0a, S0b, S0c, S0d, CP-D |
| **T1** | secretariat, AV room, kitchen: office-life (the skill's plan with its five review rounds) and network ops | Sonnet; reviews opus55 | T0, E-OPS |
| perf | frame time after T1 with lights, emitters and about 15 NPCs ticking needs (or stand-ins), every room visited | Haiku | T1 |
| **T2** | organ loft, belfry; the culvert's dressing (gate tip only if Q6 says yes) | Sonnet | T0, V-PK |
| **T3** | chapel yard, boathouse, records room | Sonnet | T1 for the records key, V-PK |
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
  - No lodge playtest or route script is kept under `tools/playtest` (only run output); the playtest skill's lodge runs take
    the walk in from the quay, or resume with `lodge_inside`.
- **Per packet:** T0 the sim, the moved-phone test, the waypoint data against E-SP's validator rules; T1 the E-OPS Rails
  test for the booking route, the office-life proof, an ops end-to-end check (confirm the true weaknesses, refuse the decoys);
  T2-T3 the V-PK check: nothing decided beyond the pick-mode baseline.

### 6.6 Proof per room (rev 2 §3.1 kept, plus)

1. `generate_rooms.py --check`, `check_room_walls.py`, `slot_audit.py --notes`: 0 problems.
2. `validate_scenario.rb`: 0 errors; the accepts warnings stay eleven; new warnings listed by name.
3. `bin/test-js` lodge files, `validator-room-types`, `npc-area-attack`, `door-gates-one-way`; the tile-bounds Rails test under
   the lock.
4. `check_door_alignment.py`; door lanes clear two tiles in; each waypoint on bare floor, checked on a render (the validator
   checks bounds only).
5. Dark and lit renders; in-game screenshots; the carry check after foyer, hall, bar and library, and again after T1.
6. Office-life rooms: `--office-summary` diff, `__test.needs.state` polling, each window and each owner-return bark measured.
7. Act 1: beeline under 2 minutes; a reload after entering spawns in the foyer; a KO before the close respawns in the foyer,
   after it in the vestry.
8. `lock_key_diff.rb`: only the rows §1.1 lists.

---

## 7. Risks

- **Scope.** Eleven new rooms double the lodge. T0 delivers the outdoor act, the waypoint, Dagon in the middle and the whole
  re-routed sea route (with the culvert); T1 the office spaces and network ops; T2-T3 the spooky rooms. Each tranche leaves a
  complete, playable lodge, so work can stop after any of them without touching the case.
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

These six are on the owner form. Rev 7 changes no option and no recommendation: Q5(a) now reads "her window ends when she
sits down again" (as on the form), and Q3(b) is clarified: after T1 the
outdoor act is the quay and porch alone (the chapel yard and boathouse are T3).

1. **The one-way entry.** (a) The front door, walked through and barred behind, with a fade and "The door booms shut behind
   you" (no new engine: S0a proves it in a unit test and a test scenario; the live proof comes in T0). (b) A true teleport
   (a new action, and the outdoor block laid out apart from the lodge). **Recommend (a).**
2. **What the spooky rooms give.** (a) Pointers and lore only: the organ loft points at the door log; the records room's
   "leaf 213" only echoes the insurer's note once the leaf is found, and names no one; no new cells. (b) Real cells (Quayle at
   the vestry, Oduya's leaf). Those then need **non-pickable** locks with keys earned by a real step: the player starts with a
   lockpick and Quayle's tattoo is free, so a pickable loft would decide Quayle within minutes, and DL8 cannot see it until the
   V-PK mode is built. **Recommend (a):** the case stays fair and the rooms still reward looking; (b) costs new key chains.
3. **Scope.** (a) All 21 rooms in tranches T0-T3. (b) Stop after T1 (16 rooms: the outdoor act as the quay and porch only, Dagon and
   the culvert, the office spaces). **Recommend (a)**, with T3 the first cut if performance or time runs short.
4. **Art.** (a) Batch A (the foyer sample, 4 generations) after the grey box, then about 18 more once you have seen the foyer
   (cap 30). (b) Grey box only for now. **Recommend (a).**
5. **Should office staff react to the player at their PCs?** (a) Yes, on owner-return: a staff member who comes back to her
   own desk and finds the player at her PC says a line, and her window ends when she sits down again (no penalty beyond
   that); this uses the existing
   `npc_caught_at_post` event, no new engine. (b) Also when any staff member sees the player at someone else's PC: a new
   witness feature (engine work, tests, and a sight-line tuning pass). (c) No reaction. **Recommend (a):** it makes the
   windows matter at no engine cost.
6. **May the culvert's gate tip change the LOST score?** (a) Yes: the culvert grants the gate tip, so a LOST player who came by
   sea can score 65. (b) No: the culvert is lore only and the gate tip stays the cane favour's reward. **Recommend (b):** it
   keeps the cane favour's bait and today's score bands.

---

## 10. Phase 0 progress (grey box, paused at the coordinator's request; history, kept from rev 2)

Built (commit d2ba71560 plus the terrace/office commit after it): kit (`make_lodge_tileset.py` ten sheets, `make_lodge_props.py` recolours and hand-drawn `lodge_gb_*` stand-ins, `lodge_rooms.py` builders registered in `generate_rooms.py`), and the maps `room_lodge_foyer`, `_hall`, `_bar`, `_library`, `_terrace`, `_office`, each wired into the scenario (room type, positions, sprites, as-type) and into `game.js`. All thirteen lodge rooms now have builders (the cloakroom, vestry and sea steps were built in T0, see 10.T0). Not built: undercroft U1 (the 20x10 T0 undercroft stands in for it).
Findings for the next plan:
- rooms.js matches a slot by the BASE TYPE of the object's `type`; a `sprite` key with trailing digits never matches. So each object needs a slot whose base equals its type (size within 4 px of the `sprite`), or `"position": "as-type:X"` (then the slot's own position is used). Missing bases (usb, clipboard) got alias sprites `usb1`, `clipboard1`.
- A scenario `position` is the sprite TOP-LEFT in tiles (origin 0,0); the builder `_slot()` lines are the positions to write.
- Search order puts conditional_items before conditional_table_items, so two `notes` slots must be ordered to match scenario order.
- Sheets: dark neutral seams or mortar read as the floor line in `check_room_walls` (keep luma >= 100 or chroma >= 36).
- Hall/library/bar lose y >= 256; every object there was kept above it. Undercroft overdraw not yet measured.
- Carry timings (unlock-all game, port 3116): Menon hall->foyer away 38.5 s, Quayle library->hall 39 s: inside 20-40 but at the top, because hall/foyer accepts keep useSeconds 10 (drift in 2.2).
- Validator: 0 errors, exactly 11 accepts warnings, JS lodge tests and tile-bounds test green after each room. Dark/lit renders in /data/tmp/scratch/lodge-greybox/r (foyer, hall, bar, library).
- Terrace and office have static proof only (no renders, no carry yet).

### 10.T0 T0 progress (quay start, porch, one-way foyer door, 20x10 undercroft, all rooms built; closed at 'final')

Built: quay (20x10, start), porch and undercroft (20x10, Dagon post (10,6), `tier_post` = `dagon_post`, plan posts, patrol waypoints (3.6,2.8) and (3.1,3.6), `chaseRange` 700 on the 10 hostiles so the leash test holds at 20 wide); culvert grey box (lore only); sea route terrace E -> sea steps N -> culvert W -> undercroft E. **The three remaining rooms are built** (`lodge_rooms.py`: `room_lodge_cloakroom` 10x6 with a boot mat, four coats on hooks, stick stand, credenza, bench and coat tree; `room_lodge_vestry` with cold flags, robing press, lectern, plain candle stand, bell rope, reader desk and two short pews; `room_lodge_sea_steps` a wet stair to a flagged landing, dark water east, two torches, a mooring post and a crate; no rugs, ring or ritual art), each with its own sheet and map, registered in `game.js`. One-way foyer S door (`playerMayPassIf lodge_porch_never`); `t_lodge_26` sets `lodge_inside` (syncSoon); `resumeSpawn` and `combat.respawnCheckpoint` lists (foyer when `lodge_inside`, vestry when `lodge_gone_below`). Handler, desk line and net-mender (`ded_l_netmender`) on the quay, order unchanged. CP-D: fallback cancels on `lodge_fed_chat_open`; backstop starts on it (120 s placeholder, `cancelOnGlobal lodge_lost`).

Layout moves made in T0:
- **Foyer respawn.** The foyer resume point and KO respawn moved from (2.0, 6.0) to the brass medallion at **(5.0, 4.8)** (erb `resumeSpawn` and `respawnCheckpoint`, both `whenGlobal lodge_inside`). The old point sat on the raffle drum. (5.0, 4.8) is open floor in the 58 px gap between the raffle and long tables, above the portal desk. The vestry entry (8.0, 2.5) is unchanged.
- **Foyer south row** raised one tile (the porch overdraws y >= 256), `useFrom` dy compensated. **AV cupboard x shift**: slot 7.2 -> 7.5 so it clears the door lane and its neighbour.

Owed items now done in T0 (review r1 and r2): the harbour **tide post** (`lodge_quay_tidepost`, striped timber, red high-water mark), the quay **pots** (the lobster pots read as handbags, and bags are puzzle containers here, so they were swapped for plain crates and rope; the `lodge_gb_pot1` sprite stays loaded but unused), the porch **bell-pull**, the quay and porch **prop swap** (no hazard barrels, "ALPHA" crate or bollards: tarred casks, plain crates, iron mooring posts, rope), the stale sea steps and Dreamer comments, and the **robe hooks** drawn as hooded sea-green robes (`lodge_gb_robe1`) and the foyer coat hooks as coats. R2 minors: the vestry candle stand is the plain `spooky-candles` (no crossed ring); the sea steps' invisible sea strip now ends at the drawn landing edge (x 207; two rectangles, so the mooring post is reachable); the dead candle emitter is out of the sea steps lighting; the pipe dottle has its own ash-heap sprite (`lodge_gb_dottle1`; no existing catalog sprite fits); the cloakroom umbrella is recoloured claret so it reads on the skirting; "Coat rail" renamed "Coat tree".

Placeholder art: every `lodge_gb_*` sprite (cask, mooring, crate, umbrella, cane, pot, dottle, tide post, bell-pull, coats, robe, stand, rope, bench, pew row, and the earlier grey-box set) is a hand-drawn or recoloured stand-in. **Real art is owed** (T1/art batches replace them sprite for sprite). Also for the art pass: the vestry lectern reads as a lecture podium (gooseneck mic and screen), the plan chest as an office flat-file, and the cloakroom stick stand is drawn holding sticks beside the real Cane.

Proof (all on :3126, fresh games, `tools/playtest/lodge-t0-proof.mjs`, 27 checks, and `lodge-t0-sea-proof.mjs`, 5 checks):
- Final run: **main 27/27** (game 2199) and **sea 5/5** (game 2200), logs `/data/tmp/t0final/main2.txt` and `sea2.txt`. The first R2 run was main 23/27 (game 2195) and sea 5/5 (game 2193). The four failures were all proof faults, none a game bug: 3a and 4a still expected the old foyer point (2.0, 6.0) and now expect (5.0, 4.8); 3e measured the new reply as a text-length offset, which shifted when the thread re-rendered (the reply "Start by talking..." was on screen in the shot), so it now counts occurrences; 6e read `isDone('lodge_fed_backstop_t')`, which is also true for a *cancelled* timer, and the 120 s backstop is cancelled by `lodge_lost` by design, so it now reads `firedTimers` (LOST fired 12.3 s after the chat opened, backstop cancelled and never fired, fallback cancelled).
- The sea proof walks terrace -> sea steps -> culvert -> undercroft through `enterRoom` with real pathing on an `--unlock-all` game; it does not exercise the RFID seal or the Finish `unlock_door` (static only). The gated run both ways stays on L10 step 9's list.
- Renders (dark and lit): `/data/tmp/t0rooms/renders1/` (quay, porch, undercroft, sea steps, culvert, terrace, foyer, cloakroom, vestry; `-a` as loaded, `-b` lit for motion rooms; the earlier set is kept in `renders1-before-step2/`). The quay, porch and undercroft are always on and read well; the cloakroom reads as a cloakroom, the sea steps as wet steps to a landing, the quay as a harbour. Dagon is hidden until fed (not in the arrival frame, by design).
- Carry check (Menon hall -> foyer, unlock-all game, :3126): away 39.0 s, inside 20-40 and unchanged from 38.5 before the foyer row moved. Not re-run for Quayle library -> hall (no change there). The carry crossing the respawn gap in the foyer is to be checked once in S0e.
- slot_audit (`python3 scripts/room_gen/slot_audit.py scenarios/eh_lodge/scenario.json.erb`): **0 problems**. The cloakroom, vestry and sea steps claim their own slots (the earlier workaround slots, filing cabinet, office cup and lamp, `safe4`, a candle stand for the lectern, are gone). Validator 0 errors, 79 warnings (unchanged set). Lodge JS tests pass (150/150 with door-gates-one-way, validator-room-types and resume-spawn-room).

Left: the zone trigger waits on the **CP engine packet** (no zone engine key exists; TODO, with its fed-only once-only condition), and the backstop length waits on S0e (120 s is a placeholder). The old `room_lodge_undercroft.png` (320 px) is orphaned. The camera zoom in headless is 1; S0e re-checks zoom +1 for Dagon in view. dungeon_graph files are untracked validator output, not committed. The tests added dev DB rows: games 2176-2183 and, in later runs, 2188 to 2200 (swap-scenario-game, test_seating host); no Mission rows.

Still owed: the net-mender (`ded_l_netmender`) was built as a **full dialogue hub** (4 topics, no facts, warns about the door), not the "chatter only" of 2.2, so its `npc-dialog-review` pass and TTS top-up (6.4) are owed. `chaseRange` 700 is a 5 rule. The tide post's text is static; an `observationVariants` keyed on the doom level would make it a real warning (T1).
