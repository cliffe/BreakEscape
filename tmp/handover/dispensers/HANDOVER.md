# Dispensers (coffee / water / fridge) — handover 1

Branch feat/coffee-water-dispensers, worktree .claude/worktrees/b-dispensers. Live server port **3404**
(PLAYTEST_PORT=3404 for tools/playtest/new-game.sh). Scope includes the user's addition: a fridge gives cake or
pizza at random, chosen by the server.

## Done
- `lib/break_escape/dispensers.rb` (committed, untested): kinds, item table, resolve(scenario, id) for
  scenario objects (HidingSpots.find_object) and Tiled decor ids `<roomId>_<image>_<tiledId>` checked against
  the map file (public/break_escape/assets/rooms/<room type>.json, cached by mtime), item_for(kind, rng:),
  held?(inventory, kind), dispensed_id?. `Dispensers.rng=` for deterministic tests. Autoloaded (engine.rb
  adds lib/ to autoload_paths).

## Findings
- Scenario dispensers: `coffee_station` (lab open_plan, room type room_lw_accounts, id coffee_station, sprite
  coffee_station1, has needs affordance caffeine). Lab staff kitchen P2 (room_lw_kitchen): fridge `p2_fridge`
  is type notes + readable (rota clue) with sprite qdc_fridge1; kitchenette qdc_kitchenette1 is dressing only.
- Tiled decor dispensers: room_lw_kitchen.json has water_cooler1 (Tiled id 61, layer items) and kettle1 (52,
  table_items) → the lab's water proof is the kitchen cooler. room_lw_front_desk.json has water_cooler1 (92).
  Full list across maps came from a gid→image script (scratchpad placed.py; reuse HidingSpots.tiled_image_name).
- Office presets (public/break_escape/js/data/office-presets.json): coffee/kettle/cooler/fridge preset ids;
  server reads them in lib/break_escape/access_work.rb.
- Art: cake1.png and pizza_boxes1.png exist. **No glass-of-water art** (office-misc-cup4 is a red tea glass,
  used as the stand-in for now; report the gap, generate nothing). Coffee uses office-misc-cup2 (mug).
  uni_fountain1 is a wall drinking fountain; drinks_vending1 is an espresso vending machine; hot_water_boiler1.
- Consumables: public/break_escape/js/systems/consumables.js. Types cake1 (20), pizza_box* (25), coffee (15)
  already heal and use 'eat_snack'/'drink_gulp'. Need to add `water_glass` to DEFAULT_HEAL_BY_TYPE
  (/^water_(bottle|glass)/) and DRINK_TYPE. test/js/validator-lock-step.test.mjs:260 compares the consumable
  list with the validator; update that side too.
