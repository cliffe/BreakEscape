# eh_lodge redress T1: the secretariat, the AV room and the kitchen (office life and network ops), rev 1

**Status: PLAN, rev 1, ready for review round 1.** Nothing here is applied. It follows the `mission-office-life` skill's plan
shape (aim and tier, people, story-safe movement, rooms and objects, levers, openings, spoken lines, sync budget, field
names, costs and approvals, test plan) and adds the three pieces this tranche owns beyond office life: the booking server,
the E-OPS client wiring and the two key hand-overs.

**Cites.** Engine, schema, validator and test cites are file:line on `build/deduction` at **cf3ec236c5**, checked in
`/data/be-deduction` (its engine files have no uncommitted edits). `erb` = `scenarios/eh_lodge/scenario.json.erb` **as
committed at cf3ec236c5**: the working tree in `/data/be-deduction` carries someone's uncommitted cloakroom edits, so erb
lines were read from `git show HEAD:`. A bare engine file name (`npc-needs.js`) is in `public/break_escape/js/systems/`. The
skill's own line numbers are from main at 8894096d3 and differ from this branch; where they differ, this plan cites the branch.

**Sources.** `LODGE_REDRESS_PLAN.md` rev 7 (§2.2, §3.2, §3.4 L3, §6.3 T1, §6.5, §6.6, §9 Q5), `../PERSONAL_QUESTS_PLAN.md`
rev 2 (`9fd985dd57`) and its rev 3 §R3 block (WIP), `LODGE_VOICE_CAST.md`, `LURE_JUDGE_PORT.md` rev 2, the redress review
findings (rev 4 R2, rev 5 R3, rev 6 R4), `../HANDOFF_2026-12-03.md`, and the skill with its four references.

---

## 0. Aim, tier and baseline

