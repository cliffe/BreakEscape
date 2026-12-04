# eh_lodge redress T1: the secretariat, the AV room and the kitchen (office life and network ops), rev 2

**Status: PLAN, rev 2, ready for review round 2.** Nothing here is applied. It follows the `mission-office-life` skill's plan
shape (aim and tier, people, story-safe movement, rooms and objects, levers, openings, spoken lines, sync budget, field
names, costs and approvals, test plan) and adds two pieces this tranche owns beyond office life: the booking server with
its network kit, and the AV technician as the loft key's future holder.

**Cites.** Engine, schema, validator and test cites are file:line on `build/deduction` at **463ec573d9**, read with
`git show 463ec573d9:<path>` (the working tree in `/data/be-deduction` carries other agents' uncommitted edits to
`deduction-runtime.js`, `deduction-strings.js`, the intel-board views and the schema). `erb` = `scenarios/eh_lodge/scenario.json.erb`
at that commit. A bare engine file name (`npc-needs.js`) is in `public/break_escape/js/systems/`; `dc` =
`app/models/break_escape/deduction_case.rb`; `val` = `scripts/validate_social/deduction.rb`. Line numbers move: each cite
names its key or method too, and the build re-cites at its own base.

**Sources.** `LODGE_REDRESS_PLAN.md` rev 7 (§2.2, §3.2, §6.3 T1, §7, §9 Q5); `../PERSONAL_QUESTS_PLAN.md` **rev 4**
(`b68b3c48e6`, ded/pq3 worktree), which is authoritative wherever the two plans overlap (§5.7 "What T1 must use");
`LODGE_VOICE_CAST.md`; `LURE_JUDGE_PORT.md` rev 2; `../HANDOFF_2026-12-03.md`; the `mission-office-life` skill with its four
references. The sim behind every fairness number is `/data/tmp/scratch/t1_rev2/sim_t1r2.rb` (output beside it,
`sim_t1r2.out`), an extension of PQ rev 4's `/data/tmp/scratch/pq_rev3/sim_rev4.rb`.

**What changed from rev 1, in one list.** No board cell is earned on the booking server and the "spare ring" key-loan row is
gone (the ops step grants one neutral fact). The client-side ops claim wiring (OPS-C) is deferred, with its design kept in
Appendix A. The CCTV wall is lore only. The membership clerk holds no key; the archive key is Siobhan's, from T3, under PQ.
The technician's id is `ded_l_av_tech`, and every new id follows the voice cast. The clerk's errand is a real fetch with a
printer output slot and a measured floor. The window cue is a leaving bark plus the action icon the lodge already shows; no
pressing-need bubble is claimed. The treasurer has no keyboard dock and the kit's two keyloggers stay for the case. The
treasurer's ledger states the fact it grants, and grants nothing else. The perf reading moves to slice 3 and the NPC count is
corrected to 12 needs NPCs. Every bark and pool is gated on going below. §18 is rewritten against PQ rev 4.

---

## 0. Aim, tier and baseline

