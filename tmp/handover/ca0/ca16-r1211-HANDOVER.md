# ca16 R1211 persona fixes: handover

Branch `ca/ca16-persona-r1211`, worktree `.claude/worktrees/b-ca16-r1211`, commit 408d8355ea (one commit). Base main ce6f6000fb.

## Done (all in scenarios/ca16_insider_risk/scenario.json.erb unless noted)
- M1: "Seen, said, true" no longer says "You heard Samira". Variants: saw flag -> "Samira said she needed to take a call while you were in the office"; no flag but ca16_samira_asked -> "You asked Samira how her week was going"; neither -> unchanged third-person card. The saw flag was already perceivable-gated (whenPerceivable bark mapping), so the old claim was only too strong.
- m5: the three "You flagged Reuben's request" cards now carry `sort_e16_shared_login_req !== 'verify'`; copies with "You checked Reuben's request before you answered it" carry `=== 'verify'`.
- M2: new "Ross's pass" debrief card (pass_to waste, names the wrong container); the Where-it-led pass-waste line reworded (no cushioning); "A duplicate, so that's fine" replaced by "a spare paper copy, and paper with client details is what that bin is for". New last mapping on anjali_rao: item_dropped:ca16_ross_pass into ca16_conf_waste -> hint "Wrong container" toast.
- m3: new last mapping on anjali_rao: global_variable_changed:ca16_w1_cleared -> completeTask clear_ross_desk (the old w1_done mappings stay; completeTask is a no-op when done). Tests pinning "last on Anjali" updated (ca16-leaver-desk-routes).
- m1: public/break_escape/js/systems/inventory-menu.js heads a put-in menu "Choose where it goes" and passes `focusFirst:false`; ui/interaction-menu.js gained the `focusFirst` option (default true). Other menus unchanged.
- m7: strings.flipMontageTagSafe and flipMontageTagUnsafe both "Your call" (ca16-r5-c16-fixes pin updated).
- Left alone: m2 (labels only after first pickup), m4 (kiosk options not buttons), m6 (generic habit line, long debrief), m8 (Craig seated; talk works).

## Voiced lines changed
None. All edits are kiosk debrief copy, a toast, and menu text; no ink or bark changed, no new clip.

## Checks run
- validate_scenario --strict-social: 0 errors, 24 warnings. Ink not touched, routes not run.
- apply_training_room.py --rebuild-ledger ca16_insider_risk (ledger committed), test_kit_ledger OK, test_proof5 OK (3 tests).
- check_mapping_index_drift origin/main: 8 scenarios, 0 failures.
- Touched JS tests: inventory-menu 53, interaction-menu-keys 29, ca16-r5-c16-fixes 9, ca16-leaver-desk-routes 10, plus receptacle-drop, item-drop, receptacle-labels, ca16-when-perceivable, ca16-r5-c16-timers-copier, social-episode-sandbox, ca16-exchange-objectives, social-deduction-runtime, social-engine-batch12 all green. No Ruby touched, no rubocop needed.
- Live proof :3106, game 21616 (proof script `tmp/handover/ca0/ca16-r1211-proof/proof.mjs`, results `out/`, `run2.log`): put-in menus for photo, usb, pass titled CHOOSE WHERE IT GOES with no focused row; mug (no box in reach) keeps ROSS'S MUG and focus on row 1; pass into waste raised the "Wrong container" toast; "Task Complete: Ross's desk is cleared" fired when the fifth item went in, with ca16_w1_done still false. Run 1 (game 21608) used a stale gate button name and is in `out_run1_stale`. Server PID 3731944 killed after checking cmdline.
- Not proven live: the debrief card text (M1, m5, M2 card). Covered by the new scenario test in ca16-r5-c16-fixes only. The debrief needs a full run with each pick.
- Full bin/test-js: started after the last commit, log `tmp/handover/ca0/ca16-r1211-proof/testjs.log`. Check its tail for the pass/fail totals.

## Open
- Read testjs.log result; fix any failure as a follow-up commit.
- Optional: a full live run to the debrief with Verify on Reuben and the pass in waste.
- Merge: ff main only to the hash the suites ran on.

## UPDATE: full bin/test-js has 2 failures, both mine (1454 PASS, 2 FAIL), log tmp/handover/ca0/ca16-r1211-proof/testjs.log
Root cause: I edited scenario.json.erb directly, but part of it is generated or mirrored from the fragment
`planning_notes/phishing_and_social_engineering/awareness/e16/defend.json` (source of the Reuben/"You flagged" cards, and mirrored strings).
1. social-awareness-fragment-erb-parity (E16): mirror into defend.json line ~271: `flipMontageTagUnsafe` -> "Your call" and add `"flipMontageTagSafe": "Your call"`.
2. social-awareness-office-kit test 50 (ca16 "6 conditioned entries" is now 9): the three new verify-variant Reuben cards. Decide where the m5 variants live:
   put them in defend.json's conceptPanel (the kit source) so a regeneration keeps them, then regenerate the shell with apply_training_room.py --kit <outdir> (never hand-edit generated parts, diff, copy back what you mean), rebuild the ledger, and update `panelEntries: 6` to 9 at test/js/social-awareness-office-kit.test.mjs:955 (or widen the isKit regex only if the cards no longer read kit globals).
   Until that is done, a kit regeneration would drop the m5 verify cards from the erb.
