# Slice 3a handover (Sonnet builder, stopped at context guard)

Worktree b-ca-lookup-build, branch feat/ca-lookup-build, merged main a02cc04409 (main had not moved at last look).

## Done and committed (in order)
- 6144291a4c test_ca_step_aways: aim attacker_beat_aim, task meet_courier, tcs_beat_on set on episode_world_beat (index 5, same index), complete and skip mappings appended last on ep_host. test/js/ca-step-aways-routes.test.mjs plus helper test/js/helpers/mapping-sim.mjs (replays rendered eventMappings against the real ObjectivesManager). 4 routes pass.
- a0e7c51e42 ca20: attacker_morning_aim (order -1, first), task plant_the_box, trap role attack and scene for cafe, labels (Go/Skip/Back/Time), set_trap mapping gets setGlobal ca20_trap_on (same index), conclusion body replaced, ca20_trap_on declared. Two mappings appended last on zainab_hussain (complete on ca20_twin_guest, skip on ca20_trap_done && !ca20_twin_guest); Zainab had 31 mappings before, so new indexes are 31 and 32. test/js/ca20-attacker-morning-routes.test.mjs passes (9).
- 53334910dd ca15: red_team_drop_aim and both tasks active, titles start "When the kiosk sends you:", beat heading/body/labels, role attack, worldBeatWaiting names the new Back label, skip mapping appended last on nilesh_solanki. test/js/ca15-drop-aim-routes.test.mjs passes (8).
- Two ledger resync commits (office_kits/ledger/ca15_shadow_it.json, ca20_remote_and_mobile_working.json). The plan did not mention these: the kit's key ledger counts the host's mappings (Nilesh in ca15, Zainab in ca20), so any appended mapping needs apply_training_room.py --repo ../../.. --rebuild-ledger <shell> (run from planning_notes/phishing_and_social_engineering/awareness). test_proof5.py then reports OK.

## Checks already green
validator --strict-social 0 errors on all three scenarios; scenario_ending_bypass_test 3 runs 0 failures; check_mapping_index_drift main: 2 scenarios, 0 failures (run before the ca15 commit and ledger commits: re-run); ca20 ink routes r1-r9 all met; test_proof5 OK.

## Not done
- Full bin/test-js and full Rails run were started in the background writing /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/s3a_js.log then /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/s3a_rails.log (SCR = scratchpad). Read them; if absent or incomplete, re-run both (rules in RULES.md).
- Re-run check_mapping_index_drift and ruby tools/check... after any main merge; run git log main -3 and merge if moved.
- Live proof (browser slot B, port 3480-3499, BE_SPRITE=female_office_worker_v2): not started. Plan: copy scratchpad/ca0_slice0/probe.mjs pattern (playwright from the repo-root node_modules, helpers tools/video/takes/ca12/_ca12.mjs and ca15/_ca15.mjs toWorldBeatPanel). Screenshot the objectives panel (#objectives-panel) at spawn and the beat card; Skip game: press .epr-carry-on, then drive window.setGlobalVariable('<state>_defend_complete', true) to complete the last required task and confirm no ending warning and the conclusion screen; Go game: press .epr-look-up and check ca20_trap_on / the host chat opens; engagement (ca20_twin_guest, ca15 stick drop) can only be simulated cheaply, say so in PROOF.md.
- Time lines are estimates ("About 3 minutes" trap, "About 4 minutes" cafe from the 240 s cap, "About 3 minutes" ca15 drop); slice 0 did not measure them. Say so to CA0, or measure on a real Go run.
- PROOF.md not written.
- No kit run into scratch beyond test_proof5 (which does one); no rubocop needed (no Ruby touched).

## Plan vs erb mismatches
- Plan l.801 / l.1504 / l.1066-1083 line numbers were stale; matched by content.
- ca20 strings had worldBeatTrap text without Go/Skip keys; ca15 already had worldBeatGo and the "Drop the stick" label from slice 2.
- Ledger resync (above).
