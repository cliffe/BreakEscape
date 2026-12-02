# ca20 merge of main (resolution notes)

Merged main (4015823a0) into feat/ca20-cafe. Five conflicts.

1. episode-model.js. ca20 `worldChoices` / `worldSandboxRecap` (a beat's own `world.optionGlobal`) and ca16 `worldMontageBeats` (strings.flipMontageWorld, condition-gated extra montage beats) are different mechanisms: ca20 maps a card beat to a global holding the chosen option id, ca16 appends extra beats chosen by conditions. Kept both. `montageProps` third argument now accepts either form: a bare globals object (ca20 callers/tests) or `{ globals, evaluate }` (ca16 runner/tests). It is the options form when the object has an `evaluate` function or a `globals` object; otherwise it is read as globals. Globals feed `worldChoices` in both forms, `evaluate` feeds `worldMontageBeats`. No scenario key renamed.
2. episode-runner-minigame.js. Took main's call (`{ globals, evaluate: evaluateActionCondition }`); with the model change above it serves ca20 world choices too. Both `worldSandboxRecap` (ca20) and the ca16 imports stay.
3. inventory-menu.js. `inventoryMenuFor` now builds the base menu, adds ca20's "Wi-Fi" lead entry (held item with wifiPanel), then inserts ca16's "Put in <label>" entries before "drop". Both applied in that order.
4. scenario-schema.json. Union: ca20 `fireDuringMinigame` plus ca16 `whenPerceivable`, `askCue*`; action items carry both sides' properties (key/value/default/item from ca20; costume/roomId/roomIds from ca16). `item` stays untyped (give_item takes an object, remove_item a string or array). JSON parses.
5. social-awareness-fragment-erb-parity.test.mjs. Union of the allowed erb-only string names (ca16 worldBeatCorner*, flipMontageWorld; ca20 worldBeatTrap*, worldBeatCafe*).

Follow-ups beyond the hunks (separate commit):
- test/js/wifi-panel.test.mjs: its copy-list stub of item-drop.js lacked putInventoryItem and receptacle-drop.js was not stubbed (ERR_MODULE_NOT_FOUND once inventory-menu imports it). Added both stubs.
- scripts/ink_runtime_check/ca20_routes/globals.json removed (moved to tmp/delete/ca20_routes_globals.json): it was unused since route.js renders globals from the scenario, and tools/run-ink-routes.sh (from main) globs *.json so it counted as a failing route.

No ca16 or ca20 scenario/ink files were edited.
