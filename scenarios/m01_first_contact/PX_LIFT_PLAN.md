# m01 First Contact: PX lift plan (builder spec, after review R1)

Status: R1 and R2 applied. Ready for the builder (and the owner form for O1 and O2). Facts file: STORY_FACTS.md in this folder. Codes are written as [code].

Base: branch design/m01-lift at 237d1caaf4 (includes #497). Line numbers below are hints at that base; batch 2 (tmp/handover/missions/m01-batch2/PLAN.md) lands first and shifts them, so rebase on it and re-find every anchor by its `_comment` or quoted text. `erb` = scenario.json.erb (search it with tools/scenario_grep.rb only). Short ink names: phone, debrief, derek, briefing.

Aims: fun with minimal friction; no answers given unless the player opts in; dialogue that gets to the point; spy-thriller voice; stakes through action.

Rows aimed at (tmp/handover/px/LIFT_LIST.md m01): 4 Digital threat, 5 Physical threat, 11 Antagonist acts, C Coherence, 1 No repetition, 2 Fun, 7 One clear next step.

Not in this plan, landing in batch 2 (do not duplicate): the post-device debrief pointer ("I'm ready now." choice after the Shatter report) and the ssh_help wordlist nudge.

## The core beat

Derek wipes the door log in front of the player. They come up out of the server room into the IT room. Derek walks in from the main office door, stops at the IT Monitoring Station, says his existing line ("You've been in my server room. I'll want to know why."), and walks back out west. The station's log now shows a deletion notice. Kevin, if he is standing and the player is there, says so once. If he is not, HaX says it once. The debrief names the cost if the player never took Kevin's paper log.

Why the IT station and not the ops log: no eventMapping can write an authored ops-log row at runtime, no action deletes rows, and `logSources` is limited to test_ops_* and demo_ops_* scenarios (NEW_FEATURES_DIGEST.md section 1, A24; docs/ACCESS_AND_NETWORKS.md:965). The station already exists, is on the critical path (the server room's only door is through the IT room) and has a witness.

The log is not clue-bearing: the station item has no onRead and no lock reads it. Kevin's paper "IT Incident Log" (erb 2170-2178, takeable, sets doc_it_security_concerns and doc_it_incident_log) carries the same facts and survives the wipe. The wipe strands nothing; its cost is that an unread, uncarried log is gone.

## Build order

Commit 1 (scenario, one commit): S1, S2, S3, S4, P1. Commit 2 (ink): S5, P3, P4, D1. Then: compile ink, validator (0 ERROR), tools/run-ink-routes.sh m01, tools/check_mapping_index_drift.rb main, grep tests, rubocop on any touched Ruby. P1 and the ink commit do not depend on O1 and can go first if O1 waits. npc-dialog-review on all new lines before TTS.

New global: `m01_door_log_wiped` (default false). Find the top-level globals block with scenario_grep `--ids`; do not read the erb header. Declare it as a synced VAR in debrief (beside the other synced globals, lines 8-52). There is no `m01_door_log_read` (dropped: onRead fires on every read, so it could not tell "saw the wipe" from "kept the log").

## S1: the station switches (erb, IT Monitoring Station)

No engine change. Items support `textVariants` and `observationVariants` (`{condition, value}`), resolved at read time against live globals (utils/conditional-text.js resolveObjectField; used by the text_file reader, container-minigame.js openFileInPlace; the validator already checks variant keys). An unlocked PC's contents are fetched from the server on each open (GET /games/:id/container/:container_id), and the server copies keys it does not know, so nothing server-side changes. The earlier engine slice E1 is deleted.

- Station object (erb ~2151-2159): add `"observationVariants": [{ "condition": "globalVars.m01_door_log_wiped === true", "value": "The door log screen reads: Entries: 0." }]`. Station `observations` stays as the default.
- "Server Access Log" item (erb ~2160-2167, the one inside the station, not Kevin's office copy at 2338): add `"textVariants": [{ "condition": "globalVars.m01_door_log_wiped === true", "value": "SERVER ROOM DOOR LOG\n\nEntries: 0\n\nExport deleted." }]`. No name in the text (a named wiper would be evidence against Derek and would contradict the debrief line). Optional `observationVariants` on the item: "The door log, wiped."
- Proof owed (fix claims need live proof): open the station after the wipe in a real game and see the variant; open it before and see the original. [builder: confirm] item-level observationVariants renders in the file list; drop it if not.
- Size S.

## S2: Derek's walk moves to the IT room (OWNER CALL O1, A recommended)

Today the twin `derek_lawson_walkon` (erb ~1576-1652, main_office_area npcs) walks in from hallway_east, says the line and walks out; it never fires on the thorough route (`!m01_break_room_visited`).

Option A: move the whole NPC object (same id, so m01_derek_walk_seen, _done and _heard keep their meaning and derek:start's "I said I'd want to know" callback still works) to it_room's npcs. Put it AFTER kevin_park (Kevin stays npcs[0]; test/js/m01-r3-latches.test.mjs finds rows by first-occurrence text). Start tile: an IT room tile clear of Kevin and the station [builder: confirm by camera]; (8,3) is a main-office tile and no longer valid. It starts hidden, as now. Update its long `_comment` (it describes the main office). Also update Fatima's `_comment` (erb ~1516), which says the twin crosses the main office before her 11 s beat; under A it does not. After the move, the `m01_derek_walk_heard` comments also go stale (derek ink line 25 "in the main office"; STORY_FACTS lines 38 and 148): fix them in the same commit as the move.

Mapping indices on the twin (current order): 0 beat, 1 walkOut, 2 game_loaded, 3 main-office reload, 4 break_room_visited, 5 door_opened, 6 "stays hidden", 7 npc_left, 8 generic leave, 9 heard.

Drift rule (decision taken): retire in place, append new. No tools/mapping_drift_accepted.json entries. The drift tool flags an eventPattern change at the same index, and onceOnly records key on `npcId:eventPattern:handlerIndex`.
- Retire 0, 3 and 6: set `"condition": "false"` and extend each `_comment` ("retired: moved to it_room, see the appended rows"). Do not change their eventPattern.
- Retire 5 (door_opened guard, no longer reachable): `"condition": "false"`.
- Row 4 (room_entered:break_room sets m01_break_room_visited): leave unchanged; the walk no longer reads it. [builder: confirm] other readers of m01_break_room_visited.
- Row 1 (walk-out, npc_arrived:derek_lawson_walkon, delayMs 5400): action becomes `"walkOut": { "to": "main_office_area" }`; pattern and condition unchanged.
- Row 8 (generic room_entered leave): condition becomes `data.roomId !== 'it_room' && globalVars.m01_derek_walk_seen === true && globalVars.m01_derek_walk_done !== true` (the break-room exclusion goes). Same eventPattern, so no drift.
- Row 9 (npc_arrived, sets m01_derek_walk_heard): setGlobal becomes `{ "m01_derek_walk_heard": true, "m01_door_log_wiped": true }`. The wipe happens with Derek at the screen.
- Row 7 (npc_left): unchanged.
- Append LAST on the twin (after row 9), in this order:
  a. Beat: `"eventPattern": "room_entered:it_room"`, `"onceOnly": true, "delayMs": 600` (not 1500 with onceOnly: the latches test marker is `"eventPattern": "room_entered:it_room", "onceOnly": true, "delayMs": 1500`), condition `globalVars.server_room_entered === true && !globalVars.derek_confronted && !globalVars.derek_fight_triggered && !globalVars.m01_derek_ko && !globalVars.m01_derek_walk_done`, `"setGlobal": { "m01_derek_walk_seen": true }`, `"walkIn": { "from": "main_office_area", "to": { "x": <tile in front of the station>, "y": <row 3 or lower> } }`, bark unchanged (existing clip, no new voicing). The `!m01_derek_ko` term closes the hole where an unprovoked KO (erb ~1307) sets m01_derek_ko but not derek_confronted or derek_fight_triggered. [builder: confirm] no other KO or "dealt with" global needs the same term (check what final_choice setters and derek_surrendered imply).
  b. Reload: `room_entered:it_room`, condition `globalVars.m01_derek_walk_seen === true && globalVars.m01_derek_walk_done !== true`, cooldown 0, onceOnly false, setGlobal m01_derek_walk_done, setVisible false (copy of retired row 3).
  c. Stays hidden: `room_entered:it_room`, condition `globalVars.m01_derek_walk_done === true`, cooldown 0, onceOnly false, setVisible false (copy of retired row 6).
- Camera: row 2 put the twin behind the back wall before; use a front row. Check the walk-in path from the west door by camera. Row 8 now hides the twin when the player enters `main_office_area`, so add one proof case: step through the west door straight after he exits, and check he does not vanish mid-walk in the main office. Also check Derek is walked in and out, not doorway-faded (a locked or gated door makes the engine fade him instead; npc-walk.js 562-571, 769, 993).
- If Derek was confronted or KO'd before the server room, there is no wipe; the log stays.

Tests for S2:
- test/js/m01-r4-minors.test.mjs 100-155: walkOut hallway_east (~107); the room list with it_room as a leaving room (116-122); the reentry row on room_entered:main_office_area (126-130); the door row (131-132); the heard row deepEqual (135-143, now includes m01_door_log_wiped); the beat lookup (147); the break_room_visited assertion (152). Under the retire-and-append approach: assert the retired rows are `"false"` and the new it_room rows exist.
- test/js/m01-r3-latches.test.mjs: must still find Kevin's row first (twin after Kevin; no repeat of the delay/onceOnly sequence).
- test/js/fixtures/ops_unchanged/validator_and_graph.json (~4991-5032): re-record; its warnings name 'derek_lawson_walkon' in room 'main_office_area' and `rooms/main_office_area/npcs[2]/eventMappings[...]` paths, which change with the move.
- test/fixtures/deduction_t5/m01_first_contact.rooms.json and .opening.json: re-record, m01 only (DEDUCTION_T5_WRITE=1), dated note in test/support/deduction_t5.rb like lines 12-18.
- test/fixtures/combat_stats_golden.json:1579 is a plain id list: no change.
- r41_derek_opener_walk_seen reads m01_derek_walk_heard: should pass as is.
- Size M; risk medium (the guard rows took R2-R6 to settle). Live proof by camera, on brisk and thorough routes, plus one late-walk case (walk fires after the archive is read but before Derek is confronted; it matches main today and the confrontation reads m01_derek_walk_heard, so the bark must still fit).

Option B (second twin for the thorough route) and option C (wipe only, keep the main-office walk) are in O1 below. Not recommended.

## S3: Kevin says it once (erb, kevin_park mappings, append LAST after the `m01_player_in_it_room` rows ~2109-2112)

- `npc_left:derek_lawson_walkon` (the event the twin's row 7 already listens for; mappings subscribe on the shared dispatcher, npc-manager.js:980), condition `globalVars.m01_door_log_wiped === true && globalVars.kevin_ko !== true && globalVars.m01_player_in_it_room === true`, onceOnly, whenPerceivable, `delayMs` 600. Keyed on Derek leaving, not on a long delay from the wipe: a delayed mapping checks its condition when scheduled and again when it fires, so a long delay lets a player who walks out after the wipe skip the bark with nobody covering. Here both checks see the same room state, and Kevin speaks once Derek is gone. Display delay only.
- Three disjoint cases on the one event `npc_left:derek_lawson_walkon`, one row each, each appended last on its own NPC: Kevin speaks (player in the IT room, Kevin up); Kevin is KO'd, so HaX texts (S4 row a); the player has left the IT room, so HaX texts (S4 row b). Exactly one fires.
- bark: "He's just wiped the server room door log. My flagged entries, the lot. Right in front of me."
- One new Kevin clip.

## S4: HaX (erb agent_0x99 mappings)

- T1 (`global_variable_changed:m01_derek_walk_seen`, text "Derek's just pulled the server room door logs...", ~1344-1348): condition becomes `"false"`, `_comment` says why. Index kept.
- Floor-clear text (`global_variable_changed:m01_floor_cleared`, ~1301-1303): text becomes "Derek's sent his colleagues home. He wants the floor empty. Keep moving." Condition unchanged, on purpose: the text is a no-walk fallback. Under A the walk sets `m01_derek_walk_seen` on nearly every route before Fatima's beat, so the `!globalVars.m01_derek_walk_seen` clause stops it firing there, and it only speaks when the player reaches the floor-clear without the walk. Say so in the `_comment`, and update the `_comment` (it says T1 has already said it). Also update Fatima's `_comment` (erb ~1516, see S2). Text thread, not voiced.
- Append LAST (after the entropy_reveal_read aborted-outcome row ~1364-1368), two rows, same event `npc_left:derek_lawson_walkon`, same text, both onceOnly, `delayMs` 3000, text "Derek's just wiped the server room door log." Text thread, not voiced. Mapping conditions allow `&&` only (no brackets, no `||`; npc-manager.js safeEvaluateCondition), so the either-or is two rows:
  a. condition `globalVars.m01_door_log_wiped === true && globalVars.kevin_ko === true` (Kevin cannot speak).
  b. condition `globalVars.m01_door_log_wiped === true && globalVars.kevin_ko !== true && globalVars.m01_player_in_it_room !== true` (the player left, so Kevin's whenPerceivable bark would not play).
  With Kevin's S3 row they cannot overlap: a needs kevin_ko true; b needs it not true and the player out; Kevin needs it not true and the player in. [builder: confirm] HaX's mapping list receives npc_left (same shared dispatcher as Kevin).
- Proof: HaX sends no other line about logs in the 15 s after the wipe; with Kevin KO'd, row a fires once; with the player out of the IT room when Derek leaves (including walking out during his stand or walk-out), row b fires once and Kevin is silent; with Kevin up and the player in the room, only Kevin speaks.
- Size S.

## P1: Derek's bounce gate (row 7; erb agent_0x99, `conversation_closed:derek_lawson`, ~1021-1029)

Condition becomes `globalVars.server_room_entered === true && !globalVars.entropy_reveal_read && !globalVars.derek_confronted` (was `found_casualty_projections`). Text unchanged: "Derek won't engage until you have the ENTROPY Network Architecture file. It's in the encrypted archive in the server room; the key is on the attack server." Fires on the first bounce after the player has stood in front of the archive, so it is a next step, not a spoiler; onceOnly stays unspent for earlier bounces. VM flags stay required. The same pointer also exists as the opt-in what_now branch (P3); one is pushed and one is asked for, so the one-teller rule holds.
Tests: test/js/password-lockout-persist.test.mjs:146-148 and test/fixtures/deduction_t5/m01_first_contact.rooms.json:2276-2280 quote this row (re-record m01 only). [builder: confirm] test/js/m01-blind-fixes.test.mjs:38, m01-derek-stale-hub.test.mjs:36 and person-chat-seeded-restart.test.mjs:53 do not assert this condition. r14_derek_too_early reads ink only. Size S.

## P2: the Architect's letter: no change

The late variant already exists (erb ~1012-1020). The safe letter must not set entropy_reveal_read (it opens Derek's confrontation without the VM flag). The safe-open text (erb ~946-955) gives the letter its moment; no pickup text.

## D1: Derek's bounce opener is state-aware (derek ink, insufficient_evidence, line 98)

Before: `Oh, you must be the IT contractor. Security audit, right?`
After: `{m01_derek_walk_heard: You again. Found anything in my server room, or just wandering? | Oh, you must be the IT contractor. Security audit, right?}`
(same inline form as derek:start line 61; m01_derek_walk_heard is already a VAR, line 25). Under option A more players meet the twin before the first bounce, and Derek would otherwise greet them as a stranger. One new Derek clip. The default branch keeps the exact old text, so test/js/m01-derek-stale-hub.test.mjs:26 and person-chat-seeded-restart.test.mjs:48 keep passing; [builder: confirm] and add a case for the new branch. New route r74_derek_bounce_walk_heard (walk_heard true and false).

## S5: the cost named at the end (debrief ink, evidence_review)

After the chain lines (~167-171) and before the branch at ~173 insert:
```
{not player_launched_attack and m01_door_log_wiped and not doc_it_incident_log:
    Agent HaX: Derek wiped the door log before we copied it. Those night entries are gone from the system.
}
{not player_launched_attack and m01_door_log_wiped and doc_it_incident_log:
    Agent HaX: Derek wiped the door log, but the entries are still in Kevin's paper log.
}
```
`VAR m01_door_log_wiped = false` beside the synced globals. Off the launch route (t2). The second line is O2. New route r73_debrief_door_log: both lines plus the silent case (no wipe). Routes r19, r19b, r61, r69 must still pass. Two HaX clips (one plays per player).

## P3: what_now only (phone ink, `=== what_now ===`, ~453-470)

Both Maya items are dropped: #497 made HaX never name the informant first (briefing:questions, "If you work out who, protect them."), and `+ {talked_to_maya} [What about Maya?]` (~446) is already gated. Do not touch general_advice.

Replace the final `- else:` branch (~467-468, "Derek's our primary suspect, but gather proof before confronting.") with, in this order:
```
- server_room_entered:
    Get that encrypted archive in the server room open. That's what puts Derek away.
- else:
    Derek's our lead suspect. We need proof before you go near him.{not talked_to_kevin: Start with Kevin in IT.}
```
Matches the briefing ("lead suspect"); never "He's ENTROPY". Opt-in only (the player asked). There is no `ssh_flag_submitted` branch: the flags run ssh, linux, sudo (phone ink 32-34, 196-200), so the first flag does not open the archive and the line would be false for most of the VM stage; it would also overlap the ssh_help nudge landing in batch 2. Phone hub choices carry no `#place_call`, so this is the text thread: 0 clips.
Routes: update r57_what_now_on_hub step 7 (quotes "primary suspect"); new r72_what_now_states covering the two branches.

## P4: report and debrief cuts (row 2)

The Sarah-to-IT chain stays whole (every link is opt-in and teaches reading a room; cutting one hands over the code). Cuts only:
- phone shatter_casualties (~493): delete "I'm reading their projections now." (falls through to shatter_reaction).
- phone people_at_stake (~516): delete "People in the segments ENTROPY treated as statistics, and everyone downstream when switchboards flood and seconds decide outcomes."
- phone updated_objectives (~506): "New priority: stop Operation Shatter before those messages go out. Derek's the one who can stop it." (the proof is already in hand: the report only opens after the archive). Or cut the second sentence entirely. [builder: confirm] pick the cut if it reads better in the route.
- debrief close_call (~154): delete "If our AI hadn't flagged those data collection patterns, if you hadn't found the documentation..." AND rewrite line 156 "But you did. And those people will never know how close they came." to "And those people will never know how close they came." (156 would otherwise orphan "did"). One HaX clip, replaces a clip.
- debrief evidence_partial_projections (~216): delete "The critical evidence is secured. That's what matters for prosecution."
Routes: r57 step 7 (above), r10 step 6, r33 and r34 (quote "I'm reading their projections now", "New priority...", "People in the segments ENTROPY..."). No route quotes "data collection patterns", "critical evidence is secured" or "But you did". The phone report and what_now are text thread: 0 clips.

## Voicing

Kevin 1 (S3). Derek 1 (D1). HaX debrief 3 (S5 two lines, one plays per player; close_call 156 rewrite). Total 5 clips, one of which replaces an existing clip (close_call), so 4 net new. Text thread, 0 clips: the two S4 HaX wipe rows, the floor-clear rewrite, the phone what_now and report cuts. Run npc-dialog-review on the new lines before TTS.

## Size and risk

| Slice | Size | Risk | New clips |
|---|---|---|---|
| S1 station variants | S | low; live proof owed | 0 |
| S2 walk moves (O1 A) | M | medium (guard rows, camera proof) | 0 |
| S3 Kevin bark | S | low | 1 Kevin |
| S4 HaX retire, rewrite, fallback | S | low | 0 |
| P1 bounce gate | S | low | 0 |
| P2 letter | none | none | 0 |
| D1 Derek opener | S | low | 1 Derek |
| S5 debrief line | S | low | 2 HaX |
| P3 what_now | S | low | 0 |
| P4 cuts | S | low | 1 HaX |

## Owner calls

- O1: move Derek's walk-on to the IT room (A, recommended), add a second twin for the thorough route only (B), or keep the main-office walk and add only the wipe (C, smallest; leaves row 5 at 3 on the thorough route).
  What A gives: one beat on both routes, reuses the voiced line, Derek, the screen and Kevin in one room.
  What A loses: on the brisk route today the twin walks through the main office before the staff leave, so "the staff leave because Derek just walked through" has an on-screen cause. Under A the player is in the server or IT room while he crosses the main office, and sees only Fatima say it (the HaX floor-clear text is the backup). The Fatima beat runs 11 s after the player's first main-office entry after the server room, so it still follows Derek's visit in time.
  [diagram: IT room and main office, walk-on path A vs current] (MI1 to fill: main office has the IT room to the east and the break room to the west; show the twin's path today and under A)
- O2: S5's second line ("Derek wiped the door log, but the entries are still in Kevin's paper log.", when `m01_door_log_wiped and doc_it_incident_log`) rewards carrying Kevin's paper log. Yes (recommended) or the first line only. Without the read flag, the first line plays for any player who wiped-and-did-not-carry, even one who read the screen first; that is accepted (reading is not keeping).

P1, P3, P4 and D1 are taken as clearly better and are not on the form.

## Open ideas (not in this build)

- Arrest ending (owner call, not in this build). PX found the arrest reads as anticlimactic: Derek does not resist and the device drops into the inventory with no scene. One cheap option with existing features: a short Narrator beat after choice_arrest ("Backup arrives. Two agents take Derek out through the front.") and a visible consequence: Derek (the break-room NPC) goes `setVisible: false` once backup arrives, on a delayMs that lands after the Narrator line. No new art, no new clip beyond the Narrator line.
- Ops-log row for the wipe, once an engine action to write an authored row exists (A24).
- Debrief inconsistencies from STORY_FACTS section 9 are listed, not planned.
