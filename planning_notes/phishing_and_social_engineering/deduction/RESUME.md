# Deduction plan: resume note (2026-11-30)

**Status: the plan is ready to build from wave 0. Nothing is built.** `DEDUCTION_IMPLEMENTATION_PLAN.md`
(about 5,860 lines) was resynced with main on 2026-11-26 (checked at `6d67f6c51`, decisions D1 to D19 in
`RESYNC_2026-11-26_WRITER_BRIEF.md`). The join was finished on branch `be0/deduction-resync-join`, for BE0 to land.

## What changed in the resync

- The plan stands alone: the old §14 review log moved to `PLAN_REVIEW_HISTORY.md`, which also holds the
  2026-11-26 entry (eight review files, counts, D1 to D19, what was not re-checked). The plan carries no
  finding ids or stage tags.
- Feature is an opt-in: §4.10 states the contract, tests T0 to T9 (§11.7) prove a scenario without the new keys
  behaves as before, DL30 and DL16's new warning cover the authoring side.
- Saved state is one small global per thing (no `deduction_state` object, per-key deltas); the public globals
  that ink and trigger conditions read (`deduction_closed`, `deduction_verdict_<s>`, `deduction_faded_<f>`,
  `deduction_favour_<s>` and so on) are unchanged, and `ded_*` is the runtime's private record.
- Server: P10-S strips the answer key (waits on AP-1). The server already withholds unearned facts (D4).
- Review files: `RESYNC_2026-11-26_{ENGINE,RUNTIME,BOARD,VALIDATOR,FIXTURES,PROCESS,OPTIN,GAPS}.md`;
  `RESYNC_2026-11-26_HANDOFF.md` records the join and its checks. The slices are copied under
  `resync_slices_2026-11-26/` (see its `JOIN_SET.md`).

## Open with the user

- The sign-off page (`SIGNOFF_PAGE.html`): its 11 design areas are all "approve". Five questions were left
  blank: `q_10b` (Phase 10b timing; default after the Phase 10 core passes), `q_money`, `q_handle`,
  `q_timeline` and `q_seal`. Each may change a default, so the plan keeps its defaults until answered.
- AP-1 (`APPROVAL_LOG.md`): strip the answer key server-side. Recommended before any real mission has a scored
  `solvedTask`; costs nothing, because the runtime never reads `solution`. AP-2 stays deferred.
- The other items in the plan's §13.8: whether the `ops-log` door log changes the Q11 answer; suspect headshots
  on the board; "Go back" on the final-call confirm against the "X closes, no Cancel" rule; whether Eldritch
  Hacker counts as inside the campaign for `creditsTheme`.
- Recommended before building: one confirmation review of the rewritten plan (opt-in contract §4.10 and the
  server touchpoints, on Opus). Not run.

## What exists

- The plan, `PLAN_REVIEW_HISTORY.md`, `DRIFT_2026-11.md`, `DECISIONS_PENDING.md`, `GROUNDING_*.md`.
- `sim/`: the evaluator prototype and fixture models (`node run.js A|B|C|D`, `mutations.js`, `m2_osint.js`);
  P10-A ports it to `test/js/fixtures/social_deduction/atoms.js`.
- `minigames/`: inventories of all 54 minigames and `CATALOGUE.md`. `sidecar/`: simulation, design and copy
  work, and compiled fixture drafts. `integration/`: verified integration items and `FOLD_LEDGER.md`.

## To start building (orchestrator, plan §2 and §10)

1. Work on its own branch in a hand-made worktree, never on main. Commit only by explicit path. Send each
   landing hash to AC0.
2. Add the "Phase 10: deduction" block to `docs/agents/SE_BUILD_BRIEF.md` and create
   `docs/agents/DEDUCTION_BUILD_BRIEF.md` and `DEDUCTION_BUILD_LOG.md` (the brief does not exist yet).
3. Wave 0: P10-B0 baseline, spikes P10-F1 to F4 (including risk 24, favour-item removal on reload), then
   waves 1 to 5. Hand over at about 150k tokens.
4. Phase 10b when `q_10b` says (default: after the core passes).
