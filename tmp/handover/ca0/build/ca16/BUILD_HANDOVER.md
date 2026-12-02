# ca16 build handover (stopped at the 150k soft limit)

Worktree .claude/worktrees/b-ca16-r2, branch feat/ca16-design-r1. `git merge main` ran clean (merge commit b14955f9f, no conflicts).

## Done
- bd0c1bbdf slice 1 (room): build_aw_rooms.py generalised (OPEN_PLANS dict, `quayholt_open_plan` target; Tarrowby output byte-identical per --check), room_quayholt_open_plan.json + _20.png, game.js loads, desk-footprints allow-list, scenario: `open_plan` room (empty npcs/objects, lighting copied from ca15) and training_room east connection. Validator 0 errors. desk-footprints test 11 pass.
- 36e863dd6 slice 2 (E1 receptacles): systems/receptacle-drop.js (pure), inventory-menu.js wrapper (`put:<id>` entries before Drop here, new `putInventoryItem` re-export, icon), item-drop.js `putInventoryItem` (uses window.sendInventoryRemove, emits item_dropped with `into`), `receptacle` in scenario-schema.json, copy list in test/js/helpers/lock-step-real-stack.mjs. Tests: receptacle-drop 6, inventory-menu 51 (5 new), item-drop 30 (2 new), lock-step suites 181, all pass.

## Not done (in plan order)
1. Slice 2 leftovers: scenarios/test_receptacle_drop focused scenario (grep Hacktivity test/ for name clash first), validator check on custom-type items, live proof step b.
2. Slice 3 (E2): flipMontageWorld in episode-model.js montageProps (+ runner passes globals/evaluator), tests, montage in focused scenario.
3. Slices 4-5: everything in the scenario/ink/mapping work (disguises, both Ross records, NPCs, objects, globals, Anjali 8-80, timers, stepAways, strings, aim, four ink files, ledger rebuild, routes r1-r6 with the async-main route.js, check_mapping_index_drift). Dressing of the open plan (copier tray tile, stairwell tile in front of door at about 9.4, 2.9) not yet placed; the stairwell prop used is m10_service_door1 at (300,64) with exit_sign1 at (284,40), unviewed in a render.
4. Live proof (port 3461 if free, BE_SPRITE=female_office_worker_v2), slice 6+ per plan section 10. Unit test for whenPerceivable, exchange test, objectives tests, train-check.sh.

## Findings
- `build_aw_rooms.py --check` (all companies) reports DIFFERS for the six per-company training rooms (brightwell, tarrowby, quayholt, merrin_sallow, carrholme, merrin_lobby). Not caused by this work (build() untouched); the open-plan checks say same.
- Plan says to add the receptacle-drop copy-list entry only to lock-step-real-stack.mjs: confirmed, other harnesses load from disk.

## Gotchas
- Sound and toast in putInventoryItem use w.playUISound('item') and w.gameAlert; no Ruby change.
- Plan fix needed: none found yet in the plan itself.
