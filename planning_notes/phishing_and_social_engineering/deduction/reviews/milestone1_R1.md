# Engine milestone 1 review R1 (P10-R1)

Reviewer: fresh read-only reviewer (Opus 5.5). Scope: engine commits since the wave 2 review loops closed
(build log "parallel push" onwards), plus ENGINE_QUESTIONS EQ1-EQ8. Judged against plan §4.10 (opt-in
contract, invariants 1-10), §5.14 (served/withheld), §5.5 (runtime).

## Findings

Proof run at the review head (942042050):
- Rails, under the shared lock, every test file naming deduction (14 files, incl. `validate_cracking_test.rb`,
  `action_condition_test.rb`): **251 runs, 5824 assertions, 0 failures, 0 errors, 0 skips**; the count is
  identical for seeds 1, 2, 3 (deterministic).
- JS (Node 22), the 11 `test/js/*deduction*.test.mjs` files: **11/11 files PASS**.

Verdict: **no blocker, no major.** No leak of the answer before disclosure was found in the delta. The skeleton
fix ships `{ suspect, slot }` only and slot comes from the public clue table, never the clue id. The two
merges keep both sides correctly: the ca20 laptop cases sit after the deduction cases in `apply-actions.js`,
`core/game.js` gains only preloads and the `wifiPanel` import (the gated installs at `:1921-1927` are
unchanged), and `games_controller.rb` gains only the ca20 `retired` 403. The bare `#give_item` port matches
`chat-helpers.js:155`, and DL30 (`deduction.rb:955`) covers what R2-4's skip lets through.

### F1 minor: invariant 9's text is broken by the `check_action_keys` edit
`scripts/validate_scenario.rb:3364` adds `at`/`cost` inside `check_action_keys` for `social/deduction/` paths.
Invariant 9 (plan §4.10) says the deduction lints "leave `check_action_keys` and `ACTION_LIST_KEY_NAMES`
unchanged". The behaviour is safe: the path prefix keeps it to cases, and the corpus run shows 233 scenarios
byte-identical. But a later invariant-9 audit will flag it.
**Fix:** either drop the deduction paths from `check_action_keys` (DL14 already checks those lists' keys,
plus `at` and `cost`), or amend invariant 9 through the plan-owner queue to name this line.

### F2 minor: the schema's action `item` accepts a string or an array for every action, `give_item` included
`scripts/scenario-schema.json:1208-1215`: the `anyOf` that lets `remove_item` take an id or a list also lets
`give_item` take `"item": "some_id"`. That shape gave a schema error before. `applyActions`' `give_item`
needs an object, so now an engine-wide authoring error passes silently. No shipped scenario changes,
because the corpus is identical.
**Fix:** an `if/then` on `type` (`give_item` → `$ref item`; `remove_item` → string or array), or a
`check_action_keys`-side type check for `give_item.item`. Add a test that a string `give_item.item` errors.

### F3 minor: dialoguelint X9 only bounds the window after `storyPath`
`scripts/ink_runtime_check/dialoguelint.mjs:1106`: `before` still reaches 1500 chars back past the NPC's
own `{`. An NPC with no `npcType` (default person) listed straight after a phone NPC still reads as phone,
because `bt` is the previous NPC's and `at` is null. This is the mirror of X9. `objStart` (`:1104`) is
computed and never used.
**Fix:** slice `before` from the enclosing object's start (string-aware, like `objectEnd`), and add a test
with a phone NPC followed by a person NPC with no `npcType`. Also tell BE0 that X9 is an engine-wide lint
change outside invariant 9's list (ca03 `leila_servicedesk` reclassified). It is a bug fix with 0 new
findings, so record it on the list.

