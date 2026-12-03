# sis02 and sis01 pre-deploy proofs: log-filter CSS and toast repro

Commit under test: `bc71cb135` (sticky detail buttons, scroll cue) and `dbc8cd5a3` (plain one-line flag confirm), branch `sis02-predeploy-fixes`.

Run conditions: port 3002 only, keyless server, one browser session at a time, 1400x1000 viewport, headless because the host load average was about 29. Sprite pinned to `female_office_worker_v2` on every game. Not a blind run: scenario files were read for object and room ids.

## 1. sis02, HMI-ENG-02 session log (PASS)

Game 15389, started in `engineering_workshop` with `--start-room engineering_workshop --carry-npc helen_marsh --carry-npc priya_s`.

- `sis02-1-table-scroll-cue.png`: table with the 4px scroll cue at the bottom edge, "RESULTS: 40 entries".
- `sis02-1b-table-scrolled.png`: table scrolled to the c.ellison row.
- `sis02-2-row-selected.png`: session detail pane with [LOOK UP IP], [INVESTIGATE ACCOUNT] and [FLAG SESSION] pinned at the foot. All three fully visible, nothing overlapping. The STATUS line is cut at the pane edge and the pane scrolls, as designed.
- `sis02-3-flag-confirm.png`: confirm dialog reads "Press CONFIRM to flag this session, or X to go back." Square corners, pixel font, no blur.

Not confirmed: the confirm was backed out with X and not submitted.

## 2. sis01, VPN authentication log (PASS for layout)

Game 15390, started in `it_security_office` (the card gate blocks the room otherwise).

- `sis01-1-table.png`: table before selection.
- `sis01-2-row-selected.png`: first selector click landed on f.rahman, not m.blake. Recorded as a harness selector fault, not a game fault.
- `sis01-3-blake-row-detail.png`: m.blake 2025-11-03 08:52, 185.220.101.47, RO, MFA NO. Three buttons visible at the foot of the pane. The row was selected with a DOM click on the row, so this is a synthetic click, not a pointer click.
- `sis01-4-flag-confirm.png`: confirm dialog "Flag m.blake's login from 185.220.101.47 (Romania) as suspicious? Ravi will be told." The header instruction is "NEXT STEP: press CONFIRM below to flag this session. The X goes back without flagging." This is the sis01 wording, not the sis02 wording, which the brief did not ask to match.

Not separately checked: the scroll cue on the sis01 table.

## 3. Duplicate "Note Added" toast repro (sis02, not reproduced as two toasts from one read)

Game 15393, normal start (`scada_control_room`), no head start. MutationObserver on `document.body` installed before the first read. Toasts read with the `toasts` command after each read.

| Read | Toasts raised | Text |
| --- | --- | --- |
| 1 | 1 | Note Added: Added "NIS Notification Form" to your notes. |
| 2 (after closing the form) | 1 | Note Added: Added "NIS Notification Form" to your notes. |
| 3 (after closing, with a `window.gameAlert` wrapper) | 0 | none |

Read 1: the observer matched two leaf nodes with that text. One was the toast message. The other was the `.game-display-title` heading of the form overlay, which repeats the form name. A naive text count therefore reports 2 for a single toast. This may explain a tester report of "twice", but it is a hypothesis.

Read 2 raised a second "Added" toast for a note already in the notes list. Read 3 raised none. The toast did not repeat on every open, so the cause is not clear from these reads.

Likely sources of the message (not confirmed in a stack):
- `public/break_escape/js/systems/inventory.js:633` (`announceNoteAdded`, no dedupe in the function itself)
- `public/break_escape/js/systems/npc-game-bridge.js:53` (`_receiveNote`, toasts only when `addNote` reports a new note)

Next step if this must be settled: wrap `window.gameAlert` from page load, before the first read, and capture the stack on every call, then repeat a read with the form already in the notes.

## Clean-up

- Games created: 15388 (created with the workshop head start but without carries, never driven), 15389, 15390, 15393. `restore-sprite.sh` run on each.
- Session logs: `tools/playtest/sis02_energy-predeploy-session.jsonl`, `tools/playtest/sis01_healthcare-predeploy-session.jsonl`, `tools/playtest/sis02_energy-toast-session.jsonl`.
- Keyless server on :3002 stopped. No playtest-session process left running.
- Screenshots: `tmp/screenshots/sis_predeploy_css/`.

## 4. highlightAnomaly (b36d68186)

Commits under test: `b36d68186` (optional `highlightAnomaly`), with `0179baf14` (main merged in) checked out for the runs. The first page load of the sis02 game overlapped the merge window and was closed before any check, so every count below comes from a fresh page load on `0179baf14`. Headless, 1400x1000, keyless server on :3002, sprite pinned to `female_office_worker_v2` and restored after each game.

