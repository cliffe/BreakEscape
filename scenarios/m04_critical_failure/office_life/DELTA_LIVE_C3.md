# DELTA live proof, Run C3 (night crew punch), 16 Dec

Branch feat/m04-office-delta, head 64e390aef7. Keyless server on 127.0.0.1:3874 (puma PID 704215). Validator: 0 errors, 41 warnings.
Output: tmp/handover/missions/m04_office_delta/runC3/ (games.txt, session logs, shots). Handed over at the token limit; C3.2 and C3.3 incomplete.

## Games

- 24504: first attempt. Punch on Sam landed on Gareth (see below). Player killed by Cipher. Respawned, abandoned.
- 24509: clean retry, used for C3.1.

## C3.1 (PASS, game 24509)

- Before: sam_whitlock HP 100, hostile false. night_crew_struck false.
- One punch on Sam (player 24 px from Sam, 73 px from Gareth, facing Sam).
- After: Sam HP 100, hostile false. Bridge log has npc_shrugged_off:sam_whitlock, then one global_variable_changed:night_crew_struck. HaX thread holds "Those are site workers, not ENTROPY. Keep your hands off them." once (count 1). Shot: runC3/shots/hax_text.png.

Finding, game 24504: punch landed on Gareth, not Sam. Log had npc_shrugged_off:gareth_price (seq 231) and night_crew_struck flipped anyway. Sam stayed at 100 HP. Which NPC takes the punch depends on the player's facing and position, not on moveToNear's target. Brief should say so.

## C3.2 (INCOMPLETE, game 24509)

- Gareth at 100 HP after the punch, no npc_shrugged_off:gareth_price in the log. The punch did not land on him. Facing was up or left after each approach, and the path to his west side went around furniture.
- Thread count still 1 after the attempt. Not a pass and not a fail: the punch never reached him.

## C3.3 (NOT RUN)

## Other findings with numbers

- Game 24504: entering battery_hall_1 opens the Cipher person-chat. Choice 1 ("Regulator. Albion's expecting me.") ends with him turning hostile ("He drops it and squares up"). He took the player from 100 to 0 HP with no escape, and the game-over screen blocked input. Respawn returned to main_entrance with globals kept.
- Game 24509: entering battery_hall_2 opened the Relay person-chat (no chat in 24504 on entry). Choice 2 ("Then we do this the hard way") turned Relay hostile (HP 100). The driver chose index 2 by mistake; index 1 was intended.
- Both chats are scripted, so the hostility may be intended. Recorded for the orchestrator.

## Deviations from the recipe

- Setup unlocked battery_hall_1, battery_hall_2, operations_office and scada_control_room (game 24509). Halls were not reachable from main_entrance without the ops office and SCADA room.
- The first session's drain call cleared the bridge log before it was saved. The shrug-off evidence is in runC3/session_24504.jsonl, not in a drained record.
- Shot hax_text.png was overwritten by the game 24509 shot (the game 24504 attempt showed the game-over screen).

## C3 rerun (C3.2-C3.4), 16 Dec

Branch feat/m04-office-delta, head 2278a33f59. Keyless server on 127.0.0.1:3878 (puma PID 1155634, stopped). Validator: 0 errors, 40 warnings. Output: tmp/handover/missions/m04_office_delta/runC3b/ (games.txt, session_*.jsonl, shots/, drain_*.json). Games: 24539 (C3.2, plus set-up punch on Sam), 24544 (C3.3). Driver PIDs 1162627 (24539) and 1208449 (24544), both closed; no playtest-session drivers left.

Status: C3.2 PASS. C3.3 BLOCKED (alarm route not found). C3.4 NOT RUN.

### C3.2 (PASS, game 24539)

- Set-up, not a C3.1 re-run: one punch on sam_whitlock from a straight side (player facing right, 19 px). First punch returned {} with no change; second punch landed. Sam HP 100, not hostile, `npc_shrugged_off:sam_whitlock`, `global_variable_changed:night_crew_struck` (one), HaX crew text count 1.
- C3.2 punch on gareth_price: player facing left, 24 px, Gareth at 100 HP, not hostile, `npc_shrugged_off:gareth_price` in the drain (drain_c32_gareth.json). HaX crew-text count after the punch: 1 (`window.npcManager.getConversationHistory('agent_0x99')` filter). Shot: runC3b/shots/hax_text_c32.png (phone open on the HaX thread, then closed).
- Facing: the first two approaches left the player facing down-left (diagonal) and the punch did nothing. Walking east along Gareth's row, then back west, gave dir "left" and the hit. Brief note: a straight final step matters more than the approach side.
- Cipher, battery_hall_1: the first entry (game 24539) opened no chat. On the return walk a person-chat opened with Cipher (line "Hey. Hey! This bay's locked off..."). Three choices: "1. Regulator. Albion's expecting me.", "2. Put the radio down.", "3. Hall 2 is venting." I picked none; closed with `{"cmd":"mg","action":"close"}`. Cipher stayed at 100 HP, not hostile. Rerun on the second entry in 24544 did not occur (no entry).
- Relay, battery_hall_2: person-chat opened on entry, closed with the same X close. Not hostile at 100 HP.

