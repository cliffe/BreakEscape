# PEN01 (lab_physical_pentest owner) review of PLAN.md 27ce000ac — fold into the rewrite

Verdict: fine for the lab, with these notes.
1. Trap path: plant-hiding is right; copy the lab's shape. kit_rogue_ap has a `hideable` block (spots "plants", device planted_rogue_ap); planted_rogue_ap carries `hiddenWith: kit_rogue_ap` + `wifiTwin`. network/plant is for jacks only.
2. ops_unchanged (test/js/ops-unchanged-validator.test.mjs) records only validator output + regenerated dungeon graph for its named scenarios; it never sees room payloads, so wifiSsid/wifiOpen cannot move it. What can: the validate_network.rb/schema change if a new rule prints a line for the lab or another networked scenario (the lab has no wifiPanel, portal or joinView, so it must stay silent). Run the test before any hash; if it fails with the lab's scenario hash unchanged, fix the rule, never re-record. Prove wifiSsid is safe with the payload scan (RUN_OPENED_SCAN=1).
3. Lab panel: leave it OFF. After ca20 lands and the lab click path is proven unchanged, PEN01 takes "panel in the lab too?" to the owner via BE0. Keep the window.__test.wifiPanel.open() lab proof.
4. Shared action menu: the dispenser actions (coffee, water, fridge) and the fridge food Eat/Drop menu are PEN01's (inventory-menu.js:11: magnet consumables get "Drop here / Eat / Examine"; drop via item-drop.js and player_drop in Game#add_item_to_room!). When adding the "Wi-Fi" item action and `lockAction`: leave those entries and their order unchanged; add test/controllers/break_escape/dispense_test.rb and the item-drop/inventory-menu JS tests to the run list; add any moved file to each test-harness copy list if inventory-menu.js gains an import.
5. Small: inRange keys on `wifiAp === true`, so the lab's planted_rogue_ap (wifiTwin, not wifiAp) is not listed — correct; pin it with a test. The revealOnGlobal join refusal reuses hidden_until_reveal? (network_access.rb:137, used at :252); lab APs have no revealOnGlobal. Live proofs: keyless server on a port in 3400–3499, fresh games only; diff against a main-checkout run.
Send PEN01 the final plan if E1 changes shape.

## PEN01 on the R2 plan (5155bc58d), 2 Dec: OK for the lab, go ahead, with these
1. E4 retireOnGlobal must also stop hiding: the server's hide endpoint (hiding_spots) refuses a hide into a hideable whose retireOnGlobal global is true (server-authoritative, cheat-resistance policy), and the client offers no hide then. (Alternative: the beat setting ca20_cafe_open requires ca20_trap_given and takes the kit away.) Pin with a test.
2. On reload with the global already true, apply retire before the overlay first draws (no flash of the tucked box); the test proves load order.
3. Lab has no retireOnGlobal; plant-hiding.test.mjs and hiding_spots_test.rb in the run list are right.
4. Validator: ssid != networks.<id>.wifi.ssid is an ERROR (panel name won't match the join); `open: true` on a network with a psk is an ERROR. Both silent when fields are absent.
5. Optional: rename AP `open` to `wifiOpen` (`open` is overloaded: doorProperties.open, props.open, row.open).
Everything else (403, joinView guard, open_wifi_panel, Wi-Fi entry after PEN01's entries, actions[].default, name fallback, section 10 run list) is fine.

## R3 notes (PEN01, 2 Dec, on fc0b540b1)

Lab fine on items 1–5. wifiLinkItem absent in the lab; the lab's door-controller reach keeps its link item. Two gaps in ca20's own wifiLinkItem:false behaviour:

1. Keyed path: the key prompt is the password minigame; its submit calls `links.join(this.join.apId, key)` with no data (minigames/password/password-minigame.js:1381). A keyed AP with wifiLinkItem:false would still open the network view. Fix: inside join(), look the flag up from the AP's own sprite/scenario object by apId; keep join's signature and password-minigame.js unchanged. The network-links test must use the real password-minigame submit, not a direct join(apId, key, data).
2. Reload: networkLinks.restoreHandles() (network-links.js:210-222) rebuilds a `network_link` tray item for every held foothold missing from the tray; a wifiLinkItem:false foothold has none, so a reload grows a "Network link" item (maybe null id). capture-log-model.js:34 linkNames reads those too. Fix: skip footholds with no itemId or whose source AP has wifiLinkItem:false; assert in a reload test. The day-two "no link item after any join" check includes a reload.

Keep the click-parity live run against main.
