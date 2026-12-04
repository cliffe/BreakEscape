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
