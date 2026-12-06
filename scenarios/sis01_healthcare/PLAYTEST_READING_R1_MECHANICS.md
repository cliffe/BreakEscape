# sis01 reading pass R1: MECHANICS (event-mapping live checks)

Port 3137. Scope: live proof of the new event mappings (aim 4 optional tasks, reload twins, ICO skip, SIEM miss bark). Not a full playtest.

Games used (each created with new-game.rb, driven by id only):
- Game 14569 (check 1 and 2)
- Session log: tools/playtest/sis01_reading-session-14569.jsonl

## Progress log
- Server up on :3137 (keyless). Game 14569 created (MISSION sis01_healthcare, id 90). Session 14569 open headless, speed fast.

## Setup and head start (read first)
- Game 14569: created and briefly driven (opening briefing only). Session stopped. Abandoned: an unassisted route to the sever (aims 1-3) would not fit the run's budget.
- Game 14572: new-game.rb sis01_healthcare with `--set=itsec_authorised=true --set=clinical_eng_authorised=true`. This is a head start: both signed forms are treated as in hand without playing Ravi's sign-off or David's safety case. Mark as "exercised, not earned" for the dual-auth gate. Everything else (Helen, Hartley, the sever, the aim panel) was played by the harness.
- Panel evidence: `objectives` from `state` (raw task status) plus the rendered DOM (`#objectives-panel .objective-aim`, the player-visible text).

## Check 1: aim 4 stays hidden before the sever (game 14572, session log tools/playtest/sis01_reading-session-14572.jsonl)
Before any answers (start, game 14572): DOM shows only "Assess Ward 7". Aim 4 hidden.
- Helen (major_incident_room, `converse` helen_carver): chose "Leave the ICO for now", then "Is the Board thinking of paying?" -> "Don't pay. We can restore, and paying funds the next one." Global `ransom_advice = dont_pay`.
- Panel after the ransom answer, before the sever: DOM still shows only "Assess Ward 7". Raw `advise_helen_ransom` status `active` (not completed). PASS.
- Hartley (converse dr_hartley): chose "When do we tell patients?" -> "Now. Write to them and say what we know." Global `patient_disclosure = now`.
- Panel after the disclosure answer, pre-sever: DOM still shows only "Assess Ward 7". Raw `tell_hartley_disclosure` status `active`. PASS.
- Sever: IT office, network map, clicked WARD 5 rule was not found as a control (`no-control-matching`), then SEVER was clicked and the confirm reached with both forms shown as authorised. Confirmed with "YES — SEVER LINK". Globals after: network_isolated=true, network_isolation_authorised=true, network_rules_reviewed=**false**.
- Panel after the sever: aim `restore_operations` now shown. `advise_helen_ransom` completed, `tell_hartley_disclosure` completed. `authorise_isolation_panel` completed. PASS for the ticks.
- "Answer them again" after the sever: not possible. Helen's `ransom_talk` is one-shot (`ransom_discussed`) and Hartley's `patient_disclosure_talk` is gated on `patient_disclosure == ""`, so their hubs no longer offer the questions. The ticks came from the sever mapping (Sarah 23/24) instead.
- Side observation (needs a human look): SEVER was reachable before any rule was reviewed (`network_rules_reviewed=false`). The in-game hint says SEVER stays locked until a rule is opened. Either clickControl bypasses a visibly disabled button, or the lock is not enforced. Not yet checked on a fresh game.

