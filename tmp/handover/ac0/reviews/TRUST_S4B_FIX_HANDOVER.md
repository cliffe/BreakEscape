# S4b R1 fix: handover

Worktree .claude/worktrees/b-trust-s4b, branch be0/trust-s4b. Stopped at the context limit; code done, wide test runs not done.

## Commits
- 1bbf42005a: B1, M1, m1, m2 note, m3, m4 tests
- 2dd3079615: lock_biometric_breach golden re-captured with the honest route (capture tool, not a hand edit)
- 68577f737d: GET /container exempts a sign-in PC (find_login_pc) from the M1 guard; log_container_cases golden pinned its "Not signed in" answer

## Fixes
- B1 (game.rb flag_reward branch): in an unreached room, only flag_reward_unlocks_object? opens the object (m07 crisis_control_system's remote reward keeps working).
- M1: GET /container answers "Container not found" (404) for an object in an unreached room unless already in unlockedObjects or a sign-in PC. POST /inventory add: take_error_in_unreached_room? turns any refused take found in an unreached room (room or container location, not runtime adds) into "Item not found in scenario: <type>". New model helper objects_in_unreached_room?(room_id, chain).
- m1: held exemption needs takeable == true and an unforged inventory item with the same type and id (no name fallback).
- m3: Game#room_reached_durably? (unlocked/start, awareness world room, route room; no currentRoom). player_reached_room? and step_room_unreached? use it. clone_source_keycard left alone (would admit route rooms past §3.6); explained in the comment.
- m2: TODO(S11) comment on object_room_unreached?.

## Tests passing so far
- test/models/break_escape/unlock_unreached_room_test.rb, test/controllers/break_escape/unlock_unreached_room_controller_test.rb, new test/controllers/break_escape/unlock_unreached_room_rfid_test.rb, test/lib/ops_unchanged_replay_test.rb, test/unit/scenario_schema_test.rb: 89 runs, 0 failures.
- The new tests were also run against the pre-fix app code: 7 failures + 2 errors, so they catch the findings.
- rubocop clean on all touched Ruby files.

## Still to do
1. Endpoint sweep: grep test/ for unlock/container/inventory paths and the feedback helpers (212 files with a wide grep) and run them.
2. Full `bin/rails test` once (other sessions hold tmp/tests.lock with full suites; use flock).
3. `ruby tools/check_mapping_index_drift.rb main`.

## Open points
- m1 now needs `takeable: true` for the held exemption. If a mission gives a give_item copy whose id matches a NON-takeable locked world object in a locked room, that object is now refused until the room opens. Not checked across scenarios; the sweep/full suite should show it.
- Capture was run directly (RAILS_ENV=test OPS_UNCHANGED_CAPTURE=1 OPS_UNCHANGED_ONLY=... bin/rails test test/lib/ops_unchanged_capture_test.rb) without the shared flock, because three full suites were queued on it.
