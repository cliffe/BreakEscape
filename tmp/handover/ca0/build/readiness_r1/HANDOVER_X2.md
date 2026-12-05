# X2 handover (proof and suites, branch fix/ca-readiness-r1, worktree b-ca-fix-r1)

Stopped at the ~130k budget. Nothing below is final.

## Done
- Merged main (9417edd9f8) into the branch: merge commit 7d4afd4388. The first merge attempt printed "fatal: stash failed" with a clean tree; the retry succeeded with no conflicts.
- Validator, `--strict-social`, on the 8 changed scenarios (ca00_first_play, ca01_invoice_fraud(+_defend), ca04_exec_whaling(+_defend), ca20_remote_and_mobile_working(+_defend), test_ca01_panel): all exit 0, 0 errors.
  - Validator needs scenarios/<name>/scenario.json.erb, not the folder.
  - test_ca01_panel wrote untracked graphs; moved to tmp/delete/ca0_r1_test_ca01_panel/ (not committed). No tracked graph changed.
- Live proof, server :3466 (keyless), slot e.
  - Fresh games: 15928 (no seed, email step open: concluded=false, "Not Yet... Complete required objectives first"), 15929 (ca17, not run), 15930 (ca01, not run), 15949 (seeded --set defend_complete only: the global is true client-side but the server still says "Not Yet", because the email task land_exec_pa is open), 15984 (seeded --complete-task land_exec_pa --set episode_e4_exec_whaling_defend_complete=true --set episode_e4_exec_whaling_defend_percent=90). Run on 15984 is the current attempt.
  - Attempt on 15949: proof steps reached the kiosk but no warning appeared, the mission was not concluded. Diagnostic (diag.log): defend global true client-side.
- Suites on 7d4afd4388 (started from the merged head before this note; no code changed since).
  - bin/test-js: still running at the time of this note (1225 PASS, 1 FAIL so far), log scratchpad/ca0_test_js.log, EXIT= line at the end.
  - FAIL ops-unchanged-validator.test.mjs, test 10 "ca03_helpdesk_reset: validator lines and graph JSON are unchanged". Verbatim: "ca03_helpdesk_reset: the rendered dungeon_graph.md differs. The scenario folder was edited since recording. If that edit was intended, re-record: OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca03_helpdesk_reset node test/js/ops-unchanged-validator.test.mjs (see the header; only from a tree with no ops-core engine edit)." Cause: this branch edits ca03_helpdesk_reset/scenario.json.erb (scenario_brief: drops the "Awareness episode E3." prefix) and regenerates its graph; the recorded golden is from main. Expected intended change; the golden needs re-recording by CA0/owner decision. Not fixed here (no engine change allowed).
  - bin/rails test: NOT RUN.
  - ruby tools/check_mapping_index_drift.rb main: NOT RUN.
  - test_proof5.py: NOT RUN.

## Open
1. Proof on 15984: check proof/a_keep.log (STEP lines, ERRS). Screens overwrite keep_*.png. Then ca17 (finish mode, game 15929 is unseeded: needs --set episode_e17_acceptable_use_defend_defend_complete=true and probably --complete-task for the required objective; check the scenario's required aims first) and ca01 (game 15930: seed episode_e1_invoice_fraud_defend_complete and its required tasks; "Return to episodes" = CA_BUTTON in ui/success-screen.js:37).
2. Write proof/PROOF.md with verdicts and shot names, then git add -f and commit.
3. Rails suite on the final head: `flock tmp/tests.lock env BUNDLE_PATH=... RBENV_VERSION=... BE_TEST_WORKERS=8 bin/rails test`.
4. Other checks in the brief: check_mapping_index_drift, test_proof5.py.
5. Server :3466 still running (pid file test/dummy/tmp/pids/server-3466.pid, pid 1154930 at the time of this note; my own). Stop it with tools/playtest/stop-keyless-server.sh 3466 after the proofs. Close the browser sessions (the proof scripts close their own browser; no session-start sessions were used).
6. Background bin/test-js from this agent: the PID is not recorded here; check the log's EXIT line. Other bin/test-js processes on the machine belong to other agents: do not touch them.

## Notes
- Monitor sleeps in this environment return early; use until-loops on the log files.
- Load average was 75-80 during the run.