### sis02, HMI-ENG-02 session log: PASS

Game 15725, started in `engineering_workshop` with `--carry-npc helen_marsh --carry-npc priya_s`. Workstation `hmi_eng_02`, minigame `log-filter`.

- `.lf-anomaly-row` count: 0. `.lf-duration-growing` count: 0. Both read before the row was selected.
- c.ellison row (SID-7841-AO, 2026-03-21 01:47, 04:43+, ACTIVE): class `lf-log-row` only, no amber. Screenshot `sis02-2-ellison-row.png`.
- Selected by DOM click, detail pane shows FLAG SESSION. Screenshot `sis02-3-ellison-selected.png`.
- FLAG SESSION opened "CONFIRM SESSION FLAG" ("Press CONFIRM to flag this session, or X to go back."). Screenshot `sis02-4-flag-confirm.png`.
- CONFIRM closed the dialog. The log window stayed open with "✓ SESSION FLAGGED" in the detail pane, and the status bar line went blank. Open tasks moved on: `call_marcus_initial`, `find_workshop_key` and `unlock_workshop` appeared. Screenshot `sis02-5-after-confirm.png`.
- Screenshots: `sis02-1-log-table.png` (table before scroll).

### sis01, VPN authentication log: FAIL

Game 15729, started in `it_security_office`, no carries. Terminal `vpn_terminal`, minigame `log-filter`, anomaly keyed `user: m.blake`, `ip: 185.220.101.47`.

- `.lf-anomaly-row` count: 50 of 50 rows (expected 1). `.lf-duration-growing` count: 0.
- The m.blake row at 08:52 (185.220.101.47, RO, NO) is amber, but so are the other 49 rows, including f.rahman, d.chen and l.foster. Screenshot `sis01-1-vpn-log-blake.png`.
- Not flagged, as asked.

Cause, from reading the code (not yet fixed): in `isAnomaly` (`log-filter-minigame.js`, around line 704-707), the anomaly has no `status` or `sourceIp`, so `entry.status === this._anomaly.status && entry.sourceIp === this._anomaly.sourceIp` compares `undefined === undefined` and is true for every row. The VPN rows carry `ip` and `result`, not `sourceIp` and `status`. That clause is in the parent commit (`b36d68186^`) too, so this commit did not add it. I did not run the parent to see whether it also showed 50 rows.

### Clean-up

- Games: 15725 (sis02), 15729 (sis01). Sprite restored on both.
- Sessions closed. Server on :3002 stopped. No playtest-session process left, and no pid files.
- Session logs `tools/playtest/sis02_energy-highlight-session.jsonl` and `tools/playtest/sis01_healthcare-highlight-session.jsonl` are kept locally and not committed.

## 5. sis01 single amber row (98aa80a8f6)

Commit under test: `98aa80a8f6` (matcher only highlights the user-keyed anomaly). Same run conditions as section 4: keyless server on :3002, headless, sprite pinned to `female_office_worker_v2`, sprite restored after each game.

### sis01, VPN authentication log: PASS

Game 15730, started in `it_security_office`, no carries. Terminal `vpn_terminal`, minigame `log-filter`.

- `.lf-anomaly-row` count: 1 (expected 1). `.lf-duration-growing` count: 0. The one amber row reads `2025-11-03 08:52 m.blake 185.220.101.47 RO NO ACCEPT`. Screenshot `sis01-single-amber-row.png`.
- Row selected by DOM click. The detail pane offers [LOOK UP IP], [INVESTIGATE ACCOUNT] and [FLAG LOGIN]. The button label on this log is "FLAG LOGIN", not "FLAG SESSION" as on sis02.
- [FLAG LOGIN] opened the confirm, and [CONFIRM: FLAG ACTIVE SESSION] succeeded. Screenshot `sis01-single-amber-flag-confirm.png` (before confirm).
- Flag succeeded: the "Task Complete: Find and flag the suspicious remote login" toast appeared, and "Mission Updated: Investigate the Attack" followed. Screenshot `sis01-single-amber-after-confirm.png`.

### sis02, HMI-ENG-02 session log: PASS

Game 15731, started in `engineering_workshop` with `--carry-npc helen_marsh --carry-npc priya_s`, as in section 4. The brief's start room `it_security_office` is the sis01 setup. The HMI-ENG-02 terminal is in the workshop, so this check could not run from that room.

- `.lf-anomaly-row` count: 0 (expected 0). `.lf-duration-growing` count: 0. The log shows 40 rows. No flag was submitted.

### Clean-up

