# m08 office life: delta pass handover

Branch: feat/m08-office-delta (worktree .claude/worktrees/m08-office-delta), base main 93d73a95ee.
Scope: DELTA plan to the current m02/m03 standard after the December story rework. Plan phase only; a Sonnet agent builds.

## Status
- Round 0 done: DELTA_PLAN.md written (gaps 1-7 checked; base validator 0 errors / 33 warnings in validator_delta_base.txt; V1 in v1_summary_delta_base.txt). No live measurer needed: no map or ops-floor position change since 21 Nov.
- Round 1: R1 on opus55 done, DELTA_REVIEW_R1.md: B=1 M=3 m=5. 

- R1 fixes applied: all nine findings are in DELTA_PLAN.md (watch text split into two `&&`-only mappings, HaX mapping count 14; `VAR ops_watch_upset` added to the analyst ink; `chaseRange` 96 for Vector and the analyst; live runs R1/R3/R4 reworked; credits wording; STORY_FACTS :196/:300 in the docs slice; golden command spelled out). Plan text is standalone, no review references.

- Round 2: Sonnet delta review done, DELTA_REVIEW_R2.md (d56f22b2e7): B=0 M=1 m=4.
- R2 fixes applied: the analyst's upset guard is now the default at the top of `start` (with `~ met = true`), the `hub` guard kept for later talks; R4(c) rewritten with a first-ever-talk check and a new R4(d) for the hub path; R3(b) states the 5.1 to 7.7 min thirst window and waits 9 min; R4(b) uses the 96 px chase range and flags the cooler-earshot spot for live verification; R1(a) units fixed; Restart credits note in 4.1, node-test assertion on the setter/clearer pairs in 10.1, R6(d) Restart run. Plan text is standalone.

## Next steps for a fresh agent
1. R3 as a Sonnet delta review (agent general-purpose, model sonnet) on the changed sections only: 4.1, 6.2, 10.1, 10.2 (R1, R3, R4, R6). This is the last round; then the final report per the brief (DONE/BLOCKED, hashes, plan path, rounds and counts, owner calls).
- Scenario digest (gitignored): tmp/m08_delta/SCENARIO_DIGEST.md in this worktree.

## Live branches touching m08
- fix/m08-rootfile-clock: no commits ahead of main at 93d73a95ee (landed or empty). Nothing to coordinate.

## Open owner calls
- none (m04-m10 rule: calls taken). Noted for the owner: HaX's generic hostile text tells the player to "put her down" for the analyst, which tips the mole off; the analyst's goodbye "Close the door behind you" on an open-plan floor. Both outside office-life scope, left as they are.
