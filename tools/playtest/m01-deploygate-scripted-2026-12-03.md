# m01 First Contact: deploy-gate scripted regression, 3 Dec 2026

- **Question:** does the full critical path still work on main, with a mid-mission reload, all six optional notes, the abort and the debrief? Regression run: the testers knew the route but earned each secret in game before using it.
- **Build:** BreakEscape main f0f1eeefb, keyless server :3005, headless, throttleFps(20) under load.
- **Game:** 15315 (mission 66), avatar female_office_worker_v2.
- **Testers:** four agents in turn on the same game, each handing over with a state-only note: Haiku part 1 (briefing to Maya), Haiku part 2 (Maya, Derek's office), Haiku part 3 (card, cabinet, computer, personal safe, reload, storage safe), Sonnet part 4 (server room to credits; Haiku kept stopping at budget).
- **Log:** `tools/playtest/m01-deploygate-scripted-session.jsonl` (1238 lines). Flags XML `tools/playtest/m01_first_contact-flags-game15315.xml`.

## verify-run.rb (game 15315, after part 4)

```
game            15315  (mission 66)
created         2026-12-03 00:53:56 UTC
last write      2026-12-03 01:21:44 UTC
played for      1668s of wall clock
current room    "break_room"
unlocked rooms  12: reception_area, main_office_area, it_room, hallway_west, kevin_office, manager_office, hallway_east, maya_office, derek_office, break_room, storage_closet, server_room
unlocked objs   8: main_office_area_bin_7, patricia_briefcase, break_room_bin_2, derek_cabinet, derek_computer, derek_personal_safe, derek_storage_safe, entropy_encrypted_archive
inventory       33 items (Your Phone ... ENTROPY Launch Device)
NPCs met        9: briefing_cutscene, sarah_martinez, agent_0x99, closing_debrief_person, fatima_begum, graham_whitfield, kevin_park, maya_chen, derek_lawson
flags submitted 4: <redacted len=47 sha=2cf55b>, <redacted len=47 sha=0f63f5>, <redacted len=47 sha=79b426>, <redacted len=47 sha=950be4>
globals set     48 (incl. player_aborted_attack, m01_abort_call_rung, ready_for_debrief, start_debrief_cutscene, ending_track_heard)
tasks           29 in objectivesState, 29 completed
score           100
VERDICT: progress recorded — 11 rooms beyond the first, 8 objects unlocked, 4 flags submitted.
```
(Inventory, globals and the per-task timestamps are shortened here; the full output is reproducible with the command.)

## Earned secrets

| Secret | Value used | In-game source | Obtained at (log line) | Earned? |
|---|---|---|---|---|
| Main Office Key | (item) | Sarah, reception | part 1 | yes |
| IT room PIN | 2468 | Kevin's voicemail on the reception desk phone (the maintenance checklist points to it) | part 1 | yes |
| Lock Pick Kit, Server Room Keycard | (items) | Kevin, "take all of it" | part 1 | yes |
| Derek's Office Key | (item) | Patricia's briefcase | part 1 | yes |
| Cabinet and computer | 0419 | Anniversary Card, break room recycling bin ("April 19th", "Derek keys dates month first") | 670 | yes |
| Personal safe | 0319 | "Personal Notes - Safe" on Derek's computer | about 806-810 | yes |
| Storage safe, ssh user | 1337, derek | Encoded Note (1), Base64, decoded in CyberChef | about 946 | yes |
| My Passwords, Server Access Details | (items) | storage safe | about 974 | yes |
| Kali login, target | kali/kali, 172.16.0.2 | Kali launcher; Server Access Details | about 1036-1047 | yes |
| Flags 1-4 | `<flag:1..4>` | prerequisites found (password list, server details, launcher) | 1048-1139 | **no: flag supplied, VM work not possible in standalone** |

Everything up to the flag values was earned; the VM half is exercised, not tested.

## Steps

| Step | Result | Log lines |
|---|---|---|
| Briefing, reception, main office, IT room, Kevin | PASS | part 1 |
| Six optional notes (IT room, Kevin's office, Patricia's briefcase x2, Maya's office x2) | PASS, task completed 00:59:29Z | 99-275 |
| Maya (identity protected) | PASS | part 2 |
| Derek's office, calendar | PASS | part 2 |
| Card, cabinet, computer and its files, personal safe | PASS | 670-902 |
| **Reload checkpoint** (after the personal safe) | PASS: inventory, open tasks, opened objects and globals survived; respawn in reception (intended) | 906-928 |
| Storage safe, password list | PASS | 940-978 |
| Server room, Kali launcher, drop-site flags, archive | PASS | about 1020-1090 |
| Report to HaX, confront Derek (surrender), launch code, ABORT | PASS | 1105-1140 |
| Debrief, credits | PASS, score 100 | 1178-1230 |
| sync, session-stop, verify-run | done | 1231-1238 |

## Debrief and credits (all six notes found, main build)

HaX: "You found everything. The casualty projections. The target demographics database. The complete Operation Shatter documentation." and "Thorough work. You didn't rush past the evidence." Credits: "COMPLETE: All critical documents recovered", score 100. Correct here because all six notes were found; the blind run's B1 (same lines at 5 of 6) is fixed on fix/m01-debrief-evidence (b0c90c101).

## B2 and B4 checked live

- **B2:** the attack_aborted text arrives about 5 s after the abort ("Abort confirmed... Call me when you're ready to debrief."), and the after_abort call rings at about +11 s. If the player lets it ring out, the thread shows "Missed call" with "Call back". Calling back plays the after_abort call as an outgoing call ("They'll be a while, so finish up in there. Call me when you want the debrief."), and the thread then ends on a bare "Outgoing call, 0:25". That matches what the blind tester saw. The debrief cue is in the call's lines and reply option 4 ("Operation Shatter resolved, I'm ready for debrief"), not on the thread row. Minor.
- **B4:** no "Before the mission ends" overlay appeared before the debrief or credits (MutationObserver on #ending-check-overlay caught nothing). The only warning was HaX's debrief call choice "1. On my way." / "2. Not yet. I want to finish up first." Minor; whether that counts as the mission-ending warning is a design question.

## Findings

| # | Severity | Finding |
|---|---|---|
| S1 | minor | B2 confirmed as above: after a missed ring and Call back, the thread ends on "Outgoing call, 0:25" with no visible debrief prompt |
| S2 | minor | B4: no ending-check overlay; the debrief call's "Not yet" choice is the only warning |
| S3 | minor | collect_investigation_docs reads currentCount 0 of 6 in the client after it completed (cosmetic) |
| S4 | doc | SOLUTION_GUIDE says the maintenance checklist gives 2468; in game it points to Kevin's voicemail |
| S5 | note | Derek's computer post-it says only "Anniversary"; a Haiku tester spent two of three tries on words before 0419. The card states the month-first format and the blind tester had no trouble, so not a finding |
| S6 | note | Closing a file viewer on Derek's computer closes the whole desktop (notes viewers return to their container) |
| S7 | note | After reload the inventory tray order changed (Notepad moved last); nothing lost |

0 blockers, 0 majors. Harness notes: `mg take` takes container items (clickControl on a slot does nothing, handler is on the picture); `.incoming-call` does not match the ring banner; converse regexes with an apostrophe fail, use a substring.
