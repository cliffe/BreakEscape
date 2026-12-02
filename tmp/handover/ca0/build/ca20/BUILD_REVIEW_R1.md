# ca20 build review R1 (full review, feat/ca20-cafe against main)

Reviewed at 9ec36dcb8. Read-only: no browser, no server. Inputs: BUILD_HANDOVER.md (with the fix batch), PLAN.md, the four live splits (reloads, laptop, calls, late), `git diff main...HEAD`.

Counts: **0 Blocker, 1 Major, 10 minor.**

## Checks run here

- `ruby tools/check_mapping_index_drift.rb main`: 1 scenario, 0 failures.
- `ruby scripts/validate_scenario.rb scenarios/ca20_remote_and_mobile_working/scenario.json.erb --no-graph`: 0 errors, 24 warnings (all known: see m8, m9; the rest are `_office_kit` ink VARs and the cafe pin spacing).
- Node, the changed-file tests (phone-callback-restore-when, workstation-state-player, episode-model-world-beats, plant-hiding, wifi-panel, validator-wifi-panel, network-links-wifi-link-item, npc-mapping-delay, action-menu, lighting-workstation-indicators, validator-schema-known-keys, social-awareness-fragment-erb-parity, test-bridge-click-target, test-bridge-dismiss, game-display-escape): 202/202 pass.
- Node, every `phone*`, `workstation*` and `ops-unchanged*` test (other missions' calls and workstations): 1019/1019 pass.
- Rails under the tests lock: hide_device_controller, unit/hiding_spots, network_wifi_venue, network_ops_unchanged: 51 runs, 714 assertions, 0 failures.

## Checklist answers

1. **Retired hide.** 403. `games_controller.rb:1545` maps reason `retired` to `:forbidden` and every other refusal stays 422; `capture_proofs.rb:89` refuses before the already-hidden check. Pinned by `test/controllers/break_escape/hide_device_controller_test.rb:164-179` (`assert_response :forbidden`, reason `retired`, item still held, and the hide goes through once the global is false). The bootstrap slice is pinned by the next test and by `test/unit/hiding_spots_test.rb:125`. Client and server both treat only `=== true` as retired (see m7 for the schema wording).
2. **Café barks (5b8e9c858).** Voiceable: they are plain `bark` strings on person NPCs that each have a `voice` block, so `useTTS` is true (npc-manager.js:2167); no engine text. Appended last on each NPC, so earlier handler indices (the onceOnly keys, `npc:pattern:handlerIndex`, npc-manager.js:1575) do not move; drift check is clean. Re-entry: onceOnly holds within a session and is saved with the fired handlers, so a reload does not replay them (live fix check iii agrees). Two edge cases in m3.
3. **worldBeat.** Keep the runtime pattern: `stepAwayBeats` reads `<prefix>`, `<prefix>Heading`, `<prefix>Waiting`, `<prefix>ReadyWait` from each beat's `strings` (episode-model.js:125, runner :609, :666), which is how one episode gets two beats with their own copy. The six explicit keys are only there because the `strings` schema object is `additionalProperties: false`; they coexist with the pattern without conflict (m8 suggests a schema pattern instead). No beat is counted twice: the two stepAways have distinct ids, `after` stages and pickedKeys (`trapBeatPicked`, `cafeBeatPicked`); the three world mistake beats are filtered out of the card sandbox (consequence-sandbox.js:52), so they can only come from their option globals; `montageProps` merges card and world picks by beat id; `_worldRecapPatch` drops card rows whose situation matches a world row before appending, so running Continue twice (reload at the flip) gives the same list. The late split confirms the montage and recap after a reload.
4. **core_ca20 fixture.** Legitimate. The file is ca20's own golden (`test/fixtures/files/ops_unchanged/core_ca20_remote_and_mobile_working.json`); its `steps` are derived from the scenario by `test/support/ops_unchanged_cases.rb:182-206`, so the new café rooms, porch, two AP joins and their network/keyring reads are expected step growth, and `scenario`/`playerState`/`expected` grew with them. `core_ca20_remote_and_mobile_working_defend.json` is untouched. In `test/js/fixtures/ops_unchanged/validator_and_graph.json`, a main-vs-HEAD comparison of every entry shows only `ca20_remote_and_mobile_working` changed. The golden holds no psk or code; the only "password" text is copy.
5. **Graham's overlap.** Cosmetic; see m5.
6. **Fix 1 (94fec7314).** Correct. A ring or connected call cut by a reload goes through `_resumePendingCall`'s `else if (live)` branch; it now recovers `callbackWhen` by knot (npc-manager.js:3594) and `missedOffline` passes it to `leaveMissed` (phone-ringer.js:1282), which hands it to `setCallback`. The saved format is unchanged (setCallback still keeps the condition in memory only). Other missions: only m01 (scenario.json.erb:1211, 1222) and m04 (:927) set `callbackWhen`, and both are stale-clear conditions (`debrief not started`, `esd not authorised`), so a callback left by a reload mid-ring now clears when stale there too, which is the item 7 behaviour those rings already had without a reload. Missions without `callbackWhen` get `undefined`, as before. The new test fails without the fix, by either half: the harness runs the real NPCManager and ringer copies (phone-ring-harness.mjs:34-35); without the npc-manager line `live.callbackWhen` is undefined, and without the ringer line `missedOffline` drops it, so `cb.callbackWhen` is undefined in both cases and the `assert.equal` fails. It covers the ringing state only (m2).
7. **Fix 2 (3fc4ff4ec).** Delta-sync: one boolean per player-owned workstation, written once (guarded by the `!== true` read at workstation-state.js:640), so nothing grows or repeats. Forgery: a client can set `<any>_player_owned`, but its only effect is that `resetGlobals` (workstation-state.js:537-539) leaves that station's saved `_screen_locked` alone after a reload instead of clearing it to false: a forger can only keep a screen locked, never open one, so it gives nothing. Other missions: `playerOwned` appears only in ca20 (:1573) and test_ops_wifi_panel (:259); for every NPC workstation the global is never true, so the reset is as on main (the workstation tests pass). The global is undeclared (m1).
8. **Server side.** Mapping drift 0. New server paths: hidden-AP join refused 403 until reveal (network_access.rb:378), `wifiLinkItem: false` gives no link item and no `itemId` (pinned by network_wifi_venue_test), retired hide 403. No secret reaches the client: the two ca20 networks carry only `name` and `ssid`, no psk; the portal's "Sign in" fills inert boxes with a canned address and dots and sends nothing (wifi-panel-minigame.js:100-108). Cheat resistance: the Wi-Fi, laptop and call picks are client globals, which fits the best-effort policy because `mistake.scored` is false; the retire gate reads a client-writable global, which only lets a cheater re-tuck the kit on day two.
9. **Copy.** No "Break Escape", "red team", "authorised exercise", "fictional firm" or real case in the scenario, ink, mission.json, wifi-panel JS or test_ops_wifi_panel; no "cybersecurity" spellings; no -ize spellings in learner text (`color` hits are style keys). The kiosk says "Tarrowby remote-working exercise" (scenario.json.erb:1031, 1035), which is not on the banned list.

## Major

**M1. The plan's live proof list is not finished.** BUILD_HANDOVER.md "Fix batch" Not run: (iv) run 11 (reload at the kiosk between trap and day two, then walk-ins and the ring), (v) run 12 (Carry on partway through day two, the 130 s wait with no nudge, ring or warn, and K1 with no ring), (vi) a mid-café reload log diff to prove no mapping fires twice, (vii) run 7 leftovers (declined porch "Call back" and the other call rows). The calls split's own results (ring freeze, Escape) went only to a handback and are not in `split/calls.md`. Run 12 now matters more, because the new room_entered barks have no done guard (m3), and run 7 because fix 1 changed the call path.
Fix: run (iv) to (vii) on a fresh game before landing, and write the calls split's results into calls.md or the handover.

## minor

**m1. `player_laptop_player_owned` is an undeclared engine-written global.** public/break_escape/js/systems/workstation-state.js:640 writes it; PLAN.md:114 says every engine-written global is declared (as `player_laptop_owner_away` and `_screen_locked` are at scenario.json.erb:111-112). The server stores it anyway (game.rb `merge_global_variables!` keeps any key), so it works, but a reader of the scenario cannot see it.
Fix: declare `"player_laptop_player_owned": false` beside line 112 in ca20 and in test_ops_wifi_panel's `globalVariables`; re-record ca20's ops_unchanged entries.

**m2. Fix 1's test covers a ringing call only.** test/js/phone-callback-restore-when.test.mjs:48. A call that was connected at the reload goes the same way with `answered: true` (always a callback).
Fix: add a `state: 'connected'` case asserting the callback keeps `callbackWhen`.

**m3. The four café barks have no done guard.** scenario.json.erb:1254-1268 (Graham), 1317-1323 (Agnieszka), 1373-1379 (Yusuf). Their siblings all carry `!globalVars.ca20_cafe_done`. A learner who first walks into the café after the cap or a day-two Carry on gets four ambient lines over the close. Also, onceOnly is spent at the event and the delayed bark only shows in the player's room, so a player who leaves within 24 s loses Yusuf's line for good; acceptable, but worth knowing.
Fix: condition `globalVars.ca20_cafe_open === true && !globalVars.ca20_cafe_done` on all four; append-last order is unaffected since only the condition changes.

**m4. Ring freeze unexplained.** BUILD_HANDOVER.md live run 4: the player cannot move while Lorna's ring is up. The safe route still works (decline, walk to the porch, call back), but nothing in the plan says the freeze is meant, and the calls split's answer is not on file.
Fix: a keyboard-walk check with the ring up; if it is the pointer path in the harness only, note it; if real, decide whether to keep it.

**m5. Graham overlaps the sink cabinet.** scenario.json.erb:1194-1197 (x 2.4, y 3.3). In scratchpad ca20/r7/02_layout_nudged.png his sprite covers the cabinet's bottom-right corner by a few pixels; he draws in front of it, so it reads as standing at the counter, not inside it.
Fix: optional, x 2.5 to 2.55 if the kettle cabinet leaves room; otherwise accept.

**m6. The black counter overhangs the east wall, and two plants straddle walls.** cafe_counter at scenario.json.erb:1390 (x 7.2); the same screenshot shows the counter running about 40 px past the east wall, the south plant crossing the south wall band, and the fig (cafe_planter, x 0.45) half in the west wall. The handover left the counter "as is".
Fix: move the counter to about x 6.9 (re-check the east column stays walkable for Agnieszka and Yusuf) and bring the plants inside the floor, then re-screenshot and re-record ca20's fixtures.

**m7. Schema says "truthy", code means `=== true`.** scripts/scenario-schema.json:6265 (`retireOnGlobal`). Server `capture_proofs.rb:89` and client plant-hiding.js `_retired` both test `=== true`.
Fix: change the description to "once this global is true".

**m8. Per-episode worldBeat keys in the schema.** scripts/scenario-schema.json:3393-3398 plus the two test allow-lists. Every new episode with its own beat prefix will need six more schema keys and two test edits.
Fix (optional, later): one `patternProperties` entry such as `"^worldBeat[A-Z][A-Za-z0-9]*(Heading|Waiting|ReadyWait)?$": {"type": "string"}` on `strings`, and drop the explicit ca20 keys. Keep the runtime prefix pattern as it is.

**m9. Validator calls live action fields "ignored by the game engine".** Warnings 1, 4, 5: `set_global.key/value` on Lorna's ring mapping (scenario.json.erb:957-962) and `remove_item.item` (:808). apply-actions.js:239-240 and :368-369 read exactly those fields; the `set_global` one writes the default `call_back` pick that the montage relies on. A later fixer following the warning would break the call beat.
scripts/action_key_table.json already lists them (set_global `key`/`value`, remove_item `item`); the warning comes from the schema-driven unknown-key check, because the eventMapping `actions.items.properties` at scripts/scenario-schema.json:5444 names only type, condition, message, title, itemId, npc, speed and default.
Fix: add `key`, `value` and `item` (with short descriptions) to those properties and re-run the validator; this touches every scenario's warning count, so re-record only the entries whose counts move.

**m10. Ink tag placement warning.** scenarios/ca20_remote_and_mobile_working/ink/zainab_hussain.ink:96: `#give_item:rogue_ap:ca20_kit_rogue_ap` sits on its own line after a dialogue line. In ink a standalone tag attaches to the next content line (98), so the kit arrives with "Scan first", which works (live run 1); the validator still warns.
Fix: move the tag to just above line 95 so the kit arrives with the first "box" line and the warning clears; recompile and run r1-r9.

## Live findings now settled (no action)

- Reload during a ring becomes a missed call with a callback: engine row 27, and with fix 1 the callback stays porch-only (fix check i).
- `ca20_call_pick = "call_back"` at ring time: PLAN.md:73 says so on purpose.
- `ca20_venue_accepted` only on the venue page's Accept: by design (fix 3, no change).
- Laptop lock lost on reload: fixed by fix 2 (fix check ii).
- Dead `ca20_cafe` chatter pools: removed by 5b8e9c858.
