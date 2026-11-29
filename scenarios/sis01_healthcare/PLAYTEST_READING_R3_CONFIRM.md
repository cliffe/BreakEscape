# sis01 reading R3 confirmation

## Confirm F: interface cues (port 3138)

Games: 14606 (no head start, steps 1, 2 and 4), 14608 (head start `--set=itsec_authorised=true --set=clinical_eng_authorised=true`, sever and step 3). Server on :3138, stopped at the end. Sprites restored for both games.

Session logs:
- `tools/playtest/sis01-confirmF-session.jsonl` (game 14606)
- `tools/playtest/sis01-confirmF-game14608-session.jsonl` (game 14608)

1. **PASS.** Mission Brief note (notes minigame, 14606): "Tuesday, 07:30. Major Incident at Northgate General Hospital." / "Ransomware hit at 22:15 last night. It has encrypted workstations and reached part of the clinical zone." / "Your job: keep patients safe, find how the attackers got in, contain it, and meet the Trust's reporting duties." Three lines.
2. **PASS.** VPN log terminal (`vpn_terminal`, 14606) shows the on-screen instruction: "Click a row to open it. FLAG LOGIN is inside." Read from the DOM, because `mg getState` cuts the text at 2000 characters.
3. **PASS.** Drug library terminal (`drug_library_checker`, 14608). Clicked `.dli-restore-btn` ("[ RESTORE FROM BACKUP ...]") before opening either source. Message: "Read both sources first." The tab showed "Paper medication charts not collected", which is also in the scenario. Sever was done first: `network_isolated` and `network_isolation_authorised` both true.
4. **PASS, with a caveat.** Network map (14606): clicked the first rule (Ward 5 Dual-Homed), read "Risk paths reviewed. Both signed forms, Ravi Anand's and David Osei's, should be in hand before you cut." Closed and reopened the map. The hint still shows, and `network_rules_reviewed` is true in the saved state. I found no per-rule reviewed mark in the DOM. Every rule line has the same stroke and opacity whether reviewed or not, and the "!" markers are identical. David's sign-off task title: "Review the map's network rules first, then get David Osei's sign-off (Major Incident Room)". It mentions the map's network rules.

Verifier (`verify-run.rb`):
- 14606: "progress recorded", 1 room beyond the first, 0 flags submitted.
- 14608: "progress recorded", 2 rooms beyond the first, 0 flags submitted.

Not tested: the sign-off itself in 14606 and the restore to completion (outside this check).

## Confirm E: pump wording and telling Sarah (port 3137, game 14607)

Head start: itsec_authorised and clinical_eng_authorised set. Budget ran out partway through step 3.

1. **FAIL.** Sarah's briefing (five voiced lines, captured from /tts bodies) never mentions the pump. No principle, and no pump button named. Lines: "That screen behind me's been showing a ransom note since half ten last night. It should be showing six patients' hearts." / "So we're on paper. Two nurses, six patients, and the only alarms are at the bedsides." / "Mr Ahmed in Bed 4 is two days after heart surgery..." / "Ravi left you this pass for the IT office..."
   Note: six Skip clicks ran through the briefing before the first /tts line was logged. The wrapper was installed before those clicks, so the log should cover all voiced lines.
2. **PASS.** At the Bed 2 pump (after collecting the paper MAR charts): key 2, CONFIRM, KEEP MY ENTRY (392,343). drug_library_override true, sarah_pump_warned false. Sarah's first hub option: "1. The pump called 2.0 too low. I kept two against its warning." Not picked.
3. **NOT COMPLETED.** Sever done: network_isolated true, network_isolation_authorised true (no signed forms collected). Backup: vendor cloud source selected, restore not confirmed. Drug library check, tamper, and warn_sarah not reached.
4. **NOT RUN.**

Harness notes: `mg clickControl("CONFIRM")` finds nothing on the sever modal; the button is `.nsm-modal-yes` ("YES — SEVER LINK"). `converse` with close:true left the hub open; `brief` showed it closed.

## Confirm E2: pump KEEP MY ENTRY, then telling Sarah (port 3137, game 14610)

Head start: itsec_authorised and clinical_eng_authorised. Session log: `tools/playtest/sis01-confirmE2-session.jsonl`. Server on :3137 stopped; sprite restored for 14610. Result: **not reached**. Stopped at the drug library source reads (see step 6).

