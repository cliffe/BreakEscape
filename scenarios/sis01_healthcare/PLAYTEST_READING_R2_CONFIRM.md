# sis01 reading R2 confirmation playtest (partial, handed over)

Status: **incomplete.** No check (1 to 7) has reached its verdict. The run stopped at about 150k tokens with game 14590 open in the Major Incident Room. Checks 1 to 7 are all still open.

Which question: plumbing (intended route, checks 1 to 7 as briefed).

## Server, games, sessions

- Keyless server on port 3137, started from the worktree. Stop it with `tools/playtest/stop-keyless-server.sh 3137` once the run is finished.
- Games created by this run (all `sis01_healthcare`):
  - 14590: game A, active session. Log `tools/playtest/sis01_reading-r2-A-14590-session.jsonl`. Checks 1, 2, 5 (and part of 3) are planned here.
  - 14591: game B, created, not driven. Planned for checks 3, 4 and 6.
  - 14592: game C, created, not driven. Planned for checks 6 and 7.
  - 14584: first game A. Created with `--give ravi_rfid_card`, which aborted, so the game was recreated. Driven for 17 commands, then quit. Log `tools/playtest/sis01_reading-r2-A-14584-session.jsonl`. Not part of the verdicts.
  - 14585, 14586: created with a head-start that was later abandoned. Never driven.
- Sprite restored with `tools/playtest/restore-sprite.sh` for 14584, 14585 and 14586. **14590, 14591 and 14592 still need `restore-sprite.sh` when the run ends.**

## Head-start used (for games 14590 to 14592)

`new-game.rb sis01_healthcare --set paper_charts_collected=true --complete-task collect_mar_charts --complete-task meet_ravi --complete-task access_siem --complete-task vpn_anomaly --complete-task brief_ravi`

`briefing_played` is not set, and `talk_to_sarah` is not completed, so the opening briefing is played for real. The keycard comes from Sarah.

## Harness notes (for the next agent)

- `--give ravi_rfid_card` aborts with "no object with id 'ravi_rfid_card'". The keycard is an `itemsHeld` entry with no id. Do not use `--give` for it. Let Sarah's briefing hand it over. Skipping `talk_to_sarah` with `--complete-task` leaves the IT office RFID door locked and the card out of the inventory (game 14584 showed this).
- `briefing` shows as `briefingPending` after bootstrap. `converse` with an id fails with `minigame-active` while the person-chat is open. Use `{"cmd":"converse"}` with no id to continue it. Then `mg close` on the scenario brief notes.
- Multi-line `eval` functions sent through a shell `python3` JSON wrapper hung `cmd.sh` for 120 s. Single-line `fn` strings worked.
- The /tts wrapper is installed on game 14590's page with `window.__ttsLog` (fetch and XHR). It holds 0 entries so far, because no bark has fired yet. A reload clears it and it must be reinstalled.

## Aim and task state at the last read (game 14590, before the Major Incident Room)

- Aims: assess_ward completed, investigate_attack completed, authorise_isolation active, restore_operations locked, ncsc_debrief locked.
- `activeTasks` lists `initiate_backup`, `verify_drug_library`, `notify_ncsc`, `advise_helen_ransom` and `tell_hartley_disclosure` while their aim is locked. Check 1 asks that aim 4 stays hidden. The displayed aim list must be read, not `activeTasks`. This is an observation for the next agent, not yet a finding.

## Route reached

Ward 7 (RFID door opened with the keycard) → IT Security office → Major Incident Room (`enter` succeeded). Interactables seen: `command_board`, `backup_console`, `drug_library_checker`, `pump_manufacturer_binder`, `ig_breach_briefing`, `mir_incident_log`. Helen was not yet spoken to.

## Check results

| # | Check | Result |
|---|-------|--------|
| 1 | NCSC before sever; aim 4 hidden; sever with both sign-offs | Not run |
| 2 | Restore and library before ICO; "Decide with Helen when the ICO hears" stays active; ICO completes | Not run |
| 3 | David refuses before the map, then accepts after | Not run |
| 4 | Pump KEEP MY ENTRY without telling Sarah; debrief verdict and Okafor credits line quoted | Not run |
| 5 | Drug library VERIFICATION source buttons quoted | Not run |
| 6 | Bed 4 critical while away; Sarah's bark text from /tts | Not run |
| 7 | ICO-missed path: debrief opens; aim 4 hidden unless isolated | Not run |

