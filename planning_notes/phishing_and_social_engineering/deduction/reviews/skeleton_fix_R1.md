# Skeleton fix review R1 (P10-S1 follow-up)

Commits reviewed: f9f71df4a, f8cbb8e50, 4a03996ac. Read-only review against plan §4.1 ("What the
browser receives", the `clues` schema) and §5.14.

## Verdict

The fix is correct and does what §4.1 asks. No blocker, no major. Five minors, all in test data or
robustness.

## Checks

**Secrecy.** `deduction_skeleton` (`app/models/break_escape/deduction_case.rb:190-199`) sends
`{ suspect, slot }` only; the clue id and label stay on the server. The clue table itself (ids, labels,
slot, count, marked) is public by design (§4.1 "Kept as authored"), so what must stay hidden is which
clue a suspect's cell holds. In every fixture (`good/` and its mirrors, A, B, C, D) each slot holds two or
more clues, so a slot never pins its clue. The `grievance` case: B's slot `grievance` holds `grievance` and
`no_grievance`, and all four suspects' cells get slot `grievance` in the skeleton (two hold each clue). The
skeleton says the same thing for every suspect, so nothing is learnt from the clue id matching the slot id.
The relaxed assertion in `test/models/break_escape/deduction_skeleton_test.rb:43` is right. Nothing else the
server sends before a cell is earned changed in these commits.

**The goldens.** The three edited goldens (`test/fixtures/deduction_s2/inventory_add.json`,
`submit_flag.json`, `unlock_flag_safe.json`) come from `flag_scenario(with_case: false)`
(`test/controllers/break_escape/deduction_routes_test.rb:31-42`), which is `DeductionCaseScenario.scenario`
with `social.deduction` deleted. Its intelFacts keep their `deduction` fields, and the no-case add, flag
and unlock answers echo fact entries as stored. The removed `"slot"` lines were the test scenario's own
wrong data (`cell()` wrote `'slot'` until f9f71df4a), not server output. The app change sits only in
`deduction_skeleton`, which a no-case game never reaches (`apply_deduction_public_view!` returns without a
config, `deduction_case.rb:157-158`). `feed_post.json` (AccessSocialScenario) and the `deduction_t5` and
`deduction_w2` goldens are untouched and hold no deduction `slot`. The edit is honest; invariant 6 holds.

**The corrected test scenario.** Users: `deduction_{bootstrap,fact,lock,parity,room_data,room_requests,routes}_test.rb`,
`deduction_case_test.rb` and `deduction_finish_test.rb`. None grades, scores or works out status from
`DeductionCaseScenario.deduction`; `lock`, `finish` and `routes` (`case_config`) bring their own clue
hashes. The bootstrap test's "as authored" check (`deduction_bootstrap_test.rb:65-67`) does not care about
shape. The skeleton test (`deduction_bootstrap_test.rb:75-83`) passed before only because facts had
`slot`; it now passes through the clue table, which is the point of the fix. I found no assertion that
the change hides. Leftovers are listed below (m1 to m3).

**Other readers.** No engine code reads a fact's `deduction.slot`. The Ruby port (`lib/break_escape/deduction_eval.rb:114`,
`:131`), the JS evaluator (`public/break_escape/js/systems/social-deduction.js:44`, `:52`), the board
model (`public/break_escape/js/minigames/intel-board/deduction-model.js:137`) and the validator
(`scripts/validate_social/deduction.rb:428`) all take the slot from `clues[<clue>].slot`. The only remaining
fact-level `slot` is in test data (m1).

## Findings

### m1 (minor): one fact still carries the wrong shape
`test/controllers/break_escape/deduction_routes_test.rb:448`: `feed_case_scenario` writes
`{ 'suspect' => 'jake', 'clue' => 'clue_motive', 'slot' => 'motive', 'routes' => [] }` on `jake_pet_name`.
Nothing reads it now, but it is the same wrong shape the fix removed, and it would hide a regression to the old
read on the feed path. **Fix:** drop `'slot' => 'motive'`.

### m2 (minor): the test scenario declares one slot but its clues name nine
`test/support/deduction_case_scenario.rb:42`: `'slots' => [{ 'id' => 'motive' }]`, while `clues`
(`:32-36`) maps nine clues to nine slots. Eight of nine skeleton entries name an undeclared slot, so
`cells_of` on the public view drops them (`social-deduction.js:41`, `deduction_eval.rb:126`), and the
bootstrap skeleton test checks only `c_a_motive` (`deduction_bootstrap_test.rb:81`). The validator would
reject this scenario (DL2). **Fix:** declare all nine slots (`%w[motive means item said office closed flag trig timer]`,
each `perSuspect: 'oneOrMore'`), and in the bootstrap test assert the whole skeleton map, or every cell's slot, against the clue table.

### m3 (minor): `case_config` covers two of the nine clues
`test/controllers/break_escape/deduction_routes_test.rb:146-147`: only `clue_motive` and `clue_office` are
declared, so in every `ded_game` the other seven cells' skeleton slot is `null`. No current assertion
reads it, but a future route test of the board would see empty cells. **Fix:** build `clues` from
`DeductionCaseScenario.clues` with the two labels overridden, and declare the matching slots.

### m4 (minor): `deduction_skeleton` is nil-unsafe on its own
`app/models/break_escape/deduction_case.rb:192`: `deduction_config['clues']` raises `NoMethodError` if it is
called on a game with no case. Its only caller (`:183`) has already got a config, so this cannot happen
today. **Fix:** pass the config in (`deduction_skeleton(config)` from `deduction_public_view`) and read
`config['clues']`.

### m5 (minor): golden provenance comment now out of date
`test/controllers/break_escape/deduction_routes_test.rb:65-67` says the bodies were recorded at
4d230b298. Three were hand-edited at f8cbb8e50. **Fix:** add one line: "inventory_add, submit_flag,
unlock_flag_safe: the fact's `deduction.slot` line removed at f8cbb8e50 when the test scenario's facts
stopped carrying it (input change, not server output)."

## Proof run

- Rails, under `flock /home/deploy/BreakEscape/tmp/tests.lock`: the 12 deduction test files
  (`test/{models,controllers,lib}/break_escape/deduction_*_test.rb`): 210 runs, 4870 assertions,
  0 failures, 0 errors, 0 skips.
- Node 22 (`node --test`): social-deduction-eval 86/0, -board-model 33/0, -board 22/0, -runtime 49/0,
  -runtime-events 26/0, -runtime-hunks 10/0, -starter 5/0, validator-social-deduction-eval 64/0 (pass/fail).

## Count

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 5 |

## Outcome (P10-S1: skeleton review minors)

- m1 fixed: `slot` dropped from `jake_pet_name` in `feed_case_scenario`.
- m2 fixed: `DeductionCaseScenario::SLOTS` declares all nine slots (`perSuspect: oneOrMore`); `clues` and `deduction` use it.
- m3 fixed: `case_config` builds `clues` from `DeductionCaseScenario.clues` with the motive and office labels overridden, and declares all nine slots.
- m4 fixed: `deduction_skeleton` returns `{}` early when not `deduction_case?` (guard form, not the config-passing form the review suggested).
- m5 fixed: golden-provenance comment gains the hand-edit line.
- Proof: 12 deduction Rails files under the lock, 210 runs, 4842 assertions, 0 failures, 0 errors; Node 22 social-deduction and validator tests all 0 failures; rubocop on the 3 touched Ruby files clean.
- Not done: the bootstrap-test "assert the whole skeleton map" extra in m2 (no `deduction_bootstrap_test.rb` found at the named path).
