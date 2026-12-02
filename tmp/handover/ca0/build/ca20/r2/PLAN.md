# ca20 "Working away from the office": café build plan

Worktree `b-ca20-cafe`, branch `feat/ca20-cafe`, off main b10b2b50c. S = `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`. LAB = `scenarios/lab_physical_pentest/scenario.json.erb` (read only: never edited, nor its ink, nor its fixture entries). JS paths are under `public/break_escape/js/`. Art list: `ASSETS.md` beside this file.

## 1. Goal and the owner's picks

ca20 gets a walkable café, BeanBarrow, next to the depot training room. The player first sets a rogue access point there as the attacker, then comes back the next day as a customer and makes the Wi-Fi, laptop and phone-call choices with their own hands. The kiosk sort (the scored defend) and the `_defend` twin stay as they are.

- p1 A: "a walkable café room."
- p2 A: "a Wi-Fi panel on the laptop or phone. Owner: compatible with the physical pentest lab, where the player clicks an access point; with several APs in range the panel lists those in range and picking one acts the same as clicking that AP."
- p3 A: "the player sets the trap first. Owner: reuse the rogue access point features already built for lab_physical_pentest."
- p4 A: "Wi-Fi, the laptop at the counter and the call in the queue."
- p5 A: "defend twin unchanged."
- p6 B: "hold the r8 render until the café is built, then re-script."

## 2. Player experience, beat by beat

Rooms: `training_room` (as now: kiosk, Zainab, Fatima, Chidi, drinks machine) gets `connections.east: "cafe"`; the new room `cafe` (BeanBarrow, on the high street near the depot) has `connections.west: "training_room"`. The episode runner's world beats (ca15's pattern: `stepAways` with `event: episode_world_beat`, `resumeOnDone`) send the player through the door and bring them back to the kiosk when the beat's done global lands. Stages stay `brief, mistake, flip, defend, debrief`.

Cast (varied in age and background; recurring characters keep their own sprite keys and voices):
| Role | Character (sprite key) | Voice | Notes |
|---|---|---|---|
| Guide | Zainab Hussain (`zainab_hussain`) | Achernar | as now |
| Barista | new character, id `cafe_barista`, display name Kofi Mensah (Ghanaian-British, 50s, owner of BeanBarrow) | Sadachbia | ASSETS line 3; fallback in Q2 |
| Early customer, trap morning | Jun Watanabe (`jun_watanabe`) | none (silent) | a Tarrowby HR assistant on his way in; his laptop is the one that joins the copy |
| Neighbour, day two | Graham Whitfield (`graham_whitfield`) | Umbriel | a stranger at the next table |
| Queue | Agnieszka Duda (`agnieszka_duda`), Yusuf Demir (`yusuf_demir`) | Callirrhoe, Alnilam | customers |
| Caller | Lorna Easton (`lorna_easton`), facilities lead at Merrin & Sallow, a Tarrowby client | Erinome | phone NPC; her existing headshot is the call avatar |

No voice from training_room (Achernar, Vindemiatrix, Zubenelgenubi) is reused by a café character.

### 2.1 Brief (kiosk)
The brief and scenario_brief are rewritten: first the attacker's morning in the café, then two days on the road as yourself (the card on the train, the café day, the lost tablet). No "authorised exercise", no ", a fictional haulier" (see the merge order in 9). After the brief the runner offers the first world beat, `set_trap`.

