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

## R7 third try (Haiku driver): R7a and R7b PASS, R7c not run

Status: R7a and R7b driven through "Bring me in", the warning and the credits, with the credits lines read. R7c not created: handover at the context guard. Output: `tmp/handover/missions/m05_office_delta/runs_r7/` (`games.txt`, `session_24595.jsonl`, `session_24599.jsonl`, `shots/r7a_phone.png`, `shots/r7a_hax_text.png`).

Setup: the recipe's R7 seed as written (no `--start-room`; `flag1_submitted` to `flag4_submitted` set; the 21 `--complete-task` tasks; `hear_debrief` open; `mission_complete` not seeded). Static check: 0 errors, 58 warnings. Keyless server on 3876, PID 3020275 (ruby), stopped by that PID.

| Check | Result | Evidence |
|---|---|---|
| Mission check: scenario name "Break escape", room `server_room` present | PASS (24595, 24599) | `window.gameScenario`, `rooms` |
| Ending gate: "Bring me in" reaches the warning | PASS (both) | Previous blocker (flag globals) gone with the seed fix |
| R7a: `qdc_staff_struck` false before the hit | PASS | read false |
| R7a: one real punch on Niamh, no KO | PASS | HP 100 to 90, `hostile` true, `ko` false; first `combat.punch()` after `moveToNear` did not register, the next approach step did |
| R7a: `qdc_staff_struck` and `qdc_staff_upset` true | PASS | both read true |
| R7a: HaX text once | PASS | Agent HaX thread shows "Leave QDC's staff alone. They've done nothing to you." once (`shots/r7a_hax_text.png`); `getConversationHistory` returns nothing, as before |
| R7a credits: "QDC STAFF: struck, on your account"; no "Nobody on staff hurt" | PASS | Credits label log, Quantum Dynamics staff section; score 84/100 |
| R7b: Owen knocked out, KO line, no STRUCK | PASS | Six approach-and-punch rounds plus six more; Owen 100 to 0, `ko` true; credits "OWEN GALLAGHER: concussion, on your account"; no STRUCK and no "Nobody" line; score 86/100 |
| R7b: `qdc_staff_struck` after a KO | Note | Global reads true after the KO. The credits rule still shows no STRUCK line, so the credits are right; the global name is misleading if anything else reads it |
| Ending warns before the debrief and lets the player finish up | PASS (both) | HaX call first ("The package manifest's still there." then "Bring me in." / "Not yet. I'm still looking."), then "On my way.", then the overlay "BEFORE THE MISSION ENDS" listing the open optional objectives (7 in R7a, 6 in R7b, "+2 more" / "+1 more") with "Keep going" and "End the mission now" |
| "Bring me in" opens the debrief | PASS, one step later | "End the mission now" sets `mission_complete` and the phone then runs a narrator debrief (`closing_debrief_trigger`, about 60 lines, a few choice points) before credits |
| `conversation_closed:agent_0x99_debrief` starts credits | Not as written | The debrief ran through `closing_debrief_trigger` (person-chat), not `agent_0x99_debrief`. Credits did start after it. The recipe's event name is wrong or the trigger changed; not checked in code |
| `endingCheck.openOptional()` before "Bring me in" | Read | R7a: 7 open. R7b: 6 open (`find_door_log` done) |

Confusing points, in the driver's view:
- The first call warning is cryptic ("The package manifest's still there.", "His upload schedule's still on the desk.") and does not name what is left. The overlay does name it, so the player gets two warnings in a row ("Bring me in" on the call, then the overlay), and the second one carries the useful list.
- Niamh hits the player on the way out of the break room (100 to 70 in R7a). Leaving hostile staff costs about 30 HP.
- The seed's `--set` skips several mappings (the NOTE lines from new-game: `agent_0x99_handler` on `final_choice` and `torres_identified`, `recruiter`, `patricia_phone`, `david_torres`). The debrief and the HaX call still worked here, but this is seed behaviour, not played through.
- The debrief is long: about 60 narrator lines with "Skip" as the only control, and it runs before credits in both games.

Not done: R7c (nobody touched; expect "Nobody on staff hurt" and no STRUCK line). Same seed; next driver creates one game, uses the same route with no punch, and reads the credits lines.

Games created: 24595 (R7a), 24599 (R7b). R7c: none.
Drivers: 3032663 (24595, session closed with `session-stop.sh`), 3211588 (24599, closed). Wrapper PIDs 3032679 and 3211597 gone. Server 3020275 stopped. No playtest driver of mine remains; the other `playtest-session.js` processes belong to other sessions on 3872 and 3874.

## R7c (16 Dec, Haiku live driver): nobody touched

Game 24606 (mission id 50, scenario reads "Break escape", room `break_room` present). Recipe R7 seed exactly, no `--start-room`. Keyless server on 3872, puma PID 3558595 (stopped at the end of this run). Session driver PID 3560657. Session log: `tmp/handover/missions/m05_office_delta/runs_r7c_r5a/session_24606.jsonl`.

- Before the step: `endingCheck.openOptional()` returned 7 open: talk_to_lisa, talk_to_dr_halloran, find_door_log, find_vetting_file, find_entropy_pamphlet, find_journal, find_medical_bills.
- Nobody touched: no punch, no KO, no interaction with staff. Route: phone, HaX thread, "I'm done here. Bring me in."
- HaX call: "The package manifest's still there." then "Bring me in." then "Front entrance. Walk like you work there." then "On my way."
- Warning overlay "BEFORE THE MISSION ENDS" appeared after the call and before the debrief. Text: "You have done what the mission needs. 7 optional objectives are still open:" with five listed and "+2 more", then "Keep going" and "End the mission now". Shot `shots/r7c_warning.png`.
- "End the mission now" ran the narrator debrief (HaX person-chat, one choice point answered with option 1). Skip was pressed to move lines along.
- Credits: label "MISSION COMPLETE", then the case lines, then "── QUANTUM DYNAMICS STAFF ──", "Nobody on staff hurt", "The Architect remains at large...", "SCORE 84 / 100". Shot `shots/r7c_credits.png`.
- No "STRUCK" line anywhere in the credits. Quoted staff lines: "Nobody on staff hurt".

Result: PASS. "Nobody on staff hurt" shown, no STRUCK line, warning shown before the debrief.
