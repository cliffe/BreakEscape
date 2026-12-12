# ca16 Ken r2 fixes: proof 2 (12 Dec)

Branch `ca/ca16-ken-fixes`. Build commit `d6ae7debc0` (Hana row), on top of `9a3a6a2f48`.
Keyless server :3834 from the worktree (PID 1080426), game 22040 (own new row, ca16_insider_risk, sprite female_office_worker_v2 via BE_SPRITE), headless session 22040 (PID 1112316). Both closed by PID; :3834 confirmed free.
Driver: `driver.sh` (sends one JSONL command at a time through tools/playtest/cmd.sh), `stage1_cmds.jsonl` and `stage2_cmds.jsonl` (the earlier replay lists with output paths moved), plus a few manual commands (below). Logs: `run.log`, `session.jsonl`. `run1_aborted.log` / `session_run1_aborted.jsonl` are game 22035, abandoned: the stick had not been picked up (the old driver's `interact` ran from out of range) and Ross's desk window had closed.

## Route (real end path, no globals seeded)
Kiosk choices, Ross's desk (picked up mug, photo, stick, pass, notes by moveToNear + interact; mug, photo AND the stick put in Ross's box, pass to IT returns, notes to the handover folder; `ca16_ross_usb_to` read back as `box`), seat stage, "Go out to the office", Craig (answered), client list dropped in the waste (`ca16_list_to=waste`, which completes week 2, `ca16_w2_done=true`), Samira talk (real tap walk), Defend form (report built and checked), inbox of six (Hana: Ring back, ticked "A request to use someone else's login"), Niamh (service desk), kiosk debrief, Finish, ending overlay Keep. The last run stuck at Defend because the stick was never picked up and the Samira/kiosk steps ran out of order; week 2 itself completed as soon as the printout and Craig were dealt with.

## Checks
| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Stick in Ross's box: debrief has "Ross's notes stick" card, no generic "felt reasonable" Ross's-desk card | PASS | `s1_notes_stick.png`; `debrief_text.txt` (card present, "felt reasonable" absent) |
| 2 | Team line "... {n} of this week's messages ..." | PASS: "By reporting or checking 1 of this week's messages rather than acting on them, you warned the team..." | `s2_team_line.png` |
| 3 | Hana's row apart from Reuben's, new wording | PASS. Hana's own review card shows "Not a flag here: A request to use someone else's login." then "Hana was genuine, and checking her first was right: she wanted her own login reset, not to use someone else's, and she accepts the ring-back and the desk." beside "You chose Ring back. Checking first is fine. This caller was genuine, and ringing back confirmed it." Reuben's miss stays on the result sheet ("caught 0 of 1: missed on 'Can I use your login...'") and his own card. | `s3_hana_row.png`; `run.log` |
| 4 | No console/page errors | PARTIAL. No uncaught `pageerror`. The harness drain shows four `console.error` resource-load lines: 404 x2 (URL not reported, not in the Rails log so probably static assets), 403 on GET `/break_escape/games/22040/room/open_plan` (13:27:59, the early enter of the open plan before it unlocked), 422 on POST `.../objectives/tasks/deal_with_printout` (13:28:42). None touches the text changed here; not investigated further. | `drain` reply at end of `run.log` is not kept; figures from the harness drain and `tmp/keyless-3834.log` |

NPC talk: `interact` (approach-click, the walk to the NPC and a tap), not a hand-aimed tap from a chosen side; Samira and Niamh used it. Cooler check skipped as instructed.

## Note on the Hana wording
The label "Not a flag here:" is engine text (inbox-triage-minigame.js, both the review card and the item list) and is untouched. The new line is a per-flag `whyFine.shared_login_request`, which the engine already prefers over its generic "It wasn't one of this message's tells." It repeats "she accepts the ring-back and the desk" once with the existing `secrecy_or_bypass` line; harmless, trim later if wanted.
