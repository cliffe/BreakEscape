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

## The ruby tier and the safety-net gate

`tools/playtest/train-tier.sh` sorts a train whose every file is `*.rb` under `app/` (not `app/views`,
`app/assets` or `app/javascript`) or `config/` (not `config/break_escape`) into the `ruby` tier. Any other
file in the train makes it full. `train-check.sh` then runs the full check (server, games, the whole Rails
suite, rubocop, the opened-state scan, smoke and kit tests) except:

- JS step 2 runs only the tests `tools/playtest/scenario-tests.rb --ruby --base <train base> <files>` picks
  at train time. It picks tests that name an `app/` or `config/` path, build one from pieces, start Rails
  or Ruby that loads it, name an app class or the changed file, or reach a helper that does. Nothing is
  listed by hand, so a new test that names `app/` is picked at once. The tier line ends `js-tests: N`.
- shell-x and the corpus, mapdrift and ink-routes chain do not run (`ruby tier skipped:` line).

The selector checks two facts on every run and exits 3 if one fails, which sends the train to full: no
Ruby under `lib/` names an `app/` or `config/` path, and no engine JS does. The validator reads
`app/**/*.rb` only as text for one SUGGESTION, so its users are left out when the change adds or removes
no word that appears under `scenarios/`, `test/` or `planning_notes/` (a `note:` line says which). When
they are in, a game.rb change picks 286 tests instead of 20.

On main at de28672aeb a change to `app/models/break_escape/game.rb` picks 20 JS tests (186 file-seconds in
the bot's js_timings, the longest 87 s); `games_controller.rb` picks 22. Live, on 19 Dec 2026 with bot trains running beside it, a clean
game.rb train took 513 s wall: Rails 226 s, the 20 picked JS tests 93 s, smoke 72 s. The opened-state scan
(257 s, started after Rails) now finishes last. The median of the last 10 green full trains on the bot was
1065 s, so this is about half. The pick runs before the lock and adds about 27 s.

The ruby tier runs only behind the safety-net gate. `TRAIN_TIER_GATE` names a file the merge bot writes
atomically after its full checks of main, one line: `green|red <tested sha> <unix epoch> <run id>`. A line
with the wrong field count, a status other than green or red, or a non-numeric epoch is unreadable; an
epoch older than `TRAIN_TIER_GATE_MAX_AGE` seconds (default 93600, 26 h) is stale.

| Gate | ruby | tts, docs, ink, scenario | light, full |
| --- | --- | --- | --- |
| green and fresh | ruby | as before | as before |
| red and fresh | full | full | as before |
| unset, missing, unreadable or stale | full | as before | as before |

The summary's `gate:` line, after the tier line, gives the state and what it changed.
`TRAIN_CHECK_PRINT_TIER=1 tools/playtest/train-check.sh <wt> <out> <port>` prints the tier and gate lines
without taking the lock or running anything.

## Known environment failures on the dev VM (not caused by this change)

- `kit-tests: test_office_kit` fails on the VM's Python 3.8, because the test uses `dict | dict`, which
  needs Python 3.9 or later. It fails on main too.
- `test/js/train-tier.test.mjs` fails when the outer shell exports `TRAIN_TIER_BASE`, because the nested
  test trains inherit it. Running the check with `TRAIN_TIER_BASE=origin/main` produced that failure; the
  merge bot does not set the variable.
