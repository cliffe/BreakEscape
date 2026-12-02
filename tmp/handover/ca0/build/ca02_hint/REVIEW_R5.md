# ca02_hint plan review, round 5 (final, delta)

Delta: `git diff 21dfc5c60 bb3341966 -- tmp/handover/ca0/build/ca02_hint/PLAN.md`. Previous findings: REVIEW_R4.md (2 Majors, 6 minors). Review only: nothing built, no DB access, no server started.

Counts: **Blocker 0, Major 0, minor 4.**

Both R4 Majors are fixed. The opt-in cost rule is sound against the code, the truth table matches the engine in all nine rows, and the ca11 fallback now drives the sort.

## Checks made against the code

**M1, the opt-in rule.**
- `genuineFeedback` already computes `pts` before the branch (`triage-scoring.js:549`), and `FULL_VERDICT_POINTS` (`:158`) is in the same module, so `fullMarks: pts >= FULL_VERDICT_POINTS` adds no import. Both test files already copy `triage-scoring.js` and `debrief-view.js` (`social-genuine-feedback.test.mjs:27,37`; `social-debrief-report-scored-less.test.mjs:26,36`). No copy list changes. Confirmed.
- Both callers skip an empty cost: `inbox-triage-minigame.js:2059` (`if (text.cost && !later)`) and `debrief-view.js:385` (`if (text.cost)`). `out.cost` starts as `''` (`triage-scoring.js:615`). Confirmed.
- Without the key, `costedReports === reported`, so the output is byte-for-byte as today. `pick` reads only string keys (`:609`), so a boolean in `genuineCopy` can never be picked up as a line. Confirmed.
- Schema: `genuineCopy` is closed (`scenario-schema.json:3792`, `additionalProperties: false`), so the key must be added there, as the plan says. No Ruby, Python or other JS reads `genuineCopy` (grep outside `scenarios/` and `planning_notes/`: only the two engine modules, the debrief, one batch6 test and two ops fixtures). Confirmed.
- How ca08 scores Report on the slip after slice B: there is no item override and no `kindPoints` (`scoring` is `{ criticalPenalty: 10 }`, scenario:177), so awareness real Report is 60 (`triage-scoring.js:88`) and `fullMarks` is true. The maintenance notice keeps `verdictPoints.report: 30` (scenario:407), so `fullMarks` is false. Delete on either is 30, which is not full marks. Matches the table.

**Truth table.** I traced each row through `genuineFeedback` (`:549-556`) and the new cost block. Trust and Verify at 60 go to `trusted`/`checked`, never to `flagged`. All nine rows give the line the plan states. Each final string is true for every learner who sees it: `costReport` shows only when the notice was reported (rows 2 and 3), `costBoth` only when the notice was reported and the slip deleted (row 5), and `costBin` only when at least one of the two items it names was deleted. Rows 4 and 5 covered only by the unit test (`renderDebrief` on the real `debrief-view.js`) is acceptable: the rule is pure and the debrief draws exactly what `genuineFeedbackText` returns.

**Proofs.** In `slipdebrief` (row 1), `.aw-genuine` is always built: `text.trusted` (the notice) is set, and the slip is in `flagged`, so `text.items` has one entry (`debrief-view.js:364-383`). Only the `.aw-genuine-cost` element is missing, and the plan expects that. Stopping on `.aw-genuine` is sound, because the section, its items and any cost line are built in one call. `maintdebrief` and `bothdebrief` do get a cost element. The existing `defendrun` reports all six, which is row 3, so `SAY` still shows and its stop test still works with the retargeted `TARGET` (`ca08-wiring-proof.mjs:84-111`). `ca11-wiring-proof.mjs d` is self-contained (`:141-197`): it presses `.tri-start` and clicks `.tri-verdict[data-verdict=…]` for every item (`:30-39`). Delete on the forward is 30, below full marks (`_isRight`, minigame:1170-1174), so it is a wrong lock and the carry runs.

**Copy.** The ca08 attack brief (:175), the new `costReport` and `costBoth`, the slip `whyFine` and both `_note`s are accurate, plain UK English and free of AI tells. The planner's attack Q2 change is right: `e8_locked_files` (scenario:359-385) is a shared-drive ransom note with nothing to do with Ayaan's account, and it must be reported, so the R4 wording would have pushed it the wrong way. ca15's "online services" fits `e15_free_transfer` (the upload site), and it does not push either real item (`e15_fileshare_notice`, `e15_it_tool_reply`) towards Report. The defend twin claim holds: `e8b_password_expiry` and `e8b_client_docs` both have `verdictPoints.report: 30` (defend scenario:227-229, 336-338), so "on an everyday item" stays true at :119 (and in the episode brief at :414).

