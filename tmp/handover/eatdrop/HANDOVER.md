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
