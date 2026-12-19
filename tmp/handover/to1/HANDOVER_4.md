# TO1 handover 4 (2026-12-19)

Brief: tmp/handover/to1/BRIEF.md. Earlier notes: HANDOVER_3.md. Worktree: /data/be-to1 (now on ci/to1-iseq-cache). Node 22: ~/.local/node-v22.11.0-linux-x64/bin. BE0 is reached through AC0, at bridge:session_01C9EH2qgSmNZW2NqecZCUd8.

## State
- Update (BE0, later on 2026-12-19): #168 landed in B27 and #160 in B29; wt-routes is removed. #172 (BE0) scopes pre-pr ink routes with --only. BE0 says item 6 can run alongside item 5 as a second agent, since they touch different files.
- #149 (ink-tier pick) landed in B22.
- #160 (ci/to1-ink-routes, per-id ink routes): reviews clean, queued. B23 went RED on a rubocop offence (`%q{}` at tools/playtest/scenario-tests.rb:97). The fix, fc5cd4a93e, is pushed and BE0 knows. Wait for the bot's retrain; if it is RED again, read the bot's report and fix it on that branch. The scratch worktree /data/to1-runs/wt-routes is on that branch; remove it with `git worktree remove` once #160 lands. BE0 will scope pre-pr.sh's ink routes with --only after #160 lands.
- #168 (ci/to1-iseq-cache, head 93543cb7fa): a per-run Ruby bytecode cache for the validator's child Ruby processes (tools/ruby-iseq-cache.rb, set up in bin/test-js, 11 tests in test/js/ruby-iseq-cache.test.mjs).
  - opus55 R1 and Sonnet R2 are done and BE0 approved it as it stands; it is with the bot.
  - Numbers: A/B on the 215 validator files, wall time −27% and user CPU −34%.
  - If its train is RED, fix it on that branch.
- The js and ruby tiers are still waiting on BE0's answer to the amended proposal.
- Next, item 5 (-j tuning). BE0 (2026-12-19): the bot runs 3 slots on 24 cores and every run is CPU-bound, so measure `bin/test-js -j N` under 3 concurrent runs, not alone. Send the numbers to the bot session with the PR. The train uses `-j ${TRAIN_CHECK_JS_JOBS:-8}`.
- Then item 6: a file-hash-keyed cache for the validator's ink compiles (bin/inklecate, prefetch_ink_compiles) and for corpus results. Changing the validator, schema or ink compiler must invalidate it. After that, items 7 (JS audit, proposals only) and 8 (bin/pr-check).
- Optional: access-relay-desktop.test.mjs fails under heavy load ("the sign-in screen opened" assertion). It did so in my full run and on the bot in B23ab, and it passes when run alone. BE0 says a small timing fix is worth its own PR if it keeps showing up.

## Gotchas (in addition to HANDOVER_3)
- Run `RBENV_VERSION=2.7.8 bin/rubocop --format simple <touched .rb files>` before every push. A single offence turns the whole train RED.
- Bash reads bin/test-js as it runs, so editing it during a run breaks that run. Run long suites in a detached scratch worktree.
- A test that matches only loose words (e.g. /desk|colour/) will not catch a message change. For RED evidence on the validator, use validator-strict-keys.test.mjs, which checks the exact "unknown key 'X'" wording.
- Delete with mv into /data/BreakEscape/tmp/delete/, never rm. That includes node_modules symlinks in scratch worktrees.
- When there is no PR branch to commit a handover note to without resetting a queued PR, use a branch of its own (this note is on ci/to1-handover).
