# m01 First Contact: PX lift plan (part 1 of 2)

Status: part 1, written by the second planner at the context guard. Rows 4, 5, 11 and C are designed below with file:line. Rows 1, 2 and 7 (P01h), the late letter text, the debrief line placement, STORY_FACTS.md and the route/test greps are still to do: see "Part 2 handover" at the end.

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

## Owner calls (so far)

- O1: move Derek's walk-on from the main office to the IT room (A, recommended), add a second twin (B), or keep the walk and do only the wipe (C). Context is under S2. A is recommended because it is one beat that works on both routes, reuses the voiced line, and puts Derek, the screen and Kevin in one room.

## Part 2 handover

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
