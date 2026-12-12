# ca16 round 2, phase 2 step 2: two-route live proof (HEAD b2407e4f9)

Server: keyless puma on :3472 (stopped). Browser: headless, throttleFps(20), lock slot B. Sprite female_office_worker_v2.
Script: tools/playtest/ca0_proofs/ca16-r2p2-proof.mjs (route 1 = played, 2 = beats skipped at "Carry on", 3 = played plus the kiosk sign-in beat, desk).
Route 1 (game 15618) is the earlier clean run; its shots are kept unchanged. Routes 2 (game 15626) and 3 (game 15625) ran this session.
Route 3 replays route 1 exactly up to the final gate, so its launch card and defend intro stand in for route 1 (route 1 did not shoot them).

## Expected items

1. Keeping your login card (desk + kit_key_caught): PASS (route 3)
   - r3_f_page_02_keeping_your.png, route 3: "Keeping your login | You flagged Reuben's request in the sort and sent Niamh to the service desk: the same answer both times. They reset her own login in minutes, and everything she did is logged under her name." Directly above "Three things to keep".
   - Globals at the time: kit_ca16_signin_choice "desk", kit_key_caught true.
   - Beat playing shots: r3_s0_before_debrief_gate.png, r3_s2_niamh_there.png, r3_s3_niamh_choices.png ("I can't lend mine, but the service desk can sort yours." / "Go on, take mine for an hour. I'll sign you in." / "[Say nothing]"), r3_s5_back_at_kiosk.png.
2. Launch card, played text: PASS (route 3)
   - r3_adv_05.png: "Raise a concern | This week an unknown contact offered you money for access. Samira has seemed to be having a hard week, and at the cooler Craig floated a theory that she and Ross, a leaver, are walking off with the client list. Build a short report of what you actually saw, as facts, not a verdict on anyone. | Open the form"
   - NOTE: the brief gave the played launch text as "That's where your choices at the kiosk led" and the defend intro played text as "This week an unknown contact...". The scenario has them the other way round (launchText played = "This week an unknown contact offered you money..." and defendIntro played = "That's where this week's choices led"), and the live text matches the scenario. Treated as a swap in the brief, not a defect.
3. Defend intro, played text: PASS (route 3)
   - r3_adv_06.png: "Defend | That's where this week's choices led. Now a fair way to raise a concern, facts, not a verdict on anyone, and then a short set of messages. Take them at your own pace. | Open the inbox"
4. Launch card, neutral text: PASS (route 2)
   - r2_adv_05.png: "Raise a concern | Here is the week as it stands: an unknown contact has offered you money for access, Samira has seemed to be having a hard week, and Craig says she and Ross, a leaver, are walking off with the client list. Build a short report of what you actually saw, as facts, not a verdict on anyone. | Open the form"
5. Defend intro, neutral text: PASS (route 2)
   - r2_adv_06.png: "Defend | That's where your choices at the kiosk led. Now a fair way to raise a concern, facts, not a verdict on anyone, and then a short set of messages. Take them at your own pace. | Open the inbox"
   - Wording check for the owner: the neutral defend intro starts "That's where your choices at the kiosk led", but on route 2 the player skipped the world beats. The text is the scenario's own neutral variant, so this is PASS against the scenario. The brief expected "Here is the week as it stands" here; that string is the neutral launch text (item 4), not the defend intro.
6. Route 2 carried through Their seat, Defend and Debrief: PASS
   - r2_adv_04.png "Their seat | That offer came from someone. Take their seat for a minute and see what they were waiting for. | Take the seat"; r2_board_what_you_got.png and r2_board_before_finish.png (board played through); r2_gate_corner.png (corner gate, Carry on clicked); r2_gate_final.png (sort result, Finish).
   - r2_gate_first.png: "Ross's desk | Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk. | Look up / Carry on".