- Server inventory: games_controller.rb validate_item_collectible (~3800) accepts decor cups with no check.
  A client POST /inventory add of {type:'coffee', id:'dispensed_coffee'} fails naturally ("not found in
  scenario"), but add an explicit refusal via Dispensers.dispensed_id? and test it.
  Game#add_inventory_item! (game.rb:739), remove_inventory_item! (870). has_key_in_inventory? (~889): add
  `next false if item['dispensed'] == true`. restamp_item_credential!: dispensed ids are not scenario ids, so no stamp.
- Room reach on the server: Game#player_reached_room?(room_id) (game.rb:568). The server has no position, so
  "in reach" = dispenser's room reached; the client enforces interaction range.
- Client delta path: inventory.js applyInventoryDelta({added}) (window.applyInventoryDelta, used by
  network-links.js) adds server-built items with _serverAdded (no second POST). Consumed items leave via
  consumables.js removeInventoryConsumable (POST inventory remove).
- Harness risk: test stubs replace consumables.js with only a few named exports (pickup-then-interact-refusal,
  observation-display, inventory-drop-label...). So do NOT add new named imports to interactions.js or
  rooms.js. Use window hooks: a new no-import module `systems/dispensers.js` imported statically by
  core/game.js (like plant-hiding.js at game.js:69), setting window.dispensers.

## Plan (remaining)
1. Server: `Game#dispense!(id)` (new concern file app/models/break_escape/dispensers... or in game.rb):
   resolve → 404 unknown/not a dispenser; player_reached_room? false → 403; held? → 200 {success:false,
   held:true, kind, message:'You already have one.'}; else item_for, add_inventory_item!, 200 {success:true,
   kind, added:[item], removed:[]}. Controller action `dispense` (params[:dispenser_id]), route
   `post 'dispense'` in config/routes.rb near `wear`, add :dispense to set_game before_action list
   (games_controller.rb:35-39), GamePolicy#dispense? → show?, add `dispense?` to the list in
   test/unit/break_escape/policy_test.rb:125.
2. Client `systems/dispensers.js` (no imports): DISPENSER_KINDS mirror; kindOf(sprite) (scenarioData.dispenses,
   sprite, type, officeType, decor texture key / imageName); claims(sprite) = kind and no role fields
   (readable/text/contents/triggerOnInteract/onInteract/actions); use(sprite) POSTs /dispense with
   dispenser_id = scenarioData.id || objectId, applies window.applyInventoryDelta, toasts "You pour a coffee." /
   "You fill a glass of water." / "You take a cake/pizza from the fridge." and the held notice; syncRoom(roomId)
   marks decor dispensers interactable (rooms.js: add `window.dispensers?.syncRoom?.(roomId)` beside
   plantHiding.syncRoom at rooms.js:1041 and game.js:2279); label(t, text) suffix for ui/info-label.js targetText.
3. interactions.js: after the action-menu line (`maybeShowObjectActionMenu`), add
   `if (window.dispensers?.claims?.(sprite)) { window.dispensers.use(sprite); return; }`.
   action-menu.js objectActions: built-in pair for a readable dispenser (lab fridge p2_fridge): "Read it"
   (runDefaultInteraction) + "Take something to eat" (window.dispensers.use).
4. Design choices: one held per kind (coffee, water, fridge food); player use never waits on or joins the NPC
   queue and doesn't change NPC needs; NPC use unaffected. No spoken text (toasts only).
5. Tests: test/unit/break_escape/dispensers_test.rb (kinds, decor map check, stubbed rng picks both cake and
   pizza, JS/Ruby list parity), test/controllers/break_escape/dispense_test.rb (pattern: pin_dust_test.rb with
   create_access_game; unreached room 403, unknown/hostile ids 404/400, held limit, client add of
   dispensed_coffee refused, fridge picks with Dispensers.rng stub), test/js/dispensers.test.mjs.
6. Live proof on :3404 in lab_physical_pentest: coffee_station (open_plan), water cooler decor in P2
   (`P2_water_cooler1_61`), fridge p2_fridge via the menu, each item drunk/eaten (sound, gone). Stub
   Dispensers.rng isn't reachable live: interact repeatedly (drink between) until both cake and pizza appear.
   Screenshots to tmp/handover/dispensers/. bin/rubocop on touched Ruby. No db: tasks.

# Handover 2 (2026-11-30)

## Done (committed on feat/coffee-water-dispensers)
- cb44e3188 server + client: app/models/break_escape/dispenser_use.rb (Game#dispense!: 400 bad id, 404 not a
  dispenser, 403 room not reached, 200 held:true notice, 200 success with added:[item]); include in game.rb;
  has_key_in_inventory? skips item['dispensed']; controller `dispense` (games_controller.rb, before pin_dust) +
  set_game list; inventory add refuses Dispensers.dispensed_id? (422, before validate_item_collectible);
  route post 'dispense'; GamePolicy#dispense?; policy_test DEVICE_ACTIONS. Client systems/dispensers.js (no
  imports, window.dispensers = dispenserHooks); hooks: core/game.js import + start-room syncRoom, rooms.js
  syncRoom, interactions.js claim after plantHiding, action-menu.js readable-dispenser pair (Read it / Take
  something to eat), ui/info-label.js label suffix; consumables.js water_(bottle|glass) + DRINK_TYPE (validator
  reads the JS file, so no separate list to edit).
- b123ef313 Ruby tests: test/unit/break_escape/dispensers_test.rb, test/controllers/break_escape/dispense_test.rb.
- next commit: JS test test/js/dispensers.test.mjs + dispenserHooks export; then action-menu fix (isInventoryItem
  treats takeable:false as held, so not used for the fridge pair).