### C3.3 (BLOCKED, game 24544)

- Gate: `vance_crew_sound` (sets crew_warned) in scenarios/m04_critical_failure/ink/m04_npc_robert_vance.ink is reached from hub choices at about lines 436-440 and 692-695. The option text is elided in scenario_grep output, and the gating lines sit above the context I read.
- Route tried (game 24544): "Just doing the job" > "maintenance" > "contractors in lately" > "OptiGrid technicians" > "talk about what's really going on" > "You deserve the truth" > "Deadly serious" > "I can stop it" > "into the halls" (opens RFID clone, Save completes, vance_card_cloned true) > "Right. Going." Reopened, hub offers "What should I be doing right now?" and "Stay on the ops desk", which loops (exhaustedBranches true). No alarm option appeared.
- Game 24539 route (earlier): explore:true committed the RFID clone; I closed it without saving. Not a C3.3 game.
- Note: the clone minigame had no "Darkside" control (clickText returned no-control-matching); "Save" worked directly.
- Next step: read the ink conditions above m04_npc_robert_vance.ink lines 436 and 692 (scenario_grep -C 12 on the hub knot name, narrow). Then find the state that makes the crew options show, reseed or repeat in a fresh game, and talk to Vance until the alarm option appears. Then check npc_left_post:* for sam_whitlock and gareth_price. If the walk-out breaks, report at once (recipe fallback).

### C3.4 (NOT RUN)

Seed from the recipe is unused so far. Run it in a fresh game after C3.3.

### Findings

- Hub logic: Vance's hub options change after the first visit. Once the first hub options are used up, reopening gives different options. Use fresh games for hub routes.
- Converse explore mode commits real choices (it picked the RFID clone without being asked). Use named choices.

## C3.3-C3.4 rerun 2 (game 24548), 16 Dec

Output: tmp/handover/missions/m04_office_delta/runC3c/ (main tree; session_24548.jsonl, drain_*.json, shots/).

- Game 24548, seeded with anomaly_detected and vance_is_ally. Named route through to "Sound it. Get them out." in Vance's talk.
- crew_warned passed: crew_warned, clock_started, crew_warned_early, aes_staff_off, ops_kettle_off and aes_staff_evacuated all false to true (drain_after_alarm_c33.json, seq 222 onward).
- Walk-out not seen in about 3 min: no npc_left_post event, and sam_whitlock and gareth_price read (1504,371) and (1456,371) in battery_hall_2 on every poll. Shot: runC3c/shots/c33_after_alarm.png.
- C3.4 not run.

### Diagnosis: not a bug, the check was wrong in three ways

1. The alarm was sounded in the ops office before the player had ever entered Hall 2 (first `room_entered:battery_hall_2` is seq 277/278, after crew_warned at seq 222). An NPC's `global_variable_changed:crew_warned` walkOut mapping (erb :2804, :2826, :2846) only exists once the room has loaded (the erb comments at :2806, :2828, :2848 say so). With Hall 2 not loaded, nothing walks. On first entry the catch-up mapping `room_entered:battery_hall_2` with `crew_warned === true` runs `setVisible: false`. Design as built: the crew left while the player was elsewhere; the player finds an empty bay. No walk, so no event.
2. Wrong event. A walkOut ends with `npc_left:<id>` (npc-walk.js :803), never `npc_left_post`. `npc_left_post` is the needs system's leave-post event (npc-needs.js :3694). The two `npc_left_post` rows in the log are Ibrahim and Joanne going to the kettle.
3. Wrong signal. `npcNeedsSystem.world.npcPos` returns the home cell. `hideAndHome` (npc-walk.js :789-799) puts a walked-out or hidden NPC back at its home position, so (1504,371) and (1456,371) are what a hidden crew reads too. Visibility is the signal: `window.npcBehaviorManager.behaviors.get(id).sprite.visible`, and `window.gameState` hidden flag via `window.npcManager.isHiddenByMapping(id)`.

Existing node coverage: test/js/m04-crew-records.test.mjs :129 asserts each hide/show mapping has a `room_entered:battery_hall_2` twin, which is exactly the path 24548 took. No scenario change and no new test needed.

### What C3.3 should do next (recipe updated)

- C3.3a (visible walk-out): fresh seeded game; walk into Hall 2 first so it loads (the Cipher and Relay chats open on entry, close them with the X); go back to the ops office; sound the alarm; poll up to 90 s for `npc_left:sam_whitlock`, `npc_left:gareth_price`, `npc_left:dee_bay` and sprite.visible false.
- C3.3b (catch-up): the 24548 order. Expect sprite.visible false on first entry, and no `npc_left` events. Record that 24548 already passes this, on the visibility reading, once the three sprites are read.
