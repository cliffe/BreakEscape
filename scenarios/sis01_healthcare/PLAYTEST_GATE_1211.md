# sis01_healthcare gate playtest 2026-12-11 (IN PROGRESS, HANDOVER)

## HANDOVER
Stopped at the tool-call budget (about 85 calls), mid-mission. Server on :3414 and game 21803 are STILL RUNNING; session tag 21803 (drive with `tools/playtest/cmd.sh 21803 '<json>'`). Cleanup NOT yet done: run `tools/playtest/session-stop.sh 21803`, `tools/playtest/restore-sprite.sh 21803`, `tools/playtest/stop-keyless-server.sh 3414`, then check for stray browser/node processes.
Position: Major Incident Room, Pump Fleet Console open (Verification tab, restore from backup just clicked: toast "Tell Sarah the drug library was tampered with" appeared, so restore worked). Close it with `mg close`.
Open tasks: review_network_rules, david_safety_case (talked, asked for sign-off, he wants the network map looked at first), helen_ico_advisory, authorise_isolation_panel, initiate_backup (NAS scan finished, now a choice at the backup console), optional notify_ncsc, advise_helen_ransom, tell_hartley_disclosure, warn_sarah.
Next steps: (1) tell Sarah about the library; (2) network map in IT office (network_map_screen), then David sign-off; (3) Helen Carver and Dr Fiona Hartley: real-tap talk tests still to do (both at the east side of the incident room); (4) backup console (NAS vs older backup choice), command board, authorise isolation panel; (5) ending and credits; (6) score, ratings, cleanup.
Harness notes: pump keypad is a Phaser canvas, I tapped it with synthetic pointer events via `eval` (see tap.py approach: dispatch pointer events at canvas pixel coords). DOM minigames (SIEM, VPN, drug library) work with `{"cmd":"click","text":...}`; SIEM rows reorder as new alerts arrive, so match rows by text. `converse` with a regex that matches a hub option repeats it; use narrow regexes.


HEAD c3e4466a4e, branch sis-gate-1211, game 21803, port 3414. Blind run, Sonnet.
Status: IN PROGRESS (stages 1-3 done up to drug library restore). Credits NOT reached. Score not yet known.

