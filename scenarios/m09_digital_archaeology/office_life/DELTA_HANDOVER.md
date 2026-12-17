# m09 office life: delta handover

Branch: feat/m09-office-delta (worktree .claude/worktrees/m09-office-delta), base main 93d73a95ee (branch head at plan time 3b1c0a8c4b, Train 985).

## Status
- Round 0 (plan) done, 2026-12-17: `DELTA_PLAN.md` written.
- R1 (opus55) done: 0 Blocker, 2 Major, 5 minor (`DELTA_REVIEW_R1.md`). All seven fixed in the plan, checked against the cited code; the plan was rewritten to stand alone. Next: R2, a Sonnet delta review of the fixes (stop at the first clean round, R3 at most). No build yet. No live measurer was needed (no trips, no screen-lock thresholds in m09).
- R2 (Sonnet) done: 0 Blocker, 0 Major, 2 minor (`DELTA_REVIEW_R2.md`). Both applied: plan wording for "one text per mission" (hit, Restart, hit the other repeats it; run B(c) now counts it) and the wipe-race test offsets pinned (S4 pair at p-7 and p-6, mid-race pointer p-5, four reload texts p-4 to p-1, six rows exactly `maps.slice(p+1)`).
- BUILD done (Sonnet, 2026-12-17), slice A: leashes on Noor, Old Coyote, Sorensen; `noor_struck`, `old_coyote_struck` declared; six HaX rows appended last; two credits clauses; `test/js/m09-s4-wipe-race.test.mjs` rewritten by content; new `test/js/m09-office-delta.test.mjs` (8 tests); `combat_stats_golden.json` regenerated (only the three `leash` flags flipped); STORY_FACTS updated. Static gates: validator 0 errors, 31 warnings (same as baseline, output identical); ink compile 16/0; mapping drift 0 failures; ink routes 1210 routes, 0 failed; lock_key_diff output identical to the base commit's (it differs from the November baseline because of the December story rework, not this pass); m09 dungeon graph unchanged by the validator run, nothing to commit; affected node tests all pass.
- Open: `DELTA_SPOKEN_LINES.md` (4 surface lines, 3 strings) waits for the dialogue review and any voicing (written texts, none expected). `DELTA_PROOF_RECIPE.md` (10 runs) is written, not run. Then build reviews, the November HANDOVER.md and PLAN.md pointer lines (plan 11 step 5), and `mission.json` stays `not_ready`.
- Base V1 summary saved: `delta_v1_summary_base.txt` (22 records). Validator on base: 0 errors, 31 warnings.

## The delta in one line
Leashes for Noor, Old Coyote and Sorensen; `noor_struck` / `old_coyote_struck` (set by a first hit, cleared on a Restart) with one HaX text and a credits clause each; six appended HaX mappings. Room tone, needs, pools, lines: no change (reasons in DELTA_PLAN 0, gaps 1 to 4).

## Calls taken (m04 to m10 rule; none needs the owner)
1. No at-post mug for Noor: she stands mid-floor by the trolleys, the m04 `vance_mug` failure mode.
2. No `roomToneTypes`: no occupied office or kitchen in the empty night archive (November reasoning still holds; no room or loop changed since).
3. Tran and Dillard left out of hit tracking and leashes: their fights are story; a Tran leash would change wipe-race balance.
4. Sorensen gets a leash but no "staff" text or clause: she is the antagonist and her KO already has HaX lines and a credit.
5. HaX's text is written, not voiced (m05 precedent).

### New calls from the R1 fixes
6. Restart follows the m07 `elena_struck` pattern: setters without `onceOnly` (cooldown 0, `!== true` condition), two reset rows on `npc_hostile_state_changed` (`reset === true`), six HaX rows in all. Why: a Restart calms both NPCs, and a stale true global would let the credits lie.
7. Credits order: KO, told, (Noor) warned, struck, default. The struck clause never beats the m05 warned-in-October credit or a told line.
8. Old Coyote's credit reads "Hit on his shift." (not "round"), because after `patrolOverride` he stands at a door, not on a round.
9. `m09-s4-wipe-race.test.mjs` is rewritten by content, not position (plan 10.1), because six appended rows break its `slice(-8, -6)` and last-row checks.
10. Live run B adds the override case and a sight-challenge check after the leash return; run E notes the leash only stops him at the doors. If the challenge opens, add `old_coyote_struck` to `challengeOnSight.skipIfGlobal`.

## R2 should test hardest (new fixes first)
- The six rows' order and conditions against `npc-hostile.js:257-300`, `player-combat.js:61-73` and `combat-events.js:4`; clause order against `closing-sequence.js:70-75`; the rewritten wipe-race tail check against `test/js/m09-s4-wipe-race.test.mjs:47-65`.

## Questions R1 covered (kept for R3 if needed)
- Old Coyote's leash on a patroller: does `leash: true` with `patrol` keep him in the open stacks and resume the round (engine `npc-behavior.js:1340`, `test_leash_patrol`)? Interplay with his `patrolOverride` after flag 1 and with the wipe race.
- The two-text exclusivity (4.1): each text gated on the other global being false; confirm the ordering of setGlobal then `global_variable_changed` mapping evaluation cannot let both through on simultaneous hits.
- Credits clause order and wording (first match, `closing-sequence.js:72`); whether "Went home anyway" / "Finished it anyway" claim anything untrue for a struck-then-hostile NPC.
- Whether adding `leash` moves anything in `combat_stats_golden.json` other than the `leash` field.
- Whether any m09 test counts HaX mappings or globals (S0 wiring, e0 probe, debrief echoes).

## Assumptions not verified
- `combat_stats_golden.json` resolves `leash` per NPC and needs regeneration (field present; diff not run).
- Corrected: `npc_attacked:<id>` fires only on the punch that turns a calm NPC hostile (`player-combat.js:61-73`), so after a Restart reset the next hit fires it again.
- Noor cannot be hit after `noor_told` (she is hidden) and cannot be told after a hit (hostile); not proved live.
- HaX texts are readable in the phone log by the proof driver without `drain`.

## Live branches touching m09 (for MI1)
- `proof/timer-m09` (2 commits ahead of base: Timer HUD overlay test) and `fix/m09-console-404` (1 ahead, 4 weeks old, handover note). Neither touches the NPCs in this plan. All other `*m09*` branches are merged (0 ahead).

## Open from November (not this pass)
- Owner's listen check of the hum levels (Q3), front desk / staff passage silence readings, frame-time comparison.

## Process note
- One `grep -n 'def text_map'` was run on the .erb (helper code only; nothing secret printed). Otherwise searches used scenario_grep or Read.
