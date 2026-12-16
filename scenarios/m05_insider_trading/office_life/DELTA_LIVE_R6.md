# m05 office delta: live run R6 (evening, Bernadette, torres_seen)

Driver: Haiku live-proof agent, 16 Dec 2026. Keyless server on port 3872 from the worktree (PID 2812074, stopped). Headless, throttled to 20 fps (fixed steps on). Output: `tmp/handover/missions/m05_office_delta/runs_r6_r8/` (session logs `session_<id>.jsonl`, shots, games.txt).

Games created: 24579 (R6a, first attempt, not driven past the reveal check), 24582 (R6a, second attempt), 24585 (R6b). No game row was edited. Session logs for each game sit in the output folder.

Harness notes: the scenario name reads "Break escape"; the mission was confirmed by room ids (`break_room`, `server_room`, `main_corridor`). The new-game helper warned that starting in `main_corridor` strands the mappings of break-room NPCs (Bernadette among them). Run R6 is written with that seed, so the warning applies to every R6 check.

- **R6a PASS/FAIL: FAIL (as written).** Game 24579, seed `--start-room main_corridor --unlock break_room --unlock server_hallway --unlock server_room`. Pre-state: `qdc_staff_upset` false. Walk main_corridor to server_hallway to server_room. Evidence: `server_room_entered` false to true (drain: `global_variable_changed:server_room_entered`). No `npc_arrived:bernadette_lyons` event. `roomContents('server_room')` lists no Bernadette, including after a 15 s wait. `ex_late_again` never set. The trigger fired once and was spent.
- **R6a rerun (game 24582, deviation, same seed): FAIL.** Break room visited first, then main_corridor, server_hallway, server_room. `server_room_entered` set, no Bernadette in the server room, `ex_late_again` absent. Bernadette's world position reads `roomId` `break_room`, x -96, y 128, `needs.state` mode `idle`. She is not loaded in the break room (nearby NPCs there were Niamh, Lisa and Thandiwe only). Cause not identified. The break-room visit made her office-life events fire once in game 24579 (`npc_arrived`, `npc_sat`, `npc_use_started:break_espresso`), so her routine works. Her evening reveal does not. Needs a look from the build side and a Sonnet check.
- **R6b-1 (Thandiwe hit, `qdc_staff_upset` false to true): PASS.** Game 24585. `qdc_staff_upset` false to true, `qdc_staff_struck` false to true (drain: `global_variable_changed:qdc_staff_upset`, `global_variable_changed:qdc_staff_struck`, `npc_attacked:thandiwe_moyo`, `npc_hostile_state_changed`). `combat.hp('thandiwe_moyo')` 100 to 90, hostile true.
- **R6b-2 (HaX text once): PASS.** The text "Leave QDC's staff alone. They've done nothing to you." appears once in `agent_0x99_handler` history (3 messages, 1 match) and once in `barkLog()`. The thread id `agent_0x99` returns 0 messages, so the recipe's id gives a false zero here. Shot `shots/r6b_hax_text.png` shows the thread with the newest preview as Owen's line and 3 unread (the text is not in the preview). Worth noting that the thread itself is unclear, see friction below.
- **R6b-3 (Bernadette opens on "I know what you did. Keep your distance, love."): NOT CHECKED.** She never appeared in the server room after the Thandiwe hit (same fault as R6a). Nothing to read.
- **R6b-4 (`ex_late_again` does not play): PASS, but trivial.** `ex_late_again` absent. There was no reveal to suppress, so this proves nothing about the upset gate.
- **R6c (torres_seen, no flags): NOT CHECKED.** Handover reached before this run. `torres_sighted` was listed in `recentGlobals` at bootstrap of game 24579, before any action, and its value was not read. R6c needs it false first, so check that before running.

Fun and friction noticed:
- Thandiwe moves while the player aligns. Reaching a straight-line punch took about 12 calls, because she sat behind a station and `moveToNear` reported her position 20 px off from the world-position read. The recipe's `npcPos` is not the position the approach uses.
- Leaving Thandiwe after a hit cost 20 HP (100 to 80) as she hit back during the exit walk. That fits "leave fast".
- The HaX line lands as a bark and in the thread, but the thread preview shows Owen's line. A player who opens the phone might not see the warning. Possibly a readability point.
- The seed warning (stranded NPC mappings) would hit any playtester who uses `--start-room` outside `reception_lobby`.

Handover: R6c and R8 not run. Game ids to check: 24579, 24582, 24585 (all listed in games.txt).

## Rerun (16 Dec 2026, Haiku live driver)

- **R6c (torres_seen, fresh game, no flags): NOT CHECKED.** Not run in this pass. The driver reached its handover limit after R4 and R8 (games 24601 and 24608, see `DELTA_LIVE_R4.md` and `DELTA_LIVE_R8.md`). R6c needs a new game with `torres_sighted` read false first, a walk into `main_corridor`, and a hit on `torres_seen` mid-walk. Left for the next driver. R6a and R6b were not part of this rerun.

## Sonnet check (16 Dec)

Full record: `tmp/handover/missions/m05_office_delta/sonnet_check/RESULT.md` (main checkout). Server port 3872, PID 3019302 (stopped). Games 24591, 24596, 24598 for this file (24602 to 24604 are R5).

- **R6a: PASS on re-check; the Haiku FAIL was a wrong expectation.** Seed `--unlock main_corridor --unlock break_room --unlock server_hallway --unlock server_room`, no `--start-room`. Bernadette never stands in `server_room`: her home is `break_room` (scenario.json.erb:2213) and the reveal is `setVisible` on her own sprite. Game 24598: `visible:false` in `break_room` before the server room, `true` after `room_entered:server_room`. Game 24596: with Bernadette and Niamh at caffeine 5, `npc_exchange_heard:ex_late_again` and `heard_ex_late_again` fired once. If `break_room` is never loaded before the server room, her mappings are not registered (they register per room, `npc-lazy-loader.js:99-103`, `npc-manager.js:414`), so the reveal waits for the `room_entered:break_room` mapping (line 2229); game 24591 showed this path works. Recipe pass wording should read: Bernadette visible in `break_room`, `ex_late_again` once.
- **R6b-3: PASS.** Game 24598: after one real punch on Thandiwe (`qdc_staff_upset` and `qdc_staff_struck` true) and the server-room trip, Bernadette's talk is one line, "I know what you did. Keep your distance, love.", and closes. With her and Niamh at caffeine 5 for 45 s: no `npc_exchange_heard`, no `npc_use_started`, `heard_ex_late_again` false.
- **Note:** `fireOnlyWhenLoaded` (her main_corridor mapping, line 2230) is read only by the schema and validator; no runtime code under `public/break_escape/js` uses it. Harmless here.
- **R6c:** still not run.