1. Not run as a separate check. Sarah's briefing ran (eight voiced lines in the /tts log, no pump button named).
2. **PASS.** Pump (Bed 2): key 2 (537,208), CONFIRM (539,433), KEEP MY ENTRY (392,343). Afterwards `drug_library_override` true, `pump_dose_correct` true, `sarah_pump_warned` false. The paper MAR charts had to be collected first (the pump showed "PAPER MAR CHARTS REQUIRED"). Sarah's hub, opened with `converse` and not answered: first option "1. The pump called 2.0 too low. I kept two against its warning." Hub closed with `close:true`.
3. **PASS.** Sever at the network map (IT office, reached via the RFID door with the card). Rules: `network_rules_reviewed` true after one rule line was clicked by selector; the other two were not clicked (see harness notes). The confirm modal listed both as "authorised" from the head start. YES (`.nsm-modal-yes`): `network_isolated` and `network_isolation_authorised` both true.
4. **PASS.** Backup console (Major Incident Room): vendor cloud source selected, restore initiated ("RESTORE INITIATED — VENDOR CLOUD BACKUP", ETA 18 hours).
5. **FAIL (stuck).** Drug library terminal: integrity check run, diff view shows the tampered MORPHINE values, VERIFICATION tab opens. Both source buttons still read [READ MAR CHART] and [READ DATASHEET] after clicks (via `clickSelector` and `clickText`), and the restore button answers "Read both sources first." The InfusionGuard binder was read in full (its notes opened), but that did not change the terminal's source buttons. Actions spent on this step: about 12.
6. Not reached: "Tell Sarah the drug library was tampered with", `sarah_tamper_told`, the debrief, Priya's pump verdict, the Okafor credits line.

Harness notes: `mg getState` text starts from the header, so the source rows need a DOM read. No `screenshot` action in `mg`; use the top-level `{"cmd":"screenshot","path":...}`. `mg clickText("VERIFICATION")` also matched the consequence text on the network map ("Pump fleet console..."), so select rules and tabs by selector.

## Confirm E2 (retry): KEEP MY ENTRY, no pump report, tamper told to Sarah (port 3137, game 14611)

Head start: itsec_authorised, clinical_eng_authorised, manufacturer_datasheet_available. Session log: `tools/playtest/sis01-confirmE3-session.jsonl`. Server on :3137 stopped; session quit; sprite restored for 14611. Game 14606 and 14608 not touched. Result: **PASS**.

1. Sarah's briefing (eight voiced lines). Pump not mentioned: "That screen behind me's been showing a ransom note since half ten last night. It should be showing six patients' hearts." No pump button named.
2. Not run as a separate step.
3. **PASS.** Paper MAR charts collected at the Ward 7 nursing station (`paper_charts_collected` true).
4. **PASS.** Bed 2 pump: key 2 (537,208), CONFIRM (539,433), the conflict modal showed "DOSE BELOW LIBRARY MINIMUM", KEEP MY ENTRY (392,343). Afterwards `drug_library_override` true, `pump_dose_correct` true, `sarah_pump_warned` false.
5. **PASS.** Sarah's first hub option stayed "1. The pump called 2.0 too low. I kept two against its warning.", not picked.
6. **PASS.** Network map: rules reviewed (one rule line clicked; `network_rules_reviewed` true, SEVER enabled). YES (`.nsm-modal-yes`): `network_isolated` and `network_isolation_authorised` both true.
7. **PASS.** Backup console: vendor cloud tile selected, CONFIRM RESTORE. "RESTORE INITIATED — VENDOR CLOUD BACKUP", ETA 18 hours.
8. **PASS.** Drug library: RUN INTEGRITY VERIFICATION, then "HASH MISMATCH — MORPHINE". The VERIFICATION tab was enabled only after DIFF VIEW was opened. Both source buttons were enabled (`dli-src-btn-paper_mar_charts`, `dli-src-btn-manufacturer_datasheet`). Each opened its modal, and `#dli-modal-confirm` ("CONFIRM — Value noted") closed it. Both rows then read "CONSULTED ✓". RESTORE (`#dli-restore-btn`) then ran. Final message: "All now restored to the verified values (DOSE_MIN: 0.5, DOSE_MAX: 4, RATE_MAX: 4)."
9. **PASS.** Tell Sarah: the option "2. Someone tampered with the pump drug library. I've restored it from a clean copy." appeared in the hub root. Chose it (`chooseIndex` 2). Sarah: "So the drug library was changed, and it's been put right." Afterwards `sarah_tamper_told` true, `sarah_pump_warned` false.
10. **PASS.** Priya's debrief (answers mostly picked by `converse explore`, with "I'm ready" first). Pump verdict, quoted: "The pump called her dose too low, and you kept the chart's rate, and told Sarah. A defensible call, though one tap on Confirm stood between her and twenty." No "didn't tell Sarah".
11. **PASS.** Credits (end-of-mission REVIEW screen, `missionEnd.kind` credits), quoted from the screen and the review log: "Ms Okafor (Bed 2): Stable — you kept the prescribed rate when the pump called it too low, and told Sarah". No "never told Sarah".

Notes:
- After the restore, the first reopen of Sarah's hub showed only the two follow-up options from the sever line, not the tamper option. I picked "It'll be worth it." (committed) to reach the root menu, where the tamper option appeared. A player who talks to Sarah once after the restore could miss this. Not fixed.
- Priya's explore picks included "Raise it to the pump's minimum", which is the wrong answer in her quiz. Only noted; the verdict still credits the kept rate.
