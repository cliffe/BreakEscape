# m01 First Contact: PX lift plan

Status: parts 1 and 2 done, ready for plan review R1. Rows 4, 5, 11 and C (part 1); rows 7, 1 and 2, the Architect's letter, the debrief line placement and the test greps (part 2). Facts file: STORY_FACTS.md in this folder. Small open checks under "Part 3 handover".

Line numbers are for branch design/m01-lift at its base (main 495d307c1d). Batch 2 (tmp/handover/missions/m01-batch2/PLAN.md) lands first and shifts erb lines, so re-find every anchor by its `_comment` or text before editing. Codes are written as [code].

Rows aimed at (PX grading, tmp/handover/px/LIFT_LIST.md m01): 4 Digital threat (3), 5 Physical threat (3), 11 Antagonist acts (3), C Coherence (3), 1 No repetition (3), 2 Fun (3), plus 7 (one clear next step) from PX leg P01h.

## The core change: Derek wipes the door log in front of the player

One beat lifts rows 4, 5 and 11 together on both routes (brisk and thorough). The current main-office walk-on can't: on the thorough route (break room first) there is no walk-on, so nothing physical happens.

What the player sees: they come up out of the server room into the IT room. Derek walks in from the main-office door, stops at the IT Monitoring Station and says his existing line ("You've been in my server room. I'll want to know why."), then walks back out west. The station's log now shows a deletion notice instead of Derek's flagged night visits. Kevin, if he is standing, says once that Derek has just wiped the door log. A few seconds later in the main office, Fatima says Derek is sending staff home and they leave (existing beat). In the debrief, one line names the gap if the player never read the log before it went.

Why the IT station and not the ops log (A24). The orchestrator confirmed this (22 Dec): no eventMapping can write an authored ops-log row at runtime. Rows come only from the player's own swipes and sign-ins, plus seed rows shown from the start, and the engine action asked for does not exist yet. Also:
- `logSources` may only be declared by `scenarios/test_ops_*` and `demo_ops_*` (NEW_FEATURES_DIGEST.md section 1, A24; docs/ACCESS_AND_NETWORKS.md:965).
- No action deletes or rewrites rows (apply-actions.js case list 446-1178 has none).
- It would put a new log-viewer UI in the first mission for one beat. The IT station already exists and already holds Kevin's "Server Access Log" (erb 2160-2167). It is on the critical path: the server room's only door goes through the IT room (erb 2064-2066). Kevin is there to witness.

Chosen: an IT Monitoring Station screen variant (content that changes on a global) plus the in-room parts. Any ops-log line is optional and later, once the engine action exists. A door that refuses the player works now as an ordinary lock change, but this plan does not use one: no row needs it, and it would add friction on the first mission's critical path.

Is the log clue-bearing? No. The station's text_file (erb 2160-2167) has no onRead, sets no evidence flag and holds no code, and no lock reads it. Kevin's paper "IT Incident Log" (erb 2170-2178, takeable, sets doc_it_security_concerns and doc_it_incident_log) carries the same facts (2 AM badge-ins) and survives the wipe. So the wipe strands nothing and has a small cost the player can see: anything they did not read or carry off is gone.

### Engine slice E1 (first, before any scenario slice): content items that hide or show on a global

Nothing today switches a PC's contents on a global. The schema has no such key on items, and apply-actions has no content action. An unlocked PC's `contents` ride in the room payload (game.rb 9777-9784 strips them only when locked), the client lists them, and the room payload is fetched once. So the filter must run client-side, reading live globals at the moment the desktop or container lists its contents.

