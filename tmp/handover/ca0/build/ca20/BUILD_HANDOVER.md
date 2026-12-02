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
