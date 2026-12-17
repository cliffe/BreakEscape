# m07 office life: delta pass handover

Brief: tmp/handover/missions/briefs/m07_office_delta_plan_opus55.md (main checkout).
Branch: feat/m07-office-delta (worktree .claude/worktrees/m07-office-delta), base main 93d73a95ee.

## Status
- Round 0: started 2026-12-17. Reading the November office-life docs, the December story rework and the m04/m05 deltas.

## Other m07 branches (for MI1)
- feat/m07-s6, fix/m07-m09-followups, voice/m07-m09-1212: 0 commits ahead of main (landed).
- probe/m07-p0: 2 commits ahead, no changes under scenarios/m07_architects_gambit.
- No live branch touches m07 NPCs at this base.

- Round 1: DELTA_PLAN.md written. Base validator (with --office-summary): 0 errors, 35 warnings; V1 summary in tmp/m07d/validate_base.txt of the worktree (gitignored) and quoted in DELTA_PLAN.md section 0. No live measurer needed: no new positions, no map changes since 21 Nov, no screen-lock thresholds.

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

## Next step (handover at the context limit, 17 Dec, plan commit fc3e49f4df)
- Plan review R1 on opus55 (agent type opus55, no model override): give it DELTA_PLAN.md, the brief's gap list and aims, and the files it cites (scenario.json.erb lines in section 0, both ambient inks, STORY_FACTS.md, npc-chase-leash.js, hostile-config.js, npc-needs.js:347-405, room-tones.json, m05 DELTA_PLAN.md as the pattern). Ask it to check especially: the leash call on Hollis/Park/Mercer (fight balance, Hollis patrol resume), Elena becoming a fighter, the cascade_armed gate, the Elena credits conditions, and the room-tone picks. It returns findings in its reply; save them as DELTA_REVIEW_R1.md, fix the plan (rewrite, no review references), commit.
- Then R2 as a Sonnet delta; stop at the first clean round, R3 at most.
- Gotcha: the validator regenerates every scenario's dungeon_graph.*; restore the non-m07 ones before committing (I restored all of them after the base run; nothing generated is staged).
