# ca20 plant check: can the player hide the rogue AP in the café window plant?

Worktree `ca-regate`, detached at `40df207b43cb68acb484e126d757a0ec0e02e41a`. Keyless server on :3411, headless Chromium, `throttleFps(20)`. Nothing edited in the worktree.

## Verdict: WORKS

With the AP held and `ca20_cafe_open` false, a real E press next to "Plant by the window" and a real pointer click on its sprite both open the confirm. "Hide it" POSTs `/inventory` and succeeds, the overlay appears, and the next tap opens the twin console. CA0's suspicion (`cafe_copy_ap` makes the plant count as occupied) is not borne out. No console or page errors.

The one way to lose the offer is by design: once `ca20_cafe_open` is true the hideable is retired (`retireOnGlobal`), and the plant falls back to a plain examine.

## Repro (fresh game, game 16287)

1. `PLAYTEST_PORT=3411 BE_SPRITE=female_office_worker_v2 tools/playtest/new-game.sh ca20_remote_and_mobile_working --start-room cafe --give ca20_kit_rogue_ap`. Start room cafe; the AP is Zainab's `itemsHeld`, so `--give` stands in for taking it from her in the training room. Her eventMappings are not registered by this head start, so `ca20_cafe_open` stays false (the "before" state).
2. Load the page, decline the tutorial, close the mission-brief notepad, `__test.throttleFps(20)`.
3. `__test.moveToNear('cafe_window_plant')` (no click; player ends about 24 px from the plant, `inRange: true`).
4. `page.keyboard.press('e')`. Result: `plantHiding.claims` true, then `plantHiding.interact`, then `gameConfirm("Hide the pocket rogue AP in this plant?")`. Dialog shows "Hide it" and "Leave it" (`shots/clean_cafe_window_plant_E.png`). No toast. Clicked "Leave it".
5. `__test.interact('cafe_window_plant')` (real pointer click aimed on the sprite pixels, `picked.matches: true`). Same confirm (`clean_cafe_window_plant_click.png`). Clicked "Hide it" with a real mouse click.
6. Tapped the plant again with `__test.interact`: `plantHiding.interact` returned `{action:'opened'}` and the `rogue-ap` minigame ("Planted rogue AP") opened (`clean_cafe_window_plant_console.png`).

## Captures

- **`plantHiding.hideables.get('ca20_kit_rogue_ap')`** exists: `{rooms:["cafe"], spots:["cafe_window_plant"], exclude:[], device:"ca20_planted_ap", overlay:{sprite:"rogue_ap_tucked"}, confirm:"Hide the pocket rogue AP in this plant?", retireOnGlobal:"ca20_cafe_open"}`. Spots do include `cafe_window_plant`. `heldHideable()` = `["ca20_kit_rogue_ap"]`.
- **Plant state before hiding:** `interactable: true`, `_hidingSpot: true`, `spotsFor` = `["ca20_kit_rogue_ap"]`, `hostedEntry` null, `claims` true. `plantHiding.hidden` is empty, so nothing occupies it. `cafe_copy_ap` is a plain `pc` object with `revealOnGlobal`; it is never in `plantHiding.hidden` or the server's `plantedItems`. The server's occupied check (`capture_proofs.rb:114-117`) only looks at other hideable items' `plantedItems` entries, and ca20 has just the one hideable. Its `_spotInfo` also skips only `hiddenWith` objects, not `cafe_copy_ap`, but that object is never a host.
- **Handler order (E and click are the same path):** `handleObjectInteraction` reaches `plantHiding.claims` at `interactions.js:1028`, before the generic examine at `:2223` and `:2378`. Logged order for the window plant: `claims(true)`, `plantHiding.interact`, `gameConfirm`. The examine view never ran. Nothing earlier in the function (interactionWarning, seating, action menu) intercepted it.
- **POST:** `POST /break_escape/games/16287/inventory` body `{"action_type":"hide","item":{"id":"ca20_kit_rogue_ap"},"hidden_in":"cafe_window_plant"}` returned 200 `{"success":true,"hidden":{"item":"ca20_kit_rogue_ap","on":"cafe_window_plant","room":"cafe"}}`.
- **After hiding:** `plantHiding.hidden` = `[{item, on:"cafe_window_plant", room:"cafe", hostId:"cafe_window_plant"}]`, overlay object `ca20_planted_ap` exists, tray no longer holds the AP, plant `hosted: true`.
- **Globals after hiding:** `ca20_twin_guest` stays false and `plant_the_box` stays active. That is correct: both change only when the console's Clone runs (`cloneGlobals` sets `ca20_twin_guest`, and the mapping at scenario `:870` completes `plant_the_box`). Clone was not exercised here.
- **Toasts:** none. "Something is already hidden in this plant." and "It is already hidden." never appeared.
- **Console/page errors:** `pageerror` none. Only warnings: AudioContext autoplay, GL ReadPixels stall, "Cannot update door pathfinding - room cafe not initialized".

## Other plants (AP held, before cafe_open)

| Plant | spotsFor | claims | E | click |
|---|---|---|---|---|
| `cafe_planter` | `[]` | false | no confirm, falls through | examine view (`via: minigame`) |
| `cafe_plant_dressing` | `[]` | false | no confirm, falls through | examine view |

Correct: the hideable's `spots` list names only `cafe_window_plant`.

## After `ca20_cafe_open` becomes true (game 16288, `--set ca20_cafe_open=true`)

`heldHideable()` is empty (the item is retired), `claims` false, `_hidingSpot` false. E press: no confirm. Click: plain examine. This is the intended retirement (`plant-hiding.js` `_retired`; the real `cafe_day` beat also removes the item, scenario `:853`). The server would refuse a late hide with `retired` (`capture_proofs.rb:90`). Not exercised through the full cafe_day flow, because the head start skips Zainab's mappings. The state is reached by the global only.

## Notes on the evidence

- `result_before.json` and `before_*` shots are a first run on game 16284 where each plant's examine view stayed open and blocked the next plant's `moveToNear` ("minigame-active"), so its E presses are invalid. Its click path still hid the AP successfully. `result_clean.json` and `clean_*` (game 16287) fix this by closing the minigame between plants; use those. `result_after.json` and `after_*` are game 16288.
- Script: `probe2.mjs` (uses `tools/playtest/ca0_proofs/_pl.mjs`).
- Not tested: playing through the whole Zainab, set_trap and cafe_day flow, and the Clone/Log console steps after hiding.
