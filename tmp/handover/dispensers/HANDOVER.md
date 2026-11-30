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
