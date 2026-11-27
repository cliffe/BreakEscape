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
