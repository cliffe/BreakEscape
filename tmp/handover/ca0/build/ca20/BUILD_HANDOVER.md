# ca20 build handover (run 1, stopped at the context guard)

Worktree .claude/worktrees/b-ca20-cafe, branch feat/ca20-cafe. `git merge main` was clean (merge commit b7f278035).
Rails/rubocop need `export BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle`.

## Done (commits, in order)
- E1 server (network_access.rb): hidden-AP 403 unreachable in join_network!; wifiLinkItem:false stores `wifiLinkItem=false` on the foothold record, appends no network_link item, passes no link id to inventory_answer_fields; foothold_for_client drops itemId and adds wifiLinkItem:false. Test: test/controllers/break_escape/network_wifi_venue_test.rb. (9a6f520eb)
- E6 a007bbbac: NPCManager.firesDuringMinigame(config) static + bypass in _scheduleDelayedMapping, `fireDuringMinigame` copied by _buildMappingConfig; validator check_fire_during_minigame (WARN: no delayMs, or mapping that opens something); 11 new cases in test/js/npc-mapping-delay.test.mjs (17 pass). No new import.
- E4 server cb72b29e0: hiding_spots.rb normalise keeps retireOnGlobal only when set; capture_proofs.rb hideables_for_client slice + hide_device! refuses `retired`; games_controller maps `retired` to 403 (other refusals stay 422). Tests in hide_device_controller_test.rb and unit/hiding_spots_test.rb.
- E1 client (part) 8a33e223d: network-links.js cleanFoothold keeps wifiLinkItem:false (itemId fallback untouched), restoreHandles skips via _noLinkItem (foothold flag, else source AP object), join() skips this.open when flag on foothold or AP object. Test test/js/network-links-wifi-link-item.test.mjs (6 pass); existing network-links* tests pass (87/5/5).

## Test status
- Rails: `network_wifi_venue_test, network_wifi_test, network_ops_unchanged_test, lab_physical_pentest_network_test` was queued behind tests.lock (background task bgr423njn) and had NOT reported when I stopped. The E4 server tests (hide_device_controller_test, hiding_spots_test) have not been run at all. Run both, under the flock command in the brief. rubocop clean on all touched Ruby.
- JS: full `bin/test-js -j 8` was started in the background on the E6 commit (log in scratchpad js1.log); no failures seen in the tail, final tally not read. Re-run after the next slice.

## Not done
- E1 client rest: systems/wifi-panel.js (rows, pick, portal), minigames/wifi-panel/wifi-panel-minigame.js, `export` on wifiRow in triage-kinds.js, open_wifi_panel/lock_screen in apply-actions.js, inventory-menu "Wi-Fi" entry, core/game.js import, minigames/index.js registration, test bridge, schema docs, validate_network.rb ERRORs (ssid mismatch, wifiOpen with psk, portal on non-AP), wifi-panel and apply-actions-wifi tests, the keyed-path-through-real-password-minigame test (not written; join(apId,key) itself is covered).
- E4 client (plant-hiding.js retireOnGlobal), E2 (workstation-state playerOwned, lighting laptop1 anchor, action-menu default), E3 (episode-model world beats), test_ops_wifi_panel scenario.
- Scenario/ink slices (ca20 rooms, NPCs, mappings, ink, routes), live runs 1-12: none started. No test_ops_wifi_panel Mission row check done.
- E5 check: `git diff main -- <file> | grep '^+import'` printed nothing for npc-manager.js and network-links.js.

## Plan vs code
- Plan says hidden-hide refusal is 403; the controller returned 422 for every refusal, so I added a retired-only 403.
- Plan's E6 test list says a `ring` mapping ignores the flag; in code a ring never waits for a minigame at all, so the flag is moot there. I dropped that test case.
- apply-actions.js, inventory-menu.js etc. untouched so far.

## Run 2 (stopped at the context guard)
Commits: d5ee22b07 E1 client (wifi-panel.js, minigames/wifi-panel/, wifi-panel.css linked in show.html.erb, open_wifi_panel/lock_screen with objectId in apply-actions.js, inventory "Wi-Fi" entry (wrapper over baseInventoryMenuFor), test bridge `__test.wifiPanel` (+ stubs added to 3 test-bridge harness tests), validate_network.rb ERRORs (ssid mismatch, wifiOpen+psk, portal shape), triage-kinds `export wifiRow`; tests test/js/wifi-panel.test.mjs (7, incl. keyed path through real password minigame + real network-links) and validator-wifi-panel.test.mjs). a6c09f54d = `git merge main` (clean; main was ad5382c02 incl. attacker-wording swap). Re-record ca20 fixtures after the scenario slice, keep "training exercise"/"the attacker" wording.
Uncommitted/WIP at stop: E4 client in systems/plant-hiding.js (retireOnGlobal: load copies it, `_retired`, `applyRetirement` on global_variable_changed, no draw / no hide offer / hostedEntry null) plus 3 tests appended to test/js/plant-hiding.test.mjs. Tests 38 FAILS ("going true live hides the overlay"): the world() helper's eventDispatcher.on stub keeps listeners by name; check `w.listeners['global_variable_changed:ca20_cafe_open']` is set after the `_subscribed = null` reset and that overlay.active/visible assertions hold. Fix, then commit.
Test status: full `bin/test-js -j 8` (before E1 client): 1180/1181; only fail m01-decode-task, which needs BUNDLE_PATH set (passes with it; environmental). Rails (rails2.log, 78 runs): 1 ERROR, network_wifi_venue_test.rb:72-77 "bootstrap foothold carries the flag and no itemId": `[]` on nil at line 77, a test bug or fixture shape in my own E1-server test; the other 77 pass, including network_wifi, network_ops_unchanged, lab_physical_pentest_network, hide_device_controller, hiding_spots (path is test/unit/hiding_spots_test.rb, not test/unit/break_escape/). Re-run full test-js after plant-hiding.
Plan vs code: wifi-panel.js holds no portal rendering; portal page is a mode of the panel minigame (keeps wifi-panel.js's only import global-writer.js). `open_wifi_panel` writes globals via writeGlobal (apply-actions already imports it). test-bridge/index.js gained a static import, so harness tests that copy it need a stub (3 done; grep "networkBridge = {}" for the list).
Next: fix the two failures above; E2 (workstation-state playerOwned, lighting laptop1 anchor, action-menu default), E3 (episode-model world beats), test_ops_wifi_panel scenario, schema docs for the new keys, then steps 5-7 (ca20 scenario/ink, fixtures re-record with diff stat, live runs). Not started: all of those, plus live runs (none done, no Mission-row check).