## Checks 2-4: not run (handover)
Context limit reached after check 1. Nothing below was run.
- Check 2 (reload twins): not run. Plan: a new head-started game (same --set as 14572), answer Helen's ransom and Hartley's disclosure, reload the page (the harness has no reload command; use `{"cmd":"eval","fn":"() => location.reload()"}` or a page reload via a new session), then sever and read the aim panel. The `game_loaded` mappings (Sarah 25/26) should tick both tasks on load if the sever came first.
- Check 3 (ICO deadline): not run. Plan: fresh game, do not notify the ICO, move the `ico_deadline` timer from the console (mark "exercised, not earned"), confirm `helen_ico_advisory` is skipped and the isolation aim completes after the sever, then confirm the debrief starts (`debrief_started`).
- Check 4 (SIEM miss): not run. Ravi's SIEM console is `siem_console` in the IT office. The `investigate_attack` aim is locked until `assess_ward` completes, so the console needs the aim unlocked (play Sarah's tasks or a `--complete-task` head start, marked). Dismiss a critical alert, then check Ravi's bark names the miss and says to run the console again.

## Gotchas for the next run
- `clickText("WARD 5")` returns `no-control-matching`. Use `clickControl` on the toggle labels ("Ward 5 Dual-Homed Workstations toggle"). Opening a rule first is still the real path.
- `converse` stops at unnamed choices. Helen's start knot asks for choice 3 ("^Leave the ICO"). After that, the hub choices are "^Is the Board" and "^Don.t pay".
- Helen and Hartley need `converse ... close:true` before `moveToNear` works (`minigame-active` otherwise).
- The raw `state.objectives` lists tasks from locked aims with status `active`. Treat the DOM (`#objectives-panel .objective-aim`) as the player's view.
- session-stop.sh printed a bin/rails traceback on game 14569 at stop time. The sprite restore for 14569 was not confirmed. Check `tools/playtest/sprite-restore-14569.txt` and the owner's sprite.

## Status at handover
- Server :3137 stopped. Session 14572 stopped.
- Games: 14569 (briefing only, abandoned), 14572 (check 1 run, sever done).
- Log: tools/playtest/sis01_reading-session-14572.jsonl (session 14569 log at tools/playtest/sis01_reading-session-14569.jsonl).
- Check 1 result: PASS on the aim panel (aim 4 hidden before the sever; both ticks after). Open point: SEVER reachable with network_rules_reviewed=false.
- Checks 2, 3, 4: not run.

## Part 3: ICO deadline and SEVER gate (MECHANICS3, port 3140, game 14574)

Setup: one fresh game, `new-game.rb sis01_healthcare --set=itsec_authorised=true --set=clinical_eng_authorised=true`. Both sign-off flags are head-started ("exercised, not earned"). Ravi's and David's sign-off tasks were not played, so they stay open. Session log: tools/playtest/sis01_reading-mechanics3-session-14574.jsonl.

### Check 3: ICO deadline missed

- Before: ICO not notified, `ico_deadline` not fired. DOM panel showed one aim, "Assess Ward 7".
- Timer moved (exercised, not earned): `window.scenarioTimerDispatcher.startTime -= 2700000`.
- Result: `ico_deadline` fired, `ico_deadline_missed=true`, `debrief_started=true`, `sharma_visible=true`. PASS on the timer.
- `helen_ico_advisory` is `skipped` in the raw state, and the DOM marks it "SKIPPED" under "Authorise Network Isolation". PASS.
- Side effect: the same clock move also fired `bed4_deterioration_1`, `_2` and `_3`. A test move is not isolated, so bear that in mind for any later timer test.
- Panel after the deadline, before any sever: three aims shown, "Assess Ward 7", "Restore Safe Clinical Operations" and "NCSC Debrief". "Authorise Network Isolation" stayed hidden. The restore aim opened through the `debrief_started` relay (scenario.json.erb ~851/857), so aim 4 (restore) is visible before the sever. The brief expected it hidden until then. Its ransom and disclosure tasks are unticked. Flagged as a finding, not a bug call.
- Isolation aim after the sever: `authorise_isolation` is active, `authorise_isolation_panel` is completed, `helen_ico_advisory` is skipped. The aim is still active because `ravi_signoff` and `david_safety_case` are open. The head start set the flags without ticking those tasks.
- Completion not proven. From the ink, David's sign-off needs HC-001 assessed, `siem_escalated`, the rules review (`told_to_look` and `network_rules_reviewed`) and the isolation-cost talk. Ravi's needs SIEM and VPN triage. Both sit behind `investigate_attack`, which is locked behind `assess_ward`. An explore run of David's hub (51 turns) did not reach his sign-off, and the rules review was never done. Budget ran out before the investigate chain.
- Priya's debrief: started with no extra action. Walking into the major incident room opened a person-chat with Priya S. ("Are you ready to go through it, or is there something to finish first?"). I chose "Give me a few minutes" to avoid the ending. She answered "Take them. I'll be here." `attend_debrief` is active. PASS.

