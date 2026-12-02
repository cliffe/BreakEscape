# ca02_hint build review, round 2

Branch `feat/ca02-inbox-hint-layer` at bee069960. Read: BUILD_REVIEW_R1.md, `git diff 1e4782608..bee069960`, the "Update 2 Dec" section of BUILD_HANDOVER.md, `q2_optional_sentences.patch`, and a re-scan of `git diff main...HEAD`. Read-only apart from this file. Ran `node --test` on three files: `triage-hint-layer` 24/24, `social-debrief-report-scored-less` 4/4, `social-triage-page-states` 9/9. `git apply --check` on the patch: clean.

Counts: **0 Blocker, 1 Major, 5 Minor** (1 Major and 2 Minors carried from R1; 3 new Minors).

## R1 findings

**M1 resolved.** The ca08 (both), ca15 (both) and ca16 (both) sentences are gone from all six ERBs and from the fragments (e8/defend.json both briefs, e15, e16). A grep for the four sentences across `scenarios/` and the awareness fragments finds nothing. The ca11 (both) and ca17 sentences are still on the branch. Every triage brief in the nine ERBs matches its fragment. The patch is the exact reverse of the fix commit for those nine files: its +/- lines are identical to `git diff bee069960 1e4782608 -- scenarios planning_notes`, and it applies cleanly to HEAD. ca08's slice B rewording stays, as it should. Two loose ends are under Minor (n1).

**M2 resolved, apart from the live half.** `social-debrief-report-scored-less.test.mjs:97` renders the debrief through `renderDebrief` for rows 1-5 plus a no-key control. The control makes the row 1 assertion meaningful: without `reportCostOnlyWhenMarkedDown` the same answers give `COST-REPORT`, so a broken filter fails row 1. "Marked down" comes from `truth.verdictPoints` (`triage-scoring.js:558`), as it does in the game, so this is not testing the answers' `score` fields. The live `bothdebrief` (row 3) run is still not done; it is folded into M3 below.

**M3 still open** (the handover leaves it for the next agent). Carried forward as R2's only Major.

**m1 resolved.** The fake object at `social-triage-page-states.test.mjs:144` now has `_cancelHintTimer` and `_stopCallbacks`, so the `clearKindTimers()` assertion no longer depends on where a throw lands.

**m2 resolved, and the test is meaningful.** `triage-hint-layer.test.mjs:311` checks the auto-selected message with no click for [wrong, right] → hidden, [right, wrong] → shown with `pending: false`, and a restored not-full-marks choice card last → shown. Insertion order is the only thing that separates the first two cases, so a `_lastTone` that ignored order would fail one of them.

**m3 resolved.** `triage-hint-layer.test.mjs:332` checks that `_restart` empties `hintShownFor` and `answers` and that the first message after the restart is hidden with a fresh timer. Removing either reset in `_loadSet` (`inbox-triage-minigame.js:196-197`) fails it.

**m4 resolved, no regression found.** The early return at `inbox-triage-minigame.js:233-234` skips the timer only while `verdictHintShown` is already true for the message. I checked whether that can leave a message without its lines:
- The carry depends only on `this.answers` (the last-inserted answer). Answers change only through `_lockAnswer` (lines 1009, 1070, 1078). All three lock the message on screen (`_onOpen` closes the sheet when another message opens), and that message is then answered and needs no timer. So the carry cannot go away while an unanswered message stays open without a timer.
- Restart and set change go through `_loadSet`, which clears `answers` and `hintShownFor`. The next `_onOpen` sees no carry and starts a timer (pinned by the m3 test).
- Reload: `_restoreProgress` fills `answers`, calls `_showStep('sort')`, then `reader.select`, so `_startHintTimer` sees the restored carry and `step === 'sort'`.
- End mode forces `afterWrong` false (`triage-kinds.js` `hintPolicy`), so the carry is never true there and the timer always runs.
- The early return does not add the id to `hintShownFor`. If the carry later goes away and the message is opened again, it gets a fresh pause, which is the right behaviour.
The `pending: false` assertion in the reload test fails if the early return is removed.

**m5 resolved.** Both comments (`inbox-triage-minigame.js:520-522`, `:605-606`) now say what the layer does.

## Major

