# Train-check timings

Baseline for the TO1 test-optimisation stream: one full `tools/playtest/train-check.sh` on the dev VM
(24 cores, 98 GB RAM), 19 Dec 2026, branch `ci/to1-timings` = main `13aaa8e634` plus the timing change.
Defaults: `TRAIN_CHECK_RAILS_WORKERS=8`, `TRAIN_CHECK_JS_JOBS=8`, overlap on. `SHELL_X=always` was set so
the run shows the worst case; a train that changes no UI file skips shell-x.

Every step line in `summary.txt` now ends in `(<n>s)`, and a `wall` line before `DONE` gives the whole
run. The output folder also holds `rails_timings.tsv` (per Rails test file, from `bin/rails test -v`
through `tools/playtest/rails-timings.sh`) and `js_timings.tsv` (per JS file, from bin/test-js).

## Per-step times (full tier)

| Step | Runs | Seconds | Notes |
| --- | --- | ---: | --- |
| server start | foreground | 3 | |
| games (3 x new-game.rb) | foreground | 8 | |
| 0. shell-x | background, beside 1 and 2 | 403 | only when UI paths change |
| 0b. rubocop | background, beside 1 | 9 | |
| 1. Rails suite (8 workers) | foreground | 210 | 8657 runs; minitest's own clock 206 s |
| 1b. opened-state scan | background, beside 2 and 3 | 266 | |
| 2. JS suite (`-j 8`) | foreground | 680 | 1876 files; 5209 file-seconds in total |
| 3. smoke | foreground | 67 | 3 games |
| 4. validator corpus (`-P 3`) | background chain, beside 2 | 200 | 308 scenarios |
| 4b. mapdrift | background chain | 0 | |
| 4c. ink routes | background chain | 151 | 1329 routes |
| 4d. kit tests | foreground | 16 | |
| **wall** | | **984** | about 16.4 min |

Critical path: server + games + Rails + JS + smoke + kit = 3 + 8 + 210 + 680 + 67 + 16 = 984 s. The JS
suite is about 70% of the wall. The corpus chain (351 s), shell-x and the opened scan all finish inside
the JS step. An earlier run in which shell-x failed at once had JS at 515 s, so shell-x and the corpus
chain probably slow the JS step by sharing the CPU. Item 5 measures that.

## 20 slowest Rails test files

Seconds are summed test time per file. With 8 workers that is not wall time: the 575 files add up to
1619 s, run in 206 s. The top 20 add up to 816 s (50%).

| # | Seconds | File |
| ---: | ---: | --- |
| 1 | 182.50 | test/controllers/break_escape/access_leak_scanner_privilege_real_test.rb |
| 2 | 93.20 | test/unit/validate_fight_difficulty_test.rb |
| 3 | 55.85 | test/controllers/break_escape/helpdesk_review_r1_test.rb |
| 4 | 50.02 | test/controllers/break_escape/access_leak_scanner_lock_step_real_test.rb |
| 5 | 36.86 | test/controllers/break_escape/access_leak_scanner_lock_step_r3fix_real_test.rb |
| 6 | 34.90 | test/models/break_escape/payload_scan_fresh_state_test.rb |
| 7 | 33.50 | test/controllers/break_escape/access_leak_scanner_lock_step_r1fix_real_test.rb |
| 8 | 31.99 | test/unit/break_escape/tts_mission_lines_test.rb |
| 9 | 30.97 | test/controllers/break_escape/access_leak_scanner_lock_step_r4fix_real_test.rb |
| 10 | 30.63 | test/controllers/break_escape/access_leak_scanner_mfa_fix_test.rb |
| 11 | 28.99 | test/models/break_escape/helpdesk_access_test.rb |
| 12 | 26.88 | test/unit/validate_declared_fields_test.rb |
| 13 | 25.53 | test/unit/break_escape/tts_delivery_test.rb |
| 14 | 24.27 | test/controllers/break_escape/demo_ops_passwords_scenario_test.rb |
| 15 | 24.19 | test/controllers/break_escape/access_leak_scanner_lock_step_r2fix_real_test.rb |
| 16 | 22.84 | test/controllers/break_escape/network_technique_blocked_host_test.rb |
| 17 | 22.55 | test/controllers/break_escape/ops_lock_step_no_exposure_test.rb |
| 18 | 21.63 | test/controllers/break_escape/network_technique_test.rb |
| 19 | 19.38 | test/controllers/break_escape/m09_m10_npc_door_evidence_test.rb |
| 20 | 19.28 | test/lib/ops_unchanged_replay_test.rb |

## 20 slowest JS test files

Wall seconds per file, retries included, while 8 run at once. The top 20 add up to 1629 s (31% of 5209 s).
The 155 `validator-*.test.mjs` files add up to 2638 s (51%). 120 of them name
`scripts/validate_scenario.rb`, so a cache of validator results keyed by file hash (item 6) should save
the most time. 39 files take 30 s or more.

| # | Seconds | File |
| ---: | ---: | --- |
| 1 | 179 | test/js/validator-doom.test.mjs |
| 2 | 132 | test/js/validator-social-deduction.test.mjs |
| 3 | 112 | test/js/validator-strict-keys.test.mjs |
| 4 | 104 | test/js/validator-network-ops.test.mjs |
| 5 | 94 | test/js/toast-queue.test.mjs |
| 6 | 80 | test/js/validator-access-model.test.mjs |
| 7 | 80 | test/js/validator-social-awareness.test.mjs |
| 8 | 77 | test/js/validator-office-life.test.mjs |
| 9 | 75 | test/js/validator-phone-calls.test.mjs |
| 10 | 73 | test/js/toast-pileup.test.mjs |
| 11 | 71 | test/js/validator-access-work.test.mjs |
| 12 | 68 | test/js/validator-log-sources.test.mjs |
| 13 | 68 | test/js/video-login.test.mjs |
| 14 | 67 | test/js/door-gates-validator.test.mjs |
| 15 | 63 | test/js/validator-access-reactions.test.mjs |
| 16 | 61 | test/js/toast-action-feedback.test.mjs |
| 17 | 60 | test/js/validator-social-deduction-pq-deal.test.mjs |
| 18 | 55 | test/js/dusting-find-compare.test.mjs |
| 19 | 55 | test/js/lodge-required-locks.test.mjs |
| 20 | 55 | test/js/validator-npc-habits.test.mjs |

## Known environment failures on the dev VM (not caused by this change)

- `kit-tests: test_office_kit` fails on the VM's Python 3.8, because the test uses `dict | dict`, which
  needs Python 3.9 or later. It fails on main too.
- `test/js/train-tier.test.mjs` fails when the outer shell exports `TRAIN_TIER_BASE`, because the nested
  test trains inherit it. Running the check with `TRAIN_TIER_BASE=origin/main` produced that failure; the
  merge bot does not set the variable.
