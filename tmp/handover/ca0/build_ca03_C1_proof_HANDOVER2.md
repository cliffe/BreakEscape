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
