# TO1 handover 3 (2026-12-19)

Brief: tmp/handover/to1/BRIEF.md. Earlier notes: HANDOVER_2.md. Worktree: /data/be-to1. Node 22: ~/.local/node-v22.11.0-linux-x64/bin.

## State
- Items 1 and 2 are done (#130, #131). The scenario tier is done (#139, landed in train B16).
- #149 (ci/to1-ink-pick): the ink tier picks tests with tools/playtest/scenario-tests.rb and keeps the broad pick for runtime-named ids, kit folders and runtime-id check failures. The opus55 R1 review is clean after 5c948b7f52, bot:hold is removed, and BE0 has been told through AC0 (bridge:session_01C9EH2qgSmNZW2NqecZCUd8). If a train goes RED, read the bot's report and fix it on that branch.
  - BE0 asked for one Sonnet R2 on the R1 delta (the folder-key rule, the cross-mission erb lookup, the kit-folder fallback, the git-grep failure path), run alongside the train. If R2 finds a gap, send a follow-up PR straight away.
  - Live evidence (lab_scanning): the train took 940 s, against about 1280 s for the old pick (Rails 39 files against 100, JS 133 against 467). A deliberately broken .ink went RED.
- Next: per-id ink route selection, on branch ci/to1-ink-routes, as its own PR (put `Waits-on: #149` in the body if it builds on #149). Today run-ink-routes takes about 150 s and opened-scan about 225 s on every ink or scenario train. Only run the routes for the changed ids, and fall back to all routes for runtime-named ids, ink folders with no scenario of their own (kits), and selector failures.
- The js and ruby tiers are waiting on BE0's answer to the amended proposal (check the JS↔Ruby cross-loading first).
- After those: items 5 (BE_TEST_WORKERS benchmark), 6 (hash-keyed caches), 7 (JS audit, proposals only) and 8 (bin/pr-check and AGENTS.md, coordinated with #132).

## Gotchas
- Strip TRAIN_TIER_BASE, MAPDRIFT_BASE, TRAIN_CHECK_TIER, SHELL_X and NODE_TEST_CONTEXT from the env of nested trains in tests (see train-tier.test.mjs).
- The validator recompiles ink from .ink, so to get a RED that tests the ink tier, break the .ink itself, not the compiled JSON.
- Run `ruby tools/playtest/scenario-tests.rb --pins` after merging main.
- If the auto-mode classifier says "Repeat the identical Bash call", repeat the call once.

## R2 result (Sonnet, on 5c948b7f52)
No high or medium issue was found, so no follow-up PR is needed. To do in the routes PR: add a guard for low finding 1. A folder holding two or more code files gets no folder key, so a test that loads one of them through `join(dir, 'index.js')` could be skipped. Add a `--pins`-style check that fails when that happens. Finding 2 (folders holding only data files get no key) is the design. BE0 has been told.
- Review briefs (asked by BE0, 2026-12-19): reviewers read other commits with `git show` or `git worktree add --detach <scratch path>`, and never check out in the author's worktree. A checkout in a live worktree can lose uncommitted work.
