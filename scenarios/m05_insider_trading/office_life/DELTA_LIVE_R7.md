# m05 office delta: live proof R7 (credits), BLOCKED

Driver: Haiku live-proof agent. Status: BLOCKED at setup. The permission classifier denied the session start (`tools/playtest/session-start.sh`) for game 24580, so no input was sent to any game. Nothing below was observed in play.

## Setup done

- Static check: `ruby scripts/validate_scenario.rb scenarios/m05_insider_trading/scenario.json.erb --office-summary` gives 0 errors, 58 warnings (as the recipe expects).
- Keyless server on port 3876 from this worktree, puma PID 2812744. Confirmed up, then stopped by that PID. `ss` shows :3876 closed afterwards.
- Output folder: `tmp/handover/missions/m05_office_delta/runs_r7/` (holds `games.txt`, `newgame_raw_r7a.txt`, `shots/`, `drivers/`; no session log, since no session started).

## Games created

| Run | Game id | Driven | Note |
|---|---|---|---|
| R7a | 24580 | No | Created with the recipe seed (`server_room` start, 21 `--complete-task`, `closing_debrief_trigger` carried). Not driven. |
| R7b | not created | No | Blocked before creation. |
| R7c | not created | No | Blocked before creation. |

`new-game.sh` printed these WARNINGs for R7a. They come from the recipe seed, not from a driver error, and they matter for the route to credits:

- `torres_seen` (`main_corridor`, 4 mappings), `lisa_park` (3), `thandiwe_moyo` (6), `niamh_doherty` (4), `bernadette_lyons` (5), `patricia_morgan` (1) and `david_torres` (25) are outside the start room. Their mappings will not register in a game started in `server_room`. The helper says only a start in `reception_lobby` can carry them.
- This could make the credits route differ from the walkthrough. A run that reaches credits should check that the debrief still fires, so this needs checking in R7a.

## Checks

| Check | Result | Evidence |
|---|---|---|
| R7a: `qdc_staff_struck` true by one real punch on Niamh, no KO | NOT CHECKED | Not driven (session denied). |
| R7a: "QDC STAFF: struck, on your account" shown | NOT CHECKED | Not driven. |
| R7a: "Nobody on staff hurt" not shown | NOT CHECKED | Not driven. |
| R7a: ending warns before the debrief and lets the player finish up | NOT CHECKED | Not driven. |
| R7a: `conversation_closed:agent_0x99_debrief` starts credits | NOT CHECKED | Not driven. |
| R7b: Owen knocked out, KO line shown, no "STRUCK" line | NOT CHECKED | Game not created. |
| R7c: nobody touched, "Nobody on staff hurt" shown, no "STRUCK" line | NOT CHECKED | Game not created. |
| Credits lines read from `#bv-cr-label` | NOT CHECKED | No credits reached. No credits lines read. |

## Handover

- Done: static check, server up and down, game 24580 created and recorded.
- Left: start the session for 24580 (`session-start.sh --url http://127.0.0.1:3876/break_escape/games/24580 --log <runs_r7>/session_24580.jsonl`), then R7a, and then create and drive R7b and R7c.
- Not answered: whether the ending warns before the debrief, and whether the route to credits is confusing. Both need a live run.
- Permission: the classifier denied `tools/playtest/session-start.sh` (a Bash call, auto mode). Per the brief, I stopped and did not try another route. The owner needs to decide whether that call is allowed for this run.
