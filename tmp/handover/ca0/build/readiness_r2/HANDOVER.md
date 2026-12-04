# readiness_r2 handover (branch fix/ca-readiness-r2, worktree b-ca-r2)

## Done (code and unit tests, 3 commits on 9417edd9f; main merge was "Already up to date")
- cd0d4a8c8a  09-1 + 09-2. New opt-in scoring.tellsCreditedByVerdict:["push"] (triage-scoring.js, schema, validate_social/triage.rb, minigame answers carry tellsCredited, debrief-view shows it as Spotted). Set on ca09_passwords, ca09_passwords_defend and fragment e9/defend.json. Debrief "A password for free" and the Chidi sections rewritten to cite only Colin's forum password and Chidi's note (full) or generic (defend, in sync with fragment).
- 2b01d7a091  12-1 (30s no-vest hint now names the kit bag in the training room; wear_hivis task title says take it from the kit bag and that it gets past the door), 12-2 (hint action added to the existing episode_step_away mapping, no new mapping), annual: scoring.kindPoints push phish delete:60 + tellsCreditedByVerdict, sign-in prompt feedback cites only on-screen facts (ca_annual_2027_defend). test/js/social-ca09-push-credit.test.mjs covers ca09 x2 and annual.
- 44c39308b4  17-1 (_showResults scrollIntoView after Run, test in social-shared-desk-week.test.mjs), Wednesday tab nowrap and wider cells, "sheet has five lines" -> "your week has five calls", "until restart" removed (prompt + option label) in ca17 defend erb and e17/defend.json. Note: test fixture shared_desk_week_params.json still has the old copy (independent copy, left alone).
- The two targeted JS tests pass.

## Not done
- Validator --strict-social on ca09_passwords, ca09_passwords_defend, ca12_visitor_tailgater, ca_annual_2027_defend, ca17_acceptable_use_defend (commit own regenerated dungeon graphs, copy others to tmp/delete/ then restore).
- Full bin/test-js, Rails suite, check_mapping_index_drift, test_proof5.py, ops-unchanged/parity re-record for the 5 scenarios (read the diff), run gen_e8_e17_shells.py parity check if test_proof5 flags e9/e17 fragment drift.
- Live proof (09-1, 12-2, 17-1) in slot e or d at 1920x1080 and 1366x768; PROOF.md plus shots here. Not attempted: no slot probed.
- Verify the 12-2 hint action fires together with setGlobal on that mapping (never run live).

## Skipped minors
09-3 (guess button below fold), 09-4 (location/time tick option; mostly moot now that a correct push verdict credits the tell), 17-2 "Defend card repeats", "52% unexplained", 12-3, ca_annual AN-2..AN-4 (per CA0).

## Voiced lines
None touched. The annual push reportReply wording changed ("reset the password") and is a triage reply, not ink. Other sets (ca03, ca08) share the e3_push_early message copy and still say "asleep / your password": proposed same rewrite, left for a later batch.

## Checks run 4 Dec (CA0 checks agent), on a2b6a9b303
- Validator --strict-social: all six scenarios 0 errors (ca09_passwords 8 warn, ca09_passwords_defend 10, ca12_visitor_tailgater 8, ca12_visitor_tailgater_defend 5, ca_annual_2027_defend 0, ca17_acceptable_use_defend 10). Only ca17's own graph changed: committed as a2b6a9b303 (dungeon_graph.html/.md). No other graphs touched.
- Main merge: no-op (main 9417edd9f8 already an ancestor).
- bin/test-js: 1301 passed, 2 failed of 1303. Failing: social-awareness-office-kit.test.mjs (3 subtests: pin says ca_annual_2027_defend/scenario.json.erb changed, needs owner yes; ca12_visitor_tailgater host mapping on episode_step_away differs from tool export, and carries an 'actions' field outside the allow-list, from 12-2); social-triage-choice.test.mjs test 16 "a set with no choice message scores and reads as before" (result has an extra tellsCredited:false field from 09-1).
- Rails: 7156 runs, 230315 assertions, 1 failure, 0 errors, 6 skips. The failure is AwarenessProof5PythonTest#test_proof5_regeneration_reproduces_HEAD (same cause as proof5).
- check_mapping_index_drift main: MAPDRIFT-CHECK 5 scenarios, 0 failures.
- test_proof5.py: 2 of 3 fail. test_differences_are_named (4 != 2: the kit ledger rejects the ca12 step_away mapping, "shell edited by hand or out of step; run --rebuild-ledger after checking"). test_head_passes_and_checkout_untouched (same ledger error, plus scenarios/ca09_passwords_defend/scenario.json.erb differs from HEAD in bytes).
- Not re-recorded: the ledger rebuild would bless an 'actions' field that the kit test forbids, and the pin change needs the owner's yes. Both are decisions, not mechanical fixes.
- Live proof (a) ca09, (b) ca17, (c) ca12: NOT attempted. No server started on 3468, no browser slot taken, no PROOF.md. Budget ran out first.

## Next (owner or CA0 decisions)
1. Owner yes on the awareness pin for ca_annual_2027_defend and ca09_passwords_defend (kit test 2, proof5 byte check).
2. Decide the ca12 step_away mapping: drop the 'actions' field (12-2 hint wired another way) or extend the kit allow-list. Then rebuild the ledger and re-run test_proof5 and office-kit tests.
3. Fix triage-choice test 16 expectation or make tellsCredited omitted when unset (09-1 scoring change).
4. Then rerun bin/test-js, the Rails suite, and the live proofs (a) to (c).

## Fixes 4 Dec (CA0 fix agent), suites run on 6c66f95ac9
- ca12 step-away: the hand-added `actions` hint on the host's episode_step_away mapping was removed (the shell's own stepAway card, "Before the debrief / Watch the studio", already carries that copy; the kit supports only `stepAwayBark` and the card). The shell then matched the kit: `apply_training_room.py --kit` ran over every shell with no differences and no ledger error, so no ledger rebuild was needed. Allow-list untouched.
- triage-scoring.js: `tellsCredited` is now written to a per-message result only when `scoring.tellsCreditedByVerdict` is set; test 16 passes unchanged.
- ca09_passwords_defend: HEAD had `tellsCreditedByVerdict` compacted to one line by hand; the generator writes it expanded. Shell replaced with the generator's output (only that hunk).
- Validator --strict-social: ca09_passwords 0 errors 8 warn; ca09_passwords_defend 0/10; ca12_visitor_tailgater 0/8; ca12_visitor_tailgater_defend 0/5; ca17_acceptable_use_defend 0/10. Working tree clean after (graphs unchanged).
- bin/test-js: 1300 of 1303 on the full run; bark-silence-at-ending and npc-needs-slots failed under load (validators and proof5 ran alongside) and pass alone (plain node, rc 0); social-awareness-office-kit: 89 pass, 1 fail, the pin subtest "every pinned file is byte-identical to HEAD ... changed: scenarios/ca_annual_2027_defend/scenario.json.erb" (awaits owner).
- Rails: 7156 runs, 230313 assertions, 0 failures, 0 errors, 6 skips.
- check_mapping_index_drift main: MAPDRIFT-CHECK 5 scenarios, 0 failures. Main 9417edd9f8 is an ancestor; no merge needed.
- test_proof5.py: Ran 3 tests, OK.
