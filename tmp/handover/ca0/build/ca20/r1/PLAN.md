# ca20 "Working away from the office": café build plan

Worktree `b-ca20-cafe`, branch `feat/ca20-cafe`, off main b10b2b50c. S = `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`. LAB = `scenarios/lab_physical_pentest/scenario.json.erb`. JS paths are under `public/break_escape/js/`.

## 1. Goal and the owner's picks

Give ca20 a walkable café where the player first sets a rogue access point as the attacker, then sits in the same café as a customer and makes the Wi-Fi, laptop and phone-call choices with their hands. The kiosk sort (the scored defend) and the `_defend` twin stay as they are.

- p1 A: "a walkable café room."
- p2 A: "a Wi-Fi panel on the laptop or phone. Owner: compatible with the physical pentest lab, where the player clicks an access point; with several APs in range the panel lists those in range and picking one acts the same as clicking that AP."
- p3 A: "the player sets the trap first. Owner: reuse the rogue access point features already built for lab_physical_pentest."
- p4 A: "Wi-Fi, the laptop at the counter and the call in the queue."
- p5 A: "defend twin unchanged."
- p6 B: "hold the r8 render until the café is built, then re-script."

## 2. Player experience, beat by beat

Rooms: `training_room` (kept: kiosk, Zainab, Fatima, Chidi, drinks machine) with an open door east to a new room `cafe` ("BeanBarrow", a café in Tarrowby's town). The pattern is ca15's: the runner's world beats (`stepAways`, `episode_world_beat` with `beatId`, `resumeOnDone`) send the player into the second room and bring them back to the kiosk when the beat's done global lands.

Stages stay `["brief", "mistake", "flip", "defend", "debrief"]`; two world beats are added, one after `brief` and one after `mistake`.

1. **Brief (kiosk).** Rewritten brief: first the attacker's morning in a café, then two days on the road as yourself. Look up (world beat `set_trap`, after brief).
2. **The trap (attacker, café before opening).** Zainab's knot `set_trap` hands over the pocket rogue AP (`#give_item`, kit item type `rogue_ap`, the lab's own `hideable` block). The café is dim (chairs up, lighting variant `closed`). The player carries the box to any large plant in the café and hides it (plant-hiding.js, unchanged). Clicking the plant opens the existing rogue-ap console:
   - Recon: "BeanBarrow Guest" (open, Strong, 4 clients, in scope), "Ashworth Books" next door (out of scope, refusal), "TL-Van-07" (a Tarrowby van hotspot, out of scope).
   - Clone: BeanBarrow Guest, template "Terms page" (harvests nothing) or "Sign-in page" (asks for a work email and password). The copy is named "BeanBarrow Guest FREE" in the clone log text.
   - Log: about 12 s after a sign-in clone, a timed mapping sets `ca20_trap_caught` and the Log shows "A laptop joined the copy. Its owner typed a work email and a password into the sign-in page." (apCaptureLog line, generic wording, no tool names). A terms-page clone logs "A laptop joined the copy, ticked the box, and got online. Nothing worth having." Zainab barks the attacker's reasoning (stronger signal, familiar name, a page that asks for more than a café needs). `ca20_trap_done` closes the beat; the watcher returns the learner to the kiosk.
