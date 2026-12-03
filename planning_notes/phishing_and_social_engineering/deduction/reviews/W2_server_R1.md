# Wave 2 server half, implementation review round 1

Reviewer: opus55 subagent, 2026-12-02. Branch `build/deduction`. Scope: P10-B, S1/S1b, S2/S2b, S3
(`app/`, `lib/`, `config/`, server tests). Read-only except this file.

Findings are tagged blocker / major / minor with file:line and the owning packet.

## Check log

Proof run: `flock ... bin/rails test` on every deduction model, controller and lib test (deduction_case,
deduction_finish, deduction_bootstrap/fact/lock/parity/room_data/room_requests/routes, deduction lib and
action_condition tests): **198 runs, 4918 assertions, 0 failures, 0 errors**.

### Check 1: leaks before disclosure

- Bootstrap: `social.deduction` is replaced by the public view (deduction_case.rb:158-185; PUBLIC_KEYS
  :22-26 keep stakes to rigidity/disclosure/briefText/scoreLine/retry/solvedTask, favours to
  unlockFact/room/item, debrief to heading). Unearned cells leave `intelFacts` (:163-166); ties are
  stripped (:168, walk :945-1037). `deductionCase` sends verdict value/kind only and `outcomes` only when
  disclosed or `reveal: now` (:96-108). `deductionReveal` only once disclosed (:118-121). Clean.
- Room, container, item and inventory answers: `withhold_case_ties!` at game.rb:820, :1954, :3056 and
  games_controller.rb:3795, :4610. Clean.
- Earn answers: cell entries come from `deduction_cell_entries`, earned only (:222-233). Feed: an
  unearned (faded) cell's entry is dropped (social_feed.rb:425-427). Clean.
- Verdict answer under `reveal: end` carries only the effects and globals of actions the author timed
  `at: "verdict"` (:337-350), which the plan allows (§5.14 "Verdicts"). Close answer with `retry: "due"`
  says some call was wrong, by design (§5.14). Favour backfire discloses guilt by consequence, by design
  (§5.14 "Favours", :449). Refusal bodies (verdict reasons :577-590, 404 `no case`, 422 favour/retry
  errors, claim `granted: false`) carry nothing derived from the truth. Clean.
- `serverGlobals`: `add_server_writes_to_answer!` (game.rb:258) reports only this request's writes; no
  outcome or count global is written before disclosure except under `reveal: now`. Clean.

No leak found.

### Check 2: server-gated consequences

- All six deduction routes authorise `:show?` (games_controller.rb:2025, :2787), the same rule as every
  other write route (`update?`, `feed_post?`, `complete_task?` all delegate to `show?`,
  game_policy.rb:9-76), and run under `with_game_lock` (games_controller.rb:119-124). Lock test exists.
- Cells: a claim needs a declared route for `{via, id}` and an open `closedBy` (:897-917); a route claim
  takes only grant `n` of that source (:880-889). `timer`, `osint`, `mail` pass on the route alone, and a
  route claim does not re-check the grant's own `condition`: both are the plan's best effort (§5.14
  "Earning a cell", §13.8). No route-less earn found.
- Verdicts and overturns: a stored verdict refuses any different value or kind (:588); a repeat
  replays (:837-852); close refuses once closed (:362); retry only from `due` (:399-400). Server-owned
  globals are read-only on sync (game.rb:977) and `mission_failed` is sticky (game.rb:979-981).
- Tasks: deduction targets and the solved task join the completed-only set (game.rb:443,
  deduction_case.rb:299-307); `/skip_task` calls `skip_task!(task_id)` without `trusted`
  (games_controller.rb:2443). Only Finish passes `trusted: true` (:777).
- Effects twice: tokens `g:`, `v:`, `e:n:v|c`, `f:`, `c:`, `t:`, `close` with `deduction_ran?`; the
  client skips a token whose `ded_ran:<token>` is true (deduction-runtime.js:241-242).

**Stale-record recurrence (the S3 class).** I traced every `rec` or hash held across a call that can
save (`complete_task!` / `skip_task!`). The verdict, escalation, favour, Finish and close paths now read
the record afresh where it matters. One remains:

