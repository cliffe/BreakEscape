# ca03 C1 live proof: handover 2 (27 Nov)

## Done
- tools/playtest/ca0_proofs/openbook-proof.mjs (modes happy | refuse | carry) and openbook-default-proof.mjs (kinds m01 | ca03) written. Run: `~/.cache/ms-playwright-go/1.57.0/node <script> <mode> <gameId> 3456 tmp/handover/ca0/openbook_proof`, one fresh game per run (new-game.sh test_open_book). Use nohup, poll the log (launch takes 3-6 min while load is 30+).
- openbook-default-proof.mjs is UNTESTED. ca01/ca02 are mail attacks with no call; the existing non-openBook pretext call is ca03_helpdesk_reset (kiosk training_kiosk, callId quayholt_helpdesk_reset), so e uses that. m01 kind opens phone-chat with agent_0x99 via MinigameFramework.startMinigame. Games: m01 13939/13940, ca01 13938+ (make ca03_helpdesk_reset fresh).
- Runs in flight when I stopped (my PIDs; check `pgrep -f openbook-proof`): happy on 13943 (log scratchpad/happy.log), refuse on 13960 (refuse2.log), carry on 13951 (carry.log). Results land in tmp/handover/ca0/openbook_proof/result_<mode>.json and shots `<mode>_NN_*.png`. Games 13917 13924 13938 13942 13944 are used.

## Proven so far (first happy run, 13942, and refuse run, 13944)
PASS: call opens with no prep card; who prefilled (choice "Morning, it's Tomas Reid"); hold opens osint with banner "Which team are you in?" and tone on; wrong-slot pick shows "That doesn't answer her question." (last.answer wrong); right pick (blk_staff) fills Dispatch, returns, tone off, choice "I'm in Dispatch."; Esc in the browser closes it, returns to the call, tone off, no pause menu; decoy post_old_manager fills "Edgar Voss", refused with -30; reload mid-hold resumes the call on the phone with the open session (blanks kept), no duplicate lines (my first dup metric was wrong; now counts per hold); refusal: reported, Ring again / Carry on shown; Ring again resets the session (turn 0, influence 0, log empty, blanks carry); second same-outcome fail: reports 2, runner reopened with the panel again (stage still write: "hands back" = reopens the panel, not advances).
## Findings (not fixed)
1. d: suspending the call for the look-up emits `conversation_closed:ob_desk` (phone-chat cleanup -> _emitConversationClosed; the `_closingForCall` guard only covers the ringer). Objectives and globals do not change in the fixture (only se_osint_state), but any eventMapping on conversation_closed:<phone npc> (barks, objectives, keyring releaseHeld, timed messages) fires on every hold. Likely small fix: skip the emit while params.suspended === true, and emit when the call really closes. Needs a test + separate commit. Not done.
2. After a look-up return or reload the "+10 CALM / -30" score rows move to the bottom of the transcript (cosmetic).
3. Ring again keeps the old transcript above the new greeting (by design? ask CA0).
4. Script bug fixed: X on the osint browser is `.ob-head .minigame-close-button`; first `.minigame-close-button` is wrong.
## Not done
- Read results of the three in-flight runs; fix any script mismatch; check carry-on completes write, got_it completes write (happy tail), flipRepeated in flip text (refuse, after Carry on), x-with-nothing-picked.
- Run openbook-default-proof.mjs (m01, ca03).
- View at least 4 screenshots (viewed ex2 and happy_09 only).
- test/js phone-*, person-chat-*, *pretext*, *osint*, social-* counts (not run).
- Commit scripts by path (see below).

## Proof results r2 (27 Nov, outputs in tmp/handover/ca0/openbook_proof/r2/)
Script commits: c65997ce2, bf0cdf183, a69c9343c (tools/playtest/ca0_proofs/openbook-proof.mjs).
BLOCKER: after the :3456 restart (about 16:33) `new-game.sh test_open_book` reports "No mission 'test_open_book'": the fixture's Mission row is gone. Not re-created (no DB rows without CA0). Happy re-run, refuse and carry re-runs are therefore NOT done. Needs CA0: restore the row (or say where the fixture now lives), then re-run happy, refuse, carry.

