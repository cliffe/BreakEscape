# sis01 credits tally: Confirm T (partial, stopped at budget)

Build: branch sis01-tally, commit fbbaf378f. Port 3143. Game id 14632 (session log: tools/playtest/sis01-tally-confirmT-session.jsonl).
Head start: itsec_authorised, clinical_eng_authorised, manufacturer_datasheet_available (plus ward_7 unlocked by new-game.sh).
Screenshots: tmp/screenshots/sis01_tally/ (01-pump-open.png, 02-pump-confirm.png).

## Progress
1. Briefing played through Sarah (hub, pump question). Sarah's pump line: "The pumps run on their own network, but their drug library comes from a central server." Pump opened at Bed 2 with key 2, CONFIRM, then KEEP MY ENTRY. Conflict modal read "DOSE BELOW LIBRARY MINIMUM / LIBRARY MIN: 20 mg/hr / Your entry: 2 mg/hr / Paper MAR prescription: 2.0 mg/hr". After KEEP MY ENTRY: drug_library_override=true, sarah_pump_warned=false. Sarah not told (sarah_tamper_told=false).
2. Sever at the network map: rule opened (network_rules_reviewed=true), SEVER confirmed with both authorisations shown. network_isolated=true, network_isolation_authorised=true.
3. Backup restore: CLOUD (CLEAN, 18 h) confirmed. drug_library_restored=true, debrief_started=true.
4. Drug library source buttons, read before opening: "[READ MAR CHART]" and "[READ DATASHEET]". They differ, neither reads "[REFERENCE]". Each opened a modal, confirmed with #dli-modal-confirm ("CONFIRM - Value noted"). RESTORE from backup then authorised.

## Not reached
- Priya's debrief: debrief_started=true, but no Priya NPC appeared in the Major Incident Room (`interact priya_s` returns unknown-entity; nearby NPCs were david_osei, dr_hartley, dr_sharma, helen_carver). Stopped at the budget.
- The quiz answers, "Strong calls: n of m", and "Weakest call: the pump warning" line: not checked.
- The server round trip for debrief_strong_calls / debrief_calls_asked / debrief_weakest_call: not checked. Last read (before any quiz answers): debrief_strong_calls=0, debrief_calls_asked=0, debrief_weakest_call="none".

## Errors
- window.__test pageErrors: none (drain at end of run).
- Keyless server log: no error entries seen.

## Clean up
- session-stop.sh 14632 (session closed, 1089 commands). restore-sprite.sh 14632 run. Player sprite pinned to female_office_worker_v2 for this game; owner's saved sprite untouched.
- stop-keyless-server.sh 3143 sent TERM. No playtest-session process left.

## Confirm T, part 2

Build: branch sis01-tally, commit fbbaf378f. Port 3143. Game id 14632 (resumed, not created). Session log: tools/playtest/sis01-tally-confirmTP2-session.jsonl (333 commands). Screenshots: tmp/screenshots/sis01_tally/ (10-credits-a.png, 11-, 12-, 13-credits-scroll.png).

### Start state (checked in globals first)
- ico_deadline_missed = false
- sharma_visible = true
- debrief_started = true
- ico_notified = false, network_isolated = true, drug_library_restored = true
- Priya is visible. NPC id dr_sharma (display name "Priya S.") at Major Incident Room, position (2.6, 6.8) in the scenario. Reached via ward_7 → it_security_office → major_incident_room with `enter`.

### Debrief, answers given
1. "I'm ready." (opening choice)
2. Go on, and Go on at each single-choice line
3. Pump question, "If a pump says the prescribed dose is below its minimum...": chose "Raise it to the pump's minimum. The library is there to protect her." Verdict line: "That's the trap. The library had been changed, and the prescription hadn't."
4. HC-003 question, "Did that control fail, or did the attacker beat it?": chose "The control failed. The change went through and nobody noticed." No verdict on the choice itself. Judgement: the line that follows ("the audit log had the change in it, but nobody read it") fits it.
5. "Who should decide on isolation?": chose "IT security and clinical engineering. Each sees a cost the other misses." Verdict: "That's it. Ravi sees the attacker and David sees what the wards lose..."
6. "When you chose a source, what were you trading?": chose "Speed, against how sure we were it was clean." Verdict: "Yes. The NAS was quick, the cloud and tape were clean, and none of them was both." Judgement: the closest option.
7. "How did they get in?": chose "Both, the phishing email and the stolen VPN password." Verdict: "Both." The single-cause options got "That's one" corrections in the ink.
8. "What did they have in common?": chose "Each was a known risk that someone had accepted." Verdict: "Yes. Each one had a name against it and a date..."
9. "What do you do about that?": chose "That's everything, thanks." (the closing choice; no quiz scoring expected here)

Note: the debrief asked six graded questions in total (debrief_calls_asked = 6).

### Globals after the debrief
- debrief_strong_calls = 5
- debrief_calls_asked = 6
- debrief_weakest_call = "pump"
- debrief_complete = true

### Credits (on screen, read from document.body.innerText)
- PASS: "> Strong calls: 5 of 6" (matches the globals 5 and 6)
- PASS: "> Weakest call: the pump warning. The prescription outranks a changed library."

### Persistence check
- Reloaded the page (location.reload()). The bridge came back and the globals read: strong 5, asked 6, weakest "pump", debrief_complete true. PASS, same values.
- The reload put the player in the start room with the Mission Brief popup, which is intentional.

### Page errors
- The drain reported three "Failed to load resource: 404" console entries. The keyless log has one matching 404 for characters/female_office_worker_v2_talk.png (the pinned player talk sprite). Not a debrief issue. Minor, outside this check. Not fixed (never fix anything here).
- No script or exception errors.

### Clean up
- quit sent (session closed). restore-sprite.sh 14632 ran with rc 0.
- stop-keyless-server.sh 3143 sent TERM. Port 3143 is down.
- No playtest-session process for 14632 is running. tools/playtest/14632.pid is left behind but its pid is dead (stale pid file, not removed because repo rules say no rm).
- Nothing committed.

### Verdict
- Priya reachable and debrief completes: PASS.
- Strong calls line: PASS (5 of 6).
- Weakest call line: PASS.
- Globals persist after reload: PASS.
- Errors: only the minor 404 above.
