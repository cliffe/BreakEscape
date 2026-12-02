# ca02_hint build review, round 1

Branch `feat/ca02-inbox-hint-layer` at 523299183, against the settled plan (PLAN.md, 80c1a7ad4), `git diff main...HEAD`, BUILD_HANDOVER.md (all four sections) and the proof outputs. Read-only review; three unit files run (`social-triage-page-states` 9/9, `triage-hint-layer` 23/23, `social-genuine-feedback` 17/17).

Counts: **0 Blocker, 3 Major, 9 Minor.**

## Summary

The slice A engine code does what the plan says. Policy resolution, the timer lifecycle (start guards, gen check, cancel on open/lock/`_showStep`/`cleanup`/`_loadSet`), in-place reveal, `aria-label`/`aria-describedby`, the `_isRight` rule for choice cards, end-mode suppression and the voicemail-only default all match sections 2 and 4. `always` mode is guarded by a real snapshot from b10b2b50c. Reload persistence holds by construction (`_restoreProgress` re-inserts in saved order, `cleanAnswerList` keeps array order) and is proven live by s4r2. No new state is persisted or synced: the layer reads `this.answers`, and the only saved data is the existing `defendProgress`. No leak across episodes or sets: every overlay instance starts clean, and `_loadSet` cancels the timer and resets `hintShownFor`. Slice B's scoring rule matches the plan's code block and is inert without the key. Slice C copy is plain UK English with none of the banned terms, and no spoken lines were added.

The open items are provenance and gates. ca19's Q2 sentence is missing, with no reason recorded. The planned debrief unit test was never written. The final suite and the remaining slice B and C proofs were not run on HEAD.

## Major

**M1. Q2 sentences: ca19 missing, owner's answer not recorded on the branch.**
PLAN.md:179-183 lists five optional sentences (ca08 attack, ca08 defend, ca15, ca16, ca19). The first handover section says "Q2: not ca08/15/16/19" (BUILD_HANDOVER.md:19). The third agent then added ca08 (f1f0c4936), ca15 and ca16 (eaa04fe75) but not ca19 (`scenarios/ca19_malware_and_updates/scenario.json.erb:100`, `..._defend` sort brief, no e19 fragment edit), and gave no reason. I found no record of the owner's Q2 answer in this worktree. Either learner copy went into ca08/ca15/ca16 without a yes, or ca19 was dropped by mistake. The plan's fairness audit lists `e19_ransom_note` as a message at risk without its Report line (PLAN.md:469).
Fix: add the owner's Q2 answer, with its source, to BUILD_HANDOVER.md. If ca19 was approved, append "A message telling you about an incident is one to report to security, not only to answer." to both ca19 sort briefs and the e19 fragment, then run the validator, the parity test and the ca19 routes. If any of ca08/ca15/ca16 was not approved, revert that sentence in the scenario and the fragment.

**M2. The planned slice B debrief test is missing, and row 3 has no live proof.**
PLAN.md:145 requires a new test in `test/js/social-debrief-report-scored-less.test.mjs` ("ca08 shape: the debrief cost line follows the marked-down report"): render the debrief for rows 1-5, check that row 1 has no `.aw-genuine-cost` and the right `li[data-genuine-id]`, rows 2-3 show `costReport`, row 4 `costBin`, row 5 `costBoth`, and row 2 keeps the "scored more" sentence. The file is unchanged on the branch, and the handover does not record this as a departure. The `genuineFeedbackText` unit cases do not reach `debrief-view.js`, which has to skip an empty `cost` (`buildGenuine`), and that skip is what the slice's main case depends on. Live `bothdebrief` (row 3) was killed mid-run (BUILD_HANDOVER.md, fourth section, item 4).
Fix: write the test as planned. Run `ca08-wiring-proof.mjs` for play, rest, defend and bothdebrief on a fresh ca08 game (the `runsliceb.sh` chain).

**M3. Final gates not run on HEAD.**
The only full `bin/test-js` "after" run was at 7166a6b2f, while files were being edited. Since then come 6eac33c49, all of slice B, slice C, and the main merge cbed22470. Also not run: `ca08-wiring-proof.mjs defendrun` with the new `TARGET` (PLAN.md:417), the `e8-full` bridge (PLAN.md:417), the ca17 defend brief screenshot (fourth section, item 5), the proof grep on the merged tree (PLAN.md:398-405) and `tools/playtest/train-check.sh`. Under the "merge the tested commit" rule, no hash can go to AC0 yet.
Fix: on the final HEAD, run `MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8` (expect only `m01-decode-task` to fail), defendrun, e8-full, the ca17 brief shot (drive the shared desk first, as adbd0119c does), the proof grep, `tools/check_mapping_index_drift.rb main` and train-check. Record the hash the suite ran on.

## Minor

