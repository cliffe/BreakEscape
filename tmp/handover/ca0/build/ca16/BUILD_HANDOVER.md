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


## Update (run 2, stopped at the context limit)
Merged main (ad5382c02) at 01ac31879: clean, no conflicts; mapping drift check passes (nothing of ca16 mappings changed yet).
Commits: slice 3 (E2 flipMontageWorld) 892ba9a57; slice 2 leftovers 6ab5615c7 + 484152a4d (test_receptacle_drop fixture, validator, schema).

### Done
- E2: montageProps(episode, choices, { globals, evaluate }) in episode-model.js (no new import); runner passes evaluateActionCondition; schema `flipMontageWorld`; test/js/episode-montage-world.test.mjs (7 pass); social-episode-sandbox 19 pass.
- scenarios/test_receptacle_drop (one room tr_room, 3 items, 3 receptacles, accepts filter, two receptacles 0.6 tiles apart, world beat tr_desk with set_costume ross/clear_costume, flipMontageWorld gated on tr_on). Built from ca16's social block (ca16 -> tr rename). Validator 0 errors 0 warnings. No Hacktivity name clash.
- Full bin/test-js: 1180 pass, 1 fail (m01-decode-task: its `bin/rails runner` child failed; environmental, not from this work). No ERR_MODULE_NOT_FOUND anywhere, so no further copy-list entries needed (episode runner already lists global-condition.js).

### Plan was wrong in the code
1. Validator did NOT honour `sprite` on custom types (plan section 8 said it reads sprite||type). Fixed: validate_scenario.rb accepts type == item id when `sprite` names a picture in assets/objects.
2. Schema `actions` items lacked `costume`, `item`, `roomId`, `roomIds` (unknown-field warnings). Added.

### Open
- test/unit/validate_custom_item_type_test.rb (4 tests): 3 fail. Validator works when run by hand on a copy dir with mission.json (error appears for tr_typo), but the test's Open3 run does not show it; cause not found (check output of the spawned run; try `chdir: ROOT` removed, or the scenarios dir name check). Fix before relying on it.
- Ruby tests queue behind other sessions' flock: use background + poll.
- Slices 4-5 not started. Layout facts for the open plan (room 20x10 tiles, 32 px; tilemap tables at tiles (1.5,5) (5.75,5) (10.75,5) (1.5,8) (5.75,8); ca15's Tarrowby open plan uses the same layout: PCs at (5.75,3.5) and (2,6.5), cooler (9.5,7), kettle (14,7); Joanne at (5.75,5.2)). Which tilemap gid is the copier is unconfirmed: render before placing the tray item and Sofia's tile. ca15 erb 1524-1740 is the NPC/needs/object model. Quayholt wording after main's swap: "training exercise", "the attacker".
- Edits to ERB should be text splices (the file mixes compact and expanded JSON; json dump would reformat the whole file and clash with the copy branch).
- Everything in plan sections 3-3b, routes, live proof (none of steps a-h run), render check of stairwell door/exit sign.
