# TO1 handover 2 (19 Dec 2026)

Read HANDOVER_1.md first (setup, brief rules, item 4 audit). This note covers what came after.

## Where things are
- Worktree /data/be-to1, branch ci/to1-scenario-tier → **PR #139** (scenario tier). Body: `Stream: TO1`, `Waits-on: #133, #136`.
  It has ci/ink-tier (#133) and ci/to1-nested-test-env (#136) merged in.
- Worktree /data/be-to1-fix, branch ci/to1-nested-test-env → **PR #136**. It is a test-only fix: the nested-train tests
  drop NODE_TEST_CONTEXT. Without it, plain `node --test test/js/train-tier-docs.test.mjs` fails test 6.
  BE0 reported this.
- Landed: #130 (timings), #131 (docs tier).
- Waiting on #133 and #136 with `tools/wait-pr.sh <n>` (BE0's rule: wait yourself, run in the background).
  The script is from PR #138; until #138 lands, get it with `git show origin/tools/wait-pr:tools/wait-pr.sh`.
  A restarted session must start those waits again.

## Scenario tier (item 4, first tier): done in #139
- train-tier.sh: SCENARIO_FILE and FULL_ID_DIRS (app lib config public/break_escape/js db test/fixtures/*.yml test/dummy).
  These go full: a deleted scenario, a scenario with ink, a scenario with a named doc.
  279 of 308 ids can use the tier.
- tools/playtest/scenario-tests.rb picks tests by these rules:
  - id / walk / rt-walk / no-id / via;
  - REVIEWED pins and STOP;
  - `--pins` exits 1 when a pin is stale.
  It picks about 172 tests for an id no test names: 39-44 Rails and 133 JS.
- train-check.sh scenario block:
  1. validator and ERROR counts;
  2. mapdrift;
  3. ink routes in the background;
  4. Rails (BE_TEST_WORKERS);
  5. opened-scan;
  6. JS;
  7. tts.
- Live (lab_scanning): GREEN in 477 s. Deliberately broken JSON gave RED from validator, mapdrift, Rails and JS
  (/data/to1-runs/scen-live, scen-red). A full train took 759 s on the same box.
- test/js/train-tier-scenario.test.mjs: 7 tests. The tier tests total 35/35.
  train-check-timings now counts 23 step lines.

## Next
1. Scenario tier follow-up: ink routes (477 s) are the critical path. Pick route folders per id.
   ca01/02/03/06/09/12d/13/14/15/18 route.js name no id and list folders: read them first.
   Then overlap the opened-scan with JS.
2. After #133 lands: tighten the ink-js pick with scenario-tests.rb (AC0 asked for this as a follow-up).
3. js and ruby tiers: still no answer from BE0 on the amended proposal (HANDOVER_1).
4. Items 5 (BE_TEST_WORKERS benchmark), 6 (hash-keyed caches), 7 (JS audit proposals), 8 (bin/pr-check + AGENTS.md).
