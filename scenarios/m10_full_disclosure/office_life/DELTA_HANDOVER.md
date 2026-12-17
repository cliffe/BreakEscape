# m10 office life: delta handover

Branch `feat/m10-office-delta`, worktree `.claude/worktrees/m10-office-delta`, base main `3b1c0a8c4b`.
Brief: `tmp/handover/missions/briefs/m10_office_delta_plan_opus55.md` (main checkout).
Plan: `scenarios/m10_full_disclosure/office_life/DELTA_PLAN.md`.

## Status

- Round 0 (2026-12-17): plan written (Opus 5.5). No review round run yet: MI1 runs them. No live measurement was needed (no map changed since the build, and m10 has no screen-lock thresholds).
- Next: R1 on opus55 (no model override) writes `DELTA_REVIEW_R1.md`; later rounds as Sonnet deltas; stop at the first clean round, R3 at most. Then a Sonnet build from the plan's slices A to E, build reviews, live runs (plan 10.2) and the Sonnet walkthrough (10.3).

## What the delta does (one line each)

- Room tone on: `server_hall` and `power_room` mapped to the `server` profile; every other room quiet.
- Hit on Darren or Sofia short of a KO: per-person struck global, one HaX text, a credits clause each. Four HaX mappings appended last.
- Pools to object form gated on `fp_staff_upset: false, release_fired: false`; `ex_fp_door_open` also gated on `release_fired: false`.
- Two new voiced upset lines (one per extra) in `m10_fp_support.ink`, guarded by the existing quiet flags.
- Dawn cues cut (item 22): one pool line re-voiced, Darren's plain credits clause reworded (four copies).
- Docs: pointers in the November PLAN/HANDOVER, SPOKEN_LINES, STORY_FACTS.

## Base facts recorded

- Validator on the base: exit 0, 77 WARNING lines; V4 on both extras (E1 not passed); V8 heard_ 3/8, small keys 3/64. Kept at `tmp/m10delta/validate_base.txt` in this worktree (gitignored; copy it out before the worktree goes).
- HaX's current last mapping is `room_entered:power_room` setting `ko_power_passed`; the November `fp_staff_upset` block (`:2059` to `:2065`) is no longer last.

## What R1 should test hardest

1. The ink upset knot shape (plan 6.3): that the guard above the quiet block cannot loop, that the exit tag closes before the divert prints anything, and that the VAR sync of `fp_staff_upset` reaches a story that has already been opened once (restored state).
2. Whether `"roomTone": true` turns on anything beyond the two beds in m10 (typing loops for the seated guards in `security_office`, spots, station sounds under `officePresets: true`). Read `js/systems/office-room-tone.js` and `core/rooms.js`.
3. The credits edits: four copies, byte-identical JSON and heredoc, first-match clause order, and the struck clause never showing with a KO.
4. HaX's struck text when HaX is jammed (accepted as skipped) and whether `skipIfGlobal` plus the `!hax_jammed` condition leaves the onceOnly unspent, so a later `fp_*_struck` change could still text. It cannot, because the setter is onceOnly; R1 should confirm no other path re-emits the change.
5. Whether "Darren and Sofia are on our side. Leave them be." and the two upset lines are right for every cause of `fp_staff_upset` (a hit in the yard, or a team KO deep in the bunker).

## Assumptions not verified

- The struck lever uses three globals; m05 used one. Picked so each extra has their own credits line.
- `server` profile for the power room (switchgear hum read as ventilation). Fallback in the plan: drop it after L6 if it sounds wrong.
- Netherton gets no at-post mug (cutscene risk). His atlas was not checked for `pose_drink` frames.
- "Fuel's good till dawn" counted as a dawn cue under item 22 although it states a duration, not the hour.
- The validator will add at most two intended warnings for two onceOnly mappings on one `npc_attacked` event; not run on a built copy.
- Engine claims (VAR sync, multi-key `requireGlobal`, setGlobal plus `sendTimedMessage` in one mapping) rest on m05's measured delta, `npc-needs.js:401`, and the live `release_fired` mapping at `:2073`.

## Live m10 branches

`git branch --list '*m10*'`: docs/vm-integration-m03-m10, feat/m10-erb, feat/m10-followups, feat/m10-s1i, feat/m10-s2, feat/m10-s6, feat/m10-speaker, fix/m10-jam-line, voice/m03-m10-1212. On 17 Dec only `feat/m10-erb` is ahead of main (two merge commits, no content). None touches Darren, Sofia, the kettle, `fp_` globals, `m10_fp_support.ink` or room tone.

## Owner calls

None. All calls taken per the m04 to m10 rule; the choices R1 may challenge are under "Assumptions not verified".
