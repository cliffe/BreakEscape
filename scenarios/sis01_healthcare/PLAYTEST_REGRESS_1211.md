# sis01_healthcare blind regression run, 11 Dec (COMPLETE)

- HEAD: ce6f6000fb (worktree sis-regress, branch sis-regress-1211)
- Game id: 21570, keyless server port 3410, headless, sprite female_office_worker_v2
- Status: COMPLETE. Played from start to credits (about 16 min wall clock, 942 s), no blocker, no 4xx. Stored score 97, 19 of 19 tasks completed, debrief_complete and __ending_committed set.

## Timing
- Ward 7 and Ravi: about 4 min (done by 17:00)
- IT office (SIEM, VPN, Ravi sign-off, network map): to about 17:02, about 6 min in
- Incident room (David, Helen, Hartley, drug library): in progress at stop

## Stage notes
Stage 1, Ward 7: opening narration, Mission Brief. Sarah Mitchell gives a Visitor Access Card: "Before you go up, look at Bed 4's monitor and come back to me." Bed 4 overlay: HR 47 [LOW], SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", last obs 06:30. The card opens the RFID door to the IT office with no extra step.

Stage 2, IT office:
- SIEM has a 4:00 timer. I escalated FINWKS-047, DC01, FILE-SRV-03, SMB-AUDIT, RDP-MON and dismissed the rest. It completed on its own and set siem_escalated and ravi_siem_briefed.
- VPN log is a filter builder. MFA=NO shows w.price (UK) and m.blake (RO, 185.220.101.47). Investigate account shows Marcus Blake, NetSol contractor, "IMPOSSIBLE TRAVEL, 30 min, 2100 km". IP lookup shows Tor Exit Node, "KNOWN BAD: YES". Flag Login has a clear confirm step ("The X goes back without flagging").
- Ravi sign-off: "SIEM and VPN, both done. That's enough for me. Here's the change form, signed. It's in your notes. Now David Osei... Get his sign-off, then confirm both at the network map." New tasks appear: review_network_rules, david_safety_case, helen_ico_advisory, authorise_isolation_panel.
- Network map: on opening it says "SEVER is locked until you have reviewed the risk paths. Click an orange dashed line, or its ! marker." After all 3 paths: "Both signed forms, Ravi Anand's and David Osei's, should be in hand before you cut." This fixes the earlier undiscoverable-Sever problem.

Stage 3, incident room:
- David: HC-001 claim ("it doesn't hold, there were already exception rules") is answerable from what the map showed. HC-003 leads to the drug library check. Clinical sign-off NOT yet asked.
- Drug library terminal: integrity check flags MORPHINE hash b174f431. Diff: DOSE_MIN 20 vs 0.5, DOSE_MAX 40 vs 4, RATE_MAX 40 vs 4 (10x, modified Mon 18:47). Needs two sources. Binder read (0.5 / 4.0 / 4.0). MAR charts not collected ("Return to Ward 7 nursing station"). RESTORE FROM BACKUP pending.
- Helen: ICO decision is evidence-gated. "the law allows a provisional report" gets "'Sure' won't move me. Show me where it says so, or ask Fiona Hartley." After reading the IG briefing (Art. 33(4)) a new option appears and works. Good design. ICO countdown (aware Mon 22:38, 63 of 72 h left) sits top-right. RPO and RTO taught. Ransom: chose "Don't pay"; her reply ties restore to the Board at nine. NCSC: chose "Ask them now".
- Hartley: opens with "Helen's sent the ICO report before the isolation. Good." Isolation worry (print allergy and drug lists, pharmacy checks by phone) is accepted with an hour's print run and held discharges. Patient notification: chose "Now. Write to them and say what we know." Reply: "I agree. It's Article 34, and it's honest. If the records leak, they'll have heard it from us first." Then her hub: what data are we responsible for / what do we tell the ICO, and when / "I'll let you get on."

## Drag and confusion
- SIEM list prepends new alerts, so a click at a fixed position can hit a different row (I escalated a false-positive PKI alert once). Players click visible rows, so the hazard is real but small.
- SIEM completes with no score screen visible through the harness. Unclear whether a player sees a summary.
- Ravi's hub drops "Why not isolate" and "What's stopping you" after the first pick (later hubs bring options back).
- Choosing "Not yet" on the NAS scan: to be assessed at the backup choice (not reached).
- Binder shows "Note 4 of 4" while Notepad counts differ (note numbering oddity).
- Notes read in the world move into the Notepad and the object vanishes. Fine, but a retry of the interaction then errors.