- Games: 15730 (sis01), 15731 (sis02). The sprite restore ran on both and reported nothing to undo. No restore file was written for either game.
- Session logs: `tools/playtest/sis01_healthcare-single-amber-session.jsonl` and `tools/playtest/sis02_energy-single-amber-session.jsonl` (kept locally, not committed).
- Keyless server on :3002 stopped. No playtest-session process or pid file left.

## 6. sis02 ENG TOOL HISTORY unmarked (44c35173a)

Commit under test: `44c35173a` (`highlightAnomaly` false also drops the audit-tab amber row and chevron). Run conditions as section 4: keyless server on :3002, headless, 1400x1000, sprite pinned to `female_office_worker_v2` and restored after the game.

### sis02, HMI-ENG-02 session log and ENG TOOL HISTORY: PASS

Game 15732, started in `engineering_workshop` with `--carry-npc helen_marsh --carry-npc priya_s`. Workstation `hmi_eng_02`, minigame `log-filter`.

- Session flagged first: c.ellison 01:47 row selected by DOM click, FLAG SESSION, then CONFIRM: FLAG ACTIVE SESSION. The "Task Complete: Find the session on the jump server that shouldn't be there, and flag it" toast appeared. Investigation objectives moved on to "Message Marcus Webb and Investigate", then "Investigate the SIS", then "Isolate the Attacker".
- ENG TOOL HISTORY tab opened after the flag. `.lf-audit-anomaly-row` count: 0 (expected 0). `.lf-audit-chevron` count: 0 (expected 0). Screenshot `sis02-6-eng-tool-history-tab.png`.
- c.ellison WRITE_CONFIG row (2026-03-21 03:22, H2_ALARM_THRESHOLD 1.0% to 3.8% vol) selected by DOM click, since the harness's pointer clicks could not reach the audit rows. The COMMAND DETAIL overlay opened with operator c.ellison, old value 1.0% vol, new value 3.8% vol, result OK, session SID-7841-AO and the hydrogen note. Screenshot `sis02-7-write-config-detail.png`.
- Banner under the tab title: "The safety controller keeps no change log; this is the workstation's own record." Opening the tab and the detail raised no toast and completed no task. The investigation stays open through the flag step and the objectives above, so the tab does not block it.
- Note: after CONFIRM the log window closed by itself. Section 4 recorded it staying open. The tab was reached by opening HMI-ENG-02 again. Screenshot `sis02-6a-reopened.png` shows the reopened window.
- Screenshot `sis02-14-debug-after-title-click.png` was taken after a first CONFIRM click landed on the dialog title and did nothing. The real button click came next.
- Screenshots: `tmp/screenshots/sis_predeploy_highlight/`.

### Clean-up

- Game 15732. Sprite restored (`restore-sprite.sh`).
- Session closed (79 commands). Session log `tools/playtest/sis02_energy-eng-tool-history-session.jsonl`, kept locally and not committed.
- Keyless server on :3002 stopped and not listening. No playtest-session process left for this game.

## 7. Pre-deploy re-check on 6e04a62a9 (checks 1-5)

Commit under test: `6e04a62a9` (Train 560 merge), checked out as `0c77978c27` on `sis01-predeploy-fixes`, which contains it. Keyless server on :3002 (PID 2648624, stopped at the end). Headless, sprite pinned to `female_office_worker_v2` and restored after each game. Speed `fast`. Scripted, not blind. Shared engine change under test: `_continueAfterVerdict` (T554).

Games: 15827 (normal start, checks 1-4), 15830 (head start in `engineering_workshop` with carries, check 5). Session logs: `tools/playtest/sis02_energy-recheck-game15827-session.jsonl` and `...game15830-session.jsonl` (local, not committed).

