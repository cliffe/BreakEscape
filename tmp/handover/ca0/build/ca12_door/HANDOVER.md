# ca12 tailgate door frame: handover

Verdict: real game bug, not a take-script artefact.

Root cause: public/break_escape/js/systems/door-gates.js `_applySprite` (close branch, about line 498). Closing a gate plays `door_side_open` in reverse. That animation runs sheet frames 1-4 (core/game.js:2034), so the reverse ends on frame 1 (ajar). The `animationcomplete` handler only reset the texture when it differed from the sheet; a side door keeps the same sheet, so frame 0 (closed) was never set. North/south doors were unaffected (door_open runs frames 0-4 and the texture reset covers them).

Fix: commit c5960e619. The handler now calls `setFrame(0)` for side doors that finished closing and are still shut.

Test: test/js/door-gates-side.test.mjs (new case, both sprites end on frame 0; a gate reopened before the reverse run ends is left alone).

Live proof (keyless server :3410, games 15022 before, 15023 after, BE_SPRITE=female_office_worker_v2): enterRoom('lobby') opens the lobby/training_room gate, walk away, wait for the close.
- Before: both sprites frame 4 open, then frame 1 shut (open=false) and stuck. Shots tmp/ca12door/before_1_closed.png, before_2_open.png, before_3_closed_but_ajar.png.
- After: frame 4 open, then frame 0 shut. Shots tmp/ca12door/after_1_closed.png, after_2_open.png, after_3_closed.png.
Session logs tmp/ca12door_session.log, tmp/ca12door_session2.log.

Other users of the path: every side (east/west) gate, so lab_physical_pentest side gates get the same fix; no scenario changed.

Checks: bin/test-js 1192 passed 0 failed; check_mapping_index_drift 0 failures; ink routes 601, 0 failed. Rails suite: see final report.
