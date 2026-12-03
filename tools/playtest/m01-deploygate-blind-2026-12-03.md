# m01 First Contact: deploy-gate blind playtest, 3 Dec 2026

- **Question:** can a first-time "do your best" student solve m01 blind, and is it fun and does it teach? Plumbing and blind solvability up to the flags; VM solvability not tested (standalone, flags supplied).
- **Build:** BreakEscape main f0f1eeefb, keyless server :3005, headless, throttleFps(20), load average about 15 (timings not representative).
- **Game:** 15266 (mission 66), avatar female_office_worker_v2 (pinned by new-game.rb).
- **Testers:** three Sonnet agents in turn on the same game (each stopped at its budget and handed over with a state-only note): part 1 briefing to Maya (with the reload after Kevin), part 2 Derek's office to the launch abort, part 3 debrief and credits.
- **Logs:** `tools/playtest/m01-deploygate-blind-session.jsonl` (part 1, 353 commands), `-part2.jsonl` (612), `-part3.jsonl` (57). Flags XML `tools/playtest/m01_first_contact-flags-game15266.xml`.
- **Blindness caveat:** the playtest-scenario skill uses m01 as its worked example and names some m01 secrets (IT room PIN, the password list). The testers read the skill; part 2 states it knew none of its values from it, and every value below was found in game before use.

## verify-run.rb (game 15266, after part 3)

```
game            15266  (mission 66)
created         2026-12-03 00:24:58 UTC
last write      2026-12-03 00:50:50 UTC
played for      1552s of wall clock
current room    "reception_area"
unlocked rooms  11: reception_area, main_office_area, it_room, hallway_west, manager_office, hallway_east, maya_office, derek_office, storage_closet, server_room, break_room
unlocked objs   7: main_office_area_bin_7, patricia_briefcase, derek_storage_safe, derek_cabinet, derek_computer, derek_personal_safe, entropy_encrypted_archive
inventory       31 items (Your Phone ... ENTROPY Launch Device)
NPCs met        9: briefing_cutscene, sarah_martinez, agent_0x99, closing_debrief_person, fatima_begum, graham_whitfield, kevin_park, maya_chen, derek_lawson
flags submitted 4: <redacted len=47 sha=8be65f>, <redacted len=47 sha=af5cda>, <redacted len=47 sha=c255fc>, <redacted len=47 sha=0e5587>
globals set     48 (incl. player_aborted_attack, maya_identity_protected, kevin_choice, ready_for_debrief, start_debrief_cutscene, ending_track_heard)
tasks           29 in objectivesState, 28 completed (use_launch_device completed 00:50:50Z on debrief close); collect_investigation_docs nil progress 5
score           98
VERDICT: progress recorded — 10 rooms beyond the first, 7 objects unlocked, 4 flags submitted.
```
(Inventory and globals lists shortened here; the full output is in the part 3 hand-back and reproducible with the command.)

## Earned secrets

| Secret | Value used | In-game source | Earned? |
|---|---|---|---|
| Main Office Key | (item) | Sarah, reception | yes |
| IT room PIN | 2468 | Kevin's voicemail on the reception desk phone (maintenance checklist points to it) | yes |
| Lock Pick Kit, Server Room Keycard | (items) | Kevin, "take all of it" | yes |
| Derek's Office Key | (item) | Patricia's briefcase (pick assisted with completeLockpick) | yes (assisted) |
| Storage safe PIN, ssh user | 1337, derek | Base64 Encoded Note 1, Derek's office, decoded in in-game CyberChef | yes |
| Cabinet and computer | 0419 | ROT13 note "anniversary" + repetition in the "My Passwords" list (storage safe) | yes |
| Personal safe | 0319 | "Personal Notes - Safe" on Derek's computer (birthday, MMDD) | yes |
| Server target | 172.16.0.2 | "Server Access Details", storage safe | yes |
| Kali login | kali/kali | Kali launcher, server room | yes |
| Flags 1-4 | `<flag:1..4>` | prerequisites found (password list, server details, launcher); flag values supplied | **no: flag supplied, VM work not possible in standalone** |

Everything up to the flag values was earned; the VM half (SSH, sudo, the flags themselves) is exercised, not tested.

