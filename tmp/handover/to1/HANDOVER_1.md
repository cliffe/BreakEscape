# TO1 handover 1 (19 Dec 2026)

Brief: tmp/handover/to1/BRIEF.md in the main checkout (/data/BreakEscape; /home/deploy/BreakEscape links to it).
Report to BE0 by SendMessage to the session "Break Escape merge bot", or with STATUS lines in PR bodies.

## Setup that works on the dev VM
- Worktree: /data/be-to1 (branches ci/to1-*). It holds a copied .bundle/config (system gems) and a
  node_modules symlink to /data/BreakEscape/node_modules. Without them the server and JS tests fail.
- Node 22: PATH="$HOME/.local/node-v22.11.0-linux-x64/bin:$PATH" (the default node is v10).
- Local `main` in the main checkout lags origin/main. Don't move it. For a measuring run use
  TRAIN_TIER_BASE=origin/main MAPDRIFT_BASE=origin/main. Port 3197 is free. Run outputs are in /data/to1-runs/.
- The merge bot may rewrite PR branches (strips Co-authored-by, restores dungeon_graph files). Always
  `git fetch` and take origin/<branch> before pushing again.

## Done
- Item 1: PR #130 (ci/to1-timings). Per-step (<n>s) and a wall line in train-check, rails_timings.tsv,
  docs/agents/TEST_TIMINGS.md. Full train 984 s: Rails 210, JS 680, smoke 67. Numbers sent to BE0.
- Item 2: PR #131 (ci/to1-named-docs, stacked on #130, main merged in). `docs` tier: NAMED_DOCS
  (AGENTS.md, docs/IDEAS_BACKLOG.md) with their mentions outside test files pinned as file:count.
  README_scenario_design.md stays full, because its readers also read engine JS, the schema and the
  validator. Live AGENTS.md train: 22 s, GREEN.
- Known environment failures, also on main: kit-tests test_office_kit (VM Python 3.8, needs 3.9+);
  train-tier.test.mjs fails if the outer env exports TRAIN_TIER_BASE.

## Item 4: in progress (branch ci/to1-scenario-tier, stacked on #131)
Audit (Explore agent, 19 Dec): the js and ruby tiers as briefed are not safe. JS tests run lib/ Ruby
(38 directly, about 267 through validate_scenario.rb, which requires lib/) and read app/ (about 37). Rails
tests read or run engine JS (about 10, plus the static/asset/npc-ink integration tests). The validator
reads about 15 engine JS files. lib/ never requires app/. lib/realism_catalog reads config/break_escape/.
Amended proposal sent to BE0 through the bot, awaiting a yes:
- js: JS suite, smoke, shell-x when UI changed, corpus/mapdrift/ink-routes, plus the Rails tests that name
  public/break_escape/js, node, the validator or scripts/, plus the static/asset/npc-ink integration tests.
  No other Rails tests and no rubocop.
- ruby: app/ outside views, and config/ outside config/break_escape/. Rails suite, rubocop, smoke, and
  the JS tests that name app/ or config/. lib/ and app/views go to full.
- scenario: build this first; it needs no decision. Validator + mapdrift for the changed ids, the tests
  that name each id (also tests that import a helper naming it: test/js/support/position-golden-capture.mjs
  (m01-m10), validator-quest-items-common.mjs (eh_lodge), m02-debrief-helper.mjs,
  test/support/lock_step_scanner_rows.rb, pq_deal_scan.rb, ops_unchanged_cases.rb), and a pinned list of the
  tests that loop over all scenarios, with a guard test that fails when a test has a scenario-walk
  pattern but is not in the pin. An id named in test/fixtures/*.yml goes to full.
  Loopers found (check them against the code before pinning):
  - Rails: access_leak_scanner_lock_step_limits, access_leak_scanner_mfa_fix, capture_payload_secret,
    payload_scan_fresh_state, payload_scan_opened_state, pc_admits_account, phish_superset,
    integration/collect_sweep, tts_mission_lines, realism_separation, scenario_ending_bypass,
    scenario_object_tile_bounds, scenario_schema, server_evidence_drift, validate_playtest_readiness,
    ink_compiled_staleness, the users of test/support/ops_unchanged_cases.rb, ca_item_add_guard,
    realism_telltale_words.
  - JS: closed-toast-on-skip-guard, ca-headline-caught-verdicts-opt-in, dialoguelint-wordcap-exempt,
    gnf-scenario-glyphs, social-deduction-board-icons-model, validator-declared-top-level,
    validator-strict-keys, the users of validator-acknowledged-clues-reader.mjs, ask-cue,
    ca-end-single-route, objectives-pill-ca, title-screen-ca, ca-checked-first-wording,
    ca-compose-flags-quote-chosen-text, ca-pinned-render-unchanged, ca-shell-timers-idle,
    office-kit-item13-heard-outcomes, social-awareness-*, cult-penalty-engine-keys,
    social-engine-batch13, lock-key-diff, lab-ink-compiled-text.
  Also: the ink route pins (scripts/ink_runtime_check/m*_routes) for the id, and the opened/fresh payload
  scans (Rails, all scenarios), which are looper tests. Smoke runs only when the id is m01_first_contact,
  sis01_healthcare or sis02_energy.
- ci/ink-tier (BE0's) is not open yet. When it lands, merge main and keep its ink tier.

## Remaining after 4
Items 5 (BE_TEST_WORKERS and JS -j benchmark; Rails and JS side by side; keep the memory floor),
6 (hash-keyed validator and ink caches, invalidated by changes to the validator, schema or ink compiler),
7 (JS audit: proposals only, in a PR body), 8 (bin/pr-check plus an AGENTS.md section; build on #132).
