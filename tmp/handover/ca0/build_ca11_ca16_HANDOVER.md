# Handover: caepfix ca11/ca16 build (agent stopped at context guard, 27 Nov)

## Done and committed (branch video/ca-trailers-15-01)
- d25836e22 phase 1: sheet-marker CSS width/padding, DEFAULT_SHEET column order, Ewa Kowal, extras line (model evaluateSend.extras + defaults.extras string + minigame render), result class fix, dash note (model step.dash + render), dialoguelint non-ASCII speaker regexes (4 places) + test, ca11 FULL scenario: payroll notice ['report','verify'], ifTrusted wording x2, six items (SAR item removed, dead data_rights_request flag entries removed, objective "six"), conceptPanel :496 wording, brief x2; full Tomasz ink :49/:51; ca16 FULL brief x2; ca16 full ink Anjali :44 and :49 (gated on kit_ca16_signin_choice == "lend", new VAR); tests updated (social-ca11-scoring B3 twin-only, new verify test; sheet-marker model/view tests).
- 4ec983e43: CSS full-width sheet + wrapped headers (no sideways scroll at 1280x800, taker and sender: sheetW 1084, wrapScrollX 0); tools/playtest/ca0_proofs/ca11-sheet-layout-proof.mjs; ca11-wiring-proof.mjs part v.

## Live proof done (screenshots in scratchpad .../scratchpad/shots/layout2/ : 01_taker_layout, 02_taker_dash_note, 03_sender_layout, 04_sender_result_whole_file; partv in .../shots/partv)
- Fix 1 (no sideways scroll, both modes), 10 (payroll number smk-good, extras line), 11 (dash note in call log): proven.
- Fix 3 full: part v on game 14090: notice Verify -> kit_ca11_payroll_caught true, Tomasz "You flagged Payroll's notice..." line, six items. Twin not yet.

## NOT done: PHASE 2 (CA0 sent "phase 2 go"; ca08/ca17 generator edits are in HEAD)
Sources (awareness folder planning_notes/phishing_and_social_engineering/awareness/):
- Twin ca11 text comes from gen_e8_e17_shells.py (Tomasz welcome line ~518 -> fix 6; sign-off ~525 -> fix 4 twin line; ca16 twin ink ~551 untouched) and e11/defend.json (conceptPanel "If records go astray" fix 5; ifTrusted x2 fixes 3 and 7; e11_payroll_notice accept verify; remove e11_sar_everything + "seven"->"six" + dead data_rights_request flags, as in full) and office_kits/carrholme_services.json:35 messageCaughtVerdicts e11_payroll_notice -> ["report","verify"]; episodes.json ca11 defend row override (fix 2); test_office_kit_caught_verdicts.py:76 ca11 expects ['report'] -> update + add a verify-path test.
- Method: python3 gen_e8_e17_shells.py <scratch> before and after the edit, diff the two scratch dirs (only ca11/ca16 should change; committed twins also carry kit content so do not diff against the repo), copy only intended files, then run the kit (apply_training_room.py, no args = repo mode over ALL rows; or --rebuild-ledger <scenario>). Check git status after.
- Failing now (expected until phase 2): test_kit_ledger bootstrap test (full ca11 has verify, kit says report). 183 tests otherwise pass.
- Fix 15 (work_fail pool) NOT applied: adding a shell-own chatter pool makes kit splice differ from office_kit.apply_kit because apply_kit moves `chatter` to after `resources` (key order). Place the chatter object AFTER "resources" in the scenario text (my last attempt to move it errored on a bad brace splice and was reverted; ca16 full scenario is back at HEAD). Add "work_fail": ["Why is nothing working?"] there for full ca16, and in the twin via the generator/e16 fragment. Spoken line to report: "Why is nothing working?".
- Fix 8 twin, fix 14 twin ink (twin line differs; not asked).
- Then regenerate dungeon graphs only if needed (do not commit dungeon_graph.*); rerun: bin/inklecate on edited ink, dialoguelint on all four scenarios, validate_scenario.rb on each, python3 -m unittest test_kit_ledger test_office_kit (183+), JS tests (sheet-marker x2, dialoguelint, social-awareness-office-kit, social-twin-reactions, social-ca11-scoring), ruby tools/check_mapping_index_drift.rb main. Live: ca11 twin fail-out run (three failed calls or Stop calling -> flip "missed"), reload, X part-way (ca11-wiring-proof.mjs, make a twin game via PLAYTEST_PORT=3456 tools/playtest/new-game.sh ca11_misdirected_data_defend), and twin Yusuf plays scenarios/ca11_misdirected_data/ink/yusuf_demir.json.