7. Route 2 debrief: PASS with one note
   - r2_f_page_03.png (debrief), r2_f_page_03_three_things.png: "Three things to keep | Your login is you: never share it, never borrow one. Offers get reported: don't reply, screenshot, report it, then block. Concerns go to the right person as facts, not a verdict on anyone. You don't have to be sure; you do have to be fair."
   - No "Out in the office" skipped-beat card and no "Keeping your login" card on route 2. That is correct: the "Out in the office" card is gated on ca16_w2_on === true && !ca16_w2_seen, and "Carry on" never sets ca16_w2_on. The login cards need kit_ca16_signin_choice, which is empty because Carry on at the final gate skips the sign-in beat. The debrief still shows "Choices worth a second look", "Seen, said, true" and the safer-move text for all four choices.
   - NOTE: if the owner wants a card for "carried on at the gate" (never started), that is a scenario change, not a bug in this run.
8. Replay line on Finish: PASS (routes 2 and 3)
   - r2_f_page_04_want_to.png, r2_e_replay.png: "Episode finished | You have finished this exercise. You can close this window. | Thanks for working through this one. Take the habit with you: if something seems off, stop and check before you act. | Want to see another path? Start again and choose differently at Ross's desk, the cooler or the kiosk. | Read the debrief again"
   - r3_f_page_03_want_to.png: same text on route 3.
9. sort1-messages FAIL ids []: script issue, not a game problem.
   - The step was copied from an older flow that had a sort before the first gate. In this episode the first gate (Ross's desk) comes straight after "Where it led", and the only message sort is the Defend stage after the second gate. So no triage ever opens at that point and the 60-step wait times out. It fails the same way on routes 1, 2 and 3, and all later steps pass. Not a timing issue. The real sort ran as "sort2" (messages e16_offer, e16_shared_login_req, e16_mfa_storm, e16_leaver_favour and others).

## Shots, one line each (file, route, text read)

- r1_* (route 1, earlier run, kept): a_sort_brief "Six messages from a leaver's week. For each, choose Trust, Report, Delete or Verify, then tick what you noticed." plus c_sort2_ross_export_feedback, c_sort2_it_signin_feedback, d_three, e_replay, f_page_01..04.
- r2_a_sort_brief.png, route 2: same compact brief text as route 1.
- r2_adv_01.png, route 2: "Quayholt Insurance | You're at Quayholt Insurance with Anjali Rao from information security. ... Start"
- r2_adv_02.png, route 2: "Everyday choices | Work through a few ordinary choices from a normal day... | Make the choices"
- r2_adv_03.png, route 2: "A week later | Here is where each of those choices led. ..."
- r2_adv_04.png, route 2: Their seat intro (item 6).
- r2_adv_05.png, route 2: neutral launch card (item 4).
- r2_adv_06.png, route 2: neutral defend intro (item 5).
- r2_c_sort2_ross_export_feedback.png, r2_c_sort2_it_signin_feedback.png, route 2: verdict feedback after Report on Ross's export and the IT sign-in prompt.
- r2_f_page_01.png, route 2: sort result "Score 62 percent. Getting there: a few signs slipped past".
- r2_f_page_02.png, route 2: "Before the debrief | Look up from the kiosk and carry on in the room for a minute. Someone may ask you something. Your place is saved. | Look up / Carry on" (Carry on clicked).
- r2_f_page_03.png and r2_f_page_03_three_things.png, route 2: debrief (item 7).
- r2_f_page_04.png and r2_f_page_04_want_to.png, route 2: Finish card (item 8).
- r3_adv_01..04.png, route 3: brief, everyday choices, "A week later", Their seat panels (same text as route 2).
- r3_adv_05.png / r3_adv_06.png, route 3: played launch card and defend intro (items 2, 3).
- r3_s0..s5 shots, route 3: the kiosk sign-in beat (item 1).
- r3_f_page_01.png, route 3: sort result. r3_f_page_02.png, r3_f_page_02_keeping_your.png, r3_f_page_02_three_things.png: debrief with the "Keeping your login" card (item 1). r3_f_page_03.png and r3_f_page_03_want_to.png: Finish card.
- r3_ toast, bark and puzzle shots (p2..p6, q1..q8, toast_*): W1 and W2 world beats played; all steps PASS (see r3_proof_steps.json).

## Engine default wording

The finish card still reads "You have finished this exercise. You can close this window." (r2_f_page_04, r3_f_page_03). That is the engine default; it is already fixed on a separate held branch, so it was not changed here.

## Not done

- Route 1 was not re-run, so it has no launch-card or defend-intro shots of its own (route 3 supplies them).
- Lend and silent login cards were not shot (not asked for).
