# m07 office life: delta pass handover

Brief: tmp/handover/missions/briefs/m07_office_delta_plan_opus55.md (main checkout).
Branch: feat/m07-office-delta (worktree .claude/worktrees/m07-office-delta), base main 93d73a95ee.

## Status
- Round 0: started 2026-12-17. Reading the November office-life docs, the December story rework and the m04/m05 deltas.

## Other m07 branches (for MI1)
- feat/m07-s6, fix/m07-m09-followups, voice/m07-m09-1212: 0 commits ahead of main (landed).
- probe/m07-p0: 2 commits ahead, no changes under scenarios/m07_architects_gambit.
- No live branch touches m07 NPCs at this base.

- Round 1: DELTA_PLAN.md written; R1 review in DELTA_REVIEW_R1.md; its fixes are in the plan (R2 is next). Base validator (with --office-summary): 0 errors, 35 warnings; V1 summary in tmp/m07d/validate_base.txt of the worktree (gitignored) and quoted in DELTA_PLAN.md section 0. No live measurer needed: no new positions, no map changes since 21 Nov, no screen-lock thresholds.

## Calls taken (m04 to m10 rule)
- No at-post need for any story NPC (Hollis patrols; Elena, Mercer, Park are mid-crisis).
- Leash on Hollis, Park, Mercer so HaX's existing fight texts become true (copy is the source of truth).
- Elena gets a struck global, a HaX text and a credits line; operators get a HaX text.
- Pools and exchanges also go quiet once the cascade clock runs.
- Adaeze's "Evening" (03:24 arrival) and "his handover" (Halvorsen is she) are fixed and re-voiced.

## Noticed, not acted on
- An unprovoked punch on Hollis, Park or Mercer sets no `*_resolved` latch, so credits can say "Left at his post" after a fight he walked away from. Story-owned; for the story stream if wanted.

## Owner calls
- None.

## Next step
- Round 1 review fixes are in (2 Major, 6 minor); DELTA_PLAN.md was rewritten as a standalone document. Next is plan review R2 as a Sonnet delta: give it DELTA_PLAN.md and DELTA_REVIEW_R1.md, and ask it to check that each R1 finding is closed against the cited code, and to look for anything the rewrite introduced. Stop at the first clean round; R3 is the last.
- Things R2 should look at: the reworded pool lines (red floor, 6.2) and whether a pool line can play before `architect_contact` (R2(b) in the plan); Elena's cower numbers and the added `fleeSpeed` 120 (2.2); the Elena credits conditions and the changed credits text (4.1); the `cooldown: 0` setting row and the reset mapping (4.1); CONTRACT.md additions (step 6).
- Gotcha: the validator regenerates every scenario's dungeon_graph.*; restore the non-m07 ones before committing.

## Calls taken in the R1 fixes (m04 to m10 rule)
- Adaeze's pool lines become "The screens are still red. I'm not touching them." and "Finish this, then I'm out the door." Four clips to re-voice (two pool, two hub). The `cascade_armed` pool gate stays.
- Elena: `leash`, `cower`, damage 2, chase 60, plus `fleeSpeed` 120 (m01 precedent; the default 180 outruns the player).
- Credits: the struck line is "ELENA RODRIGUEZ: Struck at the rack" (no tail, so it is true after she has talked).
- The cooler's room-tone sound claim was dropped: the cooler preset has no startSound or outputSound.

## Build status (Sonnet build, 2026-12-17)
- Built per DELTA_PLAN.md slices A and B and the ink edits of slice C (not voiced). Four R2 minors applied: m1 (Elena's block has no chaseSpeed; plan text corrected), m2 (pool line 2 is now "I'm not touching anything on this floor.", true with or without red), m3 (pool line 4 "I'm only saving my work now."; hub repeat opener "Still here? I'm leaving, I promise."), m4 (`elena_struck !== true` condition on the setting row).
- Build commit `bc8d944de2`; follow-ups: combat golden, node test (`test/js/m07-office-delta.test.mjs`), `m07-ko-checkpoint.test.mjs` (HaX's server_room row is now fifth from last), STORY_FACTS and CONTRACT docs, DELTA_SPOKEN_LINES.md, DELTA_PROOF_RECIPE.md.
- Gates: validator 0 errors, 35 warnings (baseline 35); `check_mapping_index_drift.rb main` 0 failures; ink compile 10 files, 0 failed; ink routes 1210 routes, 0 failed; node tests on affected files all pass (m07 set 196, plus 52 in the office-delta, ko-checkpoint, combat-golden and validator-office-life files); ops-unchanged validator passes without a re-record. `lock_key_diff.rb` is non-empty (13 lines) but identical to the base's output: `baseline_locks.json` predates the December story rework (confirm_mercer optional, reverse_breakers), so the structure is unchanged by this pass.
- Coordinator check (struck guard only in `hub`): none. Both ambient inks' `start` is `-> hub` with no `hub_quiet` or `met` set first, so no change; recipe run R1b proves a fight then first-ever talk.
- Not done: V6 office-lines count (needs rails task), live runs, voicing, dialogue review, build reviews, pointer notes at the top of the November HANDOVER.md and PLAN.md.
- Next: dialogue review on DELTA_SPOKEN_LINES.md rows 1 to 5, voice and prune, then DELTA_PROOF_RECIPE.md runs, then build review R1.