- Add optional `hideWhen` and `showWhen` to `#/definitions/item` in scripts/scenario-schema.json, in the requireGlobal form `offWhen` already uses (a global name, truthy; or `{ name: value }`, all equal). The description says it is display only and not a security boundary (the hidden text is not a secret).
- In public/break_escape/js/minigames/container/container-minigame.js, reuse the reading in `offWhenHolds` (178-189): factor out a `conditionHolds(cond, globals)` and filter listed contents so an item shows when `!holds(hideWhen) && (showWhen absent || holds(showWhen))`. The builder finds every place a PC desktop or container lists `contents` (desktop view and plain container view), applies the filter there, and re-renders on reopen.
- Validator: each name in `hideWhen`/`showWhen` must be a declared global (follow the offWhen check).
- Server: no change needed for m01 (the PC is unlocked). If the builder finds that `filter_container_contents` (games_controller.rb 4415-4452) serves this object, it applies the same filter there, and that diff gets an Opus pass before the PR.
- Tests: a unit test in test/js (plain node, bin/test-js) covering both forms. Add any new import to the JS harness copy lists. Add a demo in a test scenario (e.g. `test_content_switch`: one PC and an object that sets the global), plus a live proof: open the PC, set the global, reopen, see the switch.
- Size M. Risk: low (additive, opt-in key).

### Slice S1: the station switches (erb, IT room objects)

erb 2160-2167 is the Server Access Log text_file inside the IT Monitoring Station:
- On the existing item, add `"hideWhen": "m01_door_log_wiped"` and an onRead that sets `m01_door_log_read: true`. Copy the exact onRead form from the "Server Access Log" in Kevin's office (erb 2338-2343, which sets framing_evidence_seen).
- Add a second content item after it, with the same name so the file looks the same in the list:
  - `"type": "text_file", "name": "Server Access Log", "takeable": false, "readable": true, "showWhen": "m01_door_log_wiped"`
  - `"text": "SERVER ROOM DOOR LOG\n\nEntries: 0\n\nLog cleared by d.lawson (admin).\nExport deleted."`
  - `"observations": "The door log, wiped. Derek's account cleared it."`
- Declare `m01_door_log_wiped` and `m01_door_log_read` in the top-level globals, default false. Find the block with scenario_grep `--ids`; do not read the header.
- Station `observations` (erb 2158) stays unchanged.

### Slice S2: Derek's walk moves from the main office to the IT room (OWNER CALL O1, A recommended)

Today the walk-on twin `derek_lawson_walkon` (erb 1576-1652) lives in the main office. It walks in from hallway_east to (1,3) by the break-room door, says the line and walks out. It never fires on the thorough route (`!m01_break_room_visited`, erb 1598).

Option A (recommended): move the twin to the IT room and retire the main-office walk.
- Move the whole NPC object from main_office_area's npcs to it_room's npcs (erb 2068 list), keeping the same id. Then m01_derek_walk_seen, m01_derek_walk_done and m01_derek_walk_heard keep their meaning, and the confrontation's "I said I'd want to know" callback still works. It starts hidden, as now.
- Its first mapping (erb 1596-1602) becomes:
  - `"eventPattern": "room_entered:it_room"`
  - condition: `globalVars.server_room_entered === true && !globalVars.derek_confronted && !globalVars.derek_fight_triggered && !globalVars.m01_derek_walk_done`. This drops `!m01_break_room_visited`: the IT room is on the far side of the main office from the break room, so two Dereks should never be on screen together. The live proof confirms this by camera.
  - `"walkIn": { "from": "main_office_area", "to": { "x": <tile in front of the IT Monitoring Station>, "y": <row 3 or lower> } }`. Row 2 put the twin behind the back wall before (erb comment at 1596).
  - bark unchanged: "You've been in my server room. I'll want to know why." It reuses the existing clip, so no new voicing.
- On arrival, the existing `npc_arrived:derek_lawson_walkon` row that sets m01_derek_walk_heard (1646-1650) also sets `"m01_door_log_wiped": true`. The wipe happens with Derek standing at the screen.
- In the walk-out row (1603-1607): `"walkOut": { "to": "main_office_area" }`, delay unchanged (5400).
- Guards: every guard row keyed on main_office_area becomes it_room: the reload row 1614-1619, the "stays hidden" row 1630-1634, and the generic leave row 1640-1645, which now reads `data.roomId !== 'it_room'`. Retire the break-room door_opened row (1624-1629) and the break_room_visited row (1620-1623) by setting their condition to `"false"`. Keep the rows so saved-game indices hold.
- If Derek was confronted before the server room, there is no wipe: the log stays as it was. A dealt-with Derek wiping logs would make no sense.

