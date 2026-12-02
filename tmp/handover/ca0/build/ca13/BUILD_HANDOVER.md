# ca13 build handover (agent 3 stopped at context limit)

Worktree .claude/worktrees/b-ca13-r2, branch feat/ca13-design-r1. Plan: PLAN.md here. RULES: scratchpad r8work/RULES.md. Helper scripts used: scratchpad b13/s_assist.py, d_edit.py (one-shot, already applied).

## Done (committed; last hash 3528686b4)
- 7fda30979, 4aad1d6b3, 0781765d8 (earlier agents): copy slices 1-2, engine E1/E2 WIP (approval card, draft outcome, close guard).
- 3528686b4: assistant-chat CSS (.ac-approval*, .ac-close-notice) and the paste-row fix (flex nowrap, button flex 0 0 auto nowrap on the right, text shrinks, overflow-wrap anywhere; NOT yet screenshot-proved); E3 (episode-runner `_writeAssistantOutcomes`, flip onComplete ignores finished:false; exercise-station-starter isFinished false on finished:false, recordCompletion writes configured setGlobals before done); schema (socialAssistantApproval, outcomeGlobals, closeGuard); validator (awareness.rb assistant_approval_checks/assistant_guard_checks, ctx passed from exercises.rb); S assistant data (button, plain reply, empathy, hidden labels, 3 approvals, intro/reloadNote, outcomeGlobals, closeGuard always, draft.missed, e13_draft_outcome global); full_only.json twin; D: exercises[e13_assist_desk], desk object, task check_assistant_draft, concludeRequires, globals, conclusion body, Gwen mapping appended LAST, Gwen D ink (draft block, VAR draft_said), compiled; ledger rebuilt; episodes.json why; missions.json globals; scripts/ink_runtime_check/ca13_routes (route.js + s1-s4, d1, d2, g1): all 7 routes pass, maxRun ok.
- Validators on S and D: 0 errors (run before commit).

## Done by agent 4 (tests, steps 1-5)
- 68f070b6b: new cases in social-assistant-chat (39 pass), exercise-station (17), social-episode-runner (58), social-engine-batch11 (move line, 14).
- dc14239f4: validator-assistant-approval.test.mjs (5), ca13-gwen-draft-lines.test.mjs (8), ca-regate-content cases (a)-(e) (18, harness copy list added for renderBodyText), test_exercise_station gains exercise assistant_guard + station_assistant_guard (onceShown guard, approval, outcomeGlobals ex_assist_draft/ex_assist_approval, task guard_done, 3 globals; validator 0 errors; Hacktivity test/ has no test_exercise_station reference).
- Step 1: the 21 affected files passed with no fallout from 3528686b4. No new static imports in engine modules, so no harness copy-list changes.
- Step 4: parity tests pass; fragment edits (attack.json, defend.json, ink fragment) are in 4aad1d6b3.. commits. Not re-read line by line.
- Step 5: `apply_training_room.py --kit` aborts with KitMergeError on ca12_visitor_tailgater (kit_camila_ospina eventMappings ledger mismatch), so the ca13 shell diff was NOT done. No ca12 diff against main on this branch; test_apply_training_room has the same 2 failures on main (ca03 second-story NPC; refresh no-op "found 2 host NPCs"). Both are pre-existing, not ca13. Next agent: ask CA0 whether to run `--rebuild-ledger ca12_visitor_tailgater` or kit-diff only ca13 shells another way.
- Full bin/test-js: see the report line in the final message (run in background).

## NOT done (in order)
6. npc-dialog-review of new/changed voiced lines only (PLAN section 5, 8 clips), then TTS (tts-audio skill): Gwen S :61 :71 :73a :73b, DM, DC (S and D share clips), D pointer, D :30.
7. Live proofs (PLAN section 10, items 1-7), one browser at a time under flock ca0_browser_a/b, keyless server on a free port 3400-3499 (previous agent's :3431 and game 15033 may still be running: check `ss -ltn` and stop with tools/playtest/stop-keyless-server.sh 3431). Plus screenshot of the paste task with a long line: Strike out button must sit on the right on every row. Check desk station renders pc1 (exercise-station with `sprite` field: unverified that the type honours it) and the longer Summarise label at 560px. Screenshots to tmp/handover/ca0/build/ca13/proof/.
8. Pre-hash checks (RULES): merge main, validators, ruby tools/check_mapping_index_drift.rb main (expect only D Gwen's appended mapping), full bin/test-js, full Rails tests under flock, bin/rubocop awareness.rb exercises.rb, ink routes for ca13 (done) plus inkcheck/reopencheck/dialoguelint/tagdiff per PLAN section 10, dungeon graphs for S, D (commit regenerated ones for ca13 only).

## Gotchas
- Plan said validator caller :103 passes ctx; actual caller was :104 and now passes (ctx, ep).
- The ink reads e13_draft_outcome in S and D; the global is declared in both scenarios and missions.json.
- Existing D ledger gained a null-key entry for the new mapping (b31096ed); that is expected.
- Deviation: approval recapSituation for the plain card set to "The assistant's request to file the invoice" (plan gave none for plain; unused since plain choices are both right).