3. **Mistake (kiosk), two cards.** Train screen (day one morning) and lost tablet (moved to "day one, evening, on the train home"). The three café cards (call, laptop, Wi-Fi) move into the room.
4. **The café day (you, world beat `cafe_day` after mistake).** Card line on the kiosk: "Day two. It's you at the table now. Look up." Zainab: "Same café, opening time. Your table's by the window." The café is lit and open (lighting variant `open`; `revealOnGlobal: ca20_cafe_open` shows barista, neighbour and queue extras, and the look-alike AP).
   - **Wi-Fi.** The player's laptop sits open on their table (object `player_laptop`, `owner: "player"`). Its action menu offers "Wi-Fi", "Lock the screen" and "Pick it up". "Wi-Fi" opens the Wi-Fi panel: BeanBarrow Guest (open, Fair) and BeanBarrow Guest FREE (open, Strong). The chalkboard menu names the network; the barista answers "which one's yours?" if asked. Joining the venue's network shows a terms page (tick the box, done) and a status line "Tarrowby Connect: connected". Joining FREE opens a sign-in page asking for the work email and password; the player can type or close it (nothing typed is kept; only a global is written). The work phone's "Use hotspot" (inventory item action) is the third safe route.
   - **The laptop at the counter.** Ordering means walking to the counter (barista conversation: order a flat white, a consumable used with a sound). Leaving the table with the screen open fires `workstation_owner_left:player_laptop`; after 6 s still away, the neighbour (the next table) glances: bark "Busy inbox you've got there." and `ca20_laptop_read` is set. Locking it first, or carrying it, gives nothing to read; the neighbour barks something ordinary.
   - **The call in the queue.** While the player stands in the counter queue, Gareth Pye (a client, phone NPC) rings asking for the alarm code and the room list. Ink choices: read them out (the queue extras bark that they heard; `ca20_call_overheard`), "I'll call you back" (safe), or step outside the café door first and then answer (safe; the call's ink reads `ca20_outside`).
   - `ca20_cafe_done` is set once the player has made a Wi-Fi choice and either the call has ended or 3 minutes have passed; Zainab barks "That's your day. Back to the kiosk when you're ready." and the watcher returns the learner.
5. **Flip (kiosk, montage).** "Where it led." The montage lists all five beats, the café three read from the room (section 4, E3). `flipBeat` stays `cafe_wifi`.
6. **Defend (kiosk sort, scored, unchanged).** 7. **Debrief** (unchanged structure; concept panel and Monday card kept; habit line kept).

Skipping: "Carry on" on either beat is allowed (as ca15). A skipped café beat shows its montage beat with both outcomes and no "your choice" mark.

## 3. Changes by file

- **S (ca20):**
  - `stages` unchanged; `stepAways` added: `set_trap` (after brief, doneGlobal `ca20_trap_done`, resumeOnDone, facilitated false) and `cafe_day` (after mistake, doneGlobal `ca20_cafe_done`, resumeOnDone, facilitated false).
  - `mistake.beats`: train_screen and lost_tablet as cards; cafe_call, mind_laptop, cafe_wifi gain `"world": { "optionGlobal": "ca20_call_pick" | "ca20_laptop_pick" | "ca20_wifi_pick" }` (E3). Option ids kept so existing montage lines are reused; lost_tablet text and its two montage lines rewritten (the tablet is lost on the train, not in the café).
  - Strings: brief, scenario_brief, endGoal, worldBeat/worldBeatWaiting/worldBeatHeading per beat (strings keys `worldBeatTrap`, `worldBeatCafe`), flipHeading "Where it led", conceptPanel unchanged.
  - `networks`: `cafe_guest` `{ wifi: { ssid: "BeanBarrow Guest" } }` and `cafe_free` `{ wifi: { ssid: "BeanBarrow Guest FREE" } }`, both open.
  - Room `cafe`: type re-dressed `room_qdc_break` (or a new `room_ca20_cafe` tilemap copied from it), connection west to training_room (training_room gets `east: cafe`); objects: counter, 4 tables, chalkboard menu, coffee station, 3 large plants (hiding spots), `cafe_guest_ap` (wifiAp, network cafe_guest, `wifiSignal: 2`), `cafe_free_ap` (wifiAp, network cafe_free, `wifiSignal: 4`, `revealOnGlobal: ca20_cafe_open`, sprite rogue_ap_tucked in the plant by the window, `joinView: false`, `portal` sign-in page), `cafe_guest_ap` also `joinView: false` and a terms `portal`; `planted_rogue_ap`-style console object `ca20_planted_ap` (`hiddenWith: ca20_kit_rogue_ap`, `wifiTwin`, `apScan`, `apPortal` with templates `terms` and `signin`, `apCaptureLog`); `player_laptop` (`owner: "player"`, `playerLeaveRadius: 2.5`, `lockAction: true`, takeable, `wifiPanel: true`). Lighting variants `closed`/`open` keyed on `ca20_cafe_open`.
  - NPCs in cafe: barista, neighbour, two queue extras (awareness cast, `revealOnGlobal: ca20_cafe_open`), Gareth Pye as a phone NPC (`call` config, ink `gareth_pye.ink`).
  - Inventory: `startItemsInInventory` gets the work phone (`type: phone`, `wifiPanel: true`, `hotspot: { setGlobal: "ca20_hotspot_used" }` via an item action, see E1).
  - Globals (declared): `ca20_trap_offered`, `ca20_trap_given`, `ca20_twin_guest`, `ca20_portal_signin`, `ca20_trap_caught`, `ca20_trap_done`, `ca20_cafe_open`, `ca20_wifi_pick` (string, "" until set), `ca20_laptop_pick`, `ca20_call_pick`, `ca20_laptop_read`, `ca20_call_overheard`, `ca20_outside`, `ca20_hotspot_used`, `ca20_free_signed_in`, `ca20_free_closed`, `ca20_cafe_done`.
  - eventMappings, all appended LAST on Zainab's array (existing six keep their indexes): episode_world_beat beatId set_trap → knot `set_trap`; beatId cafe_day → setGlobal ca20_cafe_open + knot `cafe_day`; global ap_twin cloned with signin → timer → ca20_trap_caught; ca20_trap_caught → bark + ca20_trap_done; network_joined:cafe_guest_ap → ca20_wifi_pick "venue_or_hotspot"; network_joined:cafe_free_ap → ca20_wifi_pick "sign_in_fake"; ca20_hotspot_used → ca20_wifi_pick "venue_or_hotspot"; workstation_owner_left:player_laptop with !screenLocked → delayed neighbour glance → ca20_laptop_read + ca20_laptop_pick "leave_it"; workstation_owner_returned / pickup / lock → ca20_laptop_pick "take_it" (first write wins, onceOnly); call outcomes → ca20_call_pick; done condition → ca20_cafe_done. Timers block (as ca15) for the 12 s capture, the 6 s glance and the 3-minute café cap. Run `tools/check_mapping_index_drift.rb main`.
- **Ink:** `ink/zainab_hussain.ink` new knots `set_trap`, `trap_reasoning`, `cafe_day`, `cafe_wrap`; new `ink/cafe_barista.ink`, `ink/cafe_neighbour.ink` (short, barks mostly in JSON), `ink/gareth_pye.ink` (the call). Compile all; `#give_item` paired with the world object id (see the load-bearing oddities note).
- **`scenarios/ca20_remote_and_mobile_working_defend`:** no change (p5 A).
- **mission.json:** description updated (no ", a fictional ..."; no "authorised exercise" wording added).
- **scripts/ink_runtime_check/missions.json:** a ca20 routes block (own block only).
- **Lab files touched: none.** No edit to LAB, the lab's ink, or the lab's ops_unchanged fixture entry. PEN01 decides later whether the lab's phone gets `"wifiPanel": true` (one line in LAB, theirs to make).

## 4. Engine work

### E1. Wi-Fi panel (shared with lab_physical_pentest)

One feature, one join path. The panel never posts a join itself.

- **New `systems/wifi-panel.js`** (`window.wifiPanel`): `inRange()` returns the loaded sprites in the player's current room with `scenarioData.wifiAp === true`, skipping hidden ones (revealOnGlobal not met, sprite not visible), sorted by signal then name. Each row: `{ apId, ssid, open, signal, joined }`. `pick(apId)` finds that sprite and calls `window.networkLinks.interactWifiAp(sprite)`, the same function a click calls (interactions.js:1050). So a keyed AP opens the same "Join Wi-Fi" password prompt, and every event (`network_joined`, `network_joined:<apId>`, `network_foothold_gained`), global (`<apId>_planted`), foothold (`wifi_<network>`), unlock_object task and ops-log row is the one a click produces.
- **New `minigames/wifi-panel/wifi-panel-minigame.js`**, registered as `wifi-panel` in minigames/index.js and minigame-registry.js: the triage `wifiList` row look (reuse `wifiRow` from triage-kinds.js:1000, exported), in the shared device frame (device-frame.css), pixel fonts, 2px borders, X closes, textContent only. A joined network shows "Connected". Picking a row closes the panel first, then calls `pick`, so the password minigame never stacks on the panel.
- **Entry point:** an inventory item with `wifiPanel: true` gets a "Wi-Fi" action (inventory.js item use) that opens the panel. The panel is not in the lab until PEN01 adds the flag; nothing changes there by default.
- **Server, `app/models/break_escape/network_access.rb`:**
  - `attach_network_state!` adds `wifiSsid` (the network's `wifi.ssid`) and `wifiOpen` (psk absent) to each wifiAp object in the room answer. The psk is never sent. The lab's APs gain two fields in the room payload and nothing else.
  - `join_network!` refuses (404, as an unknown AP) an AP hidden by `revealOnGlobal` (`hidden_until_reveal?`, already used for jacks at :252). Lab APs have no revealOnGlobal, so the lab is unchanged.
- **`systems/network-links.js` (one guarded line):** the first join opens the network view only when the AP's `joinView !== false`. Absent in the lab, so the lab path is identical.
- **Victim-side portal (in wifi-panel.js, no network-links edit):** wifi-panel.js listens for `network_joined` and, when the AP's scenarioData has `portal: { page, submitGlobals, closeGlobals }`, opens the page with the landing-page renderer (same `page` shape as an apPortal template) in the device frame. Submit writes `submitGlobals` through writeGlobal and keeps no typed text (the field values are dropped at once); X writes `closeGlobals`. Lab APs have no `portal`.
- **Schema and validator:** `wifiPanel` (item), `wifiSignal`, `joinView`, `portal` (object) added to the scenario schema; `scripts/validate_network.rb` checks `portal` only on wifiAp objects and its page shape, and warns on `wifiPanel` with no wifiAp anywhere. The opened-state payload scan must keep passing with `wifiSsid` in room answers (SSIDs are not secrets; check `test/fixtures/files/payload_scan_exceptions.json` needs no entry).
- **Tests:** `test/js/wifi-panel.test.mjs` (in-range filter, hidden APs dropped, sort, pick calls interactWifiAp with the same sprite, panel closes before pick, portal submit writes only globals and drops field text, joined mark); a test proving a click and a panel pick produce the same event sequence on a stubbed api (open AP, keyed AP wrong key then right key, already joined); `test/js/network-links-*.test` extended for `joinView: false`; Rails: `test/models/break_escape/network_access_*` for `wifiSsid`/`wifiOpen` in room data, psk never present, hidden AP join refused, lab-shaped AP unchanged. New static imports go into every JS test-harness copy list.
- **Focused scenario `scenarios/test_wifi_panel`:** a room with one keyed AP, one open AP, one AP hidden until a global, a portal AP and a planted wifiTwin console, plus a phone item with `wifiPanel`.
- **Live proof (keyless server on a free port, own games via new-game.rb):** test_wifi_panel (every row type, portal both ways); ca20 (section 10); **lab_physical_pentest**: a fresh lab game, click `lw_guest_ap` and `lw_staff_ap` and confirm the same prompts, events, footholds and ops-log rows as on main (diffed against a main-checkout run); then open the panel through `window.__test.wifiPanel.open()` (the lab has no item flag), confirm both reception APs are listed with the right SSIDs and lock state, and pick each: identical outcomes to the clicks. Screenshots looked at.

### E2. Player-owned laptop (workstation-state.js extension)

- `owner: "player"` on a workstation object. Presence comes from the player's distance to the object (`playerLeaveRadius`, tiles), checked on the existing needs tick; no needs system entry is needed. Leaving emits `workstation_owner_left:<id>` `{ objectId, ownerId: "player", screenLocked, reason: "walked_away" }` and sets `<id>_owner_away`, `<id>_screen_locked`, as for an NPC. Coming back emits `workstation_owner_returned:<id>`.
- `lockAction: true` adds "Lock the screen" to the object's action menu (interactions.js, same menu as dispensers); it sets the screen locked before leaving, emits `workstation_player_locked:<id>`. Picking the laptop up (takeable) while near counts as carried: no left event; `item_picked_up:player_laptop` maps to the safe pick. Dropping it back on the table restores the object.
- NPC-owned paths untouched: `owner` values other than "player" run exactly as now.
- Tests: `test/js/workstation-state-player.test.mjs` (leave open, leave locked, carried, return, reload with no away record), plus existing workstation tests green; test_wifi_panel gets a player laptop for the live proof.

### E3. Montage beats played in the world (episode runner, CA only)

- `episode-model.js`: a mistake beat with `world.optionGlobal` is skipped by the consequence sandbox (`mistakeBeats` for the sandbox), and at the flip its option is read from that global (a valid option id, else unplayed). Unplayed world beats show both lines with no "taken" mark. `sandboxRecap` reads the same, so the debrief looks back at café slips.
- Validator: `optionGlobal` must be a declared global; option ids written by mappings must exist.
- Tests: `test/js/episode-model-world-beats.test.mjs`, flip-view montage test for an unplayed world beat, existing ca15/ca19 montage tests green.

## 5. Voiced lines

New, about 42 (all fixed text, no variables, `#delivery:` tags for performance):
- Zainab Hussain (existing voice): 14. set_trap hand-over and plant nudge (4), trap reasoning after the capture: stronger signal, familiar name, a page asking for more than a café needs (4), cafe_day opener (2), café wrap and "back to the kiosk" (2), two nudges (2).
- Barista (new voice, awareness cast): 7. Order, "which network's ours? the one on the board", flat white handed over, two queue barks.
- Neighbour (new voice): 5 barks. Inbox glance (open screen), two ordinary lines (locked or carried), two ambient.
- Gareth Pye, client on the phone (new voice): 9. Ring opener, asks for the code and rooms, reacts to each of three answers, call-back version.
- Queue extras (two, awareness cast voices): 4 barks (two "heard that" after the code is read out, two ambient).
- Player lines are ink choices (not voiced).
Changed: none of the existing Zainab lines (ink:1-71) change; if the brief's spoken intro changes, list it at build. npc-dialog-review runs on the new lines before voicing.

## 6. Art

Exact list in `tmp/handover/ca0/build/ca20/ASSETS.md`. New: café counter (create_map_object 128x64), café table with two chairs (create_map_object 64x64), café POV background (room-pov-background, 400x400). Everything else reused (chalkboards, coffee_station1, coffee_cups1, cake1, lw_guest_ap, rogue_ap set, large plants, laptop1, room_qdc_break shell, awareness-cast sprites). Nothing is generated without the owner's yes, one asset at a time.

## 7. Scoring and rubric

- Score unchanged: only the kiosk sort counts. The café choices feed the montage and the debrief recap (unscored, as the cards were).
- Mistakes show in the room as they happen (neighbour's bark, queue barks, the sign-in page) and in the montage after.
- Rubric: F1 2→3 (the first minute is a box in a plant); F3 2→3 (choices change the room: barks, globals, a page that opens); F4 1→3 (a café with staff, a queue and a neighbour); O1 1→3 (the player runs the clone); O2 2→3 (the console's scan and Zainab's reasoning show why the copy works); P1 2→3 (the same three habits practised by hand). Target total about 24/27 against the current 18.

## 8. Trailer

r8 shots 3 to 5 (topic, pick, led) go stale; r8 is held (p6 B). New shots: hiding the box in a plant; the console clone; the capture log line; the Wi-Fi panel with two names and the stronger one; the FREE sign-in page; walking away as the screen locks. The close no longer needs layout C. Fix the r8:36 citation (the evidence is the stages list, not `disableAttacks`). r9 is scripted after the build lands.

## 9. Risks, owner questions, build order

Risks:
- The first join adds a "network link" item to the inventory (server, network_access.rb). In a café this reads oddly; the build can name it "BeanBarrow Guest (connected)" through the AP's `linkName`. No engine change planned.
- Room payload gains `wifiSsid`/`wifiOpen`: check the opened-state payload scan and the ops_unchanged validator test; if the ops_unchanged fixture moves, stop and flag it to PEN01 (never re-record it).
- `revealOnGlobal` on NPCs and the AP in a room the player is already in: confirm rooms.js reveals live, not only on load (else open the café only via the beat).
- Detecting "in the queue" for the call: use the counter approach (a zone or the barista conversation start); confirm which event exists at build.

Owner questions:
1. Should the lab get the panel? It is off there until PEN01 adds `"wifiPanel": true` to the lab phone; with it on, the lab player can join from the list as well as by clicking.
2. Approve the three new art assets in ASSETS.md (one at a time).

Build order (each slice leaves the game working):
1. E1 server fields + hidden-AP refusal + `joinView` (tests, lab routes r1..r6, ops-unchanged test).
2. E1 panel + portal + test_wifi_panel + live proof in test_wifi_panel and the lab.
3. E2 player laptop + tests + live proof.
4. E3 montage world beats + tests.
5. ca20 café room with reused props, the trap beat, ink, mappings (validator, ink compile, routes, live).
6. The café day beat (Wi-Fi, laptop, call), dialogue review, then TTS.
7. Art (after the owner's yes), dressing, lighting, office life, then the POV background.
8. Trailer r9 script (separate round).

## 10. Verification

- `ruby scripts/validate_scenario.rb` on ca20, ca20_defend, test_wifi_panel (with `--skip-ink --no-graph` for anything another session edits); `tools/check_mapping_index_drift.rb main`.
- Ink compile; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca20_remote_and_mobile_working/`; the ca20 routes in missions.json; reopencheck.
- Lab: `node scripts/ink_runtime_check/lab_pp_routes/route.js r1` through `r6`; `node --test test/js/ops-unchanged-validator.test.mjs`.
- `bin/test-js` (new and touched tests; network-links, workstation-state, episode-runner, triage-kinds); `bin/rails test` (network_access, payload scan with RUN_OPENED_SCAN=1); `bin/rubocop` on touched Ruby.
- Live (keyless server, own games): ca20 full run both ways (sign-in clone and terms clone; venue join, FREE join with sign-in and with close, hotspot; laptop left open, locked, carried; call read out, call back, stepped outside); montage shows the café beats as played and as skipped; kiosk sort and debrief unchanged; reload mid-café keeps the state. Lab as in E1. Screenshots of the panel, portal, console and laptop states looked at. `tools/playtest/verify-run.rb` shows progress.
