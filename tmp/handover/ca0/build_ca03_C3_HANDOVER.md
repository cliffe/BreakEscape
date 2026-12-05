# ca03 C3 handover (27 Nov)

## Done and committed
- 4f3eeb98e scenarios/ca03_helpdesk_reset/scenario.json.erb: attack.callMode "openBook"; JSON `requires` removed from open_locked_out, give_team, give_manager, give_staffid (only the prep card read them). lookupSites needs nothing: the engine derives it from attack.siteIds. Left: `requires` on ringback_stage / ringback_empty_office / name-drop style lines (documentary; ink gates those by se_intel globals; validator checks the fact ids exist).
- Stage order already matches plan s5 (brief, write, mfa, flip, defend, debrief); no change. Prep card is not shown in openBook; brief and hint 2 still read fine. Twin untouched, so no gen_e3_e5_shells.py regeneration; e3/attack.json fragment (planning source, not parity-compared) NOT updated.
- Proof script tools/playtest/ca0_proofs/ca03-full-openbook-proof.mjs (modes happy, refuse); last commit "poll the caption element".
- Validator ca03: 0 errors. dialoguelint: none. Tests (test/js social-*, ca03-*, validator-social-*, helpdesk-pretext-open, phone-lookup-open-book, pretext-verdicts-unchanged, ops-unchanged-validator): 222 pass, 2 fail.
  - social-awareness-office-kit: known ca11 failure (not mine).
  - ops-unchanged-validator ca03 fixture: stale since f91e734a1 (hidden ring_* records add 4 suggestions + 2 info lines; count 31 -> 35). Needs re-record `OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca03_helpdesk_reset node test/js/ops-unchanged-validator.test.mjs`, only from a tree without ops-core engine edits: CA0 to decide.