## Findings so far

None. The run has not reached a check.

## Handover

- Next step: in game 14590, Helen in the Major Incident Room. Use `converse` with `choices` for the NCSC option, then check the objectives aims list (aim 4 hidden) and that `notify_ncsc` has not ticked. Then Ravi's sign-off, David's sign-off attempts (check 3), the network map and SEVER (check 1).
- Game 14591 (B) and 14592 (C) are unused and start fresh with `bootstrap` and the same briefing steps.
- At the end: `restore-sprite.sh` on 14590, 14591, 14592; stop the server on 3137; run `verify-run.rb` on each driven game and paste the output into this file.

## Confirm D: pump weak route, Priya's verdict, credits (port 3141, game 14596)

Result: **NOT COMPLETED. Checks 1 to 5 not reached.** The run stopped at the Bed 2 pump keypad.

- Step 1 (briefing, pump with paper MAR charts): PARTIAL PASS. `briefing_played` true, `paper_charts_collected` true (MAR Charts — Paper Backup read at Ward 7 notes stack, task `collect_mar_charts` completed 04:49:27Z). The pump opened with its own screen. The "PAPER MAR CHARTS REQUIRED" gate did not fire.
- Pump choice (KEEP MY ENTRY): NOT RUN. The infusion pump renders on a Phaser canvas. `mg getState` returns only `text: "×"` and `fields: []`, `mg type` finds no field, and `mg clickText "2"` gives `no-control-matching:2`. The keypad has no DOM text and the bridge does not expose its coordinates, so the dose could not be entered and the conflict modal was never reached. The harness gap is in the bridge, not the scenario. Fixing it means exposing the pump's keypad to `mg` or `clickCanvas`.
- Step 2 (sever, backup, drug library): NOT RUN.
- Step 3 (Priya's pump verdict): NOT RUN.
- Step 4 (credits Okafor line "never told Sarah"): NOT RUN.
- Step 5 (credits check on David's form): NOT RUN.

Observation, not a fix: the scenario's source for the pump's modal button defaults to `CONFIRM OVERRIDE — USE PAPER MAR` (infusion-pump-minigame.js, `sd.hold_label`), while the walkthrough and the brief say KEEP MY ENTRY. The scenario data may override the default; I did not check.

Verifier output (`BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb 14596`), pasted in full:

```
game            14596  (mission 90)
current room    "ward_7"
unlocked rooms  1: ward_7
inventory       3: Notepad, Northgate IT Security — Visitor Access Card, MAR Charts — Paper Backup
flags submitted 0
tasks_completed 2  (talk_to_sarah, collect_mar_charts)
VERDICT: BOOTSTRAP ONLY — 0 rooms beyond the first, 0 objects unlocked, 0 flags submitted.
```

Session log: `tools/playtest/sis01-confirmD-session.jsonl` (195 commands). Session closed with `quit` after `sync`. Keyless server on 3141 stopped. Sprite restored to `cliffe_schreuders`.

Note on the head starts: `talk_to_sarah` completed through the briefing dialogue, not `--complete-task`. The Visitor Access Card came from the briefing, as the brief expects.

## Confirm B: ICO task stays open, drug library buttons (port 3138, game 14594)

Head start: `--set=itsec_authorised=true --set=clinical_eng_authorised=true` (plus the script's default `ward_7` unlock). Briefing played through `converse`. Session log: `tools/playtest/sis01_reading-r2-B-14594-session.jsonl`.

- Sever first (network map, both forms already set by the head start): PASS. Rule opened on the Ward 7 domain join, SEVER unlocked, confirm modal showed both authorisations ticked, and after YES the map read "LINK SEVERED". `network_isolated` and `network_isolation_authorised` true.
- Backup restore (Major Incident Room, Vendor Cloud Backup): PASS. `backup_restore_initiated` true, `initiate_backup` completed, result "RESTORE INITIATED — VENDOR CLOUD BACKUP, ETA 18 HOURS".
- Drug library buttons: PASS. The VERIFICATION tab shows "[READ MAR CHART]" (disabled, paper charts not collected) and "[READ DATASHEET]" (enabled). The labels differ and neither reads "[REFERENCE]".
- ICO task before Helen: PASS. `helen_ico_advisory` active, not skipped. `debrief_started` false, `sharma_visible` false, `attend_debrief` still active.
- Talk to Helen and send the ICO: PASS. Choices "What do you need from me?" then "Send it. Say what we know and what we've done." Transcript: "Sending. What happened, whose records, and that we've isolated. I've logged the time." `helen_ico_advisory` completed, `ico_notified` true.

Not run: `verify_drug_library` stays active. Completing it needs the paper MAR charts (Sarah's drawer) and the InfusionGuard datasheet, which were outside the brief's no-exploring limit. So the debrief never started in this game and the "debrief does not swallow the ICO task" check was not tested in a live debrief. Confirm D covers the debrief.

Harness notes: `mg clickControl` takes a control index, not a label, for the network map rules. The eval function with a `:` inside a template-style string failed with "Unexpected token ':'", so the eval code was rewritten. The person-chat with Helen was left open at a choice; the server was stopped without `session-stop.sh`, as the brief asked.

## Confirm A: aim 4 stays hidden through the NCSC answer (port 3137, game 14595)

Setup: `new-game.rb sis01_healthcare --set=itsec_authorised=true --set=clinical_eng_authorised=true`, headless, keyless server. Sarah's briefing played in full. Sarah's keycard was taken from the briefing, and the IT security door opened with it.

1. **PASS.** Helen (`helen_carver`) in the Major Incident Room. Route taken: "What do you need from me?", then "Should we bring in the NCSC?", then "Ask them now. They can help." Helen replied: "Done. I've given them our reference and the ransom note."
2. **PASS.** After that answer: `ncsc_notified` = true. Task `notify_ncsc` = active (not completed). Aim `restore_operations` = locked, with its tasks not yet open.
3. **PASS.** Sever at the network map. The map started with SEVER locked until one rule was opened, so I opened the Ward 5 risk path first. The confirm dialog read: "✅ IT Security (Ravi Anand) — authorised" and "✅ Clinical Engineering (David Osei) — authorised". Note that the head start sets the two authorisation globals; I did not hold the physical signed forms. After YES: `network_isolated` = true, `network_isolation_authorised` = true. Aim `restore_operations` became active, `notify_ncsc` became completed, and `authorise_isolation_panel` completed. Map text: "Link severed. Read the results, then close the map with the X to carry on."

Cleanup: keyless server on :3137 stopped, sprite restore run for game 14595. The harness session was left running (not session-stop.sh, per the brief).

## Confirm D (retry): pump weak route, Priya's verdict, credits (port 3141, game 14597)

Fresh game 14597 (not 14596). Head start `--set=itsec_authorised=true --set=clinical_eng_authorised=true`, no flags. Session log: `tools/playtest/sis01-confirmD-retry-14597-session.jsonl` (251 commands, quit after sync). Keyless server on 3141 stopped; sprite restored to `cliffe_schreuders`.

Canvas coordinates from the brief were confirmed by screenshot (page offset about 308,245). Key 2 at (537,207), CONFIRM at (539,433), then the conflict modal "DOSE BELOW LIBRARY MIN / Your entry: 2 mg/hr" with KEEP MY ENTRY at (392,343). The pump did not stall.

- **Step 1, pump (KEEP MY ENTRY): PASS.** `drug_library_override` true, `sarah_pump_warned` false. Sarah not told afterwards.
- **Step 2, process: PASS.** Sever at the network map (rule reviewed on Ward 7 domain join, then SEVER ENTERPRISE → CLINICAL LINK, YES — SEVER LINK, "LINK SEVERED"; `network_isolated` and `network_isolation_authorised` true). Backup: Vendor Cloud Backup, "RESTORE INITIATED". Drug library: integrity check, MAR chart read, datasheet read, restore from backup; `verify_drug_library` completed. Helen not spoken to about the ICO.
- **Step 3, Priya's pump verdict: PASS.** "The pump called her dose too low, and you kept the chart's rate. Right, but you didn't tell Sarah." / "A weaker call: one confirm was all that stood between her and twenty." No praise of ringing pharmacy. The verdict says "didn't tell Sarah" rather than the words "read-back", so the weaker habit is named.
- **Step 4, credits Okafor line: PASS.** "Ms Okafor (Bed 2): Stable — you kept the prescribed rate when the pump called it too low, but never told Sarah; one confirm was all that stood between her and twenty".
- **Step 5, no credit for a choice not made: FAIL.** Priya: "You isolated with both sign-offs, Ravi's and David's. That's HC-007 working as it should." The player never obtained or chose David's sign-off in play. `clinical_eng_authorised` came from the head start, and David's safety case task was still open. The credits do not name David.
- **Check 6 (orchestrator's extra check): PASS on the stated condition, with a caveat.** After `verify_drug_library` completed, `helen_ico_advisory` was active (not skipped) and `ico_deadline_missed` was false. My first read came after the debrief had already started, so `debrief_started` was already true. The "before the debrief opens" timing was not observed. The state read (`state_d3.json`) shows `debrief_started` true and `sharma_visible` true.

Observation (not a check): the credits overlay appeared at mission end while `helen_ico_advisory` was still open. Priya also says Helen sends the ICO "straight after this meeting", so the ICO task was not closed at the point of the credits.

Verifier output (`verify-run.rb 14597`, tail, pasted in full):

```
tasks           8 in objectivesState, 7 completed
  warn_sarah                         "active"
  talk_to_sarah                      "completed"  at 2026-11-29T04:51:58Z
  attend_debrief                     "completed"  at 2026-11-29T04:56:34Z
  initiate_backup                    "completed"  at 2026-11-29T04:54:15Z
  pump_dose_check                    "completed"  at 2026-11-29T04:53:13Z
  collect_mar_charts                 "completed"  at 2026-11-29T04:52:40Z
  verify_drug_library                "completed"  at 2026-11-29T04:55:19Z
  authorise_isolation_panel          "completed"  at 2026-11-29T04:53:58Z
tasks_completed 7
score           44
VERDICT: progress recorded — 2 rooms beyond the first, 0 objects unlocked, 0 flags submitted.
```

## Confirm C: David's map gate, and the Bed 4 bark (port 3140)

Game 14593 (sis01_healthcare, id 90), no head start. Session log: tools/playtest/sis01-confirmC-session.jsonl.

1. **PASS (Bed 4 bark).** Bed 4 went `distressed` (about 8 min) and then `critical` (about 15 min) with `bed4_escalated` false throughout. The wrapper on `window.fetch` caught the Sarah line on the critical change: `sarah_mitchell`: "Bed 4's alarm has changed pitch. Mr Ahmed is getting worse." (`patrol_nurse` and `bed4_patient` lines also logged at the distressed stage.)
2. **FAIL (refusal points to the map).** First ask, before the map was opened: David refused ("Not yet. I need Ravi's team to confirm what we're dealing with. Triage the SIEM first.") but did not point to the map. His stated gate is SIEM triage.
3. **FAIL (signs after map review).** Opened the Network Segmentation Map, clicked all three rule lines (`.nsm-rule-unreviewed` went to 0; SEVER enabled). Second ask, same hub: David gave the same refusal, "Not yet ... Triage the SIEM first." `ravi_siem_briefed` is false and `siem_escalated` is false. Under this run's conditions the gate is SIEM triage, not the map review. Could be the wrong route for the test, since the map click was by DOM dispatch, not a real pointer click. Suspect scenario if a human confirms the reviewed-rules global is set.

Handover: game 14593 on port 3140, stopped at the end of Confirm C. Budget spent at about 100k tokens. Not run: the `--complete-task` head start in a second game (no budget left).
