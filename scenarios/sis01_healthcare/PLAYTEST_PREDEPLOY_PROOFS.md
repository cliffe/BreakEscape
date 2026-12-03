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
