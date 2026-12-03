# P10-R2 whole-feature review, round 1

Reviewer: Opus 5.5, fresh, read-only. Branch `build/deduction` at `034fbbea8` (working tree: other sessions'
edits to `tools/playtest/se/run-suite.sh` and `tools/playtest/showcase/`, not read). Kind of game: Break Escape's
opt-in deduction board for SAFETYNET: Eldritch Hacker and the new SAFETYNET game; standing rule "fun and
educational, not hard"; the server holds the solution, best effort.

Inputs: `reviews/final_R0_digest.md`, `reviews/P10_BL_RESULTS.md`, `tools/playtest/se/SUITE_RESULTS.md` (P10-Q),
plan §4.10 and §13.8, and the commits since the digest (2d72727dc, dae6dba20, edf2819e3, 68018bf37, c7e0c8724,
5b33ac815, d1f1917ac, 03bdc6272, 3753b8f4f, 171b36d59, 90188ebdb, d6ab1c935; fd1975a6f for the container).

Checks run here (scratch `/data/tmp/scratch/ded-R2/`):
- validator `--no-graph --skip-ink` on fixtures A to D and SC6. DL40: A 2 warnings, SC6 4; B, C and D none.
- dialoguelint on fixtures A to D: "Totals by rule: none" for all four.
- `bin/test-js` on the board model, board, log-filter wording, ops-log viewer and container keyboard tests: 5 of 5 files pass.
- game 875 (A hasty 2), read only. The `deduction` record is closed, disclosed and finished, with 5 of 5 outcomes
  right. Task `a_case_solved` is completed and `a_evening_over` never was. That is the "Score 50, 1/2 tasks".

In flight, not blocking this review: fixture C (its newcomer re-run is still owed, build log `:362`), SC2's live
timing run, the X3 R2 review, and fixture A's R3 (`KA_R1.md`: KA3-1, a test-only major, is open).

---

## 1. Server-held solution and security (T10, EQ1 to EQ19)

I found no client-side route to guilt before disclosure in the code I read:

- `deduction_client_case` (`app/models/break_escape/deduction_case.rb:117-133`) sends each verdict as `value` and
  `kind` only. It sends outcomes only once the case is disclosed or under `reveal: "now"`.
- The new `fadedEarned` (`:127-132`, 03bdc6272) is `earned.select { faded }`, so it names only cells the player
  already holds.
- `deduction_timing` (`:678-683`) keeps every stakes and escalation action away from verdict time under
  `reveal: "end"`, unless the author marks it `at: "verdict"`.
- A `ko` claim at close needs `npc_defeated?` (`:413-419`).
- The deduction routes use the same Pundit check as every other write (`games_controller.rb:2787`; `show?` is
  `update?`, `game_policy.rb:9-11`).

| Id | Sev | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| R1-S1 | minor | `app/models/break_escape/deduction_case.rb:466-499` | `do_deduction_favour!` checks only three things: the favour exists, the case is open, and the player holds the favour's item if one is named. It does not check that the favour's `unlockFact` is earned or that the suspect has been met. So a forged `POST deduction/favour` at the opening earns every cell of that suspect (`earn_cells!(cells, fade_check: false)`). For a guilty suspect it also returns the `onBackfire` effects, which tell the client the suspect is guilty. That is a stronger oracle than the cell claim, which checks the room or the NPC (`deduction_claim_ok?` `:962-980`). It is inside §13.8's best effort, but the fix is three lines. | Before `earn_cells!`, refuse with 422 `not offered` unless `favour['unlockFact']` is blank or in `deduction_earned_cells`, and unless `npc_encountered?(s)`. Add one routes test that forges a favour at the opening. |

## 2. The opt-in contract (§4.10, invariants 1 to 10)

The board changes (2d72727dc to 5b33ac815) stay inside deduction mode:

- `deduction-model.js` and `deduction-view.js` are imported only by the board's deduction branch.
- The new CSS sits under `.ded-root`.
- `notesHow` is a schema key under `social.deduction.strings` only.
- X22 now runs only in a case (`validate_scenario.rb:5610-5614`, d6ab1c935). P10-Q's re-run confirmed it.

Three engine-wide changes still need accounting for:

| Id | Sev | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| R1-O1 | major | `public/break_escape/js/minigames/log-filter/log-filter-minigame.js:1492-1497`; `public/break_escape/js/minigames/ops-log/ops-log-minigame.js:210-216`, `:528-531` | d1f1917ac adds a default cue, "Select the entry that doesn't fit, then press [FLAG ...]", to every log that has an `anomaly` and no `instructionText`. That changes what players see in non-case scenarios: `sis02_energy` (its log-filter has an `anomaly` and no `instructionText`), `test_ops_logs`, `demo_ops_second_step`, `demo_ops_recon` and `demo_ops_passwords`. The change is not on invariant 9's list (plan `:1626-1640`). It had no review round (no review file names d1f1917ac) and no live check in sis02 or the ops demos. P10-Q's corpus diff checks validator output only, so it cannot see the change. The build log flags it for BE0 (`DEDUCTION_BUILD_LOG.md:372`), but the plan says any change off the list "is a defect". | Pick one. **(a)** Keep the plan's rule: drop both defaults, set `instructionText` on the fixture A and C logs, and add an optional `instructionText` key to ops-log (in the schema and `minigame-data-schemas.json`). **(b)** Keep the cue engine-wide: get the user's or BE0's sign-off, add it to invariant 9's list with its proof (the two tests), and screenshot the sis02 HMI log before landing. (a) carries the smaller risk. (b) is fine if the SIS owner agrees that sis02's flag step may be named. |
| R1-O2 | minor | plan `DEDUCTION_IMPLEMENTATION_PLAN.md:1626-1640`; `container-minigame.js:1992-1998` (fd1975a6f); `scripts/scenario-schema.json:1199-1201`, `:6777` (d6ab1c935) | Invariant 9's list misses two engine-wide changes. One is the container slot-click fix, which every mission gets; it was reviewed and shipped (`reviews/container_click_R1.md`). The other is the loosened action-schema types for `facts`, `place` and `route`. The schema change alters no output (the P10-Q corpus diff is clean), but it is still an engine-wide change. | Add both to invariant 9's list with their proofs: for the container, its test and the container_click_R1 review; for the schema, the corpus diff at d6ab1c935. Record container_click_R1's three minors as accepted. |

## 3. Fun and clarity (the blind results)

Do the parts work together? The stakes and the debrief land. All five blind runs understood the stake, every run
that reached the debrief named the lesson, and the four runs that made calls got all of them right. The weak points
are at the two ends:

- **The board**, where players read the marks as calls. Notes mode now addresses this, but it has not been blind-tested.
- **The step after the debrief**, where 2 of 5 runs stopped in the wrong place.

