# ca16 M-1 live proof: tray menu clear of receptacles, floating labels

Game: fresh test_receptacle_drop (id 15543), keyless server on :3472, headless Chromium, throttleFps(20), player sprite female_office_worker_v2. Script: proof.mjs, raw data: proof-result.json. Console errors: none.

| Shot | What it shows |
| --- | --- |
| 01_before_pickup.png | Nothing held: no labels (labelsBefore is empty). |
| 02_holding_labels.png | Test mug picked up: GNF labels over test box, test tray, test folder and test waste bin (within reach + 3 tiles). Folder and bin are 0.6 tile apart; the bin label is lifted one row so both read. |
| 03_menu_open.png | Tray menu opened with the click point on the middle of the receptacles. The menu sits to the left; overlap with every receptacle sprite and every label is 0 px (menuOverlap in proof-result.json). Entries: Put in Test box, Drop here, Examine. |
| 04_after_drop.png | After "Put in Test box": item gone from the tray, all labels removed (labelsAfter is empty), the NPC bark "a into box." confirms the put. |

Label style (measured in the browser): font-family GNF, 2px border, border-radius 0.

## Review fixes (labels under minigames and menus, teardown)

Game: fresh test_receptacle_drop (id 15558), keyless server on :3480, headless Chromium (browser slot A), throttleFps(20), player sprite female_office_worker_v2. Script: proof2.mjs, raw data: proof2-result.json. Console errors: none.

Fix: the label layer is now z-index 1200 (minigame container 1500, game menu 2500, interaction menu 10000). update() hides every label while a minigame is open (person-chat shares that container), the pick-one menu is open, or the game menu is open. The game menu pauses the scene, so update() does not run then; a CSS rule (`body:has(#game-menu-overlay.visible) .receptacle-label-layer { display: none }`) covers it. resetReceptacleLabels() removes the layer and is called from create() on the scene's `shutdown` and `destroy` events; a layer found detached is replaced and its stale tags dropped.

| Shot | What it shows |
| --- | --- |
| 05_holding_before_chat.png | Mug held, four labels up. |
| 06_chat_no_labels.png | NPC chat (Anjali Rao, person-chat) open while still holding the mug: no labels on screen. Measured: 0 `.receptacle-label` nodes, layer z-index 1200, container z-index 1500. |
| 07_chat_closed_labels_back.png | Chat closed: all four labels back (afterChat in proof2-result.json). |
| 08_kiosk_minigame_no_labels.png | The scenario has no lockable object, so the training kiosk's minigame (EpisodeRunnerMinigame) stands in for the lock panel: 0 labels while it is open, four back after close. |
| 09_game_menu_no_labels.png | Game menu open: no labels visible (the nodes stay in the DOM but the layer is display:none by CSS), labels visible again after closing. |

Not shown live: scene teardown on a hub return (covered by unit tests; the hook is the scene's shutdown/destroy event); a lock minigame (none in this scenario).