## Timeline (UTC, game time)

00:26 reception; 00:27 main office (first HaX call); 00:29 IT room; 00:30 Kevin; reload after Kevin (inventory, tasks, globals and the opened door survived); 00:32 office intel; 00:33 Maya; 00:36 Derek's office; 00:37 notes decoded, storage safe; 00:40 cabinet, computer; 00:41 computer searched (Kevin frame-up found); 00:42 server room; 00:43 flags and archive; 00:44 Operation Shatter reported to HaX; 00:45 Derek confronted ("Work with us", refused), launch code, abort; 00:50 debrief and credits. About 26 minutes of play on a loaded machine.

## Stuck moments

None long. Short pauses: which password-list entries were PINs (about 3 calls, the repeated 0419 settled it); after the abort, what "Close the Case" wanted (about 4 calls; the objectives panel says "File your debrief with Agent HaX" and HaX says "Call me when you want the debrief", so it is clear on screen; the part 2 tester was reading the task id).

## Decisions and consequences

- **Kevin** (took all gear, no security assessment): debrief "That keycard has Kevin's name on its log", Kevin arrested under Derek's frame-up and later cleared; credits repeat it. Strongest beat.
- **Maya** (identity protected): "She's safe", credits "Identity protected".
- **Derek** ("Work with us", refused): the debrief quotes his answer; credits "Arrested, in custody".
- **Take all gear vs keycard only:** obvious from wording (no visible cost at the time; the cost lands in the debrief).
- **Abort vs execute:** obvious.
- Debrief picks get distinct replies but don't change the credits.

## Learning

Pretext and access (and its cost to Kevin); weak, reused and date-based PINs; Base64 and ROT13 with CyberChef; the SSH/sudo privilege chain (as story, VM not played); planted evidence and forensic tells; ENTROPY as a network with Derek one node. Lab reflection questions answered by play: every lock and its secret's basis, the Kevin decision, the ENTROPY architecture; partly: initialism password, Base64 recognition, ROT13, planted-evidence markers; not: civilian knock-out cost (nobody knocked out).

## Lines

Best: "They're mass murderers with spreadsheets."; "Kevin spent six hours in interrogation before our team figured out he was being framed... His kids watched."; "Fanatics don't turn, Agent. They'd rather go to prison as martyrs."; "That keycard has Kevin's name on its log."; "If you found this, you're the someone." (Patricia)
Worst: "Thorough work. You didn't rush past the evidence." (said with an evidence item missing); "That's fine. It wasn't required, though it would have strengthened your cover." (flattens the Kevin point); "First mission complete. Lives saved. Derek in custody." (plain recap); "Get some rest. Next briefing is in 48 hours."; "It means we're fighting true believers."

## Scores

Fun 4, pacing 4 (part 2 alone 3: mostly reading and keypads), clarity of goals 4, openness of decisions 3, teaching 4. Drag low, confusion low.

## Findings

| # | Severity | Finding | Evidence |
|---|---|---|---|
| B1 | minor | Debrief ("You found everything") and credits ("EVIDENCE: COMPLETE") claim full evidence with the optional collect_investigation_docs at 5/6 | verify-run (progress 5); part 3 log about lines 20-55 |
| B2 | minor | After the abort, the phone's Agent HaX entry shows "Outgoing call, 0:20" with no prompt to call for the debrief (the objectives panel does say it) | part 3 log about lines 6-10 |
| B3 | withdrawn | Reported as "taking Derek's key closed the briefcase". The log shows the briefcase still open after the take (line 245, isActive true); the tester's own `mg close` (line 246) closed it. Tester error, not a game issue | part 1 log lines 242-251 |
| B4 | minor | The "Before the mission ends" overlay was not seen; converse returned endingAccepted:true. Unverified whether it showed (harness, not necessarily game) | part 3 log about lines 18-22 |

0 blockers, 0 majors, 3 minors (B3 withdrawn on review of the log). Harness notes (not game): worktree rails runner needs BUNDLE_PATH set to the main checkout's vendor/bundle; CyberChef recipe quoting is brittle; converse with several patterns on a repeating hub re-picks the first match.
