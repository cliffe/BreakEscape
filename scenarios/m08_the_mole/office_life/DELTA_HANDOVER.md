# m08 office life: delta pass handover

Branch: feat/m08-office-delta (worktree .claude/worktrees/m08-office-delta), base main 93d73a95ee.
Scope: DELTA plan to the current m02/m03 standard after the December story rework. Plan phase only; a Sonnet agent builds.

## Status
- Round 0 done: DELTA_PLAN.md written (gaps 1-7 checked; base validator 0 errors / 33 warnings in validator_delta_base.txt; V1 in v1_summary_delta_base.txt). No live measurer needed: no map or ops-floor position change since 21 Nov.
- Round 1: R1 on opus55 done, DELTA_REVIEW_R1.md: B=1 M=3 m=5. 

- R1 fixes applied: all nine findings are in DELTA_PLAN.md (watch text split into two `&&`-only mappings, HaX mapping count 14; `VAR ops_watch_upset` added to the analyst ink; `chaseRange` 96 for Vector and the analyst; live runs R1/R3/R4 reworked; credits wording; STORY_FACTS :196/:300 in the docs slice; golden command spelled out). Plan text is standalone, no review references.

- Round 2: Sonnet delta review done, DELTA_REVIEW_R2.md (d56f22b2e7): B=0 M=1 m=4.
- R2 fixes applied: the analyst's upset guard is now the default at the top of `start` (with `~ met = true`), the `hub` guard kept for later talks; R4(c) rewritten with a first-ever-talk check and a new R4(d) for the hub path; R3(b) states the 5.1 to 7.7 min thirst window and waits 9 min; R4(b) uses the 96 px chase range and flags the cooler-earshot spot for live verification; R1(a) units fixed; Restart credits note in 4.1, node-test assertion on the setter/clearer pairs in 10.1, R6(d) Restart run. Plan text is standalone.

- Round 3: Sonnet delta review CLEAN (DELTA_REVIEW_R3.md, 0B 0M 0m). Plan final.

## Build status (Sonnet build agent)
- Slice A (data) and Slice B (ink) BUILT, not voiced, not live-proved. Eight leashes, five latch globals, fourteen HaX mappings appended last, five struck credits lines (the night-watch line is two disjoint `&&`-only lines), the analyst's `upset` knot.
- Deviation from the plan: the night-watch credits line is two lines (julian_hostile; agnieszka_hostile and not julian_hostile), not one line with `||` and parentheses. The game's credits evaluator takes `||`, but `scripts/ink_runtime_check/m08_routes/route.js:97` fails any `||` or parenthesis. Same text, one prints.
- Tests changed because of the plan: `test/js/m08-breach-tipoff.test.mjs` (locker-breach mapping is no longer HaX's last; offsets by the fourteen delta mappings), route `r19` (the off-duty "struck" line now prints), `test/fixtures/combat_stats_golden.json` (eight `leash` flips, two `chaseRange` 96). New: `test/js/m08-office-delta.test.mjs`. No ops-unchanged fixture exists for m08.
- Validator: base 0 errors / 33 warnings; now 0 / 34. The extra warning is intended: two `onceOnly` mappings on `global_variable_changed:vector_hostile` (base index 69, delta setter at 113) can pass together. The existing HaX `npc_hostile_state_changed` onceOnly warning also lists two more indexes (the two watch texts).
- `scripts/lock_key_diff.rb` is non-empty (7 removed, 7 added) on the base as well as now: `baseline_locks.json` predates the December renames. Not caused by this pass; the diff is identical before and after.
- Written: `DELTA_SPOKEN_LINES.md` (one voiced line, the analyst's), `DELTA_PROOF_RECIPE.md` (P1 to P9, W), STORY_FACTS updates, pointers on top of `HANDOVER.md` and `PLAN.md`.

## Next steps
1. `npc-dialog-review` on the analyst's upset line, then voice it (tts-audio). Commit the clip by explicit path.
2. Run `DELTA_PROOF_RECIPE.md` (P1 to P9 on Haiku, W on Sonnet), record in `DELTA_LIVE.md`; fixes as follow-up commits.
3. Build reviews per the skill (R1 on opus55, Sonnet deltas).
4. Dungeon graph: the validator regenerates m08's `dungeon_graph.*` on each run and they came out byte-identical (no lock or key change), so nothing to commit. Routes: `tools/run-ink-routes.sh .` 1210 routes, 0 failed.
- Scenario digest (gitignored): tmp/m08_delta/SCENARIO_DIGEST.md in this worktree.

## Live branches touching m08
- fix/m08-rootfile-clock: no commits ahead of main at 93d73a95ee (landed or empty). Nothing to coordinate.

## Open owner calls
- none (m04-m10 rule: calls taken). Noted for the owner: HaX's generic hostile text tells the player to "put her down" for the analyst, which tips the mole off; the analyst's goodbye "Close the door behind you" on an open-plan floor. Both outside office-life scope, left as they are.
