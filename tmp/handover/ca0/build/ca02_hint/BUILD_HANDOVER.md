# ca02_hint build handover (stopped at the context limit)

Worktree .claude/worktrees/b-ca02-hint, branch feat/ca02-inbox-hint-layer. Main did NOT contain c61fc8d96 at start (re-check before any scenario-text slice).

## Done
- Slice A step 0, `dd98f898d`: capture script + `triage_actions_always.json` captured from b10b2b50c.
- Slice A part 1, `3350a4b81`: `hintPolicy`, `verdictHintShown`, `defaultHintSchedule` in triage-kinds.js; unit tests 1-4.
- Slice A part 2, `7166a6b2f`: overlay wiring (policy in `_loadSet`, `_lastTone`, `_startHintTimer`/`_fireHint`/`_revealHints`, aria-label/describedby, getTestState `verdictHints`), CSS `[hidden]` guard, schema key `verdictHints`, validator `verdict_hint_checks`, `validator-social-triage-verdict-hints.test.mjs` (5 pass), `triage-hint-layer.test.mjs` (23 pass), social-reuse-triage awareness case, design-05 note.
- Focused set (8 files incl. triage-kinds/choice/ux1/css/schema) all PASS. Rubocop on triage.rb clean (run from main checkout: `cd .../BreakEscape && bin/rubocop --config .rubocop.yml <worktree path>`; the worktree's own bin/rubocop cannot load its bundle).

## Test state / timing
- Baseline (before engine edits): suite 294.76 s, 1179 pass, 1 fail = `m01-decode-task.test.mjs` (pre-existing, not ours). Per-file times 0.06-0.60 s. In proof/test-js-timing.txt, suite-before.out.
- The "after" run was started in the background at 7166a6b2f (`proof/timing.sh after`), writing to the same timing file and `proof/suite-after.out`; it ends with a `done` line. Check it finished, compare (expect same single m01-decode-task failure, no per-file growth over 2 s), re-commit the timing files.
- Not yet run: Rails `bin/rails test test/unit/scenario_schema_test.rb test/unit/schema_walk_test.rb` (use the flock/BE_TEST_WORKERS form from the brief, from the main checkout's Ruby env if the worktree bundle fails), validator on ca02_cv_lures(_defend), ca12_visitor_tailgater_defend, ca_pre_general_v2_ab, lab_social_engineering.

## Left
1. Slice A part 3: add `thl_layer_ws`/`thl_end_ws` + sets to `scenarios/test_triage_message_globals/scenario.json.erb` (plan section 4 "Focused test sets"), validate (--no-graph, then once with graph, stage its dungeon_graph.* explicitly), commit; proof grep; live proof steps 1-8 on a keyless server in 3400-3499 (not started, no server running, nothing to kill).
2. Slice B engine rule (can go now): `genuineFeedback` `fullMarks`, `genuineFeedbackText` `reportCostOnlyWhenMarkedDown`, schema key in genuineCopy, tests in social-genuine-feedback / social-debrief-report-scored-less / validator-social-schema. Scenario/fragment/proof-script edits for ca08 only after main contains c61fc8d96 and is merged.
3. Slice C: ca11 and ca17 brief sentences only (Q2: not ca08/15/16/19), after the merge.
4. Final test-js suite, mapping drift check (no eventMappings touched so far), report.

## Departures / notes
- Test 11 and the Show-details variant in triage-hint-layer.test.mjs use real selectors (`.tri-sheet`, `.tri-cancel`, `.mail-details-toggle`).
- The Python heredoc commit once tripped a safety hook for no visible reason; the edit scripts are in the session scratchpad, not the repo.

## Update 2 Dec (second agent, stopped at the context guard)
Commits after 52ea401d4: 78039acca (thl_layer/thl_end sets + graph), 6eac33c49 (cleanup() order fix for social-triage-page-states, which the after-run caught failing; after-timing files), c02d4680c (slice B engine: reportCostOnlyWhenMarkedDown, fullMarks, schema key, tests), e50347957 (thl_end_ws moved to x8 y6, was off the 10-wide room), eaf3fd0be (live proof steps 1-3), cbed22470 (merge of main ad5382c02, clean, c61fc8d96 included).
- Timing: suite 294.76 s before, 301.99 s after; per-file growth max 0.19 s (<2 s). After-run failures: m01-decode-task (pre-existing) and social-triage-page-states (my bug, fixed in 6eac33c49, passes alone). The after suite ran while I edited files, so re-run the full suite at the end.
- Rails scenario_schema_test + schema_walk_test: 17 runs, 0 failures (needs BUNDLE_PATH=main vendor/bundle RBENV_VERSION=$(cat .ruby-version)). Output in proof/rails-schema.out.
- Live proof, server :3470 (pid 1903745, mine, still running, kill it), steps 1-3 pass (proof/hint-layer-proof*.out). Departure: plan's "reading height equals the control" does not hold (control tmg_triage is unskinned, other chrome); intra-set figure: reading 332 px before fire, 224 after (-108) at 390x844. Step 2 needs its own game and run (ONLY2=1; SKIP2=1 for the rest). interact() must be repeated to walk into range.
- Validator on test_triage_message_globals: 0 errors; new warning: thl_layer holds a call but no channelTells (left).
## Left
- Live steps 4-8 (ca02_cv_lures_defend, ca12 defend, ca_pre_general_v2_ab, lab_social_engineering, ca03 ringback, p7-episode, e2-full).
- Validator on ca02_cv_lures(_defend), ca12_visitor_tailgater_defend, ca_pre_general_v2_ab, lab_social_engineering.
- Slice B content (ca08 scenario/fragment/proof-script edits) and slice C (ca11, ca17 brief sentences), now unblocked. Check main's "training exercise" wording against the brief sentences.
- Final focused tests, MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8, mapping drift check (no mappings touched).