### F4 minor: the server and the runtime disagree on a missing `verdicts.when`
`app/models/break_escape/deduction_case.rb:351`, `:394`, `:602` test the literal strings. The runtime
defaults a missing value to `anytime` (`deduction-runtime.js:130`). With `when` absent, the server runs no
verdict-time effects, and close never sets `wrongCount`. The browser behaves as `anytime`. The schema and
DL1 now make `when` required (build log decision X2_R1 N1), so only an invalid case reaches this, but the
plan's runtime/server split should not depend on lint.
**Fix:** one private `deduction_when` in the model (`== 'final' ? 'final' : 'anytime'`), used at all three
sites, and a test with `when` omitted.

### F5 minor: the support scenarios that hid EQ3 are still not schema-checked
The EQ3 bug survived because `DeductionCaseScenario` wrote `deduction.slot` on its facts.
`socialDeductionCell` (schema, `additionalProperties: false`, keys `suspect`, `clue`, `routes`) rejects
that. No deduction test checks its own built scenarios against the schema (no `ScenarioSchema` or
validator call in `test/support/deduction_*` or the deduction tests). `deduction_skeleton_test.rb` now
reads the real fixtures, which closes this instance only.
**Fix:** a small test that renders `DeductionCaseScenario.scenario` and `deduction_routes_test.rb`'s
`case_config` scenarios, and checks each fact's `deduction` and `social.deduction` against the schema
definitions (or runs `validate_scenario.rb` on them, errors only).

### F6 minor: the OSINT "Noted" for a pending cell can repeat and can say Noted for a refused claim
`public/break_escape/js/minigames/osint-browser/osint-browser-minigame.js:915`. A second click on the same
block before the answer returns `pending` again: `claimCell` dedupes on `inFlight`
(`deduction-runtime.js:446`), but the minigame pushes `fact` into `_collected` twice and shows "Noted" twice.
A claim the server refuses (a faded cell, or an unmet route check) has already shown "Noted:" with the
block's text. Nothing reads `collected` today (`grep .collected` finds only the runtime's effects), so
nothing is mis-awarded.
**Fix:** skip the push and the Noted line when `this._collected.includes(fact)`. For a refusal, accept it
(the runtime warns, and no toast arrives) or show a soft "Nothing new" on the claim promise. Add a
double-click test.

### F7 minor: two Phase 10b packets write new state with no opt-in config
§10.4's rule for 10b is "new payload keys and new optional config only". Two packets write state without
any config:
- E3 `exercise-station-starter.js:115-121` writes `<prefix>picked_<id>` for every concern-form with a prefix.
- E6 `esd-pushbutton-minigame.js:278-279` writes `esd_activated` when no `activatedVar` is set.

Both were reviewed in 10b_R1/R2, and the shipped users (sis/test_exercise_station, sis02, m04) were re-run.
But both change `player_state` for scenarios with neither switch, and 10b also landed before P10-R2, not
after it (§10.4 "Where it sits").
**Fix:** record both as accepted deviations in the build log, or gate them: E3 behind
`recordPicks: true`, and E6 writing only when `activatedVar` is authored.

### F8 minor (hardening, pre-existing S2 surface): `deduction/close` trusts the body's `ko` list
`deduction_case.rb:388-392` stores a `ko` guilty verdict for any suspect the body names, while attacks are
on. The server already records knockouts (`npc_defeated?`, used by `run_on_earn!` at `:93`). §5.14 allows
this ("records the body's ... `ko` suspects"), and the plan treats forged requests as best effort (§13.8).
This is the one verdict the server could check for free.
**Fix (optional):** `store_deduction_verdict!(s, 'guilty', 'ko') if ... && npc_defeated?(s)`. Accept a
browser KO not yet recorded only when the KO drop path has stamped it. If that ordering is not guaranteed,
leave this as a §13.8 note.

### F9 minor: the deduction stylesheet href has no cache-busting
`intel-board-minigame.js:776` (`/break_escape/css/intel-board-deduction.css`). The build log raised it for
this review. It matches every other minigame's run-time link (`dusting-game.js:30`, `ops-log-minigame.js:32`),
so it is consistent with the engine. A CSS change can be served stale after a deploy.
**Fix (optional):** append the engine version (the one used for the import map, if one exists) as `?v=`.
Otherwise leave it.

