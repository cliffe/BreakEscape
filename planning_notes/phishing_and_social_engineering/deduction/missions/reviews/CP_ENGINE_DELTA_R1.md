# CP engine delta review R1 (cult penalty E-A1)

Scope: `8fd14d35e` (server) and `5ccf4a2ba` (client, schema), plus the DL33 validator change swept into `434e5e3f1`,
against `CULT_PENALTY_PLAN.md` section 7 (final, `24435d3fe`). Reviewer fixes are listed at the end.

## Verdicts

- `8fd14d35e` (game.rb task keys, task_keys_test.rb): **PASS**. No blocking finding.
- `5ccf4a2ba` (client keys, schema, tests): **PASS WITH FIXES**. The deferToMusic race (F1) is fixed in the reviewer commit.
- DL33 validator part of `434e5e3f1`: **PASS** (`requireServerGlobal` and `refuseWhenServerGlobal` must name a server-written global,
  `skipsOnComplete` ids must be tasks and never the task itself; tests in `validator-task-server-global-keys.test.mjs`).

## Security (requireServerGlobal / refuseWhenServerGlobal)

All four keys are read only from `scenario_data` via `find_task_in_scenario`; nothing comes from the request body.

- **`/complete_task`**: `task_global_key_refusal` runs after the idempotent "already completed" branch and the
  server-completed-only guard, before any state change. `requireServerGlobal` needs `server_owned_global_name?` AND the stored value
  `== true`, so a global no server list writes (a client-writable one) never satisfies it even when true.
- **`/skip_task`**: the controller never passes `trusted`; the untrusted path refuses `refuseWhenServerGlobal` while true.
  `requireServerGlobal` is intentionally not applied to a skip (plan). Trusted skips (skipsOnComplete, creditOnPass) run.
- **Forged globals / sync**: `sync_state` never writes `objectivesState` from the client, and refuses writes to server-owned names
  (existing rule), so `lodge_fed` cannot be forged to open `lodge_rite_lost` or to switch `lodge_close_gate` off/on.
  Forging `lodge_lost` only affects the client's own ending screen; the server completion still needs `lodge_fed`.
- **`/conclude`**: open by design (`concludeRequires: {}`); a devtools end without the gate scores at most 65 per the plan.
  `conclusionCredit: false` is evaluated on server task state, so it cannot be dodged by the order of `/conclude` and the task answer.
- **skipsOnComplete**: ids are skipped with `trusted: true`, only tasks the scenario defines (`find_task_in_scenario`), self-skip excluded,
  settled tasks not re-reported. The aim check runs after the skips, so the aim completes with gaps.
- **Unchanged without the keys**: every new branch is guarded by key presence (`task_global_key_refusal` returns nil, `task_unscored?` false,
  `skipped_ids` empty so no response key, `aim_withholds_conclusion_credit?` false). `task_keys_test` pins "a task without the keys is unchanged";
  a grep test pins that no m01-m10 scenario uses a key. Totals for scenarios without `scored:false` are identical (`count { !unscored }`).

## Findings

- **F1 (medium, fixed): deferToMusic fall-through.** With the task answer ahead of the ending's trigger global, `musicEndingCanFire` was false, so the aim's
  screen opened at once and the music ending then fired as well. Both use the singleton BondVisualiser, so for a `bond_visualiser` aim the second open
  re-labels the same overlay (a flash of CASE CLOSED, stale `outcome`/`threatText` possible), and for `end_screen`/`success` aims it is two screens.
  Fix: the deferred aim screen now waits a short grace (`ObjectivesManager.DEFER_TO_MUSIC_GRACE_MS`, 1500) when no ending can fire yet; a music ending that
  fires in it calls `objectivesManager.musicEndingTookOver()`, which cancels the wait (the aim stays deferred, so a refused conclude or "Keep going" still opens
  it). At the end of the grace it re-checks `musicEndingCanFire` (global set, event not yet run: keeps waiting). Remaining, accepted: an ending that fires
  more than 1.5 s after the answer, with the aim screen already up, updates the same overlay for a bond_visualiser aim (the lodge's case). The lodge sets
  `lodge_lost` before the task completes, so its normal order never reaches the grace.
- **F2 (low, fixed): ScoreBreakdown objectives counts included a `scored:false` task**, so the share (and done/total/optional/skipped/verified) disagreed with
  `total_tasks` and `tasks_completed`. Such tasks are now out of every count.
- **F3 (low, fixed): skippedTasks from a trusted (creditOnPass) completion** did not reach the client mid-session (the sync/door answers carry only
  serverCompletedTasks); it showed on reload. Small fix: the server records the skipped ids on the write record and the answer carries `serverSkippedTasks`
  (only beside `serverCompletedTasks`, so every existing consumer gate already opens); `StateSync.applyServerWrites` marks them skipped first, so the aim
  check the completion runs sees the gaps. The lodge itself completes `lodge_rite_lost` from a client task (the POST answer's `skippedTasks`), so this
  only matters for a future creditOnPass task with `skipsOnComplete`.
- **F4 (low, not fixed): `process_flag_task_completions!`** (a `submit_flags` task completed by a server-validated flag) does not run the key refusal or
  `skipsOnComplete`. Unreachable for the lodge (manual tasks); a validator warning on keys carried by a `submit_flags` task would close it if ever needed.
- **F5 (info):** `skip_task!` stays idempotent and a skipped task can still be completed later (existing); `refuseWhenServerGlobal` does not close that.
  `lodge_close_gate` completing after being skipped is refused by the key while `lodge_fed` is true.

## Tests run

Rails (`flock .../tests.lock bin/rails test`): task_keys_test, score_breakdown_test, server_write_record_test, server_writes_answer_test,
gated_server_completed_task_test, phish_score_parity_test: 78 runs, 0 failures. JS: cult-penalty-engine-keys (both orders of the race, the late-global
case, the refused-after-takeover case), server-writes-apply (serverSkippedTasks), validator-schema-known-keys, validator-task-server-global-keys.
Rubocop clean on the changed .rb.