| Check | Result | Evidence |
|---|---|---|
| 1 Load and objectives | PASS | Game 15827 loads in `scada_control_room`, openTasks `talk_to_helen`, `check_hmi_readings`, `read_incident_folder`. |
| 2 Person-chat | PARTIAL, second NPC not met | Helen (15827): briefing ran 8 lines with no stall. Hub showed 4 choices; the chain ran 5 NPC lines across three choice stops (3 to 4 options each), no repeated line, no stall. Second NPC: `priya_s` returns `unknown-entity` in 15827 and in the 15830 head start with `--carry-npc priya_s`. Per the walkthrough she appears at the safe state or after the Hall 1 evacuation, which is later on the route. Marcus and Tom are phone-only. Stall timing without input was not measured, since `converse` drives each reply. |
| 3 Phone, two-way | PASS | Game 15827, Tom Hadley thread: 3 two-way exchanges (choices "We think something's wrong", "What exactly do you monitor for us?"), each stop offered 3 to 4 options. Helen's radio thread (`helen_marsh_phone`) is one-way: 4 turns, no choices. |
| 4 Historian and minigame | PASS | Game 15827. Badge door via `lock`; dial read set `anomaly_detected`; historian (`hmi_ops_01`, 12h) marked at 23:12:07 ("Marked 23:12:07"); ANNOTATE, then "CONFIRM: MARK AS INJECTION EVENT AT 23:12". `review_historian` closed and `historian_flatline_found` true. ESD via console station (`esd_station_console`) also set `esd_activated`. |
| 5 HMI-ENG-02 (head start) | PASS | Game 15830. `.lf-anomaly-row` 0; `.lf-duration-growing` 0; c.ellison 01:47 SID-7841-AO row is class `lf-log-row` only. FLAG SESSION, then CONFIRM FLAG ACTIVE SESSION. `identify_rdp_session` completed; openTasks moved to `read_sis_config`, `find_certification_doc`, `confirm_sis_tamper`, `pull_ethernet_cable`, `contact_castletech`. ENG TOOL HISTORY: `.lf-audit-anomaly-row` 0, `.lf-audit-chevron` 0. |

Console: no script errors. Each game logged 404s for `/break_escape/assets/characters/female_office_worker_v2_talk.png` (3 in 15827, 2 in 15830). The pinned sprite has no talk sheet at that path. The chats continued and nothing stalled, but the engine's fallback was not checked.

Head-start command (for the ending agent):

    PLAYTEST_PORT=3002 BE_SPRITE=female_office_worker_v2 BREAK_ESCAPE_STANDALONE=true tools/playtest/new-game.sh sis02_energy --start-room engineering_workshop --carry-npc helen_marsh --carry-npc priya_s

Note: the head-start game's briefing still plays first (Helen, 9 lines). Priya is listed in the room but not interactable there.

Open items: check 2 needs a second person-chat NPC before the safe state, or a route that reaches Priya. The route runs through steps 11 to 20 of the walkthrough; this check did not do that. The hydrogen timers (25 and 43 minutes from the briefing) were not reached.

### 7b. Ending

Commit under test: `6e04a62a9` (checked out on `sis01-predeploy-fixes`). Game 15833, head start. Keyless server on :3002 (PID 2759162, stopped at the end). Headless browser, sprite pinned to `female_office_worker_v2` and restored with `restore-sprite.sh 15833`. Speed `fast`. Session log: `tools/playtest/sis02_energy-recheck-game15833-session.jsonl` (local, not committed).

Head-start command:

    PLAYTEST_PORT=3002 BE_SPRITE=female_office_worker_v2 BREAK_ESCAPE_STANDALONE=true tools/playtest/new-game.sh sis02_energy --start-room scada_control_room --carry-npc helen_marsh --carry-npc priya_s --set priya_s_visible=true --set incident_aware=true --set esd_activated=true --set network_isolated=true --set castletech_contacted=true --set facility_safe_state=true

Deviation: `--set priya_s_visible=true` at load does not fire her `global_variable_changed:priya_s_visible` mapping (setVisible, unlockAim, bark), so `priya_s` returned `unknown-entity` in game 15831 (abandoned). In game 15833 the mapping was fired live in the session by setting `window.gameState.globalVariables.priya_s_visible` and emitting `global_variable_changed:priya_s_visible` (the `window.npcManager.setGlobalVariable` named in the walkthrough is not a function in this build). The debrief itself was not changed. The head start is therefore not a single `--set` list.

Result: PASS.

| Item | Result |
|---|---|
| Debrief to close | `converse` on `priya_s` with `explore:true`, 48 turns, `ok:true`, `closed.alreadyClosed` true. Seven options taken, ending on "Nothing else from us." Last line "Then thank you, all of you. My notes go to Marcus this week." |
| Stall | None. No line or choice was left open at the end. |
| `debrief_complete` | true |
| Credits | Started. Title variant INCIDENT CONTAINED. The text changed between reads at 0 s, about 20 s and about 42 s (SIGNAL ANALYSIS tallies and REVIEW LOG lines moved from the outcome header to later outcome lines). |
| Console and window errors | None. `window.__errs` empty at the end. |
| Processes | Session quit, sprite restored, server 3002 stopped by PID, no port 3002 listener left. A desktop Chromium (PID 8089, not started by this check) was left alone. |

Notes:
- `missionEnd` is not on `window.gameState`, so the credits were confirmed from the DOM text, not a state field.
- The walkthrough's `window.npcManager.setGlobalVariable` is missing in this build. Worth correcting in TESTING_WALKTHROUGH.md.