### SEVER gate before rules review

- Before the press (IT office, `network_map_screen`, `network_rules_reviewed=false`):
  - `#nsm-sever-btn`: rendered, `disabled=true`, text "SEVER ENTERPRISE → CLINICAL LINK", tooltip carries the locked message.
  - `.nsm-sever-hint-locked` visible: "SEVER is locked until you have reviewed the risk paths..."
  - `#nsm-modal-yes` in the DOM inside the hidden confirm overlay.
- Press 1: `mg clickText "SEVER ENTERPRISE"` returned ok. The confirm overlay (`#nsm-modal-overlay`) became visible: "CONFIRM NETWORK ISOLATION", both authorisations ticked.
- Press 2: `mg clickSelector #nsm-modal-yes`. After: `network_isolated=true`, `network_isolation_authorised=true`, `network_rules_reviewed=false`. The SEVER button is then hidden and disabled.
- After the sever, the panel adds "Authorise Network Isolation" (see above).
- Reading: in `network-segmentation-map-minigame.js`, the SEVER button's click listener calls `_openModal()` with no check on `rulesReviewedSet`. The `disabled` attribute is the only gate. The harness click reached the listener on a disabled button. A real pointer click on a disabled button normally fires no click event, so whether a player can reach it depends on input method. I did not test a real pointer click. Reported, not called a bug.

### Panel summary

- Before any timer move: "Assess Ward 7" only.
- After the ICO move: Assess Ward 7, Restore Safe Clinical Operations, NCSC Debrief.
- After the sever: Assess Ward 7, Authorise Network Isolation (Helen SKIPPED, panel ✓), Restore Safe Clinical Operations, NCSC Debrief.

### Status

- Game 14574 driven only by id. Session stopped. Server on :3140 stopped.

## Part 2 (MECHANICS2, port 3137)

Game 14573 (sis01_healthcare, id 90). Head start: `--set=itsec_authorised=true --set=clinical_eng_authorised=true` (both signed forms treated as in hand, "exercised, not earned"; the dual-auth gate was not played). Ward 7 north door opened with the card that Sarah's briefing gives. Session log: tools/playtest/sis01_reading-mech2-session-14573.jsonl. Server: :3137, stopped at the end.

### Check 2: reload twins

Panel = visible `#objectives-panel .objective-aim` text.

| Step | Panel (aims shown) | Raw status |
|---|---|---|
| 0, before any question | Assess Ward 7 only | n/a |
| 1, Helen ransom asked (`ransom_advice = dont_pay`) | Assess Ward 7 only | `advise_helen_ransom` active |
| 2, Hartley disclosure asked (`patient_disclosure = now`) | Assess Ward 7 only | `tell_hartley_disclosure` active |
| 3, after `location.reload()` | Assess Ward 7 only; both globals kept | both still active |
| 4, network map: Ward 5 rule opened (`network_rules_reviewed = true`) | Assess Ward 7 only | n/a |
| 5, SEVER confirmed with both forms (`network_isolated`, `network_isolation_authorised` true) | Assess Ward 7; Authorise Network Isolation (1 tick); Restore Safe Clinical Operations shows, with `advise_helen_ransom` and `tell_hartley_disclosure` both ticked | both `completed` |

Result: PASS. Both twins tick after the reload and the sever. Aim 4 (Restore Safe Clinical Operations) appears only after the sever. Investigate the Attack stays hidden at every step (its unlock needs `assess_ward`, which is not done).

