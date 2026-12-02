# ca20 build review R2 (delta, 16a56b23d..HEAD at 49f04bfac)

Read-only apart from this file: no server, no browser. Inputs: BUILD_REVIEW_R1.md, BUILD_HANDOVER.md ("R1 fixes + remaining live", "Layout polish"), scratchpad ca20/split/remaining.md, ca20/lay/before.png, after5.png, after3.png, the diff of the six commits.

Counts: **0 Blocker, 0 Major, 6 minor.**

## Checks run here

- `ruby tools/check_mapping_index_drift.rb main`: 1 scenarios, 0 failures.
- `ruby scripts/validate_scenario.rb scenarios/ca20_remote_and_mobile_working/scenario.json.erb --no-graph`: 0 errors, 20 warnings (the two `person` fields, the missing-ca20_kit item, the counter/cups pin spacing, 12 `_office_kit` VAR reads, the rest suggestions).
- Node: phone-callback-restore-when 5/5, ops-unchanged-validator 17/17, validator-schema-known-keys 9/9, episode-model-world-beats 6/6, plant-hiding 39/39, workstation-state-player 11/11. No ops-unchanged file other than ops-unchanged-validator exists in test/js.
- Rails under the tests lock: test/controllers/break_escape/network_ops_unchanged_test.rb: 24 runs, 521 assertions, 0 failures (core_ca20 golden unchanged).
- Validator on test_capture_log and ca15_shadow_it with the old and the new schema: same warning counts (3 and 25).
- `AuthorNotes.strip_notes!` on a give_item action whose `item` object carries a `_note`, with the old and the new schema: identical output (the note is stripped in both).

## R1 findings

- **m1 resolved.** scenario.json.erb:112 declares `player_laptop_player_owned: false` beside the other laptop globals. Not done for test_ops_wifi_panel (m6).
- **m2 resolved.** test/js/phone-callback-restore-when.test.mjs:59-68 adds the connected case (`state: 'connected'`, `answered: true`). It goes through the same `else if (live)` branch as the ringing case (npc-manager.js:3585-3596), so it fails when the `live.callbackWhen = ...` line at :3594 is removed, which makes it a real guard for the connected state, though the branch is shared with the ringing test. See m5 for the one thing it does not cover.
- **m3 resolved.** The four barks (scenario.json.erb:1257, 1265, 1320, 1376) now read `globalVars.ca20_cafe_open === true && !globalVars.ca20_cafe_done`; no entry was added, removed or moved (diff is four condition lines). Drift check 0 failures. Live (remaining.md vi): after a mid-cafe reload the nine persisted keys include the four barks at count 1 and nothing replays.
- **m5 resolved.** Graham is now at 3.9, 3.9, off the sink cabinet; see layout below.
- **m6 resolved.** The counter group moved to x 5.5 and the plants to the east pocket, the foosball side and (fig) 1.2, 4.9. In after5.png nothing hangs over the east wall except the window plant's leaves (m2 below).
- **m7 resolved.** scripts/scenario-schema.json:6265 now says "once this global is true (=== true, not merely truthy)", matching capture_proofs.rb and plant-hiding.js.
- **m9 resolved, with a type error.** `key`, `value`, `item` are in the mapping-action properties (scripts/scenario-schema.json:5444) and the three ca20 warnings are gone. Nothing widens: `additionalProperties` stays true, no key is newly allowed that was not already allowed, and the validator's counts did not move for any scenario I ran. But `item` is typed `string` (see m1 below).
- **m10 resolved.** zainab_hussain.ink:95 has the `#give_item` tag directly above the line it attaches to; ink json recompiled; the validator reports "All ink files valid".
- m4 (harness artefact) and m8 (skipped) not re-reviewed.

## Layout