| Id | Sev | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| R1-F1 | major | `public/break_escape/js/minigames/intel-board/deduction-view.js:334` (a bare "Finish"); `scenarios/test_social_deduction_a/scenario.json.erb:176-186`, `:960-963`; `ded_a_handler.ink:214-219` | **The end of the case reads as the end of the mission.** D hasty stopped on the debrief without pressing Finish (BL). A hasty 2 pressed Finish and stopped there: game 875 has `a_case_solved` done and `a_evening_over` not done, so it scored 50 with 5 of 5 calls right. The BL file still says "under investigation"; this is the cause. Nothing after Finish points to the altar. Only a later chat with HaX says to go there (`after_close`, `:218`). A real mission with a step after the case will lose players the same way. | Engine: under the Finish button, show one line chosen by `finishEnds`, which is already in the bootstrap (W2C-7): "Finish ends the mission." or "Finish closes the case file. The mission goes on." Fixture A: add `{ "type": "hint", "title": "The sanctum", "message": "The sanctum is open. End the evening at the altar." }` to `onClose`, which runs at Finish. Update the A hasty 2 row in `P10_BL_RESULTS.md`. |
| R1-F2 | major | `public/break_escape/js/minigames/intel-board/deduction-model.js:304-311`; `test/js/social-deduction-board-model.test.mjs:797-803` | **Notes mode gives fixture D the wrong instruction.** `notesHowLine` tests `act` or `ko` before it tests `final`. D allows `["final","ko"]` with `when: "final"` (`test_social_deduction_d/scenario.json.erb:2393-2397`), and its placed board has `allowSubmit: false` (`:795`). So D's board says "To make a call, act on what you know." In this strict fixture the call is the final call in carriage 5, and the line also steers a careful player toward the KO. The test covers only `['final']` and `['ko','act']`. | Use this order: accuse, then report (B reports under `final`), then `final` (or `when === 'final'`) giving `notesHowFinal`, then act. Count `ko` as act only when `act` is allowed too. Add D's `['final','ko']` case to the test. |
| R1-F3 | minor | `deduction-model.js:208-211`; `deduction-strings.js:73-74` | **The nudge's "how" (count or card).** It does not lean toward guilt. `decidedBy` comes from held cells only (`social-deduction.js:259-262`), and the blind runs gave "counts" to innocent suspects too (D hasty; D careful, for Mensah; A hasty 2, for Delacroix). But it never worked as a direction either: "Nudge read as a direction" was "no" in every run that saw it, because "Check the counts." does not say which count. | Name the count. When `ev.byCount` has a clue, show "Check the counts: <clue label>." When it is `how: 'guiltyCount'`, show "Check how many there are." For a card, show "Check what's on their card against the profiles." All of these come from held information, so nothing leaks. |
| R1-F4 | minor | (process) `P10_BL_RESULTS.md` | Notes mode (edf2819e3 to 5b33ac815) answers the BL finding that recurred most, but it was committed after all five blind runs. Nothing yet shows that players now read the marks as notes. | After R1-F2 is fixed, run one fresh hasty blind run on A or D. Keep the same table columns and add "read marks as notes". |
| R1-F5 | minor | `test_social_deduction_d/scenario.json.erb:845`, `:1002`, `:1399` (the warning); `:466-470` (stop 1's tamper); `deduction-strings.js:125` | **D's stop warning does not pay off for a hasty player.** The warning says "Anything here you haven't picked up or asked about may be gone". In fact each stop fades one named fact (stop 1 fades `d_sato_pass`). A player who skips the optional items loses nothing, and a player who already holds the fact gets only the `emptyText` line. When a fade does land, the default toast says "It may turn up elsewhere", whether or not the fixture has a recovery route for that fact. | Make the warning match what happens: "At each stop they search one carriage. Take what matters first." Give each stop's `deduction_tamper` a `text` that names the carriage and what was lost. If a faded fact has no recovery route, drop "It may turn up elsewhere" with a mission `tamperText`. |
| R1-F6 | minor | `scenarios/test_social_deduction_a/ink/ded_a_handler.ink:172-180` | **The Keyholder narration reads as a nudge.** HaX says: "That's the brass key on the lecture hall feed, and Okafor is slipping it into her pocket. There's only one. Your call." The clue is true and earned, and the line is an accepted best-effort limit (§13.8). But "There's only one" recites the profile rule. The blind tester read it as HaX leaning, so the player never makes the match themselves. The knot also offers two irreversible calls with no confirm step, so DL40 warns twice in the fixture authors are meant to copy. | Cut "There's only one. Your call." and ask "What do you want to do?" instead. Send "Confront" and "Have it taken" through a one-step confirm with "Not yet" first, as fixture C does. That clears DL40 and follows the README rule (`README_scenario_design.md:4665`). |
| R1-F7 | minor | `ded_a_handler.ink:188-193` | The reminder that "marks on the case board are only your notes" shows only when all 5 guests are unnamed. A player who marked 4 guests on the board and accused 1 sees "4 guests have no verdict yet" with no explanation. | Show the notes line whenever `unnamed_count() > 0`. |
| R1-F8 | minor | `test_social_deduction_a/scenario.json.erb:657` | The altar can be reached only after the close (the sanctum opens at `#verdict_close`, `ded_a_handler.ink:202`). By then everyone has a verdict, so the altar confirm "Anyone you haven't named goes free" is always out of date. | "End the evening here?" |
| R1-F9 | minor | `public/break_escape/css/intel-board-deduction.css:141-143`; `deduction-view.js:180-186` | The fix that stops rows from shifting reserves `84px + rows*26px` on every unmarked card whenever a case has more than one profile. In A, where Courier's parts give 5 rows, that is about 214 px of empty space on each of the five cards. It pushes the nudge and verdict lines down and adds scrolling. I did not check this on screen. | Take one screenshot of A's board with 5 suspects. If the gap shows, reserve the space only on the card being marked: set the class on the first `guilty` pick and keep it for the visit. |
| R1-F10 | minor | `test_social_deduction_d/scenario.json.erb` (`scenario_brief`, `deduction.brief`) | D careful understood how marked clues combine with the profiles only at 18/18 (BL). | Add one worked line to D's brief, for example: "Two cult signs make a cultist: a sigil ring and a burner phone, say." |

## 4. The authoring story

The rules are good and well argued (`README_scenario_design.md:4579-4680`). Each lesson gives its reason, and the
lint messages say what to change (I read the DL14, DL38 and DL40 messages in this run). What is missing is the
data: an author could write the ink from the README, but not the `social.deduction` block.

| Id | Sev | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| R1-W1 | major | `README_scenario_design.md:4579-4680` | The README never shows the shape of the case data. These keys appear only as passing mentions, with no shape: the intel fact's `deduction` field (`suspect`, `clue`, `routes: [{ via, id, place, room, closedBy }]`); the `clues` table (`slot`, `label`, `marked`, `count`, `clause`); `solution`; the `stakes` keys (`rigidity`, `disclosure`, `retry`, the outcome lists, `escalation`, per-suspect lists, `at`); `favours` (`unlockFact`, `room`, `item`, `reward`, `onBackfire`); `onEarn`, `onClose`, `solvedTask`, `scoreLine` and `debrief`. The only complete examples are the fixtures' `.erb` files (1,000 to 2,400 lines each) and plan §4.1 and §4.9, which the brief says never to read whole. E11-m2 (an object-valued `submittedVar`) was meant to be documented here too. | Add a section, "The case data, key by key": one table with each key's type, whether it is required, what it means, and its lint. Point to `test/js/fixtures/social_deduction/good/scenario.json` (869 lines, one 4-suspect case) as the minimum to copy, and use its `b_okoro_access` fact as the worked example. |
| R1-W2 | minor | `README_scenario_design.md:4613`, `:4623-4631` | Notes mode and `strings.notesHow` are not in the README; only the schema description mentions them. The nudge's count and card lines are not explained either. "Write a per-suspect warning line in ink if you use it" does not say which global that line reads (`deduction_decidable_<s>`, as `ded_a_marsh.ink:68` does). | Add three sentences: a board opened without the final call shows marks as notes, with a "how" line chosen from `verdicts.allowed` that `strings.notesHow` can override; what the nudge's lines say; and that ink reads the `deduction_decidable_<s>` global. |
| R1-W3 | nit | `README_scenario_design.md:4673` | "an error in a deduction case, a warning elsewhere" has been out of date since d6ab1c935, which made X22 run only in a case. | "an error in a deduction case; not checked elsewhere yet (chat_minigame_demo's vega)". |

## 5. The digest's open or unconfirmed list: does each still matter?

| Id | Still matters? | Why |
|---|---|---|
| KA-R5-1 | no (optional) | Wording only. |
| KB-R2-2, KD-R1-6/7/8, KD-R2 routes, milestone-R2-2, W2C-2-note | yes, low | The plan text is out of step with the fixtures. The plan is the authority, so fold these in before the first real mission's planner reads it. |
| KB-R2-3 | yes | Fixture B's bridge asserts the old opening. 90188ebdb edited the B bridges, but only to add the confirm step (one hunk at `:198`); lines 47, 48 and 54 were not touched. Check on the next T0-B run. |
| KB-F12 | **closed** | dialoguelint on fixture B today: no findings. |
| KD-R2-5 | yes, low | The phone sprite swap on a fade has still not been seen in a browser. |
| E4-m2, E5-m2, lints-F15, EQ19-R1-nit3, skeleton-m2, W2-server-N4, milestone-F5 | no (deferred test or data gaps) | None of them changes play. Keep them deferred. |
| E11-m2 | yes | Fold into R1-W1. |
| lints-F8 | yes | The `connectedRoom` rule is fixed. One browser step is still owed: unlock a door and assert that the trigger fired. It is cheap; do it in the next fixture C run. |
| lints-X21 residual | partly | B is fixed (90188ebdb; no DL40 warning today). A still has 2 warnings (R1-F6). SC6 has 4, on `ref_*` reports with no confirm: fix them or record them as accepted. |
| EQ19-R2-1, EQ19-R2-2 | **closed** | 03bdc6272 adds the server's `fadedEarned`, the runtime keeps the fade, and the test is in (`social-deduction-runtime-events.test.mjs`, "EQ19 R2-1, R2-2"). Checked: no leak (section 1). |
| EQ13-m1, m2 | yes, low | Test gaps around repeated flag rewards. |
| EQ13-m3 | mostly no | For case cells, `reconcileEarned` heals a lost answer at the next sync (`deduction-runtime.js:204-231`). Only facts that are not cells stay unset. |
| container-R1 (3 minors) | no | Accept and record them (R1-O2). |
| W0-AP-3 (P10-OT) | yes, user | A lost strict case that goes offline still says "MISSION COMPLETE", which matters for real missions like D. Still pending in `APPROVAL_LOG.md:11`. |
| build-C-board-mode | yes, user | Still not recorded as either accepted or reverted. |
| build-P10-BL | **closed** | `P10_BL_RESULTS.md` exists. Its "score 50" row is explained by R1-F1. |
| build-C-newcomer | yes | In flight: the fixture C newcomer re-run has no result yet. |
| SC1-m2, SC1-m3, SC5-m9, SC6-N1 to N3, SC2-live | showcases only | None blocks the first mission. SC6-N1 is the one that misleads a player: a send after the landing still reads as delivered. |
| SHOWCASE-engine (`writes_global?` shapes) | yes, before a mission uses `onRead`, tab `onView` or `onMatched` routes | Without it DL30 stays silent and the server has no room to check. The smallest fix is to make DL30 an error on a nil room. |
| SHOWCASE-§11-5 | yes, user | The Eldritch society names are placeholders. |
| EQ11 | no | No repro. |
| EQ12 | no | Engine-wide and optional. |
| EQ14 | no | Affects only the test and bridge API. |
| EQ15 | only if a case uses a log-filter anomaly with neither `account` nor `user` | `isAnomaly` (`log-filter-minigame.js:679-684`) then compares `undefined === undefined`, so every row matches. Pre-existing. A one-line guard (`this._anomaly.account != null &&`) fixes it. |
| EQ18 | yes, low | A lost case shows "THREAT SCAN COMPLETE" (`credits-theme.js:47`). Matters only if the first mission uses that theme. |
| KA3-1 to KA3-7 | yes, in flight | Fixture A R3: one test-only major (KA3-1). |

## Severity table

| Area | Blocker | Major | Minor | Nit |
|---|---|---|---|---|
| Security | 0 | 0 | 1 | 0 |
| Opt-in contract | 0 | 1 | 1 | 0 |
| Fun and clarity | 0 | 2 | 8 | 0 |
| Authoring | 0 | 1 | 1 | 1 |
| **Total** | **0** | **4** | **11** | **1** |

Top three:
1. R1-F1: the end of the case reads as the end of the mission (2 of 5 blind runs).
2. R1-O1: the log-filter and ops-log cue changes non-case scenarios, and it is not on invariant 9's list.
3. R1-F2: notes mode tells strict fixture D to "act".

Verdict: **not clean** (4 majors). The feature is ready for its first real mission once R1-F1, R1-F2, R1-O1 and
R1-W1 are fixed and one more blind run is done (R1-F4). Nothing found here touches the server-held answer key
except the best-effort favour gap (R1-S1), which is worth fixing at the same time.

## What's good

The server really does hold the answer. Outcomes, counts and the reveal stay on the server until disclosure. The
timing rule keeps every cost silent under `reveal: "end"` unless the author marks it `at: "verdict"`. Each later
fix (`fadedEarned`, X22 confined to a case) landed without widening what the browser sees. The opt-in boundary held
through P10-Q: 229 of 232 scenarios were identical, and the other three differences are explained. The blind runs
show the core loop works. Every run understood the stake, every run that made calls made them right, and the
debrief's closing lines ("Counting what was left settled as much as finding it") taught the lesson in the player's
own words. The authoring rules are argued rather than imposed: each one gives its reason, often the blind-playtest
moment that taught it, and the lint messages say what to change.

## Round 1 outcomes (docs)

- **R1-W1 fixed.** `README_scenario_design.md` has a new "The case data, key by key" section: an annotated worked example of a whole `social.deduction` block, built from fixture A trimmed to two suspects. It also shows a top-level `triggers` entry and the intel facts with their `deduction.routes`. It covers `clues`, `profiles`, `solution`, `guiltyCount`, `verdicts` and `finalCall`, `stakes` (including `at`, `escalation`, per-suspect lists, `retry`, `solvedTask`, `scoreLine`, `onClose`), `onEarn`, `favours`, `strings` (including `notesHow`), `nudge` and `debrief`. Proof: the same data, in a scratch scenario under `/data/tmp/scratch/ded-R2docs/good/`, gives 0 errors under `--strict-social --no-graph --skip-ink`. The only warnings are DL8's "one room decides every suspect" (expected for two suspects) and the unused-sheet suggestions.
- **R1-W2 fixed** (notes mode, `notesHow`, the nudge's lines, the `deduction_decidable_<s>` global). **R1-W3 fixed.** **E11-m2 folded in** (an object-valued `submittedVar` is not an ink global; declare it `null` or `false`).
- Also added: a "Which lint catches what" table (DL1 to DL40, one line each) and a "Models to copy" list (the good fixture, fixtures A to D, the showcases).
- **Skipped (not docs):** every R1-S, R1-O, R1-F finding (code, scenarios or plan). R1-O2 (invariant 9's list) is a plan edit, not a README one.
- **Left alone on purpose:** the README line numbers quoted in R1-F6 and R1-W1 have shifted (the new section sits before "Authoring notes").

---

## Round 1 outcomes (engine)

Fixed on `build/deduction` in three commits titled `P10-R2 R1: ...` (engine files only; fixtures A and C and the README were left to their owners).

| Id | Outcome |
|---|---|
| R1-F1 (engine) | Fixed. `buildDebriefModel(..., { finishEnds })` returns `finishLine`; the debrief draws it as `.ded-finish-line` right above Finish. `finishEnds` comes from the runtime's `getState()`. Default text: "Finish ends the mission." / "Finish closes the case file. The mission goes on."; authored per case with `debrief.finishEndsLine` and `debrief.finishGoesOnLine` (in the schema). Unknown (`null`, a reload before the close answer) shows no line. Tests: `social-deduction-board-model.test.mjs` (R1-F1) and `social-deduction-board.test.mjs` (the line sits above Finish). Fixture A's `onClose` hint is still owed (in the report). |
| R1-F2 | Fixed. `notesHowLine` order: accuse, report, final (or `when: 'final'`), act; a bare `ko` falls to the general line. D (`['final','ko']`) now reads "The call comes later, naming everyone at once." Test: a 15-row table of every combination. Live: D's notes board on port 3057 shows that line. |
| R1-O1 | Fixed as (a). The cue is opt-in: log-filter `flagCue: true` (or any `instructionText`), ops-log `flagCue: true` or `instructionText` (new keys, in `minigame-data-schemas.json`). `DEFAULT_FLAG_CUE = false` in both minigames is the one-line flip. sis02_energy, test_ops_logs and the demo_ops logs set neither key, so they render as before d1f1917ac (tests: no flag cue without opt-in; no instruction element in ops-log). Opt-in lines for A and C are owed (in the report). |
| R1-S1 | Fixed. `do_deduction_favour!` refuses 422 `not offered` unless the favour's `unlockFact` is an earned cell or, with no `unlockFact`, the suspect has been met (`npc_encountered?`). Replays and the closed-case refusal still come first. Tests: forged favour at the opening (both suspects; no cells, globals or effects), and `unlockFact` needing the cell earned. Existing favour tests now meet the suspect first. |
| Extra | `deduction_bootstrap_test` expected the case view without `fadedEarned` (03bdc6272); updated. |

Skipped (not in the engine files, or not safe to do blind):
- R1-F3 (nudge names the count): needs a look at `ev.byCount` and changes blind-tested wording; left for the next engine round.
- R1-F4 (a fresh blind run), R1-F5, R1-F6, R1-F7, R1-F8, R1-F10, R1-W1 to R1-W3: fixture, ink, README or process work, not engine.
- R1-F9 (CSS reservation on unmarked cards): needs the screenshot of A's 5-suspect board first.
- R1-O2: plan text, not code.
- EQ15 (`isAnomaly` undefined guard): pre-existing and engine-wide; it would change non-case log-filter behaviour.
- `showcase_deduction_kit` has two logs with an `anomaly` and no cue; not named in the task, so left without the opt-in.

---

## Round 2 (delta)

Reviewer: Opus 5.5, fresh, read-only. Branch `build/deduction` at `e480513b1`. Delta: 887738097 (R1-F1 engine,
R1-F2), 6c043b6f6 (R1-O1), c523e651b (R1-S1), e5da39bcb (R1-W1 to W3, E11-m2). The working tree holds other
sessions' uncommitted edits (fixture A's data and ink, `deduction_case.rb`, the schema); they were read, not judged.
Scratch: `/data/tmp/scratch/ded-R2r2/` (`dump.rb` and `fav.rb` render every case scenario's `.erb` through the
validator's `render_erb_to_json` and print its finish data and favours).

Checks run:
- `bin/test-js`: social-deduction-board-model, social-deduction-board, log-filter-wording, ops-log-viewer,
  social-deduction-runtime, social-deduction-runtime-events, social-apply-actions-deduction: 7 of 7 files pass.
- `bin/rails test` (under the lock): deduction_routes, deduction_bootstrap, deduction_lock, deduction_finish:
  65 runs, 506 assertions, 0 failures, 0 errors.
- Validator `--no-graph --skip-ink` on fixture A (working tree, with `flagCue: true`): 0 errors, "No unknown fields".

### 1. Are the fixes real, and would each test fail on a revert?

| Id | Fixed? | Test fails on revert? |
|---|---|---|
| R1-F1 (engine) | Yes. `finishLineOf` (`deduction-model.js:443-448`) gives the line from `finishEnds`, authored text first; the view draws it right above Finish (`deduction-view.js:334`), reading `runtime.getState().finishEnds` (`:450`), which comes from the bootstrap's `deductionFinishEnds` (`deduction_case.rb:173`, only once disclosed) or the close answer (`deduction-runtime.js:574`). | Yes. The model test expects the two default lines and the authored ones; the board test expects `.ded-finish-line` with Finish as its next sibling. |
| R1-F2 | Yes (`deduction-model.js:304-315`). | Yes. With the old order, row 1 of the 15-row table (`['final','ko']`) gives the act line. |
| R1-O1 | Yes, as option (a). | Yes. log-filter: the `plain` case (anomaly, no opt-in) would get the cue. ops-log: `off` would build the instruction element. |
| R1-S1 | Yes (`deduction_case.rb:487-489`, `:509-514`); the replay and closed-case answers still come first. | Yes. The forged favour at the opening would get 200 with facts and effects; the `unlockFact` test's first 422 would be a 200. |
| R1-W1 to W3, E11-m2 | Yes (README `:4746-4856`; the key list at `:4802` names `finishEndsLine` and `finishGoesOnLine`). | Docs: proven by the scratch scenario the docs round validated. |

### 2. Regressions

**O1: non-case logs render exactly as before d1f1917ac.** Compared the DOM build paths before d1f1917ac, at
d1f1917ac and now, with `DEFAULT_FLAG_CUE = false`:
- log-filter (`log-filter-minigame.js:1499-1500`): before, a cue only with `instructionText`. Now
  `instructionText || (anomaly && flagCue)`, and `flagCue` is false unless the data says so (`:211`). sis02_energy
  has no `instructionText` (0 hits) and no `flagCue`, so no `.lf-status-bar-instruction`, as before.
- ops-log (`ops-log-minigame.js:71`, `:219`): before d1f1917ac there was no instruction element at all (ops-log did not
  read `instructionText`). Now the element is built only when the log is flaggable and has `instructionText` or
  `flagCue: true`. None of the 10 scenarios with an `ops_log_terminal` sets either (test_ops_logs, the three
  demo_ops logs, the other test_ops_*). So no element, and `_renderStatus` skips it (`:536`). The d1f1917ac CSS rule
  styles only that element.
- No bridge, test or script outside the two minigame tests reads the cue text or its classes (grep).
- Result: identical. The three showcases and fixtures that care: fixture C's log-filter already has
  `instructionText` (`test_social_deduction_c/scenario.json.erb:579`), so **C needs no `flagCue` line**. Fixture A's
  `flagCue: true` is in its owner's uncommitted edit. SC5's ops-log (`showcase_deduction_kit/scenario.json.erb:846`)
  now has no cue; its log-filter (`:1252`) keeps its own `instructionText`.

**S1: could the 422 block a legitimate favour?** No, on every fixture and showcase. There are four favours:

| Scenario | Suspect | `unlockFact` | A cell of that suspect? | Earned before the offer shows? |
|---|---|---|---|---|
| A | ded_a_marsh | a_marsh_pass | yes (route trigger `t_a_badge_log`) | yes: the ask reads `se_intel_a_marsh_pass` (`ded_a_marsh.ink:35`) |
| A | ded_a_delacroix | a_delacroix_pass | yes (same trigger) | yes (`ded_a_delacroix.ink:35`) |
| SC3 | sc3_manager | sc3_manager_desk | yes (object `sc3_floor_plan`) | yes (`sc3_manager.ink:26`) |
| SC3 | sc3_developer | sc3_developer_desk | yes (object `sc3_floor_plan`) | yes (same shape) |

`se_intel_<fact>` turns true only after the server's claim answer, and `earned` only grows (a fade writes globals and
leaves `earned` alone, `deduction_case.rb:51-58`), so a later tamper cannot close an offer the ink still shows.
DL14 already errors when `unlockFact` is not a cell of that suspect (`validate_social/deduction.rb:1169-1170`), so the
server's no-`unlockFact` branch (`npc_encountered?`) is unreachable in a valid case. The JS fixtures' favours
(`social_deduction/favour`, `social/deduction-board.json`) run in node only, never against the server.

**F1: the Finish line on every case scenario.** From `deduction_finish_ends?` (`deduction_case.rb:760-765`):

| Scenario | `finishEnds` | Why | Line shown | Right? |
|---|---|---|---|---|
| A | false | `a_case_solved` is not in `a_conclusion` (`a_evening_over`); `a_case_closed` has no music ending | "…The mission goes on." | yes: the altar comes after |
| B | true | `b_case_solved` and `b_case_closed` are the whole conclusion aim | "Finish ends the mission." | yes |
| C | true | `c_extracted` (onClose) in `c_safe_house`; `c_ending` credits | ends | yes |
| D | true | `d_case_closed` in `d_case`; `d_ending` credits | ends | yes |
| SC1 | true | `sc1_case_closed` in `sc1_case`; `sc1_ending` credits | ends | yes (credits roll even if `sc1_read_letter` is open) |
| SC2 | false | conclusion `sc2_night_over` comes from the lantern (`sc2_hax.ink:236`) | goes on | yes |
| SC3 | true | `sc3_case_closed`; `sc3_ending` credits | ends | yes |
| SC4 | true | `sc4_case_closed`; `sc4_ending` credits | ends | yes |
| SC5 | true | `sc5_case_closed`; `sc5_review_sent` credits | ends | yes |
| SC6 | true | `sc6_case_closed` is the whole conclusion aim | ends | yes |

All ten are right. See R2-3 for the shape that would make the line wrong.

### 3. The open minors, re-graded

| Id | When | Why |
|---|---|---|
| R1-F3 (nudge names the count) | before the first real mission | A nudge that never reads as a direction does not do its job under "fun, not hard". It is model-only, from held information, and testable in node. |
| R1-F4 (one fresh blind run) | before the first real mission | Notes mode and the Finish line are both still unproven with a player. Run it once fixture A's `onClose` hint and `flagCue` have landed. |
| R1-F5 (D's stop warning) | backlog | It affects only fixture D. Do it when D is next touched, since authors copy D for fades. |
| R1-F6 (A's Keyholder line, DL40 x2) | before the first real mission | A is the fixture authors copy, and it should not model a lint warning. Ink only. |
| R1-F7 (A's notes reminder) | before the first real mission, with F6 | One condition. The in-flight `close_check` edit (KA3-2) is next to it. |
| R1-F8 (A's altar confirm) | backlog, or with F6 | One string. |
| R1-F9 (CSS reservation) | backlog; one screenshot owed before a mission with 4 or more suspects | Unverified. It is Haiku's job: one screenshot of A's board. |
| R1-F10 (D's brief) | backlog | Fixture only. |
| EQ15 (`isAnomaly` undefined match) | backlog | Pre-existing. Fixture A's anomaly has `user`, normalised to `account` (`log-filter-minigame.js:237`), so no case hits it. The guard changes only logs that are already broken (every row matches), so it is safe to fix whenever. Grep the corpus for an anomaly with neither key first. |
| R1-O2 (invariant 9's list) | **before slice 3 goes to the integrator** | The plan calls an off-list engine-wide change a defect. The list now also needs the new optional `flagCue` (log-filter, ops-log) and ops-log `instructionText` keys from 6c043b6f6, with their proof (the two tests above). |
| Plan folds (KB-R2-2, KD-R1-6/7/8, KD-R2 routes, milestone-R2-2, W2C-2-note) | before the first real mission's planner reads the plan | Unchanged from round 1. |
| KB-R2-3 (B bridge's old opening) | at the next T0-B | Unchanged. |
| lints-F8 (door-unlock trigger in a browser) | at the next fixture C run | Unchanged. |
| SC6 DL40 x4 | backlog (showcase): fix them or record them as accepted | Unchanged. |
| SHOWCASE-engine (DL30 on a nil room) | before a mission uses `onRead`, tab `onView` or `onMatched` routes | Unchanged. |
| W0-AP-3, build-C-board-mode, EQ18, SHOWCASE-§11-5 | user decisions | Unchanged. |

### 4. New findings

| Id | Sev | File:line | Finding | Smallest fix |
|---|---|---|---|---|
| R2-1 | minor (spec deviation) | `public/break_escape/js/systems/apply-actions.js:705-731`; `deduction-runtime.js:452-458` (`grantEntries`), `:460-475` | **No batch toast for withheld cells** (SC1's bridge writer). In a case, every unearned cell is withheld from the bootstrap, so `grant_facts`' `grantFact` calls return `pending` and count 0, and its "Case file" toast never fires. The claim answer then grants each cell through `grant_fact`, one "Noted: <label>" toast each, so a record with four clues shows four toasts. The plan means one: plan `:2052` ("no per-fact toast, then one toast for the batch") and `:4520-4527` (B's HR summary and device list: "the trigger shows the one batch toast … either order holds"). The favour path already does it right (`grantFavourFacts`, `deduction-runtime.js:1043-1056`). | Mirror `grantFavourFacts`. `grant_facts` passes its `place` with the route or cell claim (`{ ...options, batchPlace: action.place }`, so the claim table still reads the options unchanged). `sendClaim` then grants the answer's facts through `grantIntelFact` with no per-fact toast, and shows one `grantNotice(S, n, place)` toast. A `grant_fact` route keeps its single "Noted" toast. Add a node test: a `grant_facts` of 3 withheld cells gives 1 toast. |
| R2-2 | withdrawn (intended) | plan `:527-529`, `:3063-3065`; README `:4611` | **Disclosure at the call under `reveal: "end"`** (SC1's bridge writer). The plan defines "end" as the end of the case: every outcome is disclosed "when the case closes (or the player declines a retry)", and the close writes the `deduction_outcome_<s>` and count globals and answers `reveal` and `finishEnds`. Finish only runs the close-timed effects and the tasks. The debrief opening on the close answer, with the outcome globals already written, is that design. | None. Optional nit: on the README example's `"reveal": "end"` (`:4750`), add the comment `// outcomes held until the case closes, not until Finish`. |
| R2-3 | minor | `app/models/break_escape/deduction_case.rb:760-765` | `finishEnds` is true when any conclusion-aim task is among Finish's tasks, even if that aim has another task Finish does not settle, and with no music ending. In that shape the new line says "Finish ends the mission." and the mission goes on (step 0's ending warning keys on the same value). No current scenario has the shape: SC1 has an open `sc1_read_letter`, but its credits roll on `sc1_ending`. It is a trap for real missions. | Count a conclusion aim only when every one of its tasks is in Finish's task list or already complete. Alternatively, have DL14 warn on a conclusion aim that is partly settled by Finish and has no music ending. Add a model test for the shape. |
| R2-4 | minor | `README_scenario_design.md` (the case section, `:4579-4860`) | Since 6c043b6f6, a log-filter or ops-log that earns cells shows no "flag the odd one out" cue unless it sets `flagCue: true` or `instructionText`. The README does not say so, and the playtests that asked for the cue (A and C) found its absence confusing. | One sentence under "Authoring notes": a case log with an `anomaly` sets `flagCue: true` or its own `instructionText`. Optionally add a DL warning on a cell route whose log has neither. |
| R2-5 | nit | `deduction-runtime.js:1064-1065` | A favour the server refuses with 422 `not offered` shows `S.reachFailed`, a network message. It can happen only when the ink's ask is gated on something other than `se_intel_<unlockFact>`. | Map `error.status === 422` to the console only, or to a "Not now." toast. Say in the README that the ask must read `se_intel_<unlockFact>`. |
| R2-6 | nit | `ops-log-minigame.js:70` | An ops-log `instructionText` has no length cap, unlike `flagActionLabel` (40). A long line can crowd REFRESH in the status bar. | Cap it in the schema (`maxLength` 140), or have a lint warn. |

Owed by agents still working, not blocking this round: fixture A's `onClose` hint (R1-F1's data half) and A's
`flagCue: true` (in the working tree, uncommitted). Fixture C needs no `flagCue` (see O1 above).

### Severity table (round 2)

| Area | Blocker | Major | Minor | Nit | Withdrawn |
|---|---|---|---|---|---|
| Fixes re-checked (F1, F2, O1, S1, W1 to W3) | 0 | 0 | 0 | 0 | — |
| New (R2-1 to R2-6) | 0 | 0 | 3 | 2 | 1 |
| Round 1 minors still open | 0 | 0 | 10 | 0 | — |

Verdict: **clean of blockers and majors.** All four round 1 majors and R1-S1 are fixed, tested and free of
regressions. Under the round rules (round 2, no blocker or major) the loop can stop here, with the open list below.

### Before slice 3 goes to the integrator

1. R1-O2: add to invariant 9's list the container slot-click fix, the loosened action-schema types, and 6c043b6f6's
   new optional `flagCue`/`instructionText` keys, each with its proof.
2. Fixture A: commit the `flagCue: true` line and the `onClose` hint (the owners are working on them), then re-run
   A's validator and bridge.
3. Run `train-check.sh` on the head that carries both.

### Before the first real mission (not slice 3)

R2-1 (one batch toast), R2-3 (the `finishEnds` shape), R2-4 (the README `flagCue` line), R1-F3, R1-F6 and R1-F7,
then the fresh blind run (R1-F4) and the plan folds.

## Pre-mission outcomes

Engine work from round 2's "before the first real mission" list. Tests: each fix has one; deduction Rails 143 runs, 0 failures; the `social-deduction-*`, `social-intel*`, `social-apply-actions*` and `validator-social-*` JS tests are run (see the commits).

| Item | Result |
|---|---|
| R2-1 batch toast | **Fixed.** `grant_facts` makes one batch (`apply-actions.js`). `grantFact` passes it to `claimCell`, and a route claim carries it in its options. `claimJob` (`deduction-runtime.js`) holds it open until the claim settles; the answer's cells are counted into it with no "Noted" toast, and the one "Noted: N clues from <place>" toast shows when the last claim resolves. A lone `grant_fact` route keeps its own toast. Tests: `social-apply-actions-deduction.test.mjs` (3 withheld cells give 1 toast; a held fact plus a cell gives 1), `social-deduction-runtime.test.mjs` (claim holds the batch open, then flushes once). |
| R2-3 `finishEnds` | **Fixed.** `deduction_finish_ends?` is true only when a conclusion aim has a task Finish settles and every other task of that aim is also settled by Finish or already completed/skipped; the music-ending clause is unchanged. Test: `deduction_finish_test.rb` (open second task gives false; the same aim with it complete gives true). |
| R1-F3 nudge | **Fixed (engine).** `nudgeHowLine` in `deduction-strings.js`, used by the board model and the runtime toast: "Check the counts: <clue label>." (a held clue from `byCount`), "Check how many there are." (guilty count), "Check what's on their card against the profiles." (card). Falls back to "Check the counts." when the clue has no label. Held information only. Tests in `social-deduction-board-model.test.mjs`; three existing expectations updated. |
| R1-F6, R1-F7 | **Fixture A (ink), not touched.** Exact text below. |
| Uncalled member | **Already stored, as specified.** Plan :520, :2313, :3059, :1387: at close every suspect with no verdict is stored `clear`/`none` ("Not named"). The server does it (`deduction_case.rb` close, the `store_deduction_verdict!(s, 'clear', 'none')` line; tested at `deduction_routes_test.rb:343-354`). `close()` sending no verdict list is also as specified: only `submitFinal()` sends `verdicts`. So the debrief's "Not named (innocent)" is the stored `clear`/`none`, graded `right_clear`. The one catch for sheets: kind `none` writes no `deduction_verdict_<s>` global (`deduction_case.rb` `unless kind == 'none'`), so ink cannot read it; SC2's wording "stored clear" is right if it says "stored as clear, kind none, shown as Not named, with no verdict global". No code change. |

### Fixture text for the owner of A (R1-F6, R1-F7)

R1-F7, `close_check`: take the notes line out of the `- 5:` branch and show it after the switch:

```
{ unnamed_count():
- 5: You haven't made a call on anyone yet; they'd all walk free.
- 1: One guest has no verdict yet, and would walk free.
- 0: Every guest has a verdict.
- else: {unnamed_count()} guests have no verdict yet, and would walk free.
}
{ unnamed_count() > 0:
    Marks on the case board are only your notes: to name a guest, accuse them to their face.
}
```

R1-F6, `key_seen`: replace "There's only one. Your call." with "What do you want to do?", and send both irreversible choices through a one-step confirm, "Not yet" first (as fixture C does):

```
+ [Confront her now.] -> key_confront_confirm
+ [Have it taken off her at the door tonight.] -> key_seize_confirm

=== key_confront_confirm ===
Face her down? That can't be taken back.
+ [Not yet] -> key_seen
+ [Confront her] 
    ~ a_key_choice = "confront"
    Then go and face her down. I'll be listening. #verdict:accuse:ded_a_okafor
    -> key_after

=== key_seize_confirm ===
Have it taken at the door? That can't be taken back.
+ [Not yet] -> key_seen
+ [Have it taken]
    ~ a_key_choice = "seize"
    Consider it done. She won't leave the building with it. #verdict:act:ded_a_okafor
    -> key_after
```

(Keep the "Leave her be and watch where she goes" choice as it is. The A bridges that pick these choices need the extra confirm step.)

## Pre-mission delta review

Reviewer: fresh, read-only. Branch `build/deduction`. Delta: 6a7feda40 (R2-1 batch toast), 265df5b68 (R1-F3 nudge), d7544a76d (R2-3 `finishEnds`), 6c59647fd (this file's outcomes). Scratch: `/data/tmp/scratch/ded-premission-rv/` (`fin.rb`, `clues.rb` render every case fixture and showcase through the validator's `render_erb_to_json`). `bin/test-js` on `social-apply-actions-deduction`, `social-deduction-runtime`, `social-deduction-board-model`: 3 of 3 pass. Bridges were read, not run.

### Findings

| Id | Sev | Where | Finding | Smallest fix |
|---|---|---|---|---|
| PM-1 | Major | `deduction-strings.js:236-243`; `social-deduction.js:149`, `:172`, `:188-190` | `nudgeHowLine` says "everything it names is a held clue". That holds only for `how: 'count'` (`remaining <= 0`, every copy held). A `pigeonhole` entry (`:149`) names a clue whose copies are still unfound, so the player may hold none of it. A `markedForced` entry (`:172`) names `firstForcedClue`, an unfound marked clue. Both say which trait this suspect must have, so the toast leans to guilt ("Check the counts: sigil ring." on the A, D and verdicts fixtures, where the clue is marked). The label itself is public (`deduction.clues` ships, plan :321, :1785), so T10 is not breached: the leak is the pairing of a suspect with a trait the player has not earned. | In `nudgeHowLine`, pick only `t.how === 'count'` entries whose clue is not `marked`; otherwise return `S.nudgeHowCount`. Add a board-model test for a pigeonhole decision (expects "Check the counts."). |
| PM-2 | Minor | `apply-actions.js:722-736`; `deduction-runtime.js:481-484`, `:236-238` | The batch toast waits for every open claim. A claim that settles (refused, 422, 5xx, network error) is fine: `sendClaim` catches, `finally` closes it. A claim whose request never answers keeps the batch open for ever, and `ApiClient.post` has no timeout (the serial queue stalls too, as before). The new part: the sync-granted count toast, which used to show at once, now waits on the round trips. A reload mid-claim drops the batch, and the replay (`savedEntries`, `deduction-runtime.js:528-531`, options `{}`) toasts each cell alone as "Noted: <label>". | After `batch.closed = true`, add a timer (about 6 s) that sets `batch.limit = true`; `flush()` then ignores `open`; and a late `add()` after `shown` falls back to the per-cell "Noted" toast. |
| PM-3 | Minor | `deduction_case.rb:766-769` | `finishEnds` needs every task of the aim settled, but the engine ignores optional tasks unless all are optional (`game.rb:7788-7795`). A conclusion aim with an open optional task reads "does not end". No fixture is hurt: SC1 has `sc1_read_letter` optional and is saved by the music clause (`sc1_ending`). | `ids = tasks.reject { |t| t['optional'] == true }` when any task is required, as `check_aim_completion` does. Add a test with an optional open task. |
| PM-4 | Minor | `deduction-strings.js:74` and the fixtures' clue labels | The label is dropped into a sentence as is. "Check the counts: In the Archive." (A, D: capitalised labels) and "Check the counts: sigil ring." (a thing, not a count) read oddly. | Lowercase the first letter of the label in `nudgeHowLine`, or reword the line to "Check the counts for <clue label>." |
| PM-5 | Minor | `social-apply-actions-deduction.test.mjs` | No test for a refused claim, a failed claim or a never-settling claim. A refused claim does not count in N (read: `sendClaim` returns before `grantEntries`, so `add` is never called), but nothing pins it. | One test: refused answer leaves N unchanged and flushes; one: rejected request flushes. |
| PM-6 | Info | `apply-actions.js:730` | The toast text is built inline, not with `grantNotice` (`deduction-strings.js:246`), so a scenario's `strings.grantMany` is ignored here but honoured by the favour path. Not new. | Pass the strings table into the batch, or leave. |

### Answers to the four checks

1. **Batch toast.** Text is plain UK English: "Noted: 4 clues from <place>" (singular "1 clue"), title "Case file", 4 s; the place is `action.place` verbatim, left out when blank. A refused claim is not counted in N. Settling claims flush the batch (PM-2 for the one that never settles). Non-case scenarios (invariant 6) are unchanged: with no `deductionRuntime` no claim is made, the batch is closed and flushed in the same tick, and the toast, order (count, then ready), title, text and duration match the old code. The lone `grant_fact` still toasts "Noted: <label>". Existing tests at `social-apply-actions-deduction.test.mjs:190`, `:218`, `:237`, `:347` and `api-client-unlock-fact.test.mjs:63` cover those paths and pass.
2. **Nudge.** Label used: `deduction.clues[<clue>].label`, public before disclosure, so T10 holds. It can name a clue the player does not hold and lean to guilt (PM-1). The guilty-count line ("Check how many there are.") and the card line ("Check what's on their card against the profiles.") name nothing and are fine.
3. **R2-3, Finish line on all 10** (`deduction_finish_ends?`, `deduction_case.rb:761`). Result is the same as before the change on every fixture, so no Finish line changed:

| Fixture | finishEnds now | Why | Line right? |
|---|---|---|---|
| showcase_deduction_board (SC1) | true | music clause (`sc1_ending`); the aim has an optional open task (PM-3) | yes |
| showcase_deduction_verdicts (SC2) | false | the conclusion task (`sc2_night_over`) is not in Finish | yes |
| showcase_deduction_favours (SC3) | true | solved and closed tasks both Finish-settled | yes |
| showcase_deduction_tamper (SC4) | true | same | yes |
| showcase_deduction_kit (SC5) | true | same | yes |
| showcase_deduction_channels (SC6) | true | `sc6_case_closed` is the only task | yes |
| test_social_deduction_a | false | `a_evening_over` not in Finish; `finishGoesOnLine` set | yes |
| test_social_deduction_b | true | solved and closed both Finish-settled | yes |
| test_social_deduction_c | true | solved and `c_extracted` both Finish-settled | yes |
| test_social_deduction_d | true | solved and closed both Finish-settled | yes |

4. **Bridges.** See the list below.

### Severity table

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | PM-1 |
| Minor | 4 | PM-2, PM-3, PM-4, PM-5 |
| Info | 1 | PM-6 |

### Bridge steps that will now fail

New nudge text (card line now ends "against the profiles."; a count line now ends ": <clue label>." on every fixture, as each clue has a label):
- `tools/playtest/se/bridge-deduction-a.jsonl:51` (two exact card lines: Venn, Ishikawa)
- `tools/playtest/se/bridge-deduction-a.jsonl:77` (exact card line for Marsh; exact count lines for Delacroix and Okafor)
- `tools/playtest/se/bridge-deduction-b.jsonl:69` (`/Check the counts\./` for Haddad and Morgan)
- `tools/playtest/se/bridge-deduction-b.jsonl:120` (`nh`, `nm`: `/Check the counts\./`)
- `tools/playtest/se/bridge-deduction-b.jsonl:149` (`/Check what.s on their card\./`: now "card against")
- `tools/playtest/se/bridge-deduction-d-end.jsonl:128`, `:129`, `:130`, `:131`, `:132` (anchored `card\.` or `counts\.` alternatives)
- `tools/playtest/showcase/bridge-sc1-board.jsonl:123` (`/Check the counts\./` on the board), `:126` (anchored Thorne toast)

Per-cell "Noted" toasts for cells that a `grant_facts` now batches (one "Noted: N clues from <place>" instead):
- `tools/playtest/se/bridge-deduction-b.jsonl:120` (the `__noted` checks on Haddad, Morgan, Lindqvist and Okoro cells that come from `t_b_hr_summary` and `t_b_device_list`; ink `#grant_fact` cells are unaffected), `:168` (device-list cells)
- `tools/playtest/se/bridge-deduction-b.jsonl:169` and `:174` do not fail but go vacuous (the device count is 0 both times, so `===` is trivially true)
- `tools/playtest/showcase/bridge-sc1-board.jsonl:59` (Lark slip: expects a "Noted" toast with the label), `:92` (keypad log: Lark, Kestrel labels), `:117` (garden photo: Kestrel, Lark), `:136` (Thorne, "buys the business cheaply")

Already in the batch form, so they pass (SC6, being fixed): `tools/playtest/showcase/bridge-sc6.jsonl:75`, `:119`; `bridge-sc6-quick.jsonl:75`; `bridge-sc6-overlap.jsonl:75`; `bridge-sc6-noreferral.jsonl:75`; `bridge-sc6-uncalled.jsonl:75`; `bridge-sc6-reload.jsonl:75`; and `bridge-sc4-recover.jsonl:16` (`Noted: 4 clues from the draft in the vestry shredder`).

No other `tools/playtest/se/` or `showcase/` step asserts "Noted" or the old nudge text. The non-case SE bridges (`bridge-1b.jsonl:118`, `bridge-2.jsonl:9`, `:10`, `:29`) mention "Case file" as the board, not the toast, and are unaffected.

### Pre-mission delta outcomes

- PM-1 fixed: `nudgeHowLine` names only a `how: 'count'` clue that is not `marked`; a pigeonhole or markedForced entry, or a marked clue, gets the generic "Check the counts." Tests: unit cases for marked and pigeonhole/markedForced entries, plus a sweep of every fixture and every held set that no nudge line names a marked clue label (`social-deduction-board-model.test.mjs`).
- PM-2 fixed: the grant_facts batch has a 6 s flush limit; a claim that answers after it toasts on its own ("Noted: <label>"). Test with mock timers in `social-apply-actions-deduction.test.mjs`.
- PM-3 fixed: `deduction_finish_ends?` ignores optional tasks unless every task is optional, as `check_aim_completion` does; test in `deduction_finish_test.rb`.
- PM-4 fixed: the line reads "Check the counts for <clue label>."
- PM-5 fixed: tests for a refused claim and an errored claim in a batch (`social-deduction-runtime.test.mjs`): both flush with nothing added.
- PM-6 left as is.
- Bridges: `deduction-b` 75/75, `deduction-d-end` 76/76, `sc1-board` 59/59 (port 3044). They match the batch toast by text ("Noted: N clues from <place>") and held facts, and the nudge by pattern. The vacuous B5 device-count steps now count the batch toast. SC1 Thorne's nudge is "Check how many there are." (a guilty-count decision). One d-end run failed on a missing Sato nudge under load 36 and passed on rerun (not reproduced).

## Pre-mission round 2 (Opus delta)

Reviewer: fresh, read-only (Opus). Delta: 72bbdf457 (PM-1 to PM-5 fixes, bridges), read beside fixture C's 361d45ae9 (`pigeonholeUnfound`, `byCountLine(…, held)`). Scratch: `/data/tmp/scratch/ded-PMr2/` (`dump.rb` renders the 10 case scenarios; `probe.mjs` builds the public board model for every held set, with the server's skeleton and no `solution`; `fin2.rb` runs `deduction_finish_ends?` on an unsaved `Game` per fixture).

Runs: `bin/test-js` on `social-apply-actions-deduction` (40/40), `social-deduction-runtime` (53/53), `social-deduction-board-model` (24/24); `deduction_finish_test.rb` 11 runs, 0 failures; `bin/rubocop` on both Ruby files, no offences. Bridges were read, not re-run.

### 1. PM-1: can anything name a marked clue or an owner before disclosure?

- **Nudge (board and runtime toast).** Both go through `nudgeHowLine` (`deduction-model.js:210`, `deduction-runtime.js:1096`). The filter (`deduction-strings.js:242`) keeps only `how: 'count'` entries on an unmarked clue. A `count` entry is pushed only when `remaining[c] <= 0` (`social-deduction.js:152-155`), so every copy is held on other cards. Probe over all 10 fixtures with `nudge` forced on (every subset for the 12-cell cases, 30,019 sets for A and D): 0 lines name a marked label, and 0 named clues are short of a held full count or held on the nudged suspect's own card.
- **Board elimination lines.** Before disclosure the board shows only the counts and "what is left" lines (`deduction-model.js:135-168`), built from held cells and the public skeleton. They are not in the delta and name no owner the counts don't already imply.
- **C's `pigeonholeUnfound`.** It is used only in `byCountLine`, and that is called only from `buildDebriefModel` (`deduction-model.js:557`). The view opens the debrief only when `cv.disclosed === true` (`deduction-view.js:389`), and the server sends `reveal` only once the case is disclosed (`deduction_case.rb:146`). It cannot show before close. The string sits beside `nudgeHowCountClue` in the same table and does not conflict with it. `held === false` is worked out from the reveal-merged cells and the current held set, so a cell found after the verdict reads as plain `pigeonhole`, which is correct.
- **Debrief before close.** It is gated as above.
- **New: the line's form now tells the direction (PM2-1).** A named line ("Check the counts for X.") comes only from a counted-out unmarked clue, which in most fixtures means a clear call. The bare "Check the counts." is now left for pigeonhole and markedForced decisions, which are guilty calls. Probe tallies (form, then true status):
  - B, SC3, SC4, SC5, SC6: named means clear and bare means guilty, every time (B: 1,256 named, all clear; 488 bare, all guilty).
  - A: named means clear every time; bare is mixed.
  - Only C and D mix both forms.

  Nothing unearned leaks, because the status follows from held cells. But the second line now says which way to call, which the old pigeonhole naming also did, more bluntly. This is better than before PM-1 but still a tell.

### 2. PM-2: the 6 s flush

- **Double toast.** None for the same cell. After the limit, `flush()` shows N for what has settled and sets `shown`. A claim that answers later goes through `add()` (via `grantEntries`, then `apply-actions.js:297`) and toasts on its own as "Noted" with its label, plus its own ready toast. It was never counted in N. That makes two toasts for one action, which is the intended trade-off and acceptable. A late cell with no label is granted silently (`add()` skips the toast); every fixture cell has a label.
- **Timer.** The timer is never stored or cleared (`apply-actions.js:754`). On a reload the page's timers die with it, so it never fires. The replay (`savedEntries`, options `{}`) toasts each cell on its own, as before. If the runtime is uninstalled in-page, the callback only calls `flush()`, which is a no-op once shown, or one late toast. It is harmless. The timer is set only when a claim is still open, so a non-case scenario (invariant 6) never creates one.
- **Bridge risk (PM2-6).** Bridge steps that pin an exact batch count (B :168 `dev`, B :169/:174 `__dev2 === 1`, SC1 :92 `3 clues … ===1`) will split into "N-1 clues" plus a lone "Noted" if the serial claim queue takes more than 6 s under load. This fits the one d-end load failure recorded above.

### 3. PM-3: `deduction_finish_ends?` against `game.rb`

`deduction_case.rb:767-769` now matches `check_aim_completion` (`game.rb:7791-7796`): optional tasks are dropped when any task is required, and all are kept when every task is optional. There is one harmless difference: a conclusion aim whose required tasks are already complete, where Finish settles only an optional task, reads false. That aim has already completed, so false is right. The test (`deduction_finish_test.rb:299-311`) fails on a revert: with `bonus` kept, `ids.all?(&settled)` is false. There is no test for an all-optional conclusion aim (info).

Finish line on all 10 (`fin2.rb`, no verdicts, nothing completed): SC1 true (now through the aim as well as the music clause), SC2 false, SC3 true, SC4 true, SC5 true, SC6 true, A false, B true, C true, D true. The values are the same as before, so no Finish line changed.

### 4. Bridges: honest?

- **B :69, :120 (nudge), d-end :128-133, SC1 :123/:126.** The regexes now accept the old bare form or the new named form (`counts( for [^.]+)?\.`). That is not weaker than before, but it does not pin PM-1's choice either (PM2-7). SC1 Thorne's "Check how many there are." is correct: it is a guilty-count decision, and `nudgeHowLine` checks `guiltyCount` first (`deduction-strings.js:241`).
- **B :120.** The Haddad/Morgan "Noted" per-cell checks became `__held()` checks. The cells are still proven held, but the HR summary's batch toast ("Noted: 2 clues from the HR summary in the cabinet") is now asserted nowhere in B, and the step's comment still says "were each noted" (PM2-4).
- **B :168, :169, :174 (B5).** These are honest and no longer vacuous. :169 records `__dev2` and fails unless it is exactly 1. :174 needs the count unchanged and `__dev2 === 1`. A second or third open of the list cannot re-toast, because `t_b_device_list` is `once: true` and the cells are flip-only. :168 also pins the badge-log batch ("4 clues") and the three device cells held. Before this change, :169 and :174 compared 0 to 0.
- **SC1 :59, :92, :117, :136.** Each per-cell label toast became the exact batch text plus the held global. These are honest replacements.

### 5. Other

- The sweep test (`social-deduction-board-model.test.mjs:333-347`) runs only on the JSON fixture `A`, because `B` has no marked clue and is skipped. It uses only the 19 prefix held sets. The outcome line "every fixture and every held set" overstates it (PM2-3). The probe above fills the gap for this review, but the test would not catch a regression in the real scenarios.
- PM-4 is only partly fixed (PM2-2). "for" helps with noun labels, but the real labels are mostly predicate phrases or capitalised: "Check the counts for had the study code." (SC1), "… for went in outside their role." (B), "… for signed out the crypt key." (SC4), "… for In the Archive." (A, D).

### Findings

| Id | Sev | Where | Finding | Smallest fix |
|---|---|---|---|---|
| PM2-1 | Minor (design call) | `deduction-strings.js:237-244` | Named vs bare count line now tracks clear vs guilty (exactly so in B, SC3-SC6; named means clear in A). Earned information only, but the nudge's second line tells the direction. | Pick one: always the bare "Check the counts." for a count decision; or for a guilty pigeonhole decision name the counted-out *held* clue of that slot when there is one, so both directions can be named. Orchestrator's call. |
| PM2-2 | Minor | `deduction-strings.js:74`; clue labels in all 10 fixtures | PM-4 is only partly fixed: predicate labels and capitalised labels read badly after "for". | Quote the label (`Check the counts for "<clue label>".`), or use the clue's `clause` where set. |
| PM2-3 | Minor | `social-deduction-board-model.test.mjs:333-347`; outcomes line above | The sweep covers one JSON fixture and its prefix sets, not every fixture and every held set. | Run it on the rendered case scenarios (as `probe.mjs` does), or reword the outcome. |
| PM2-4 | Minor | `bridge-deduction-b.jsonl:120` | The HR summary batch toast is no longer asserted anywhere in B, and the step's comment is stale. | Add `/^Noted: 2 clues from the HR summary in the cabinet$/` with count === 1, and fix the comment. |
| PM2-5 | Info | `apply-actions.js:754` | The flush timer is never cleared. It is harmless (a no-op after shown; dies on reload). | Leave. |
| PM2-6 | Info | B :168/:169/:174, SC1 :92 | Exact batch counts can split under load once claims take over 6 s. | Note in the suite's flake list; raise the limit only if it recurs. |
| PM2-7 | Info | B :69, :120; d-end :128-133 | The nudge regexes accept either form, so the PM-1 choice is not pinned in a live run. | Pin the exact line once PM2-1 is decided. |

### Severity table (pre-mission round 2)

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 4 | PM2-1, PM2-2, PM2-3, PM2-4 |
| Info | 3 | PM2-5, PM2-6, PM2-7 |

PM-1, PM-2, PM-3 and PM-5 are confirmed fixed. PM-4 is partly fixed and carried as PM2-2. PM-6 was left by choice.

**Verdict: clean of blockers and majors. Under the round rules the pre-mission loop closes here.** The four minors go on the open list. PM2-1 needs the orchestrator's design call before the first real mission's blind run.

### Pre-mission round 2 outcomes

- **PM2-1 fixed.** `nudgeHowLine` (`deduction-strings.js`) returns "Check the counts." for every `how: 'count'`; no clue is ever named. A comment says it was removed on purpose. `nudgeHowCountClue` is deleted. Callers are unchanged (the `clues` argument is now unused).
- **PM2-2** goes away with PM2-1 (no label after "for").
- **PM2-3 fixed.** `social-deduction-board-model.test.mjs` now sweeps the JSON fixtures plus `fixtures/social/deduction-cases.json` (the 10 rendered case and showcase scenarios, from `render_erb_to_json`) over every subset up to 14 cells, else every prefix plus 3000 seeded sets. It asserts one nudge text per how across guilty and clear suspects, and no clue label in any line. It also checks that both guilty and clear count decisions occur.
- **PM2-4 fixed, with a correction.** B's step at :120 asserts the HR summary is noted exactly once. In the live run the Haddad and Morgan cells settled after the 6 s flush, so the toasts were per-cell ("Noted: Haddad: no grievance", "Noted: Morgan: no grievance") and no batch toast appeared. The check accepts the batch toast or exactly one per-cell toast each. The comment is fixed.
- **PM2-7**: the d-end and B nudge regexes now pin the exact "Check the counts." text.

## Backlog outcomes (R1backlog)

Built and tested in the worktree, not yet committed (a landing gate holds `app/`, `lib/`, `public/`, `test/`, `scripts/`, `config/`, `bin/`). Scenario and bridge edits ride with them.

- **R1-F5 done.** D's three stop warnings read "At each stop the cult searches one carriage. Take what matters first. Wait for the stop?". Each `deduction_tamper` has a `text` naming its carriage and what went. Every faded fact in D has a recovery route (conductor, shred, backup), so "It may turn up elsewhere" stays true and no `tamperText` was needed. Bridge `bridge-deduction-d.jsonl:78,107` pins the new warning. Test: `test/js/deduction-fixture-backlog-r1.test.mjs` (fails 3 of 3 on the old fixture).
- **R1-F8 done.** A's altar confirm is "End the evening here?". Same test file.
- **R1-F10 done, with a correction.** The review's example said "Two cult signs"; D's Devotee needs `markedAtLeast: 3`, so the brief says "Three cult signs make a cultist: a sigil ring, a burner SIM and a promotion, say." Same test file.
- **EQ15 done, and it was not hypothetical.** The review said no case hits it because `user` is normalised to `account`; that happens only for synthetic VPN logs (`log-filter-minigame.js:237`). A, C and the kit showcase give explicit `logEntries` with a `user`-keyed anomaly, so `isAnomaly` compared `undefined === undefined` and marked every row. Fix: an anomaly with no `account` is matched by `_isAnomalyEntry` (user plus IP); an `account`-keyed anomaly takes the old path unchanged. Grep of every shipped `anomaly`: the only account-less ones with explicit entries are A, C and the kit (all case scenarios); sis01 is synthetic, sis02 has `account`, the rest are ops-log `rowId`. So non-case behaviour is unchanged. Test: `test/js/log-filter-anomaly-highlight.test.mjs` (2 fail without the fix, 2 pin the account-keyed shapes). Add it to invariant 9's list of engine edits.
- **PM-2 / PM2 info.** PM-2 was fixed in the pre-mission round. PM2-5 (timer never cleared, harmless), PM2-6 (exact batch counts may split under load; flake note only) and PM2-7 (fixed in PM2 outcomes) need no work. Dropped.

## Slice 4 reviews: P10-OT and backlog

Read-only review, 3 Dec. `docs/agents/DEDUCTION_BUILD_BRIEF.md` (scratch `/data/tmp/scratch/ded-OTrv/`) was not at that path, so I worked from the commits, the P10-OT row, plan section 5.4 and AP-3. Tests ran with Node 22; a revert check restored each file byte-for-byte afterwards.

### A. 17349586d, P10-OT (AP-3)

| ID | Severity | Finding | Outcome |
|---|---|---|---|
| OT-1 | Minor | Every 4xx except 408 and 429 is treated as a refusal. That includes 401 and 419, and Rails answers a stale CSRF token with 422. A session or token expiry therefore gives a permanent "MISSION ENDED" with no retry, although the server never judged the result. Within the owner's choice, but 401, 419 and 422 are probably transient. | Open: owner call (optionally treat 401/419/422 as offline) |
| OT-2 | Minor | The background retry stops on a refusal (`conclude-mission.js` attempt: `if (result.refused) { stop(); ... }`) but is silent. A refusal after the offline credits leaves the row on "PENDING SYNC" with no notice, and no test covers it. The new test does not call `queueConcludeRetry`. | Open |
| OT-3 | Minor | `playEntry` routing (`scenario-music-events.js:343-348`: refused to `refusedEndingOptions`, no `queueConcludeRetry`) is read, not tested. `phone-ring-suspend` only stubs the export. | Open |
| OT-4 | Minor | The plan row says "OFFLINE_TITLE only; nothing else changes", and AP-3 approves one string. The commit adds `REFUSED_TITLE`, `REFUSED_NOTE`, `refusedEndingOptions`, `postConclude` and `concludeWithRetry` branches, and a `scenario-music-events.js` branch (the owner's later choice). The plan, section 5.4 and APPROVAL_LOG still describe the one-string scope. | Open: update the docs |
| OT-5 | Info | A 200 with `success:false` and `missing` (the server's "not yet") is unchanged. The controller returns that as 200, so the 4xx path cannot be hit by it. | Verified |

Checks:
- **4xx and offline split:** correct. 4xx (not 408/429) gives `{refused}` with one request and no retry. Network errors, 5xx, 408, 429 and a non-JSON 200 are `failed`, and after retries give `offline:true` (3 attempts verified).
- **No COMPLETE or SUCCESS:** none on either path. The offline strings are "RESULT NOT YET RECORDED", "// WILL SYNC", "PENDING SYNC" and the note. The refused strings are "MISSION ENDED", "The server did not accept this result." and "NOT RECORDED". The refused credits drop the scenario's own credits entirely.
- **Success path:** unchanged. The pinned deepEqual `{concluded:true, missing:[], score:80, offline:false}` passes.
- **Retry stops on refusal:** yes, by code reading (OT-2 and OT-3 on test coverage).
- **Tests naming `conclude-mission.js`:** all 6 pass (86 tests, 0 fail): `ending-credits-audio`, `gate-engine-minors`, `vm-weave-engine`, `phone-ring-suspend`, `conclude-offline-title`, `credits-score-line`.
- **Revert check:** with the pre-commit `conclude-mission.js`, `conclude-offline-title.test.mjs` gives 2 pass and 4 fail, so it bites.

### B. 2761c1f9d, P10-R2 backlog

| ID | Severity | Finding | Outcome |
|---|---|---|---|
| BL-1 | Minor | A's `closeRoute` string (`test_social_deduction_a/scenario.json.erb:940`) still says "Anyone you haven't named stays free". A's `onMissedGuilty` is `reveal_hostiles`, so a missed cultist waits at the ritual. It is the same claim F8 removed from the altar, and it is softer, since the cultist is literally free. No test pins it. | Open: reword or accept |
| BL-2 | Minor | The F10 brief example (ring, SIM, promotion) is exactly de Vries's three marked clues, so the brief names the Devotee's clue set. It is true on every route, because the clues are fixed per suspect. It says "say", but it is a mild spoiler. | Open: design call |
| BL-3 | Minor | EQ15 also changes an anomaly keyed only by `status` and `sourceIp` over explicit entries. The old code marked every row (undefined equals undefined); the new path marks none. No shipped scenario has one, and the test covers only the all-absent case. | Open (accept) |
| BL-4 | Info | History: 9c7776772 restored the F5/F8/F10/EQ15 paths after a Doom DB-A commit reverted them. The current tree has them, and the tests pass on the current tree. | Verified |

Checks:
- **Truth (F5):** `deduction_tamper` shows `text` only when a fact actually fades, meaning it is neither held nor faded. If the fact was already gained (any route) it shows `emptyText`. Each "may turn up elsewhere" is true, because every fact has a second route (conductor; `t_d_shred`; the carriage 4 kiosk). The carriage and object names match the scenario (rack in car 1, coat hooks in car 2, seat 3B in car 3). The stop warnings exist for stops 1 to 3 only, and stop 4 has no tamper, so "at each stop" is right where it is shown. A's "End the evening here?" is true.
- **Validator `--strict-social --no-graph`:** A gives 0 errors, 5 warnings (DL8 etc.), D gives 0 errors, 1 warning, both exit 0.
- **EQ15 scope:** only an anomaly with no `account` (after normalization) over explicit `logEntries` takes the new path. The scenarios with a log-filter `anomaly` and `logEntries` are `test_social_deduction_a`, `test_social_deduction_c` and `showcase_deduction_kit` (all user-keyed, cases or showcase) and `sis02_energy` (has `account`, unchanged). `sis01_healthcare` is user-keyed with no `logEntries`, so it uses the synthetic log, which normalizes `user` to `account`. `demo_ops_*` and `test_ops_logs` are ops-log `rowId` anomalies. No non-case scenario is affected.
- **Tests fail without the changes:** `log-filter-anomaly-highlight` gives 2 pass and 2 fail on the old minigame. The 7 tests in `deduction-fixture-backlog-r1` and `log-filter-anomaly-highlight` all pass now. The F5, F8 and F10 tests read scenario text, so they fail by construction on the old strings.
- **D bridge pins:** `bridge-deduction-d.jsonl:78` (d_door2) and `:107` (d_door3) both check "Take what matters first" and "Wait for the stop?", which match the new text. The d_door1 pin was not changed and is not at those lines.

**Verdict:** both builds pass. 0 blockers and 0 majors; 8 minors (OT-1 to OT-4, BL-1 to BL-3, plus the OT-2 and OT-3 coverage gaps counted within them) and 2 info.

### Slice 4 minors: outcomes (3 Dec)

| ID | Outcome |
|---|---|
| OT-1 | Fixed. `postConclude` (`conclude-mission.js`) answers `{stale}` for 401, 419 and a 422 whose body is `invalid_authenticity_token` (the shape `application_controller.rb:17` returns). `postConcludeFresh` refreshes the token (`refreshCsrfToken`: meta tag again, else the current page fetched and its meta read; the app has no token endpoint) and retries once. A stale answer that persists is `failed`, so offline handling, never MISSION ENDED. A real refusal (the 403 Not authorized from `user_not_authorized`, or a 422 with any other body) is still `refused`, with no refresh. Used by `concludeWithRetry` and the background retry. |
| OT-2 | Tests added in `conclude-offline-title.test.mjs`: stale then success (422, 401, 419), stale that persists then offline, real refusal then MISSION ENDED, background retry stops on a refusal quietly, background retry keeps going on a stale token. |
| OT-3 | New `conclude-refused-routing.test.mjs` pins `scenario-music-events.js` routing: refused opens the refused options, closes the ringer, no background retry; offline opens the offline options and queues the retry. `ending-check.test.mjs` row 28 was already failing since 17349586d (it counted two ringer-closing branches; the refused branch makes three): updated to three. |
| OT-4 | Plan P10-OT row and AP-3 text now describe the two titles. |
| BL-1 | A's `closeRoute` no longer says "stays free" (the sentence is removed); pinned in `deduction-fixture-backlog-r1.test.mjs`. |
| BL-2 | D's brief now says "Any three cult signs make a cultist, whichever three they are." The test pins it and that the old example is gone. The D bridge pins did not quote the example. |
| BL-3 | No scenario uses a `status` and `sourceIp` only anomaly (`sis02_energy` has an account). Restored: an anomaly with no account and no user but a status or sourceIp marks the rows with that status on that IP; only an account-less anomaly naming a user takes the EQ15 path. Test added in `log-filter-anomaly-highlight.test.mjs`. |

## Popover review (3 Dec)

Commit `074104850`, "Deduction board: the profile picker opens as an anchored popover (no reserved space; F9)". Reviewed read-only; both board test files pass. Live on a keyless server (port 3067) through the bridge, at 1366x768 and 390x844. Method: for every suspect, at the top and at the bottom of the scroll area, mark guilty, pick every profile, mark clear, tick a reason, then Esc; after each step compare every card's content-relative top and height, the board's `scrollHeight` and `scrollTop`, and whether the popover sits inside the visible area, is clipped, or overflows sideways.

**Measured.** Zero layout shift, zero `scrollTop` change, zero `scrollHeight` change, no clipped or sideways-overflowing popover, in: fixture A (both widths, with six cell clues granted so the clear reasons have content), B (both), C (both), D call board (both), D notes board (1366 only), showcase_deduction_board (both), showcase_deduction_verdicts (both). Not run: showcase channels, favours, kit, tamper, and D notes at 390. The popover flips up when it does not fit below and the cap keeps it inside the area. On a phone it is 298 px wide in a 326 px card (it spans the verdict row, inside the card padding, not the full card).

| ID | Sev | Finding |
|---|---|---|
| PV-1 | Medium | Esc does not close the clear-reasons popover on the first press when a reason checkbox has focus (which is where focus lands). `social-overlay.js:118` blurs a focused `input` and stops the event first (`stopImmediatePropagation`), so the popover's own capture handler (`deduction-view.js:192`) never runs. Live on A: mark clear, Esc gives popover still open, focus on `BODY`; a second Esc closes it and focus returns to the mark. The profile picker is fine (radios are not text fields). The unit test uses no overlay, so it cannot see this. Fix: register the popover as a scene layer (`scene.pushLayer`, as retry and the final confirm do) so the overlay closes it before the blur rule. |
| PV-2 | Medium | Scroll keeping applies to every view. `render()` restores `scrollTop` after any `showView`, so board to debrief keeps the board's offset. Live on A: board scrolled to 3000 (clamped 2022 of 2644), `showView('debrief')` leaves the debrief at 392 of 392, its top section scrolled off. Going back to the board lands at 392, not where the player was. Retry is short so it clamps to 0. Fix: restore only when the view is unchanged (a re-render of the same board), reset to 0 on a view change. |
| PV-3 | Low | The clear-reasons popover can open upward over the card's own clues. Live on A (Marsh, bottom row at 1366x768, two reasons): it covers "What they want" and "What they carry", the evidence the player ticks from. Usable, since each checkbox label restates its clue, and it fits (about 146 px). Opened downward it covers the nudge and verdict lines instead. |
| PV-4 | Low | Accessibility. Good: the popover is `role=group` with `aria-label`, focus moves in on a pick or click and returns to the chosen mark on Esc, every control is a native button or checkbox, Space or Enter on the chosen mark toggles it, arrow keys change the mark without stealing focus, and the live line announces the choice. Gaps: no focus trap and no close on focus-out (Tab from the last control goes to the next card with the popover still open over it; only Esc or a pointer outside closes it); when flipped up the DOM and reading order (marks, then popover) is the reverse of the visual order; nothing tells a screen reader the popover opened beyond the focus move (`aria-expanded` is not valid on `role=radio`). None blocks. |
| PV-5 | Info | Label fix. Checked every deduction scenario's verdict noun against its profile labels: only `showcase_deduction_board` (Poisoner/Poisoner) and fixture C (Sleeper/Sleeper) collide, so those lose the brackets; B (ENTROPY agent/Insider), A and D (Cultist/Keyholder, Courier), `eh_lodge` (Cultist/Sworn, Scribe) and the rest keep them. The confirm, final panel and debrief all use `sameWord` (case-insensitive, trimmed). The model test pins only Insider; Poisoner/Sleeper are not pinned directly. `truthGuilty` ("matched the Poisoner profile") still repeats the word by design. |
| PV-6 | Info | Would the tests fail on a revert? Yes for: the reserved slot returning (no `.ded-extra` before a mark, no `ded-extra-reserved` or `--ded-parts-rows` in the CSS, `position: absolute` on `.ded-popover`), the popover's place in the DOM and its role and label, focus in, Esc, click outside, click on the chosen mark, and the bracket label (Insider vs Refer to HR). Not pinned (jsdom has no layout, or no assertion): scroll keeping, flip and height cap, pointerdown outside, Esc with a checkbox focused (PV-1), the clear-reasons popover's own open and close (the test only checks the fieldset exists). |

**Verdict:** no blockers. Two mediums (PV-1, PV-2) worth a small follow-up; the no-layout-shift goal is met on everything run.