### 2.2 The trap (attacker; café at opening time)
- The café is half open: chairs up on two tables (stacked-chair sprites shown by `revealOnGlobal` pairs on `ca20_cafe_open`), lights at the `closed` variant, Kofi behind the counter setting up. Kofi barks "We're not open yet, love. Ten minutes." if the player talks to him.
- Zainab's knot `set_trap` (person-chat, opened by the beat's mapping) hands over the pocket rogue AP (`#give_item` with the kit's world id `ca20_kit_rogue_ap`, paired as the load-bearing give_item/world-object rule requires). Its `hideable` block copies the lab's shape with one spot: `spots: ["cafe_window_plant"]` (plant-large12 by the window). Every other plant is decoration, so the hiding place and the next day always agree.
- Carry the box to the window plant and confirm "Hide the pocket rogue AP in this plant?" (plant-hiding.js, unchanged). A tap on the plant opens the existing rogue-ap console (`ca20_planted_ap`: `hiddenWith: ca20_kit_rogue_ap`, `wifiTwin: true`):
  - Recon: "BeanBarrow Guest" (open, signal 4, 3 clients, in scope, known client Jun's laptop), "Ashworth Books" (next door, out of scope, refusal), "TL-Van-07" (a Tarrowby van's hotspot, out of scope, refusal: not the target).
  - Clone: BeanBarrow Guest, with template "Accept page" (`ca20_portal_signin` false) or "Sign-in page" (asks for a work email and password; `ca20_portal_signin` true). The clone log names the copy "BeanBarrow Guest FREE".
  - Sign-in clone: `ca20_twin_guest` true starts Jun's walk-in (initiallyHidden + `walkIn` on his own mapping); he sits at a table with his laptop; a timer 10 s after `ca20_jun_seated` sets `ca20_trap_caught`, which shows the capture log line "Jun's laptop joined the copy; the sign-in page took a work email and password." (apCaptureLog, `npcId: jun_watanabe`, his headshot).
  - Accept-page clone: the log line "Jun's laptop joined the copy, ticked the box and got online. Nothing worth having." (a second apCaptureLog line on `ca20_trap_dud`), and Zainab barks the nudge "A page that asks for nothing gets nothing. What would they ask a work laptop for?" The player can re-clone with the sign-in page from the same console; the beat closes only on `ca20_trap_caught`.
  - On `ca20_trap_caught` Zainab's `trap_reasoning` knot opens: the player first picks why the copy worked (three ink choices: the stronger signal, the familiar name, the page; unvoiced), then Zainab gives the attacker's reasoning (stronger signal, a name they know, a page that asks for more than a café needs, and that the copy can carry the café's exact name without "FREE"). Closing it sets `ca20_trap_done`; Jun walks out; the runner returns the player to the kiosk.

### 2.3 Mistake (kiosk, two cards)
The sandbox shows `train_screen` and `lost_tablet` as cards. The three café beats (`cafe_call`, `mind_laptop`, `cafe_wifi`) carry `world.optionGlobal` and are played in the room instead (E3).

### 2.4 The café day (you; world beat `cafe_day` after mistake)
- The beat's mapping sets `ca20_cafe_open` at once (before the player can reach the café): lights at `open`, chairs down, the FREE access point appears, and Graham, Agnieszka and Yusuf walk in (initiallyHidden + `walkIn`, each on its own mapping keyed on `episode_world_beat` with `data.beatId === 'cafe_day'`, appended last). The box in the window plant is now the FREE access point: the hideable's new `retireOnGlobal: "ca20_cafe_open"` turns the host plant back into a plain plant (no console tap, overlay hidden), and `cafe_free_ap` (sprite rogue_ap_tucked, `revealOnGlobal: ca20_cafe_open`) is drawn at the same anchor.
- Zainab: "Day two, and it's you at the table now." / "Get online, get a coffee, take your calls. Do it how you'd really do it."
- **Wi-Fi.** The player's laptop (`player_laptop`, laptop1, `owner: "player"`) is open on the window table. Its authored `actions`: "Wi-Fi" (`open_wifi_panel`), "Lock the screen" (`lock_screen`), "Pick it up" (`default: true`, the normal take). The panel lists BeanBarrow Guest (signal 2), BeanBarrow Guest FREE (signal 4), and the authored row "Work phone hotspot". The chalkboard reads "Wi-Fi: BeanBarrow Guest, no password". Kofi answers "Ours is BeanBarrow Guest..." if asked.
  - BeanBarrow Guest: the venue's accept page opens in the device frame (inert page, an "Accept and connect" button, X). Accept sets `ca20_venue_accepted`.
  - FREE: the sign-in page opens (inert boxes; "Sign in" fills the boxes with a canned address and dots, then sets `ca20_free_signed_in`); X sets `ca20_free_closed` and Kofi barks "If you're after the Wi-Fi, it's the one on the board."
  - Hotspot: sets `ca20_hotspot_used`. It is labelled as the phone's own network and posts nothing.
- **The laptop at the counter.** Ordering means walking to the counter. Kofi's conversation offers a flat white (a consumable given and drunk from the inventory with a sound, as every consumable). Walking more than 2.5 tiles from the laptop with the screen open emits `workstation_owner_left:player_laptop` with `screenLocked: false` (E2); 6 s later, still away and open, Graham barks "Busy inbox you've got there." and `ca20_laptop_read` is set. The laptop's open/locked indicator lights (lighting.js workstationIndicators) show the state from the counter. Locked first: Graham "Nice spot by the window, this." Carried: Graham "Taking it with you? Can't blame you."
- **The call in the queue.** Closing Kofi's conversation after the order (`ca20_ordered`) rings Lorna 2 s later (`ring` mapping on `conversation_closed:cafe_barista`, `onMissed: "callback"`, `callbackWhen: "globalVars.ca20_outside === true"`). Answer: she asks for the alarm code and the room list from the survey. Choices: read them out (Agnieszka and Yusuf bark that they heard; `ca20_call_overheard`); "I'll call you back on the number I have" (safe); or Decline, step outside, then ring back.
- **Outside.** The café's front door (object `cafe_front_door`) has two authored actions: "Step outside" (sets `ca20_outside` true; the door's observation variant says you are on the pavement, out of earshot) and "Come back in" (sets it false). The ring-back is offered only while `ca20_outside` is true; the call's ink reads `ca20_outside` and runs the private version.
- `ca20_cafe_done` is set when a Wi-Fi pick exists and the call has ended, or by the 4-minute cap (a Wi-Fi nudge from Zainab at 90 s if the panel has never been opened). Zainab: "That's your day. Back to the kiosk when you're ready." The runner returns the player.

### 2.5 Flip, defend, debrief
- Flip (montage, heading "Where it led"): all five beats; the café three read from their option globals; an unplayed world beat shows the unsafe line with no "your choice" mark, as an unanswered card does today. `flipBeat` stays `cafe_wifi`.
- Defend: the kiosk sort, scored, unchanged.
- Debrief: as now, plus the café slips in the recap (E3).
- "Carry on" on either world beat skips it, as in ca15.

## 3. Changes by file

### S (ca20)
- Top level: `scenario_brief`, `strings.brief` rewritten (no exercise or fictional-firm wording). `timers` block (new): `ca20_t_capture` (startOnGlobal `ca20_jun_seated`, 10000 ms, condition `globalVars.ca20_portal_signin === true && !globalVars.ca20_trap_caught`, sets `ca20_trap_caught`), `ca20_t_dud` (same start, condition portal_signin false, sets `ca20_trap_dud`), `ca20_t_glance` (startOnGlobal `ca20_laptop_left_open`, 6000 ms, condition `globalVars.player_laptop_owner_away && !globalVars.player_laptop_screen_locked`, sets `ca20_laptop_read`), `ca20_t_wifi_nudge` (startOnGlobal `ca20_cafe_open`, 90000 ms, condition no panel opened), `ca20_t_cap` (startOnGlobal `ca20_cafe_open`, 240000 ms, sets `ca20_cafe_done`).
- `networks` (new top-level block, withheld from the bootstrap by WITHHELD_SCENARIO_KEYS): `beanbarrow_guest` `{ "name": "BeanBarrow Guest", "wifi": { "ssid": "BeanBarrow Guest" } }`, `beanbarrow_free` `{ "name": "BeanBarrow Guest FREE", "wifi": { "ssid": "BeanBarrow Guest FREE" } }`. Both open (no psk), no hosts.
- `awarenessEpisode.stepAways`: `{ id: "set_trap", after: "brief", event: "episode_world_beat", doneGlobal: "ca20_trap_done", pickedKey: "trapBeatPicked", strings: "worldBeatTrap", facilitated: false, resumeOnDone: true }` and `{ id: "cafe_day", after: "mistake", ..., doneGlobal: "ca20_cafe_done", pickedKey: "cafeBeatPicked", strings: "worldBeatCafe", ... }`. Strings `worldBeatTrap` / `worldBeatCafe` (heading, text, waiting).
- `mistake.beats`: `cafe_call`, `mind_laptop`, `cafe_wifi` gain `"world": { "optionGlobal": "ca20_call_pick" | "ca20_laptop_pick" | "ca20_wifi_pick" }`. Option ids kept. Situation text, option labels and both montage lines rewritten to match the room (not voiced):
  - cafe_call: situation "In the café queue, Lorna from Merrin & Sallow rang for the alarm code and the room list." Options "Read them out in the queue" / "Called back from outside, or said you'd ring back". Montage: read_it_out "Two people in the queue heard the alarm code and the room list. Merrin & Sallow changed the code the next day, and every cleaner needed the new one."; call_back "You gave Lorna the code from the pavement, where nobody else could hear it."
  - mind_laptop: situation "You went to the counter to order." Options "Locked the screen or took the laptop with you" / "Left it open on the table". Montage: leave_it "The man at the next table read your open inbox while you waited for your coffee. He meant nothing by it; the screen was just there."; take_it "There was nothing on the table for anyone to read."
  - cafe_wifi: situation "Two networks looked like the café's. The stronger one's page asked for your work email and password." Options "Signed in on the stronger network" / "Used the café's own network or your phone's hotspot". Montage: sign_in_fake "BeanBarrow Guest FREE was the box in the plant. Your work password went to whoever put it there, and by the afternoon someone had signed in as you from across town."; venue_or_hotspot "You used the network on the board, or your own hotspot, and the copy in the plant got nothing from you." (No line says the VPN made a sign-in safe.)
  - lost_tablet: situation "That evening, on the train home, the survey tablet isn't in your bag." and its two montage lines move from the café to the train.
- `conceptPanel`: one sentence added to "The look-alike and the over-asking page": "A copy can carry the venue's exact name; the word FREE is not the tell." The "mostly fine" framing stays.
- Room `cafe` (type `room_ca20_cafe`, copied from room_qdc_break; door_sign "BeanBarrow"; lighting variants `closed`/`open` keyed on `ca20_cafe_open`; `chatBackground` after the POV background exists). Objects: counter (ASSETS 1) with qdc_espresso1, coffee_cups1, cake1 on it; chalkboard; four tables (ASSETS 2) with aw_chair_* slate chairs as seat objects; stacked chairs (two pairs, revealOnGlobal); `cafe_window_plant` (plant-large12), plant-large13 and planter_fig1 as decoration; `cafe_guest_ap` (lw_guest_ap sprite, `wifiAp`, `network: beanbarrow_guest`, `ssid: "BeanBarrow Guest"`, `open: true`, `wifiSignal: 2`, `joinView: false`, `linkName: "BeanBarrow Guest (connected)"`, `portal` accept page); `cafe_free_ap` (rogue_ap_tucked, `wifiAp`, `network: beanbarrow_free`, `ssid`, `open: true`, `wifiSignal: 4`, `joinView: false`, `revealOnGlobal: ca20_cafe_open`, `linkName`, `portal` sign-in page); `ca20_kit_rogue_ap` (as the lab's kit, spots `["cafe_window_plant"]`, `retireOnGlobal: "ca20_cafe_open"`); `ca20_planted_ap` (console: apScan, apPortal templates `accept` and `signin`, apCaptureLog for `ca20_trap_caught` and `ca20_trap_dud`); `player_laptop` (laptop1, `owner: "player"`, `playerLeaveRadius: 2.5`, `revealOnGlobal: ca20_cafe_open`, takeable, droppable, `actions`, `wifiPanel: { extraRows: [{ id: "hotspot", ssid: "Work phone hotspot", signal: 3, setGlobal: "ca20_hotspot_used" }] }`); `cafe_front_door` (authored actions Step outside / Come back in).
- Room `training_room`: `connections: { east: "cafe" }`.
- NPCs in `cafe`: `cafe_barista` (visible in both phases; ink `cafe_barista.ink`), `jun_watanabe` (initiallyHidden; walkIn on `ca20_twin_guest` + portal_signin or dud; walkOut on `ca20_trap_done`), `graham_whitfield`, `agnieszka_duda`, `yusuf_demir` (initiallyHidden; walkIn on the cafe_day beat; barks in JSON). Phone NPC `lorna_easton` (`npcType: phone`, `phoneId: player_phone`, avatar lorna_easton_headshot.png, ink `lorna_easton.ink`, voiced).
- `startItemsInInventory`: the work phone (`type: phone`, `phoneId: player_phone`), no action menu change.
- Globals (declared, defaults false or ""): `ca20_trap_offered`, `ca20_trap_given`, `ca20_twin_guest`, `ca20_portal_signin`, `ca20_jun_seated`, `ca20_trap_caught`, `ca20_trap_dud`, `ca20_trap_done`, `ca20_cafe_open`, `ca20_venue_accepted`, `ca20_free_signed_in`, `ca20_free_closed`, `ca20_hotspot_used`, `ca20_panel_opened`, `ca20_wifi_pick`, `ca20_laptop_left_open`, `ca20_laptop_read`, `ca20_laptop_pick`, `ca20_ordered`, `ca20_outside`, `ca20_call_overheard`, `ca20_call_pick`, `ca20_call_ended`, `ca20_cafe_done`.
- eventMappings appended LAST on Zainab's array (the six existing keep their indexes): episode_world_beat beatId set_trap → knot `set_trap`; ca20_trap_dud → bark; ca20_trap_caught → knot `trap_reasoning`; episode_world_beat beatId cafe_day → setGlobal `ca20_cafe_open` + knot `cafe_day`; the pick writers below; ca20_cafe_done → bark. Pick writers (last relevant write wins, sticky where a consequence already happened):
  - `ca20_wifi_pick`: `ca20_free_signed_in` → "sign_in_fake" (always, overrides); `ca20_venue_accepted` or `ca20_hotspot_used` → "venue_or_hotspot" only while `!ca20_free_signed_in`. FREE joined and closed writes nothing.
  - `ca20_laptop_pick`: `workstation_owner_left:player_laptop` with `screenLocked === false` → "leave_it" + `ca20_laptop_left_open`; with `screenLocked === true` → "take_it" only while `!ca20_laptop_read`; `item_picked_up:player_laptop` → "take_it" only while `!ca20_laptop_read`. A return writes nothing.
  - `ca20_call_pick`: set by Lorna's ink (`read_it_out` sets it and `ca20_call_overheard`; `call_back` only while the pick is not read_it_out).
  - NPC mappings on each café NPC's own array (walkIn/walkOut, barks), on Kofi (`conversation_closed:cafe_barista` with `ca20_ordered && !ca20_call_rung` → ring Lorna, delayMs 2000).
  - Run `tools/check_mapping_index_drift.rb main` after.
- Ink: `ink/zainab_hussain.ink` new knots `set_trap`, `trap_reasoning`, `cafe_day`, `cafe_wrap`; new `ink/cafe_barista.ink`, `ink/lorna_easton.ink`. Compiled JSON beside each. `#give_item` paired with the world id.
- `scripts/ink_runtime_check/missions.json`: a ca20 routes block (own block only).
- `mission.json`: description updated (no fictional-firm wording).
- `scenarios/test_wifi_panel/` (new focused test scenario, E1/E2).
- Defend twin: unchanged.

## 4. Engine work

### E1. Wi-Fi panel (shared with lab_physical_pentest; off in the lab)
- **Rows.** New `systems/wifi-panel.js` (`window.wifiPanel`): `inRange()` returns the loaded sprites in the player's room with `scenarioData.wifiAp === true` that are visible (revealOnGlobal met), sorted by `wifiSignal` then label. Label = `ssid`, else the AP's `name` (the lab today shows "Ledgerwell-Staff access point" and "Ledgerwell-Guest access point"). The client never reads or sends a network's `wifi` block. `wifiTwin` consoles (the lab's planted_rogue_ap) are never rows. Each row `{ apId, label, open, signal, joined }`; `open` is the AP's authored `open` (absent: no lock mark), `joined` comes from `networkLinks.heldAt(apId) !== null` (network membership is withheld from the client).
- **Pick.** `pick(apId)` closes the panel, then calls `networkLinks.interactWifiAp(sprite)` on that sprite, the same call a click makes (interactions.js:1050). Every prompt, event, global, foothold, task and ops-log row is the click's. Extra rows (`wifiPanel.extraRows`) write their `setGlobal` through writeGlobal and post nothing.
- **Entry.** `open_wifi_panel` action type in apply-actions.js (new case; reads `wifiPanel` from the source object, sets `<id>_panel_opened`). A carried laptop gets "Wi-Fi" first in its tray menu (inventory-menu.js: a new branch for items with `wifiPanel`, placed before the generic droppable entries; every existing entry and its order is unchanged; no new static import). No phone menu; the phone tray click still opens phone-chat.
- **Minigame.** `minigames/wifi-panel/wifi-panel-minigame.js`, registered as `wifi-panel` in minigames/index.js and minigame-registry.js. Rows drawn with `wifiRow` (triage-kinds.js:998, exported) and the triage `tri-wifi-*` CSS loaded with the panel, in the shared device frame (device-frame.css), pixel fonts, 2px borders, X closes, textContent only.
- **Portal.** wifi-panel.js listens for `network_joined` with `already === false`; when that AP's scenarioData has `portal: { page, button, submitGlobals, closeGlobals }`, it opens the page with renderLandingPage (inert boxes, as the console's preview) plus its own pixel-UI button (`button`: "Sign in" or "Accept and connect") and X. No real input. "Sign in" fills the inert boxes with a canned address and dots, then writes `submitGlobals`; X writes `closeGlobals`. Lab APs have no `portal`.
- **joinView.** network-links.js, one guarded line: `if (body.first && data?.joinView !== false) this.open(...)`. The AP's scenarioData is passed through `join()`; absent in the lab, so the lab path is identical.
- **Server.** network_access.rb `join_network!`: an AP hidden by `revealOnGlobal` (`hidden_until_reveal?`, :137) answers 403 `{ reason: 'unreachable' }`, exactly as the hidden jack at :251-253. No room-answer change: `attach_network_state!` is untouched, so no golden moves. The server checks its own copy of the global; ca20 sets `ca20_cafe_open` at the start of the beat, long before the laptop can be reached, and the live proof joins straight after the reveal.
- **Schema and validator.** Schema: `ssid`, `open`, `wifiSignal`, `joinView`, `portal` (object), `wifiPanel` (object), `actions[].default`, hideable `retireOnGlobal`, action type `open_wifi_panel`, `lock_screen`. `scripts/validate_network.rb`: on a wifiAp with `ssid`, it must equal `networks.<network>.wifi.ssid`; `open: true` must match a network with no psk; `portal` only on wifiAp objects, with a page shape. Every rule is silent when the field is absent, so the lab and every other networked scenario print nothing new.
- **Test bridge.** `window.__test.wifiPanel.open()` / `.rows()` / `.pick(id)` in systems/test-bridge/.
- **Tests.** `test/js/wifi-panel.test.mjs`: in-range filter, hidden APs dropped, wifiTwin never listed (the lab's planted_rogue_ap shape), sort, label falls back to `name`, pick closes the panel then calls interactWifiAp with the same sprite, extra row writes only its global, joined mark from heldAt. Parity test: a click and a panel pick produce the same event sequence on a stubbed api (open AP; keyed AP wrong key then right; already joined). Portal: opens once per AP (not on `already`), Sign in writes only globals, X writes closeGlobals. `network-links.test.mjs` extended for `joinView: false`. Rails: `test/models/break_escape/network_access_*`: revealOnGlobal AP join refused 403 unreachable while the global is false, accepted once true; a lab-shaped AP unchanged. Validator: the new rules fire on test_wifi_panel's bad cases and stay silent on LAB. New static imports go into each JS test-harness copy list.

### E2. Player-owned laptop (workstation-state.js)
- `owner: "player"`: presence is the player's distance to the object (`playerLeaveRadius` tiles), checked on the needs tick (ca20 has needs NPCs, so the tick runs) and written only on a change. Leave emits `workstation_owner_left:<id>` `{ objectId, ownerId: "player", screenLocked, reason: "walked_away" }` and sets `<id>_owner_away`, `<id>_screen_locked`; return emits `workstation_owner_returned:<id>`. The reload reset of owner_away pairs (workstation-state.js ~503-511) covers it.
- `lock_screen` action: sets `screenLocked` (and the global) and emits `workstation_player_locked:<id>`; the next leave carries `screenLocked: true`. Returning unlocks it.
- Carried: picking it up ends presence checks (no leave event); `item_picked_up:<id>` is the signal. A drop lands at the player's feet (item-drop.js); the object is found by id and presence resumes from where it lies.
- `actions[].default: true` in action-menu.js runs the object's normal interaction (the take). The dispenser actions and the fridge Eat/Drop menu are untouched.
- Tests: `test/js/workstation-state-player.test.mjs` (leave open, leave locked, carried, dropped and left, return, reload with no away record); existing `workstation-state.test.mjs`, `lighting-workstation-indicators.test.mjs`, `action-menu.test.mjs`, `inventory-menu.test.mjs`, `item-drop.test.mjs` green.

### E3. Mistake beats played in the world (episode runner)
- episode-model.js: a mistake beat with `world.optionGlobal` is left out of the consequence sandbox; `worldChoices(episode, globals)` reads each option global (a valid option id, else unplayed). `montageProps` takes card choices merged with world choices.
- Recap: at the flip, the runner rebuilds `sandbox` as the card recap already stored at the mistake stage plus `sandboxRecap` over the world beats, and saves it with the same state patch path (`'sandbox' in patch`, episode-model.js ~716) on the episode's state global `episode_e20_remote_and_mobile_working_state`. Written once, bounded to five beats.
- Validator: `optionGlobal` must be declared; each `stepAways` entry must survive `stepAwayBeats` (warn when one is dropped by a shared `pickedKey` or `after`).
- Tests: `test/js/episode-model-world-beats.test.mjs` (sandbox skips world beats; montage from globals; unplayed shows the unsafe line untaken; both ca20 stepAways survive; recap after a reload between flip and debrief); ca15 and ca19 montage tests green.

### E4. Plant hiding: retire on a global
- plant-hiding.js: an optional `hideable.retireOnGlobal`. While that global is true the host plant takes no console tap and the overlay is hidden (on load and live through `global_variable_changed`). The server's hiddenDevices record is untouched. Absent in the lab, so nothing changes there. Test in `test/js/plant-hiding.test.mjs`; `test/unit/hiding_spots_test.rb` stays green (no spot list change).

## 5. Voiced lines

New: 39. Changed: none (Zainab's existing lines and the training-room chatter stay). npc-dialog-review runs on the new lines before voicing. No variables, no stage directions; `#delivery:` tags for performance.

Zainab Hussain (Achernar), 14:
1. "Before we're you, we're them. Half the depot buys its coffee here."
2. "This box copies a Wi-Fi name. Tuck it in the big plant by the window, then open its console."
3. "The plant by the window. Nobody looks at it till lunch."
4. "Scan first. Then copy the one the regulars already trust."
5. "A page that asks for nothing gets nothing. What would they ask a work laptop for?"
6. "Stronger signal, and a name he already knew. Nobody checks who runs a network."
7. "And the page asked for more than a café ever needs. That's where his work password went."
8. "It didn't need the word free, either. A copy can carry the café's exact name."
9. "Tomorrow you're the customer. Same café, same box in the plant."
10. "Day two, and it's you at the table now."
11. "Get online, get a coffee, take your calls. Do it how you'd really do it."
12. "You still haven't got online. The laptop's waiting."
13. "That's your day. Back to the kiosk when you're ready."
14. "Time's nearly up. Finish what you're doing and head back."

Kofi Mensah, barista (Sadachbia), 7:
1. "We're not open yet, love. Ten minutes."
2. "Morning! What can I get you?"
3. "Flat white, coming up. Card on the reader when you're ready."
4. "Ours is BeanBarrow Guest. It's on the board. No password, just tick the box."
5. "FREE? That's not ours. We've only got the one."
6. "There you go. Mind, it's hot."
7. "If you're after the Wi-Fi, it's the one on the board."

Graham Whitfield, neighbour (Umbriel), 5: "Busy inbox you've got there." / "Nice spot by the window, this." / "Taking it with you? Can't blame you." / "Best flat white in Tarrowby, they say." / "Rain's holding off, at least."

Lorna Easton, caller (Erinome), 9:
1. "Hello, it's Lorna at Merrin and Sallow. Have you got a minute?"
2. "The cleaners are locked out of the new building, and I'm stuck in Leeds."
3. "Can you read me the alarm code and which rooms they can use? It's on your survey."
4. "Sorry, I know it's a lot to ask on the phone."
5. "Brilliant, thank you. That's them sorted."
6. "Of course. Ring me when you're somewhere quiet."
7. "Thanks for ringing back. Is that better?"
8. "Perfect. And nobody heard it but me."
9. "Thanks. I'll let them know."

Queue, 4: Agnieszka Duda (Callirrhoe) "Did she just read out an alarm code?" / "They've run out of croissants again." Yusuf Demir (Alnilam) "I really didn't need to hear that." / "Long queue for a Tuesday."

Player lines are ink choices (unvoiced). Jun Watanabe has no lines.

## 6. Art

New (ASSETS.md, each needs the owner's yes, one at a time): café counter (create_map_object, cropped 110x44), café table without chairs (create_map_object, cropped 40x32), barista character (pixellab-character-pipeline, 80x80 walk atlas, 32x32 headshot, talk visemes), café POV background (room-pov-background, 400x400). Everything else reused by key (ASSETS.md REUSED). Until the art lands, the café builds with reception_counter1 and glass_coffee_table1 as stand-ins and the barista on the fallback sprite (Q2), so the slices are testable.

## 7. Scoring and rubric

- Score unchanged: only the kiosk sort counts. The café picks feed the montage and the debrief recap, unscored as the cards were.
- Each pick records what the player did: signing in on FREE (not joining it), the laptop's state when they actually walked off (a return after leaving it open is not safe; a read inbox sticks), the call's last outcome. Mistakes show in the room as they happen (Graham's bark, the queue barks, the sign-in page) and again in the montage and the recap.
- Rubric (CA_FUN_USP_RUBRIC): F1 2→3 (the first minute is hiding a box in a plant); F3 2→3 (choices change the room); F4 1→3 (a café with a barista, a queue and a neighbour); O1 1→3 (the player runs the scan and the clone); O2 2→3 (the player says why the copy worked, then Zainab gives the attacker's reasoning); P1 2→3 (the three habits done by hand). Target about 24/27 against 18 now.

## 8. Trailer

r8 shots 3 to 5 (topic, pick, led) go stale; r8 stays held (p6 B). New shots: hiding the box in the window plant; the console scan and clone; Jun's laptop in the capture log; the Wi-Fi panel with two names and the stronger one; the FREE sign-in page; the open-laptop indicator from the counter with Graham's glance; the phone ringing in the queue; stepping outside. r9 is scripted after the build lands. The r8:36 citation is the stages list, not `disableAttacks`.

## 9. Risks, owner questions, build order

Risks:
- Fixtures. ca20 and ca20_defend are in both ops-unchanged suites (`test/js/ops-unchanged-validator.test.mjs:40`; `test/support/ops_unchanged_cases.rb:120` CORE_NAMED_EXTRA, goldens `test/fixtures/files/ops_unchanged/core_ca20_remote_and_mobile_working*.json`). The new top-level `networks` block also adds join steps to ca20's capture. Only ca20's own entries are re-recorded, in slice 6, from a tree with no validator, schema or model edits pending. core_lab_physical_pentest.json, network_ops_unchanged_test.rb and every test_access_* fixture are never touched; if any other entry fails, stop and flag it.
- fix/ca-fictional-copy (b-ca-copy) edits S. This branch rebases onto it after it lands; the re-record follows that rebase.
- The hidden-AP refusal reads the server's copy of `ca20_cafe_open`; the live proof joins FREE straight after the reveal to rule out lag.
- The join adds a network_link item to the inventory; `linkName` makes it read "BeanBarrow Guest (connected)".

Owner questions:
1. The panel's FREE sign-in page has no real text box: "Sign in" fills the boxes with a canned address and dots, so no learner ever types a real password. Is that right, or do you want the boxes left empty?
2. Barista: approve a new character (ASSETS line 3), or use the fallback: an existing generic sprite (female_blowse_v2 with its headshot) named as the barista?
3. The caller is Lorna Easton (Merrin & Sallow's facilities lead, existing cast, existing headshot) instead of a new character. OK?
4. Approve ASSETS lines 1, 2 and 4 (one at a time).

Build order (each slice leaves the game working; commit each before testing):
1. E1 server: hidden-AP 403 refusal + Rails tests; lab routes r1..r6, ops-unchanged JS test, network_ops_unchanged_test.rb green with no fixture change.
2. E1 client: panel, portal, joinView, open_wifi_panel, validator/schema rules, test bridge, test_wifi_panel; JS tests; live proof in test_wifi_panel and the lab (panel opened through the test bridge only).
3. E2 + E4: player laptop, lock_screen, default action, retireOnGlobal; tests; live proof in test_wifi_panel.
4. E3: world beats in the montage and the recap; tests.
5. Engine slice lands on main (hash to BE0 with the full run list).
6. Rebase onto main (after b-ca-copy lands). Fixture step on its own: re-record ca20's entries only (`OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca20_remote_and_mobile_working node test/js/ops-unchanged-validator.test.mjs`; `ONLY=core_ca20_remote_and_mobile_working bin/rails app:ops:unchanged:capture`) from a tree with no validator, schema or model edits pending, after the S changes of slices 7 and 8 are written. The `_defend` entries must not move. Commit the fixtures alone; the commit's `git diff --stat` shows only ca20 entries and goes in the hash message to BE0.
7. ca20 café room with stand-in props, the trap beat, ink, mappings; validator, ink compile, routes, live.
8. The café day (Wi-Fi, laptop, call, outside), dialogue review, then TTS (39 lines).
9. Art after the owner's yes, then dressing, lighting, office life, then the POV background.
10. Trailer r9 script (separate round).

## 10. Verification

- `ruby scripts/validate_scenario.rb` on ca20, ca20_defend, test_wifi_panel; LAB with `--skip-ink --no-graph` to show no new lines. `tools/check_mapping_index_drift.rb main`.
- Ink: compile; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca20_remote_and_mobile_working/`; every ca20 route in missions.json (maxRun 9); reopencheck.
- Lab run list (every slice that touches engine code): `node scripts/ink_runtime_check/lab_pp_routes/route.js r1` to `r6`; `bin/test-js test/js/ops-unchanged-validator.test.mjs`; `bin/rails test test/controllers/break_escape/dispense_test.rb`; `bin/test-js test/js/item-drop.test.mjs test/js/inventory-menu.test.mjs test/js/action-menu.test.mjs`; `bin/rails test test/controllers/break_escape/network_ops_unchanged_test.rb`; `bin/ops-golden-compare`.
- `bin/test-js` for the new and touched tests (wifi-panel, network-links*, workstation-state*, plant-hiding, rogue-ap*, social-episode-*, episode-model-world-beats, lighting-workstation-indicators); `bin/rails test` for network_access and the payload scan (`RUN_OPENED_SCAN=1`); `test/unit/hiding_spots_test.rb`; `bin/rubocop` on touched Ruby.
- Live proof: a keyless server started from this worktree on a free port in 3400–3499, fresh games via new-game.sh only (no new Mission rows without asking; no game-row edits; BE_SPRITE set and restored).
  - test_wifi_panel: every row type; keyed AP prompt; hidden AP absent, then present and joinable after its global; portal both ways; the carried laptop's tray Wi-Fi.
  - Lab, against a main-checkout run on another port: click lw_guest_ap and lw_staff_ap, same prompts, events, footholds and ops-log rows as main; `__test.wifiPanel.open()` lists both by their names (the `name` fallback), never planted_rogue_ap; picking each gives the click's outcome.
  - ca20 both ways: trap with the accept page (dud log, nudge, no close) then the sign-in page (capture, reasoning, return); day two: the plant has no console and FREE sits in it; venue accept; FREE sign-in; FREE close then venue; hotspot only; laptop left open (glance), locked, carried, left open and back within 6 s (still leave_it); call read out, call back, declined then rung back outside; the 4-minute cap with no Wi-Fi pick (unplayed); montage and debrief recap show the café slips, including after a reload between flip and debrief; a reload mid-café keeps the NPCs and fires no mapping twice; kiosk sort and debrief unchanged. Screenshots of the panel, both portals, the console, the plant on day two and the laptop states looked at. `tools/playtest/verify-run.rb` shows progress.