- **Removed props.** The two baked props (gid 863 magazine rack, gid 354 orange pot) and their collision boxes (ids 35 and 39) are gone from room_ca20_cafe.json; the file still parses and the remaining objects keep their ids. Nothing else refers to them: no scenario, ink, test or fixture mentions the gids or the object ids (the only references to the room file are game.js:207/327 and the two fixtures that name the scenario).
- **Bins.** The bins' tile (gid 1180, x 190 to 207) and their collision box (x 192 to 209) moved by the same 17 px, so tile and collision still line up.
- **Orthogonality and walls.** All moved props are upright sprites (no rotation), square to the walls. Inside the walls: counter, cups, cake, espresso, planter, tall plant and fig sit on the floor in after5.png. The window plant's leaves overlap the east wall band (m2), and its pot and the tall plant's pot reach the bottom edge, as the baked props did.
- **Reachability.** Graham 3.9,3.9 and Agnieszka 4.9,3.9 stand in the open aisle between the kitchen units and the left table's chairs; Yusuf unchanged; all three were reached by interact live (BUILD_HANDOVER). All coordinates are inside 0..10 tiles (largest y is the copy AP's 9.1), so none falls to random placement (rooms.js:588-596). The copy AP at 8.7,9.1 is inside the plant's footprint (plant 262-306 x 230-309 px, AP 278-290 x 291-301) and 1.96 tiles from its centre, so the click-spacing rule holds. The guest AP: see m3.
- **Text that locates things.** The "plant by the window" copy (zainab_hussain.ink:95, 101, 131; scenario.json.erb:737, 1465, 1494, 1506) never says where the window is, and the café art has no drawn window, so the moves do not contradict it. The copy AP text ("tucked into the leaves of the window plant") still matches. The counter AP text ("high on the back wall, above the counter") still roughly matches (the AP is over the counter's east end). "Fig in a planter by the door" (scenario.json.erb:1562): the fig is now at 1.2, 4.9, on the west side beside the fridge; the door to the training room is the west wall, so it holds. See m4 for the plant ambiguity.

## Fixtures

validator_and_graph.json, ca20 entry: the diff against main is limited to sourceHash, validator lines (5 unknown-field warnings now 2, ink warning gone, 24 warnings now 20), graph, graphMdHash, graphHtmlHash. Six other entries differ from main in `sourceHash` only (demo_access_tour, ca03_helpdesk_reset, lab_social_engineering, lab_physical_pentest, m01_first_contact, m02_ransomed_trust); see m5. The recorded hashes equal the current folder hashes (checked for three), so the test passes; main's hashes for those six were stale. core_ca20 golden: not in this diff.

## Learner copy

No "Break Escape", "red team", "authorised exercise", "fictional firm", "Cybersecurity" or -ize spellings in the changed lines or the scenario folder (the `color` hits are style keys). UK spelling holds ("recognise").

## minor

**m1. `item` is typed as a string in the mapping-action schema.** scripts/scenario-schema.json:5444. `give_item.item` is an object (apply-actions.js:341-351) and `remove_item.item` may be an array (:369). Nothing enforces the type (the validator checks key names only; strip_notes! output is identical), so it does no harm today, but anyone reading the schema is told the wrong shape.
Fix: drop `"type": "string"` from `item` and describe both forms (an item object for give_item; an id or an array of ids for remove_item), or mark it `x-free-data` like `onHidden`.

**m2. The window plant's leaves overlap the east wall band.** scenario.json.erb:1463 (8.2, 7.2). The 44 px sprite spans x 262 to 306 against a floor edge at 288, so about 18 px of leaves draw over the wall in after5.png. In after3.png the pot (bottom at 309 px, past the 288 px wall row) shows as a faint plant shape over the training room's top wall at the lower right, once that room is revealed. Cosmetic; the plant is clickable and opens the Hide dialog (live).
Fix: optional, x 7.9 and y 6.9 would bring the leaves in and lift the pot clear of the room edge.

**m3. The guest AP is probably neither visible nor clickable.** scenario.json.erb:1436 (7.5, 0.6). The 16 px sprite sits at y 19 to 35 px, in the north wall band above the first floor row, directly behind Kofi's head (Kofi at 7.5, 2.4, drawn in front). I could not find it in after3.png or after5.png. Clicking it is the join flow (interactions.js:1050), and the nearest floor point is roughly 45 px away against a 32 px range, with the espresso unit and counter in the way. The Wi-Fi panel still lists it (wifi-panel.js:34, visible() only checks sprite.visible), so the beat works through the laptop; the live runs never clicked it. R1 had it at 1.5, reachable.
Fix: either accept (the panel is the intended route) and say so in the observations text, or put it back near y 1.3 beside the clock, and re-check once with a screenshot that it shows beside Kofi.

**m4. Two big plants now, the nearer one is the decoy.** scenario.json.erb:1551 (tall plant 5.25, 6.9, beside the foosball) and :1463 (the hiding plant, east pocket). Zainab's "Which plant was it?" reply (zainab_hussain.ink:101) repeats "the plant by the window", and neither plant is by a drawn window. The hover names differ ("Tall plant", "Plant by the window"), which is the only disambiguation, and the player holds the kit on day one with no other cue. Before the move the hiding plant was the left-hand one by the laptop table.
Fix: have the "Which plant?" reply name a landmark that exists ("the one in the far corner, past the vending machine"), and keep the dressing plant's hover as is.

**m5. The "ca20 only" fixture re-record also rewrote six other entries' `sourceHash`.** test/js/fixtures/ops_unchanged/validator_and_graph.json (lines near 2032, 2146, 2340, 3109, 3684, 4049, 4880, 5658 of the diff). Values only, validator and graph untouched, and the new values are the correct current hashes, so the test is fine; but the commit messages say "ca20 only", and the same lines will conflict if another branch re-records.
Fix: a one-line note in the handover; or restore those six hashes and let the next real change refresh them.

**m6. R1 m1 asked for the declaration in test_ops_wifi_panel too, and it was not made.** scenarios/test_ops_wifi_panel/scenario.json.erb:259 has `playerOwned: true` on a laptop whose `<id>_player_owned` global is still undeclared (no hit for `player_laptop_player_owned` there). Harmless at runtime (the server keeps any global); only the declared-globals convention is broken, and fixing it means re-recording that scenario's goldens.
Fix: declare the global in its `globalVars` and re-record its entries, or drop the item from the R1 list on purpose.