Notes:
- Helen's choice text has changed since the old gotcha. The start knot now offers "1. What do you need from me?", "2. Shouldn't the ICO hear...", "3. I'll come back". "^Leave the ICO" no longer exists. The ransom question sits under "What do you need", then "Is the Board thinking of paying?", then "Don't pay". The old converse chain stops at "closed-at-choice" and does nothing.
- Helen's hub, and Hartley's, close after their questions are used (`close:true`). Both are one-shot, so a second ask is impossible, as the previous run found.
- The rule toggles in the network map have blank labels in `mg getState`. `clickControl("Ward 5 Dual-Homed Workstations toggle")` returns `no-control-matching`. What works is `mg clickSelector` with `[aria-label="Ward 5 Dual-Homed Workstations toggle"]`. That is a real open of the rule (`network_rules_reviewed` became true), so the previous run's sever with no rule opened was not the normal route. The previous run's "SEVER reachable with network_rules_reviewed=false" observation most likely came from that missed toggle (not tested here; I did not try a sever without opening a rule).
- `cmd.sh` caps one command near 60 seconds. A `waitFor` with a longer `timeoutMs` returns `TIMEOUT` at about 60 seconds, so long waits need looping.

### Check 4: SIEM miss

Game 14573 (same run as Check 2). Opened Ravi's SIEM console in the IT office (`siem_console`, type siem_dashboard, 240 s limit). Left every critical alert un-escalated and let the timer run out. Did not dismiss anything.

| Step | Panel (aims shown) | Flags |
|---|---|---|
| Before opening the console | Assess Ward 7; Authorise Network Isolation; Restore Safe Clinical Operations | `siem_escalated` false |
| After the timer ended | same three aims; Assess Ward 7 still required | `siem_escalated` false, `siem_missed_alerts` true |

Engine evidence: the event log shows `global_variable_changed:siem_missed_alerts` (value true), then `minigame_failed` with `missedCritical` listing the critical alerts, then `minigame_ended`. The server's `triggeredEvents` for game 14573 has `ravi_anand:global_variable_changed:siem_missed_alerts:8`: 1, so the mapping fired once.

Ravi's bark: the keyless server received `POST /break_escape/games/14573/tts` with `npc_id` "ravi_anand" and this text (verbatim):

> That's time, and four of those were the attack. Encoded PowerShell. Something on the domain controller reading passwords out of memory. A flood of SMB writes. RDP across zones. Run it again.

Result: PASS on the event and the bark text. The bark names the miss (the four alerts) and tells the player to run the console again.

Caveats:
- I did not catch the bark on screen. The DOM check (`body *` text match) and the toast list were both empty after the timeout, so the bubble had already gone. The text above comes from the `/tts` request body, not from the page. The request was logged at 03:50:33, after the failed minigame, so the bark was held or queued past the moment the flag was set. Whether it waits for the minigame to close, and whether the player sees it, is not proven here. A human watching a headed run would settle it.
- The SIEM console opened before the Investigate the Attack aim was shown in the panel (`assess_ward` not done). Interaction was allowed, but the task that would tick (`access_siem`) is locked. Not a Check 4 failure; flagged for a look.
- `session-stop.sh 14573` printed a Rails traceback at stop, as the previous run did. `restore-sprite.sh 14573` then reported "sprite restored to cliffe_schreuders". `restore-sprite.sh 14569` printed nothing. The owner's sprite for game 14569 is unconfirmed, so check it.

### Check 3: not run (out of scope for this brief).

### Stopped

Session 14573 closed (157 commands, 0 flags used). Server :3137 stopped. Session log: tools/playtest/sis01_reading-mech2-session-14573.jsonl. Flags XML: none (no VM flags). Game 14573 is the only game driven in this part; the head start was the two `--set` flags plus `ward_7` unlock from the scenario setup.
