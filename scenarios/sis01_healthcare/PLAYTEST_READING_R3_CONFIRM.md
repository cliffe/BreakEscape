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
