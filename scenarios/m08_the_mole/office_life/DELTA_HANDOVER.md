# m08 office life: delta pass handover

Branch: feat/m08-office-delta (worktree .claude/worktrees/m08-office-delta), base main 93d73a95ee.
Scope: DELTA plan to the current m02/m03 standard after the December story rework. Plan phase only; a Sonnet agent builds.

## Status
- Round 0 done: DELTA_PLAN.md written (gaps 1-7 checked; base validator 0 errors / 33 warnings in validator_delta_base.txt; V1 in v1_summary_delta_base.txt). No live measurer needed: no map or ops-floor position change since 21 Nov.
- Round 1: R1 on opus55 done, DELTA_REVIEW_R1.md: B=1 M=3 m=5. NOT YET APPLIED to DELTA_PLAN.md (agent stopped at the context limit).

## Next steps for a fresh agent
1. Apply all nine R1 findings to DELTA_PLAN.md (rewrite in place, no review references in the plan text): two watch-text mappings (&&-only conditions; count 14), add `VAR ops_watch_upset` to the analyst ink in 6.2, chaseRange 96 for Vector and the analyst in 2.2, rework R1/R3/R4 per findings 3-5 and 9, credits wording 'Struck on duty', STORY_FACTS :196/:300 in the docs slice, golden command `node tools/combat-stats-dump.mjs --write`.
2. Commit, then R2 as a Sonnet delta review (agent general-purpose, model sonnet) on the changed sections only; stop at the first clean round, R3 at most.
3. Final report per the brief (DONE/BLOCKED, hashes, plan path, rounds and counts, owner calls).
- Scenario digest (gitignored): tmp/m08_delta/SCENARIO_DIGEST.md in this worktree.

## Live branches touching m08
- fix/m08-rootfile-clock: no commits ahead of main at 93d73a95ee (landed or empty). Nothing to coordinate.

## Open owner calls
- none (m04-m10 rule: calls taken). Noted for the owner: HaX's generic hostile text tells the player to "put her down" for the analyst, which tips the mole off; the analyst's goodbye "Close the door behind you" on an open-plan floor. Both outside office-life scope, left as they are.