## Stage 1: Ward 7 arrival
- Opening: briefing narration then Sarah Mitchell, who sends the player to Bed 4's monitor. Notes minigame opened after the briefing; closed it.
- Bed 4 monitor (HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", "Remote notification: UNAVAILABLE"). Clear. Shot: shots/01_bed4.png.
- Sarah hub: asked Bed 4, then she asks "minutes or hours?" for the central station. Chose "Hours at least". Her escalation follows. Meaningful, visible consequence (Amy sits with Ahmed).
- Hub repeats "Same as I said" for "What should I do first?" with no new info (minor).

## Tap-to-walk
- Sarah Mitchell: `moveTo` on Sarah from ~95px south: the harness walked by keyboard (avoids click trigger), ended standing north of her (y 75 vs her 97) and no talk opened. `interact` (real click, walks over) from ~93px south: player walked up, talk opened. OK.
- Ravi Anand: `interact` from ~85px south-west (a few tiles): player walked over and the talk opened. OK. (`moveTo` near him went by keyboard because the infected workstation sits in the way.)

## Stage 1b: Bed 2 pump (optional)
- Bed 2 pump terminal shows the paper MAR (2.0 mg/hr) beside a pump whose library range is 20-40 mg/hr. Entering 2.0 raises "DOSE BELOW LIBRARY MINIMUM ... The pump and the paper prescription disagree." with KEEP MY ENTRY / ENTER A NEW RATE. Kept 2.0, "PRESCRIPTION MATCHED". Shots 02-05. Strong teaching beat (tampered drug library); Sarah then reacts ("That's ten times her prescription") and sends the player to David Osei. A real choice with a consequence.
- The pump is a Phaser canvas: the harness has no text control for it, so I tapped canvas pixels by synthetic pointer events (harness limit, not a game bug).
- Objective "Assess Ward 7" completed once the MAR charts were collected, before the pump. MAR charts are collected simply by examining the stack (no inventory item shows, toast "Collect the paper drug charts" only).

## Stage 2: IT security office
- Pass opens the door (rfid, `ravi_rfid_card`) on a single click, no lock minigame.
- Ravi hub: VPN login, isolation needs two sign-offs (Ravi + David Osei), NAS backups question offers "Scan it / Not yet" (I closed the dialog before choosing; revisit).
- SIEM: 16 alerts, a timer (3:59), and new alerts prepend to the top of the list while you work, so rows jump under the pointer (m). Header said "1/3 Escalate the real attack alerts" but there were 4 real CRIT chain alerts (FINWKS-047 PowerShell, DC01 LSASS, SMB-AUDIT, RDP-MON). Toast: "INCIDENT TEAM NOTIFIED. 4 of 4 critical alerts escalated. 1 other escalated. 12 dismissed, 7 not triaged." I mis-escalated IDS-CORE port 445 by index (my harness error, the list shifted) and still got 100% triage score (m: a wrong escalation seems not to cost anything visible).
- VPN log: the m.blake row from 185.220.101.47 (RO, MFA NO) is already coloured orange before any filtering (m: answer given away; the Look up IP / Investigate account steps are still good). IP lookup: Tor exit node. Account: "IMPOSSIBLE TRAVEL - 30 min, 2100 km". Flag login + confirm. Shots 06-12.
- Log timestamps read 2025-11-03 08:52 while the SIEM and HUD show 07:12-07:35 today; Ravi said "yesterday morning" (m, time story is muddled).

## Stage 3: Major Incident Room (partial)
- Entered via `enter`. Cast: David Osei, Helen Carver, Dr Fiona Hartley, Priya S. (Dr Sharma). Many reading props.
- David Osei: `interact` from ~150px away (about 5 tiles, south-west): player walked over, talk opened. OK. His HC-001 safety-case question is a real reasoning choice (three answers; "It doesn't hold... exception rules already" matched the rest of the story). Follow-ups on risk register and pump vendor exception are well written, teach governance. Sign-off is withheld until the player has looked at the network map ("Go and look, then we'll talk"): clear next step.
- Ravi's "sign-off" line: "Here's the change form, signed. It's in your notes." Ravi also says "Now David Osei ... then confirm both at the network map."
- Drug library console (Pump Fleet Management Console): Integrity check, diff, verification (two independent sources: paper MAR and the manufacturer binder), then restore. Diff output shows MORPHINE DOSE_MIN 20 vs 0.5, DOSE_MAX 40 vs 4, RATE_MAX 40 vs 4. Matches the pump finding on Ward 7. Excellent loop (shots 14-19).
- m: the "[ RUN INTEGRITY VERIFICATION ]" button sits at the very bottom edge of the console (y 918-980 on a 1000px viewport) and partly outside the frame; a plain mouse click through the harness at its centre did nothing visible, a scripted `.click()` after scrollIntoView worked. A real player may not find or reach it (shot 14). Needs a human check.
- David's HC-003 line gives the console task but does not mention Sarah's pump finding that the player already holds (m, a missed callback).
- "NAS scan finished" toast arrived while in the library console (good timed consequence of choosing "Scan it").

## Findings so far
- B: none.
- M: none confirmed. Candidate M to confirm by hand: RUN INTEGRITY VERIFICATION button placement (listed above as m until confirmed).
- m1: `moveTo` onto an NPC with furniture nearby walks by keyboard and parks the player behind the NPC without opening talk (Sarah, shot-less). A real click via `interact` works, so this is a harness path, but a student tapping Sarah with the chair beside her should be checked on a real browser.
- m2: SIEM alert list prepends new rows while you work, so clicks land on the wrong alert.
- m3: SIEM objective HUD says "1/3 ... real attack alerts" but 4 CRIT chain alerts count ("4 of 4").
- m4: wrongly escalating IDS-CORE did not lower the 100% triage score.
- m5: VPN anomaly row is pre-highlighted orange.
- m6: dates: log 2025-11-03 08:52 and Ravi's "yesterday" against SIEM stream 07:12-07:18 and the 07:35 clock.
- m7: Sarah "What should I do first?" repeats "Same as I said" and stays on the menu.
- m8: Ward 7 `interact` from the south of Sarah worked, but the initial `moveTo` onto her pushed a chair (movedFurniture).