**m1. The cleanup-order "fix" (6eac33c49) is fragile in the test, though real cleanup is fine.**
`test/js/social-triage-page-states.test.mjs:144` calls `InboxTriageMinigame.prototype.cleanup.call({ _closeSheet() {}, reader: null })` inside a try/catch. Putting `_cancelHintTimer()` first threw a TypeError before `clearKindTimers()` ran, which is why the test failed. After the reorder, `clearKindTimers()` runs and the throw moves to `this._cancelHintTimer` (then `_stopCallbacks`), where the catch swallows it. The live overlay was never affected, because the real instance has every method and `_cancelHintTimer` tolerates an unset `_hintTimer`. The test still passes (9/9), but the next method added before `clearKindTimers()` will break it the same way.
Fix: give the fake `_cancelHintTimer() {}` and `_stopCallbacks() {}`, or call `cleanup` on a real `open()`ed overlay with an alarm surface rendered. Optionally, add a line to `triage-hint-layer.test.mjs:352` checking that `cleanup()` with a pending hint timer still clears the kind timers.

**m2. The reload unit test does not prove that order matters or that the auto-selected message gets the lines.**
`test/js/triage-hint-layer.test.mjs:311-317` restores one wrong answer and then clicks `e1` by hand. The restored round already selects `e1` through `_restoreProgress`, and the carry depends on which answer is last.
Fix: assert on the auto-selected message without a click. Add cases `[wrong, right]` → hidden, `[right, wrong]` → shown, and a restored wrong choice card last → shown.

**m3. No test that a restart clears the carry and `hintShownFor`.**
`_restart` → `_loadSet` resets both. Nothing pins this.
Fix: add a test that fires a pause, locks a wrong answer, restarts, and checks the first message is hidden with a fresh timer.

**m4. The pause timer starts even when the carry already shows the lines.**
s4r2.out ("message after reload": `shown: true, pending: true`). Harmless, since the fire re-reveals visible spans.
Fix (optional): in `_startHintTimer` (`inbox-triage-minigame.js:232`), return early when `this._hintsShownFor(rec.id)` is already true.

**m5. Stale comments now say the buttons explain themselves.**
`inbox-triage-minigame.js:518-521` ("the per-message buttons already explain themselves") and `:602` ("self-describing verdict buttons") are no longer true under the layer. Call and push queues rely on the brief's "On a call:" / "On a sign-in prompt:" lines, and voicemail-only queues default to `always`.
Fix: reword both comments to say this.

**m6. The slip debrief still frames a data incident as safe.**
`slipdebrief_result.json`: "You reported one real one just in case, which is fine when unsure: … What made it safe: … A claims file sent to the wrong client is a data incident …". PLAN.md:507 (Q4) lists "just in case" and the card line, but not the engine's "What made it safe:" lead, which reads oddly beside the new `whyFine`.
Fix: add "What made it safe:" to the Q4 note so the later content item (the slip becomes `isPhish: true`) also clears it. No change needed in this build.

**m7. The `genuineFeedbackText` unit test covers fewer rows than planned.**
`test/js/social-genuine-feedback.test.mjs:442-469` covers rows 1-5. Missing from PLAN.md:139-143: Delete gives `fullMarks: false`; rows 6-9 (row 9 gives `''`); the nine rows without the key; and `reportCostOnlyWhenMarkedDown: "yes"` ignored at runtime (only the schema case exists).
Fix: add the missing rows and the `"yes"` case.

**m8. The slice B proof did not record card tones and points.**
`tools/playtest/ca0_proofs/ca08-wiring-proof.mjs:157` reads `window.__test.getState?.()?.triage`. That returned nothing: the `triage-state` step in both result JSONs is empty. The plan asked for each real item's tone and points (PLAN.md:409, 413-414).
Fix: read `window.MinigameFramework.currentMinigame.getTestState().triage` before Finish, and keep the per-message tone and points.

**m9. The e2-full bridge fix (79619c387) repairs a break on main, not one from this branch.**
Main's `bridge-e2-full.jsonl` has answered only six of the seven ca02 messages since d2fe4ddb4 added `e2_cv_password_zip`, so main's e2-full fails until this branch lands. This is not a design gap. The other two plan errors are not design gaps either: ca08 slice B parts needing play, rest and defend first is a property of the proof script, and ca11/ca17 opening a practice minigame before the sort means only that the new brief sentence is read after the practice, which the wrong-choice carry backs up.
Fix: tell AC0 so 79619c387 can land on its own, ahead of this branch if wanted.

## Scope

Outside the plan's file table but justified: the e11, e15, e16 and e17 fragment brief edits and the e8 set-b brief (the parity test needs them; noted by the third agent), and `bridge-e2-full.jsonl` (m9). Everything else matches the plan. No eventMappings, globals, ink or voiced lines changed. `test_triage_message_globals` was the only graph regenerated.

Pre-existing, outside this build: the episode runner saves the whole `defendProgress` list on every lock (`episode-runner-minigame.js:1651-1656`), so it is re-sent and grows during a round. This branch adds nothing to it. Raise it separately if the delta-sync rule should cover it.

Worktree state found at review time, not touched: `tmp/handover/ca0/build/ca02_hint/proof/new-game.log` modified (uncommitted, from an earlier agent) and `node_modules` untracked.
