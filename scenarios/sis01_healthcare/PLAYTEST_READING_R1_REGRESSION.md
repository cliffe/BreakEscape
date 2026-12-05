# sis01 reading pass R1: REGRESSION run

- Tester: REGRESSION (Haiku 5.5), scripted regression run, strongest path.
- Question answered: plumbing (default run), with one unexpected-behaviour step (mid-run reload after Helen's first conversation).
- Port: 3002 (keyless, no TTS). Game id: 14571 (sis01_healthcare, id 90).
- Walkthrough source: scenarios/sis01_healthcare/TESTING_WALKTHROUGH.md (checked 2026-11-13; wording may differ).
- Session log: (filled in below once the session starts)

## Stage 0: start (after bootstrap)
- Opening briefing: Sarah's arrival_briefing played via converse (ok:false at the notes minigame, closed with mg close). Notes minigame = Scenario brief. Visitor card in inventory after Sarah's briefing.
- Aims visible (objectives.aims, read by eval): assess_ward active; investigate_attack, authorise_isolation, restore_operations, ncsc_debrief locked.
- Tasks: talk_to_sarah completed; bed4_estimate (opt), collect_mar_charts, pump_dose_check (opt) active.
- Note: meet_ravi shows "active" inside the still-locked investigate_attack aim (task status ahead of aim).

## Stage 1: Bed 4 escalated early (PASS)
- Read Bed 4 monitor (overlay text via DOM: HR 47, SpO2 91%, BP 88/52, CENTRAL STATION OFFLINE). Dismissed with ×.
- Sarah hub: "About Mr Ahmed in Bed 4" -> "Hours at least" (bed4_escalated=true). bed4_estimate completed.
- Globals after: bed4_escalated true, patrol_nurse_at_bed4 true, patient_bed4_state "attended".
- Aims: assess_ward still active until MAR charts read.
- Harness note: first moveToNear to Sarah returned arrivedAt (219,180) with reason arrived-but-outside-plain-range while the walk was still in progress; a second moveToNear arrived at (494,115). Converse before the second move gave no-effect-confirmed. Harness timing, not a game finding.

## Stage 2: MAR charts and Bed 2 pump tamper caught (PASS)
- MAR charts picked up (interact via minigame "notes"); read; close. paper_charts_collected true; collect_mar_charts completed; assess_ward completed; investigate_attack active (meet_ravi shown as active task).
- Bed 2 pump (Phaser canvas, no DOM text; read via screenshot). Entered 2 (canvas 538,208 = keypad "2"), CONFIRM. Modal "DOSE BELOW LIBRARY MINIMUM, LIBRARY MIN: 20 mg/hr, Paper MAR prescription 2.0 mg/hr, The pump and the paper prescription disagree."
- Chose ENTER A NEW RATE (did not KEEP MY ENTRY). Entry cleared, nothing set: pump_dose_correct false, pump_dose_error false, drug_library_override false, bed2 stable.
- Closed pump with X. pump_dose_check (opt) still active, to be redone after the library restore.
- Mistake by the tester: one stray clickCanvas(-1,-1) sent outside the canvas while the pump modal was closed; no effect seen.

## Stage 3: IT office, Ravi, SIEM (partial)
- RFID door to IT Security opened with the visitor card (no lock minigame; enter worked).
- Ravi (ravi_anand): "Tell me what you know" -> "What's wrong with the VPN login?" -> closed with "I'll leave you to it." meet_ravi completed. access_siem and vpn_anomaly active. investigate_attack active.
- SIEM opened (siem-dashboard, 240 s timer shown as TIME REMAINING 03:59 on first read). Sixteen rows, 4 CRIT, 1 HIGH, rest LOW/MED. Escalated bottom-up: RDP-MON (CRIT, row 16) and SMB-AUDIT (CRIT, row 12) escalated.
- NOT done: FINWKS-047 (CRIT, row 1), DC01 (CRIT, row 5), FILE-SRV-03 (HIGH, row 8). siem_escalated still false at the point the session was stopped. Whether the 240 s window had already run out is unknown; the next agent should check the siem timer before escalating.
- Open question: pump_programmed_at appears in the verifier's globals list even though no dose was confirmed. Check whether a cancelled entry sets it.

## Verifier output (session stopped after stage 3)
- Session log: tools/playtest/sis01-regression-r1-session.jsonl (127 commands).
- verify-run.rb 14571 output: progress recorded, 2 rooms, 0 flags, 4 of 6 tasks completed (talk_to_sarah, collect_mar_charts, bed4_estimate, meet_ravi), score 21.

## Earned-secrets table
No secrets used. No flags or PINs needed in this run: the IT office door opened with the visitor card from Sarah.

## Aims and tasks at stops (eval of objectives.aims)
- Stage 0: assess_ward active; investigate_attack, authorise_isolation, restore_operations, ncsc_debrief locked. aim 4 hidden (locked) as expected.
- Stage 2 (after charts): assess_ward completed; investigate_attack active.
- Stage 3: investigate_attack active (meet_ravi completed, access_siem and vpn_anomaly active, brief_ravi locked).
- Aim 4 (restore_operations) still locked. The sever has not happened, so the "stays hidden until sever" check is not yet tested.

## Not run (handover)
- Reload after Helen's first conversation: not reached.
- SIEM: finish escalating FINWKS-047 and DC01 (and optionally FILE-SRV-03). Then check siem_escalated and Ravi's bark.
- VPN log (vpn_anomaly), brief_ravi, both sign-offs (Ravi give_itsec_code, David clinical_signoff), network map SEVER with both forms, ICO early (ig_breach_briefing or hartley_backs_early_ico, then helen_persuaded), backup restore, drug library restore and the pump re-entry at 2 (pump_dose_check), debrief with Priya, credits.
- Bed 2 pump after library restore: enter 2 should give pump_dose_correct with no modal.

## Handover
- Game id 14571, port 3002 (keyless server stopped at the end of this run). Room: it_security_office. Session stopped with session-stop.sh (sprite restored).
- To continue: start the keyless server on 3002 again, then bootstrap a session on game 14571 with resume:"resume". Do not create a new game unless the report is restarted.
- Harness gotchas met: moveToNear can report arrived-but-outside-range while the walk is still moving; take a second moveToNear. The pump is Phaser canvas: drive it with clickCanvas using keypad centres (keys 1-3 at y 208, 4-6 at 263, 7-9 at 318, . 0 DEL at 373; CONFIRM at 539,433 in canvas px) and read it with screenshot.
- Blocker status: none found so far; the run is incomplete, so no verdict on the ending.

## Scores (provisional, stage 3 only)
- Fun 3, pacing 3, clarity of goals 4 (task titles were clear), openness 3 (SIEM triage is reading-heavy with a 240 s timer), teaching 3 (not yet seen: the pump modal explained the mismatch well).

## Part 2 (REGRESSION, same game 14571, port 3002, log tools/playtest/sis01-regression-r1-session-part2.jsonl)

Server on :3002 was down at start; restarted with start-keyless-server.sh 3002. Game 14571 resumed cleanly (no new game). Reloads spawn in ward_7 (intentional).

### Stage A: SIEM, VPN, sign-offs
- SIEM: the 240 s timer had not run out (03:48 on reopen, 02:55 after a few clicks). No miss, so the Ravi miss bark was not exercised. Not checked whether Ravi's siem_escalated bark played (no bark capture in this run).
- Harness error (mine): index-based clickControl on the SIEM hit IDS-CORE (MED) because the live alert stream inserts rows at the top. IDS-CORE is queued as escalated. FINWKS-047 and DC01 were then escalated by DOM click on their own rows. siem_escalated=true, access_siem completed. FILE-SRV-03 (optional) not touched.
- Finding: mg getState text is capped at 2000 chars, so the escalation queue and TIME REMAINING were not in the reply. Read them from document.body.innerText.
- VPN: anomaly is m.blake (185.220.101.47, RO, no MFA). w.price (UK, no MFA) is a near-miss decoy. Lookups run, then FLAG ACCOUNT, then CONFIRM. vpn_anomaly completed.
- Ravi: converse, chose contractor / isolating / before last night, then leave. brief_ravi and ravi_signoff completed. itsec_authorised=true. Inventory after: visitor card and Notepad only. The signed form is not a separate item (it is in the notes).
- David: HC-001 judged "doesn't hold" (correct per evidence), cost answer "EHR copy" (correct), then sign-off. david_safety_case completed, clinical_eng_authorised=true. No map send-back was triggered because network_rules_reviewed was still false at this point. Form again in notes.

### Stage B: SEVER
- Opened the first rule (Ward 5 dual-homed): network_rules_reviewed=true. SEVER unlocked. Hint named both signed forms.
- Confirm modal showed both ticks. YES: network_isolated=true, network_isolation_authorised=true. authorise_isolation_panel completed.
- Aim 4 (restore_operations) was locked before SEVER and active after. Optional tasks advise_helen_ransom and tell_hartley_disclosure are active and not ticked, which is expected until their conversations. notify_ncsc (optional) is also active.

### Stage C: Helen first conversation, then reload
- Helen first conversation ended at "Give me a minute first" (ico not sent). Then reload (?skip_resume=1, bootstrap resume).
- After reload: every aim, task and checked global matched the pre-reload snapshot. Only the room differed (ward_7). Helen's hub options survived.

### Stage D: ICO with Helen
- Sent after isolation ("Send it"): ico_notified=true, helen_ico_advisory completed, authorise_isolation aim completed.
- Plan gap: ico_notified_early stayed false. The early path in the walkthrough is the argued pre-isolation route, so this run did not exercise it. Please check the intent.

### Stage E: restore (partial)
- Backup console: chose Vendor Cloud (CLEAN, 18 h). NAS needs Ravi's integrity scan, not run. Confirmed. initiate_backup completed, backup_restore_initiated=true.
- Not yet done: verify_drug_library (drug library checker, needs the binder and MAR charts), warn_sarah (locked), Bed 2 pump re-entry (pump_dose_check optional), debrief (Priya), credits.

### Aims at the last stop
- assess_ward completed. investigate_attack completed. authorise_isolation completed. restore_operations active (initiate_backup done, verify_drug_library active, warn_sarah locked). ncsc_debrief locked (attend_debrief active inside it).

### Handover
- Game 14571, port 3002. Session tag 14571. Room: major_incident_room area / it_security_office; last action at the backup console.
- Next steps: drug library verify (drug_library_checker, Major Incident Room), then Bed 2 pump re-entry at pump (pump_dose_check), then Priya's debrief, then credits. Then verify-run.rb 14571.
- Harness gotchas: SIEM rows shift live (use DOM row clicks); mg getState text capped at 2000 chars; converse with choices regex works well; the stale sprite file tools/playtest/sprite-restore-14571.txt existed before this session.

## Part 3 (REGRESSION, game 14571, port 3002, log tools/playtest/sis01-regression-r1-session-part3.jsonl)

Server restarted on :3002 at the start of Part 3. Harness session re-attached to 14571 with `session-start.sh` (headless). A first attempt set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium`, which does not exist in this environment, so the harness exited. Retried without it and it opened cleanly. Bootstrap resumed on ward_7 (reload spawn, intentional). Inventory was unchanged: visitor card and Notepad.

### Stage 1: drug library verify
- Route: ward_7 -> it_security_office -> major_incident_room (`enter` x2, no locks). Walking into the room needed no extra steps.
- Manufacturer binder (`pump_manufacturer_binder`) opened a notes viewer. Closed with `mg close`. Walkthrough and game state agreed: `manufacturer_datasheet_available` was false before the read and true after it.
- Drug library checker opened directly on `interact`. Status bar read "NOT VERIFIED". Tabs DIFF VIEW and VERIFICATION were disabled until the scan ran.
- INTEGRITY CHECK: running verification (`clickControl` on [RUN INTEGRITY VERIFICATION]) showed MORPHINE FAIL and "COMPROMISED - DO NOT DEPLOY". Morphine row and hash mismatch shown. `drug_library_compromised` set.
- DIFF VIEW: the changed fields matched the walkthrough (DOSE_MIN 0.5 to 20, DOSE_MAX 4 to 40, RATE_MAX 4 to 40). Timestamp reads "2025-11-03 18:47", the walkthrough says "Mon 18:47". Same thing, different format. Not a bug.
- VERIFICATION: RESTORE stayed disabled until both sources were consulted. Source 1 (paper MAR chart) and source 2 (datasheet) each showed a "[REFERENCE]" button. Each opened a viewer with a CONFIRM button. Restore enabled after both were confirmed.
- Restore: `verify_drug_library` completed. `drug_library_verified`, `drug_library_restored`, `backup_restore_initiated`, `debrief_started` and `sharma_visible` all true afterwards. FLEET REPORT opened and showed PUMP-W7B2-001 affected. It closed on its own after about 5 s (the brief said about 3.5 s, close enough).
- `warn_sarah (opt)` is now in the open task list. Sarah has not been spoken to in this part, so this was not checked.

Stage 1 findings (no blockers):
- Minor (clarity): both source buttons read "[REFERENCE]". Nothing says "read this" or "consult". I only found the step by trying each control. Suggest a label such as "[CONSULT PAPER MAR CHARTS]".
- Minor (teaching): the VERIFICATION tab prints the correct values ("Backup shows: DOSE_MIN 0.5 ...") and the restore button repeats them. The two-source check becomes two clicks with no decision in it. The lesson is that you need two sources. The learning is that the backup is correct, and the screen already says so. Consider hiding the target values until both sources are read, or asking the player to pick the value from the sources.
- Fun: the morphine row failing in the scan is a clear reveal and the tampered-date line ("No pharmacist approved it") lands well. The fleet report reads as a real consequence for Bed 2.
- Stuck moments: none beyond the [REFERENCE] label above (about 30 s).
- Reading vs doing: most of this stage was clicking. The notes read were short.

### Stage 2: Bed 2 pump re-entry
- Route back: it_security_office -> ward_7 (`enter` x2), then `moveToNear` and `interact` on bed2_pump_terminal. The pump opened directly.
- The pump is drawn on a Phaser canvas. `mg getState` returns only the close button, so I read the labels from the Phaser scene texts and clicked the keypad with `clickCanvas` on the text centres. `clickText` finds nothing on this pump.
- Labels on screen before entry: "PATIENT OKAFOR, A.", "DRUG MORPHINE SULPHATE (IV)", "CURRENT RATE: -- mg/hr", "LIBRARY RANGE: 0.5 – 4 mg/hr", "ENTER NEW RATE (mg/hr):", keypad 1-9 . 0 DEL, one CONFIRM. The prescription panel shows "RATE 2.0 mg/hr".
- Entered 2 and pressed CONFIRM. No modal. `pump_dose_correct` true, `pump_dose_error` false, `drug_library_override` false. The minigame closed and `pump_dose_check` left the task list.
- I did not enter an out-of-range value or a wrong in-range value. The walkthrough paths for those would have set `pump_dose_error` on CORRECT, and the brief said not to change outcomes beyond the re-entry.

Stage 2 findings:
- Labels match what the nurses and Sarah said, with one gap. Amy (npc_patrol_nurse.ink line 81) says "Sarah still wants a second nurse on every new rate". Line 83 says nothing goes on a pump until pharmacy clears the library. The pump took the rate with a single CONFIRM. No second-nurse prompt, no pharmacy check. Ink line 251 (David) says "confirm the right values from two sources, then restore". That step was done, so the pump is consistent with David. The second-nurse rule is not on the pump screen and I did not see it enforced anywhere on this path.
- I did not speak to Hamza (pharmacist) or Sarah in Part 3, so I cannot say whether pharmacy had cleared the library before I entered the rate. This is a question for the design side: whether a second nurse or pharmacy sign-off should gate the pump on the restored path.
- Severity: major if the second-nurse rule is meant to bind the player. Minor if it is flavour only. Reporting, not fixing.
- The pump correctly shows the prescription (2.0) and the library range (0.5 to 4), so a player has what they need to check the value.

### Stage 3: Priya's debrief

### Stage 3: Priya's debrief
- Opened with `converse` on dr_sharma after `moveToNear` (about 40 tiles away; she was visible in the Major Incident Room). Opening line: "Are you ready to go through it, or is there something to finish first?" Choices: "I'm ready." / "Give me a few minutes." I chose "I'm ready."
- Patient outcomes: "If a pump says the prescribed dose is below its minimum, what should the nurse do?" Options: raise it to the pump minimum / clear the warning / keep the prescribed rate and query with pharmacy. I picked "Clear the warning" (weaker).
- HC-001 (safety case): "Whose job was it to check that claim against the network, and how often?" I picked "Clinical engineering, at the annual safety review." (weaker).
- HC-003 (library control): "Did that control fail, or did the attacker beat it?" I picked "The attacker beat it." (weaker).
- Isolation: "Who should decide on isolation?" I picked "IT security alone." (weaker).
- Recovery: "When you chose a source, what were you trading?" I picked "Data lost, against time taken." (partly right; the best answer is time on paper).
- Root cause: "how did they get in?" I picked "A phishing email on a finance PC." (partial; the answer is all three).
- Risk review: "What did they have in common?" I picked "Each was unlikely on its own, so nobody planned for it." (weaker).
- Closing: one option, "That's everything, thanks." The three optional closing questions did not appear on this route. The regulatory and ransom sections did not appear either, most likely because their optional tasks (notify_ncsc, advise_helen_ransom) were not done. That fits the design, but the brief lists them in the order, so this is worth a look.
- End: `attend_debrief` completed, `debrief_complete` true, `missionEnd` set. Last line: "Nobody died today. Some of that was your decisions and some of it was luck."

Reasons given per verdict (weaker answers):
- Patient outcomes: gives a reason ("That's the habit they were counting on. Clear it, and she gets ten times her dose.").
- HC-001: gives a reason ("Better than never, but the VLAN project changed the network every month.").
- HC-003: gives a reason ("A random fault doesn't pick the one drug that kills...").
- Isolation: gives a reason ("Isolating takes the EHR copy off every ward...").
- Recovery: no verdict on the trade. "That counts. Tape only gets you back to Friday night." Accepts a partial answer and gives a reason for the data-loss side only.
- Root cause: gives a reason ("That's one. The other was ... with no second factor.").
- Risk: gives a reason ("Unlikely, perhaps. But likelihood times impact...").

Debrief length and drag:
- About 40 Priya lines across 7 questions and 9 stops (one per question, plus the closing). Each question sat on screen for about 5 to 8 lines.
- Wall clock from the first converse to "That's everything" was about 1 min 40 s of run time, with my choices made straight away. A player reading each line would take longer. I did not time reading.
- Dragged in places: the opening block (four lines before the first question) and the HC-001/HC-003 pair. Both are long before any choice comes up. The risk-review answer runs about six lines before its single closing question.

Stage 3 findings (no blockers):
- Minor (clarity): the recovery question accepts "Data lost, against time taken" with "That counts." That is a loose yes. A player who picked the weaker option was not told it was incomplete. Compare "Time on paper" which Priya had already set up in the line before.
- Minor (structure): the closing shows one option. The walkthrough says three optional closing questions. Confirm whether the closing questions are gated.
- Note (design): the route with notify_ncsc and advise_helen_ransom left open skipped two debrief sections. Expected under the current design; flag if those sections should always run.
- Fun/teaching: the verdicts state the consequence (ten times the dose, monthly VLAN changes). The lesson is clear. The wrong answers teach by example.
- Stuck moments: none in the debrief.

### Stage 4: credits and verify-run
- Credits showed on screen: "STATUS:COMPLETE / PHASE:REVIEW". The review log contained "> INCIDENT CONTAINED" and the outcome lines for Ms Okafor (Bed 2, stable after the library was restored) and Mr Ahmed (Bed 4, escalated). Neither patient death global was set, so "CONTAINED" without "WITH LOSSES" is the expected outcome. No "Not Yet" text anywhere on the page. `missionEnd` is client-side only. The verify-run output does not print `mission_concluded_at`, so the server side of the conclusion is unchecked.
- Priya's last line: "Nobody died today. Some of that was your decisions and some of it was luck."
- `verify-run.rb 14571` (run with `bundle exec rails runner` and BREAK_ESCAPE_STANDALONE=true; plain `ruby` fails with NameError on BreakEscape::Game). Summary: game 14571, mission 90, played 1238 s wall clock, room major_incident_room, 15 of 16 tasks complete (warn_sarah still active, optional), score 85, 0 flags, 0 objects unlocked, access model "nothing recorded".
- Session close: `session-stop.sh 14571` printed a traceback. The script's sprite restore runs `bin/rails runner` with no BUNDLE_PATH, and Bundler could not find the gems. The first five lines of that traceback, reproduced with the same command:
  ```
  /home/cliffe/.rbenv/versions/2.7.8/lib/ruby/gems/2.7.0/gems/bundler-2.3.25/lib/bundler/definition.rb:507:in `materialize': Could not find rubocop-rails-omakase-1.1.0, pg-1.4.4, puma-6.6.1, pundit-2.5.2, bigdecimal-4.1.2, ... in locally installed gems (Bundler::GemNotFound)
  	from .../bundler-2.3.25/lib/bundler/definition.rb:187:in `specs'
  	from .../bundler-2.3.25/lib/bundler/definition.rb:244:in `specs_for'
  	from .../bundler-2.3.25/lib/bundler/runtime.rb:18:in `setup'
  	from .../bundler-2.3.25/lib/bundler.rb:161:in `setup'
  ```
  The `session-stop.sh` output tail showed only `from bin/rails:11:in '<main>'`. The owner's sprite stayed on the neutral avatar (`sprite-restore-14571.txt` was still there, saying `female_office_worker_v2`) until I ran `bundle exec rails runner tools/playtest/restore-sprite.rb 14571` with BUNDLE_PATH set. That run exited 0 and removed the file.
- Server on :3002 stopped (TERM sent).

### Severity table (Part 3)

| Severity | Where | Finding | Evidence |
|---|---|---|---|
| Major (needs design call) | Bed 2 pump, stage 2 | The pump accepted a new rate with one CONFIRM. No second-nurse check, and no pharmacy clearance was visible. Amy's line says Sarah wants a second nurse on every new rate. | npc_patrol_nurse.ink lines 81 and 83. Pump texts: "ENTER NEW RATE", "CONFIRM", "LIBRARY RANGE 0.5 – 4". |
| Minor | Drug library, VERIFICATION tab | Both source buttons read "[REFERENCE]". The label does not say to consult or read. | mg controls list, stage 1. |
| Minor | Drug library, VERIFICATION tab | The correct values are printed on the tab and in the restore button, so the two-source check is two clicks. | Tab text "Backup shows: DOSE_MIN 0.5 ...". |
| Minor | Priya, recovery question | "Data lost, against time taken" gets "That counts." Nothing says it is only half the trade. | Transcript, stage 3. |
| Minor | Priya, closing | One closing option ("That's everything, thanks."). The walkthrough lists three optional closing questions. | TESTING_WALKTHROUGH.md "closing_questions". |
| Note | Priya, sections | Regulatory and ransom sections did not appear with notify_ncsc and advise_helen_ransom open. Likely by design. | Stage 3. |
| Harness | session-stop.sh | Sprite restore fails with bare `bin/rails` (no BUNDLE_PATH). The owner's sprite stayed neutral until a manual run. | Traceback above. |
| Harness | session-start | `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium` does not exist here. Without the variable the session opened. | session err file. |
| Harness | verify-run.rb | `ruby tools/playtest/verify-run.rb` fails with NameError. Needs `bundle exec rails runner`. | Stage 4. |
| Harness | pump canvas | `mg getState` returns no text for the infusion pump, and `clickText` does not reach its keypad. Labels had to be read from Phaser scene texts. | Stage 2. |

Blockers: none in the scenario. Every stage reached its completion state (verify_drug_library, pump_dose_check, attend_debrief, credits).

### Fun and teaching notes

- Fun: the scan reveal (morphine row fails, "No pharmacist approved it") lands. The debrief verdicts state consequences ("ten times her dose", "changed the network every month"). That is the best teaching beat in the run.
- Teaching: the wrong debrief answers teach by example, because each verdict gives the reason. The weak point is verification: the two-source step shows the answer, so the player learns the rule but makes no real choice.
- Reading vs doing: about 40 lines of Priya text across the debrief, and the rest of this part was clicking.
- Stuck moments: about 30 s finding the source buttons on the VERIFICATION tab ("[REFERENCE]"). No other stuck moments.

### Final scores (Part 3, one run)

- Fun: 3. The reveal and the debrief are good. The pump and the verification steps are a few clicks each.
- Pacing: 3. The debrief is about 40 lines before its last question. The pump and drug library stages moved at a good pace.
- Clarity of goals: 4. Task titles matched what I had to do, apart from the [REFERENCE] labels.
- Openness of decisions: 3. The pump has one route after restore, and the debrief answers are right or wrong with a reason.
- Teaching: 4. Each verdict states a reason, including for the weaker answers.

### Handover

- Game 14571 finished: stages 1 to 4 done, `session-stop` run, sprite restored, server on :3002 stopped. No further state to resume. The verify-run score is 85.
- Assumptions: (1) the second-nurse rule for the pump is meant to bind the player, which I could not confirm from the walkthrough; (2) the regulatory and ransom sections are skipped because their tasks are optional, which I took from the walkthrough and did not check in the ink.