**Aim.** Three rooms west and north of the library that feel like the Society's working back office on Members' Night: a
membership clerk, a treasurer and an IT volunteer at their desks; an AV technician on the CCTV desk beside the rack; a
caterer running the kitchen urn. They drink tea, wander to the urn in pairs, grumble about the fog and the booking box,
lock (or don't lock) their screens, and catch you at their desks. The tech gives the network kit a real job: a booking
server with a factory sign-in that earns a real board cell. Every window and every lever opens **optional** content only:
repeats of free facts, pointers, and one new route to an innocent's existing cell. The case, its locks and its solution do
not move.

**Tier 3, with one deviation.** New rooms, new ambient NPCs and openings into optional content. The skill's tier 3 allows up
to two new ambient NPCs; T1 adds **five**. The owner asked for "spaces with multiple NPCs feeling like office spaces"
(redress, source answer `lodge_light_rooms` b), and the redress fixed six new ambient staff (§2.2; the net-mender already
landed in T0, `erb:338-348`). The cost is guarded by the perf step after T1 (redress §6.3) and the cut order in §15 (Q5).

**Baseline (Stage 0, in `/data/tmp/scratch/lodge_t1/`).** The lodge erb is identical at the baseline commit ce7ba3907b and
at cf3ec236c5 (`git log ce7ba3907b..cf3ec236c5 -- scenarios/eh_lodge` is empty), so the baseline holds.
- `validate_base.txt`: 0 errors, 78 warnings (its `Result:` line). The T0 handoff reports 79 (`HANDOFF_2026-12-03.md:28`);
  the build packet re-baselines on its own branch before slice 3 and uses that number.
- `v1_summary_base.txt`: 22 NPCs. Seven have needs (Menon, Oduya, Wrona, Quayle, Hargreaves, Siobhan, Gwen), all leashed
  inside the foyer, hall, library, bar, terrace and office. **No leash names a T1 room**, so no existing NPC can enter one.
  0 chatter pools, 0 exchanges.
- `baseline_locks.json`: 16 lock nodes, 2 gates.
- `positions_base.txt` (new in rev 1): 115 rows (objects, container items, `itemsHeld`), rendered with
  `LockKeyDiff.render` from cf3ec236c5 (recipe 9).
- Still to take at build (they need the branch's Rails env): `validator_info_lines.txt` and the V6 clip count
  (`bin/rails "app:break_escape:tts:office_lines[eh_lodge]"`).
- Scenario facts: `gameClock` Fri 21:30, rate 1 (`erb:3382-3385`); `startRoom` lodge_quay (`erb:112`); attacks on; no
  `npcThoughts` key, so thoughts, action icons and picture chat are **on** (the lodge is not m01-m10, skill rule 10); no
  `officePresets`; the start inventory has a lockpick, two keyloggers and the capture tablet (`erb:130-190`).
- **The campaign-only checks do not run here.** `ValidateOfficeLife.check` runs V2, V4 and V5 only for campaign missions
  (`scripts/validate_office_life.rb:107-111`). This plan applies those rules by hand (§1.3, §2, §16.1 item 5) and the
  reviewers check them; the validator will not.

---

## 1. Cast audit (Stage 1)

### 1.1 Existing NPCs (none moves; none gains a needs-layer key)

| NPC | erb | Class (skill) | D78 class | Office-life change |
|---|---|---|---|---|
| `ded_l_handler` | 213 | phone | never | none |
| `ded_l_secretary_line` | 325 | phone | never | none |
| `ded_l_netmender` (hamza_iqbal) | 338-348 | optional flavour, no needs | pinned (quay flavour, T0) | none |
| `ded_l_steward` Gwen | 425-460 | key source (`lodge_gwen_keys`), needs tea, foyer/hall/bar | holding | none |
| `ded_l_menon` | 983-1100 | suspect; carry needs (bag home, `erb:1004-1037`); keylogger target (`:1054-1063`) | suspect | none |
| `ded_l_barman` Kwame | 1405-1415 | witness, fixed home, no needs | witness | none |
| `ded_l_oduya` | 1485 | suspect, carry needs | suspect | none |
| `ded_l_wrona` | 1617 | suspect, carry needs | suspect | none |
| `ded_l_quayle` | 2055 | suspect, carry needs | suspect | none |
| `ded_l_hargreaves` | 2170 | suspect, carry needs | suspect | none |
| `ded_l_secretary` Siobhan | 2503-2600 | card and workstation holder (`lodge_siobhan_dock`) | holding | none |
| doormen, figures, backfire, five manifest stages | 3151-3294 | hostile or cutscene | never | none |

**Story-safe movement: none free.** The five suspects are pinned by D78 (a whodunnit, where movement reads as a tell), Gwen
and Siobhan hold a key or a workstation, Kwame is a witness, and the rest are phone, flavour or finale NPCs. T1 moves no
existing NPC and adds no key to any of them. Their needs and leashes are untouched, so the carry timings (redress §10) do
not change; only the library's new west door lane is re-proved (§3.1).

### 1.2 New NPCs (D53: the Cyber Aware course cast, seated frames, varied ethnicity and age)

Each atlas was checked in `public/break_escape/assets/characters/<key>.json`: all have the eight `sit_*` frames; all but
`camila_ospina` have `pose_drink_*`, `pose_use_*` and `pose_phone_*`. None of the five T1 sheets is used by any m01-m10,
sis or eh_* scenario (grep over `scenarios/*/scenario.json.erb`). (`hamza_iqbal`, T0's net-mender, is also an NPC in
`sis01_healthcare`; that is a T0 matter, noted for the coordinator.)

| Role and id | Sprite (D53 character) | Course bio (awareness `VOICE_CAST.md`) | Lodge voice (`LODGE_VOICE_CAST.md:56-60`) |
|---|---|---|---|
| membership clerk `ded_l_staff_clerk` | `yasmin_chaudhry` | finance controller, 40s, British Pakistani (:112) | Kore, Glasgow, "in her fifties" |
| treasurer `ded_l_staff_treasurer` | `nilesh_solanki` | IT service desk analyst, **30s**, Gujarati-British (:87) | Sadaltager, Manchester, "**in his sixties**" |
| IT volunteer `ded_l_staff_it` | `jun_watanabe` | HR assistant, early 20s, Japanese-British (:91) | Zubenelgenubi, Geordie, early twenties |
| AV technician `ded_l_staff_av` | `ama_owusu` | the IT provider's security lead, 40s, Ghanaian British (:116) | Laomedeia, Bristol, 40s |
| caterer `ded_l_staff_caterer` | `camila_ospina` | ca12 kit character, no voice entry | Pulcherrima, Colombian-born, 30s |

- **Ids.** Role ids with one prefix, `ded_l_staff_<role>`. `ded_l_staff_it` is the id the E-OPS findings name;
  `ded_l_staff_av` is the id PQ rev 2 §4.2 names. The voice cast's `ded_l_clerk` and the rest were placeholders
  ("use whatever ids T1 builds", `LODGE_VOICE_CAST.md:65`).
- **The age clash.** The treasurer's lodge voice is in his sixties; the `nilesh_solanki` atlas is a man in his 30s. D53
  keeps each character's look, so either the bio follows the sprite or the roles are re-paired. The re-pairing that keeps
  D53's "kind of job" is clean: the finance controller as treasurer, the IT analyst as IT volunteer, the HR assistant as the
  clerk, each voice following its character. **Owner question Q2.** This plan is written by role, so either answer changes
  only the sprite, name, voice and `creds.username` columns.
- **Variety against the lodge cast** (ages 68, 63, 56, 47, 41, 36, 34, 24; Welsh, Ghanaian British, Irish, English, British
  Indian, British Nigerian, Polish, British Chinese): the five add British Pakistani, Gujarati-British, Japanese-British,
  Ghanaian British (set apart from Kwame by a Bristol voice) and Colombian, aged early 20s to 40s or 50s.
- **Usernames follow the character** (D53 keeps names; the redress's `rhys.it` came from a Rails fixture and is dropped):
  under Q2(a) the IT account is `j.watanabe`, under Q2(b) `n.solanki`. This plan writes `<it_user>` where it matters.
- **Poses.** `camila_ospina` has no pose frames: `"poses": false` on the caterer (Q3). The others get drink, use and phone
  poses where an object asks for one.
- **All five `koImmune: true`**, as Gwen, Kwame and Siobhan (`erb:435`, `:1415`, `:2513`). Punches pass over a koImmune NPC
  and never turn it hostile, and it can be neither damaged nor knocked out, so it drops nothing (`npc-hostile.js:321-336`).
  That settles "if attacked mid-walk" for every new NPC.

### 1.3 Classes of the new NPCs

| NPC | Class | Why |
|---|---|---|
| clerk | ambient; **key holder from the archive tranche** (PQ §4.2) | gives `lodge_archive_key` on a conversation win (§11) |
| treasurer | ambient | owner of a password PC and a keyboard dock |
| IT volunteer | ambient; **account holder** | the booking server's session account (§10) |
| AV technician | ambient; **key holder from the loft tranche** (PQ §4.2) | gives `lodge_loft_key` after the ops step (§11) |
| caterer | ambient | flavour, the kitchen |

A key holder would raise V2 in a campaign mission if its needs left its room (`key_source?`,
`validate_office_life.rb:230-235`; `check_story_npcs_leave`, `:449-470`). The lodge is not checked for V2, and Gwen already
leaves her room with a key, but the rule exists so a player can find the giver. Both holders therefore keep **every need
target in their own room** from T1 on (§5, Q4), so their routine does not change when the give lands.

### 1.4 Beats keyed on position or presence

- `npc_caught_at_post:<id>` barks and the `lodge_away_<id>` triggers (the lodge's pattern, `erb:6033-6105`): the treasurer
  uses the same pattern (§6).
- Nothing in the finale reads the new rooms. The fed cutscene, its timers (`erb:6911-6915`) and `lodge_gone_below`
  (`erb:5281`) are covered in §12.
- No LOS, `challengeOnSight`, patrol or `initiallyHidden` NPC is in or next to the new rooms.

### 1.5 Schedules

One evening and no act turn inside the house: Members' Night runs from the briefing to the case close, then the player goes
below (`lodge_gone_below`, set at `erb:4698`). Office life runs from each room's first load until the player goes below,
then stops (§12). No night hides, because there is no night turn.

---

## 2. People table (Stage 2)

Draft numbers, in needs-clock minutes, `jitterPct` 20 on every need. The real-time ratio, every trip time and every lock
threshold are **measured in slices 3 and 4** (recipes 3 and 10) and written back here before the build review.

| NPC | Post (`needsHome`) | Leash (`needsRooms`) | Needs (decay/min, urgentAt, initial) at | Groups | Habits | Protected beats | If attacked |
|---|---|---|---|---|---|---|---|
| clerk | `lodge_clerk_pc` (seated) | secretariat | tea (5, 40, 95) at `lodge_sec_kettle` | `sec_staff` | screen: no object `lockChance`; `lockIfAwayOverSeconds` above her longest in-room trip (draft 60), so every trip leaves her screen open | the archive-key talk (anywhere in her room) | koImmune: nothing happens |
| treasurer | `lodge_treasurer_dock` (seated) | secretariat, kitchen | caffeine (6, 40, 90) at `lodge_kitchen_urn`; hunger (2, 30, 80) at `lodge_kitchen_counter` | `sec_staff` | dock `lockChance: 1` (always locks) | none | as above |
| IT volunteer | `lodge_it_pc` (seated) | secretariat, kitchen | caffeine (6, 40, 85) urn; hunger (2, 30, 75) counter | `sec_staff` | PC `lockChance: 0` (never locks) | none | as above |
| AV technician | `lodge_av_desk` (seated) | AV room | tea (4, 40, 90) at `lodge_av_flask` | none | none | the loft-key give (in her room) | as above |
| caterer | `lodge_kitchen_counter` (standing, home `useSeconds` 600) | kitchen | tea (6, 40, 80) at `lodge_kitchen_kettle` | `sec_staff` | none | none | as above |

- Every needs NPC has a post and a leash and stays in the T1 rooms. No T1 room is `needsPrivateTo` anyone; no existing NPC's
  leash reaches them.
- Object `lockChance` wins over the person's habit (`decideLocked`, `workstation-state.js:156-170`): the treasurer's dock
  and the IT PC carry it; the clerk's PC does not, so her habit's threshold decides.
- No beat gate, no `<npc>_beat` global and no `patrolOverride`: no beat needs a moved story NPC at a spot. The only
  `offWhen` is the shutdown below in §12, and it is never on a sign-in PC.
- `sec_staff` lets every pair chat. Nobody here distrusts anybody; the treasurer's suspicion is of the player.

---

## 3. Rooms, affordances and machines

### 3.1 The rooms (grey box first; sheet family **public**, plain-office variant, redress §6.2)

| Room | Size | Doors | Lighting (slice 6) | Loads when |
|---|---|---|---|---|
| `lodge_secretariat` (`room_lodge_secretariat`) | 20x10 | E to the library (the library gains `west`), N to the AV room (E half), S to the kitchen (W half); the records room's N door (W half) comes in T3 | lit, lower ambient than LtH; desk lamps | the library's west door opens |
| `lodge_av_room` (`room_lodge_av_room`) | 10x10 | S to the secretariat; open | dim; the CCTV wall and the rack LEDs as light sources | its door opens |
| `lodge_kitchen` (`room_lodge_kitchen`) | 10x10 | N to the secretariat; open | lit, a warm strip over the counter | its door opens |

- Builders in `scripts/room_gen/lodge_rooms.py` (beside `room_lodge_office`, `:317`), the plain-office sheet in
  `scripts/room_gen/make_lodge_tileset.py`, registration and `as-type` slots as the redress's §10 lessons say.
- **Layout risk.** The secretariat is the first 20-wide room with two north neighbours (the AV room now, the records room in
  T3). Where the layout engine puts a single north neighbour, and whether adding the second in T3 moves the AV room, is
  checked in slice 3 with `calculateRoomPositions`, `check_door_alignment.py` and `predict_door_sides.py` on a 21-room
  connection stub (the S0c method). If the AV room would move in T3, T1 declares the north side as the two-entry list from
  the start with a records stub.
- The library's new west door: its lane two tiles in is re-proved, and so are Quayle's and Hargreaves's carry walks past it.

### 3.2 Objects (hand-written affordances; no `officePresets`)

`officePresets: true` is scenario-wide: it would hand presets to every declared object in all 21 rooms and change the
suspects' carry and needs targets. So, as the lodge already does (`lodge_bar_kettle`, `erb:1790-1812`), every T1 machine
has its own `affordance`, and V1 must show only the five new NPCs changed.

**Secretariat**
- `lodge_clerk_pc`: a readable workstation (the readable-laptop pattern, mapping-patterns §2), owner clerk, `seat`. Text
  gate in order: locked, away-and-open (the subscriptions list, §6 W1), attended ("She angles the screen away. Forms, forms,
  forms.").
- `lodge_treasurer_pc` (`pc`, `lockType: "password"`, contents: the dues ledger, a takeable note) and `lodge_treasurer_dock`
  (`keyboard2`, `workstation: true`, owner treasurer, `lockChance: 1`, keylogger `requiresItem`): Siobhan's pair
  (`erb:2616-2672`) copied.
- `lodge_treasurer_blotter` (`notes`, not takeable): text variants on the treasurer's away globals (§6 W2).
- `lodge_it_pc`: a readable workstation, owner IT volunteer, `lockChance: 0`, `seat`; his to-do list while he is away (§6 W3).
- `lodge_sec_kettle` (`kettle` on a side counter at the far end from the clerk's desk): `satisfies: ["tea"]`, capacity 1,
  `useSeconds` 20. Tea only, so the treasurer and IT volunteer (caffeine) never use it and walk to the kitchen.
- `lodge_sec_printer` (`printer`): the clerk's errand target (§7 L2); `satisfies` nothing, so no need draws anyone to it.
- Dressing, no affordance: pigeonholes, a wall planner ("Members' Night: hall 19:00. Sea Cadets Sat."), a network cabinet
  ("patched through to the AV room rack"), filing cabinets. No secret on any of them.

**AV room**
- `lodge_av_desk` (the CCTV desk, the technician's seated post) and `lodge_cctv_wall` (a readable monitor wall, readable at
  any time; the technician is happy to show it, §8.3).
- `lodge_av_flask` (`officeType: "kettle"`, a flask on the shelf): `satisfies: ["tea"]`, capacity 1, `useSeconds` 15.
- `lodge_av_spares` (an unlocked container on the bench): the network drop box and the technique card (§10.2).
- `lodge_av_jack` (`networkJack: true`, the rack's spare port, `affordance: false`, as the demo's jack,
  `scenarios/demo_ops_terminal/scenario.json.erb:299-313`).
- `lodge_booking_srv` (the headless sign-in object in the rack, §10.1). No `offWhen`, ever.

**Kitchen**
- `lodge_kitchen_urn`: `satisfies: ["caffeine"]`, **capacity 2**, `chatter: "urn"`, `overhearRadius` 360, `useSeconds`
  the partner's measured walk plus 20 s (draft 40; the rule for coupled pairs, `docs/achitechture/NPC_NEEDS_SYSTEM.md:583-587`).
- `lodge_kitchen_counter` (the caterer's post, trays): `satisfies: ["hunger"]`, **capacity 2**, `chatter: "greet"`.
  Whether a home use counts as one of the two users of a chat is checked in slice 3 (**S-CH**); if not, the greet pool
  becomes one caterer bark on `npc_use_started:lodge_kitchen_counter`, and §8.5 changes by one line.
- `lodge_kitchen_kettle`: `satisfies: ["tea"]`, capacity 1 (the caterer's trip).
- Fridge, sink, trays: decor.

**Base type names.** Each machine is declared with its base type name (`kettle`, not `kettle1`) or an explicit `position`,
and loaded twice to see one of each (gotchas, "Base type names"). The lodge places by `position` or `as-type:` (redress
§10), so most T1 objects take an explicit position from the builder's `_slot()` lines.

### 3.3 Hard-rule secrets (every PIN, password, key, card and code in or near T1)

| Secret | Where written | Note |
|---|---|---|
| the treasurer's PC password (chosen at build: two words, nothing drawn from "21:13") | `lodge_treasurer_blotter`, away variant only; the treasurer's `creds.password` | guards only the dues ledger (a repeat of a free fact), so DL8's "code given freely" rule is safe; never in a pool line (V11) |
| the booking server's factory sign-in | **nowhere as text**; the technique card does the work | the IT to-do says the sign-in is unchanged, never what it is |
| `lodge_loft_key`, `lodge_archive_key` | `itemsHeld` of the technician and the clerk, gated by E-GH (§11) | no text names a code; PQ's DL-Q2 passes |
| existing: Siobhan `harbourlight` (`erb:2543`, `:2626`), Menon `Brinesong` (`:1052`, `:1251`), the suspects' passwords, the PINs 3917, 0906 and 1403, the cloak, office, sea and rite locks | unchanged | no T1 text repeats any of them |

Office-life printouts and pool lines carry none of these, nor any item type a lock or ink check reads.

---

## 4. Story-safe movement

None free (§1.1). T1 moves no existing NPC.

---

## 5. Needs and routines

- **Found at post first.** High `initial` and slow decay keep everyone at post when the player first opens a room. Rooms
  load on their door (`core/rooms.js:966-975`) and their NPCs register then (`npc-lazy-loader.js:101-103`), so the first
  natural trips come some minutes later; the measured ratio turns the draft numbers into real seconds in slice 3.
- **The kitchen must be loaded** before caffeine can find the urn (gotchas, "Only loaded rooms exist"). The treasurer's
  mapped break is therefore keyed on the player walking back from the kitchen (§7 L3), which guarantees it.
- **The clerk and the technician never leave their rooms.** Their only away need, tea, is met in their room: the clerk's
  kettle at the far end of the secretariat, the technician's flask on the AV shelf.
- **One-way coupling only** (gotchas, "Coupling both ways"): the treasurer starting the urn brings the IT volunteer, never
  the reverse.
- **Reload** resets levels to `initial` and everyone to post. Nothing here needs to survive a reload except the scalar
  globals in §13.

---

## 6. Security windows (each measured; each opens optional content only)

The rule for every window: it runs from `npc_left_post:<id>` until the owner is back at post, when the workstation answers
`attended` (`workstation-state.js:45-67`). **Her window ends when she sits down again.** If the player is within 1.5 tiles
of the post, or has a minigame open on it, while the owner walks back, `npc_caught_at_post:<id>` fires once per return
(`_checkCaught`, `npc-needs.js:3747-3765`; `CAUGHT_RADIUS` 48 px, `:81`) and plays the owner's bark. The event only emits:
nothing closes an open screen, so the bark is the player's warning. Staff do not react to the player at someone else's
desk (no witness feature; redress Q5(a)).

| Window | Opens on | Yields | Ends | Lever |
|---|---|---|---|---|
| **W1 the clerk's screen** (`lodge_clerk_pc`) | every tea or errand trip: her threshold is above the trip's expected away time, so `decideLocked` leaves the screen open (`workstation-state.js:156-170`) | the subscriptions list: Prof. H. Quayle and Mei Lin Hargreaves both post under their own names. A top-level trigger on `workstation_accessed:lodge_clerk_pc` grants `lodge_quayle_online` (`erb:3832`) and `lodge_hargreaves_online` (`erb:4196`) by new trigger routes (`room: lodge_secretariat`, place "the subscriptions list on the clerk's screen"). Both are already free by OSINT | she sits down again | L1, L2 |
| **W2 the treasurer's desk** | his kitchen trip | (a) the blotter's away text, which carries the PC password; (b) the keylogger dock: clip one of the two kit keyloggers in while he is away (`requiresItemCondition` on `lodge_treasurer_dock_owner_away && lodge_away_ded_l_staff_treasurer`), and his return-and-unlock writes a capture (`workstation_owner_returned:lodge_treasurer_dock` with `addCapture`, Siobhan's pattern, `erb:2579-2591`). The PC, always locked, opens to the dues ledger: "Oduya Books: forum hosting, paid in lieu", her shop's own name (`erb:1504`, `:3721`). Taking it repeats Oduya's DeepOne cell `lodge_oduya_online` (`erb:4013`) by a new trigger route on `item_picked_up:notes` (the shape of `t_lodge_06`/`07`, `erb:5774-5800`) and grants the plain fact `lodge_forum_host` (`erb:4260`) | he sits down again (the blotter's variant ends with the away global) | L3 |
| **W3 the IT volunteer's screen** (`lodge_it_pc`, never locks) | his kitchen trip (coupled to the treasurer's) | his to-do list: "1. Change the booking box's factory sign-in. Sticker still on it." A pointer to the ops step; **grants nothing** | he sits down again | L3 |

- **Fair exposure.** Across T1 each suspect gets exactly one repeat: Quayle and Hargreaves (W1: one cultist, one innocent),
  Oduya (W2), Wrona (the CCTV wall, §8.3), Menon (the booking server, §10). No new cell, nothing new decides anyone, and
  DL8's decided set is unchanged by construction (§16.1 item 6).
- **The treasurer's away global.** As the lodge does for Siobhan and Menon (`erb:6033-6105`), three top-level triggers set
  `lodge_away_ded_l_staff_treasurer` on `npc_left_post`, clear it on `npc_returned_post` and on `npc_caught_at_post`. The
  clerk and the IT volunteer need none: their windows read the engine's workstation globals.
- **Thoughts and icons are on** in the lodge (§0), so a staffer's "tea" bubble tells the player a window is coming: the
  fairness lever the campaign missions cannot use.
- **Measurement per window** (slice 4; recipe 3; five tries each at walking pace): `expectedAwayMs` from the `npc_left_post`
  payload, the real time away, the time from leave to seated, and whether the bark fires when the player stays at the desk.
  The clerk's threshold is at least 3 s above her longest expected trip. The kitchen pair's walk-home stall (gotchas, "Pair
  walk-home stall") is recorded, not tuned.

---

## 7. Player levers

| Lever | Mapping (appended last on its NPC) | Opens | Notes |
|---|---|---|---|
| **L1 talk to the clerk** | on the clerk: `conversation_closed:ded_l_staff_clerk`, `delayMs` 2000, `cooldown` 150000, `condition: "!globalVars.lodge_gone_below"`, `needs: { set: { tea: 20 } }` | W1 | m03's shape (mapping-patterns §4). Her trip is short and in the same room: the tension is that she can turn round |
| **L2 the errand** | the clerk's ink sets `lodge_clerk_errand` on the pretext choice; on the clerk: `global_variable_changed:lodge_clerk_errand`, `condition: "value === true && !globalVars.lodge_gone_below"`, **`onceOnly: true`**, `delayMs` 2000, `needs: { print: { producer: "lodge_sec_printer", forget: true } }` (m06's print-command shape) | W1, longer (the printer is at the far end) | `onceOnly`, because global writers re-emit `global_variable_changed` even for an unchanged value (`ui/scenario-timer-dispatcher.js:358-376`); a once key is the safe guard. **The pretext text is social-engineering text and goes to opus48** (Q6) |
| **L3 the kitchen round** | on the treasurer: `room_entered:lodge_secretariat`, `condition: "data.previousRoom === 'lodge_kitchen' && !globalVars.lodge_gone_below"`, `delayMs` 2000, `cooldown` 150000, `needs: { set: { caffeine: 20 } }`; on the IT volunteer: `npc_use_started:lodge_kitchen_urn`, `condition: "data.npcId === 'ded_l_staff_treasurer' && !globalVars.lodge_gone_below"`, `delayMs` 2000, `cooldown` 120000, `needs: { set: { caffeine: 20 } }` | W2 and W3 together | the kitchen is loaded by construction; the pair chats at the urn (§8) |
| **L4 natural rhythm** | none | all three | slower; shown by thought bubbles |

`npc_use_started:<obj>` carries `npcId` (`npc-needs.js:3951`); `room_entered:<room>` carries `previousRoom`. The errand is
the only `onceOnly` lever; L1 and L3 repeat under their cooldowns.

---

## 8. Chatter, exchanges and barks

### 8.1 Where talk happens

| Object | Pair | Topic | Pool |
|---|---|---|---|
| `lodge_kitchen_urn` (cap 2) | treasurer and IT volunteer (L3); a lone user is silent | `urn` | scenario pool |
| `lodge_kitchen_counter` (cap 2) | the caterer at post and the treasurer or IT volunteer (hunger) | `greet` | scenario pool |
| `lodge_sec_kettle`, `lodge_av_flask`, `lodge_kitchen_kettle` (cap 1) | none | none | lone users say nothing |

`chatterCooldownMin` 2 on the three kitchen-goers. Pools take the object form `{ lines, overhearRadius: 360, requireGlobal:
{ "lodge_gone_below": false } }`; the global is declared `false` (`erb:5281`), so the strict `===` of `requiredGlobalsHold`
(`npc-needs.js:397-403`) opens them.

### 8.2 Exchanges (ink knots, heard once, each `heard_<knot>` declared `false`)

| Knot | Owner, with | Topic | Content (lore or pointer only) |
|---|---|---|---|
| `ex_booking_box` | treasurer, with the IT volunteer | `urn` | the booking box still has its sticker sign-in: a pointer to the ops step |
| `ex_hall_hire` | treasurer, with the caterer | `greet` | the Anchor wants paying before the buffet goes out: lore |
| `ex_fuse` | IT volunteer, with the caterer | `greet` | if the projector and the urn both go, the hall goes dark: lore, and a wink at the lighting |

Each first line stands alone (the player may walk in on it). None names a suspect, a time near 21:13 or a place where a
cell lives. Each carries `requireGlobal: { "lodge_gone_below": false }`.

### 8.3 Barks (each with a reason; voiced only for an NPC with a `voice`)

| Bark | Event | Cooldown or once | Reason |
|---|---|---|---|
| clerk owner-return | `npc_caught_at_post:ded_l_staff_clerk` | 30 s | the window's warning (redress Q5(a)) |
| treasurer owner-return | `npc_caught_at_post:ded_l_staff_treasurer` | 30 s | as above |
| IT owner-return | `npc_caught_at_post:ded_l_staff_it` | 30 s | as above |
| caterer welcome | `room_entered:lodge_kitchen`, `onceOnly` | once | the kitchen's first beat; a pool cannot play to a lone NPC |

The CCTV wall (`lodge_cctv_wall`) is readable text, not speech: a still of a man with a pipe on the terrace at 21:13, which
repeats Wrona's free `lodge_wrona_where` (`erb:4076`) by a new object route (`via: "object"`, `id: "lodge_cctv_wall"`,
place "the CCTV wall in the AV room", granted by its `triggerOnInteract`), and a hooded figure at the sea-steps door at
21:22 (lore; it names no one). The technician's ink offers to show it.

### 8.4 Draft sample lines (for `DIALOGUE_SAMPLE.md`; opus55 writes the final text, the owner approves it before slice 5)

Pool lines are one line each, at most 40 characters (counted), and name no back-office character, so Q2 does not touch them.
- `urn`: "Urn's been on since six. You can tell." / "Forty mugs signed out. Forty." / "Fog's in. Can't see the quay
  lamps." / "Renewals are up. It's the raffle." / "Don't let Gwen see you with two cups." / "Was that the bell? No. Just wind."
- `greet`: "Sausage roll? Last of the batch." / "Mind the urn, love. It spits." / "Plates back on the side, ta." / "Hot
  ones left, cold ones right."
- Barks: clerk "Those are members' records. Step away." / treasurer "The ledgers aren't for browsing, thanks." / IT "Oh!
  That's my desk. All right there?" / caterer "Staff only in here, but grab a cup."
- `ex_booking_box`: Treasurer: "Did you ever change that booking box's sign-in?" IT: "It's on the list. The sticker's still
  on it." Treasurer: "So anyone with a cable is the booking secretary." IT: "Nobody here knows what a cable is."

No line repeats a bark or an ink opener (V7) or names a credential (V11), and no pool is a V12 window pool.

### 8.5 Line budget (V6 gives the real count)

About 10 pool lines, 3 exchanges of about 4 lines, 4 barks, and five new inks (clerk, treasurer, IT volunteer, technician,
caterer; about 12-18 voiced NPC lines each, plus PQ's give knots when they land): **about 95-110 clips**. The voicing yes
states V6's number with the barks (gotchas, "Voicing"). No existing line changes; the handler's quay rewording is T0's.

---

## 9. Poses, lighting, doors and hearing

- Seats: the clerk, treasurer, IT volunteer and technician sit at their posts (`affordance.seat` on the post object; all
  four atlases have `sit_*`). The caterer stands. A seated sprite draws about 20 px above its feet (gotchas): measure
  against the seated sprite.
- Poses: kettles, flask and urn `pose: "drink"`; PCs `use`; the caterer `poses: false` (Q3).
- Lighting with `mission-room-lighting` in slice 6, darker than LtH (redress §6.3 "light"): the secretariat and the kitchen
  lit, the AV room dim with the CCTV wall as a source. No flicker (the redress keeps flicker to the vestry and the organ loft).
- Hearing: chatter carries at 40% through an open door. The urn pair is in the kitchen, where the player walks in on it;
  the secretariat's talk heard faintly from the library is the hook that draws a player west.
- No `roomTone` (the lodge has none) and no `chatBackground` (the lodge has none); room POV backgrounds are a later art item.

---

## 10. The booking server and the network kit (the openings)

### 10.1 Data

```jsonc
// top level
"networks": { "lodge_office_net": { "name": "Society office network", "discovery": "scan",
  "cli": { "range": "<build>", "hosts": { "lodge_booking_srv": {}, "lodge_cctv_nvr": {}, "lodge_print_srv": {} } } } },
"hosts": {        // decoy-only hosts: no sign-in, so no grant (schema :501-506)
  "lodge_cctv_nvr":  { "name": "CCTV recorder", "network": "lodge_office_net", "services": [ /* one decoy: an old firmware banner that is only a label */ ] },
  "lodge_print_srv": { "name": "Print share",   "network": "lodge_office_net", "services": [ /* one decoy: a share that turns out read-only */ ] } },
"techniques": { "default_signins": { "name": "Default sign-ins",
  "summary": "For a device still taking the sign-in it shipped with.", "worksOn": { "class": "default_creds" } } },

// lodge_av_room objects
{ "type": "pc", "id": "lodge_booking_srv", "name": "Booking server", "host": "BOOKINGS", "network": "lodge_office_net",
  "takeable": false, "locked": true, "lockType": "login", "headless": true,
  "access": { "people": ["ded_l_staff_it"] },
  "observations": "The Society's booking box, in the rack. No screen or keyboard; it is managed over the network.",
  "services": [ { "name": "booking", "port": 8080, "product": "<fictional>", "version": "<build>",
    "weaknesses": [ { "id": "default_creds", "class": "default_creds", "severity": "high",
      "summary": "The admin page still takes the sign-in it shipped with.",
      "grants": { "session": { "account": "ded_l_staff_it", "access": "user" } } } ],
    "decoys": [ { "id": "public_calendar", "class": "misconfig", "severity": "low",
      "summary": "A calendar page answers without a sign-in.",
      "falseBecause": "The calendar is meant to be public. It shows dates, not names." } ] } ],
  "contents": [ /* key loans, sign-in log, bookings: §10.3 */ ] }

// on the IT volunteer
"creds": { "username": "<it_user>" }      // j.watanabe under Q2(a), n.solanki under Q2(b)
```

Why each piece is shaped so (each checked on the branch):
- **A `type: "pc"` headless sign-in object, not a `hosts` entry.** A session grant needs a `pc` record and an account NPC at
  `user` or `admin` (`ops_grant_of`, `network_ops.rb:557-572`, the kind check at `:565`); otherwise `use_technique!` answers
  `no_grant` (`:542`). The demo shows the shape (`scenarios/demo_ops_terminal/scenario.json.erb:332-371`). The PC must admit
  the account through its access list (`lib/break_escape/credential_model.rb:197-203`), hence `access.people`.
- **The account.** `ded_l_staff_it` is an account holder only with a non-empty `creds.username`
  (`app/models/break_escape/game.rb:2664-2669`; `account_npcs`, `:3512-3514`). No password: no PC should accept him.
- **The technique card.** `use_technique!` answers 404 without a held, unforged card whose authored definition has
  `type: "technique_card"` and a `technique_card` key naming a registry entry (`ops_card_technique`, `network_ops.rb:511-517`;
  `:522-527`). The match reads `worksOn` from the **registry entry** (`:545-546`, `ops_technique_mismatch` `:579-588`), so
  `worksOn` goes on `techniques.default_signins`, never on the card (the demo: registry `:46-57`, card `:421-424`).
- **The finding id** is built, never authored, as `<host>.<service>.<weakness>` (`lib/break_escape/network_model.rb:395-397`),
  so the route id is **`lodge_booking_srv.booking.default_creds`**. A weakness id should avoid "decoy", "fake" and "real"
  (schema `:6583`); `default_creds` is fine.
- **One card only.** The CCTV recorder and the print share hold decoys only, and the booking box has one decoy, so the sweep
  teaches "test before you trust" and nothing else needs a card. The `unpatched` and `misconfig` classes appear only as
  decoys.
- **No `offWhen` on the booking server**: on a sign-in host it would refuse the player too (skill, protection 3).
- `realism` catalog entries are optional (schema `:6589`) and left out; if wanted later, their advisory text goes to opus48.

### 10.2 The kit, as the player meets it

1. The AV technician's ink, or her spares box, offers the drop box ("the IT volunteer's toy") and a folded card, "Default
   sign-ins". Both sit in `lodge_av_spares`, an unlocked container, so they are taken through the container screen (a
   takeable `pc` lying in the world would open as a PC). The drop box is `type: "pc"`, `rogueDevice: true` (schema
   `:7087`; the demo's start item, `:113-121`); the card is `lodge_card_default_creds`, `type: "technique_card"`,
   `technique_card: "default_signins"`.
2. Plug it into `lodge_av_jack`: a foothold on `lodge_office_net`.
3. Sweep, scan the three hosts, check their services, confirm the findings: the booking box's `default_creds` confirms;
   the three decoys show their `falseBecause`.
4. Use the card on the confirmed finding: a session as the IT volunteer opens the booking box's desktop.

The whole chain is optional and needs no window: the technician sits beside it and does not mind (the ops engine has no NPC
reaction, redress §3.2). Hints point at it from three sides: the IT to-do (W3), `ex_booking_box`, and the technician's ink.

### 10.3 What the session shows (the contents of `lodge_booking_srv`)

- **Key loans**: "Spare ring (all doors): R. Menon, for the AV set-up, 18:40." plus lore rows (the hall projector, the
  urn's extension lead). The organ-loft row ("Loft key: AV set-up, 18:45. Not returned.") is added in the tranche that
  builds the loft door (Q1), so T1 points at no room that does not exist.
- **Sign-in log**: the IT account's recent sign-ins. Its wording is PQ-T's (Menon's want, PQ §1.2-§1.3) and must name no
  one. **PQ dependency P3.**
- **Bookings**: "Fri: Members' Night (hall, bar, library). Sat: Sea Cadets (hall)." Lore.

### 10.4 What it earns

- **A real cell: a third route to Menon's spare keys** (`lodge_menon_have_1`, `erb:3963-3985`; today's routes are his bag,
  `t_lodge_06`, and the AV laptop's key-loan log, `t_lodge_07`). Menon is innocent, so no call is at stake. The route:
  `{ "via": "ops", "id": "lodge_booking_srv.booking.default_creds", "place": "the key-loan records on the booking server",
  "room": "lodge_av_room" }` (the schema takes `ops`, `place` and `room`, `scripts/scenario-schema.json:1819-1823`). No
  `closedBy`: like `t_lodge_07`, it survives the bag's fade.
- **A plain intel fact for PQ**: `lodge_ops_default_signin`, "The booking server's IT account still takes the sign-in it
  shipped with. Anyone could have used it." (no `deduction` key; names no one). It is Menon's quest `readyFact`
  (PQ §6.1). **PQ dependency P2.**
- A client global `lodge_booking_signed_in`, read only by ink (the technician's give choice, §11). The server gate is E-GH's
  `ops` form, never this global.

### 10.5 Server side (E-OPS, landed)

`ops` is in `CLAIM_VIAS` (`app/models/break_escape/deduction_case.rb:21`) with an explicit branch, `when 'ops' then
technique_finding_used?(route['id'])` (`:1051`, in `deduction_claim_ok?`, `:1033-1053`), which reads the server-owned
`opsUsed` (`app/models/break_escape/credential_keyring.rb:57-60`). Only a granted technique use writes it, once per finding
(`network_ops.rb:636-637`). The route form (`ROUTE_CLAIM_VIAS`, `deduction_case.rb:22`) has no `ops`, so an ops claim is
always the **fact form**. Tests exist: `test/models/break_escape/deduction_ops_claim_test.rb` (accept with the entry,
refuse without, refuse a decoy host's entry, refuse a mismatched id, refuse a malformed `opsUsed`). DL30 resolves an ops
route only when its finding has a usable grant (`scripts/validate_social/deduction.rb:1198-1228`).

### 10.6 E-OPS client wiring (packet OPS-C)

No client code sends an ops claim yet (`HANDOFF_2026-12-03.md:77`). The chain today: a `grant_fact` action calls
`grantFact(fact, { source, objectId, npcId })` (`apply-actions.js:332-357`); `social-intel.js:212-218` asks
`deductionRuntime.claimFor({ source, npcId, objectId })` for the claim and passes it to `claimCell`
(`deduction-runtime.js:564-571`), which writes `ded_pf:<fact>` before the request. A top-level trigger's source is
`trigger:<id>` (`scenario-triggers.js:122`).

1. **`deduction-runtime.js` `claimFor`** (`:79-91`): before the `timer`/`trigger` loop, a source `ops:<findingId>`, split on
   the first `:` only as the others are, returns `{ via: 'ops', id }`; `ops:` with an empty id returns null.
2. **`apply-actions.js` `grant_fact`**: an optional `"ops": "<findingId>"` key replaces the source with `ops:<findingId>`,
   in the fact form only. A numeric `route` together with `ops` logs once and claims nothing, because the server's route
   form refuses `ops`.
3. **Schema**: `"ops": ["grant_fact"]` in the actions' `x-type-only` map (`scripts/scenario-schema.json:1587`) and the
   property itself (a string, pattern `^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$`).
4. **Validator (DL30)**: `client_grants` (`deduction.rb:1146-1158`) records every trigger grant as `['trigger', id, fact]`
   (`:1155`), which would make DL30 fail with "granted by trigger 't_lodge_27', which its routes do not declare". A
   `grant_fact` with `ops` records `['ops', <ops>, fact]` instead. New errors: the `ops` id must be in `ops_finding_ids(d)`
   and declared as an `ops` route of that fact. A new warning: the action's trigger is not
   `network_technique_used:<the same id>`.
5. **The trigger** (the next free id; `t_lodge_26` is the last, `erb:6401`):
   ```jsonc
   { "id": "t_lodge_27", "on": "network_technique_used:lodge_booking_srv.booking.default_creds", "once": false,
     "actions": [ { "type": "grant_fact", "fact": "lodge_menon_have_1", "ops": "lodge_booking_srv.booking.default_creds" },
                  { "type": "grant_fact", "fact": "lodge_ops_default_signin" },
                  { "type": "set_global", "key": "lodge_booking_signed_in", "value": true } ] }
   ```
   The network view emits `network_technique_used` and `network_technique_used:<findingId>` only after a successful
   answer, an exact repeat (`already: true`) included (`minigames/network-view/network-view-minigame.js:275-282`,
   `:1055-1074`). `once: false` means a second use of the card recovers a claim lost to the network; the grant is flip-only,
   and `claimCell` drops a duplicate while one is in flight. The claim persists through `ded_pf` like any other.
6. **The board's place**: `routePlace` (`minigames/intel-board/deduction-model.js:356-364`) already returns an explicit
   `place` first; for `via === 'ops'` without one it returns a new `deduction-strings.js` string `placeOps` ("the office
   network"; beside `placeResearch` and `placeMail`, `deduction-strings.js:162-166`). The pigeonholed-cell `recordPlace`
   list (`deduction-model.js:611`) gains `'ops'`.
7. **Tests**: §16.2.

---

## 11. The key hand-overs (E-GH)

PQ rev 2 places two warded keys with T1's staff (PQ §4.2): the loft key with the AV technician after the ops step, the
archive key with the clerk on a conversation win. E-GH (`itemsHeld[].giveRequires`) is not built: no `giveRequires` exists in
`app`, `lib`, the schema or the client, and today a give from an NPC is checked only for an encounter and the owner-bound
type rule (`games_controller.rb:1462`; `find_accessible_item`, `:4287`).

| Key | Holder | Server gate (E-GH) | Ink gate (display only) | Door |
|---|---|---|---|---|
| `lodge_loft_key` | AV technician | `giveRequires: { "ops": "lodge_booking_srv.booking.default_creds" }`, the same finding as the cell route | `lodge_booking_signed_in` | the organ loft, warded, **T2** |
| `lodge_archive_key` | clerk | `giveRequires: { "fact": "lodge_hargreaves_wants" }` | the want cell's `se_intel_` global | the records room, warded, **T3** |

- The give is the ink tag `# give_item:key|<name>` (`minigames/helpers/chat-helpers.js:130-155`), a choice in each holder's
  hub that shows only when the ink gate holds. A forged `/inventory` add before the server gate holds is a 422 (E-GH).
- Both holders keep every need in their own room (§5), so the player always finds them at or near their desks.
- **When the gives ship is a PQ decision (dependency P1, owner Q1).** PQ §4.5 says T1 adds both gives. A key with no door is
  a red herring (the owner's standing rule), and the loft and records doors come in T2 and T3. Recommendation: **T1 builds
  the holders, their routines and a hub with an empty give slot; each give ships with its door's tranche**, gated by E-GH.
  If T1, T2 and T3 land in one train, the two answers are the same.
- The clerk's conversation-win text (the honest answer works; the bluff "I'm from the insurers" fails and may be retried) is
  PQ-T's (PQ §7.5). Its pretext-like choices go to opus48.

---

## 12. The fed timing and the finale

The fed timers are in place (`erb:6911-6915`): `lodge_fed_rise_t` (6 s), `lodge_fed_end_t` (45 s, cancelled by and
conditioned on `lodge_fed_chat_open`) and `lodge_fed_backstop_t` (cancelled by and conditioned on `lodge_lost`). T1 keeps
clear of them:
- **T1 adds no timer** and never writes `lodge_fed_below`, `lodge_fed_speaks`, `lodge_fed_chat_open`, `lodge_lost`, or any
  doom or tide global.
- **Office life stops below.** Every T1 pool and exchange carries `requireGlobal: { "lodge_gone_below": false }`, every
  mapped break `!globalVars.lodge_gone_below`, and the five machines the staff walk to (`lodge_sec_kettle`,
  `lodge_kitchen_urn`, `lodge_kitchen_counter`, `lodge_kitchen_kettle`, `lodge_av_flask`) take
  `offWhen: "lodge_gone_below"`, so the staff finish their use and sit at their posts (`_isOff`, `npc-needs.js:941`; a
  walker turns back and goes home). None of them is a sign-in PC. No back-office speech can take the global speech lock
  during the fed chat.
- **The re-emit lesson.** The dispatcher re-emits `global_variable_changed` for a value already set
  (`ui/scenario-timer-dispatcher.js:358-376`), and a timer that fails its condition is still marked fired (`:255-265`).
  T1's only mapping on a global change (the errand, L2) is `onceOnly`, and its condition reads the value.
- A fed run with every T1 room loaded is a live proof (§16.3 P7).

---

## 13. Sync budget (missions plan §7)

| Piece | T1 count | Cap | Note |
|---|---|---|---|
| workstation globals (`_owner_away`, `_screen_locked`, `_accessed`) | 3 new owned workstations, `lodge_clerk_pc`, `lodge_treasurer_dock`, `lodge_it_pc` (9 keys); the lodge total becomes 5 with `lodge_av_dock` and `lodge_siobhan_dock` | 8 (24 keys) | non-monotonic, engine-owned, one boolean per change |
| `heard_<knot>` | 3 | 8 | monotonic |
| `onUse` and workaround globals | 0 | 8 | |
| reveal and left-behind globals | 0 | 6 | |
| new `onceOnly` mappings | 3: the errand, the caterer's welcome, the treasurer's capture | 10 | grow-only `triggeredEvents` |
| other new globals | `lodge_away_ded_l_staff_treasurer` (non-monotonic, as the lodge's existing away globals); `lodge_treasurer_dock_set`, `lodge_booking_signed_in`, `lodge_clerk_errand` (monotonic) | | one key each |
| whole-sent openings | one capture target (the treasurer's keylogger) and one foothold (the drop box) | 2 captures, 1 foothold; **an approval item** | the lodge's captures predate office life; this adds one entry to the capture record; the foothold record is the ops engine's own, bounded one |
| deduction | `ded_pf:lodge_menon_have_1` may be written by the ops claim instead of a trigger claim: the same key, no growth | | |
| server only | `opsUsed` (at most 1 entry), `opsFindings` (at most 4: one weakness, three decoys), the IT session | | never synced from the client |

`lodge_away_ded_l_staff_treasurer` is last-write-wins and non-monotonic; a stale write can only show the blotter's away text
a moment early or late, which is harmless (the password guards a repeat).

---

## 14. Field names (all at `FormatUpgrade.current`; nothing inside an ERB loop or tag)

NPC: `needsHome`, `needsRooms`, `needs.<n>.{decayPerMin,urgentAt,initial,jitterPct}`, `habits.screen.lockIfAwayOverSeconds`,
`needsCompany.groups`, `chatter`, `chatterCooldownMin`, `exchanges[{with,knot,topic,requireGlobal}]`, `poses`, `koImmune`,
`creds.username`, `creds.password` (treasurer), `captureProof[{planted,on}]`, `itemsHeld[].giveRequires` (E-GH, with the door
tranche). Object: `affordance.{satisfies,restores,useSeconds,capacity,chatter,overhearRadius,useFrom,seat}`, `offWhen`
(object level), `workstation`, `owner`, `lockChance`, `requiresItem*`, `textVariants`, `readable`, `readDisplay`,
`addToNotes`, `triggerOnInteract`, `networkJack`, `jackConfirm`, `plantedSprite`, `rogueDevice`, `technique_card`,
`headless`, `host`, `network`, `access.people`, `services[].weaknesses[].grants.session.{account,access}`,
`decoys[].falseBecause`. Top level: `networks`, `hosts`, `techniques.<k>.worksOn.class`. Actions: `grant_fact.ops` (new,
OPS-C). Routes: `via: "ops"`, `id`, `place`, `room`.

---

## 15. Costs, approvals and the cut order

One approval page (Copy picks box, saved inputs) after plan review round 5:
- **Rooms and NPCs**: three rooms and five staff, already approved by the redress; the page confirms the five with the cast
  picks (Q2, Q3, Q5).
- **Art**: no new character and no PixelLab spend unless Q3(b) (pose frames for `camila_ospina`, one batch, priced with
  `pixellab_pipeline.py balance` first). Props reuse the office, kitchen and rack kits (redress §6.2).
- **Engine**: OPS-C (client, schema, validator), small. E-GH is PQ-E's.
- **Whole-sent openings**: one capture target and one foothold (§13's note).
- **Voicing**: V6's clip count with the barks, after `DIALOGUE_SAMPLE.md` has its yes. No release carries unvoiced lines.
- **Cut order if the perf step fails** (redress §7): the caterer's trips first (she stays at her counter), then the counter's
  greet chat, then the kitchen pair's coupling. The windows and the ops chain stay.

---

## 16. Tests and live proof

### 16.1 Static (after every slice; skill Stage 4)
1. `validate_scenario.rb`: 0 errors; every new warning listed by name and justified.
2. `--office-summary` diffed against `v1_summary_base.txt`: exactly five new lines; the 22 old lines identical.
3. `lock_key_diff.rb` against `baseline_locks.json`: **exactly two new lock rows**, `lodge_treasurer_pc` (password; from the
   blotter or the keylogger capture) and `lodge_booking_srv` (login, headless; by the technique session); no gate change, no
   other row. The key gives add their rows only in their door tranches (Q1).
4. Positions (recipe 9) diffed against `positions_base.txt`: new rows only in the three new rooms (and, when the gives land,
   the two `itemsHeld`); the 115 old rows unchanged.
5. **The hand checks the validator does not run here** (§0): no required task, objective, `concludeRequires`, lock or
   conclusion reads a T1 global or event (V5 by hand); no existing NPC gained a needs-layer key; no `patrolOverride`; no
   `offWhen` on a sign-in PC; no `npc_arrived` mapping on a needs NPC (V3 does run).
6. DL8 and V-PK: the decided set and the pick-mode baseline are unchanged (T1 adds routes to existing cells only, and no key
   lock).
7. `generate_rooms.py --check`, `check_room_walls.py`, `slot_audit.py --notes`, `check_door_alignment.py`,
   `predict_door_sides.py`: 0 problems; the library's west lane clear two tiles in.
8. `check_mapping_index_drift.rb`: no existing mapping moved (T1 appends only, on new NPCs and the top-level list).
9. Ink: compile, `dialoguelint.mjs`, inkcheck, loopcheck, `npc-dialog-review` on every new line; `tagdiff.mjs` shows no
   existing ink touched.

### 16.2 Unit and Rails (OPS-C and the lodge data)
- **JS `claimFor`**: `ops:a.b.c` gives `{ via: 'ops', id: 'a.b.c' }`; `ops:` gives null; `ops:a:b` splits on the first
  `:`; the `timer:`, `trigger:`, `object_interact` and npc cases are unchanged.
- **JS `apply-actions` `grant_fact`** with `ops`: the source passed to `grantFact` is `ops:<id>`; without `ops`, unchanged;
  `ops` with a numeric `route` claims nothing and logs once.
- **JS `routePlace`**: an ops route with a `place` returns it; without one, `placeOps`; `recordPlace` picks an ops route
  that has a place.
- **JS harness**: load the lodge's `t_lodge_27` into `scenario-triggers.js`, emit
  `network_technique_used:lodge_booking_srv.booking.default_creds`, and assert `claimCell('lodge_menon_have_1', { via:
  'ops', id: ... })`, the plain grant and the global; emit it twice and see one claim in flight; emit a decoy's id and see
  nothing. This also pins that an event name with dots matches.
- **Validator fixtures**: `grant_fact` with `ops` naming an undeclared finding (error), a finding with no usable grant
  (error), a fact without that ops route (error), the right shape (pass), a trigger on another event (warning); the schema
  known-keys test takes `ops`.
- **Rails** (under the tests lock), on the rendered lodge: `ops_grant_of` admits `ded_l_staff_it` on `lodge_booking_srv` (a
  `user` session); the ops claim on `lodge_menon_have_1` is refused without `opsUsed`, accepted with the booking finding,
  and refused with only a CCTV or print decoy id; `use_technique!` without the card answers 404.
- **Sim**: `lodge-tide-sim.test.mjs` numbers unchanged.

### 16.3 Live proofs (Haiku; a fresh game per check; a keyless server on its own port; throttled; skill Stage 5)
- **P1 posts and leashes**: open each room for the first time and find everyone at post; poll `__test.needs.state` for 10
  minutes with every room loaded: no T1 NPC outside its leash, no existing NPC inside a T1 room; both partners reach `using`
  at the urn and at the counter.
- **P2 windows, five tries each**: W1 (L1 and L2), W2 (L3: the blotter's text only while he is away; the PC always locked;
  a keylogger planted in the window and captured on his unlock), W3 (L3). Each: expected and real away times, screen state,
  the bark when the player stays at the desk, and `attended` once the owner is seated.
- **P3 chatter**: the urn pool heard on walking in; each exchange heard once, and not again after a reload; nothing heard
  after going below.
- **P4 the ops chain**: take the drop box and card from the spares box, plug in, sweep, scan, check, confirm (the true
  finding confirms; each decoy shows `falseBecause`), use the card: the session opens the booking desktop, the board shows
  Menon's spare keys with "the key-loan records on the booking server", the toast shows once; reload: still held; use
  again: no second toast, no error; a forged ops claim before the use (a devtools POST) is refused.
- **P5 attack probe**: punch a seated, a walking and a door-crossing staffer: no damage, no hostility, no drop.
- **P6 reload**: inside a window (the owner is back at post after the reload and the window is shut) and outside one; the
  treasurer's away global agrees with where he stands.
- **P7 finale**: a fed run (M = 5) and a normal run with every T1 room loaded: no back-office speech after
  `lodge_gone_below`, the staff seated, the fed chat plays whole, no LOST card replayed.
- **P8 regression**: the scripted lodge walkthrough from the quay with office life on (poll before interacting with any
  staffer the script talks to); `verify-run.rb` shows progress.
- **P9 perf** (the redress's perf step): frame time with every room visited and about 16 NPCs ticking needs.
- **P10 persona run** of 10-15 minutes: pulls each lever, tries each window, runs the ops chain, attacks one staffer,
  reloads once. A "stuck" next to a staffer is rechecked before it counts.
- The gives' proofs (a forged add is 422; the give works after the gate) are PQ's L-Q4, run in each door's tranche.

---

## 17. Packets, routing and file ownership

| Packet | Model | Owns | Depends |
|---|---|---|---|
| OPS-C | Sonnet | `deduction-runtime.js`, `apply-actions.js`, `minigames/intel-board/deduction-model.js`, `deduction-strings.js`, the schema rows, `scripts/validate_social/deduction.rb` (DL30), JS and validator tests | E-OPS (landed) |
| T1-R rooms | Sonnet | `lodge_rooms.py`, `make_lodge_tileset.py`, registration, the erb's room shells and objects, renders | T0 |
| T1-OPS data | Sonnet | the erb's `networks`, `hosts`, `techniques`, the AV room's ops objects, `t_lodge_27`, the new fact and route; the lodge Rails case | T1-R, OPS-C |
| T1-N office life | Sonnet | the erb's five NPCs, needs, affordances, levers, away triggers, globals, pools and exchange declarations | T1-OPS |
| T1-T text | opus55 (the errand's pretext: **opus48**) | `SPOKEN_LINES.md`, `DIALOGUE_SAMPLE.md`, the five new inks | the owner's yes on the sample before slice 5 |
| T1-L light and dressing | Sonnet | the lighting and dressing cycles | T1-N |
| live proofs | Haiku | scratch logs only | each slice |
| reviews | opus55 (plan R1-R3, build R1); cheaper-tier deltas from R4, back to opus55 for access, secret or design deltas | review files | |

The erb has **one owner at a time** (T1-R, then T1-OPS, then T1-N, then the ink packet's tag wiring); so do
`deduction-runtime.js`, `deduction-model.js`, `deduction-strings.js` and `apply-actions.js` (OPS-C alone). A safeguard stop on
any sub-task is retried once on opus48 and logged. Each packet commits with explicit paths after `git diff --cached --stat`;
the handover rule (about 150k tokens or 80 tool calls) is in every brief. The plan goes through five review rounds,
arranged through the coordinator, before any build.

---

## 18. Personal Quests dependencies (decided by PQ rev 3, not here)

| # | T1 depends on | What T1 does meanwhile |
|---|---|---|
| P1 | when the two key gives ship (PQ §4.5 says T1) | builds holders and an empty give slot; recommends each give ships with its door (Q1) |
| P2 | Menon's quest stays an information quest with `readyFact: "lodge_ops_default_signin"` (PQ §1.3, §6.1, PQ Q3) | grants that plain fact in `t_lodge_27`; if PQ drops it, one action goes |
| P3 | the wording of the booking box's sign-in log and of Menon's want (PQ-T) | leaves a slot (§10.3) |
| P4 | E-GH's `giveRequires` forms `{ ops }` and `{ fact }` (PQ §4.2, §7.1) | writes the data in those forms |
| P5 | the archive key's gate cell `lodge_hargreaves_wants` and the clerk's conversation-win text | leaves the clerk's hub slot |
| P6 | R3's completion order (reveal all of a suspect's cells, then the consequence) | nothing needed: the ops route is one of Menon's cells and is revealed like any other |
| P7 | the clerk's pronoun in PQ's text, if Q2 is (b) | flags it to PQ-T |
| P8 | PQ's `pickable: false` lock flag shares its name with the needs layer's object `pickable` (`npc-needs.js:1011`, `:4354`) | a naming note for PQ rev 3; no T1 object uses either |

---

## 19. Risks

- **Five new NPCs ticking needs** with every room loaded: the perf step and the cut order (§15).
- **The 20-wide secretariat's two north doors** (§3.1): checked in slice 3 before any map art.
- **The counter as a greet pair with a home use** (S-CH, §3.2): checked in slice 3, with the bark fallback.
- **A takeable rogue device found in the world** rather than in the start inventory: it sits in a container to use the
  normal take path; P4 proves it.
- **The ops toast arrives as the session opens**, a moment before the player reads the key-loan note. Accepted: the toast
  names the place, and the note is on the desktop that has just opened.
- **`lodge_forum_host`** stays a client fact until the lure port moves the pretext facts to a server-recorded path
  (`LURE_JUDGE_PORT.md:25-26`); the ledger's grant then follows that packet's form.

---

## 20. Owner questions (each with a recommendation)

1. **When do the two key hand-overs ship?** (a) T1 builds the technician and the clerk with an empty give slot; the loft
   key's give ships with the organ loft (T2) and the archive key's with the records room (T3), each gated by E-GH. (b) Both
   gives ship in T1, as PQ §4.5 says, so each key opens nothing until its door lands. **Recommend (a)**: a key with no door
   is a red herring; if T1-T3 land in one train, (a) and (b) are the same. (PQ dependency P1.)
2. **Who plays which back-office role?** (a) As the voice cast: clerk Yasmin Chaudhry, treasurer Nilesh Solanki, IT
   volunteer Jun Watanabe (`j.watanabe`), with the treasurer's bio made 30s to match his sprite. (b) By D53's "kind of job":
   treasurer Yasmin (finance controller), IT volunteer Nilesh (IT analyst, `n.solanki`), clerk Jun (HR assistant), each voice
   following its character (Kore with Yasmin, Zubenelgenubi with Jun, Sadaltager re-aged to Nilesh's 30s); PQ's clerk
   becomes "he". **Recommend (b)**: it keeps each character's look, job and voice, and fixes the age clash without
   re-casting anyone.
3. **The caterer has no pose frames.** (a) Keep `camila_ospina` with poses off. (b) Make her pose frames in PixelLab (one
   batch, the spend stated first). (c) Swap to an unused course character with poses (`anjali_rao`, `chidi_okeke`,
   `lorna_easton`). **Recommend (a)**: she stands at her counter, where a pose adds little, and it costs nothing.
4. **Do the two key holders stay in their own rooms?** (a) Yes: the clerk's tea comes from a kettle in the secretariat and
   the technician's from a flask in the AV room, so a player always finds a giver at or near her desk. (b) They visit the
   kitchen like the others. **Recommend (a)**: it is the skill's rule for key sources, and the clerk's window is tenser for
   being in the same room.
5. **Five new staff in T1**, above the office-life skill's tier-3 guide of two. (a) All five, with the perf step and the
   cut order (the caterer first). (b) Three now (clerk, treasurer, technician), and the IT volunteer and caterer only if the
   perf step passes. **Recommend (a)**: the owner asked for multi-NPC office spaces, and the IT volunteer is the booking
   server's account.
6. **The clerk's errand, a social-engineering lever.** (a) Include it: a pretext in her ink sends her to the far printer
   once per game, a longer window; its text is written by opus48. (b) Drop it; the tea break is the only lever on her desk.
   **Recommend (a)**: it is the one place T1 teaches pretexting, and it gives a player who missed the tea break a second way
   in.