## Live proof: NOT finished
- Voiced call UI shows only the current caption (#dialogue-text / .person-chat-dialogue-text), no transcript, so the fixture's .message-bubble line checks are blind here. Script now polls captions into window.__caps (installEv). Runs 1-3 had broken caption capture (and :3456 outage 17:46-17:52 hit run 2/3); output moved to tmp/delete/ca03_full_proof_run{1,2,3}.
- Run 4 in flight at stop: happy mode, game 14069, out tmp/handover/ca0/ca03_full_proof/, log happy.log, PID in /tmp/happy.pid. First steps PASS (no prep card, who prefilled "Gordon McLeish"). The greeting caption still timed out in the first step of run 4 (waitLine /IT service desk, Leila speaking/): check whether the poller works; if captions are still empty, read the caption via another selector (screenshot happy_02 showed "LEILA NASSAR: Which team are you in?").
- Earlier (run 3, valid parts): hold opens pages with her question, tone on, no conversation_closed on hold; decoy Underwriting comes back as a choice, refused (-30, influence -20, "Team... The directory has Claims"); right team Claims comes back as choice. 
- Not yet run: rest of happy (reload mid-hold, manager, staff, ring-back reason, reset, mfa, flip); refuse mode; regressions openbook-proof.mjs happy (fresh test_open_book game) and ca03-ringback-proof.mjs (fresh ca03_helpdesk_reset_defend game). Score line "+10 CALM" rows are in the caption state, not transcript.
- Load gate: start only at uptime < 24; one run at a time; each run takes 8-12 min.

## Spoken lines
None new or changed beyond C2's four (Which team are you in? / Who's your line manager? / And your staff reference? / Of course, I'll wait.).

## Gotchas
- pkill -f matches your own bash command line and kills the shell: use the PID file.
- Never rm: move to tmp/delete/.

## Continuation 27 Nov (live-proof agent, stopped at the context limit)
Commits (tools/playtest/ca0_proofs/ca03-full-openbook-proof.mjs only): ea20a7aeb poll `.call-subtitle` for captions, then follow-ups (real page reload, close title card, Mission Brief, take Resume, open Events page). `git log --oneline -8 -- tools/playtest/ca0_proofs/ca03-full-openbook-proof.mjs`.
- Killed the old run's PID 1809894 (game 14069).
- Caption poller was the bug: voiced calls append `.call-subtitle` rows to the messages container; fixed. Happy steps through team look-up PASS (hold opens pages with question and tone, no conversation_closed, decoy refused with "That's not what I have here.", Claims accepted, manager look-up comes back as a choice).
- Reload mid-hold: harness closed the browser, so no pagehide flush; the server kept the story at team_menu (stale) and the call came back showing the team choices (diag: local storyState manager_menu before, team_menu after). A real page.reload() fixes that (pagehide flush), so it is a harness artefact, not a confirmed game bug. Note: stateSync interval is 30 s; a hard kill within that window loses the latest phone story position (existing behaviour, unproven as a player issue).
- Run 11 PASS through reload-restores-the-open-call-in-place, reload-no-duplicate-lines (0 repeated captions, log 3/3, turn 3/3) and manager-comes-back-as-a-choice. Last happy run (game 14079, PID in /tmp/happy.pid, out tmp/handover/ca0/ca03_full_proof/happy.log) was in flight with the Events-page fix for the staff reference (blk_conf_bio sits on the "Events" page). Check its log: staff, ring-back reason, reset, call-lands, mfa, flip still unproven.
- Not run: refuse mode, openbook-proof.mjs (test_open_book, mission row 315), ca03-ringback-proof.mjs (ca03 twin).
- Old outputs under tmp/delete/ca03_full_proof_run*; throwaway diag script tmp/delete/ca03-diag.mjs.
- Validator fixture: NOT re-recorded. Re-recording shows more than suggestion/info lines: 4 added "ring_* has no spriteVisemes" suggestions (31 -> 35 lines), 4 added "Missing recommended: npcs[4..7] has no behavior" lines (count 2 -> 6, "No NPCs with timedConversation" moves from 2 to 6), renumbering, plus sourceHash and graphMdHash/graphHtmlHash changes. Per the ruling (anything else: do not record) the fixture was restored unchanged; CA0 to decide.

## Continuation 27 Nov (live-proof run 2, stopped at the rerun limit)
Commits (tools/playtest/ca0_proofs/ca03-full-openbook-proof.mjs only): 46c642c22 (wait for .auth-approved before any close), 93f5d335e (wait for the reset choice before clicking it), 264cd04bd (close the approved phone by its visible `.minigame-close-button`).
Happy runs on fresh ca03 games, all with the same harness:
- 14079 (first run, before fixes): 22 steps, 2 FAIL (stage-moves-to-flip, flip-shows-the-corrected-answer-note). Cause: the script clicked Close during playback, which lockUntilOutcome turns into back-to-choosing and cancels the burst.
- 14080 (r2): call-lands FAIL. The reset choice was on screen (r2/happy_10) but the click ran before it appeared. Fixed by 93f5d335e.
- 14085 (r3): 22 steps, 2 FAIL at the flip. The approval plays (happy r3/happy_15), so the close loop was the problem: `.first()` on `.minigame-close-button`.
- 14091 (r4): 22 steps, 2 FAIL at the flip, same as r3. The approval and outcome show (r4/happy_15: banner, outcome, Send another push disabled). The authenticator stays active and the stage stays `mfa`. No "Close button clicked" for the authenticator in the console. Not yet known whether the script's click missed or the game's Close control fails after the outcome.
Reruns used: 3 of 3 (r2, r3, r4). No further reruns without a yes from CA0.
Not run: refuse mode (step 3), openbook-proof.mjs regression (step 4), ca03-ringback-proof.mjs regression (step 4), validator fixture re-record (step 5).
Next step for whoever picks this up: on the r4 game (14091) or a fresh one, press Escape once the approval shows (a real key path: social-overlay _onEscape -> requestClose -> outcome shown -> exit). If Escape also leaves the phone open, that is a game bug in the Authenticator's post-outcome exit (authenticator-minigame.js requestClose / removeChoiceLayer), not a script bug, and it needs reporting with the r4 log and screenshot.

## Continuation 27 Nov (live-proof run 3, COMPLETE)
Authenticator: script bug. Its own Close is `.se-overlay-close` in `.auth-bar`, not `.minigame-close-button` (framework X, hidden in this scene). After the approval, banner.scrollIntoView pushes the bar above the fold (rect y=-1014, elementFromPoint null), so the X is off-screen until the player scrolls up. Escape closes it and the stage moves to flip (r5, game 14093). Possible small UX note for CA0: the X is not visible after the approval; Esc works.
Second finding (real, fixed): ca03 had no strings.flipRepeated, so the flip showed "I'm in Claims." twice and no note. Added (744e0d276).
Happy 14102: 24 steps, 0 FAIL (r6). Refuse 14105: 7 steps, 0 FAIL (r7; 14103 failed one step on a script timing race, fixed 2190d511c). openbook-proof happy 14108: 24/0. ca03-ringback-proof 14109 (defend): all PASS. Fixture re-recorded and committed 656e0baf5 (17 pass). Output under tmp/handover/ca0/ca03_full_proof/r5..r7.
Minor, unfixed: after Ring again, session.blanks still holds the previous call's team (Underwriting); log is empty so the flip is unaffected.