Then: rerun validator --strict-social, test_kit_ledger.py, test_proof5.py, the two failing tests, and the full bin/test-js after the last commit; commit by explicit path.
Everything else in this note stands. Commit 408d8355ea is on the branch, not merged.

## UPDATE 2 (second agent, 11 Dec): kit sync done, live proof found a real bug
Branch head after this note: see `git log` (commit 96525b48db plus the note commit).
Done: defend.json mirrors flipMontageTagSafe/Unsafe "Your call" and the three m5 verify cards; defend shell regenerated with gen_e8_e17_shells.py into a scratch dir (diff was exactly those cards), copied back; `apply_training_room.py --kit` into scratch changed nothing for ca16 (full shell already matched); ledgers rebuilt unchanged; test_kit_ledger OK, test_proof5 OK (3); validator --strict-social 0 errors (24 / 23 warnings); fragment-erb-parity 20 pass, office-kit 96 pass (panelEntries 9, extraReads gained sort_e16_shared_login_req).
Live run3 (server :3107, game 21646, driver `tmp/handover/ca0/ca16-r1211-proof/run3/driver.mjs`, out/ and run.log; run_a_stale* = first try with old gate button names), Niamh tapped with a real mouse click, route "desk", full run to debrief, errs []:
- M1 "Seen, said, true": PASS. saw flag true, debrief shows "Samira said she needed to take a call while you were in the office..."
- m5 Reuben Verify: FAIL (bug, mine). Reuben was sorted Verify (r3_c_sort2_reuben_verify, "answered":"verify") but the debrief still shows "You flagged Reuben's request in the sort". Cause: `sort_<id>` is a pseudo-global that exists only inside triage truthWhen (triage-messages.js resolveTruth), never a real global, so the `=== 'verify'` cards can never fire and the `!== 'verify'` cards always do. Same applies to the defend shell copies.
  FIX (pick one): (a) simplest: delete the three verify variant cards and the `sort_e16_shared_login_req` conditions in erb, defend.json and defend shell, reword the three cards neutrally ("You caught Reuben's request in the sort"), set panelEntries back to 6 and drop the extra extraReads, regenerate the defend shell via gen_e8_e17_shells.py in scratch and diff; or (b) engine: write a real global per verdict for messageGlobals (more work, needs tests). Then re-prove the card on a new run (a verify pick and a report pick).
- M2 "Ross's pass" card: NOT proven. This run put the pass in IT returns (correct), so the card correctly did not show. Needs a second run with pass into ca16_conf_waste (proof.mjs `placeItems` pattern; change the pass row to ['ca16_ross_pass','ca16_conf_waste',/waste/i]); the card shows in the "Where it led" panel of the debrief, and the "Wrong container" toast should appear (proven earlier on :3106).
Processes: server PID 1019123 (puma :3107) killed after cmdline check; driver exited.
Still to do after the fix: merge main (`git merge main`), validator --strict-social, grep test/js and test/ for edited ids, `git fetch origin && ruby tools/check_mapping_index_drift.rb origin/main`, FULL bin/test-js after the last commit (not run this session, last full run was RED 2 fails before these fixes).

## UPDATE 3 (third agent, 11 Dec): DONE
Commit 306bef86b5: the three verify variants and every sort_e16_shared_login_req condition are gone from erb, defend.json and the defend shell (regenerated in scratch with gen_e8_e17_shells.py; diff was exactly the cards). One card per sign-in outcome, worded to be true for any sort verdict. panelEntries back to 6, extraReads back to kit_key_caught. ca16-r5-c16-fixes test now pins six neutral Reuben cards and no sort_ condition. Main merged (5e6a4ecbc1 merge commit).
Live run4 (:3108, game 21661, proofs in main tree tmp/handover/ca0/ca16-r1211-proof/run4/): Reuben sorted Verify, pass in ca16_conf_waste. "Wrong container" toast PASS; debrief shows "Ross's pass" card, "Seen, said, true" Samira line, and the neutral Reuben card. errs []. Known non-issues repeated from run3: sort1-messages and toast-w1-warn FAILs are driver artefacts.
Checks: validator --strict-social 0 errors 18 warnings; mapping drift 9 scenarios 0 failures; full bin/test-js 1577 passed 0 failed (testjs_final.log). Server PID 1965779 stopped.
Ready to ff main to the final hash.
