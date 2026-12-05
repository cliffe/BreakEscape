# Wave 2 server half, implementation review round 2 (delta)

Reviewer: opus55 subagent, 2026-12-02. Branch `build/deduction`. Scope: the R1 fixes
4f09eb2b5 (P10-S1), 25051d12a (P10-S2) and 1afe6a79c (plan, outcomes). Read-only except this file.

Findings are tagged blocker / major / minor / nit with file:line.

## Proof runs

- Current code, under the lock: every deduction controller, model and lib test (bootstrap, fact, lock,
  parity, room_data, room_requests, routes, case, finish, action_condition, deduction_eval,
  route_rooms): **206 runs, 4949 assertions, 0 failures, 0 errors**.
- m2 replay: a scratch tree with `app/` and `config/` from `git archive 1853ca55c`, today's `lib/`, `db/`
  and `test/` (lib, db, Gemfile and test/dummy are unchanged between 1853ca55c and HEAD), goldens read,
  not written. `-n /unchanged/` over room_requests and routes: 15 runs, all five W2 golden tests pass on
  the old app. The one failure is the case half of the unplug test (`c_a_item` not withheld), which is
  expected before S1 and confirms the old app was the one loaded.

## The R1 fixes

**m5: holds.** `deductionFinishEnds` is set only inside `if reveal` (deduction_case.rb:147-151), and
`deduction_reveal` is nil unless `rec['disclosed'] == true` (:125). Other paths: the close and retry
answers add `finishEnds` only when disclosed (`deduction_closed_answer`, :688-697; retry calls it with
`.except(:retry)`, :404 and :425); verdict, repeat, favour and finish answers never carry it (grep: only :150 and
:693). `deductionCase` has no `finishEnds` key (:100-112), and the m5 test asserts both absences before
close. Under `reveal: now` disclosure still waits for close, so nothing earlier there either. It is the key
the runtime reads first (deduction-runtime.js:136, `scenario.deductionFinishEnds ?? ...`); the bootstrap
merges it at the top level of the scenario JSON (games_controller.rb:524). Once disclosed it gives nothing
away.

**m8: holds for its stated scope; see N2.** Without a case the union is the same set: `start_ids` is the
same list, only its concat moves after the case block, and the result is `uniq.sort` (earned_facts.rb:19-35).
The m8 test checks the no-case set too. In a case a real earn path cannot lose a cell this way: every
server earn (`stamp_earned_facts!` from a pickup or a flag reward, the feed, a claim, a favour, a server
grant) goes through `earn_cells!` into the record's `earned`, which still joins the union (:30). Start
items never go through `add_inventory_item!(fact_source: true)` (game.rb:745-760; the seeded inventory is
not stamped) and `DeductionRoutes.revealing_items` does not list them (deduction_routes.rb:177-190), so a
start-item cell had no earn path before the fix either: the board already withheld it
(`apply_deduction_public_view!`, deduction_case.rb:163-166). The fix only removes the inconsistency where
the cracker (ops_cracking.rb:141, :172; credential_keyring.rb:140) counted a cell the board never showed.
But the validator still treats a start item as an earn source: N2.

**m7: holds.** `deduction_truth` raises with a fixed message (deduction_case.rb:581-584); the only rescue
is `deduction_answer` (games_controller.rb:2789-2794), which logs `game <id>: <fixed text>` and answers 422
`{ error: 'case invalid' }`: no case view, no truth, no `serverGlobals`. The raise does not depend on the
suspect or value asked, so it is no oracle. Nothing is stored: every caller of `deduction_truth`
(:355, :459, :610 via close and verdict, :850) is reached only through the four `deduction_answer` routes,
and before the raise there is no `save!` except `prune_deduction_effects!` (:873-883), which only drops
marked effects. The favour path earns cells and runs `onEarn` set_globals in memory before the raise
(:451-459), but neither saves (write_server_globals! is wearables.rb:136-140; `earn_cells!` :65-79), so the
422 discards them. Bootstrap, room and finish paths never call `deduction_truth`, so no 500 there. The
runtime handles a 422 without `case` (deduction-runtime.js:80-81, :204, :604).

**m1: holds.** Globals are read inside the loop (:509-514); `write_server_globals!` writes into the
current `player_state` hash. Test `m1` covers the reported list.

**m3: holds, server and client.** `deduction_verdict_token` (:860-866) gives `v:<s>` until a retry bumps
`vgen[s]` (:416), then `v2:<s>`. Retry deletes the current token from `ran` before the bump (:414-416),
so the order is right. Every `v:` reader now goes through the helper: the verdict route (:345), the
repeat (:846), and Finish's all-timings test (:744), so after a retry a verdict re-given at close (no
`v2:` run) makes Finish run all timings for the new outcome, as before the retry. The client matches
whole tokens only (`ded_ran:${e.token}`, deduction-runtime.js:240-242; no prefix logic anywhere in the
runtime), and no server code filters `ded_ran:*` names on sync (no `ded_` pattern in app/ or lib/), so
`ded_ran:v2:<s>` is stored like any other mark. With `stakes.retry` at most 1, `v3:` is unreachable;
harmless. `ko` verdicts are not cleared and keep `v:`; right.