Happy run 1 on game 13970 (script after c65997ce2; log happy_run1.log, result_happy_run1.json):
- 1 x-with-nothing: PASS now. Script bug: the X is `.ob-head .se-overlay-close` (not .minigame-close-button, which never existed on the osint browser, so the click timed out and the browser stayed open). With the right selector: back on the call, choices ["One second..."], tone off, blank empty.
- 2 reload-no-duplicate-lines: script bug (metric). Before-snapshot was taken while the browser was open (DOM empty) and holdCount counted hold clicks, not transcript rows. After reload the transcript has Parcel desk / Dispatch / manager lines once each, with 3 "One second" exchanges; no other row repeats. Fixed in bf0cdf183 (snapshot on the call before the last hold, allowance of one extra hold exchange, score rows excluded). NOT re-proved.
- 3 got-it-completes-write: two script bugs. Episode record is the global `episode_test_open_book_state` (shape {v, done, sent, stage, defend, variant}); getState().episode exists only while the runner is open. Also the call ends with a "Call debrief" panel (.pretext-debrief-done "Done") that must be clicked before the runner takes over: the script never clicked it (screenshot happy_12_after_got_it.png). Both fixed; outcome got_it was recorded (pretext_ob_parcel_desk_outcome = got_it, session turn 5, provenFacts who/team/manager). Episode advance NOT re-proved.
- 4 flip-shows-flipRepeated (refuse): not a game bug, wrong expectation. episode-model.js flipCall() returns null unless the held call LANDED, so a refusal run shows "Nothing to replay this time". flipRepeated renders only for a landed call whose log answers the same question twice (the happy path: Edgar Voss refused, then Mara Quill). Refuse step is now INFO; the check moved to the happy tail (step flip-after-got-it-shows-flipRepeated...). NOT re-proved.
- 5 hold emits no conversation_closed:ob_desk: PASS (events [] across the hold, browser open, tone on). Scored run kept: PASS during the hold (turn 1, influence 10) and after return (turn 1, influence 10, blanks who -> who+team, log length 1). Final close emitting exactly one: NOT proven (the debrief was left open in run 1; step now clears events before the final reset, clicks Done, closes, and counts).
- Runs 2, 3 failed on slow rendering (fixed with waits in a69c9343c) and the server outage.

Step e (default proof), games 14003 (m01) and 14004 (ca03_helpdesk_reset), logs default_m01.log, default_ca03.log:
- m01 SAFETYNET call: PASS. Opens (phone-chat "Phone", Agent HaX line), a choice advances, no osint-browser, no prep card, no hold tone, close emits exactly one conversation_closed:agent_0x99.
- ca03 non-openBook call: PASS with a caveat. Prep card opens as before, call opens from the card, outcome recorded on leaving (walked_away), no osint, no hold. The script's "advance" clicked the first choice, which is the walk-away line, so the transcript stayed empty; no Ring again panel appeared. Screenshots default_m01_*.png, default_ca03_*.png.

Unit tests (plain node via bin/test-js, 273 files: phone-*, person-chat-*, social-*, *pretext*, *osint*): 271 pass, 2 fail (unit.log). Failures are ca11, not this work: social-awareness-office-kit.test.mjs (ca11_misdirected_data: npcs differ from the tool's export, kit_yusuf_demir stub, 8 chain barks vs 1 to 4) and social-twin-reactions.test.mjs (ca11 twin: kit_yusuf_demir after-sort reaction bark). All phone-* , person-chat-*, pretext and osint files pass, including the adcc6116a hold test.

### Proof results r2, re-runs after the mission row returned (id 315)
Fresh games, fixed script (a69c9343c), logs happy.log, refuse.log, carry.log in r2/. Run 1 of happy started at load 31 (gate slip), the rest at <24.
- happy (game 14009): 24 steps, 0 FAIL, 0 page errors.
  - reload-no-duplicate-lines PASS (dupes [], missing []).
  - hold-emits-no-conversation-closed PASS; scored run kept during and after the hold (turn 1, influence 10; blanks who -> who+team).
  - x-with-nothing-picked PASS; Esc PASS.
  - final-close-emits-exactly-one PASS: events after the final reset include a single conversation_closed:ob_desk, then episode_test_open_book_state changes.
  - got-it-completes-write PASS after clicking .pretext-debrief-done: stage flip, done [brief, write].
  - flipRepeated PASS: flip shows "Note: An earlier answer did not match her screen" above the corrected transcript (Mara Quill).
  - Shots: happy_06_x_nothing_picked, happy_09_after_reload, happy_11b_call_debrief, happy_12_after_got_it, happy_13_flip_got_it.
- refuse (game 14021): 10 steps, 0 FAIL. Ring again / Carry on shown; Ring again fresh; second same fail reports=2 and hands back to the runner (stage write); flip after refusals reads "Nothing to replay this time" (expected, no landed call).
- carry (game 14028): 8 steps, 0 FAIL. Carry on completes write (stage flip, done [brief, write]).