## Engine questions (EQ1-EQ8): recommendations

- **EQ1 (onEarn after close): yes, guard in the engine.** `run_on_earn!` (`deduction_case.rb:85-97`) runs
  on any earn, closed or not, so every author must remember a `deduction_closed` guard (fixture A had to).
  Recommend:
  - When `deduction_record['disclosed'] == true`, record `g:<cell>` and run nothing, as the KO branch does at `:93`.
  - When closed but not disclosed (a retry is due), do not mark the token. Make `retry_deduction_case!`
    run `onEarn` for cells earned while closed when it reopens, so "Try again" sees them.
  - Add tests on both paths.
  - Client `eventMappings` stay author-side (they cannot read `se_intel_<cell>` in a case anyway, DL32(f)).
    Add a DL warning for an `onEarn` global that ink or a trigger reads to change an outcome-bearing choice
    with no closed guard.
  - Plan §5.14 "Earning a cell" needs one sentence added (plan-owner queue).
- **EQ2 (missed guilty on the ladder):** agree, not for v1. `onMissedGuilty` already reaches the end game.
  Revisit with the lodge's D19 if playtests show vouching for a cultist feels free.
- **EQ3 (why the skeleton bug was missed):** the support scenario wrote `slot` on each fact (schema-invalid),
  so the code read a field only the tests supplied. Live proof before T0-A did not open a case board.
  Fixed (f9f71df4a, f8cbb8e50, 1631fe1b9). The fix is right and its test reads the five real fixtures. The
  class of bug stays open until F5 lands.
- **EQ4:** fixed (e8abf5f60). See F6 for two small gaps.
- **EQ5 (`run-suite.sh` NODE):** tooling, not engine. Default `NODE` to `$(command -v node)` when it is
  18 or newer, else to the Node 22 path in the build brief, and fail with a clear message otherwise.
- **EQ6:** agree with the answer as written. One toast per earned cell, on the server answer, and the OSINT
  line is immediate.
- **EQ7 (4870 → 4842 assertions): no coverage lost through 1631fe1b9.** That commit removes no assertion.
  Its one test-file edit (`deduction_routes_test.rb` `case_config`) gives the same count before and after:
  the pre-commit file run against today's tree gives **33 runs, 223 assertions**, the same as HEAD's. The
  only data-driven counts are in `deduction_skeleton_test.rb`, about 7 assertions per cell of the five live
  fixtures (28 = 4 cells x 7) and one conditional (`:43`). The 210-run figures were most likely from a
  different file list, or a fixture edit between runs.
  - Today's deterministic figure: **251 runs / 5824 assertions** over the 14 deduction-named files.
  - Recommend the build log record the exact file list with each count. Close EQ7.
- **EQ8 (NPC unlock not gated on close): no engine change to `validate_npc_unlock`** (`game.rb:5719-5745`).
  An extra check there would be an engine-wide change outside invariant 9, and the unlock is the author's
  declared `unlockable`. The plan-consistent route is the lodge's move: a gated end-game room is unlocked by
  the server from `stakes.onClose` (`unlock_door` runs server-side through `run_deduction_actions!`,
  `deduction_case.rb:535-536`). Make it a lint (X12): in a case, an NPC whose `unlockable` lists a room that a
  deduction list also unlocks, or a room the case's ending gates on, is a DL error ("unlock it from
  `stakes.onClose`"). Ink-side `deduction_closed` gating stays best effort (§13.8).

## Count

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 9 | F1 invariant-9 text, F2 schema `item` loosened, F3 X9 half-fix, F4 `when` default split, F5 support scenarios unchecked, F6 OSINT pending Noted, F7 10b state without opt-in, F8 close trusts `ko` (optional), F9 CSS cache-busting (optional) |

## Outcomes: server fixes (P10-S, 382038381)

