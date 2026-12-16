# m05 office delta: live proof R7 (credits), BLOCKED at the ending

Driver: Haiku live-proof agent. Status: R7a driven to the ending gate and refused; R7b and R7c not created. No credits lines were read, so the credits checks are NOT CHECKED.

## Setup

- Seed: the recipe's R7 seed with `--start-room server_room` and `--carry-npc closing_debrief_trigger` dropped (owner's call). Every `--unlock`, `--set` and `--complete-task` kept (`server_hallway`, `server_room`, `data_center`, `break_room`, `open_office_area`; `final_choice=turn_double_agent`, `torres_identified=true`, `torres_sighted=true`; 21 `--complete-task`). `hear_debrief` left open. `mission_complete` not seeded.
- Static check: `ruby scripts/validate_scenario.rb scenarios/m05_insider_trading/scenario.json.erb --office-summary` gives 0 errors, 58 warnings.
- Keyless server on port 3876 from the worktree. Listener PID 2857301 (ruby). Stopped by that PID with `tools/playtest/stop-keyless-server.sh 3876`; `ss` shows no listener on 3876 afterwards.
- Output folder: `tmp/handover/missions/m05_office_delta/runs_r7/` (`games.txt`, `session_24583.jsonl`, `shots/r7a_hax_text.png`).
- Session start was not denied this time. The session was started without `--flags` (the brief's command shape has none). The new-game output printed a `FLAGS_XML` line that my output filter hid, so `flagsConfigured` was 0 and `flagsUsed` was 0.

## Games created

| Run | Game id | Driven | Note |
|---|---|---|---|
| R7a | 24583 | Yes, to the ending gate | Session closed; 93 commands. |
| R7b | not created | No | Same seed, so the same ending gate is expected. Stopped on purpose (see Handover). |
| R7c | not created | No | As R7b. |

Earlier attempt game 24580 is not driven and is not part of this run.

## Checks

| Check | Result | Evidence |
|---|---|---|
| Mission check: scenario name reads "Break escape" | PASS | `window.gameScenario.scenarioName` for game 24583. |
| Mission check: room ids exist | PASS (partial) | `reception_lobby`, `main_corridor`, `break_room` entered by id. `server_room` not entered, so not checked. |
| R7a: `qdc_staff_struck` false before the hit | PASS | Read as false before the punch. |
| R7a: one real punch on Niamh, no KO | PASS | Niamh HP 100 to 90, `hostile` true, `ko` false. The first `combat.punch()` after `moveToNear` did not register; the next approach step (`moveToNear` again) registered it. |
| R7a: `qdc_staff_struck` and `qdc_staff_upset` true | PASS | Both read true after the hit. |
| R7a: HaX text "Leave QDC's staff alone. They've done nothing to you." once | PASS (phone UI) | `npcManager.getConversationHistory('agent_0x99')` returned 0 texts (history empty, as the reset note warns). The phone list and thread show the line once. Shot `shots/r7a_hax_text.png`. |
| R7a: credits line "QDC STAFF: struck, on your account" | NOT CHECKED | Credits not reached. |
| R7a: "Nobody on staff hurt" not shown | NOT CHECKED | Credits not reached. |
| R7a: `endingCheck.openOptional()` before the ending | PASS | Returns 7 open optional tasks: `talk_to_lisa`, `talk_to_dr_halloran`, `find_door_log`, `find_vetting_file`, `find_entropy_pamphlet`, `find_journal`, `find_medical_bills`. |
| R7a: ending warned before the debrief | NOT CHECKED | No in-game warning seen. The HaX reply to "Bring me in" was a refusal, not a warning (see Finding 1). |
| R7a: player can finish up before the debrief | NOT CHECKED | Debrief never opened. |
| R7a: `conversation_closed:agent_0x99_debrief` starts credits | FAIL | The debrief did not open. "Bring me in" was refused (Finding 1). |
| R7b: Owen knocked out, KO line shown, no STRUCK line | NOT CHECKED | Not created. |
| R7c: nobody touched, "Nobody on staff hurt" shown | NOT CHECKED | Not created. |

## Finding 1: the ending refuses the seeded state (blocker)

After "I'm done here. Bring me in." HaX answered on the call: "Not yet. The research server isn't finished. All four flags in the drop-site, then I'll pull you out."

- `flag1_submitted` to `flag4_submitted` read false. `--complete-task submit_flag1..4` marks the tasks done but does not set these globals, so the hub's gate reads false.
- The session had no flags configured (`flagsConfigured` 0), so no flag could be typed into a station in this run.
- The seed the brief asks for cannot reach the ending as written. Fixing it is an owner call: either add `--set flag1_submitted=true` through `flag4_submitted=true` (and any other gate the scenario reads), or start the session with `--flags <FLAGS_XML>` and submit the four flags at their stations.

## Other things seen on the way

- Niamh's hit made her hostile. Player HP went from 100 to 70 while leaving the break room (no KO). The player walked out of the room straight after the hit.
- "Where do I stand?" (HaX) names the four drop-site flags as the next step. It does not name a room, so the flags route is clear enough.
- Standalone, the player has no way to submit flags. The "research server isn't finished" line reads like a puzzle the player could still solve, which is confusing when no flag can be typed here.
- The HaX history reads empty after a run that has shown the message, so the phone is the reliable place to read texts.

## Handover

- Done: static check; server up and down by PID; game 24583 created, recorded and driven to the ending gate; session closed.
- Not done: R7b and R7c. Same seed, so the same gate is expected. Creating them now would only add two more games that cannot reach credits. Waiting for the owner's seed call (Finding 1).
- Not answered: whether the ending warns before the debrief (the optional list exists; no in-game warning seen), and whether the route to credits is confusing once the gate is passed.
- Permissions: no denials in this run.
- PIDs: server 2857301 (stopped). Driver 2862314 (session 24583, closed with `session-stop.sh`). No playtest driver of mine remains; the other `playtest-session.js` processes listed by `ps` belong to other sessions on ports 3870, 3874 and 3872.