## Facts for the report
- Lint after the regex fix: only the three Tomasz lines were over cap (now fixed; no other new hits in ca11/ca16).
- Open for CA0: full ca11 defendIntro/mondayCard/teamBadgeTitle still mention "requests" / "send me everything you hold on me" now the SAR item is gone; dead-flag removal was my call.
- Cell layout: taker notepad now sits under the sheet (needs vertical scroll in the 800px viewport).
- Line 49 gate uses play-stage kit_ca16_signin_choice == "lend" (not the triage verdict, no global for that); non-lend, non-caught players now get no Anjali opener line there.
- Changed spoken lines: Tomasz full :49, :51 (new text per brief), twin :30 (phase 2), twin welcome (phase 2), Anjali full :44; new Niamh work_fail "Why is nothing working?" (phase 2). dialoguelint: run on all.
- Caution: apply_training_room.kit(<name>) loops all rows; check git status after any run.

## PHASE 2 (second agent, aabf79dc5), done and committed
- ca08/ca17 check: generator run to scratch before the edit gave zero diffs against the repo ca08/ca17 twins; after the edit only the ca11 twin (ink + scenario) changed.
- Twin text via gen_e8_e17_shells.py: sign-off miss_alt now "You flagged Payroll's notice, so that change was checked before Friday. Nobody told me the file had gone astray, so the six people never heard." Welcome now "...Some is routine, some goes to the data protection lead, and one was sent to catch you out. Report anything that looks wrong." (the "same day" version was 33 words, over the cap).
- e11/defend.json: SAR item, data_rights_request tell/chip/skill/tellString removed; ifTrusted "six people on the sheet were never told" and "unless someone reported or checked the Payroll notice"; conceptPanel "...so the six people whose details were on the sheet were told."; defendIntro, mondayCard, teamBadgeTitle rewritten (also in full ca11 scenario and the generator).
- office_kits/carrholme_services.json: BOTH ca11 set pieces (lines 35 and 82) messageCaughtVerdicts e11_payroll_notice -> ["report","verify"]. episodes.json: defend row override Yusuf storyPath -> scenarios/ca11_misdirected_data/ink/yusuf_demir.json (twin shell now carries it, line ~578).
- test_office_kit_caught_verdicts.py: line 76 stays ['report'] (it tests the key message e11_wrong_sam_breach, which must stay report-only); added a test that the Payroll piece accepts report+verify.
- social-ca11-scoring B3 replaced: neither variant has the SAR item, dead flags or "send me everything" wording.
- Fix 15 done in the scenario: ca16 full top-level "chatter" moved after "resources" with "work_fail": ["Why is nothing working?"]; kit splice check passes (apply_training_room --kit to scratch: no diffs). Twin ca16 not changed (no sign-in resource there).
- Checks green: inklecate, dialoguelint x4 (0 findings), validate_scenario x4 (0 errors), python unittest test_kit_ledger test_office_kit test_office_kit_caught_verdicts 191 OK, JS social-awareness-office-kit (passes now; the phase-1 failure was the verdict mismatch), social-twin-reactions, social-ca11-scoring, sheet-marker x2, dialoguelint x3 all pass, check_mapping_index_drift 0 failures.

## NOT done
- ALL live runs. Note: the twin has no play stage or flip (stages brief, defend, debrief; practice is the sender sheet), so "twin fail-out then flip shows missed" can only apply to the FULL ca11 (taker notepad: 3 failed rings, or one fail then .smk-stop "Stop calling", then flip). Plan: write tools/playtest/ca0_proofs/ca11-failout-proof.mjs on the pattern of ca11-wiring-proof.mjs part a (row-0, cell-hours, .smk-ring; requestClose for X; reload helper). Also a twin game (PLAYTEST_PORT=3456 tools/playtest/new-game.sh ca11_misdirected_data_defend): sort inbox, then talk to kit_yusuf_demir; expect "Next time I won't ask..." / "I'd have left it at Sam's delete..." (episode story) and not the old kit "Handovers go out fast..." / "Good catch on Sam's email...". Load must be under 24; headless, port 3456, one browser at a time.

## Live proofs run (27 Nov, third agent)
Scripts: tools/playtest/ca0_proofs/ca11-failout-proof.mjs (f|s|x), ca11-twin-proof.mjs, ca11-twin-yusuf-proof.mjs. Shots and logs: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/shots/failout.
- Full fail-out, three failed rings (game 14098): PASS; flip variant "Payroll didn't take it from you...", state holds after reload, no ring/launch offered.
- Full fail-out, Stop calling (game 14100): PASS, same.
- Full X after one ring (game 14101): PASS; X returns to the kiosk, reopen offers Open the notepad, a fresh scene, then landing and flip work; no page errors.
- Twin (games 14106; 14104 was a script-flow dry run): Tomasz welcome exact, six items, no send-everything item, Yusuf says "Next time I won't ask..." and no old kit lines: PASS.
- Payroll verify (item 3): not re-run, proven earlier on game 14090.