**M3 (carried from R1). The final gates have still not run on HEAD.**
Nothing has run on bee069960 apart from the three unit files above. Still to do: the full `bin/test-js`, `ca08-wiring-proof.mjs` play, rest, defend and bothdebrief (R1 M2's live half), defendrun with the new `TARGET`, e8-full, the ca17 defend brief shot, the proof grep, `tools/check_mapping_index_drift.rb main` and train-check. Under "merge the tested commit", no hash goes to AC0 until these pass on the final HEAD.
Fix: as in R1 M3. Do m8 first (see below), so the ca08 reruns record card tones and points this time. Record the hash the suite ran on in BUILD_HANDOVER.md.

## Minor

**n1 (new). Q2's record is inconsistent, and the patch does not cover ca19.**
BUILD_HANDOVER.md:19 says "Q2: not ca08/15/16/19", which reads like an owner's no. The fix-round note at BUILD_HANDOVER.md:57 says "Q2 pending owner". If :19 records a no, the patch is moot. If the question is still open, a yes would cover five sentences (PLAN.md:179-183), but the patch restores only four: ca19 (PLAN.md:183, attack :100, defend :86 and the e19 fragment) was never written, so `git apply` would leave it out without any error.
Fix: ask AC0 which is true and correct one of the two lines. In the :57 note, add that a yes to ca19 needs new edits to both ca19 ERBs and the e19 fragment, plus the parity test and the ca19 routes, because the patch does not include it.

**n2 (new). Schema and validator disagree on `verdictHints.afterMs`.**
`scripts/scenario-schema.json:3780` allows any integer from 0 to 120000. `scripts/validate_social/triage.rb` (`verdict_hint_checks`) rejects 1-2999, and `hintPolicy` clamps those values up to 3000 at runtime. The schema description already says "3000 to 120000 ... 0 turns the pause off". This causes no harm today because nothing sets it, but an editor using the schema would accept a value that the validator then rejects.
Fix: make the schema say `"afterMs": {"anyOf": [{"const": 0}, {"type": "integer", "minimum": 3000, "maximum": 120000}]}`, and add a case to `validator-social-schema.test.mjs`.

**n3 (new, housekeeping). Uncommitted generated graphs in the worktree.**
`scenarios/ca08_after_the_click{,_defend}`, `ca15_shadow_it{,_defend}` and `ca16_insider_risk{,_defend}` each have modified `dungeon_graph.html`/`.md` (12 files, +176/-76), left by the fix round's validator runs. They reflect main's content drift (for example, ca15's description and "Story aims 2"), not this branch's brief edits, and the same drift shows in the main checkout for other ca missions. They are out of scope.
Fix: do not stage them with this branch. Move them aside, or restore them with `git checkout --` only after confirming they belong to no one's work. Leave regenerating main's graphs to AC0.

**m7 (carried). `genuineFeedbackText` unit rows 6-9, the no-key rows and the "yes" case.**
Agree it can stay open. The new debrief test covers the delete path (row 4 → `COST-BIN`) and the no-key control, and runtime checks `=== true`, so `"yes"` is ignored by construction. Add the cases whenever the file is next touched.

**m8 (carried, do before M3). The slice B proof reads the wrong state path.**
`tools/playtest/ca0_proofs/ca08-wiring-proof.mjs:157` still reads `window.__test.getState?.()?.triage`, which returned nothing. Left as it is, the M3 reruns would again lack per-item tone and points (PLAN.md:409, 413-414). It stays Minor because it is a gap in the proof, not a defect in the game, but it should be fixed before M3's ca08 runs, not after.
Fix: read `window.MinigameFramework.currentMinigame.getTestState().triage` before Finish.

## Open minors from R1, judged

- **m6** (the "What made it safe:" lead on the slip debrief): agree it stays open. It is a content note for Q4, not a build defect.
- **m7**: agree it stays open (above).
- **m8**: stays Minor, but sequence it before M3 (above).
- **m9** (79619c387 fixes main's e2-full): agree it stays open. It is a message for AC0, not a change.

## Re-scan of `git diff main...HEAD`

Nothing new beyond n2. The CSS `[hidden]` rule, `hintPolicy`/`verdictHintShown`/`defaultHintSchedule`, the validator checks and the slice B scoring change (`fullMarks` on flagged entries, the `anyBin ? costBin : ''` fallback) match the plan. The default path with no skin is still `always`, so main's renders are unchanged outside the awareness overlay. No eventMappings, globals, ink or voiced lines are in the diff.
