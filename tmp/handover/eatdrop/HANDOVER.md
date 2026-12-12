# Eat/Drop fridge food: handover (stopped at the 150k soft limit)

Worktree .claude/worktrees/b-eatdrop, branch feat/fridge-food-eat-drop (cut from 021db4333).

## Design (revised brief: Drop PLACES the food for NPCs, not discard)
- lib/break_escape/dispensers.rb: fridge cake/pizza now carry droppable:true and the placed-cake/pizza affordance+magnet
  (cake tempt 45 / pizza tempt 60, servings 2). New DROP_ID_SEPARATOR '__drop_', minted_id_for(id), dispensed_id? now also
  true for "dispensed_food__drop_<token>".
- app/models/break_escape/game.rb (player_drop branch of add_item_to_room!): held lookup by minted_id_for(client id);
  a dispensed copy is stored takeable:false under the client's unique drop id.
- public/break_escape/js/systems/item-drop.js: a dispensed item drops under "<id>__drop_<token>", world sprite not takeable,
  persistDrop's inventory remove names the held id (worldData.heldId). No new static imports.
- Menu needed no change: droppable magnet consumable already gives "Drop here", "Eat", "Examine". Pickup: refused (not takeable,
  inventory add of a dispensed/dropped id stays 422). Held = "in server inventory", so remove (eat or drop) frees the kind.
- Coffee/water unchanged. Drink/Drop for them = add 'droppable' => true to their DISPENSED_ITEMS entries (one field each); the
  JS menu then shows Drink, Drop here, Examine (tested). Not enabled.

## Done
- Commit 1 (4 files): lib, game.rb, item-drop.js, test/controllers/break_escape/dispense_test.rb (new drop tests).
- test/js/inventory-menu.test.mjs: 4 new tests (46 pass, run directly). UNCOMMITTED.
- tools/playtest/fridge-drop-live-proof.mjs written. UNCOMMITTED. Evidence in tmp/handover/eatdrop/live/ (screenshots drop-*.png, summary.json).

## Live proof (game 14743, port 3407, lab_physical_pentest --unlock P2) result
Works: take cake (P2 fridge), tray menu = 1.Drop here 2.Eat 3.Examine, drop in open_plan -> sprite id dispensed_food__drop_*,
takeable false, tray emptied, second and third takes from fridge succeed, Eat plays eat_snack and empties tray, 0 page errors.
Script check bugs to fix (not game bugs): menu labels have "1." prefix; tray count must filter dispensed items (tray holds phone etc.).
OPEN: npc-needs logged magnet_placed then magnet_unreachable (reachable empty) for the drop in open_plan; hampshire, lord, pierce
logged magnet_seen but no magnet_serving in 150 s. Find out why (needs hunger/social low? _roomForbidden? tempt? needs clock at 20fps;
compare with test_needs_sims cake drop). Not yet shown: NPCs walking to and eating. Run on lab_physical_pentest, maybe longer or
check which NPCs have hunger need; a drop in another room (reception/hall) may do.

## Not yet seen / to do
- Ruby run (flock) of dispense_test, dispensers_test, game_state_locking_test was started in background; log /tmp/claude-1000/rt1.log was
  empty when last checked (waiting on shared lock). Re-run; fix any failure. dispensers_test may need updating for new constants.
- Full bin/test-js, bin/rubocop (lib/break_escape/dispensers.rb, game.rb, dispense_test.rb), ruby tools/check_mapping_index_drift.rb main: outputs not seen.
- Update dispensers.js header comment ("plain consumable") to mention drop; update the stale test 'a player_drop of a dispensed item is
  refused' only if it fails (coffee drop is still refused, so it should pass).
- Copy final screenshots into tmp/handover/eatdrop, `git add -f`, commit explicit paths.
- Stop the server on :3407 (tools/playtest has a stop script or kill the pid in tmp/keyless-3407.log neighbours) when done.

## Update (second agent)
- CAUSE of "NPCs don't eat": lab_physical_pentest staff (hampshire, lord, pierce) had only work/caffeine needs. onItemDropped
  (npc-needs.js ~:939) lists NPCs whose needs include a need the magnet satisfies (hunger/social); none did, so magnet_unreachable, and
  _magnetsFor (~:1006) skips a magnet whose satisfies is not one of the NPC's needs. Not a drop-cell, takeable or __drop_ issue.
- FIX (scenario only, no engine change): hunger need (decay 0.5/min, urgentAt 20, initial 60) on the three NPCs, plus snack_machine
  (open_plan, 16,7; satisfies hunger) because the validator errors on a need with no source. test/js/lab-fridge-food-hunger.test.mjs.
- Live proof game 14746: hampshire and lord serving_taken/used the dropped pizza; screenshots tmp/handover/eatdrop/live/. Proof script fixed.
- ops-unchanged fixture re-recorded for lab. Full bin/test-js: 1176 pass; m01-decode-task fails only without BUNDLE_PATH (env), passes with it.
- Rails run log /tmp/claude-1000/rt2.log (queued behind shared lock). Server on :3407 stopped.

## Paused for production deploy (coordinator request)
- Queued Rails run (rt2, dispense_test + dispensers_test + game_state_locking_test + 11 lab tests) CANCELLED before it started; no Rails result yet.
- Server on :3407 already stopped. No browser runs active.
- To resume after the deploy: run, under the shared lock, `bin/rails test test/controllers/break_escape/dispense_test.rb test/unit/break_escape/dispensers_test.rb test/controllers/break_escape/game_state_locking_test.rb $(grep -rl lab_physical_pentest test/controllers test/unit test/lib)` with BUNDLE_PATH/RBENV_VERSION as in the brief; record counts; commit.
- Everything else done: see Update section above. JS full run 1176 pass; rubocop clean; drift 0 failures.

## Resumed (third agent, 1 Dec)
- Merged main 20d532da0 (d83b1e240); only the ops-unchanged fixture conflicted, took main's and re-recorded the lab entry.
- Snack machine moved: it overlapped the photocopier (544..579 x 192..238) and its south approach was the floor edge. Now at (17.7, 0.44) on the open_plan back wall, east end, useFrom dy 1.5. Shots: tmp/handover/eatdrop/live/open_plan_east_before.png / _after.png.
- Fresh live proof game 14764: 9/9 pass, 0 page errors; pierce and hampshire serving_taken then used. JS 1179/1179, rubocop clean, drift 0 failures.
- Rails run queued behind other sessions' runs (log in session scratchpad); result in the final report. Server :3407 stopped.

## Security delta fixes (1 Dec)
- Server frees the held dispensed item in the drop (game.rb add_item_to_room!), requires __drop_ ids, refuses a reused id, caps 5 drop copies per room (oldest evicted with droppedItems id and servings global); remove_object of a drop copy forgets it fully. Client: item-drop.js evictOldDrops, npc-needs removeMagnet deletes the servings global.
- Live proof game 14769: 10/10, 0 page errors, new check "server no longer holds the food after the drop" (client remove held back via page.route).
