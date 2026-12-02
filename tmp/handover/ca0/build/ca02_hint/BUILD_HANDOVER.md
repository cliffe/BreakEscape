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

## Update 2 Dec (third agent, stopped at the context guard)
Commits: f1f0c4936 (slice B content: ca08 scenario, e8 fragment, defend brief, proof parts slipdebrief/maintdebrief/bothdebrief), eaa04fe75 (slice C + Q2 briefs in scenarios AND e11/e15/e16/e17 + e8 set-b fragments; the plan missed that the fragments need the same sentences, the parity test caught it), then proof-driver commits (hint-layer-proof45.mjs).
Done: validator 0 errors on ca02_cv_lures(_defend), ca12 defend, ca_pre_general_v2_ab, lab_social_engineering, test_triage_message_globals, ca08 (both), ca11 (both), ca15 (both), ca16 (both), ca17 defend. Drift check: 10 scenarios, 0 failures. reopencheck on ca08/ca11/ca17 routes: 0 problems. 12 focused JS files pass. Parity test 20/20. Generator shell check: ca08/ca11/ca16/ca17 defend shells equal the scenarios; ca15 differs only by earlier copy-branch wording (pre-existing). ca08 trap: the first "everyday item..." string is in scenario_brief (line 5), not the sort brief (119); fixed.
Live proof (server :3471, KILLED): s4 (ca02_cv_lures_defend) PASS: no lines on open at 1280x800 and 390x844, pause fires at 18.5 s, lines on open after a wrong Delete, gone after a right Report, 20 s dwell brings them. Reading height same message at 390x844: 392 px hidden vs 326 px shown (-66). s5 (ca12 defend) PASS: Let them in / Report / Turn away / Check first, no lines, 19 s brings them (the "On a call:" brief line was not found by my regex, check by eye). s6 (ca_pre_general_v2_ab) PASS: mode always, 3/3 lines on six items.
Open: (a) 4r reload after a wrong answer: my driver crashes in launch() on reload (page closed) both tries, so reload persistence is unproven live (code derives _lastTone from answers, so it should hold); the first s4 reload test was invalid (answer was right). Try reload via the ca03-ringback proof, which reloads twice. (b) s7 lab: workstation id is triage_workstation in blue_team_room (north of engagement_office); enterRoom failed "door-locked", so needs the door unlocked first or a different route; check lab_inbox lines unchanged. (c) ca03-ringback-proof.mjs, ca11-wiring-proof.mjs d fallback, p7-episode, e2-full bridges not run. (d) slice B live: ca08-wiring-proof.mjs parts slipdebrief/maintdebrief/bothdebrief (fresh ca08_after_the_click game each) and slice C brief screenshots not run. (e) Rails schema tests re-run after the key additions, the full `MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8`, and the final report. m01-decode-task is the known failure.
Plan wrong in code: fragments (e11/e15/e16/e17, e8 set b) also need the brief sentences; plan said ca08 set b fragment stays.

## Update 2 Dec (fourth agent, stopped at the call guard)
Commits: eca1b3df8 (proof outputs, 4r reload, step 7, ca03 ringback, s8 slice C part), 79619c387 (bridge-e2-full answers the seventh message), adbd0119c (driver: ca11 sheet and ca17 shared desk before the brief). Server :3475 killed; background proof runs killed.
Results (proof dir tmp/handover/ca0/build/ca02_hint/proof):
- 1 ca03-ringback-proof: every STEP PASS incl. both reloads. It never uses a layered set (ca03 defend has no verdictHints), so it does not show hint state. Reload after a wrong answer is proven by s4r2 (ca02_cv_lures_defend, fresh game): Delete on e2_enable_content, reload, next message shows 3 lines on open and the Deleted row persists (shotss4r2/s4r_after_reload.png). Earlier "page closed" crash did not recur.
- 2 Step 7: `new-game.sh lab_social_engineering --unlock blue_team_room` then enterRoom works; mode always, 3/3 lines on 4 messages (s7b.out, shotss7b/s7_lab.png).
- 3 p7-episode 37/37 PASS. e2-full: first run 9/15 because the bridge answered 6 of the 7 messages (e2_cv_password_zip added to main by d2fe4ddb4 after the bridge); bridge fixed (Report + enable_content_prompt); re-run 15/15 PASS (e2-full.check).
- 4 Slice B: a fresh ca08 game opens in the attack stage, so the SLICE_B parts need play, rest, defend first (chain in runsliceb.sh). slipdebrief PASS (no cost line), maintdebrief PASS (costReport text present). bothdebrief NOT finished (killed mid-play; game 14849 partly played; use a fresh game: play, rest, defend, bothdebrief).
- 5 Slice C: ca12 defend brief shot shots_c_ca12/s8_brief.png, "On a call:" line present by eye, correct. ca11 defend brief shot shots_c_ca11/s8_brief.png, new DPO sentence present. ca17 defend brief NOT shot: the driver (s8) reaches the shared desk first and the week/drill handler stalled or the browser died (memory was 27 of 31 GB used by other sessions). Rerun when memory is free, on game 14853 or a fresh one.
- 6 Rails scenario_schema_test + schema_walk_test: 17 runs, 14890 assertions, 0 failures (rails-schema-final.out). bin/rubocop scripts/validate_social/triage.rb (the only .rb the branch touches): clean. Full bin/test-js NOT run yet.
Plan wrong in code: bridge-e2-full predates the seventh ca02 message; ca08 slice B parts need the play/rest/defend chain first; ca17 and ca11 defend open a practice minigame (shared-desk, sheet-marker) before the sort, so a brief screenshot needs that stage driven first.

## Update 2 Dec (fix round after build review R1)
- Q2 pending owner; optional sentences removed, patch at tmp/handover/ca0/build/ca02_hint/q2_optional_sentences.patch (re-add with `git apply`). Removed from: ca08 attack and defend ERBs (Ayaan/Hana "clicked" sentences), ca15 and ca16 attack and defend ERBs, and the matching fragments e8/defend.json (both briefs), e15/defend.json, e16/defend.json. ca11 and ca17 sentences kept (required). ca19 never had one. The ca08 brief rewording ("routine item, such as a maintenance notice") is slice B and stays.
- M2 done: test/js/social-debrief-report-scored-less.test.mjs now has the "ca08 shape" test (debrief rows 1-5 plus the no-key case).
- Minors fixed: m1 (fake cleanup object has the methods), m2 (reload: last answer decides, resumed message gets the lines, restored wrong choice card), m3 (restart clears carry and hintShownFor), m4 (no pause timer when the carry already shows the lines), m5 (stale comments reworded).
- Minors open, not changed: m6 (Q4 "What made it safe:" lead on the slip debrief; add to the Q4 note), m7 (genuineFeedbackText unit test lacks rows 6-9, the no-key nine rows, Delete fullMarks false, "yes" ignored at runtime), m8 (slice B proof card tones/points not recorded; read MinigameFramework.currentMinigame.getTestState().triage), m9 (tell AC0 79619c387 can land ahead of the branch). M3 live gates are for the next agent.
