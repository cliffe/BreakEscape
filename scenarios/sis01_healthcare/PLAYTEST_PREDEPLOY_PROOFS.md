# sis01 pre-deploy proofs (branch sis01-predeploy-fixes, HEAD 850c25d16 + this note)

Port 3002, keyless server, one browser session at a time. Games: 15348 (Task 1), 15357 (Task 2.1, 2.2, first pump pass), 15360 (pump screenshot). Unused set-up games 15347 and 15356 were never driven. Session logs: tools/playtest/sis01-predeploy-proof-t1-session.jsonl, -t2-, -t3-. Screenshots: tmp/screenshots/sis01_proofs/.
Head starts are seeded with --set (exercised, not earned): T1 itsec/clinical/datasheet authorised, debrief_started, sharma_visible, network_isolated, isolation authorised, library restored. T2 siem_escalated and vpn_anomaly_identified. T3 paper_charts_collected.

## Task 1: credits tally lines are present, not missing

Result: the lines render on current main. No engine regression.

Evidence (game 15348, real debrief with Priya, answers: pump strong, HC-003 strong, isolation strong, entry wrong "phishing only", risk strong; the HC-001 and recovery questions were skipped, so asked=5):
- A spy on BondVisualiser.open logged globals at open: strong=4, asked=5, weakest="entry", complete=true. First credits lines: INCIDENT CONTAINED / NORTHGATE... / "Strong calls: 4 of 5" / "Weakest call: how they got in. The phishing email and the stolen VPN login."
- document.body.innerText held "Strong calls: 4 of 5" and the Weakest line at 0 s and 15 s after opening; both gone at 30 s; "SCORE" appeared by 60 s.
- The scenario conditions evaluated offline with the blind run's values (asked=7, strong=6, weakest="entry") match exactly "Strong calls: 6 of 7" and the "entry" Weakest line.
- No diff to credits conditions, ink debrief_end, or music/*.js tally logic since fbbaf378f that could change this (git log fbbaf378f..HEAD shows only a226ced5b, a bark change, under music/).

Root cause of the blind tester's miss: the credits show ONE line at a time. public/break_escape/js/music/bond-visualiser.js:1704-1743 (showNext) fades one item into `#bv-cr-label` (450 ms gap, then holdMs per item) and replaces it. The tally lines are items 3 and 4, so they are on screen for a few seconds roughly 5 to 20 s after the credits open and are then gone from the DOM. A tester who polled innerText every few seconds, or started after the first lines, only sees later lines (Okafor... SCORE). Not a game bug. (They are also not in the log panel unless the theme sets logCredits, so a late reader cannot recover them.)

Scenario-only option, not applied: none needed. If the owner wants the tally harder to miss, move the two lines after the clinical outcomes or add the tally to the closingCard; neither is a fix to a defect.

## Task 2: three fix proofs

1. Ravi timeline gate: PASS. Game 15357. incident_timeline_read false before, true immediately after opening "Incident Timeline (Draft)" (it_security_office_notes_5). Then Ravi (give_itsec_code, itsec_authorised=true): transcript "SIEM and VPN, both done... Here's the change form, signed... Now David Osei." "One thing still bothers me" did not play. (Negative case, line playing when the note is unread, not exercised.)
2. Sarah "What should I do first?" twice: PASS. First answer: three lines ("Look at Bed 4's monitor... After that, Ravi's in the IT office... And Ms Okafor's bag runs out at quarter to eight."). Second and every later ask: single line "Same as I said. Ravi's in the IT office. Come back the moment anything changes." (the converse helper asked it five times in all; all repeats were the one line).
3. Pump KEEP MY ENTRY text: PASS. Game 15360, screenshot tmp/screenshots/sis01_proofs/04-pump-matched.png taken straight after KEEP MY ENTRY: display reads "PRESCRIPTION MATCHED - 2.0 mg/hr" (the em dash renders as a hyphen in the pixel font). The conflict modal (01-pump-conflict.png) shows buttons KEEP MY ENTRY and ENTER A NEW RATE. Globals after (game 15357): drug_library_override=true, pump_dose_correct=true, pump_dose_error=false. The message is transient; the pump closes itself within about 2 s.

## Notes
- The ward_7 to it_security_office door needs a click (interact on the door id) before `enter`; with the visitor card from Sarah's briefing it unlocks.
- Not tested: Windows of the credits reveal timing beyond 60 s; the other pump paths.

## Clean up
restore-sprite.sh run for 15347, 15348, 15356, 15357, 15360. Server on :3002 stopped (port closed). No playtest-session.js process left.

## NAS toast proof

Commit under test: 686e6e117 (`nas_integrity_scan` hint action "NAS scan finished"). Port 3002, headless, one browser session. Harness: `tools/playtest/sis01-nas-toast-proof-session.jsonl` (gitignored, kept locally).

**Result: PASS on the DOM evidence. The screenshot was not captured.** The toast was on screen when the poll found it, but it had gone by the time a screenshot could be taken (the hint toast is a 5 s toast by default), and the timer is `onceOnly`, so the game cannot raise it again.

Steps:
1. Game 15379 (`sis01_healthcare`, no head start, `BE_SPRITE=female_office_worker_v2`, SPRITE_PINNED confirmed). Start room `ward_7`. The IT door is RFID-locked; `moveToNear`, `interact`, then `enter it_security_office` got through with the visitor card from Sarah's briefing.
2. `converse ravi_anand` with the route "Tell me what you know" / "I'll start on the SIEM" / "Can we trust the NAS backups?" / "Scan it." Ravi: "On it. I'll shout when it's done." Closed with "I'll leave you to it."
3. `state` before the reload: `room: it_security_office`, `nas_scan_requested: true`, `nas_integrity_checked: false`.
4. `stateSync.sync()`, then reload with `?skip_resume=1`, `bootstrap`. Room after reload: `ward_7` (the scenario's start room, as intended).
5. DOM poll every 5 s from roughly 1796262271 (unix time, after the bootstrap). Ward 7 stayed the room throughout. The poll saw `NAS scan finished` at poll +53 s, on `.notification-title` inside `.toast-live-region`. Every poll before that read false. The poll covered about 87 s from the `nas_scan_requested` read, which fits the 90 s delay.
6. After the toast: `room: ward_7`, `nas_scan_requested: true`, `nas_integrity_checked: true`.

Not done: `window.__test.throttleFps` (not needed; the timer ran at normal speed). Screenshot (see above).

Earlier attempt, discarded: game 15378 was created with `--start-room it_security_office` to save the walk. Its reload spawned in the IT office, not Ward 7, so it could not test the reload case. It is not evidence for this section.

Notes for the reviewer:
- `new-game.rb` printed mapping warnings for the start-room-only test game (15378) only. Game 15379 had none.
- The toast's stated text is "NAS scan finished". The DOM check matches that exact phrase.

Re-run for a screenshot: the toast only fires once per game and lasts about 5 s, so a screenshot needs a fresh game, the same route, and a poll that fires the screenshot within a second of the toast appearing.

## 7. Pre-deploy re-check on 22ace830c

Branch sis01-predeploy-fixes at main 22ace830c plus docs commit c4cd137c2b. Port 3002, keyless server, headless, one browser session at a time. Games: 15823 (checks 1 to 5), 15824 (ending head start, check 6). Session logs: tools/playtest/sis01-recheck-game15823-session.jsonl and -game15824-session.jsonl. Screenshots: tmp/screenshots/sis01_recheck/. Progress: tmp/handover/sis_predeploy/RECHECK_PROGRESS.md.

Result: checks 1, 2, 4 and 5 PASS. Check 3 FAIL as specified (the mission has no multi-exchange phone). Check 6 FAIL (not reached in this run). No console error or window error recorded in either game.

| Check | Result | Evidence |
|---|---|---|
| 1. Server, game, start room, objectives | PASS | Keyless server on :3002. Game 15823 created with SPRITE_PINNED female_office_worker_v2. Start room ward_7 renders. Objectives panel shows bed4_estimate, collect_mar_charts, pump_dose_check. |
| 2. Person-chat (Sarah, David) | PASS | Opening briefing: six lines advanced one per continue. Sarah: four choices (Bed 4, what should I do first, is anything else affected, come back), with multi-line replies and no repeated line. David: HC-001 claim, then four choices with two to three lines each. Auto-advance with no input was not timed separately. |
| 3. Phone chat, 2 or more exchanges | FAIL (cannot be met as written) | The only phone object is ward_desk_phone, a one-way voicemail from Ravi. It opens a contact list, then a single transcript. There is no second exchange to take. Not a regression: the voicemail renders correctly. |
| 4. Infusion pump, KEEP MY ENTRY on 2 | PASS | Entered 2. Conflict modal "DOSE BELOW LIBRARY MINIMUM" (Library min 20, paper prescription 2.0). KEEP MY ENTRY shows "PRESCRIPTION MATCHED - 2.0 mg/hr" (tmp/screenshots/sis01_recheck/pump-4-keep.png). |
| 5. VPN log and FLAG LOGIN | PASS | Exactly 1 .lf-anomaly-row (m.blake 2025-11-03 08:52, 185.220.101.47, RO, MFA NO). FLAG LOGIN then CONFIRM: FLAG ACTIVE SESSION set vpn_anomaly_identified and ravi_vpn_briefed. |
| 6. Debrief and credits | FAIL (not reached) | Game 15824 head start (start room major_incident_room, debrief_started and sign-offs set with --set). Priya (dr_sharma) opens with "I'm ready". The debrief ran 19 turns (HC-001 and HC-003 answered) and was still in person-chat when the run stopped. No credits were seen. The run stopped on budget, not on a game defect. Remaining questions and credits still need a run. |

Notes for the reviewer:
- Pump coordinates: the brief's keypad positions are canvas-relative. Digit 2 is at canvas (537,208) and CONFIRM at (539,433). Screen coordinates are offset by about (308,245).
- The Ravi converse looped: my choice regex matched "Remind me about the VPN login" on every pass, so Ravi repeated one line eight times. This was the harness choice, not a game fault. Sarah and David were run with explicit choices and showed no repeats.
- The 15824 head start skips the SIEM and the sign-offs, so the debrief reads state the player did not earn. Only check 6's route is affected.
- Shutdown: session 15823 and 15824 stopped, sprites restored for both, and the :3002 server stopped (port closed).

### 7b. Ending (check 6)

Game 15825, fresh head start (start room major_incident_room; set debrief_started, network_isolated and sharma_visible; BE_SPRITE female_office_worker_v2). Server :3002 keyless, one headless browser. Session log: tools/playtest/sis01-recheck-game15825-session.jsonl.

Result: PASS. Priya S. (dr_sharma) opened with "I'm ready" and the debrief ran to its close: 19 turns in the first converse call (explore cap, not a stall; the dialogue was still awaiting a choice, "Go on.") and 37 turns in the second, so 56 turns in all. The converse explore mode picked the options itself (it commits real choices); the only named picks were "I'm ready" and "Go on." No line or choice was left open at the end, and no stall occurred. Dialogue closed on its own (alreadyClosed).

Credits: missionEnd kind "credits", creditsShowing true, exitMission true. The credits text changed between reads over about 40 s (SIGNAL ANALYSIS tallies and REVIEW LOG lines went from the header lines to the outcome lines, including "Strong calls: 1 of 5"). No console error or window error recorded (window.__errs empty at the end).

Notes:
- The head start is an approximation of the 15824 recipe, whose exact --set list is not recorded. The sign-off flags were set through network_isolated only.
- new-game warned that several NPCs' eventMappings sit outside the start room (ward_7, it_security_office). Priya's debrief did not depend on them.
- Sprite restored with restore-sprite.sh; server :3002 stopped by PID; no processes left.
