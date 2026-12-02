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

## Checks after the merge
bin/test-js -j 8: 1192 files, 1191 pass on the first run; the one failure (wifi-panel) fixed as above, then re-run green (the 4 files that matter: wifi-panel, inventory-menu, episode-model-world-beats, episode-montage-world). Validator: ca20 0 errors 20 warnings; ca16_insider_risk 0/16; test_receptacle_drop 0/4; test_ops_wifi_panel 0/0. Mapping drift 0 failures. Ink routes 601 routes 0 failed. network_ops_unchanged_test 24 runs 0 failures. ops-unchanged-validator node test passes.
Live (keyless :3455, BE_SPRITE female_office_worker_v2, fresh games 15011 ca20 and 15012 test_receptacle_drop; server stopped, sessions closed):
- ca20: day two reached by script, picks set (wifi sign_in_fake, laptop leave_it, call read_it_out), the "Where it led" montage shows the three café beats with the player's lines. Screenshot /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/merge/ca20_a.png.
- test_receptacle_drop: Look up fired the world beat, items revealed, inventory menu showed "Put in Test box", clicking it set tr_a_to=box and removed the item, and the montage showed "Item A: box." Screenshots /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/merge/tr_menu.png, /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/merge/tr_montage.png.
- Not run: a full ca20 play (call, laptop and Wi-Fi played in the world rather than set), ca16_insider_risk itself.

## T490 fixes

- realism_telltale_words_test: the test counts every test_ops_* scenario; test_ops_wifi_panel made it eleven. The count assertion went 10 to 11; the old-list and new-list lines match for all eleven, so no wording change.
- scenario_schema_test marks: eventMapping action `value` and `item` marked x-free-data (item stays untyped: give_item object or remove_item id/array). item/portal and item/wifiPanel typed from real use: portal {page (free), button, submitGlobals and closeGlobals (id maps)}; wifiPanel {extraRows[{id, ssid, signal, setGlobal}]}.
- setGlobal under nil: wifiPanel.extraRows[].setGlobal is typed as a string (it is a single global name, not a map), so the walk now reaches it.
- Rails: 6695 runs, 0 failures, 0 errors, 6 skips. Validator 0 errors on ca20, test_ops_wifi_panel, ca16, test_receptacle_drop; no dungeon_graph changes.
