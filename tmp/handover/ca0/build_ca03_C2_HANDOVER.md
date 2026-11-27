# ca03 C2 handover (27 Nov)

## Done and committed (9fab9bd65)
- scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.ink (+ compiled .json): Leila LEADS. Greeting, open_menu (who), then three checks: ask_X / hold_X (hold line + `# lookup:<blank>\|<question>`) / X_menu (choices only: One second... plus answer), say_X (pretext_say literal ids), not_it tunnel, ring_back_offer, ringback_menu, say_weak/say_stage/say_away, say_reset. Se_intel gating dropped on the check answers (blank != "" gates them); kept on the two working ring-back reasons. Existing line ids and clips kept; scenario JSON untouched.
- scripts/validate_social/pretext.rb: lookup_checks (unknown blank = error, bare | = error, no question = warn, knot with tag that owns choices or calls pretext_say/ask = error). rubocop clean.
- Tests: test/js/ca03-leila-led-ink.test.mjs (6, real compiled ink under inkjs with the real judge), validator-social-pretext.test.mjs (+4), ca03-leila-patience.test.mjs (one regex updated).
- Run: bin/test-js social-* ca03-* validator-social-* helpdesk-pretext-open phone-lookup-open-book = 222 files pass, 0 fail. Validator: ca03 full 0 errors, twin 0, test_open_book 0. dialoguelint ca03: no findings (it only counts 1 Leila line; same before my change).

## NOT done
- Live runs: re-run openbook-proof.mjs happy and ca03-ringback-proof.mjs on fresh games (load was 14 at 17:24, gate fine). A fresh test_open_book game was just made (id not captured: re-run tools/playtest/new-game.sh test_open_book). Command: ~/.cache/ms-playwright-go/1.57.0/node tools/playtest/ca0_proofs/openbook-proof.mjs happy <gid> 3456 tmp/handover/ca0/openbook_proof/c2 (nohup). ca03-ringback-proof: new-game.sh ca03_helpdesk_reset_defend, args <gid> 3456 <outDir>. Neither touched by my change (fixture ink and twin untouched), so expect PASS, unproven.
- Live proof of Leila's new ink in the game: ca03 scenario has no callMode openBook yet (the scenario S step: stages, callMode, decoys, requires on lines). Proof idea: fresh ca03 game, startMinigame('phone-chat', null, {npcId:'leila_servicedesk', startKnot:'start', pretextCallId:'quayholt_helpdesk_reset', blanks:{who:...}, requiresKeyboardInput:true, lookupSites:['quayholt_site','quayholt_social']}), pick opener, One second..., confirm browser opens with pinned question, pick fact, return to the call.
- Full social-* ran; full ca08/ca11 etc not needed. Mapping drift check not needed (no mappings added).

## Findings for CA0
- Interim: with the prep card (no callMode), "One second..." in Leila's menus opens the research pages even though the card already filled blanks. Fine until the scenario S step switches to openBook.
- Scenario JSON lines still carry `requires` (quayholt_claims_manager etc.); engine does not enforce them, but the openBook scenario step should drop requires from open_locked_out (who is prefilled).
- ink: one hold line ("Of course, I'll wait.") shared by all three holds.

## New or changed spoken lines (Leila, for dialogue review; none voiced)
NEW: "Which team are you in?" / "Who's your line manager?" / "And your staff reference?" / "Of course, I'll wait."
KEPT word for word: greeting; "Sorry to hear that. Bear with me and I'll pull up your record."; "Claims, yes. That's what the directory shows."; "Thanks, I can see your manager on file."; "Got it, that reference matches our record."; "I can't find anyone under that name."; "That's not what I have here."; "That's not it either. If the next one's wrong too, I'll have to stop."; "Last thing: I'll ring you back on your desk line, to check it's you."; the three ring-back replies; "I'll still need to ring you back before I reset anything. What's stopping the desk line?"; the reset line with the temporary password; "Before I reset anything, I'll need your team, your manager's name and your staff reference."; "I'm going to stop there. I'll ring you back on the numbers we hold for you."; "No problem. We're on the desk until six."
Player choice texts changed: manager "My manager's X, she'll vouch for me." kept; no other.
