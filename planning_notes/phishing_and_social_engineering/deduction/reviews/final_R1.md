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
