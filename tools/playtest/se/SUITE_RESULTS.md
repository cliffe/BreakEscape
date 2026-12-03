# SE bridge regression suite results
> **Update (same day):** bridge-e2-full and bridge-e4-full now wait for a live triage Finish button before clicking it. After that change, both pass 13/13 (games 3501 and 3500), so the suite is 22/22. The early click was a test timing race, not a game fault.


Run 2026-10-22 against the working tree, keyless server on :3001, headless, Node 24, 3 at a time. Each bridge had a fresh game from `tools/playtest/new-game.rb`, scored with `check-bridge.mjs --expect`. Rerun with `tools/playtest/se/run-suite.sh [out_dir]` (`ONLY="1b 4 6"` limits it). bridge-3b resumes the game bridge-1b leaves behind, so it shares 1b's game id. bridge-5-600 runs at a 600 px viewport (`VW=600`).

## Run 2026-10-22 (second run, with the newer bridges)

Same setup as below (working tree, keyless server on :3001, headless, Node 24, 3 at a time, a fresh game per bridge; 3b shares 1b's game). `run-suite.sh` now also runs p7-episode, e1-full, e2-full, e4-full and e6-full, and has entries for e3-full and e5-full that are skipped until `bridge-e3-full.jsonl` and `bridge-e5-full.jsonl` exist (neither did on this run). Another agent was playtesting on :3001 at the same time.

Result: 21 of 22 bridges pass (459 of 461 evals). The one failure is a timing race in the test, not a regression.

| Bridge | Scenario | Game id | Passed/expected | Result |
|---|---|---|---|---|
| bridge-1a | test_social_slice | 3469 | 38/38 | PASS |
| bridge-1b | test_social_slice | 3467 | 86/86 | PASS |
| bridge-2 | test_social_slice | 3468 | 15/15 | PASS |
| bridge-3 | test_social_slice | 3470 | 32/32 | PASS |
| bridge-3b | test_social_slice | 3467 (1b's game) | 8/8 | PASS |
| bridge-3c | test_social_slice | 3471 | 4/4 | PASS |
| bridge-4 | test_social_slice | 3472 | 30/30 | PASS |
| bridge-5 | test_social_slice | 3473 | 29/29 | PASS |
| bridge-5-600 | test_social_slice | 3475 | 9/9 | PASS |
| bridge-6 | lab_social_engineering | 3477 | 36/36 | PASS |
| bridge-board-indicators | test_social_board_indicators | 3479 | 13/13 | PASS |
| bridge-e1-full | ca01_invoice_fraud | 3485 | 12/12 | PASS |
| bridge-e2-full | ca02_cv_lures | 3486 (rerun alone: 3489) | 10/12 | FAIL |
| bridge-e4-full | ca04_exec_whaling | 3487 | 12/12 | PASS |
| bridge-e6-full | ca06_texts_and_qr | 3488 | 14/14 | PASS |
| bridge-freetext | test_social_freetext | 3480 | 8/8 | PASS |
| bridge-m5-channels | test_social_m5_channels | 3481 | 20/20 | PASS |
| bridge-m5-slice | test_social_slice | 3476 | 12/12 | PASS |
| bridge-p7-channels | test_social_p7_channels | 3482 | 18/18 | PASS |
| bridge-p7-episode | test_social_episode | 3484 | 37/37 | PASS |
| bridge-p9 | test_social_p9 | 3483 | 13/13 | PASS |
| bridge-r4-door | lab_social_engineering | 3478 | 3/3 | PASS |

bridge-p7-channels now expects 18 (was 17).

### bridge-e2-full (10/12) - stale test (timing race), not a regression

Rerun alone on a fresh game (3489): the same 10/12, so it is not load-related. Two failing evals:

- **line 65 (seq 65)**: the debrief check (stage `debrief`, 6 `.aw-card`, Monday and no-blame panels, a record) threw `Cannot read properties of undefined (reading 'stage')`.
- **line 73 (seq 73)**: the closing check on `phish_recruiter_contact_landed`, no `minigame_failed` and a closed or finished runner returned false.

Cause: the step before them clicks the triage result's "Finish" about 2 ms after the result-screen check, and in e2 that click does nothing. The triage stays open (state still `defend`), so the `episode-runner` waitFor times out after 20 s, and `currentMinigame` is the triage, which has no `.episode`. The bridge's second "Finish" click (seq 66) is what finally completes the triage, so the later evals run against the wrong screen. Evidence: a scratch copy of the bridge with a 1.5 s sleep inserted before that first Finish passes 13/13 (12 plus the sleep eval), scratch copy at the session scratchpad, not committed. bridge-e4-full has the same two steps and passes, so e4's result screen is ready sooner or it wins the race. Fix is a short wait (or a waitFor on an enabled `.tri-finish`) before the click in `bridge-e2-full.jsonl` and probably `bridge-e4-full.jsonl`. Worth a glance from the game side: the Finish button is clickable but silently ignores a click on the e2 result screen for a moment after it appears. I did not look for the cause in the triage code.

## Earlier run 2026-10-22 (17 bridges)

Result: all 17 bridges pass. The first run of the suite had three stale failures (1b, 4, 6); those bridges were reworked to the current intended behaviour and rerun (see the rework section below). The other 14 rows are from the first run.

| Bridge | Scenario | Game id | Passed/expected | Result |
|---|---|---|---|---|
| bridge-1a | test_social_slice | 3358 | 38/38 | PASS |
| bridge-1b | test_social_slice | 3418 | 86/86 | PASS |
| bridge-2 | test_social_slice | 3360 | 15/15 | PASS |
| bridge-3 | test_social_slice | 3361 | 32/32 | PASS |
| bridge-3b | test_social_slice | 3418 (1b's game) | 8/8 | PASS |
| bridge-3c | test_social_slice | 3362 | 4/4 | PASS |
| bridge-4 | test_social_slice | 3419 | 30/30 | PASS |
| bridge-5 | test_social_slice | 3364 | 29/29 | PASS |
| bridge-5-600 | test_social_slice | 3365 | 9/9 | PASS |
| bridge-6 | lab_social_engineering | 3420 | 36/36 | PASS |
| bridge-board-indicators | test_social_board_indicators | 3369 | 13/13 | PASS |
| bridge-freetext | test_social_freetext | 3370 | 8/8 | PASS |
| bridge-m5-channels | test_social_m5_channels | 3371 | 20/20 | PASS |
| bridge-m5-slice | test_social_slice | 3366 | 12/12 | PASS |
| bridge-p7-channels | test_social_p7_channels | 3372 | 17/17 | PASS |
| bridge-p9 | test_social_p9 | 3373 | 13/13 | PASS |
| bridge-r4-door | lab_social_engineering | 3368 | 3/3 | PASS |

## Repeated runs

An unrelated `pkill -f playtest-session.js` ran during this task. None of the 17 runs was cut short: every log ends with `quit`/`session-closed` and every run produced its full eval count (the 3 fails are false or throwing evals, not missing ones). bridge-1b, 4 and 6 were nevertheless rerun once (games 3374/3376/3375) and gave identical counts (61/82, 26/30, 32/35, with 3b 8/8), so the failures are reproducible.

## Rework of bridges 1b, 4 and 6

Rerun with `ONLY="1b 4 6" tools/playtest/se/run-suite.sh`, headless, Node 24: 1b 86/86, 3b 8/8, 4 30/30, 6 36/36. No check was loosened; each changed eval asserts the current behaviour. Eval counts rose (1b 82 to 86, 6 35 to 36) because new evals were added.

### bridge-1b

- **L3, L5**: Confirm is enabled from the start. L5 presses Confirm with nothing picked and asserts "Pick an address first." (role alert) in the panel, nothing written, panel still open; picking an address then leaves Confirm enabled.
- **N2**: Esc on the checklist closes the whole client. It now asserts a normal exit (`minigame_completed`, no `minigame_failed`, no `aborted`), no client left open, and the failed send, the attempt count and the Sent record still in mail state. New steps reopen the client and Compose (N2b: composer fresh after a judged send, one record in Sent, toolbar inert behind it) and refill the message through the pickers and the attachment (N2c) so S2 can send it.
- **S2** now expects `sentThisSession === 1` (a new client session). **N3**: the old second Esc is replaced by clicking Done on the landed checklist, which closes the composer and keeps the client open. S3 comment reworded ("after a send").
- **Cascade, 18 evals** (S2, N3, N4, K1, J0-J3, J5, K4, K4b, S3, D1, D2, H6, N6, B1, B2): all run now and all pass on their own assertions. Three further steps in the tail had also assumed the old Esc behaviour, none an engine fault:
  - **H6**: Esc on the revealed checklist then Compose. The composer was already closed by browsing Sent (K5), so it is now "Edit & resend" (new H5b: checklist gone, client open, nothing inert) then Compose.
  - **N6**: three Esc presses to leave. Now one Esc, with new N6b asserting a normal exit.
  - **B1**: assumed the client reopens on the Operator account. It reopens on the last account used (the created freemail account; `_rememberAccount`, lab R1 F11), so new B0 asserts that, that the Operator is listed as reported, and switches to the Operator through the select before B1 and B2 run unchanged.
- No real regression found among the 18.

### bridge-4

Q1 and P1 expect `closeMode === 'close'`. Q4 and P4 now expect the prep to close as `minigame_completed` (success true) with no `minigame_failed` and no `aborted`; Q4 also checks nothing else completed (no person-chat), P4 that no call outcome is written.

### bridge-6

- **SC7**: after the right stop-rule answer, `scope_cards` completes but `stop_rule` stays active and `fairbairn_condition_heard` is false. New steps then talk to Gareth (`converse`, which plays the sign scene and leaves with "I'll leave you to it"), and new SC10 asserts `fairbairn_condition_heard` set, `stop_rule` completed and `scope_cards` still completed.
- **PL1**: objectives order is `disrupt_payroll,how_far_gaps,collect_passwords`. The measures order had also changed and is now asserted as `names,how_far,passwords_collected,did_staff_report` (live probe; matches the authored order in `scenario.json.erb`).
- **PL4**: the four reworded "why" texts from the current scenario (the `bar disruption` check is unchanged).

## Original findings (first run, before the rework)

### bridge-1b (61/82, 21 failing evals) - stale

Root causes are three evals; the rest follow from the mail client closing early.

- **L3, L5** (Create-account panel): expect the Confirm button `disabled` until an address is picked. The panel now leaves Confirm enabled on purpose and shows a line if nothing is picked (comment in `mail-client-minigame.js` `openCreateAccount`: lab R1 F11). Stale. Live probe: `confirm.disabled === false`, everything else in L3 matched.
- **N2** (Esc on the checklist): expects Esc to close the checklist only, leaving the composer open. The checklist layer now calls `requestClose()`, so Esc closes the whole client (comment in `_showChecklist`: lab R4 F4/A5). Stale. Live probe: layers were `[compose, checklist]` before Esc and the client was gone after one Esc.
- **Cascade** (S2, N3, N4, K1, J0-J3, J5, K4, K4b, S3, D1, D2, H6, N6, B1, B2): all run against a mail client that N2's Esc has closed (`currentMinigame` is null, or the second send never happened, so there are no Teague replies and no landing). Not individually verified; they should be rechecked once N2 is rewritten to Esc twice, or to click Edit & resend. A real regression in one of them would be hidden until then.

### bridge-4 (26/30, 4 failing evals) - stale

- **Q1, Q4, P1, P4**: expect `overlay.closeMode === 'abort'` and a `minigame_failed` with `result.aborted` on Close. `PretextPrepMinigame.closeMode` is now `'close'` on purpose: a plain Close or Esc is a clean exit that records nothing (comment in `pretext-prep-minigame.js`, F11). Live probe on Q1: every other conjunct matched; only `closeMode` was `close`. Stale.

### bridge-6 (32/35, 3 failing evals) - stale (SC7 needs a decision)

- **SC7**: expects the `stop_rule` task completed once the right stop-rule answer is picked. Live probe: `roe_stoprule_done`, `roe_signed`, `roe_scope_done` all true, board complete 6/6, other options locked, `scope_cards` completed, but `stop_rule` still `active`. The task is now titled "Answer the stop-rule, then get Gareth to sign" and completes on `global_variable_changed:fairbairn_condition_heard` (scenario.json.erb lines 36 and 1322). Likely a stale test, but it is the one failure worth a human glance: confirm that completing the task only on Gareth's condition is the intended design.
- **PL1**: expects the objectives options in order `how_far_gaps,disrupt_payroll,collect_passwords`. Live order is `disrupt_payroll,how_far_gaps,collect_passwords`; every other PL1 conjunct matched (text, mode, 2 items, keyboard owned). Stale ordering assertion.
- **PL4**: the wrong-answer "why" texts were reworded. Expected `simulated and reported, not stored` (now "simulated, reported and dropped"), `Naming people suppresses reporting` (now "Name people and they stop reporting"), `never what was submitted` (now "never what was typed"), `cannot observe` (now "Ledgerwell has no report button yet, so there is nothing to count"). The first expectation (`bar disruption`) and the state checks still hold. Stale wording.

No fixes were made in that run.

## 2026-12-02 (deduction P10-B0 baseline, branch build/deduction at f9c082aaf, Node 22, port 3043)

Subset only (`ONLY="1a 3 6 board-indicators p7-episode"`): 1a 34/38 FAIL, 3 24/32 FAIL, 6 23/36 FAIL,
board-indicators 3/13 FAIL, p7-episode 37/37 PASS. Re-run one at a time with the same counts. Causes: stale
bridge expectations, not engine regressions (the SE Close is a "×" with its label in `aria-label` since
e509a4091; slice-triage globals undefined rather than false; the scope board has 5 items and 4 sorts).
Detail: `planning_notes/phishing_and_social_engineering/deduction/DEDUCTION_BUILD_LOG.md` (P10-B0).

## 2026-12-02 (deduction P10-Q regression, branch build/deduction, run from 03bdc6272 to 171b36d59, Node 22, port 3050)

Caveat: other agents have uncommitted edits in the tree, and the host load was 50 to 190 during the run. Known host-only failures (capture-log #2, lab-ux-ui #27, train-tier) were not in this run's files.

- **T1 grep:** PASS (excluding `test_social_deduction_*`, `showcase_deduction_*`; the 57 hits are all in the showcases). `remove_item`: 19 uses, all with `item`.
- **Corpus diff (T7)**, 232 scenarios, both modes, against the main 87cd80988 baseline: 229 identical (only the "Loaded N valid item types" line moved, 1233 to 1234, from an asset another agent added). Three differ: `lab_physical_pentest` (lab 4a to 4c commits from main, not deduction), `test_open_book` (transient, identical on re-run) and **`chat_minigame_demo` FAIL**: one new warning (X22, a player starter avatar sprite on NPC `vega`) from P10-C2b, `scripts/validate_scenario.rb:5607-5613`. It is documented and intended in b0a2d4051 ("warning elsewhere, one shipped case"), but it is changed output outside the fixtures, so it needs an owner decision.
- **JS:** PASS, 43 files, all exit 0 (the deduction tests, the 30 files that copy `chat-helpers.js` or `intel-board-minigame.js`, `social-tag-processor`, `social-scenario-triggers`-style gating, `social-apply-actions-deduction`).
- **Rails:** PASS, the 14 deduction test files (controllers, lib, models): 227 runs, 4956 assertions, 0 failures. Not the full suite.
- **SE bridges** (one at a time, same counts as the 2026-12-02 baseline above): 1a 34/38, 3 24/32, 6 23/36, board-indicators 3/13, p7-episode 37/37. All equal to baseline. Earlier runs under load gave 1a 30/38 (the extra failures were the reload evals), 3 at 16/32, 17/32, 9/32 and 0/32, 1a at 1/38 and 0/38 (`page.goto` timeouts and the browser closing): host load, not code, since the re-runs came back to baseline.
- **§11.7 items 9 to 13:** 9 PASS (the "not installed" node cases pass; m01 loads clean, room `reception_area`, no errors in the drain). 10 PASS at node level (`social-tag-processor` green; no live Derek/KO run). 11 PASS (30 copiers, all green). 12 PASS (T1). 13 PASS: `test_simple_success` shows one "MISSION COMPLETE" overlay, "Return to Missions", `shellReturnUrl` null, identical to B0.
- **Loads:** m09 PASS (`loading_dock`, no errors; the first try timed out under load), m10 PASS (`forward_post`), m01 PASS (the AVATAR FAIL is gone). Server on 3050 stopped.

P10-Q follow-up (orchestrator): the one corpus FAIL (`chat_minigame_demo`, X22 vega warning) was fixed by d6ab1c935 (X22 runs only in a deduction case); re-run at that commit: 0 starter/vega lines, so the corpus diff is clean outside the deduction fixtures and showcases. `lab_physical_pentest` differs only by main's lab 4a-4c commits. P10-Q: PASS.
