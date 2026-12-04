# ca06 re-gate fixes (branch fix/ca06-regate)
Done: new local tell new_number_claims_known (flagChips/tellStrings/skillNames, chipsOmit on other 5 items) on ca06 + defend twin; step-away cue names the west wall; locked aim parking_notice_aim/task read_parking_notice (unlock on episode_step_away, complete on kit_ca06_done, skip at debrief), mappings appended last on Chidi; conceptPanel gated on kit_key_caught !== true; "no new permit scheme" reworded; "email" -> "message" in ca06 briefs.
Left: 76% vs stored 100, pretext clears permit slot, no QR outcome for Kaylee, "caught 0 of 1" (engine string, debrief-view.js weakestTell template).

## Update (context stop)
Kit-generated shells: ca06 attacker is kit-patched (office_kits/tarrowby_logistics.json set piece ca06_notice now carries the unlockTask/completeTask/skipTask mappings; ledger resynced); the defend twin is generated from awareness/e6/defend.json (edited there and in the shell). test_proof5.py passes (OK). Validator --strict-social: 0 errors on both. Mapping drift: 0 failures.
Final text:
- Tick: "Someone I know is texting from a number I haven't saved" (id new_number_claims_known; only offered on the Dermot text, chipsOmit on the other five).
- Cue: "Go and read the parking notice on the west wall of this training room, by the notice board. Someone may ask you something. Your place on the kiosk is saved."
- Objective: aim "The parking notice" / task "Read the parking notice on the west wall of the training room" (unlocked at step-away, completed when Zainab's beat ends, skipped at debrief).
- Panel: "When a code is trusted" (barrier paragraph) only when kit_key_caught !== true; attacker shell has a separate always-on "What one scan is worth".
- Debrief: "Nobody had asked her to renew anything: the code was a sticker stuck on the depot notice."
- Brief: "write one message to depot staff".
TODO for next agent: (1) re-run bin/test-js (earlier background run b2urvfhte was on an older commit; check output), (2) full rails tests under flock, (3) live proof on a free 34xx port with slot c: Dermot tick scores caught; cue + objective on screen; shots to tmp/handover/ca0/build/ca06_regate/proof/, (4) commit, report hash. No Ruby touched, no ink touched (no TTS, no routes needed). Left by design: 76% vs stored 100, pretext clears permit slot, no QR outcome for Kaylee, "caught 0 of 1" is engine copy (debrief-view.js weakestTell/{counts}).

## Session 2 (pre-hash check run, head 81471b0561)
Stopped on failure, per the brief. No code changed. `git merge main`: already up to date (main is an ancestor of 81471b0561).
- bin/test-js: 1302 passed, 2 failed, 1304 total. Failed: social-awareness-fragment-erb-parity.test.mjs (exit 1), social-awareness-office-kit.test.mjs (exit 1). Log: proof/testjs_78cfix.log.
  - fragment-erb-parity, test 7: `strings.brief differs`. frag (awareness/e6/defend.json) says "write one email to depot staff"; erb (scenarios/ca06_texts_and_qr/scenario.json.erb) says "write one message". The "email" -> "message" edit went into the ERB only, not the fragment.
  - office-kit, test 8: `TypeError: Cannot convert undefined or null to object` at test/js/social-awareness-office-kit.test.mjs:283 (Function.keys).
  - office-kit, test 11: `ca06_texts_and_qr: one step-away mapping, on the host` (AssertionError, expected true, actual false).
  - office-kit, test 50: `ca06_texts_and_qr: stepAway text and its own go verb` (AssertionError, expected true, actual false).
- Rails: NOT RUN (stopped after the JS failure).
- Drift: `MAPDRIFT-CHECK 2 scenarios, 0 failures`. Proof5: OK, 3 tests. Validator --strict-social: ca06_texts_and_qr 0 errors (6 warnings); ca06_texts_and_qr_defend 0 errors (8 warnings). Git tree clean after the validator run.
- Live proof: NOT COMPLETED. Keyless server :3420, game 16228 (fresh ca06_texts_and_qr, BE_SPRITE=female_office_worker_v2), driver proof/ca06_regate_driver.mjs under slot c. The driver reached the kiosk brief and the Start button, then the generic advance loop logged no progress over 260 iterations. Triage was never reached, so items a, b and c are untested. Driver needs the attacker-stage selectors (research, write, flip) before it can run. Server stopped, browser closed.
- Next: fix the two JS drifts (fragment copy of "message" and the office-kit step-away/go-verb expectations), re-run bin/test-js, then Rails under tests.lock, then the live proof for a, b, c.

## Session 3 (code d1da95cddb on top of 81471b0561; stopped at the token limit, suites NOT re-run)
Test decisions (no kit or scenario change was needed; apply_training_room.py --kit into scratch reproduced both ca06 shells byte for byte, no ledger change):
- fragment-erb-parity test 7: source of record is awareness/e6/defend.json (the defend twin shell already said "message"). Fixed the fragment: "write one email" -> "write one message". Parity holds.
- office-kit test 11 ("one step-away mapping, on the host"): the new unlockTask mapping (ca06_notice_unlock) also listens on episode_step_away. The invariant is "one mapping sets the out global, on the host". Test now counts step-away mappings that set a global (must be 1, host, sets only the out global) and requires any task-only step-away mapping to be host, onceOnly, unlockTask, no bark. Intent kept.
- office-kit test 8 (TypeError :283): the debrief skipTask mapping on the episode state has no setGlobal. Test now treats a missing setGlobal as empty and requires a skipTask/completeTask when there is none. Invariant (kit globals only, once) kept.
- office-kit test 50: the pinned "Go and see " opening was old wording. Now /^Go and (see|read) /. Also the ca06 row in the wave 4 table: panelEntries 2 -> 3 and extraReads ['kit_key_caught'] (the new "When a code is trusted" entry is gated on kit_key_caught, same shape as ca16).
- node --test on both files: 110 pass, 0 fail.
Live proof (keyless :3472, game 16231 seeded to the defend stage with new-game.sh --set, BE_SPRITE=female_office_worker_v2, slot c, server stopped, browser closed). Drivers drv_a..drv_d.mjs and logs in proof/:
- (a) PASS: Dermot row offers "Someone I know is texting from a number I haven't saved"; ticked, Report, feedback "Caught: Someone I know is texting from a number I haven't saved." Shots proof/shots_b/01_a_ticked.png, 01_a_feedback.png (in drv_b.log FEEDBACK_1).
- (b) PASS: step-away panel reads "Go and read the parking notice on the west wall of this training room, by the notice board. Someone may ask you something. Your place on the kiosk is saved." (shots_c/22_state_end.png, shots_d/30_stepaway_panel.png). After Look up the toast and objectives list show "The parking notice" / "Read the parking notice on the west wall of the training room" (shots_d/31_after_lookup.png, 32_objective.png), and Zainab's "Is that new? ..." bark follows (33_bark.png, 34_beat.png).
- (c) PARTIAL: barrier notice reported, kit_key_caught true, and the step-away panel text has no "When a code is trusted". The debrief itself (where the panel may render) was not opened; the unit tests cover the gate.
- Side note: rows with no tick need Confirm pressed twice (engine copy "press Confirm again").
## Still to do for the next agent
git merge main; validators --strict-social on ca06 and ca06_texts_and_qr_defend; full bin/test-js; Rails under tests.lock; check_mapping_index_drift.rb main; test_proof5.py; commit ca06's own regenerated graphs only; then report the hash all suites ran on.

## Session 4 (pre-hash check run, branch head 03868cbada; main c7ca18ab95)
Stopped at step 1. No code changed.
- `git merge main`: CONFLICT in scenarios/ca06_texts_and_qr/{scenario.json.erb,dungeon_graph.md,dungeon_graph.html}. Both sides edit the same brief line. This branch says "write one message to depot staff" (session 3, "email" -> "message"). Main says "write one email to depot staff" and drops the "Awareness episode E6" lead-in. Needs an owner or CA0 call on the wording; not resolved here.
- Merge aborted with `git merge --abort` so the branch is clean at 03868cbada. Conflict output saved to suites/merge_conflict_main.log.
- Not run: validator --strict-social (both ca06 scenarios), bin/test-js, Rails, check_mapping_index_drift.rb, test_proof5.py. Suites must run on the merge commit once the wording is settled.
- Next: decide the brief wording, merge main (resolve the three files), then run steps 2 to 4.

## Session 5 (CA0 check agent, pre-hash suites)

- Hash under test: 57b3752ce1 (fix/ca06-regate, merge of main, clean tree at start). No code changed.
- Logs: tmp/handover/ca0/build/ca06_regate/suites2/ (run_all.sh, test_js.log, and rails_test.log, mapping_drift.log, test_proof5.log, ALL_DONE when the chain ends).
- Chain: setsid run_all.sh runs in order: bin/test-js, then flock tmp/tests.lock bin/rails test (BE_TEST_WORKERS=8), then check_mapping_index_drift.rb main, then test_proof5.py. Each log ends with an exit=N line.
- At handover: test-js still running. 1239 files PASS, 1 non-PASS lines (none at handover, grep -v PASS was empty). Rails was queued on tmp/tests.lock behind other sessions' runs; it had not started at handover. Drift check and test_proof5 not yet run.
- Result lines still to record: test-js exit, rails result, drift exit, test_proof5 exit.
- Gotcha: the chain is detached. Check tmp/handover/ca0/build/ca06_regate/suites2/ALL_DONE before rerunning anything, and do not start a second chain.