Option B: keep the proven main-office walk and add an IT-room twin for the thorough route only. That means two twins and two sets of the guard rows that took R2 to R6 to settle. Not recommended.

Option C: no Derek move. The wipe fires on the first IT-room entry after the server room, Kevin barks it, and the main-office walk-on stays. This is the smallest change. It lifts rows 4 and 11 on both routes but leaves row 5 at 3 on the thorough route.

### Slice S3: Kevin says it once (erb, kevin_park mappings, append LAST after erb 2112)

- `global_variable_changed:m01_door_log_wiped`, condition `value === true && !globalVars.kevin_ko && globalVars.m01_player_in_it_room === true`, onceOnly, whenPerceivable, delayMs about 6500. That delay starts after Derek's walk-out (5.4 s), so Kevin never talks over him. It is a display delay, not a gameplay timer.
- bark: "He's just wiped the server room door log. My flagged entries, the lot. Right in front of me."
- One new Kevin clip.

### Slice S4: HaX stops re-telling it (row 1; erb agent_0x99 mappings)

- T1, erb 1344-1348 ("Derek's just pulled the server room door logs. He knows someone's been in his systems. Keep moving."): Kevin and the screen now say this in the room. Retire it: the condition becomes `"false"` and the row stays (indices), with a _comment saying why.
- The floor-clear twin text, erb 1301-1303. Before: "Derek's pulled the server room door logs, then sent his colleagues home. He knows someone's been in his systems. Keep moving." After: "Derek's sent his colleagues home. He wants the floor empty. Keep moving." The condition is unchanged, and it is not voiced (text thread).
- The live proof checks that HaX sends no other line about logs in the 15 s after the wipe.

### Slice S5: the cost named at the end (debrief ink)

- One line in m01_closing_debrief.ink evidence_review (164-184, branches 189-244), only when `m01_door_log_wiped and not m01_door_log_read and not doc_it_incident_log`. Draft: "He wiped the door log before we got it. His night visits are his word against ours." Declare both new globals as VARs.
- Optional line when the player has the paper copy (`m01_door_log_wiped and doc_it_incident_log and not m01_door_log_read`): "He wiped the door log. Kevin's paper copy kept it." My lean is yes, because it rewards picking up the incident log.
- Keep it to one line on any route, and off the launch route's already long path (t2). Routes r19, r19b, r61 and r69 must still pass.
- At most two new HaX clips.

### Row C (N2): settled in files, proof still owed

The "Backup's meeting Derek at the front" text (erb 1340-1343) is retired (condition "false"). On the surrender route, the remaining HaX text is the derek_confronted pair at erb 1184-1203, delayed 6000 ms so it lands after the walk-out starts. The KO texts (1310-1317) are not on that route. No change needed. Proof: on one surrender route, time the erb 1191 text against Derek's walk-out on screen.

## eventMappings (new ones last on each owner's list)

| Owner | Change | Kind |
|---|---|---|
| derek_lawson_walkon | moved to it_room; rows edited in place; two rows retired by condition "false" | edit, no index moves |
| derek_lawson_walkon | npc_arrived row 1646-1650 gains m01_door_log_wiped | edit |
| kevin_park | new wipe bark | append last |
| agent_0x99 | T1 retired; floor-clear text rewritten | edit |

Run tools/check_mapping_index_drift.rb main before reporting a hash. Moving the twin between rooms keeps its own list order, but the builder confirms the drift tool keys on the NPC's list and not on its position in a room.

## Voiced lines

Kevin 1 (S3). HaX debrief 1-2 (S5). Derek 0 (the line and clip are reused). HaX texts are not voiced. Run npc-dialog-review on the new lines before TTS.