- Results: rails (dispensers, dispense, policy) 62 runs 0 F/E; bin/test-js dispensers, action-menu,
  consumables, validator-lock-step 4/4 files pass; rubocop 9 touched files, no offences.
  Recipe: BUNDLE_PATH=<main>/vendor/bundle RBENV_VERSION=2.7.8, rails tests under
  `flock -w 400 <main>/tmp/tests.lock bin/rails test ...`. rubocop works the same way (train-check uses 2.7.8 too).

## Open (in order)
1. BE0 extra: focused test scenario scenarios/test_dispensers/ (copy layout of another test_* scenario):
   a room with a coffee_station object, a room on room_lw_kitchen (decor water_cooler1 id 61 -> decor id
   `<roomId>_water_cooler1_61`) and a readable qdc_fridge1 object. Validate with scripts/validate_scenario.rb.
   Grep Hacktivity test/ before renaming any scenario. No eventMappings added so far (if any: append last,
   run tools/check_mapping_index_drift.rb main).
2. Live headless proof on :3404 (start-keyless-server.sh 3404; PLAYTEST_PORT=3404 new-game.sh lab_physical_pentest
   and the test scenario): coffee_station, P2_water_cooler1_61, p2_fridge menu (cake and pizza each once:
   eat between takes), each consumed from inventory (sound, item gone), hold notice, fridge "Read it" shows
   the rota. throttleFps(20). Screenshots here. Not yet checked live: that decor sprites in room.objects are
   reached by the click/E path once interactable=true (cups use the same path, so likely fine).
3. `git merge main` (T456 landing), re-run the tests above, report final hash.
4. Report: office-misc-cup4 (red tea glass) stands in for the missing glass-of-water art.

# Handover 3 (2026-11-30)
- scenarios/test_dispensers/ added (room "kitchen" on room_lw_kitchen: coffee_station, Tiled cooler id 61, readable fridge); validator 0 errors. new-game.sh cannot make a game for it (no Mission row; none added by instruction), so the live proof ran in lab_physical_pentest only.
- Live proof: tools/playtest/dispensers-live-proof.mjs, run on a fresh game made with `new-game.sh lab_physical_pentest --unlock open_plan --unlock P2 --unlock hall --unlock reception` (the server refuses a dispense in a room it has not seen unlocked, so the placement shortcut alone gives 403). All checks pass, 0 page errors; log + screenshots in tmp/handover/dispensers/live/.
- main had not moved (git merge main: already up to date). Offline checks passed: test-js 4/4 files, rubocop 9 files clean, mapping drift 0 failures. Rails dispenser tests were waiting on the shared tests.lock (another full suite held it).

# Handover 4 (2026-11-30): security-review fixes
- Merged main 90fc11b7d (20f5b5d08, clean).
- M1: `dispense` is on the with_game_lock list (games_controller.rb around_action); with_lock reloads the row, so the
  hold check and save see writes that committed after set_game. game_state_locking_test STATE_WRITERS now lists
  `dispense!` (the static guard had missed it). Tests inject a commit right after Game.find returns.
- m1: the held answer carries `item` (the server's held copy); dispensers.js applies it as a delta when the tray
  lacks it, so a retried 5xx whose first try committed still shows the item. Retry kept.
- m2: decor ids resolve through HidingSpots.drawn_decor (decor_spots is now its plant filter): items/table_items
  only, start-item skip, no-position takeover. map_has_object? removed.
- m3: server role rule Dispensers::ROLE_FIELDS / READ_ROLE_FIELDS / offered? mirrors dispensers.js offers()
  (claims or readableKind); OUT_OF_PLAY_FIELDS (active/visible/interactable false) on both sides. Parity test
  compares the three lists.
- Not acted on: drawn_decor's takeover rule is an approximation of core/rooms.js. The client matches every
  scenario object (position or not) by as-type, then type; and it hides every Tiled item with the same image
  name as one taken over. So a positioned scenario fridge's Tiled twin still resolves on the server. The
  rule is shared with plant hiding, so a change needs its own review.
- Live proof: tools/playtest/dispensers-live-proof.mjs now writes <mode>-summary.json (FULL_LOG=<file> for the
  full log). Lab run on game 14708: 24/24, 0 page errors.
- Results: rails (dispensers_test, dispense_test, policy_test, game_state_locking_test, hiding_spots_test) 91 runs, 548 assertions, 0 F/E/S; test-js dispensers 16, action-menu 17, consumables 21, validator-lock-step 59, all pass; rubocop 7 files clean; mapping drift 0 failures.