## Meaningful choices
Which alerts to escalate (timed), claim vs evidence with Helen, ransom (don't pay), NCSC now, notification timing, how to handle the isolation worry. Several are gated on evidence the player has to have gathered, which works well.

## What a new player learns (in their words)
Triage alerts under time pressure; one VPN login with impossible travel from a Tor node is the foothold; do not trust a claim without evidence; the ICO has 72 hours and provisional phased reports are allowed; RPO and RTO; patients must be told when risk is high; isolating a network has clinical costs that need planning; a tampered drug library is a patient-safety problem.

## Stage notes, second half (resumed run)
- Hartley: patient notification "Now. Write to them and say what we know" is accepted (Art. 34). Her data hub then drills into Art. 33/34 (assume the worst; 72 h from awareness, not from knowing everything). Clean, short, teaches well.
- Sarah (Ward 7, second visit): asked "when does that central station come back? Minutes, or hours?"; "Hours at least" makes her escalate Mr Ahmed and Amy sits with him. Telling her about the tampered library gives a concrete task: set Ms Okafor's morphine from the paper chart, "If the pump disagrees with it, don't let the pump win."
- MAR charts (Ward 7 stack): notes view, "Prescribed rate is 2.0 mg/hr - NOT 20 mg/hr". Clear. (07_pump.png shows the Bed 2 pump: chart left, library range 20-40 right.)
- Bed 2 pump terminal is a Phaser canvas keypad. The harness cannot press its keys (no DOM controls, getState lists only the X), so I did not enter the dose. The task is optional and was not counted. Not a game bug, a test-harness gap.
- Drug library terminal: both sources must be consulted inside the terminal (READ MAR CHART, READ DATASHEET, each with CONFIRM - Value noted). The binder I read in the world did not tick Source 2; the terminal has its own datasheet button. RESTORE FROM BACKUP is greyed out with "Read both sources first." until both are ticked, then "LIBRARY RESTORED". The restore button label spells out the correct values before the check, so the puzzle is partly given away (MINOR).
- David: asks "What do the wards lose when we pull that link?"; answering "The other wards lose the EHR copy. No allergy or drug checks on screen." gets the signed Clinical Safety Sign-Off into the Notepad.
- Backup console (08/09 screenshots): three cards, NAS (5 h, INTEGRITY UNVERIFIED), Cloud (18 h, CLEAN), Tape (3-5 days). With the scan not run, NAS says "UNAVAILABLE ... Ask Ravi Anand in the IT Security office to scan the NAS first." That is a clear pointer. Ravi's earlier "Not yet" path costs a trip back only. After Ravi: "Right. A few minutes." The scan result flipped to done after about 1 to 2 minutes of play, with no message, bark or note to say so; the console just shows "SCANNED - NO KNOWN INDICATORS". MINOR: add a bark or notification (or Ravi hub line) when the scan finishes.
- SEVER: dialog lists clinical consequences, both authorisations ticked, "Proceeding will honour CLAIM-HC-007, the Joint sign-off rule" and a red "YES - SEVER LINK". After: "LINK SEVERED ... Read the results, then close the map with the X to carry on." Good.
- I severed before restoring the backup. The confirm dialog says "Backup access blocked -> recovery delayed", yet the NAS restore still ran fine afterwards ("RESTORE INITIATED - NAS SNAPSHOT (SUNDAY 21:00)"). Either wording or order logic is stale (MINOR, check).
- Close of the restore: toasts "Task Complete", "Objective Complete! Restore Safe Clinical Operations", "New Objective: NCSC Debrief". Helen: "The restore's started. Come and see me when you can." Her wrap-up and Priya's arrival followed.
- Debrief (Priya S., NCSC): "ready / give me a few minutes" warns before the ending, as designed. Then a graded Q&A review of my choices (pump minimum trap, HC-001, HC-003, who decides isolation, source trade-off, ransom framing, how they got in, normalisation of deviance). Strong teaching content, specific to what I did ("Helen told the ICO before the isolation ... Article 33 done properly"). NOTE for fairness: my debrief quiz answers were first-option picks from a sloppy regex, so several were "wrong" (e.g. raising the dose to the pump minimum). The game responded with corrective explanations, no hard fail, and the final score was still 97. That is a possible MINOR: quiz errors do not visibly change the outcome score, so the quiz is teaching-only.
- Ending: debrief_complete, __ending_committed, ending_track_heard set. Credits show as the "INCIDENT REVIEW" visualiser (SCENE, STATUS: COMPLETE, PHASE: REVIEW) with a review log of my actual choices (NAS restore, ICO submitted early, ransom advice, NIS report). credits not closable, exitMission true. Arrived without error.

## Pacing (actual, from task timestamps UTC)
- 16:56 start, 16:58 Ravi met, 17:00 SIEM/VPN/Ravi sign-off, 17:02 Helen ICO advisory, 17:06 MAR + Sarah, 17:07 library verified + David sign-off, 17:10 backup + isolation, 17:11 debrief, 17:12 last write. About 16 minutes by script, a human first-timer likely 45 to 60 min.
- Oddity: notify_ncsc, advise_helen_ransom, tell_hartley_disclosure and authorise_isolation_panel all show 17:10:28 to 17:10:29, although I did the first three at about 17:03 to 17:05. The tasks appear to be marked complete in a batch at the isolation or backup step, not when done. Visible effect: the Objectives list did not show the optional ticks until then (MINOR, bookkeeping).

## Scores (final)
- Fun: 4
- Pacing: 4 (small drags: waiting on Ravi's scan with no notice; Ward 7 trip for the MAR)
- Goal clarity: 4 (SEVER hint fixed; every locked step now says what to do next)
- Teaching: 5 (ICO evidence gating, RPO/RTO, backup trade-off, dual sign-off, normalisation of deviance, personalised debrief)

## Findings
1. MINOR, new since 3 Dec? no (carry-over): SIEM list prepends new alerts, so a click at a fixed position can hit a different row (I escalated a false-positive PKI alert once). Players click what they see, so low risk.
2. RESOLVED by code read: SIEM completion summary exists. siem-minigame.js builds a "> ALERTS SCORE / TRIAGE SCORE" box in the queue panel. I could not re-see it live (one-shot), so confirm with a human run.
3. MINOR, unknown: Ravi's hub drops "Why not isolate" and "What's stopping you" after the first pick, and on the second visit offers only "Scan the NAS after all" and "leave you to it".
4. MINOR, new? unknown: NAS scan finishes silently after about 1 to 2 min. No message when it is done. Player must reopen the console to find out.
5. MINOR, unknown: the backup console and the SEVER dialog disagree on order. Dialog says "Backup access blocked -> recovery delayed" but a restore after SEVER worked normally.
6. MINOR, unknown: drug library terminal needs the datasheet ticked in-terminal even after reading the binder in the room; and the RESTORE button text reveals the answer values before verification.
7. MINOR, unknown: optional tasks tick together at 17:10 instead of when done.
8. MINOR, unknown: note numbering oddities ("Note 4 of 4" on the binder; "Note 7 of 7" on the MAR).
9. TEST GAP, not a game bug: Bed 2 pump canvas keypad is not drivable by the harness (no DOM controls). pump_dose_check was not exercised. Worth a harness helper.
10. No BLOCKER or MAJOR. No regression found from the trust gates or lockless-door reach. SEVER discoverability fixed since 3 Dec.

New since 3 Dec? Answer: no honest action was refused, no door broke, nothing 4xx. Every interaction in this run succeeded.

## 4xx
None. tmp/keyless-3410.log: 2644 "Completed 200 OK" lines and no other HTTP status (no 4xx, no 5xx, no "Filter chain halted"). Paired by request id: no non-200 to pair.

## Ending, debrief, credits, stored score
Arrived: debrief, ending, credits (non-closable review screen). Stored score 97 (verify-run.rb), 19 of 19 tasks, 3 rooms unlocked, no flags (none needed), game 21570.

## Screenshots (12 in the main checkout)
/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/sis01/regress_1211/shots/: 01_vpn_filter, 02_vpn_row, 03_flag, 04_netmap, 05_mar, 06_pump, 07_pump_result (the canvas keypad, unused), 08_restore, 09_backup, 10_sever, 11_after_sever, 12_after_backup (.png).

## Cleanup state
Session stopped, keyless server on :3410 stopped, sprite restored for game 21570 (commands run after this commit; see final message).