**Aim.** Three rooms west and north of the library that feel like the Society's working back office on Members' Night: a
membership clerk, a treasurer and an IT volunteer at their desks; an AV technician at the CCTV desk beside the rack; a
caterer running the kitchen. They drink tea, wander to the urn in pairs, grumble about the fog and the booking box, lock
(or don't lock) their screens, and catch you at their desks. The network kit gets a real job: a booking server still on its
factory sign-in, which the player finds, tests and uses, and which answers Menon's Personal Quest. Every window and lever
opens **optional** content only: repeats of cells the opening already gives, pointers to real steps, lore, and one neutral
fact. The case, its locks and its solution do not move, and the sim in §19 shows T1 decides nobody that PQ's opening does
not already decide.

**Permission (skill Stage 0).** eh_lodge is not a campaign mission (m01-m10). The owner's say-so is the redress source
answer `lodge_light_rooms` (b): "Use multiple spaces, be ambitious with plenty of rooms ... multiple NPCs feeling like office
spaces with PCs and plenty of technology for gameplay purposes" (`LODGE_REDRESS_PLAN.md:9-11`). That answer is both the
permission to run office life here and the reason for five staff.

**Tier 3, with one deviation.** New rooms, new ambient NPCs and openings into optional content. The tier-3 guide allows up to
two new ambient NPCs; T1 adds **five**, because the owner asked for multi-NPC office spaces and the redress fixed six new
ambient staff (§2.2; the net-mender landed in T0, erb:338). The cost is checked **before** any ink, voice or art spend by a
frame-time reading in slice 3 (§16.3 P0), with a cut order (§15). Owner question 3.

**Baseline (Stage 0).** The baseline files are in `/data/tmp/scratch/lodge_t1/` today (`validate_base.txt`: 0 errors, 78
warnings; `v1_summary_base.txt`; `baseline_locks.json`, 16 lock rows and 2 gates; `positions_base.txt`, 115 rows). They were
taken at cf3ec236c5, and the lodge erb changed since (T0 commit 9814d8f9f0 moved everything after ~erb:2760 by -26 lines).
**The build packet retakes all of them at its own base and stores them in `scenarios/eh_lodge/office_life/`** (the skill's
output folder) as the first commit of slice 3; the scratch copies are only for this plan. It also takes the two items that
need the branch's Rails env: `validator_info_lines.txt` and the V6 clip count.

Scenario facts at 463ec573d9:
- `startRoom` lodge_quay (erb:112); `gameClock` Fri 21:30, rate 1 (erb:3355); attacks on.
- **22 NPCs, 7 with needs** (Gwen, Menon, Oduya, Wrona, Quayle, Hargreaves, Siobhan), all leashed inside the foyer, hall,
  library, bar, terrace and office (sim output, last line). No leash names a T1 room. 0 chatter pools, 0 exchanges.
- No `npcThoughts` key, so action icons and picture chat are **on** (the lodge is not m01-m10, skill rule 10).
  `showPressingNeeds` is **off** (absent; `npc-action-icons.js:373` reads `=== true`; schema:244). §6.2 says what the
  player can and cannot see.
- No `officePresets`. The start inventory holds a lockpick, two keyloggers (`lodge_keylogger_a`/`_b`, erb:163-176) and the
  capture tablet. Both keyloggers have case jobs: Menon's AV dock (erb:1273, `requiresItemCondition` erb:1292) and
  Siobhan's dock (erb:2640, erb:2659). T1 adds no third dock.
- `ValidateOfficeLife.check` runs V2, V4 and V5 only for campaign missions (`scripts/validate_office_life.rb:107-111`).
  This plan applies those rules by hand (§1.3, §16.1 item 5).

**After T1: 27 NPCs, 12 with needs**, and action icons on for all 12.

---

## 1. Cast audit (Stage 1)

### 1.1 Existing NPCs (none moves; none gains a needs-layer key; no line changes)

| NPC | erb | Class (skill) | D78 class | T1 change |
|---|---|---|---|---|
| `ded_l_handler` | 213 | phone | never | none |
| `ded_l_secretary_line` | 325 | phone | never | none |
| `ded_l_netmender` | 338 | optional flavour, no needs, `koImmune` (:348) | pinned | none |
| `ded_l_steward` Gwen | 425 | key source (cloakroom keys), needs tea, foyer/hall/bar | holding | none |
| `ded_l_menon` | 983 | suspect, carry needs, keylogger target (AV dock :1273) | suspect | none (his quest data is PQ-D0's) |
| `ded_l_barman` Kwame | 1405 | witness, fixed home, `koImmune` (:1415) | witness | none |
| `ded_l_oduya` | 1485 | suspect, carry needs | suspect | none |
| `ded_l_wrona` | 1617 | suspect, carry needs | suspect | none |
| `ded_l_quayle` | 2055 | suspect, carry needs | suspect | none |
| `ded_l_hargreaves` | 2170 | suspect, carry needs | suspect | none |
| `ded_l_secretary` Siobhan | 2503 | card and workstation holder (PC :2616, dock :2640), `koImmune` (:2513) | holding | **none in T1**. The archive key's give is PQ's, in T3 (§11) |
| doormen, figures, backfire, five manifest stages | 3168-3267 | hostile or cutscene | never | none |

**Story-safe movement: none free.** The five suspects are pinned by D78 (in a whodunnit, movement reads as a tell), Gwen and
Siobhan hold a key or a workstation, Kwame is a witness, and the rest are phone, flavour or finale NPCs. T1 moves no
existing NPC. Their needs and leashes are untouched, so the carry timings do not change; only the library's new west door
lane is re-proved (§3.1).

### 1.2 New NPCs (D53: the Cyber Aware course cast, seated frames, varied age and background)

Each atlas was checked in `public/break_escape/assets/characters/<key>.json`: all five have the eight `sit_*` frames; all but
`camila_ospina` have `pose_drink_*`, `pose_use_*` and `pose_phone_*`. No m01-m10, sis or eh_* scenario uses any of the five
sheets.

**Ids follow `LODGE_VOICE_CAST.md:56-60`**, so the voice cast, PQ and the build share one name per person. No code at
463ec573d9 names any of them (`git grep` outside planning_notes is empty).

| Role and id | Sprite (D53 character) | Course bio (awareness `VOICE_CAST.md`) | Lodge voice (`LODGE_VOICE_CAST.md:56-60`) |
|---|---|---|---|
| membership clerk `ded_l_clerk` | `yasmin_chaudhry` | finance controller, 40s, British Pakistani (:112) | Kore, Glasgow |
| treasurer `ded_l_treasurer` | `nilesh_solanki` | IT service desk analyst, **30s**, Gujarati-British (:87) | Sadaltager, Manchester, "**in his sixties**" |
| IT volunteer `ded_l_it_volunteer` | `jun_watanabe` | HR assistant, early 20s, Japanese-British (:91) | Zubenelgenubi, Geordie, early twenties |
| AV technician **`ded_l_av_tech`** | `ama_owusu` | the IT provider's security lead, 40s, Ghanaian British (:116) | Laomedeia, Bristol, 40s |
| caterer `ded_l_caterer` | `camila_ospina` | ca12 kit character, no voice entry | Pulcherrima, Colombian-born, 30s |

- **The technician's id is `ded_l_av_tech`.** PQ rev 4 §5.7 follows whatever T1 builds; this is it.
- **Voices are a stated D53 deviation.** D53 keeps a course character's voice. The course voices are Nilesh Iapetus, Jun Puck,
  Yasmin Laomedeia and Ama Autonoe (awareness `VOICE_CAST.md:87`, `:91`, `:112`, `:116`). In the lodge, Iapetus is the robed
  figures' voice (a false tell on a staffer), Puck is Menon's and Autonoe is Oduya's, so three of the four would clash with a
  suspect or a cultist. The lodge voice cast's picks stand for all five; owner question 1 states this.
- **The age clash.** The treasurer's lodge voice is in his sixties; the `nilesh_solanki` atlas is a man in his 30s. Owner
  question 1 offers (a) a 30s treasurer, or (b) re-pairing the roles by D53's "kind of job". This plan is written by role,
  so either answer changes only the sprite, name, voice and `creds.username` columns.
- **Ama Owusu stays a security lead.** In the course and in `demo_ops_terminal` she is the one who reports rogue kit. In the
  lodge she runs the AV and CCTV for the hire firm, and she **flags** the drop box rather than blessing it: "If I find that on
  my rack, it's going in my report." She does not stop the player (the ops engine has no NPC reaction, redress §3.2), and
  after the ops step she writes the factory sign-in up as a finding (§10.2). The lesson stays the course's lesson: an unknown
  box on a port is worth reporting.
- **Usernames follow the character** (D53 keeps names): the IT account is `j.watanabe` under Q1(a), `n.solanki` under Q1(b).
  This plan writes `<it_user>` where it matters.
- **Poses.** `camila_ospina` has no pose frames: `"poses": false` on the caterer (owner question 2).
- **All five `koImmune: true`**, as Gwen, Kwame and Siobhan. Punches pass over a koImmune NPC and never turn it hostile; it
  can be neither damaged nor knocked out, so it drops nothing (`npc-hostile.js:321-336`). That settles "if attacked mid-walk"
  for every new NPC, and it is the KO-proofing PQ §5.3 asks of the loft key's holder.

### 1.3 Classes of the new NPCs

| NPC | Class | Why |
|---|---|---|
| clerk | ambient | owner of a readable workstation (W1). **Holds no key** (PQ §5.7 P5) |
| treasurer | ambient | owner of a password PC and a blotter (W2) |
| IT volunteer | ambient; **account holder** | the booking server's session account (§10) |
| AV technician | ambient now; **key holder from T2** | gives `lodge_loft_key` behind `{ "ops": ... }` when the organ loft lands (§11) |
| caterer | ambient | the kitchen's flavour |

A key holder would raise V2 in a campaign mission if its needs left its room (`key_source?`, `validate_office_life.rb:230-235`;
`check_story_npcs_leave`, `:449-470`). The lodge is not checked for V2, but the rule exists so a player can find the giver,
so the technician keeps **every need target in the AV room** from T1 on, and her routine does not change when the give lands
in T2. The clerk also keeps her needs in her own room, for a different reason (§5).

### 1.4 Beats keyed on position or presence

- `npc_caught_at_post:<id>` barks and the `lodge_away_<id>` trigger trio (the lodge's own pattern, e.g.
  `t_lodge_away_ded_l_oduya`, erb:5788-5800; globals declared erb:5398-5402): the treasurer uses the same trio (§6).
- Nothing in the finale reads the new rooms. The fed cutscene, its timers (erb:6885-6887) and `lodge_gone_below` (declared
  erb:5254, set erb:4671) are covered in §12.
- No LOS, `challengeOnSight`, patrol or `initiallyHidden` NPC is in or next to the new rooms.

### 1.5 Schedules

One evening, no act turn inside the house: Members' Night runs from the briefing to the case close, then the player goes
below (`lodge_gone_below`, set in the debrief's `onClose` list, erb:4671). Office life runs from each room's first load until
then, and stops (§12). No night hides.

---

## 2. People table (Stage 2)

Draft numbers, in needs-clock minutes, `jitterPct` 20 on every need. The real-time ratio, every trip time and every lock
threshold are **measured in slices 3 and 4** (recipes 3 and 10) and written back here before the build review.

| NPC | Post (`needsHome`) | Leash (`needsRooms`) | Needs (decay/min, urgentAt, initial) at | Groups | Habits | Protected beats | If attacked |
|---|---|---|---|---|---|---|---|
| clerk | `lodge_clerk_pc` (seated) | secretariat | tea (5, 40, 95) at `lodge_sec_kettle` | `sec_staff` | screen: no object `lockChance`; `lockIfAwayOverSeconds` 3 s above her longest measured trip (draft 60), so every trip leaves the screen open; `habits.print` for the errand (§7 L2) | none | koImmune: nothing happens |
| treasurer | `lodge_treasurer_desk` (seated) | secretariat, kitchen | caffeine (6, 40, 90) at `lodge_kitchen_urn`; hunger (2, 30, 80) at `lodge_kitchen_trays` | `sec_staff` | none (his PC is a plain password lock, not a workstation) | none | as above |
| IT volunteer | `lodge_it_pc` (seated) | secretariat, kitchen | caffeine (6, 40, 85) urn; hunger (2, 30, 75) trays | `sec_staff` | PC `lockChance: 0` (never locks) | none | as above |
| AV technician | `lodge_av_desk` (seated) | AV room | tea (4, 40, 90) at `lodge_av_flask` | none | none | the loft-key give (T2, in her room) | as above |
| caterer | `lodge_kitchen_counter` (standing; the counter has no affordance) | kitchen | restock (5, 40, 85) at `lodge_kitchen_trays`; tea (4, 40, 80) at `lodge_kitchen_kettle` | `sec_staff` | none | none | as above |

- Every needs NPC has a post and a leash inside the T1 rooms. No T1 room is `needsPrivateTo` anyone; no existing leash reaches
  them.
- Object `lockChance` wins over the person's habit (`decideLocked`, `workstation-state.js:156`): the IT PC carries
  `lockChance: 0`; the clerk's PC carries none, so her threshold decides.
- **The caterer's post is a plain standing spot.** The counter satisfies nothing, carries no `useSeconds` and no `offWhen`.
  Her two needs take her two tiles to the trays and to the kettle and back, so she moves, and the trays are where she meets a
  hungry colleague (§8.1). Need names are free text matched against `affordance.satisfies` (schema, `npc.needs`).
- No beat gate, no `<npc>_beat` global, no `patrolOverride`. The only `offWhen` is the shutdown below (§12), and never on a
  sign-in PC.
- `sec_staff` lets every pair chat. Nobody here distrusts anybody; the treasurer's wariness is of the player.

---

## 3. Rooms, affordances and machines

### 3.1 The rooms (grey box first; sheet family **public**, plain-office variant, redress §6.2)

| Room | Size | Doors | Lighting (slice 6) | Loads when |
|---|---|---|---|---|
| `lodge_secretariat` | 20x10 | E to the library (the library gains `west`; today it has only `east`, erb:2050), N to the AV room (E half), S to the kitchen (W half); the records room's N door (W half) comes in T3 | lit, lower ambient than LtH; desk lamps | the library's west door opens |
| `lodge_av_room` | 10x10 | S to the secretariat; open | dim; the CCTV wall and the rack LEDs as light sources | its door opens |
| `lodge_kitchen` | 10x10 | N to the secretariat; open | lit, a warm strip over the counter | its door opens |

- Builders in `scripts/room_gen/lodge_rooms.py` beside `room_lodge_office`, the plain-office sheet in
  `scripts/room_gen/make_lodge_tileset.py`, registration and `as-type` slots as the redress's §10 lessons say.
- **Layout risk.** The secretariat is the first 20-wide room with two north neighbours (the AV room now, the records room in
  T3). Slice 3 checks, with `calculateRoomPositions`, `check_door_alignment.py` and `predict_door_sides.py` on a connection
  stub with the T3 records room, whether adding the second north neighbour moves the AV room. If it would, T1 declares the
  north side as the two-entry list from the start, with a records stub.
- The library's new west door: its lane two tiles in is re-proved, and so are Quayle's and Hargreaves's carry walks past it.
- **Desk order in the secretariat** (east to west): the clerk at the library end, so she is the first person the player
  meets; the treasurer and the IT volunteer in the middle; the kettle and the printer at the **far west** end, so every
  clerk trip crosses the room and back.

### 3.2 Objects (hand-written affordances; no `officePresets`)

`officePresets: true` is scenario-wide and would hand presets to every object in all 21 rooms, changing the suspects' carry
and needs targets. So, as the lodge already does (`lodge_bar_kettle`, erb:1792), every T1 machine has its own `affordance`,
and V1 must show only the five new NPCs changed.

**Secretariat**
- `lodge_clerk_pc`: a readable workstation (mapping-patterns §2), owner clerk, `seat`. Text gate in order: locked; away and
  open (W1's text, §6); attended ("She angles the screen away. Renewals, renewals, renewals.").
- `lodge_treasurer_desk`: his seated post (`affordance: { seat: true }`, satisfies nothing).
- `lodge_treasurer_pc`: `type: "pc"`, `lockType: "password"`, `requires` the treasurer's password (§3.3); contents: the dues
  ledger, `lodge_treasurer_ledger` (`type: "notes"`, takeable; text in §6 W2). **Not a workstation and not a dock.**
- `lodge_treasurer_blotter` (`notes`, not takeable): `textVariants` on `lodge_away_ded_l_treasurer` (§6 W2).
- `lodge_it_pc`: a readable workstation, owner IT volunteer, `lockChance: 0`, `seat` (W3's text).
- `lodge_sec_kettle` (`kettle`, far west counter): `satisfies: ["tea"]`, capacity 1, `useSeconds` 20, `pose: "drink"`.
  Tea only, so the treasurer and IT volunteer (caffeine) never use it.
- `lodge_sec_printer` (`printer`, far west, beside the kettle): the clerk's errand producer (§7 L2). `satisfies` nothing, so
  no need draws anyone to it.
- `lodge_sec_printout`: the printer's output slot, `outputOf: "lodge_sec_printer"` (schema:7251; m06's `floor_copier` and
  its slot, m06 erb:2146, :2227), `takeable: false` (read in place), its `revealOnGlobal` engine-owned. Text: "Renewal
  reminders, batch three. Forty-one letters, all the same." No secret, no name from the case.
- Dressing, no affordance: pigeonholes, a wall planner ("Members' Night: hall 19:00. Sea Cadets Sat."), a network cabinet
  ("patched through to the AV room rack"), filing cabinets. No secret on any of them.

**AV room**
- `lodge_av_desk` (the CCTV desk, the technician's seated post) and `lodge_cctv_wall` (a readable monitor wall, readable at
  any time; lore only, §8.3).
- `lodge_av_flask` (`officeType: "kettle"`, a flask on the shelf): `satisfies: ["tea"]`, capacity 1, `useSeconds` 15.
- `lodge_av_spares` (an unlocked container on the bench): the network drop box and the technique card (§10.2).
- `lodge_av_jack`: the rack's spare port, `networkJack: true`, **`"network": "lodge_office_net"`** (a jack whose network is
  unknown is refused: `NetworkAccess#find_jack`, `lib/break_escape/network_access.rb:105-113`; `network_of` falls back to the
  room's `network`, `network_model.rb:40-43`, and the AV room declares none), `affordance: false`, and the demo jack's
  `linkName` ("Drop box: AV rack"), `jackConfirm` ("Plug the drop box into the AV rack's spare port?"), `plantedSprite`
  (`pi_cluster1`) and `requiresItemHint` ("A live port on the AV rack. You need the drop box in hand to plug it in."), as in
  `scenarios/demo_ops_terminal/scenario.json.erb:303-311`.
- `lodge_booking_srv` (the headless sign-in object in the rack, §10.1). No `offWhen`, ever.

**Kitchen**
- `lodge_kitchen_urn`: `satisfies: ["caffeine"]`, **capacity 2**, `chatter: "urn"`, `overhearRadius` 360, `useSeconds` the
  partner's measured walk plus 20 s (draft 40; the coupled-pair rule, `docs/achitechture/NPC_NEEDS_SYSTEM.md:583-587`).
- `lodge_kitchen_trays`: `satisfies: ["hunger", "restock"]`, **capacity 2**, `chatter: "greet"`, `useSeconds` 25. The
  caterer restocks here and the desk staff eat here, so a greet chat has two real users.
- `lodge_kitchen_kettle`: `satisfies: ["tea"]`, capacity 1 (the caterer's).
- `lodge_kitchen_counter`: the caterer's post. No affordance, no `offWhen`.
- Fridge, sink: decor.

**Base type names.** Each machine is declared with its base type name (`kettle`, not `kettle1`) or an explicit `position`,
and loaded twice to see one of each (gotchas, "Base type names"). The lodge places by `position` or `as-type:` (redress §10),
so most T1 objects take an explicit position from the builder's `_slot()` lines.

### 3.3 Hard-rule secrets (every PIN, password, key, card and code in or near T1)

| Secret | Where written | Note |
|---|---|---|
| the treasurer's PC password (chosen at build: two ordinary words, nothing drawn from "21:13" or any case date) | `lodge_treasurer_blotter`, away variant only; the PC's `requires` | guards only the dues ledger (a repeat of an opening cell and a pointer), so a freely given code here opens nothing new; never in a pool line (V11) |
| the booking server's factory sign-in | **nowhere as text**; the technique card does the work | the IT to-do says the sign-in is unchanged, never what it is |
| `lodge_loft_key` | the technician's `itemsHeld` **from T2**, gated by E-GH `{ ops }` (§11) | not in T1 data at all |
| existing: Siobhan's `harbourlight`, Menon's `Brinesong`, the suspects' passwords, the PINs 3917, 0906 and 1403, the cloak, office, sea and rite locks | unchanged | no T1 text repeats any of them |

Office-life printouts and pool lines carry none of these, nor any item type a lock or ink check reads.

---

## 4. Story-safe movement

None free (§1.1). T1 moves no existing NPC.

---

## 5. Needs and routines

- **Found at post first.** High `initial` and slow decay keep everyone at post when the player first opens a room. Rooms load
  on their door and their NPCs register then (`npc-lazy-loader.js:96-105`), so the first natural trips come some minutes
  later; the measured ratio turns the draft numbers into seconds in slice 3.
- **The kitchen must be loaded** before caffeine or hunger can find the urn or the trays (gotchas, "Only loaded rooms exist").
  The treasurer's mapped break is keyed on the player walking back from the kitchen (§7 L3), which guarantees it. Before the
  kitchen loads, a desk worker's urgent caffeine parks with `no_source` and he stays seated: harmless.
- **The clerk and the technician never leave their rooms.** The technician because she becomes a key holder in T2 (§1.3).
  The clerk because her levers must work the first time the player meets her, whatever is loaded: her kettle and her printer
  are in the secretariat, so L1 and L2 never depend on the kitchen or the AV room having been opened.
- **One-way coupling only** (gotchas, "Coupling both ways"): the treasurer starting the urn brings the IT volunteer, never
  the reverse.
- **Reload** resets levels to `initial` and everyone to post. Nothing here needs to survive a reload except the scalar
  globals in §13.

---

## 6. Security windows (each measured; each opens optional content only)

### 6.1 The rule

A window runs from `npc_left_post:<id>` until the owner is back at post, when the workstation answers `attended`
(`workstation-state.js:688-715`). **The window ends when the owner sits down again.** If the player is within 1.5 tiles of the
post, or has a minigame open on it, while the owner walks back, `npc_caught_at_post:<id>` fires once per return
(`_checkCaught`, `npc-needs.js:3753`; `CAUGHT_RADIUS` 48 px, `:81`) and plays the owner's bark. The event only emits; nothing
closes an open screen, so the bark is the player's warning to step away. Staff do not react to the player at someone else's
desk (no witness feature; redress Q5(a)).

### 6.2 How the player sees a window coming

What is on in the lodge, and what is not:
- **Off: pressing-need bubbles.** `showPressingNeeds` is absent, so off. It would not help anyway: the bubble shows a need
  only while the NPC is *not yet acting* on it (schema:244), and a newly urgent need is acted on at the next select
  (`npc-needs.js:1728-1732`, `selectRetryAt = 0`), so there is no lead time to show. Turning it on is scenario-wide and would
  put bubbles over the five suspects, a behavioural tell D78 rules out. **T1 does not use it.**
- **On: the wind-up and the action icon.** When a staffer stands, the action icon for the trip (a cup, a printer) shows over
  the head and pulses through the wind-up (`npc_action_windup`, `npc-needs.js:3576-3581`, default 700 ms), then stays over the
  head for the whole trip (`npc-action-icons.js:576-660`). This is the lodge default; T1 adds nothing to get it.
- **New: a leaving bark per trip** (§8.3), on `npc_left_post:<id>` with a `condition` on `data.targetId` (the payload carries
  `need` and `targetId`, `npc-needs.js:3655-3658`): "Kettle. Back in a tick." It is heard through the door at 40%, so a player
  in the library or the next room learns the window has opened.

So the windows read from a voice, an icon and movement, and the player can also **make** each window with a lever (§7). Cost:
four bark lines (voiced) and no engine change. A per-NPC pressing bubble was considered and is not recommended (owner
question 6 has its cost).

### 6.3 The three windows

| Window | Opens on | Yields | Ends | Levers |
|---|---|---|---|---|
| **W1 the clerk's screen** (`lodge_clerk_pc`) | every tea trip and the errand: her threshold is above both trips' expected away time, so `decideLocked` leaves the screen open | (a) the forum display-names list for renewals, which states two opening cells plainly (below); (b) a margin note, a pointer: "Cloakroom keys: Gwen. Members' coats only." | she sits down again | L1, L2, L4 |
| **W2 the treasurer's desk** | his kitchen trip | (a) the blotter's away text, which carries his PC password; (b) the PC opens to the dues ledger, which states one opening cell plainly and points at the network kit (below) | he sits down again (the blotter's variant ends with his away global) | L3, L4 |
| **W3 the IT volunteer's screen** (`lodge_it_pc`, never locks) | his kitchen trip (coupled to the treasurer's) | his to-do list: "1. Change the booking box's factory sign-in. Sticker's still on it." A pointer to the ops step; **grants nothing** | he sits down again | L3, L4 |

**W1's text and grant.** The away-and-open variant reads: "Forum display names, for the renewals mail-out. Prof. H. Quayle:
posts as 'Prof. H. Quayle'. Mei Lin Hargreaves: posts as 'Mei Lin Hargreaves'. G. Pryce: 'Gwen at the hatch'. S. Doyle:
'Secretary'." A top-level trigger **`t_lodge_28`**, `on: "workstation_accessed:lodge_clerk_pc"`, `once: true`, grants
`lodge_quayle_online` (erb:3805, "Prof. Quayle's forum posts all carry her own name ... Never a handle.") and
`lodge_hargreaves_online` (erb:4169, "... posts on the forum under her own name."). `workstation_accessed` fires only when the
owner is away and the screen open (`workstation-state.js:700-715`), never while she sits there. Each cell gains the route
`{ "via": "trigger", "id": "t_lodge_28", "place": "the forum display names on the clerk's screen", "room": "lodge_secretariat" }`.
Both cells are in PQ's opening already (the catalogue PC's forum posts), so this is a true repeat. The list names no handle
shared by two people and leaves the DeepOne handle out.

**W2's text and grant.** Blotter, away variant: "Tucked under the blotter's corner, a slip: 'ledger: <two words>'." Attended
variant: "His elbow is planted on it." The ledger (`lodge_treasurer_ledger`, inside the PC) reads:
"Dues and costs, Members' Night.
- Members' forum hosting (R. Menon's plan): Oduya Books pays half. Her sale notices go up as DeepOne, on Ravi's login.
- AV spares (drop box, patch leads): in the spares box in the AV room. Ask J. before you plug anything in.
- Urn hire, the Anchor: paid. Sea Cadets' deposit: owed."
A top-level trigger **`t_lodge_29`**, `on: "item_picked_up:notes"`, `where: { "itemId": "lodge_treasurer_ledger" }`,
`once: true` (the shape of `t_lodge_07`, erb:5762), grants **`lodge_oduya_online` only** (erb:3986, "Delphine Oduya posts her
sale notices as DeepOne, on a login Ravi lent her."), with the route `{ "via": "trigger", "id": "t_lodge_29", "place": "the
treasurer's dues ledger", "room": "lodge_secretariat" }`. The ledger states that fact in so many words. It grants **no**
`lodge_forum_host` fact and never says "renews" or "Friday": that fact primes Menon's lure (`provides` the distinctive value
`lodge_forum_hosting`, erb:4233-4245), and arming a lure belongs to the lure port, not to office life. The line "R. Menon's
plan" says whose account it is, not that he posts on it, so it states no Menon cell.

**What each window pays.** W1: two repeats and a pointer to the cloakroom (Gwen's keys; Wrona's quest room from PQ-D0; it
holds no cell). W2: one repeat and a pointer to the network kit. W3: a pointer to the weakness. W2 and W3 open together
(L3), so a player who works both learns the whole ops chain: where the kit is and what is wrong with the box. Tranche
additions, each landing with the door or give it points at (a pointer to a room that does not exist yet would be a red
herring): T2 adds "2. Chase the organ loft key. Went out with the AV kit." to W3's to-do; T3 adds "Archive sign-outs: on
S. Doyle's PC." to W1's margin.

**Fair exposure.** T1's cell routes repeat three opening cells, one per window owner's desk: Quayle and Hargreaves (W1: one
cultist, one innocent), Oduya (W2). No route reaches Menon or Wrona, and no new cell exists. The sim (§19) shows the decided
set, DL-Q3, DL-Q4R and DL-Q5 identical with and without T1.

**The treasurer's away global.** As the lodge does for the suspects (erb:5788-5800), three top-level triggers
(`t_lodge_away_ded_l_treasurer`, `_back`, `_caught`) set `lodge_away_ded_l_treasurer` on `npc_left_post`, and clear it on
`npc_returned_post` and on `npc_caught_at_post`. The clerk and the IT volunteer need none: their windows read the engine's
workstation state.

**The treasurer's PC after he is back.** A player who read the slip can type the password later, even with him seated. That
is accepted: the PC holds a repeat and a pointer, and the bark covers being caught walking back. W2's tension is reading the
slip, which is only there while he is away.

**Measurement per window** (slice 4; recipe 3; five tries each at walking pace): `expectedAwayMs` from the `npc_left_post`
payload, the real time away, the time from leave to seated, whether the leaving bark plays, and whether the caught bark fires
when the player stays at the desk. The clerk's threshold is set 3 s above her longest expected trip. The kitchen pair's
walk-home stall (gotchas, "Pair walk-home stall") is recorded, not tuned.

---

## 7. Player levers

| Lever | Mapping (appended last on its NPC) | Opens | Notes |
|---|---|---|---|
| **L1 talk to the clerk** | `conversation_closed:ded_l_clerk`, `delayMs` 2000, `cooldown` 150000, `condition: "!globalVars.lodge_gone_below"`, `needs: { set: { tea: 20 } }` | W1 (her tea trip, ~20 s use plus the walk) | m03's shape (mapping-patterns §4). Setting the level below `urgentAt` makes the next decay tick emit `npc_need_urgent` and select (`npc-needs.js:1243-1256`, `:1728-1732`). Her trip is in the same room: she can turn round |
| **L2 the errand** | the clerk's ink sets `lodge_clerk_errand` on the pretext choice; on the clerk: `global_variable_changed:lodge_clerk_errand`, `condition: "value === true && !globalVars.lodge_gone_below"`, `onceOnly: true`, `delayMs` 1500, `needs: { print: { producer: "lodge_sec_printer", fetchAfterSeconds: [2, 4], forget: false } }` | W1 (her walk to the far printer and back) | below |
| **L3 the kitchen round** | on the treasurer: `room_entered:lodge_secretariat`, `condition: "data.previousRoom === 'lodge_kitchen' && !globalVars.lodge_gone_below"`, `delayMs` 2000, `cooldown` 150000, `needs: { set: { caffeine: 20 } }`; on the IT volunteer: `npc_use_started:lodge_kitchen_urn`, `condition: "data.npcId === 'ded_l_treasurer' && !globalVars.lodge_gone_below"`, `delayMs` 2000, `cooldown` 120000, `needs: { set: { caffeine: 20 } }` | W2 and W3 together | the kitchen is loaded by construction (the player has just left it). `npc_use_started` carries `npcId`; `room_entered` carries `previousRoom` (`core/rooms.js:3245-3253`) |
| **L4 natural rhythm** | none | all three | slower; read from the leaving bark, the action icon and movement (§6.2) |

**L2 is a real fetch.** The print command prints at once as the clerk, owned, into `lodge_sec_printout`
(`npc-needs.js:1226-1242`; `_revealOutput`, `:4279`). With `forget: false` the print is reserved with a due time inside
`fetchAfterSeconds` (`_reserve`, `:4377-4410`); when it is due she takes the fetch errand: walk to the printer, pick the slot
up, carry it back to her post (`_errandCandidate`, `:4423-4434`). An errand never enters `using`, so there is no dwell at the
printer (`:3735-3737`, `:3923-3924`): **the window is the two walks only**, from her desk at the library end to the far west
end and back. `_checkCaught` covers the walk back (`:3863-3865`). Nothing in it depends on another room being loaded.
- **What it is for:** a second, player-chosen way into W1, and the one place T1 teaches pretexting. It is not longer than the
  tea break; it is the player's own timing, once.
- **Measured floor (slice 4):** five tries; record `expectedAwayMs` and the real time away. **If the median real time away is
  under 8 s, L2 is cut** (the mapping, the ink choice and the global go; the printer and slot stay as dressing), not tuned.
  Expected from the layout: about 28 tiles of walking, which is above the floor at the measured walk speed, but the reading
  decides.
- `onceOnly`, because a global writer re-emits `global_variable_changed` even for an unchanged value
  (`ui/scenario-timer-dispatcher.js:358-376`); the condition also reads the value.
- **The pretext choice's text is social-engineering text and goes to opus48** (skill, Stage 2 "Security windows"). The honest
  ask fails politely; the plausible one ("Your print's come out in a heap down the far end") works once.

**L3 and the urn talk.** L3 sends the pair to the urn just after the player leaves the kitchen, so a player who works W2 and
W3 hears `ex_booking_box` only faintly through the door, and faint hearing sets no `heard_` (by design). That is a real
choice: stay in the kitchen and hear the pair talk about the booking box, or go back and work their desks. With the 150 s
cooldown the player can do both, one each round. Exchanges are otherwise met through the natural rhythm or by walking in.

---

## 8. Chatter, exchanges and barks

### 8.1 Where talk happens

| Object | Pair | Topic | Pool |
|---|---|---|---|
| `lodge_kitchen_urn` (cap 2) | treasurer and IT volunteer (L3); a lone user is silent | `urn` | scenario pool |
| `lodge_kitchen_trays` (cap 2) | the caterer (restock) and the treasurer or IT volunteer (hunger) | `greet` | scenario pool |
| `lodge_sec_kettle`, `lodge_av_flask`, `lodge_kitchen_kettle` (cap 1) | none | none | lone users say nothing |

`chatterCooldownMin` 2 on the three kitchen-goers. Pools take the object form `{ lines, overhearRadius: 360, requireGlobal:
{ "lodge_gone_below": false } }`; the global is declared `false` (erb:5254), so the strict `===` of `requiredGlobalsHold`
(`npc-needs.js:397`) opens them until the player goes below.

### 8.2 Exchanges (ink knots, heard once, each `heard_<knot>` declared `false`)

| Knot | Owner, with | Topic | Content (lore or pointer only) |
|---|---|---|---|
| `ex_booking_box` | treasurer, with the IT volunteer | `urn` | the booking box still has its sticker sign-in: a pointer to the ops step |
| `ex_hall_hire` | treasurer, with the caterer | `greet` | the Anchor wants paying before the buffet goes out: lore |
| `ex_fuse` | IT volunteer, with the caterer | `greet` | if the projector and the urn both go, the hall goes dark: lore, and a wink at the lighting |

Each first line stands alone (the player may walk in on it). None names a suspect, a time near 21:13, or a place where a cell
lives. Each carries `requireGlobal: { "lodge_gone_below": false }`.

### 8.3 Barks (each with a reason; every one gated on `!globalVars.lodge_gone_below`)

| Bark | Event and condition | Cooldown or once | Reason |
|---|---|---|---|
| clerk leaving | `npc_left_post:ded_l_clerk`, `data.targetId === 'lodge_sec_kettle'` | 60 s | the window cue (§6.2) |
| clerk leaving (errand) | `npc_left_post:ded_l_clerk`, `data.targetId !== 'lodge_sec_kettle'` | 60 s | as above; the errand's target is her post, so this is "not the kettle" |
| treasurer leaving | `npc_left_post:ded_l_treasurer`, `data.targetId === 'lodge_kitchen_urn'` | 60 s | as above |
| IT leaving | `npc_left_post:ded_l_it_volunteer`, `!globalVars.lodge_away_ded_l_treasurer` | 60 s | as above, only when he goes alone (the pair's first bark covers both) |
| clerk owner-return | `npc_caught_at_post:ded_l_clerk` | 30 s | the caught warning (redress Q5(a)) |
| treasurer owner-return | `npc_caught_at_post:ded_l_treasurer` | 30 s | as above |
| IT owner-return | `npc_caught_at_post:ded_l_it_volunteer` | 30 s | as above |
| caterer welcome | `room_entered:lodge_kitchen`, `onceOnly` | once | the kitchen's first beat; a pool cannot play to a lone NPC. Slice 5 checks it plays on the first entry (the room's NPCs register as it loads); if not, `delayMs` 500 |

Every bark's `condition` includes `!globalVars.lodge_gone_below`, so no back-office speech can take the speech lock after the
player goes below (§12).

**The CCTV wall** (`lodge_cctv_wall`) is readable text, not speech, and **lore only**: "Terrace camera, 21:13: fog. Nothing
but fog. Sea-steps door, 21:22: a hooded figure, back to the camera, going down." It grants nothing and names no one. Its
`observations` say the terrace camera "fogs up every Members' Night". The technician's ink offers to show it ("Want to see
the one thing my cameras caught tonight?").

### 8.4 Draft sample lines (for `DIALOGUE_SAMPLE.md`; opus55 writes the final text, the owner approves it before slice 5)

Pool lines are one line each, at most 40 characters, and name no back-office character, so owner question 1 does not touch
them.
- `urn`: "Urn's been on since six. You can tell." / "Forty mugs signed out. Forty." / "Fog's in. Can't see the quay
  lamps." / "Renewals are up. It's the raffle." / "Don't let Gwen see you with two cups." / "Was that the bell? No. Wind."
- `greet`: "Sausage roll? Last of the batch." / "Mind the urn, love. It spits." / "Plates back on the side, ta." / "Hot
  ones left, cold ones right."
- Leaving barks: clerk "Kettle. Back in a tick." / clerk (errand) "Printer's done. One sec." / treasurer "Urn. Anyone? No?
  Fine." / IT "Brew run."
- Owner-return barks: clerk "Those are members' records. Step away." / treasurer "The ledgers aren't for browsing, thanks." /
  IT "Oh! That's my desk. All right there?" / caterer welcome "Staff only in here, but grab a cup."
- `ex_booking_box`: Treasurer: "Did you ever change that booking box's sign-in?" IT: "It's on the list. The sticker's still
  on it." Treasurer: "So anyone with a cable is the booking secretary." IT: "Nobody here knows what a cable is."
- Technician, on the drop box: "That's Jun's box of tricks. If I find it on my rack, it's going in my report." After the ops
  step: "Factory sign-in. Still. That's going in my report too."

No line repeats a bark or an ink opener (V7) or names a credential (V11), and no pool is a V12 window pool.

### 8.5 Line budget (V6 gives the real count)

About 10 pool lines, 3 exchanges of about 4 lines, 8 barks, and five new inks (clerk, treasurer, IT volunteer, technician,
caterer; about 12-18 voiced lines each): **about 100-115 clips**. The voicing yes states V6's number with the barks (gotchas,
"Voicing"). No existing line changes.

---

## 9. Poses, lighting, doors and hearing

- Seats: the clerk, treasurer, IT volunteer and technician sit at their posts (`affordance.seat` on the post object; all four
  atlases have `sit_*`). The caterer stands. A seated sprite draws about 20 px above its feet (gotchas): measure against the
  seated sprite.
- Poses: kettles, flask and urn `pose: "drink"`; PCs `use`; the caterer `poses: false` (owner question 2).
- Lighting with `mission-room-lighting` in slice 6, darker than LtH (redress §6.3): the secretariat and the kitchen lit, the
  AV room dim with the CCTV wall as a source. No flicker (the redress keeps flicker to the vestry and the organ loft).
- Hearing: chatter carries at 40% through an open door. The leaving barks and the secretariat's talk, heard faintly from the
  library, are the hooks that draw a player west.
- No `roomTone` (the lodge has none) and no `chatBackground` (the lodge has none); room POV backgrounds are a later art item.

---

## 10. The booking server and the network kit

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
  "access": { "people": ["ded_l_it_volunteer"] },
  "observations": "The Society's booking box, in the rack. No screen or keyboard; it is managed over the network.",
  "services": [ { "name": "booking", "port": 8080, "product": "<fictional>", "version": "<build>",
    "weaknesses": [ { "id": "default_creds", "class": "default_creds", "severity": "high",
      "summary": "The admin page still takes the sign-in it shipped with.",
      "grants": { "session": { "account": "ded_l_it_volunteer", "access": "user" } } } ],
    "decoys": [ { "id": "public_calendar", "class": "misconfig", "severity": "low",
      "summary": "A calendar page answers without a sign-in.",
      "falseBecause": "The calendar is meant to be public. It shows dates, not names." } ] } ],
  "contents": [ /* bookings, sign-in log, key loans: §10.3 */ ] }

// on the IT volunteer
"creds": { "username": "<it_user>" }      // j.watanabe under Q1(a), n.solanki under Q1(b)
```

Why each piece is shaped so (checked at 463ec573d9):
- **A `type: "pc"` headless sign-in object, not a `hosts` entry.** A session grant needs a `pc` record and an account NPC at
  `user` or `admin` (`ops_grant_of`, `network_ops.rb:557`); otherwise `use_technique!` (`:522`) answers `no_grant`. The demo
  shows the shape (`demo_ops_terminal` erb:332-371). The PC must admit the account through its access list
  (`credential_model.rb:197-203`), hence `access.people`.
- **The account.** `ded_l_it_volunteer` is an account holder only with a non-empty `creds.username` (`game.rb:2664-2669`).
  No password: no PC should accept him. The foyer portal has its own access list (`lodge_portal_pc`, erb:612), which this
  account is not on.
- **The technique card.** `use_technique!` answers 404 without a held, unforged card whose authored definition has `type:
  "technique_card"` and a `technique_card` key naming a registry entry (`ops_card_technique`, `network_ops.rb:511`). The match
  reads `worksOn` from the **registry entry**, so `worksOn` goes on `techniques.default_signins`, never on the card (the
  demo: registry erb:46-57, card erb:421-424).
- **The finding id** is built as `<host>.<service>.<weakness>` (`lib/break_escape/network_model.rb:395-397`):
  **`lodge_booking_srv.booking.default_creds`**, the id PQ's `needsOps` names. `default_creds` is in the class enum
  (schema:6589) and avoids the words "decoy", "fake" and "real".
- **One card only.** The recorder and the print share hold decoys only, and the booking box has one decoy, so the sweep
  teaches "test before you trust" and nothing else needs a card.
- **No `offWhen` on the booking server**: on a sign-in host it would refuse the player too (skill, protection 3).
- `realism` catalog entries are optional and left out; if wanted later, their advisory text goes to opus48.

### 10.2 The kit, as the player meets it

1. The spares box `lodge_av_spares` (unlocked) holds the drop box and a folded card, "Default sign-ins". They are taken
   through the container screen (a takeable `pc` lying loose would open as a PC). The drop box is `type: "pc"`,
   `rogueDevice: true`, `sprite: "network_dropbox"` (the demo's, `demo_ops_terminal` erb:113-121); the card is
   `lodge_card_default_creds`, `type: "technique_card"`, `technique_card: "default_signins"`.
2. The technician flags it: asked about the spares box (a hub choice, always offered; no inventory check, since the lodge ink
   has none), she says the drop box is the IT volunteer's toy and that she would report it if she found it on her rack. She
   does not stop the player.
3. Plug it into `lodge_av_jack`: a foothold on `lodge_office_net`.
4. Sweep, scan the three hosts, check their services, confirm the findings: the booking box's `default_creds` confirms; the
   three decoys show their `falseBecause`.
5. Use the card on the confirmed finding: a session as the IT volunteer opens the booking box's desktop (§10.3), and the
   server writes the finding into `opsUsed` (`network_ops.rb:636-637`), the record PQ's `needsOps` reads.
6. The technician, asked again (`lodge_booking_signed_in`), logs it: "Factory sign-in. Still. That's going in my report too."

The whole chain is optional and needs no window: the technician sits beside it. Hints point at it from four sides: W2's
ledger (where the kit is), W3's to-do (what is wrong), `ex_booking_box`, and the technician's ink.

### 10.3 What the session shows (the contents of `lodge_booking_srv`)

- **Bookings**: "Fri: Members' Night (hall, bar, library). Sat: Sea Cadets (hall)." Lore.
- **Sign-in log**: the IT account's recent sign-ins. Its wording is PQ-T's (Menon's want, PQ §1.2-§1.3) and names no one.
  **PQ dependency, §18 row P3.**
- **Key loans**: lore rows only, and **no row that names Menon or says who holds spare keys**: "Hall projector remote: AV
  hire, 18:30. Returned." / "Urn extension lead: kitchen, 18:50. Returned." T2 adds the loft row with the loft door: "Organ
  loft key: A. Owusu (AV hire), 18:45. Not returned." It names the technician, who holds it, so it cannot read as "Menon
  holds keys".

### 10.4 What it earns

- **No board cell.** No route on any cell has `via: "ops"` (PQ rev 4 §1.3 and §5.7 P2).
- **One neutral intel fact**, new in T1: `lodge_ops_default_signin`, "The booking server's IT account still takes the
  sign-in it shipped with. Anyone could have used it." No `deduction` key; it names no one. It is Menon's quest `readyFact`
  (PQ §1.3): the hub line "I found out how they got in." shows once it is held.
- A client global `lodge_booking_signed_in`, read only by the technician's ink.
- The server-side record PQ's hand-over gate reads: `opsUsed` holding the finding, written only by `use_technique!`.

The trigger (the next free numbered id after `t_lodge_26`, erb:6374, and after W1's and W2's; build re-checks):
```jsonc
{ "id": "t_lodge_27", "on": "network_technique_used:lodge_booking_srv.booking.default_creds", "once": true,
  "actions": [ { "type": "grant_fact", "fact": "lodge_ops_default_signin" },
               { "type": "set_global", "key": "lodge_booking_signed_in", "value": true } ] }
```
The network view emits `network_technique_used:<findingId>` only after a successful answer
(`minigames/network-view/network-view-minigame.js:275-282`, `:1055-1074`). A plain (non-cell) client grant needs no claim:
DL30 checks only cells (`client_grants` keeps cells, `val:1147-1158`), and DL39 only flag-reward facts. A forged grant of the
neutral fact on the client shows one hub line and nothing more: the hand-over itself is refused by the server without
`opsUsed` (PQ §1.3, §8.2).

### 10.5 The client ops claim (OPS-C): deferred

With no ops cell route in the lodge, the client wiring that would send an `ops` claim has no user. The server side is in
place and tested (`ops` in `CLAIM_VIAS`, `dc:21`; `when 'ops' then technique_finding_used?`, `dc:1091`;
`test/models/break_escape/deduction_ops_claim_test.rb`). **Recommendation: defer OPS-C** until a scenario has a cell whose
fair route is an ops step, and build it then with that scenario as its test. Its design (the `claimFor` source, the
`grant_fact.ops` key, DL30's per-action read, `placeOps`) is kept in Appendix A so nothing is lost. Reasons: an engine path
with no user is untested in play and rots; its files (`deduction-runtime.js`, `deduction-strings.js`) are being edited by
the icon-board work now, so building it means sequencing two packets for no player value; and PQ's gate does not need it.
Owner question 5 offers the alternative (an engine-only packet with a test scenario).

---

## 11. The key hand-overs (E-GH, PQ's)

PQ rev 4 §5.3 owns the two warded keys. T1's part is small:

| Key | Holder | Server gate (E-GH) | Ink gate (display only) | Ships with | T1 does |
|---|---|---|---|---|---|
| `lodge_loft_key` | AV technician `ded_l_av_tech` | `giveRequires: { "ops": "lodge_booking_srv.booking.default_creds" }` | `lodge_booking_signed_in` | the organ loft, **T2** | builds her, `koImmune`, in-room needs, and a hub with an empty give slot; no `itemsHeld` |
| `lodge_archive_key` | **Siobhan** `ded_l_secretary` | `giveRequires: { "unlocked": "lodge_siobhan_pc" }` | `lodge_siobhan_pc_open` (PQ's trigger) | the records room, **T3** | **nothing**: Siobhan is an existing NPC and T1 changes none |

- **The clerk holds no key** and has no give slot. Her conversation is flavour plus the errand lever.
- E-GH has three forms, `{ ops }`, `{ serverGlobal }` and `{ unlocked }`, and **no `{ fact }`** (an npc-route cell is
  claimable once the NPC is met, `dc:1073`, `when 'npc'`, so a fact gate would mean only "met").
- **Each key give ships with its door** (PQ §5.6 adopts this): a key with no door is a red herring. If T1, T2 and T3 land in
  one train, the result is the same.
- The give is the ink tag `# give_item:key|<name>` (`minigames/helpers/chat-helpers.js:130-155`), a choice that shows only
  when the ink gate holds; a forged `/inventory` add before the server gate holds is a 422 (E-GH). E-GH also keeps a gated
  entry out of the KO drop; both holders are `koImmune` as well.

---

## 12. The fed timing and the finale

The fed timers are in place (erb:6885-6887): `lodge_fed_rise_t` (6 s), `lodge_fed_end_t` (45 s, cancelled by and
conditioned on `lodge_fed_chat_open`) and `lodge_fed_backstop_t` (cancelled by and conditioned on `lodge_lost`). T1 keeps
clear of them:
- **T1 adds no timer** and never writes `lodge_fed_below`, `lodge_fed_speaks`, `lodge_fed_chat_open`, `lodge_lost`, or any
  doom or tide global.
- **Office life stops below.** Every T1 pool and exchange carries `requireGlobal: { "lodge_gone_below": false }`; every
  mapped break **and every bark** carries `!globalVars.lodge_gone_below`; and the five machines the staff walk to
  (`lodge_sec_kettle`, `lodge_kitchen_urn`, `lodge_kitchen_trays`, `lodge_kitchen_kettle`, `lodge_av_flask`) take
  `offWhen: "lodge_gone_below"`, so the staff finish their use and sit (or stand) at their posts (`_isOff`,
  `npc-needs.js:941`; a walker turns back and goes home). No post object carries `offWhen` (the caterer's counter has no
  affordance), so every staffer can always settle at post. None of the five is a sign-in PC. The printer needs no
  `offWhen`: the errand runs only on its `onceOnly` mapping, which is gated too.
- **The re-emit lesson.** The dispatcher re-emits `global_variable_changed` for a value already set
  (`ui/scenario-timer-dispatcher.js:358-376`), and a timer that fails its condition is still marked fired (`:255-265`). T1's
  only mapping on a global change (L2) is `onceOnly`, and its condition reads the value.
- A fed run with every T1 room loaded is a live proof (§16.3 P7).

---

## 13. Sync budget (missions plan §7)

| Piece | T1 count | Cap | Note |
|---|---|---|---|
| workstation globals (`_owner_away`, `_screen_locked`, `_accessed`) | **2** new owned workstations, `lodge_clerk_pc` and `lodge_it_pc` (6 keys); the lodge total becomes 4 with `lodge_av_dock` and `lodge_siobhan_dock` | 8 (24 keys) | non-monotonic, engine-owned, one boolean per change |
| `heard_<knot>` | 3 | 8 | monotonic |
| `onUse` and workaround globals | 0 | 8 | |
| reveal and left-behind globals | 1: `lodge_sec_printout`'s engine-owned `revealOnGlobal` | 6 | a reload files every revealed slot (schema:7251) |
| new `onceOnly` mappings | 2: the errand, the caterer's welcome | 10 | grow-only `triggeredEvents` |
| other new globals | `lodge_away_ded_l_treasurer` (non-monotonic, like the lodge's existing away globals); `lodge_booking_signed_in`, `lodge_clerk_errand` (monotonic) | | one key each |
| whole-sent openings | one foothold (the drop box); **no new capture target** | 1 foothold; an approval item | the foothold record is the ops engine's own, bounded one |
| deduction | 3 new trigger routes on existing cells; `ded_pf:` keys for those cells already exist when claimed by another route: no growth | | |
| server only | `opsUsed` (at most 1 entry), `opsFindings` (at most 4: one weakness, three decoys), the IT session | | never synced from the client |

`lodge_away_ded_l_treasurer` is last-write-wins and non-monotonic; a stale write can only show the blotter's away text a
moment early or late, which is harmless (the password guards a repeat and a pointer).

---

## 14. Field names (all at `FormatUpgrade.current`; nothing inside an ERB loop or tag)

NPC: `needsHome`, `needsRooms`, `needs.<n>.{decayPerMin,urgentAt,initial,jitterPct}`, `habits.screen.lockIfAwayOverSeconds`,
`habits.print`, `needsCompany.groups`, `chatter`, `chatterCooldownMin`, `exchanges[{with,knot,topic,requireGlobal}]`, `poses`,
`koImmune`, `creds.username` (IT volunteer only). Object: `affordance.{satisfies,useSeconds,capacity,chatter,overhearRadius,
useFrom,seat}`, `offWhen` (object level), `workstation`, `owner`, `lockChance`, `lockType`, `requires`, `textVariants`,
`readable`, `readDisplay`, `addToNotes`, `outputOf`, `networkJack`, `network`, `linkName`, `jackConfirm`, `plantedSprite`,
`requiresItemHint`, `rogueDevice`, `technique_card`, `headless`, `host`, `access.people`,
`services[].weaknesses[].grants.session.{account,access}`, `decoys[].falseBecause`. Top level: `networks`, `hosts`,
`techniques.<k>.worksOn.class`, `triggers` (`t_lodge_27`, `_28`, `_29`, the treasurer's away trio), `globalVariables`.
eventMapping: `needs.{set,print}`, `bark`, `condition`, `cooldown`, `delayMs`, `onceOnly`. Routes: `via: "trigger"`, `id`,
`place`, `room`. **No `grant_fact.ops`, no `via: "ops"` route, no `captureProof`, no `itemsHeld` in T1.**

---

## 15. Costs, approvals and the cut order

One approval page (Copy picks box, saved inputs) after plan review round 5:
- **Rooms and NPCs**: three rooms and five staff, already approved by the redress; the page confirms the five with the cast
  picks (owner questions 1, 2, 3).
- **Art**: no new character and no PixelLab spend unless Q2(b) (pose frames for `camila_ospina`, one batch, priced with
  `pixellab_pipeline.py balance` first). Props reuse the office, kitchen and rack kits (redress §6.2).
- **Engine**: none in T1 (OPS-C deferred, Q5). E-GH is PQ-E's.
- **Whole-sent openings**: one foothold (§13).
- **Voicing**: V6's clip count with the barks, after `DIALOGUE_SAMPLE.md` has its yes. No release carries unvoiced lines.
- **The slice-3 perf gate** (§16.3 P0) runs before any of the ink, voice or art spend above.
- **Cut order if the perf reading fails**, re-measured after each step: (1) the caterer's needs (she stands at her counter;
  the greet pool and her two exchanges go); (2) the kitchen pair's coupling (L3 still sends the treasurer; W3 then opens only
  on the IT volunteer's natural rhythm); (3) the IT volunteer's needs (he stays seated; W3 goes and its to-do line moves into
  the technician's ink). W1, W2, the ops chain and the technician stay.

---

## 16. Tests and live proof

### 16.1 Static (after every slice; skill Stage 4)
1. `validate_scenario.rb`: 0 errors; every new warning listed by name and justified.
2. `--office-summary` diffed against the retaken `v1_summary_base.txt`: exactly five new lines; the 22 old lines identical.
3. `lock_key_diff.rb` against the retaken `baseline_locks.json`: **exactly two new lock rows**, `lodge_treasurer_pc`
   (password; from the blotter) and `lodge_booking_srv` (login, headless; by the technique session); no gate change, no
   other row. The key gives add their rows only in T2 and T3.
4. Positions (recipe 9) diffed against the retaken `positions_base.txt`: new rows only in the three new rooms; every old
   row unchanged.
5. **The hand checks the validator does not run here** (§0): no required task, objective, `concludeRequires`, lock or
   conclusion reads a T1 global or event (V5 by hand); no existing NPC gained a needs-layer key; no `patrolOverride`; no
   `offWhen` on a sign-in PC or a post object; no `npc_arrived` mapping on a needs NPC (V3 does run).
6. **Fairness, ops-aware** (DL8 and DL46 count no ops route open, `val:2655`, so they alone cannot see an ops grant):
   - the rendered erb has no route with `"via": "ops"` and no `grant_fact` with an `ops` key (a grep);
   - `t_lodge_27` grants only `lodge_ops_default_signin` (a fact with no `deduction` key);
   - `sim_t1r2.rb`, extended by the build to read T1's routes from the rendered erb (every route whose `room` is a T1 room)
     instead of the hand list, reproduces §19's numbers: the decided sets, DL-Q3 15 of 15, DL-Q4R 5 of 5, DL-Q5 5 of 5;
   - DL8's decided set and DL46's pick baseline are unchanged; when PQ-V's DL-Q3/DL-Q4R land, they run on T1's erb as
     errors.
7. `generate_rooms.py --check`, `check_room_walls.py`, `slot_audit.py --notes`, `check_door_alignment.py`,
   `predict_door_sides.py`: 0 problems; the library's west lane clear two tiles in.
8. `check_mapping_index_drift.rb`: no existing mapping moved (T1 appends only, on new NPCs and the top-level list).
9. Ink: compile, `dialoguelint.mjs`, inkcheck, loopcheck, `npc-dialog-review` on every new line; `tagdiff.mjs` shows no
   existing ink touched.

### 16.2 Unit and Rails (the lodge data)
- **JS harness**: load the lodge's `t_lodge_27`, `_28` and `_29` into `scenario-triggers.js`. Emit
  `network_technique_used:lodge_booking_srv.booking.default_creds`: the plain grant and the global, and no `claimCell` call;
  emit a decoy's id: nothing (this also pins that an event name with dots matches). Emit
  `workstation_accessed:lodge_clerk_pc`: two trigger claims with `{ via: 'trigger', id: 't_lodge_28' }`. Emit
  `item_picked_up:notes` with the ledger's id: one claim for `lodge_oduya_online` and no `lodge_forum_host` grant.
- **Rails** (under the tests lock, `bin/rails test`), on the rendered lodge: `ops_grant_of` admits `ded_l_it_volunteer` on
  `lodge_booking_srv` (a `user` session); `use_technique!` without the card answers 404; with it, `opsUsed` holds the booking
  finding and not a decoy's; a claim of `lodge_menon_have_1` with `via: 'ops'` is refused (no such route); the trigger claims
  of `t_lodge_28` and `t_lodge_29` are accepted for their declared cells and refused for any other cell.
- **Sim**: `lodge-tide-sim.test.mjs` numbers unchanged; `sim_t1r2.rb` as §16.1 item 6.

### 16.3 Live proofs (Haiku; a fresh game per check; a keyless server on its own port; throttled; skill Stage 5)
- **P0 perf gate, in slice 3** (before any ink, voice or art): the three rooms grey-boxed, the five staff with their needs and
  routines and no ink, every lodge room visited so all are loaded (rooms never unload), then 60 s standing in the
  secretariat with **12 needs NPCs ticking** (27 NPCs in all). Read `game.loop.delta` every frame and the long-task count,
  **unthrottled** for this reading only (no movement asserts in it), three runs, against a baseline taken the same way on the
  same host in the same hour on the T0 lodge (7 needs NPCs). Pass: the median and the p95 frame time each within 15% of the
  baseline, and no frame over 100 ms outside a room load. Fail: the §15 cut order, one step at a time, re-measured. The
  numbers go into §2 and the build log.
- **P1 posts and leashes**: open each room for the first time and find everyone at post; poll `__test.needs.state` for 10
  minutes with every room loaded: no T1 NPC outside its leash, no existing NPC inside a T1 room; both partners reach `using`
  at the urn and at the trays.
- **P2 windows, five tries each**: W1 by L1 and by L2, W2 and W3 by L3. Each: expected and real away times, screen state,
  the leaving bark heard (from the library for W1), the caught bark when the player stays at the desk, and `attended` once
  the owner is seated. **L2's median real time away is recorded against the 8 s floor** (§7). W2: the blotter's slip only
  while he is away; the PC opens with the slip's password; picking up the ledger claims `lodge_oduya_online` only.
- **P3 chatter**: walk into the kitchen during an L3 round and hear the urn pool and `ex_booking_box`; each exchange heard
  once, and not again after a reload; the greet pool at the trays with the caterer; nothing heard after going below.
- **P4 the ops chain**: ask the technician about the spares box (her flag line), take the drop box and card, plug in, sweep,
  scan, check, confirm (the true finding confirms; each decoy shows `falseBecause`), use the card: the session opens the
  booking desktop; the board gains **no** cell and the toast names no suspect; the neutral fact is in the notes; reload: still
  held; use again: no second grant, no error. A **walk-up click** on `lodge_booking_srv` in the rack shows its
  `observations` only (headless, schema:7079). A forged devtools claim of `lodge_menon_have_1` with `via: 'ops'` is refused.
- **P5 attack probe**: punch a seated, a walking and a door-crossing staffer: no damage, no hostility, no drop.
- **P6 reload**: inside a window (the owner is back at post after the reload and the window is shut) and outside one; the
  treasurer's away global agrees with where he stands; the printout slot is filed after a reload.
- **P7 finale**: a fed run (M = 5) and a normal run with every T1 room loaded: no back-office bark or chat after
  `lodge_gone_below`, every staffer settles at post (the caterer at her counter included), the fed chat plays whole, no LOST
  card replayed.
- **P8 regression**: the scripted lodge walkthrough from the quay with office life on (poll before interacting with any
  staffer the script talks to); `verify-run.rb` shows progress.
- **P9 perf, final**: the Stage 5 frame-time reading with lights and emitters on, 27 NPCs, **12 ticking needs**, every room
  visited; the same pass rule as P0, against P0's numbers.
- **P10 persona run** of 10-15 minutes: pulls each lever, tries each window, runs the ops chain, attacks one staffer, reloads
  once. A "stuck" next to a staffer is rechecked before it counts.
- The gives' proofs (a forged add is 422; the give works after the gate) are PQ's, run in each door's tranche.

---

## 17. Packets, routing and file ownership

| Packet | Model | Owns | Depends |
|---|---|---|---|
| T1-R rooms | Sonnet | `lodge_rooms.py`, `make_lodge_tileset.py`, registration, the erb's room shells and objects, renders; retakes the baseline into `scenarios/eh_lodge/office_life/` first | T0 |
| T1-OPS data | Sonnet | the erb's `networks`, `hosts`, `techniques`, the AV room's ops objects, `t_lodge_27`, the new fact `lodge_ops_default_signin`; the lodge Rails tests | T1-R |
| T1-N office life | Sonnet | the erb's five NPCs, needs, affordances, levers, the W1/W2 triggers and routes, the away trio, globals, pools and exchange declarations; **the slice-3 perf gate (P0)**, then slice 4 measurements | T1-OPS |
| T1-T text | opus55 (L2's pretext choice: **opus48**) | `SPOKEN_LINES.md`, `DIALOGUE_SAMPLE.md`, the five new inks | P0 passed; the owner's yes on the sample before slice 5 |
| T1-L light and dressing | Sonnet | the lighting and dressing cycles | T1-N |
| live proofs | Haiku | scratch logs only | each slice |
| reviews | opus55 (plan R2-R3, build R1); cheaper-tier deltas from R4, back to opus55 for access, secret or design deltas | review files | |

The erb has **one owner at a time** (T1-R, then T1-OPS, then T1-N, then the ink packet's tag wiring). T1 edits no engine
file, so it does not collide with the icon-board work in `deduction-runtime.js` or `deduction-strings.js`. A safeguard stop
on any sub-task is retried once on opus48 and logged. Each packet commits with explicit paths after `git diff --cached
--stat`; the handover rule (about 150k tokens or 80 tool calls) is in every brief. The plan goes through five review rounds,
arranged through the coordinator, before any build.

---

## 18. Personal Quests rev 4: what T1 uses, provides and leaves to PQ

PQ rev 4 (`b68b3c48e6`) is authoritative where the plans overlap. Its §5.7 rows, and what T1 rev 2 does with each:

| PQ §5.7 | PQ rev 4 says | T1 rev 2 |
|---|---|---|
| P2 | Menon's quest is information; `t_lodge_27` grants only `lodge_ops_default_signin`; no `ops` route on `lodge_menon_have_1` | done (§10.4). The "spare ring" row is gone too (§10.3) |
| P4 | E-GH forms `{ ops }`, `{ serverGlobal }`, `{ unlocked }`; no `{ fact }` | T1 writes no `giveRequires`; the loft key's `{ ops }` lands in T2 (§11) |
| P5 | the archive key is Siobhan's, `{ "unlocked": "lodge_siobhan_pc" }`; the clerk holds no key; her give slot and win text go | done: the clerk holds nothing (§1.3, §11). T1 does not touch Siobhan; her `itemsHeld`, ink and the `lodge_siobhan_pc_open` trigger are PQ's, with the records room (T3) |
| P6 | the reveal covers every cell of the asker | nothing to do: T1 adds no Menon cell or route |
| P8 | `pickable: false` stays; no clash with the needs layer's `pickable` (`npc-needs.js:5708`) | T1 uses neither. The one-line comment beside `npc-needs.js:5708` and its JS regression test are PQ-E's (PQ §5.1) |
| ids | the technician is `ded_l_av_tech`; the finding id is `lodge_booking_srv.booking.default_creds` | both, as built (§1.2, §10.1) |
| CCTV | the terrace shows fog at 21:13 and grants no cell | done (§8.3) |

**What T1 provides PQ:** the AV room, the technician (`koImmune`, in-room needs, an empty give slot), the booking server and
its finding, the neutral fact for `readyFact`, the `opsUsed` record for `needsOps`, and the secretariat on the way to the AV
room.

**What T1 leaves to PQ:**
- **P3**: the wording of the booking server's sign-in log and of Menon's want (PQ-T). T1 leaves a slot (§10.3).
- **Menon's quest data** (`npcs[].quest`, `needsOps`, the reward) lands with PQ-D0, after T1 and PQ-E (PQ §5.6). Until then
  the ops chain is optional flavour that pays a neutral fact.
- **PQ §5.6's T1 line** reads "the technician and Siobhan as holders with an empty give slot". T1 reads the Siobhan half as
  "nothing changes on Siobhan in T1": she is an existing NPC, and her give ships with T3. PQ is asked to word its line so.

**PQ's lints that T1 must pass once its routes land** (numbers in §19):
- **DL-Q3** (no collapse by favours): every help set of size 1 or 2 leaves at least 3 or 2 undecided. 15 of 15 pass, as
  without T1.
- **DL-Q4R** (no free quest at readiness): each quest's suspect is undecided at its S_q. Menon's and Quayle's S_q now include
  the secretariat, the room on the way to the AV room. 5 of 5 pass, with the same decided sets as without T1.
- **DL-Q5** (rev 3's rule, folded into DL-Q4R by rev 4 and still checked here): no deciding cell of a quest's suspect sits in
  that quest's room. The AV room holds Menon's quest and no cell. 5 of 5 pass.
- **DL-Q1**: `needsOps` comes from the spares box, not from a boon. **DL-Q2**: the loft key's gate (the ops step) is behind no
  PIN, password or combination: the AV room and the spares box are unlocked.

---

## 19. Fairness: the sim

**Method.** `/data/tmp/scratch/t1_rev2/sim_t1r2.rb` (output `sim_t1r2.out`, run with `/usr/bin/ruby`) renders the lodge erb
**as committed at 463ec573d9** (saved as `lodge_head.erb` beside it) and calls `DeductionEval.evaluate_all` on hand-built held
sets, exactly as PQ rev 4's `sim_rev4.rb` does, with PQ's opening (10 cells: the eight plain cells plus Oduya's and Menon's
where-cells from the OSINT-dated phone PIN and the keylogged AV laptop), PQ's places for every room and PQ's S_q for every
quest. It adds T1's cell routes by window. "Decided" = the engine's status is guilty or clear.

**T1's cell routes:** W1 `quayle_online`, `hargreaves_online`; W2 `oduya_online`. W3, the CCTV wall, the kitchen, the errand
and the ops step add none. **All three are in PQ's opening**, so T1 adds no decision by construction; the sim checks it.

| Layout | Opening decides | DL-Q3 | DL-Q4R | DL-Q5 | Full map, no quests |
|---|---|---|---|---|---|
| PQ rev 4 final (T3), no T1 | nobody | 15 of 15 | 5 of 5 | 5 of 5 | 5 of 5 |
| PQ rev 4 final + T1 rev 2 | nobody | 15 of 15 | 5 of 5 | 5 of 5 | 5 of 5 |
| PQ-D0 (Oduya's stand-in in the vestry), no T1 | nobody | 15 of 15 | 5 of 5 | 5 of 5 | 5 of 5 |
| PQ-D0 + T1 rev 2 | nobody | 15 of 15 | 5 of 5 | 5 of 5 | 5 of 5 |

**Per window**, on the final layout (opening alone decides nobody): W1 adds two repeats and decides nobody; W2 adds one
repeat and decides nobody; W3, the CCTV wall, the ops step and L2 add nothing and decide nobody.

**Per quest at readiness** (S_q, with T1): Wrona (cloakroom) decides nobody; Menon (secretariat, AV room, ops) nobody;
Quayle (plus the loft) Oduya and Hargreaves, not Quayle; Hargreaves (office, records) the other four, not her; Oduya
(vestry, belfry) Quayle, Wrona and Hargreaves, not her. Identical to PQ's numbers without T1.

**On today's data** (T1 lands before PQ-D0): the plain opening decides Wrona and Hargreaves, with or without T1; with the
phones' PINs and the keylogged laptop it decides all five, with or without T1 (that is PQ-D0's to fix). T1 changes neither.

**The routes rev 2 does not build, measured for the record:**
- an ops route to `lodge_menon_have_1`: DL-Q4R **fails** for Menon (decided at his own readiness) and DL-Q5 **fails** (his
  deciding cell in his quest's room); on today's data it adds Menon to the decided set;
- a CCTV route to `lodge_wrona_where`: DL-Q4R **fails** for Quayle (decided at her readiness, by counting where-cells).

---

## 20. Risks

- **Five new NPCs ticking needs** with every room loaded: the slice-3 gate (P0) and the cut order (§15), before any spend.
- **The 20-wide secretariat's two north doors** (§3.1): checked in slice 3 before any map art.
- **L2 may be too short to use**: the 8 s floor decides, and the cut is clean (§7).
- **The caterer's welcome bark on first entry** may race the room's NPC registration: checked in slice 5, `delayMs` fallback.
- **A takeable rogue device found in the world** rather than in the start inventory: it sits in a container to use the normal
  take path; P4 proves it.
- **The treasurer's PC can be opened with him seated** once the slip is read: accepted (§6.3).
- **Menon's quest is not live until PQ-D0**: between T1 and D0 the ops chain pays only the neutral fact and the technician's
  line. Accepted: it is optional, and the hints say what it is for (an insecure box), not that it solves anything.

---

## 21. Owner questions (each with a recommendation)

1. **Who plays which back-office role?** (a) As the voice cast: clerk Yasmin Chaudhry, treasurer Nilesh Solanki, IT volunteer
   Jun Watanabe (`j.watanabe`), with the treasurer's bio made 30s to match his sprite (Sadaltager re-aged). (b) By D53's
   "kind of job": treasurer Yasmin (finance controller), IT volunteer Nilesh (IT analyst, `n.solanki`), clerk Jun (HR
   assistant); Yasmin keeps Kore, and the voice-cast packet re-picks and samples voices for Nilesh and Jun (no clip exists
   yet, so there is no rework). Either way the lodge's voices depart from D53's course voices, because three of the four
   course voices belong to a suspect or the robed figures here (§1.2). **Recommend (b)**: it keeps each character's look and
   kind of job and removes the age clash; the clerk no longer appears in PQ, so the pronoun change touches nothing else.
2. **The caterer has no pose frames.** (a) Keep `camila_ospina` with poses off. (b) Make her pose frames in PixelLab (one
   batch, the spend stated first). (c) Swap to an unused course character with poses (`anjali_rao`, `chidi_okeke`,
   `lorna_easton`). **Recommend (a)**: she stands at her counter and the trays, where a pose adds little, and it costs
   nothing.
3. **Five new staff in T1**, above the tier-3 guide of two. (a) All five, gated by the slice-3 frame-time reading with the cut
   order (the caterer first). (b) Three now (clerk, treasurer, technician), and the IT volunteer and caterer only if the
   reading passes. **Recommend (a)**: the owner asked for multi-NPC office spaces, the IT volunteer is the booking server's
   account, and the gate now runs before anything is spent.
4. **The clerk's errand, a pretexting lever.** (a) Include it as a real fetch to the far printer, once per game, cut
   automatically if the measured window is under 8 s; its text is written by opus48. (b) Drop it; the tea break is the only
   lever on her desk. **Recommend (a)**: it is the one place T1 teaches pretexting, it costs one mapping, one global and one
   ink choice, and the floor stops it shipping as a window nobody can use.
5. **The client ops claim (OPS-C), now with no lodge user.** (a) Defer it, with its design kept in Appendix A, until a scenario
   has a cell whose fair route is an ops step. (b) Build it now as an engine-only packet with a test scenario (an ops cell
   route added to `demo_ops_terminal` or a new test scenario), sequenced after the icon-board edits to the same files.
   **Recommend (a)**: nothing in play would use it, its files are busy, and PQ's gate reads the server's `opsUsed` without it.
6. **The window cue.** (a) A leaving bark per trip plus the action icon the lodge already shows (four bark lines, no engine
   change). (b) Also build a per-NPC pressing-need bubble (an NPC-level `showPressingNeeds` read in `npc-action-icons.js`,
   about 15 lines, a schema field and two JS tests) and give it a lead band so it shows before the need turns urgent (a
   second, larger change in `npc-needs.js`, since today an urgent need is acted on at once). **Recommend (a)**: the levers
   let the player make a window when they want one, and (b) is an engine feature for one mission's ambient staff.
7. **A keylogger dock on the treasurer's desk.** (a) None: W2 is the blotter and the password PC, and the kit's two keyloggers
   stay for Menon's and Siobhan's docks. (b) A dock with a **third** keylogger added to the start kit, so a player can practise
   the capture on a low-stakes desk. **Recommend (a)**: the dock would only repeat a password already on the blotter in the
   same window, and a third keylogger in the kit is a change to the case's start state for a repeat.

---

## Appendix A. OPS-C design, kept for the first scenario that needs it (not built in T1)

The client chain today: a `grant_fact` action calls `grantFact(fact, { source, objectId, npcId })` (`apply-actions.js:332`);
`social-intel.js` (~:205-218) asks `deductionRuntime.claimFor({ source, npcId, objectId })` (`deduction-runtime.js:79`) and
passes the claim to `claimCell` (`:576`), which writes `ded_pf:<fact>` before the request. A top-level trigger's source is
`trigger:<id>`. An ops claim must use the **fact form**: `ops` is in `CLAIM_VIAS` but not in `ROUTE_CLAIM_VIAS` (`dc:21-22`).

1. **`claimFor`**: before the `timer`/`trigger` loop, a source `ops:<findingId>`, split on the first `:` only, returns
   `{ via: 'ops', id }`; `ops:` with an empty id returns null.
2. **`grant_fact`**: an optional `"ops": "<findingId>"` key replaces the source with `ops:<findingId>`, in the fact form only;
   a numeric `route` together with `ops` logs once and claims nothing.
3. **Schema**: `"ops": ["grant_fact"]` in the actions' `x-type-only` map and the property (a string, pattern
   `^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$`).
4. **DL30**: `client_grants` (`val:1147-1158`) records every trigger grant as `['trigger', id, fact]` from `granted_cells`,
   which returns fact ids only, so it cannot tell an ops grant from a trigger grant. It needs a per-action pass: a
   `grant_fact` action with `ops` records `['ops', <ops>, fact]` instead. New errors: the `ops` id must be in
   `ops_finding_ids(d)` and declared as an `ops` route of that fact (`route_resolves?` for ops, `val:1222-1229`, is already
   right). A new warning: the action's trigger is not `network_technique_used:<the same id>`.
5. **The board's place**: `routePlace` (`minigames/intel-board/deduction-model.js`) returns an explicit `place` first; for
   `via === 'ops'` without one, a new `deduction-strings.js` string `placeOps` ("the office network"); the pigeonholed-cell
   `recordPlace` list gains `'ops'`.
6. **Tests**: JS `claimFor` (`ops:a.b.c`, `ops:`, `ops:a:b`, the other sources unchanged); `grant_fact` with and without `ops`,
   and with a numeric `route`; `routePlace` with and without a place; validator fixtures (an undeclared finding, a finding
   with no usable grant, a fact without that ops route, the right shape, a trigger on another event); the schema known-keys
   test.
7. **Fairness**: any scenario that uses it runs an ops-aware decided-set check (DL8 and DL46 count no ops route open,
   `val:2655`) and, with quests, DL-Q4R with `needsOps`'s grants.