**Carried citations.** These are still right on this tree: minigame:1085-1093 (only the phish branch has `reportLine`), 1122-1124, 2011, 1181-1183, 2036-2063; `episode-runner-minigame.js:1629`; `debrief-view.js:85`, 157-162, 354-390; `triage-scoring.js:548-556`, 605-674.

**Ports and sprite.** The exclusions at PLAN.md:356 cover every port on the list: 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187, 3447, 3456, 3458 and 3459. The plan does not set `BE_SPRITE` (PLAN.md:367-371), and `new-game.rb:91-97` backs its description of the default and of the `restore-sprite.sh` no-op.

## minor

1. **The ca08 defend Q2 sentence is untrue for one of Hana's real items (PLAN.md:180, 187, 502).** "Messages that have nothing to do with her account are still ordinary work" relies on the claim (PLAN.md:187) that neither real item concerns her account. `e8b_password_expiry` ("Your password expires in 14 days", defend scenario:210-235) is about her account. It is genuine, and Report on it scores 30. The sentence implies that messages about her account are suspect, which pushes the learner towards the one answer the set marks down. (I proposed this wording in R4 minor 6; it was wrong.) Fix: use the attack wording for the defend file too: "Hana clicked, so a message that seems to come from her account may not be hers. Not everything here is part of the attack, so judge each message on its own." Then replace the second half of PLAN.md:187 with: "Both inboxes hold a real item that touches the account (Ayaan's maintenance notice mentions signing in again; Hana's password-expiry reminder), so neither sentence says which messages are safe; each says only that not everything is the attack."
2. **The maintenance Delete score is misstated (PLAN.md:84).** "`e8_maintenance` (Report scores 30, Delete 0)": no override covers Delete, so awareness gives a real Delete 30 (`triage-scoring.js:88`). Nothing in the logic or tests depends on it, since 30 is still below full marks. Fix: "Report scores 30, Delete 30 (the awareness default)".
3. **Slice B's tests depend on a slice A file, but slice B may land first (PLAN.md:147, 526).** The `reportCostOnlyWhenMarkedDown: "yes"` schema case is placed in `validator-social-triage-verdict-hints.test.mjs`, which slice A creates. The fragment and scenario parity test, which already compares set-level `genuineCopy`, `brief` and every message's truth (`social-awareness-fragment-erb-parity.test.mjs:165-194`, E8 registered at :51), is not in slice B's focused list. Fix: put the schema case in `test/js/validator-social-schema.test.mjs`. Add `test/js/social-awareness-fragment-erb-parity.test.mjs` to slice B's `bin/test-js` line; it does automatically the job of the hand-run JSON comparison at PLAN.md:167 (keep the generator check).
4. **The ca11 fallback's pass test does not check that the verdicts landed (PLAN.md:381).** `cInbox` swallows a failed click (`.catch(() => {})`, `ca11-wiring-proof.mjs:39`) and records `answered` for each item (`:40`). The pass test reads only `sixItems` and the NPC steps, and those could pass on a sort whose clicks missed. Fix: add "and every `d1-inbox` `plan` row has `answered` equal to its `verdict` (lower-cased)".

## R4 findings, status

| R4 | Status | Evidence |
|---|---|---|
| M1 ca08 cost strings | Fixed | The opt-in rule (PLAN.md:68, 82-101) means row 1 shows no cost line, and every remaining line names only what the learner did (table :109-125, checked above). A third variant (`maintdebrief`) has been added. |
| M2 ca11 fallback | Fixed | Part `d` alone, self-contained, drives `.tri-start` and `.tri-verdict` (PLAN.md:381). The pass test is tightened in minor 4. |
| 1 brief over-claims | Fixed | "routine item, such as a maintenance notice" (PLAN.md:71). |
| 2 whyFine terms and length | Fixed | DPO and ICO are spelled out; four sentences (PLAN.md:78). |
| 3 slipdebrief exit | Fixed | Stops on `.aw-genuine` (PLAN.md:409). |
| 4 hand-run setup | Fixed | No `BE_SPRITE`, `mkdir -p`, restore-sprite described as a no-op, `ss` check (PLAN.md:356-371). |
| 5 timing output | Fixed | `time -a -o $PROOF/test-js-timing.txt` (PLAN.md:324-334). |
| 6 optional sentences | Fixed except the ca08 defend sentence | See minor 1. |

Verdict: settled (minors only).
