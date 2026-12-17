# m09 office life: delta handover

Branch: feat/m09-office-delta (worktree .claude/worktrees/m09-office-delta), base main 93d73a95ee (branch head at plan time 3b1c0a8c4b, Train 985).

## Status
- Round 0 (plan) done, 2026-12-17: `DELTA_PLAN.md` written. No reviews run (MI1 runs them). No build. No live measurer was needed (no trips, no screen-lock thresholds in m09).
- Base V1 summary saved: `delta_v1_summary_base.txt` (22 records). Validator on base: 0 errors, 31 warnings.

## The delta in one line
Leashes for Noor, Old Coyote and Sorensen; `noor_struck` / `old_coyote_struck` with one HaX text and a credits clause each. Room tone, needs, pools, lines: no change (reasons in DELTA_PLAN 0, gaps 1 to 4).

## Calls taken (m04 to m10 rule; none needs the owner)
1. No at-post mug for Noor: she stands mid-floor by the trolleys, the m04 `vance_mug` failure mode.
2. No `roomToneTypes`: no occupied office or kitchen in the empty night archive (November reasoning still holds; no room or loop changed since).
3. Tran and Dillard left out of hit tracking and leashes: their fights are story; a Tran leash would change wipe-race balance.
4. Sorensen gets a leash but no "staff" text or clause: she is the antagonist and her KO already has HaX lines and a credit.
5. HaX's text is written, not voiced (m05 precedent).

## R1 should test hardest
- Old Coyote's leash on a patroller: does `leash: true` with `patrol` keep him in the open stacks and resume the round (engine `npc-behavior.js:1340`, `test_leash_patrol`)? Interplay with his `patrolOverride` after flag 1 and with the wipe race.
- The two-text exclusivity (4.1): each text gated on the other global being false; confirm the ordering of setGlobal then `global_variable_changed` mapping evaluation cannot let both through on simultaneous hits.
- Credits clause order and wording (first match, `closing-sequence.js:72`); whether "Went home anyway" / "Finished it anyway" claim anything untrue for a struck-then-hostile NPC.
- Whether adding `leash` moves anything in `combat_stats_golden.json` other than the `leash` field.
- Whether any m09 test counts HaX mappings or globals (S0 wiring, e0 probe, debrief echoes).

## Assumptions not verified
- `combat_stats_golden.json` resolves `leash` per NPC and needs regeneration (field present; diff not run).
- `npc_attacked:<id>` fires on each punch for these NPCs (engine reference `player-combat.js:461` from the skill digest, not re-read).
- Noor cannot be hit after `noor_told` (she is hidden) and cannot be told after a hit (hostile); not proved live.
- HaX texts are readable in the phone log by the proof driver without `drain`.

## Live branches touching m09 (for MI1)
- `proof/timer-m09` (2 commits ahead of base: Timer HUD overlay test) and `fix/m09-console-404` (1 ahead, 4 weeks old, handover note). Neither touches the NPCs in this plan. All other `*m09*` branches are merged (0 ahead).

## Open from November (not this pass)
- Owner's listen check of the hum levels (Q3), front desk / staff passage silence readings, frame-time comparison.

## Process note
- One `grep -n 'def text_map'` was run on the .erb (helper code only; nothing secret printed). Otherwise searches used scenario_grep or Read.