**m6: holds, but the order is wrong: N1.**

**m2: holds.** The five goldens pin the pre-change answers (proof run above). `w2_golden` writes only with
`DEDUCTION_W2_WRITE=1` (test/support/deduction_t5.rb:105-114). Weak spot: nit N4.

**m4:** no code change; accepted as the plan's rule.

## New findings

- **N1 (minor, P10-S2)** deduction_case.rb:438 vs :443. The `case closed` refusal comes before the
  done-favour branch, so a repeat of a favour done before close now answers 422 instead of the §5.14
  "Repeats" replay (plan:3040-3041: "`deduction/favour` for a favour done: the suspect's cell entries as
  `facts` and the still-unmarked effects of `f:<s>`"). Reachable when the favour's answer was lost (the
  runtime does not save favour entries, deduction-runtime.js:1006-1021, so `kase.favours` stays without
  `s`) and the player asks again after close: the 422 drops the facts' entries and the `f:<s>` effects
  (the `remove_item` among them) until a reload. The verdict route already has the right order (repeat
  :335 before the refusal :591). Fix: move :438 below the `include?(s)` branch; add a test for a repeat
  after close.
- **N2 (minor, P10-C2a/C2b validator)** scripts/validate_social/deduction.rb:866-879. DL30's
  `server_earned` walks the whole scenario, `startItemsInInventory` included, so a cell whose only award is
  a start item's `revealsFacts` passes DL30, yet the server can never earn it (m8 and the facts above). The
  fixer's "a lint can be added later" leaves a silent dead cell. Fix: skip `startItemsInInventory` in
  `server_earned` (DL30 then fires), or a DL error "a start item reveals cell '<f>': start items never earn
  a cell". (Another agent is editing this file; this is for its owner.)
- **N3 (minor, plan)** 1afe6a79c folds only the retry change into §5.14. Not folded:
  - m5: the bootstrap key lists (plan:1000-1004 §4.1 and plan:3172-3174 "Reload", and P10-S1's packet
    row) name `deductionCase`, `deductionEffects`, `deductionReveal` but not `deductionFinishEnds` once
    disclosed;
  - m6: "Favours" (plan:3140) should say it refuses with 422 `case closed` once closed (after the repeat
    check, per N1);
  - m7: no text for 422 `{ error: 'case invalid' }` on an ungradable case;
  - m8: "Earning a cell" should say a start item's `revealsFacts` never earns a cell.
  - Wording: in the new retry sentence (plan:3067) "writes `""` back to `deduction_verdict_<s>` for each"
    now follows the `none` clause and reads as if it covers the cleared `none` verdicts too; the code
    writes it only for `final` (deduction_case.rb:417). Say "for each cleared `final` verdict".
- **N4 (nit, tests)** The `sync_state` golden is `{ "success": true }`
  (test/fixtures/deduction_w2/sync_state.json); the stored `mission_failed` assertion carries the real
  check. Sending one `deduction_*` name (for example `deduction_closed`) in that no-case sync and asserting
  it is stored would pin the `read_only` list that R1 m2 named (game.rb:977-981). Also
  test/support/deduction_t5.rb:101-103 says the goldens came "from a sparse worktree"; the outcome line
  says a `git archive` extract (the sparse worktree was abandoned). Fix the comment.
- **N5 (nit, accepted)** Retry does not drop a still-unmarked effect of the cleared `v:<s>` token, so if
  the browser never marked it, a reload still runs the old outcome's verdict-time effects. They were
  issued before the retry, so running them is faithful; noted only.

## Invariant 6

Unchanged by these commits: `deduction_bootstrap_keys` returns `{}` without a case (:144); the favour,
retry, verdict and close changes sit behind `deduction_no_case`; `earned_facts.rb` changes only inside
`if deduction_case?`; the controller's new rescue is in the deduction routes only, which 404 without a
case. The five new goldens pass against the 1853ca55c app.

## Verdict

**PASS with minors.** All eight R1 findings are resolved or accepted as stated, and nothing leaks. N1
fixes an ordering the plan's repeat rule forbids. N2 closes the validator gap that m8 opened.
Counts: **0 blocker, 0 major, 3 minor (N1-N3), 2 nit (N4, N5)**.

## Outcomes

- **N1:** fixed (P10-S2). The `case closed` refusal now sits after the done-favour replay in `do_deduction_favour!`; test N1 pins the replay after close and the 422 for a new favour.
- **N2:** passed to P10-C2b (`scripts/validate_social/deduction.rb`; not touched here).
- **N3:** fixed in the plan: §5.14 "Favours" (repeat first, then 422 `case closed`), new "Invalid case" (422 `case invalid`) and "Start items" (never earn a cell) paragraphs, "Reload" and §4.1 (`deductionFinishEnds` only after disclosure), retry sentence (`""` only for cleared `final` verdicts).
- **N4:** comment in `test/support/deduction_t5.rb` now says `git archive` extract. The `sync_state` assertion idea is left as a nit.
- **N5:** accepted.
