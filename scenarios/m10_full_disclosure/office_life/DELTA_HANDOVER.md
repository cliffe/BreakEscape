# m10 office life: delta handover

Branch `feat/m10-office-delta`, worktree `.claude/worktrees/m10-office-delta`, base main `3b1c0a8c4b`.
Brief: `tmp/handover/missions/briefs/m10_office_delta_plan_opus55.md` (main checkout).
Plan: `scenarios/m10_full_disclosure/office_life/DELTA_PLAN.md`.

## Status

- Round 0 (2026-12-17): plan written (Opus 5.5). No live measurement was needed (no map changed since the build, and m10 has no screen-lock thresholds).
- R1 (Opus 5.5): 0 Blocker, 2 Major, 5 minor. All fixed in the plan (below). `DELTA_REVIEW_R1.md` holds the review.
- R2 (Sonnet): 0 Blocker, 1 Major, 2 minor, fixed at 3c4b48a692. R3 (c67378bf39): clean.
- Build (Sonnet, 17 Dec): slices A to E built in the worktree. Commit `53d8f43d63` holds the scenario, ink, credits JSON and tests; a second commit holds the docs, `DELTA_SPOKEN_LINES.md` and `DELTA_PROOF_RECIPE.md`. Static gates: ink compile 33 files, 0 failed; validator 0 ERROR and 77 WARNING (the base's 77; the plan's expected 79 did not appear, see deviations); `check_mapping_index_drift.rb main` 0 failures; `run-ink-routes.sh` 1210 routes, 0 failed; node tests 12 new plus the rewritten `m10-ko-checkpoint` and the other m10 and validator tests all pass; `combat_stats_golden.json` unchanged (m10 entry identical, no `--write`); ops-unchanged for m10 passes unrecorded; `scripts/lock_key_diff.rb` shows the same 4 added graph edges (keypad_job_sheet and keypad_reset_slip, from the December story rework) that the base has, none from this delta; m10 dungeon graph regenerated with no diff.
- Next: dialogue review of the three changed lines, voicing (`DELTA_SPOKEN_LINES.md`), build review, then the live runs A to H and the Sonnet walkthrough in `DELTA_PROOF_RECIPE.md`.

## Deviations from the plan

- Validator warning count is 77, not 79. The validator's CHECK 5 overlap test does not evaluate the `!== true` condition on the two struck setters, so it raises no warning for them. The warning set diffs empty against the base. Better than expected, so the setters stay non-once as planned (`m10-office-delta.test.mjs` pins that).
- `credits_sections.json` holds Darren and Sofia under `safetynet` and `safetynet_join` only (`people`); `in_memory` has neither. The test checks those two keys plus that `in_memory` has no extra, and the ERB's own render check compares all three.
- V1 office summary baseline `v1_summary_base.txt` predates Darren and Sofia (it lists 75 NPCs with no needs); the built tree lists 77. Darren and Sofia rows show `chatter=4 exchanges=3`, unchanged by this delta.

## R1 fixes now in the plan

- M1: the struck setters follow m07's `elena_struck` shape (no onceOnly, `cooldown: 0`, `!== true` condition), with two clearers on `npc_hostile_state_changed` (own `npcId`, `reset === true`) appended last. Six HaX mappings now, not four. Validator warning count is 79: the base 77 plus two intended CHECK 5 warnings from the non-once setters (R2 M1); a node test pins the setters as non-once. L1 gained a Restart check.
- M2: slice A rewrites `test/js/m10-ko-checkpoint.test.mjs:26-33` to find the `ko_power_passed` row by content; the grep list gains `ko_power_passed`; the three other HaX-order tests are named as checked.
- m1: kettle boil and bed duck named in 3.1; L6 checks the boil. m2: credits compared as parsed JSON, three keys, in the node test. m3: ink VAR exception noted, one `CONTRACT.md` line in slice E. m4: `darren_price` grep scoped to m10. m5: the three engine facts are recorded as verified, with citations (4.1, 6.2, 6.3).

## New calls (R1 fixes)

- The two struck setters have no onceOnly and no cooldown, to match m07 and m09. The text rows keep onceOnly plus `fp_struck_said`, so the player still gets one text per mission.
- `fp_staff_upset` is not cleared by a Restart (as built; m08 accepted the same). The kettle stays off and the upset lines stay. Testers should not log it.
- Credits order is KO, struck, upset (Sofia), plain. m07's "told/resolved" step has no m10 equivalent.

## What the delta does (one line each)

- Room tone on: `server_hall` and `power_room` mapped to the `server` profile; every other room quiet.
- Hit on Darren or Sofia short of a KO: per-person struck global (cleared by a Restart), one HaX text, a credits clause each. Six HaX mappings appended last.
- Pools to object form gated on `fp_staff_upset: false, release_fired: false`; `ex_fp_door_open` also gated on `release_fired: false`.
- Two new voiced upset lines (one per extra) in `m10_fp_support.ink`, guarded by the existing quiet flags.
- Dawn cues cut (item 22): one pool line re-voiced, Darren's plain credits clause reworded (four copies).
- Docs: pointers in the November PLAN/HANDOVER, SPOKEN_LINES, STORY_FACTS.

## Base facts recorded

- Validator on the base: exit 0, 77 WARNING lines; V4 on both extras (E1 not passed); V8 heard_ 3/8, small keys 3/64. Kept at `tmp/m10delta/validate_base.txt` in this worktree (gitignored; copy it out before the worktree goes).
- HaX's current last mapping is `room_entered:power_room` setting `ko_power_passed`; the November `fp_staff_upset` block (`:2059` to `:2065`) is no longer last.

## What R2 should test hardest

1. The six appended mappings: Restart clearing, the `!== true` guard stopping re-emits, one text per mission, and that nothing else re-emits `global_variable_changed:fp_*_struck` into a second text.
2. The `m10-ko-checkpoint.test.mjs` rewrite and the other tests that read HaX's list.
3. The ink upset knot shape (6.3) and the credits first-match order (4.2).

## Assumptions not verified

- The struck lever uses three globals; m05 used one. Picked so each extra has their own credits line.
- `server` profile for the power room (switchgear hum read as ventilation). Fallback in the plan: drop it after L6 if it sounds wrong.
- Netherton gets no at-post mug (cutscene risk). His atlas was not checked for `pose_drink` frames.
- "Fuel's good till dawn" counted as a dawn cue under item 22 although it states a duration, not the hour.
- The validator adds two intended CHECK 5 warnings (79 total); not run on a built copy.
- Engine claims (VAR sync, multi-key `requireGlobal`, setGlobal plus `sendTimedMessage` in one mapping) rest on m05's measured delta, `npc-needs.js:401`, and the live `release_fired` mapping at `:2073`.

## Live m10 branches

`git branch --list '*m10*'`: docs/vm-integration-m03-m10, feat/m10-erb, feat/m10-followups, feat/m10-s1i, feat/m10-s2, feat/m10-s6, feat/m10-speaker, fix/m10-jam-line, voice/m03-m10-1212. On 17 Dec only `feat/m10-erb` is ahead of main (two merge commits, no content). None touches Darren, Sofia, the kettle, `fp_` globals, `m10_fp_support.ink` or room tone.

## Owner calls

None. All calls taken per the m04 to m10 rule; the choices R1 may challenge are under "Assumptions not verified".
