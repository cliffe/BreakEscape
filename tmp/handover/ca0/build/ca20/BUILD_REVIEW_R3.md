# ca20 build review R3 (delta, 470ec5781..06b6df3ba)

Read-only apart from this file: no server, no browser, no SecGen or exploit guides opened. Inputs: BUILD_REVIEW_R2.md, `git show 06b6df3ba` (4 files, 11 insertions, 10 deletions), the room file public/break_escape/assets/rooms/room_ca20_cafe.json, zainab_hussain.ink.

Counts: **0 Blocker, 0 Major, 3 minor.**

## Checks run here

- `ruby scripts/validate_scenario.rb scenarios/ca20_remote_and_mobile_working/scenario.json.erb --no-graph`: 0 errors, 20 warnings (R2 had 20; the count did not rise).
- `ruby scripts/validate_scenario.rb scenarios/test_ops_wifi_panel/scenario.json.erb --no-graph`: 0 errors, 0 warnings.
- `node --test test/js/validator-schema-known-keys.test.mjs test/js/ops-unchanged-validator.test.mjs`: 26 pass, 0 fail (this runs every scenario's recorded validator output, so no other scenario's validation moved).
- `ruby tools/check_mapping_index_drift.rb main`: 6 scenarios, 0 failures.
- scripts/scenario-schema.json still parses as JSON.
- Ink: `git diff 49f04bfac 06b6df3ba -- scenarios/ca20_remote_and_mobile_working/ink` is empty, and the commit touches no `.ink`, no ink JSON and no bark or `say` field. Only `name` and `observations` strings changed, so nothing voiced was changed and no re-voicing is needed.

## R2 items

- **m1 (schema `item`) fixed.** scripts/scenario-schema.json:5444 now has `"item": {"description": "give_item: the item object to add; remove_item: an item id or an array of ids ..."}` with no `type`. `additionalProperties` is unchanged, the key is still known, and the validator checks key names only, so a real mistake (an unknown key on an action) is still caught; the ops-unchanged validator test, which replays every scenario, is unchanged. Loosening a `string` to untyped cannot add a warning anywhere.
- **m6 (test_ops_wifi_panel) fixed.** scenarios/test_ops_wifi_panel/scenario.json.erb:31 declares `player_laptop_player_owned: false` after `tw_hotspot_picked`, with the comma added to the previous line (valid JSON; the validator parses it). No ops-unchanged entry or golden exists for that scenario (no hit in test/js/fixtures or test/fixtures), so nothing needed re-recording; the validator output for it is 0 warnings.
- **Fixture.** test/js/fixtures/ops_unchanged/validator_and_graph.json: three lines changed, all inside the `ca20_remote_and_mobile_working` entry (`sourceHash`, `graphMdHash`, `graphHtmlHash`). The `validator` lines are unchanged, which fits the warning count staying at 20. The hash and graph changes are explained by the moved positions and renamed objects (m2, m3, m4). No other entry moved. The Rails golden core_ca20_remote_and_mobile_working.json holds its own embedded copy of the scenario (`/scenario/rooms/cafe`, with older positions such as the window plant at 3.4, 8.4), so it is not affected by this edit; it was not re-run.
- **m2 (window plant) partly fixed, see m2 below.**
- **m3 (guest AP) fixed on paper, unproven, see m3 below.**
- **m4 (two plants) fixed in the names; the observations over-correct, see m1 below.**

## minor

**m1. The two plant observations tell the player the answer outright and talk about Zainab, not the café.** scenario.json.erb:1468 ("The big plant on the east side, the one Zainab means by the window.") and :1553 ("... Not the one Zainab meant."). Zainab's ink (zainab_hussain.ink:96, 102) only ever says "the big plant by the window" and never mentions an east side, so the examine text is the only place that settles which plant, and it does so by naming her. The hover names already do the work ("Plant by the window" against "Tall plant by the foosball"), so the player can pick the plant by comparing them and keep the deduction. Examine text that says "the one Zainab means" also reads as the game talking to the player rather than describing a plant, and the decoy is not a `hidingSpot` anyway. The wording does match the ink where it matters (the hiding plant keeps the word "window", and "big plant"), and no voiced line changed.
Fix: :1468 "A big leafy plant on the east side of the café, thick enough to hide a small box."; :1553 "A tall plant beside the foosball table." Keep both names as they are.

**m2. The window plant still overhangs the east wall and now sits 12 px further into the bins.** scenario.json.erb:1463 (7.9, 6.9). Sprite origin is 0,0 (rooms.js:598), the sprite is 44 x 79 px, so it spans x 253 to 297 and y 221 to 300. The floor ends at x 288 (wall column 9) and y 288 (wall row 9) in room_ca20_cafe.json, so about 9 px of leaves and 12 px of pot still draw over the east and south walls. The tile is in bounds (0 to 10) and clear of the vending item (tile x 244 to 286, bottom y 196) and every scenario object, but the baked bins tile (item 36, gid 1180, x 207 to 265, y 226 to 258) now overlaps the plant by 12 px in x; before the move the overlap was 3 px. The plant draws in front of the bins (bottom 300 against 258), so it hides the bins' right edge. R2 asked only for "leaves in, pot clear of the room edge"; this lands in between and the commit message ("inside the east wall") is not quite true. No render was taken after the move.
Fix: take one render of the cafe (east pocket) after the change. If the overhang or the bins overlap looks wrong, use x 7.6 (right edge 287) and y 6.6 (pot bottom 291), and move the bins tile and its collision box (item 36 and object 37) left by 12 px together, as R1 did.

**m3. The guest AP move is plausible but unproven, and its observation text is a little off.** scenario.json.erb:1436 (7.0, 1.2). Now at x 224 to 240, y 38 to 54, inside the north wall band (row 1, y 32 to 64) instead of in the empty row above it, which is the real fix for "not drawn". Kofi (7.5, 2.4) has an 80 px sprite centred at about y 77, so his box reaches y 37, but the 80 px sheet carries margin above the head, so the AP is probably visible above him; I could not confirm without a render. The AP touches the clock tile (item 9, x 212 to 237, y 16 to 42) by about 13 x 4 px. Reach: `getInteractionDistance` (interactions.js:97) offsets the reach point 32 px up when the player faces up, which should put the AP in range from the floor row at x about 205 to 235; the counter (x 158 to 202) and Kofi's body (x 240) leave a narrow slot. Static geometry only. The observation (:1473 "high on the back wall, above the counter") is now east of the counter tile (x 158 to 202), over the espresso end.
Fix: include one click on the guest AP and one screenshot of the back wall in the next live run, and reword to "high on the back wall, by the clock" if it stays here.