- **EQ1 done.** `run_on_earn!` (`deduction_case.rb:83-103`): after disclosure a later earn records `g:<cell>`
  and runs nothing; while closed with a retry due the list is held (no token), and `retry_deduction_case!`'s
  reopen runs every held list once, in earn order (`:439-440`). A declined retry runs nothing. Plan §5.14
  "Earning a cell" gains the one sentence. The runtime needs no change (it applies `serverGlobals` on every
  route answer, `deduction-runtime.js` `request`). The DL warning for an unguarded `onEarn` reader is not done.
- **F4 done.** One private `deduction_when` (`deduction_case.rb:595-597`, `== 'final' ? 'final' : 'anytime'`)
  at all three sites; the runtime's default (`deduction-runtime.js:130-132`) carries a comment naming it.
- **F8 done.** `close_deduction_case!` takes a body `ko` only for a suspect with no stored verdict whose KO the
  server has recorded (`npc_defeated?`); unknown claims are ignored and fall to `clear`/`none`. An honest
  browser loses nothing: `reconcileKOs` queues each `ko` verdict on `/verdict` ahead of the close in the one
  ordered queue, and a close waits for it. `/verdict` kind `ko` is still unchecked (its KO record races the
  verdict, `npc-hostile.js:396-410`), which stays a §13.8 note.
