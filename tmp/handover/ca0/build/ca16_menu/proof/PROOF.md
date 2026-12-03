# ca16 M-1 live proof: tray menu clear of receptacles, floating labels

Game: fresh test_receptacle_drop (id 15543), keyless server on :3472, headless Chromium, throttleFps(20), player sprite female_office_worker_v2. Script: proof.mjs, raw data: proof-result.json. Console errors: none.

| Shot | What it shows |
| --- | --- |
| 01_before_pickup.png | Nothing held: no labels (labelsBefore is empty). |
| 02_holding_labels.png | Test mug picked up: GNF labels over test box, test tray, test folder and test waste bin (within reach + 3 tiles). Folder and bin are 0.6 tile apart; the bin label is lifted one row so both read. |
| 03_menu_open.png | Tray menu opened with the click point on the middle of the receptacles. The menu sits to the left; overlap with every receptacle sprite and every label is 0 px (menuOverlap in proof-result.json). Entries: Put in Test box, Drop here, Examine. |
| 04_after_drop.png | After "Put in Test box": item gone from the tray, all labels removed (labelsAfter is empty), the NPC bark "a into box." confirms the put. |

Label style (measured in the browser): font-family GNF, 2px border, border-radius 0.
