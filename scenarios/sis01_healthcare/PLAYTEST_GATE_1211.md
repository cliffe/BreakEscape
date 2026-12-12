# sis01_healthcare gate playtest 2026-12-11 (COMPLETE)

## STATUS
COMPLETE: credits reached (game 21803, port 3414, Sonnet, blind). Scores: fun 4/5, pacing 3/5, goal clarity 4/5, teaching 5/5. Tasks: all required and all five optional tasks done (about 30 tasks across 6 objectives). Findings: B 0, M 2 (M1 needs a one-driver repro), m 11. Cleanup done.

HEAD at start c3e4466a4e, branch sis-gate-1211. Shots are in tmp/handover/sis01/gate_1211/shots/ (numbers 01-19 first tester, 20-30 second).

## Stage 1: Ward 7 arrival
- Opening: briefing narration then Sarah Mitchell, who sends the player to Bed 4's monitor. Notes minigame opened after the briefing; closed it.
- Bed 4 monitor (HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", "Remote notification: UNAVAILABLE"). Clear. Shot: shots/01_bed4.png.
- Sarah hub: asked Bed 4, then she asks "minutes or hours?" for the central station. Chose "Hours at least". Her escalation follows. Meaningful, visible consequence (Amy sits with Ahmed).
- Hub repeats "Same as I said" for "What should I do first?" with no new info (minor).

## Tap-to-walk
- Sarah Mitchell: `moveTo` on Sarah from ~95px south: the harness walked by keyboard (avoids click trigger), ended standing north of her (y 75 vs her 97) and no talk opened. `interact` (real click, walks over) from ~93px south: player walked up, talk opened. OK.
- Ravi Anand: `interact` from ~85px south-west (a few tiles): player walked over and the talk opened. OK. (`moveTo` near him went by keyboard because the infected workstation sits in the way.)

- Helen Carver (second tester): `interact` from (248,-375), about 78px due south, with the Major Incident Room table furniture between. Player walked up to y -427 and the talk opened at once. OK, no "Can't reach", no stall.
- Dr Fiona Hartley: `interact` from (245,-427), about 100px due NORTH of her (I was coming from Helen, not from the south). Player walked to (260,-353) and the talk opened. OK, no stall. (Not tested from the south.)
- Priya S.: `interact` from the ward 7 room across the map: walked through two rooms and opened the talk. OK.
- Sarah Mitchell (again, ward 7): `interact` walked over and opened. OK.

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

- m1: `moveTo` onto an NPC with furniture nearby walks by keyboard and parks the player behind the NPC without opening talk (Sarah, shot-less). A real click via `interact` works, so this is a harness path, but a student tapping Sarah with the chair beside her should be checked on a real browser.
- m2: SIEM alert list prepends new rows while you work, so clicks land on the wrong alert.
- m3: SIEM objective HUD says "1/3 ... real attack alerts" but 4 CRIT chain alerts count ("4 of 4").
- m4: wrongly escalating IDS-CORE did not lower the 100% triage score.
- m5: VPN anomaly row is pre-highlighted orange.
- m6: dates: log 2025-11-03 08:52 and Ravi's "yesterday" against SIEM stream 07:12-07:18 and the 07:35 clock.
- m7: Sarah "What should I do first?" repeats "Same as I said" and stays on the menu.
- m8: Ward 7 `interact` from the south of Sarah worked, but the initial `moveTo` onto her pushed a chair (movedFurniture).

## Stage 3 (continued, second tester): backup, Helen, Hartley
- Backup Recovery Console (Major Incident Room): three tiles with a consequence panel each (NAS: 5 h, Sunday 21:00 restore point, "as clean as the scan can show", loses Monday; Cloud: 18 h, Monday 20:00, immutable; Tape: 3-5 days, Friday night). Strong, readable trade-off. Shot 21_backup_nas.png.
- I selected the NAS tile (screen showed NAS highlighted, panel "CONSEQUENCE ASSESSMENT - NAS SNAPSHOT") and pressed CONFIRM. The result screen read "RESTORE INITIATED - VENDOR CLOUD BACKUP ... ETA 18 HOURS ... WARNING: Network not isolated. Reinfection risk remains elevated." Shot 22_backup_result_cloud.png. See M1. (Before that I had clicked NAS, Cloud, Tape, then NAS again to read each panel, so a stale selection is the likely cause; a student who browses the tiles the same way would hit it.)
- Command board (shot 23_command_board.png) a minute later: "Tue 07:41 CLOUD RESTORE INITIATED" then "Tue 07:41 EHR RESTORE FAILED - Ransomware reactivated from backup. Second rebuild required. Clinical operations extended by 5 days." with status tiles EHR REINFECTED, BACKUPS REINFECTED, NETWORK CONNECTED, RANSOMWARE ACTIVE. The restore failed because I restored before isolating. Priya's debrief says so ("You restored before the attacker was out, and they encrypted the restore too. Cut them off first, and that copy would still be there."), a good lesson, but see M2.
- David Osei sign-off: reasoned question "What do the wards lose when we pull that link?" Answered "The other wards lose the EHR copy. No allergy or drug checks on screen". He listed the pump console loss and the uncovered gap himself, put it on the form as an accepted risk with his name, then signed. Notes got "Clinical Safety Sign-Off - Network Isolation". Clear and teaches risk acceptance. Shot-less.
- Helen Carver: opens "NHS England had our NIS report... ICO next... they hear from us once we're contained". Good: a student who pushes ("before it's contained?") hits "Not sent", and "I think they should hear from us now" gets "And say what? I'd rather send one report that's right." Pushing with "I'm sure the law allows a provisional report" gets "'Sure' won't move me. Show me where it says so, or ask Fiona Hartley." So the student must gather evidence. I asked Hartley (Article 33, phased detail) and came back with "Dr Hartley thinks we should notify now. She's the Caldicott Guardian": Helen gave way ("Fine. Fiona's right, I suppose... Provisional report"). Excellent evidence-gathering beat. Helen also offered the NCSC ("Yes, ask them now" gave "Done. They've got our reference") and the ransom ("Don't pay. We can restore, and paying funds the next one." gave "I'd have said the same. It makes the restore our only way back"). Meaningful choices, accurate.
- Dr Hartley: Article 33 / 34 explained plainly; "When do we tell patients?" (picked "Now. Write to them and say what we know"; she agrees, Article 34); "What worries you about isolating?" (picked printouts and phone checks; she supports it and says it costs an hour of printing and held discharges). Good cost-aware choice.
- Network map (IT office): consequence panel plus both forms. The sever button opens a confirm ("Both authorisations confirmed. Proceeding will honour CLAIM-HC-007"), then "LINK SEVERED". Shots 24_netmap_sever.png (a shot of the confirm taken as 24_sever.png), 25_after_sever_click.png. Closing the map released three held toasts: "Confirm the isolation at the network map", "Advise Helen Carver on asking the NCSC for help", objective "Authorise Network Isolation" complete. The optional tasks showed as open in my brief until the map closed (held toasts, not a fault).

## Stage 4: Ward 7 and the debrief
- Sarah after isolation: "So the link's cut... every ward's just joined us on paper." She names the new cost without being prompted; telling her about the tampered library gives "Ms Okafor's already on two, from her chart. Nobody touches that pump until pharmacy's been." Short, in character, closes the loop on the Bed 2 pump. Option "What's left to do?" closed the talk without text (m).
- Objectives HUD then showed one item: "NCSC Debrief > Attend the debrief with Priya S. (Major Incident Room)". Priya starts with "Are you ready to go through it, or is there something to finish first?" with "I'm ready" / "Give me a few minutes". That is the warn-before-ending the player expects. Good.
- Debrief is eight questions and many lines of explanation: pump rule (picked "Keep the prescribed rate against the pump's warning", right), who owns checking HC-001 ("whoever changes the network"), HC-003 control failed vs beaten, who decides isolation (IT security and clinical engineering), what the source choice traded, how they got in (picked the stolen VPN password: "That's one. The other was a phishing email on a finance PC"; she accepts a partial answer and fills in the rest), the common thread (known accepted risks), normalisation of deviance. Closing line: "Nobody died today. Some of that was your decisions and some of it was luck. The review will say which." Credits followed straight away (shot 30_end.png): green signal-analysis screen, "INCIDENT CONTAINED", not closable.
- The debrief is long (about 10 prompts with no choice that matters beyond reading) but each reply reacts to what the student did.

## Drug library "RUN INTEGRITY VERIFICATION" button (task 6)
- Not reproducible in this state. After the restore the console reopens on the Fleet Report tab; the Verification tab shows both sources "CONSULTED" and "LIBRARY RESTORED"; the Integrity Check tab shows "VERIFIED - 23/23 PASS" and no run button, no scrolling pane (viewport 1400x1000, console container 0,0,1400,1000, no overflow:auto element with extra scroll height). So I could not take a rect or click it. Shots 27_library_reopen.png, 28_verify_tab.png, 29_integrity_tab.png.
- What the evidence supports: the first tester measured the button at y 918-980 on a 1000px viewport. The visible console frame in my shots ends at about y 938 (frame top about 62, with a 12px bevel), so a button at 918-980 would sit across the frame's bottom edge and mostly outside it. A human should reopen a fresh game, open the Integrity Check tab before restoring, and press it with a real mouse. Treat as a carry-over m until then.
- Side note: the console twice closed by itself between my commands (after a screenshot and a minute-long gap); a following `mg clickText` replied "no-active-minigame" and I had to reopen. Probably a harness race with the held toasts, not confirmed.

## Findings (final)
- B: none.
- M1: Backup console, confirmed source differs from the selected tile. NAS tile showed selected and the confirm button read "CONFIRM RESTORE FROM NAS SNAPSHOT (ON SITE)", but the result was "RESTORE INITIATED - VENDOR CLOUD BACKUP ... ETA: 18 HOURS" and the board said "CLOUD RESTORE INITIATED". Shots 21_backup_nas.png, 22_backup_result_cloud.png. Reproduce by clicking NAS, Cloud, Tape, NAS, then Confirm. Wrong state shown to the student. Priya's debrief then says "The NAS was quick, the cloud and tape were clean" as if NAS was the choice.
- M2: Restoring before isolating fails with little in-the-moment feedback. The result screen carries one line ("WARNING: Network not isolated. Reinfection risk remains elevated.") and says "RESTORE INITIATED"; the failure ("EHR RESTORE FAILED ... Clinical operations extended by 5 days") appears only on the command board, no toast was caught for it, and the objective "Restore Safe Clinical Operations" completed anyway. A student would not know the restore failed until the debrief. Also the objective list offers the backup before the isolation, so the "wrong" order is the one the HUD suggests. Shot 23_command_board.png.
- m9: toast "Decide with Helen when the ICO hears (Major Incident Room)" shown twice in a row when the ICO choice completed.
- m10: Credits say "INCIDENT CONTAINED" while the board last read EHR REINFECTED, BACKUPS REINFECTED, RANSOMWARE ACTIVE. No outcome summary of the student's choices (restore failed, ICO provisional report) appears at the end; Priya's closing lines are the only outcome.
- m1-m8: as listed by the first tester above (m5 stays; m1 is a harness path, `interact` works). Verification-button position carries over as m (see task 6).
- Not findings: Helen and Hartley real-tap talks both worked; optional-task "still open" in the brief was held toasts.

## Scores
- Fun 4/5: the Bed 2 pump entry, the drug-library diff, and getting Helen to notify the ICO by bringing Hartley's argument are real puzzles with a consequence. Loses a point for several reading-heavy hubs and the failed-restore surprise.
- Pacing/drag 3/5: strong first two hours-equivalent, then the Major Incident Room is a wall of five NPC hubs and the debrief is ten more prompts before credits; SIEM rows jumping and the first-tester's console button hunt also dragged.
- Goal clarity 4/5: the HUD always named one next step, and NPCs hand the baton ("go and look at the map, then we'll talk"). Lost a point on the backup/isolation order and the unclear restore outcome (M2).
- Teaching 5/5: ICO 72h and Article 33/34, dual sign-off, accepted-risk ownership, normalisation of deviance, never trust a tampered device default, restore only after cutting the attacker out. All arrived through choices that had visible consequences, and the debrief ties each to what the student did.

## What dragged
- Long dialogue hubs in the Major Incident Room (David, Helen, Hartley, then Priya's ten steps) and `Understood`-style single-option lines.
- SIEM list reorder while clicking (m2), the console verification button near the frame edge, the NAS selection mismatch.
- The debrief repeating points the student already knew.

## Meaningful choices
- Hours vs minutes for the central station; keep the chart's 2.0 mg/hr against the pump's warning; what the wards lose when isolating; backup source (speed vs certainty, with a broken confirm); NCSC yes/no; pay or not; ICO now vs after containment (needs Hartley's argument); patients now vs later; printouts and phone checks vs isolating without cover.

## Lessons a student takes away
- A device that disagrees with the prescription is a prompt to check, and the library can be the thing that was changed.
- Two independent sources before restoring a safety-critical config.
- Isolation is a trade of risks, needs IT and clinical sign-off, and accepted risk goes on the form with a name.
- The 72-hour ICO clock runs from awareness, and detail can follow in phases; patients are told when the risk is high.
- Do not restore until the attacker is out; do not pay as a first move.
- Known, accepted gaps that nobody revisits become the breach.

## Addendum from the first tester (resumed run, same game)
- Confound on M1 and the odd jumps: two drivers were sending commands to game 21803 at the same time (the first tester resumed on the coordinator's instruction while the second tester was running). Command replies lagged and arrived out of order, and the player jumped rooms between calls. At the backup console I sent one canvas tap at the Cloud tile (700,380) and then one at (290,400) while the other run was also clicking tiles. The "NAS selected, Cloud restored" result is therefore not clean evidence of an engine bug. Keep M1 as "needs a one-driver repro" (click NAS, Cloud, Tape, NAS, Confirm, alone). The Cloud tile consequence text I saw (shot 22_backup_cloud.png) was correct for Cloud (18 h, Monday 20:00, immutable).
- Real tap-to-walk, first tester: David Osei `interact` from the south of the console opened the Backup Recovery Console, not David (two targets, no menu; the console sits beside him). Retrying from further away gave talk. Priya S. (dr_sharma) was the same: first `interact` from the north-west opened the Drug Library Integrity Terminal; after `moveToNear` to about 75 px south of her, `interact` opened her talk. Helen Carver and Dr Hartley: `interact` opened talk each time. Treat as m11: an NPC standing next to a console can lose the tap to the console (David, Priya). A student tapping the NPC from the wrong side may open the terminal instead.
- Sever confirm (shot 24_sever.png) shows both authorisations ticked and "Both authorisations confirmed. Proceeding will honour CLAIM-HC-007". After YES, the objectives and Sarah's "So the link's cut" followed. warn_sarah was completed by the Sarah talk (stated that the library was tampered with).
- Debrief by Priya matched the second tester's account; credits text I read: "Strong calls: 6 of 7", "Weakest call: how they got in. The phishing email and the stolen VPN login.", Ms Okafor (Bed 2) stable, "MONITORING RESTORED", "INCIDENT CONTAINED". Wall clock for the whole run was roughly 80 minutes of play across both testers.
- Findings total with this addendum: B 0, M 2 (M1 needs one-driver repro), m 11.

## Cleanup
Done at the end of the run (see final message).
