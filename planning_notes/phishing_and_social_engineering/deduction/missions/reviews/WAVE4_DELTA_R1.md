# WAVE4_DELTA_R1: delta review of the lodge wave 4 commits and the board-default change

3 Dec 2026, `build/deduction`. Scope: 267c12394, 06b662759, db3acfaf9, 1b60f31bb, 7a0df69b5, 9391c4d52 (+ the deduction-model.js hunk of 9c0b33950), 260157ff1, 2c605a0be.

## Verdicts

| Commit | Verdict |
|---|---|
| 267c12394 dialogue | PASS, 1 nit (D-2) |
| 06b662759 favour line | PASS with comment (D-1) |
| db3acfaf9 lodge data | PASS (D-3, D-4 informational) |
| 1b60f31bb docs | PASS |
| 7a0df69b5 .gitignore | PASS |
| 9391c4d52 + 9c0b33950 hunk | PASS, 1 minor open (E-1), 1 info (E-2) |
| 260157ff1 credits line | PASS |
| 2c605a0be showcases to summary | PASS (E-2 covers the knock-on) |

## Findings

- **D-1 (nit) 06b662759.** "Every favour you do the circle's people buys them company below" is true only for a favour that backfires (eh_end_a, eh_end_b; the "More robes step out" hint). The line is honest about the trade and names no culprit, which is right for the fair-play rule. "Careful whom you oblige" then the trade reads as the handler's voice. No change.
- **D-2 (nit) 267c12394.** Voices hold: Kwame, Wrona (marked English, now thrice), Quayle ("end of the night" matches the barman's "vote of thanks card, hers"), Menon's "on call" now agrees with Wrona's, Oduya's buyer ("may come by") no longer promises an undelivered visit. The handler's "So they'll start tidying up after themselves" opens with "So" on the non-wrong branch; the wrong-name branch has its own line, so no repeat. Raffle barks are five distinct voices and match the drum prize (signed first edition). Credits and close strings now say "Any of the circle you haven't named will be standing in it", which is accurate. Ink json recompiled and committed with each ink.
- **D-3 (info) db3acfaf9.** `leash` and `maxHP` are valid hostile keys (schema 5742/5761). All five suspects got both. maxAttempts 3 on the two PIN phones is read by minigame-starters (default 5). puzzle_graph_unlocks targets (lodge_undercroft, lodge_office, lodge_vestry, lodge_sea_steps) all exist as rooms. Robe text matches the ring text ("a star sinking under three wavy lines") and the Tidemarked/Sworn sign. `door_sign` changed to "Vestry. Enrolled members only." with no test or doc left quoting the old text outside the plan notes.
- **D-4 (info) db3acfaf9.** maxHP 100 is stated explicitly rather than inherited; if the combat default later changes the lodge will not follow. Intentional per the commit.
- **E-1 (minor, OPEN) 9391c4d52.** `scripts/validate_social/deduction.rb` DL1 (line ~388) still errors "deduction has no 'nudge'" when the key is absent, and `nudge` is in the required list, while the schema and engine now say absent means summary. The absent-nudge default is therefore unreachable in any validated scenario (only the unit test exercises it). Either relax DL1 or drop "Absent means summary" from the schema wording. Not fixed: the validator file is under edit by another agent.
- **E-2 (info) effects on other missions.** Scenarios with social.deduction (12): eh_lodge (false, grid), showcase_deduction_board (summary, grid), the four tests A, B, C, D (pinned `countsView: "list"`; nudge true/true/false/true unchanged), and the six that leave countsView absent: showcase_deduction_kit, tamper, verdicts, channels, showcase_doom_bar_case (all now nudge summary) and showcase_deduction_favours (nudge false). Those six change from the sentence view to the grid counts (names whose clue is hidden are no longer spelled out); the five also change from the per-card nudge to the summary line. That is the intended 1(c) outcome. No scenario has an absent nudge, so the nudge default changes nothing today. No test pins the showcase counts view (only sc6-referral-list-ink.test.mjs touches a showcase, unaffected). The debrief fix in 9c0b33950 is behaviour-neutral for other missions except suppressing a false "matched X, not Y" line.
- **C-1 (info) 260157ff1.** `withCaseClosedLine` applies to any scenario with `social.deduction`, so the test_social and showcase missions also get the line, before the teaser and before the score line, idempotent, input not mutated. Both stub tests were updated. Fine.
- **T-1 (minor, FIXED) the two reported JS failures.** Both are stale tests against committed code, not caused by uncommitted work (game.js and state.js have no uncommitted changes; they failed identically on a clean `git archive HEAD` export and in the live tree).
  - `social-engine-batch13.test.mjs` item 5: 1895c47f6 (respawn checkpoint, committed) changed the spawn line to `const resumeAt = checkpoint ? null : resumeSpawnFor(...)` with an `if (checkpoint)` branch first; the test searched for the old text.
  - `ending-check-stale-guard.test.mjs` bridge blockingUi: 2c40abd4c (blind check 4, committed) made the mg branch `(endingCheckOverlayUi() || gameConfirmOverlayUi())`; the regex expected the old form.
  Fixed in d444893a8 (tests only); both pass.
- **V-1 (process).** The eh_lodge validator showed 19 to 20 "ink fails to compile" errors mid-review: "Could not write to output file", caused by /data filling up, not by the commits. After space was freed: eh_lodge 0 errors, 72 warnings; showcase_deduction_favours, board, channels, doom_bar_case and test_social_deduction_a also 0 errors.

## Tests run (live tree)

social-deduction-board-model, credits-score-line, conclude-refused-routing, phone-ring-suspend, lodge-tide-sim, validator-social-deduction, social-engine-batch13, ending-check-stale-guard: all pass.
