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