## Build order

E1 (engine, with unit test, demo scenario and live proof), then S1, S2 (after O1), S3, S4 and S5. S1 to S4 go in one scenario commit if O1 is A; S5 is ink.

Batch 2 overlap: batch 2 edits the erb (Derek's PC observations near 2487, safe note 2516, HaX office text 903-909, fight-trigger mapping 1223-1227), phone ink 192, kevin ink 108, and maya ink 175 and 209-224. None of S1-S5 edits those lines, but they share the erb file, so rebase on batch 2 before building. The P01h items below (part 2) touch derek_confrontation ink and HaX erb mappings near 1004-1009; batch 2 does not touch those.

## New features considered (part 1)

- Office life: m01 has needs, cooler chatter, Fatima's exchanges (erb 1500-1520, 1553-1557) and the floor-clear walk-out. This plan uses them unchanged: the staff leave because of Derek, just after he walks through. A once-only Fatima/Graham exchange about Derek could carry some briefing content (row 2); part 2 decides.
- Physical security devices: m01 has key, pin, password, rfid and flag locks only, with no gates, extra cards, plants or clones. That is by design: it is the first mission, and later techniques must not be required. The ops log (A24) waits for its engine action; the IT station carries the beat now.
- Threat that acts: Derek wipes the door log at the station, on screen, with a cost (S1-S5). This is the "wipe a log the player then sees" pattern, built from an existing object plus a small display-only engine key.

## Part 2 rows (P01h, rows 7, 1, 2)

Line numbers are on design/m01-lift at 6cb4a9537f, before batch 2. Re-find by text.

### P1: Derek's bounce gate (row 7, size S)

Today (erb 1021-1029, agent_0x99): `conversation_closed:derek_lawson`, condition `globalVars.found_casualty_projections && !globalVars.entropy_reveal_read && !globalVars.derek_confronted`, onceOnly, text "Derek won't engage until you have the ENTROPY Network Architecture file. It's in the encrypted archive in the server room; the key is on the attack server." A player bounced before opening Derek's cabinet gets no pointer. PX's leg sat 4.7 minutes there, after the PC, the safe and the server room.

Fix (edit in place, no index moves): the condition becomes `globalVars.server_room_entered === true && !globalVars.entropy_reveal_read && !globalVars.derek_confronted`. Text unchanged. It fires on the first bounce after the player has stood in front of the archive, which is when the pointer is a next step and not a spoiler. A player who bounces earlier hears Derek's own "I'm sure the server room has plenty to keep you busy" (derek ink insufficient_evidence, third choice) and the objectives list; onceOnly is not spent, so the HaX text still comes on the next bounce after the server room. `server_room_entered` is set by the room_entered:server_room row (erb 858-867).

Not chosen: dropping the condition outright (a first-minute bounce on the thorough route would hear the whole archive-key chain before the keycard exists), and part 1's Derek-line alternative (one teller only; this one needs no voicing).

Other readers of found_casualty_projections, none affected: derek ink start (79, 83, the "I have everything" choices) and choice_surrender (about 452); debrief evidence_review branches (173-182) and later lines (723, 781, 827, 888); credits erb 143-146; the cabinet item's onPickup (erb 2593) is the only setter.

Tests: test/js/password-lockout-persist.test.mjs:146-148 and test/fixtures/deduction_t5/m01_first_contact.rooms.json:2276-2280 quote this row (rooms golden re-record, m01 only). test/js/m01-blind-fixes.test.mjs:38, m01-derek-stale-hub.test.mjs:36 and person-chat-seeded-restart.test.mjs:53 name the global: the builder checks whether any asserts this row's condition. Route r14_derek_too_early does not read erb mappings (ink only); no route change.

### P2: the Architect's letter (row 1)

Found: the late variant part 1 asked for already exists. erb 1012-1020 sends "That's the full picture, and Derek's already dealt with. Use the launch device to end Operation Shatter, then call me for debrief." on `entropy_reveal_read` when `derek_confronted === true` and no device used. Handover item 2 is closed with no change.

The safe letter: it sets architect_letter_taken (pickup mapping erb 1304-1306), and opening the safe already sends HaX's "The Architect's Letter. Physical correspondence: this is rare. ... That letter is critical evidence. Secure it." (erb 946-955). Decision: the letter must not set entropy_reveal_read. That global opens Derek's confrontation (derek ink start 54), so setting it from the safe would let a player confront Derek without the VM flag, and VM flags stay required. No new HaX line either: the safe-open text already gives the letter its moment, and a second text on pickup would be a same-medium re-tell. The archive's "The Architect is real..." text (erb 1004-1010) then lands as the payoff for a player who read the letter first. No change.

### P3: "What about Maya?" and "What now?" (row 1 and row 7, phone ink)

m01_phone_agent0x99.ink support_hub, after the "Derek's office is locked" choice (183-184), insert:
```
+ {not talked_to_maya} [Where do I find Maya?]
    Maya Chen. Her office is off the east corridor. Talk to her alone, and keep my name out of it.
    -> support_hub
```
This is new information (where), not the briefing's "protect her" re-told. general_advice 446 becomes `+ {talked_to_maya} [What about Maya?]`, text unchanged, so the protect line is reachable only once she is met, when the expose choice is ahead.

what_now, the else branch (467-468). Before: "Derek's our primary suspect, but gather proof before confronting." This contradicts the briefing ("He's ENTROPY") and says nothing new. After, three branches in this order, replacing the one else:
```
- ssh_flag_submitted:
    The archive's open. Read what's inside.
- server_room_entered:
    Get that encrypted archive in the server room open. That's what puts Derek away.
- else:
    Derek's ENTROPY, but we can't touch him without proof. Find what he's hiding.
```
Opt-in only (the player asked). Nothing names a code or the method beyond what the archive's own observations say.

Routes: r57_what_now_on_hub step 7 quotes "primary suspect": update, add steps for the two new branches. r45_general_advice_states: add the Maya gate (option hidden before talked_to_maya, shown after). New route r70_phone_where_is_maya. Voiced: 4 new HaX lines if the phone thread is voiced (builder checks the voice config for the phone NPC; if text-only, 0).

### P4: Sarah-to-IT chain and report length (row 2)

The chain (Sarah's key, the bin note, the voicemail, Kevin's out-of-office note, the IT keypad): every link is opt-in and is the mission's first lesson in reading a room. No link is cut: shortening one would hand over the IT code or skip the learning. Batch 2's rewrites stay.

Report call (phone ink report_operation_shatter to mission_commitment), six HaX lines on the shortest path. Cuts:
- shatter_casualties 493, delete "I'm reading their projections now." (the knot falls through to shatter_reaction).
- people_at_stake 516, delete "People in the segments ENTROPY treated as statistics, and everyone downstream when switchboards flood and seconds decide outcomes."
- updated_objectives 506. Before: "New priority: stop Operation Shatter before those messages go out, and get proof Derek is behind it." After: "New priority: stop Operation Shatter before those messages go out. That means Derek." (The player already holds the proof by now: the report only opens after the archive.)
Routes r10 (step 6), r33 and r34 (steps 6-7) quote these lines: update. One new HaX clip (506); two clips retired.

Debrief (t2), cuts only, no new voicing:
- close_call 154, delete "If our AI hadn't flagged those data collection patterns, if you hadn't found the documentation..." (156 still reads after 152).
- evidence_partial_projections 216, delete "The critical evidence is secured. That's what matters for prosecution." (212 has said it).
Routes r19, r19b, r61, r69 checked by the builder; none quotes these two lines (grep found none).

### S5 placement (part 1's debrief line)

m01_closing_debrief.ink evidence_review, after the chain lines (167-171) and before the branch at 173, insert:
```
{not player_launched_attack and m01_door_log_wiped and not m01_door_log_read and not doc_it_incident_log:
    Agent HaX: He wiped the door log before we got it. His night visits are his word against ours.
}
{not player_launched_attack and m01_door_log_wiped and doc_it_incident_log and not m01_door_log_read:
    Agent HaX: He wiped the door log, but Kevin's paper copy kept it.
}
```
VARs m01_door_log_wiped and m01_door_log_read = false beside the other synced globals at the top (8-52). Off the launch route (t2). New route r71_debrief_door_log covering both lines and the silent case. Two HaX clips. Credits (erb 133-174): no row; the debrief carries the cost.

### Test and route list for S1-S4

- test/js/m01-r4-minors.test.mjs 100-155 asserts the walk-on twin's rows: `npc('derek_lawson_walkon')` lookups, `heard.setGlobal` deepEqual `{ m01_derek_walk_heard: true }` (S2 adds m01_door_log_wiped, so this breaks), roomId 'it_room' at 121, and line 152 asserts m01_break_room_visited blocks the walk (S2 drops that). Rewrite those cases for option A.
- test/fixtures/deduction_t5/m01_first_contact.rooms.json and .opening.json: re-record, m01 only (DEDUCTION_T5_WRITE=1), with a dated note in test/support/deduction_t5.rb like lines 12-18.
- test/fixtures/combat_stats_golden.json:1579 lists derek_lawson_walkon: check whether it keys on room.
- test/js/fixtures/ops_unchanged/validator_and_graph.json names "Server Access Log": check it after S1's second item.
- r41_derek_opener_walk_seen reads m01_derek_walk_heard: unchanged meaning, should pass as is.
- Retired HaX texts (S4): no test quotes "pulled the server room door logs" outside the files above (grep found none in routes).

## Size and risk

| Slice | Size | Risk | Voiced |
|---|---|---|---|
| E1 content hide/show | M | low, additive opt-in key; server filter only if the builder finds it serves the PC | 0 |
| S1 station switch | S | low | 0 |
| S2 walk moves (O1 A) | M | medium: the guard rows took R2-R6; live proof by camera | 0 (reuses clip) |
| S3 Kevin bark | S | low | 1 Kevin |
| S4 HaX retire/rewrite | S | low | 0 (text) |
| S5 debrief line | S | low | 2 HaX |
| P1 bounce gate | S | low | 0 |
| P2 letter | none | none | 0 |
| P3 hub and what_now | S | low | up to 4 HaX |
| P4 report and debrief cuts | S | low | 1 HaX |

Build order: E1; then S1-S4 and P1 in one scenario commit (after O1); then one ink commit for S5, P3 and P4 (compile, validator, tools/run-ink-routes.sh m01, grep tests). npc-dialog-review on all new lines before TTS. tools/check_mapping_index_drift.rb main before any hash. P1 and P3 do not depend on O1 and can go first if O1 waits.

## New features considered (part 2, completes part 1)

- Office life. A once-only Fatima/Graham exchange about Derek was weighed for row 2 and left out: both already carry a Derek rumour each (Patricia's file, the partner-services line), and a third telling would be a cross-NPC re-tell. The floor-clear walk-out stays the office-life beat that shows Derek acting.
- Physical security devices. Left out (part 1's reasons): m01 teaches key, PIN, password, RFID and flag locks; later techniques must not be required.
- Threat that acts: S1-S3 (Derek wipes the door log on screen, Kevin witnesses). No second antagonist action: one clear beat per mission is the m02 pattern, and a second would crowd the IT room.

## Owner calls

- O1 (from part 1): move Derek's walk-on from the main office to the IT room (A, recommended), add a second twin (B), or keep the walk and do only the wipe (C). Context is under S2. A is recommended because it is one beat that works on both routes, reuses the voiced line, and puts Derek, the screen and Kevin in one room.
- O2: S5's second line ("He wiped the door log, but Kevin's paper copy kept it.") rewards carrying Kevin's paper log. Yes (recommended, it makes the choice to pick it up count) or only the first line.

P1-P4 are taken as clearly better (they fix contradictions, a stall and length, and change no story fact), so they are not on the form.

## Part 3 handover

Done in part 2: all eight items below. STORY_FACTS.md written from three digests (ink only); daggers mark what was not checked in source.
Open:
1. STORY_FACTS.md: confirm the engine does not serve scenario-folder .md files to players before this branch lands (not checked).
2. The builder checks the open test questions under "Test and route list" and P1's three test files.
3. Whether the HaX phone thread is voiced (P3 count).
4. Debrief inconsistencies found by the digests (STORY_FACTS section 9) are listed, not planned: a later pass decides.

## Part 2 handover (as written by part 1, now done)

Done: rows 4, 5, 11 and C designed. E1 scoped against the code (container-minigame.js offWhenHolds 178-189, game.rb 9777-9784, games_controller.rb 4415-4452). erb ranges read: 1184-1203, 1280-1368, 1505-1652, 2054-2112, 2150-2180. The orchestrator's ops-log correction is folded in above.

Still to do:
1. Row 7 (PX P01h, size S). Derek's insufficient_evidence brush-off (m01_derek_confrontation.ink 92-120) says "Come back when you've actually found something worth discussing", even after the PC, the safe and the server room. The real gate is taking all three items from the ENTROPY Encrypted Archive in the server room, and nothing points a first-timer there (stuck about 4.7 min). Pick one teller, once only. My lean is Derek's own line in that knot, shown only when server_room_entered: "Whatever you think you found in my server room, you haven't opened it." That names the place without spelling out the step, and is one Derek clip. If the knot can't tell those states apart, the alternative is a HaX text appended last on conversation_closed:derek_lawson with `server_room_entered && !entropy_reveal_read`, onceOnly: "Whatever's in that encrypted archive, that's what he's afraid of." Do not do both. Read 92-120 and the archive's object (erb about 2693-2702+, unread past 2702) first.
2. The late Architect's letter (PX P01h). The HaX reveal text at erb about 1004-1009 (on entropy_reveal_read) is gated on `!derek_confronted && !player_launched_attack && !player_aborted_attack`, so a late reader gets only the Note Added toast. The launch and abort cases already have late variants (erb 1359-1368, "That's the full picture..."). The gap is confronted but no device used. My lean is a short late variant appended last, `value === true && derek_confronted === true && !player_launched_attack && !player_aborted_attack`: "That's the full picture. Derek was one node. Use the launch device, then call me." Check first that it does not double the derek_confronted text at 1184-1192, which already tells this player to use the device. If it does, silence fits and the plan should say so.
3. Row 1: "What about Maya?" sits two clicks deep under "Got any general advice?" (phone ink support_hub 166-213; the general_advice knot is unread). Plan: lift it to a top-level hub choice gated on `not talked_to_maya`. "What now?" (what_now 454-471) repeats the Derek line: make it state-aware. Exact before/after text is owed.
4. Row 2: the Sarah to IT-room chain (key, bin note, voicemail, keypad); each step is opt-in. Decide whether one link can be shortened without giving the code away. Also the five-text report and debrief length (t2): trim debrief lines, exact text owed. PR #497 already cut the briefing.
5. Read m01_closing_debrief.ink 164-244 and place S5's line. Read credits erb 133-174 (lean: no credits row).
6. Grep test/ and test/js (--exclude-dir=log) and scripts/ink_runtime_check/m01_routes/ for derek_lawson_walkon, m01_derek_walk, m01_break_room_visited, "pulled the server room door logs" and "Server Access Log". List route and golden updates (test/fixtures/deduction_t5/m01_first_contact.rooms.json is likely).
7. Write STORY_FACTS.md (mission-story-review format): not started.
8. Finish "New features considered" (the Fatima/Graham exchange question), add a size and risk table per slice, and add owner calls for any story call in rows 1, 2 and 7.
