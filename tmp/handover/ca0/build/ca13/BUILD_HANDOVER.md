# ca13 build handover (agent stopped at context limit)

Worktree .claude/worktrees/b-ca13-r2, branch feat/ca13-design-r1, main merged (2b3ad8048). Plan: PLAN.md here. RULES: scratchpad r8work/RULES.md.

## Done (committed)
- 7fda30979 FIX report: the blank "Strike out" rows are NOT a game bug. The trailer take script tools/video/takes/ca13/t02_assist_window.mjs hides `.ac-paste-line-text` (ASSIST_HIDE, visibility:hidden) and the owner's screenshot is of that take. Live game (port 3431, game 15033) shows every line's text; all window buttons have labels. Added a guard test in test/js/social-assistant-chat.test.mjs (passes with and without any fix, since there was no bug), proof script tools/playtest/ca13-assist-strike-proof.mjs, screenshot proof/strike_after.png. Same code on main. Only e13 uses the paste task. Open point: on long lines the button wraps under the text (flex-wrap), owner may want nowrap.
- 4aad1d6b3 build slices 1-2 (copy, triage relabel, concept rows, Graham PC string in S + kit source, Gwen S ink incl. DM/DC draft lines and VAR e13_draft_outcome, D copy + aim/endGoal naming the desk PC (desk not built yet), D ink :30, fragments). Validators 0 errors on S and D; parity, office-kit, ca-regate-content, host-recap-choice tests pass.

## In progress (uncommitted): E1/E2 engine in public/break_escape/js/minigames/assistant-chat/assistant-chat-minigame.js
Approval card (`_buildApprovalCard`, `_validApproval`), instance state (_approval, _draftOutcome, _draftShown), draft outcome independent of fb.caught, requestClose guard (closeGuard always/onceShown, notice p.ac-close-notice), closeResult with outcome/setGlobals/finished, getTestState fields. Existing tests (social-assistant-chat, exercise-station, social-episode-runner) were run; check result above in report. NOT yet: CSS (.ac-approval*, .ac-approval-review-text white-space:pre-line, .ac-close-notice) in public/break_escape/css/assistant-chat-minigame.css; unit tests for all of section 4; commit.

## Not started
E3 (episode-runner flip onComplete setGlobals + finished:false; exercise-station-starter isFinished/recordCompletion), schema (scenario-schema.json socialAssistant approval/outcomeGlobals/closeGuard), validator (awareness.rb, exercises.rb), S assistant block data (button "Summarise my emails and file invoices", plain reply, approvals, outcomeGlobals, closeGuard, intro/reloadNote, draft.feedback.missed, empathy/hidden labels, e13_draft_outcome global), full_only.json twins, D desk station/exercise/task/mapping(appended last)/Gwen D pointer+draft lines/ledger rebuild/episodes.json, test_exercise_station station, ca13_routes, missions.json globals, tests listed in plan section 4, npc-dialog-review + TTS (8 clips, section 5; line 7 and 5/6 re-voice, existing S :61/:71/:73 and D :30 text already changed in ink so audio is stale until voiced), live proofs, timing.

## Gotchas
- The D scenario aim/endGoal already mention the desk PC; do not ship the commit range before slice 5 lands.
- Keyless server on :3431 started by me (stop with tools/playtest/stop-keyless-server.sh 3431); game 15033 is mine.
- edlib.py in scratchpad r8work parent has checked-replace helpers; line_rep needs the key only (not text) as prefix.