- **m1 (minor, P10-S2)** deduction_case.rb:498 vs :510. `run_deduction_actions!` reads `globals` once,
  before the loop. A `complete_task` in the list saves, which re-deserialises `player_state`. Later
  `set_global` writes then land in the new hash, while later actions' `condition`s are judged on the old
  one. So a list such as `[complete_task, set_global x, {…, condition: x}]` misjudges the condition. Fix:
  read `player_state['globalVariables']` inside the loop.

### Check 3: invariant 6

Every new hook returns at once without a case. `withhold_case_ties!` (:190), `apply_deduction_public_view!`
(:161), `deduction_bootstrap_keys` (:141), `earn_feed_cell!` and `feed_cell_unearned?` (social_feed.rb),
`earned_facts.rb` (guarded by `deduction_case?`), `server_deduction_global_names` (memo absent, so `[]`),
`deduction_task_ids_in` (`[]`), the sticky `mission_failed` (no record, so false), and the controller's
`held_source`, `give_item` and `add_server_writes_to_answer!` calls (all guarded). The goldens cover the
bootstrap, `player_state`, and every room and container answer for three scenarios, plus four no-case
earn answers.

- **m2 (minor, P10-S1/S2b)** The goldens do not cover three answers: the no-case `sync_state` answer
  (its `read_only` list changed, game.rb:977-981), `npc_workaround`/`unlock` roomData, and `client_inventory`
  (game.rb:1954). By reading the code, all three are unchanged without a case. A cheap golden on one sync
  round-trip of `test_simple_success` would pin the first.

### Check 4: engine-wide edges

- `credit_via_pass_on_sync!` (game.rb:529): `[nil,false,0,'']` now means no pass. This matches the
  client's truthiness. Ruby's `include?` uses `==`, so `0.0` is caught too. All five existing
  `playerMayPassIf` globals are booleans, per the orchestrator's check, so the change is accepted.
  A string `"false"` still passes, as it does on the client.
- `skip_task!(trusted:)` (game.rb:6015-6031): bypasses only the completed-only guard. No route can set it.
  Accepted.
- Completed-only set: it includes every deduction `complete_task` target, the favour rewards among them,
  so ordinary play can no longer complete such a task. C2a-b warns on this. Accepted.
- Sticky `mission_failed`: the skip sits at the top of the per-key loop, so a null (delete) is also
  ignored. Before any server write the client still owns it, as today. Accepted.

### Check 5: S2's choices and the orchestrator's decision

- `retry` also clears `none` verdicts (:405). The plan says `final` only. This is harmless: a due
  retry needs every wrong outcome to come from a `final` verdict (:647-652), so every cleared `none` is a
  right clear, and re-closing fills it again. Accept, and fold it into §5.14.
- **m3 (minor, plan/P10-S2)** :408 deletes the `v:<s>` token, as the plan says, but the browser's
  `ded_ran:v:<s>` stays true. A re-verdict's `v:<s>` effects would then be skipped by the client
  (deduction-runtime.js:242) and pruned by the server (:861-871), and `wrongCount` is not reduced.
  This is reachable only under `when: anytime` with `final` in `allowed`, via the verdict route. The
  board's final call goes through close, which runs no `v:` token, so this is latent. Fix: re-token a
  post-retry verdict, for example `v2:<s>`.
- **m4 (minor, plan)** :381 sets `wrongCount` at close only under `when: final`, so in an `anytime` case
  a wrong `final` from close never counts toward escalation, though `deduction_wrong_calls` counts it.
  This follows the plan's text. Confirm that this is intended and fold it in.
- Status codes: verdict refusals answer 200 with `recorded: false`; favour and retry refusals answer 422.
  The runtime keeps an entry only on no status, 5xx, 409 or 403 (deduction-runtime.js:80-81), so a 422
  never loops. Accepted.