- Tests: 5 new or changed in `deduction_routes_test.rb` (F8 ignore and stand, F4 whenless, EQ1 after
  disclosure, held then run on reopen, held then declined). Proof (EQ7's lesson, the file list with the count):
  the 14 files `grep -rl deduction test --include=*_test.rb` (deduction_bootstrap, _fact, _lock, _parity,
  _room_data, _room_requests, _routes controller tests; action_condition, deduction_eval,
  deduction_route_rooms lib tests; deduction_case, _finish, _skeleton model tests; validate_cracking) give
  **256 runs, 5857 assertions, 0 failures, 0 errors**. JS (Node 22): 11/11 `test/js/*deduction*` PASS.
  Rubocop: no offences.

## Client and tooling minors: outcomes (F2, F3, F5, F6, F9, EQ5)

- **F2 (5718d5b0c):** `scripts/scenario-schema.json` action definition gains a `not`: an `item` that is a string or
  list is an error unless `type` is `remove_item` or `remove_world_item` (the two types apply-actions.js reads an id
  for). `give_item` keeps its object form. Chosen over `if/then` because the json-schema gem here is draft-4 style.
  Invariant 6: validator output before and after is identical on m02_ransomed_trust (0 errors, 31 warnings) and
  ca12_visitor_tailgater (0 errors, 8 warnings); a validator run over the first 113 scenario folders (alphabetical, after the change) shows no error beyond the known ones, and a text scan of every scenario for a string or list `item` finds none on an action that is not remove_item (the 13 hits are favour, plant and minigame `item` keys, not actions).
  Test in `validator-schema-known-keys.test.mjs`: give_item string and list, and a hint with an `item`, error;
  object give_item, remove_item string and list pass. `validator-social-schema` passes.
  Gap seen, not fixed: the action `type` enum lacks `remove_world_item` (apply-actions.js:533 handles it), so a bare
  action fragment of that type fails the enum; scenarios using it (ca16, test_receptacle_drop) validate because
  their lists are not schema-typed.
- **F3 (978425fc5):** `before` now starts at the NPC's own object (`objectStart`, string-aware, forward scan).
  Corpus diff, all 238 scenario folders, old and new `scenarioInfo` (channels, names, homes) plus full `lintTargets`
  findings: **one classification change**. `test-tesseract-probes` `keyholder.json` home knot `start` -> default
  (it had read the previous NPC's `currentKnot`; same effective knot). Channels, names and every lint finding are
  unchanged. Two tests added to `dialoguelint.test.mjs`.
- **F5 (3e7b2ce4e):** `test/js/deduction-fixtures-schema.test.mjs` validates the 8 `social_deduction/*/scenario.json`
  fixtures against the schema (all pass) and proves the EQ3 shape is caught. Rails test
  `deduction_scenario_schema_test.rb` checks `DeductionCaseScenario.scenario` minus its `social.deduction` block.
  Findings for the owner: (a) that block is the server tests' loose shape and fails the schema in about 20 places
  (suspect hashes, no labels, `strings`, `escalation` and `onClose` at the top, `rigidity: firm`), so the authored
  shape is only checked on the real fixtures; (b) `flagRewards` there uses `grant_facts`, which the schema's
  flagRewards `type` enum rejects (allow-listed by path in the test). `deduction_routes_test.rb` `case_config` is the
  same loose shape and is not checked.
- **F6 (1465dd558):** `selectBlock` pushes a fact into `_collected` once, so a double click on a pending cell keeps
  one entry and one Noted line. A refusal is not seen: `grantFact` (social-intel.js:217) drops the claim promise, so
  the Noted stays as in EQ6 and the runtime warns. Test added to `social-osint-browser.test.mjs`.
- **F9 (365f3ec15):** the run-time link takes `?v=<window.breakEscapeConfig.assetsVersion>` (the value config.js
  exports as ASSETS_VERSION and the layout's `be_asset_path` uses); bare when no version is set. Read from the window
  so the 12 tests that copy the minigame file need no new import. Tests in `social-deduction-board.test.mjs`.
- **EQ5 (47b9e47ef):** `run-suite.sh` line 17 falls back to `command -v node` when the playwright-go node is not
  executable. Committed as that one line only; the other agents' uncommitted `JOBS` lines stay in the working tree.

## Round 2

Reviewer: fresh read-only reviewer (Opus 5.5). Scope: 382038381 (EQ1, F4, F8), 5718d5b0c (F2), 978425fc5 (F3),
3e7b2ce4e (F5), 1465dd558 (F6), 365f3ec15 (F9), 47b9e47ef (EQ5), 3397e43a7 (X11). Review head 8ef9403e0.

Proof:
- Rails, under the shared lock, the 15 files `grep -rl deduction test --include=*_test.rb` (R1's 14 plus
  `test/models/break_escape/deduction_scenario_schema_test.rb` from F5): deduction_bootstrap, _fact, _lock,
  _parity, _room_data, _room_requests, _routes controller tests; action_condition, deduction_eval,
  deduction_route_rooms lib tests; deduction_case, _finish, _scenario_schema, _skeleton model tests;
  validate_cracking. **258 runs, 5860 assertions, 0 failures, 0 errors, 0 skips** (P10-S's 256/5857 plus the
  F5 file's 2 runs and 3 assertions).
- JS (Node 22), every `test/js` file matching `deduction`, `dialoguelint` or `^validator` (141 files): **141/141 files PASS** (names overlap: 12 match `deduction`, 3 `dialoguelint`, 128 `^validator`), 0 failures.

### R1 findings: status

| R1 | Status | Evidence |
|---|---|---|
| F1 | accepted, queued | `PLAN_OWNER_QUEUE.md:24` names `check_action_keys` for invariant 9. Closed for this review. |
| F2 | fixed, tested | `scenario-schema.json:1176-1183` `not` (type not remove_item/remove_world_item, and `item` a string or list). Test in `validator-schema-known-keys.test.mjs`. Corpus check: see below. |
| F3 | fixed, tested | `dialoguelint.mjs:1097-1109` `objectStart`, used at `:1120`. The one reclassification is right (see below). |
| F4 | fixed, tested | `deduction_case.rb:595-597`, used at `:358`, `:405`, `:621`. Test `F4: a case with no verdicts.when behaves as anytime`, including an unknown value. |
| F5 | partly fixed | 8 fixtures and `DeductionCaseScenario` (minus its deduction block) are checked. The loose `case_config` shape in `deduction_routes_test.rb` and the support block are still unchecked. The owner has this as finding (a) in the outcomes. Stays minor and open. |
| F6 | fixed, tested | `osint-browser-minigame.js:921` pushes once. `_feedback` is keyed by block id, so there is one Noted line per block. A refused claim still says Noted, which is accepted as in EQ6. |
| F7 | accepted, queued | `PLAN_OWNER_QUEUE.md:24` names E3 and E6 as deviations. Closed for this review. |
| F8 | fixed, tested | `deduction_case.rb:395-401`. Test `F8: close ignores a ko the server has no record of`, plus the case where a stored `/verdict` ko stands. Honest-browser analysis is below. |
| F9 | fixed, tested | `intel-board-minigame.js:776-778`. `assetsVersion` is set by `show.html.erb:227`. |
| EQ1 | fixed, tested; the DL warning is open | `deduction_case.rb:87-103`, `:439-440`. Three tests: after disclosure, held then run on reopen, held then declined. The DL warning for an unguarded `onEarn` reader is not built (see R2-3). |
| EQ5 | partly fixed | See R2-1. |

### EQ1 edge cases (all checked against the code; none is a defect)

- **Earned at the moment of close.** Every earn path and every deduction route runs under `with_game_lock`
  (`games_controller.rb:119-123`). An earn is therefore wholly before the close, where it runs normally, or
  wholly after it, where it is held or skipped. In the browser, `closeJob` waits for any pending claim or
  verdict first (`deduction-runtime.js:545-549`), so a claim queued before the close runs as an open earn.
- **Retry declined, then Finish.** The decline discloses (`:425-427`), and the held lists are never run and
  never marked. A later earn of another cell marks `g:<cell>` and runs nothing (`:98`). Finish only runs the
  collected, task and `onClose` lists (`:490-525`), and none of them re-enters `run_on_earn!` for an earned
  cell, because `earn_cells!` skips cells that are already earned. Covered by the declined test.
- **Reload while a retry is due.** The held state is just `earned` without a `g:` token in `player_state`.
  The bootstrap runs nothing, and the retry after the reload runs the list. No client state is involved.
- **An `onEarn` global that another trigger reads.** While a list is held, its global is not written, so a
  trigger reading it stays false until the retry reopens the case. The retry answer then carries
  `serverGlobals` (`games_controller.rb:2796`). `request` applies it (`deduction-runtime.js:203-205`) through
  `applyServerWrites`, which goes through `writeGlobal` and so fires `global_variable_changed`
  (`state-sync.js:372-393`). The trigger therefore fires on reopen, inside the reopened case. This is the
  intended behaviour.
  - Two semantics notes (no change needed): a held list's `condition` and its suspect's KO check are read
    at the reopen, not at the earn. The retry clears the old `deduction_verdict_<s>` globals before it runs
    the lists (`:428-440`), so a condition on them sees the reopened state.

### F8: can an honest browser lose a KO verdict? No.

- `reconcileKOs` (`deduction-runtime.js:400-412`) queues `/verdict kind ko` for each knocked-out suspect
  with no stored verdict, before `closeJob` is queued, on the same ordered queue.
- `closeJob` will not send `close` while any `ded_pv:` or claim is pending (`:545-549`). After one inline
  retry it reports `offline` and does not close.
- So a KO queued offline reaches `/verdict` first and is stored there, without the server's KO record
  (`/verdict` ko is unchecked, the known §13.8 note). The close's `ko` entry for that suspect is then
  skipped by `!rec['verdicts'].key?(s)`.
- On a reload between the KO and the close, the `ded_pv:` global is either synced, and retried on
  `game_loaded`, or lost along with the browser's KO state itself. In the second case `isNPCKO` is false
  after the reload too, so that is a lost knockout, not a lost verdict.
- The body's `ko` list matters only to a client that skips `/verdict`, which is the forged case F8 meant to
  close.

### F2 corpus check

- Scanned every `scenarios/**/*.json` and `*.json.erb` (dungeon graphs skipped) for `"item":` followed by a
  string, a list or ERB, and took the enclosing object's own `type`. There were 53 hits:
  - 20 `remove_item` and 20 `remove_world_item`, which are allowed.
  - 13 with no `type` in their object, which the `not` cannot match because of `required: ["type","item"]`:
    the ca20 report labels, the ca17 and test_shared_desk send lists, the test_social_deduction_a reward rows,
    the m02 slots, and the test_ops_* needs.
- No Ruby-built `item` key appears in any ERB.
- No shipped scenario can be rejected by the new `not`, and invariant 8 holds for it. No other client or
  server reader takes a string `item` on another action type (`apply-actions.js:385-533`; the
  `deduction_case.rb:467` favour `item` is not an action).

### F3 reclassification

`scenarios/test-tesseract-probes/scenario.json.erb:137-141`: `keyholder` is `npcType: phone` and has no
`currentKnot`. The NPC before it, `tom` (`:116`), has `currentKnot: start`, which the old 1500-character
window read as keyholder's. The new home knot is the default. `keyholder.ink:4` is `=== start ===`, so the
effective knot is the same. The reclassification is right.

### Invariant 6

It still holds. Every new server line is reached only from a deduction case:
- `run_on_earn!` is reached from `earn_cells!`, which returns `[]` unless `deduction_case?` (`:66`).
- close, retry and verdict return `deduction_no_case` first.
- `deduction_when` is private and called only inside those methods.

No bootstrap or `player_state` key is added for a scenario without `social.deduction`. X11
(`validate_social/deduction.rb:2087-2110`) runs only inside the deduction lints (DL8).

### New findings

#### R2-1 minor: EQ5's fallback picks this VM's Node v10
`tools/playtest/se/run-suite.sh:17` falls back to `command -v node`, which here is `/usr/bin/node` v10.19.0.
The build brief says v10 fails the tests. So on the very VM that raised EQ5, the suite still needs
`NODE=` or a `PATH` prefix. A `NODE` that points at a missing path also falls back silently.
**Fix:** after the fallback, check `"$NODE" -e 'process.exit(+process.versions.node.split(".")[0] < 18)'`.
On failure, try `$HOME/.local/node-v22.11.0-linux-x64/bin/node`. Otherwise exit 2 with "Node 18+ needed;
set NODE=". Note that the working tree holds other agents' uncommitted `JOBS` lines in this file, so edit
only line 17.

#### R2-2 minor: the F2 schema `not` is an engine-wide change that is not on the invariant-9 list
`scripts/scenario-schema.json:1176-1183` tightens the `action` definition for every scenario. It is safe:
the corpus check above found no shipped scenario that it rejects. But `PLAN_OWNER_QUEUE.md:24` names only
`check_action_keys` and dialoguelint.
**Fix:** add the action `item` `not` to that queue line, with this corpus check as its proof. At the same
time, add `remove_world_item` to the action `type` enum (`:1187`), the gap the F2 fixer recorded. A
schema-typed list (`triggerOnInteract`, `socialDeductionActions`) using it fails the enum today.

#### R2-3 minor: EQ1's DL warning for an unguarded `onEarn` reader is still not built
R1 asked for a DL warning on an `onEarn` global that ink or a trigger reads to change an outcome-bearing
choice with no closed guard. The engine guard now covers the period after disclosure. A held list that runs
on reopen is in an open case, so the remaining risk is only the client `eventMappings`/`se_intel_<cell>`
side.
**Fix:** either build it as an X-lint in `validate_social/deduction.rb`, or record it in the build log as
not needed now that the server guard exists.

## Count (Round 2)

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor (new) | 3 | R2-1 EQ5 fallback is Node v10, R2-2 F2 schema change not on the invariant-9 list (plus the `remove_world_item` enum gap), R2-3 EQ1 DL warning not built |
| R1 closed | 9 | F2, F3, F4, F6, F8, F9, EQ1 engine guard fixed and tested; F1, F7 accepted and queued |
| R1 still open | 2 | F5 (loose `case_config` unchecked), EQ5 (see R2-1) |