- **m5 (minor, P10-S2/S3)** `finishEnds` goes only in the close/retry answer (:680), never in the
  bootstrap or reveal. After a reload once disclosed, the runtime assumes true: at worst one warning too
  many, as the orchestrator decided. Once disclosed it gives nothing away, so add `deductionFinishEnds`
  to `deduction_bootstrap_keys` when `disclosed` (as the orchestrator suggested).
- **m6 (minor, P10-S2)** Favour does not refuse after close or disclosure (:421-427). This follows the
  plan's rule, but a late favour earns cells, so they show in the reveal's facts and the reward runs
  after the case. Consider refusing once `closed`.

### Check 6: Ruby port against the JS, and B's readings

The orchestrator re-ran the 62 conformance and 77 condition cases (every key agreed). `grade_verdict` and
`truth` (deduction_eval.rb:451-468) grade on all authored cells, as the plan says.

- **m7 (minor, P10-B/S2)** On an invalid rule, B returns nil where the JS throws, so `deduction_truth`
  (:569) falls back to `{}` and every suspect is graded not guilty, silently. The validator should stop
  such a case, but log or refuse here rather than grade it.
- B's bare `#give_item` reading (the first held item) disagrees with chat-helpers.js, which refuses the
  tag. `room_of` can therefore give a room to a route that play never reaches. The only effect is a
  missed DL8 or DL30 warning and a claim room check that is looser by one room. No security impact. Note
  it for C2a.
- The `#give_npc_inventory_items` and any-`stateWrites` readings are accepted.
- **m8 (minor, P10-S1, unconfirmed)** earned_facts.rb:21: in a case, `start_item_fact_ids` still
  joins the union, so a start item that reveals a cell would have its entry served by
  `earned_fact_entries` while the record never earns it. Check whether a DL lint forbids cells on start
  items; if none does, route start-item cells through `earn_cells!` at game creation or drop them here.

## Verdict

**PASS with minors.** No leak, no forgeable consequence, invariant 6 holds on every path I traced.
Counts: **0 blocker, 0 major, 8 minor** (m1-m8). m1 is the only one of the S3 bug class and is worth
fixing now; m3/m4 are plan folds; m5 is the orchestrator's own suggestion.

## Outcomes (fixer, 2026-12-02)

Code: 4f09eb2b5 (P10-S1), 25051d12a (P10-S2). 206 deduction runs, 4949 assertions, 0 failures; rubocop clean.

- **m1 fixed.** `run_deduction_actions!` reads `globalVariables` inside the loop (deduction_case.rb, run_deduction_actions!). Test `m1` in deduction_routes_test.rb.
- **m2 fixed.** Goldens in test/fixtures/deduction_w2 (sync_state, door room data, unlock object, npc_workaround room data, inventory echo), recorded at 1853ca55c from a temporary extract of that commit under /data/tmp/scratch (git archive of app, lib, config, db, tests; removed with tools/safe-rm.sh). A first attempt with a git sparse worktree filled /data; it was removed at once and no other checkout was touched.
- **m3 fixed.** A per-suspect `vgen` counter in the record: a verdict after a retry uses `v2:<s>` (`v3:` and so on). Test `m3`.
- **m4 no code change.** Outcome: in an `anytime` case a wrong call made at close does not count toward escalation (the plan's rule, confirmed by the orchestrator). Escalation counts only verdicts given through the verdict route.
- **m5 fixed.** The bootstrap carries `deductionFinishEnds` (the key the runtime reads first, deduction-runtime.js:136) only once the case is disclosed. Test `m5`.
- **m6 fixed.** A favour after close answers 422 `case closed`. Test `m6`.
- **m7 fixed.** `deduction_truth` raises `DeductionCase::InvalidCase` where the Ruby port returned nil; the deduction routes log it and answer 422 `{ error: 'case invalid' }`, with nothing stored. The JS throws on the same input. Test `m7`.
- **m8 fixed on the server, no lint added.** No DL lint forbids a cell on a start item (searched `scripts/validate_social/deduction.rb`). `earned_fact_ids` now drops cell ids from the start-item list in a case (earned_facts.rb); a start item's plain facts still count. Test `m8`. A lint can be added later if the authors should be told.

