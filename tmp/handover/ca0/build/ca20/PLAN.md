# ca20 "Working away from the office": café build plan

Worktree `.claude/worktrees/b-ca20-cafe`, branch `feat/ca20-cafe`. S = `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`. LAB = `scenarios/lab_physical_pentest/scenario.json.erb` (read only). JS paths are under `public/break_escape/js/`. Art: `ASSETS.md` beside this file. Lab owner's constraints: `PEN01_NOTES.md` beside this file (binding; summarised in 9.1).

## 1. Goal and the owner's picks

ca20 gets a walkable café, BeanBarrow, on the high street near Tarrowby's Shipley depot. The player first plants a rogue access point there as the attacker, then comes back the next day as a customer and makes the Wi-Fi, laptop and phone-call choices with their own hands. The kiosk sort (the scored defend) and the `_defend` twin stay as they are.

- p1 A: a walkable café room.
- p2 A: a Wi-Fi panel on the laptop, compatible with the physical pentest lab's access points: with several APs in range the panel lists those in range, and picking one does exactly what clicking that AP does.
- p3 A: the player sets the trap first, reusing the rogue AP features built for lab_physical_pentest (plant hiding, the rogue-ap console, capture log).
- p4 A: Wi-Fi, the laptop at the counter, and the call in the queue.
- p5 A: defend twin unchanged.
- p6 B: hold the r8 trailer render until the café is built, then re-script.

## 2. What the player learns, and why the design does it this way

The copy network carries the café's exact name, letter for letter (owner question Q7; the approved design named it "BeanBarrow Guest FREE", which stays the alternative). On the panel the player sees two rows both called "BeanBarrow Guest", one stronger. Nothing on the screen tells them apart, which is true of a real evil twin. So the game never rewards "pick the name on the board" or "pick the weaker one". It rewards the checks that work:

- Never type a work email or password into a Wi-Fi page. A venue's page asks you to accept terms, sometimes an email or a room number; it never needs your work password.
- Ask staff, and listen to what they say: Kofi's answer is "it never asks for a password". A copy can share the name, so the answer that helps is how the real one behaves.
- Treat any open café network as untrusted: let the VPN connect before you work, or use your phone's hotspot for anything that matters. The VPN protects traffic over the network; it does not make typing a password into a fake page safe, and no line says it does.
- A caller asking for codes or room lists gets a ring-back on the number you already have, from somewhere nobody can hear. Reading them out on a call that came to you is the unsafe choice wherever you stand.

The concept panel names both kinds of copy (an extra word like FREE, or the exact name) and says the copy can be the stronger signal or the weaker one. The defend sort keeps its "Haverbridge Lodge FREE" look-alike unchanged, so the course shows both kinds. The chalkboard stays as dressing ("Wi-Fi: BeanBarrow Guest. Just tick the box, we never ask for a password."), so the board supports the right check.

## 3. Player experience, beat by beat

Rooms: `training_room` (as now: kiosk, Zainab, Fatima, Chidi, drinks machine) gains `connections.east: "cafe"`. New room `cafe` (BeanBarrow) has `connections.west: "training_room"` and `connections.south: "cafe_porch"`. New small room `cafe_porch` (the café's entrance porch, out of earshot of the queue; Q5) has `connections.north: "cafe"`. The episode runner's world beats (ca15's pattern: `stepAways` with `event: episode_world_beat`, `resumeOnDone: true`) send the player through the door and bring them back to the kiosk when the beat's done global lands. Stages stay `brief, mistake, flip, defend, debrief`.

Which NPCs exist when: NPCs and their eventMappings register when their room loads, and a room loads when its door is opened. Zainab and Lorna are in `training_room` (the start room, always loaded), so every guide, timer-driven and call mapping is live from the first frame. Café NPCs (Kofi, Jun, Graham, Agnieszka, Yusuf) register when the café door is first opened; each café NPC that walks in on a global also has a `room_entered:cafe` recovery mapping, so a skipped beat or a reload never leaves the café empty.

Cast (varied in age and background; recurring characters keep their own sprite keys and voices):

| Role | Character (sprite key) | Voice | Notes |
|---|---|---|---|
| Guide | Zainab Hussain (`zainab_hussain`) | Achernar | as now |
| Barista | new character, id `cafe_barista`, Kofi Mensah, Ghanaian-British, 50s, owns BeanBarrow | Sadachbia | ASSETS line 3. Fallback in Q2 is a different person. |
| Early customer, trap morning | Jun Watanabe (`jun_watanabe`) | silent here | Tarrowby's HR assistant on his way in; his laptop joins the copy |
| Neighbour, day two | Graham Whitfield (`graham_whitfield`) | Umbriel | a customer at the next table |
| Queue, day two | Agnieszka Duda (`agnieszka_duda`), Yusuf Demir (`yusuf_demir`) | Callirrhoe, Alnilam | customers |
| Caller | Lorna Easton (`lorna_easton`), facilities lead at Merrin & Sallow, a Tarrowby client | Erinome | phone NPC in `training_room`; her existing headshot is the call avatar |

No new café character reuses a training-room voice (Vindemiatrix, Zubenelgenubi). Sadachbia is used nowhere else in the Cyber Aware course; its only other use is a General American night guard in m10_full_disclosure (`guard_m`), and the barista's style prompt (West Yorkshire with a light Ghanaian inflection, 50s, warm) sounds nothing like him. Graham is Brightwell's finance training lead in other episodes (VOICE_CAST.md), with no link to Merrin & Sallow, so he works as a stranger at the next table.

### 3.1 Brief (kiosk)
`strings.brief` and `scenario_brief` are rewritten (text in 4.1): first the attacker's early morning in the café, then two days working on the road as yourself. After the brief the runner offers the first world beat, `set_trap`.

### 3.2 The trap (attacker; café before opening)
- The café is not open yet: lights at the `closed` variant, three tables bare (their chairs appear on day two through `revealOnGlobal: ca20_cafe_open`), one table by the window already set with two chairs (where Jun sits), Kofi behind the counter. A tap on Kofi gives his "not open yet" line. No stacked-chair props: nothing in the engine hides an object when a global turns true, so the morning look comes from the bare tables, the lights and Kofi.
- The café's own access point is not drawn on the trap morning. Its sprite is `revealOnGlobal: ca20_cafe_open`, which also makes the server refuse a join before day two. The console's scan still hears "BeanBarrow Guest": the router is running, it is only its wall sprite that waits. That is accepted, because a visible AP on the morning could be joined, and a join then would use up the venue's accept page before the player is the customer.
- Zainab's knot `set_trap` (person-chat opened by the beat's mapping) hands over the pocket rogue AP with `#give_item:rogue_ap:ca20_kit_rogue_ap` and sets `ca20_trap_given`. The kit is in Zainab's `itemsHeld` (as ca15 holds its stick on Nilesh), so the player cannot take it before she gives it, and the give_item/world-object pairing is kept. The kit's `hideable` copies the lab's shape with one spot: `spots: ["cafe_window_plant"]` (plant-large12 by the window). Other plants are dressing only. Talking to Zainab again while the trap is live gives her reminder (line 3): a re-talk resumes inside her hub, and the hub routes there (4.6).
- Carry the kit to the window plant; plant-hiding.js asks "Hide the pocket rogue AP in this plant?". A tap on the plant then opens the rogue-ap console (`ca20_planted_ap`: `hiddenWith: ca20_kit_rogue_ap`, `wifiTwin: true`):
  - Scan rows: "BeanBarrow Guest" (open, signal 3, 3 clients, target, known client "Jun's laptop"); "Ashworth Books" (next door: refusal "Not who we're after. Ashworth Books is the shop next door."); "TL-Van-07" (a Tarrowby van's hotspot: refusal "Not the target. That's a van's hotspot, and the van leaves in five minutes."). No scope or engagement wording in any console copy.
  - Clone BeanBarrow Guest with template "Accept page" (`setGlobals: { ca20_portal_signin: false }`) or "Sign-in page" (asks for a work email and password; `setGlobals: { ca20_portal_signin: true }`). `cloneGlobals: { ca20_twin_guest: true }`. Clone log: "Copy of BeanBarrow Guest up, same name, louder than the café's own. Watch the Log for a laptop." The clone runs on the console's Clone tab, so that last sentence is what sends the player to the Log tab."
  - `ca20_twin_guest` true walks Jun in; `npc_arrived:jun_watanabe` sets `ca20_jun_seated`.
  - Capture and dud are delayed event mappings that may fire while the console is open (`fireDuringMinigame`, E6), never one-shot timers (5.4). Sign-in page in place when Jun is seated, or put in place after he is seated: 6 s later `ca20_trap_caught`, and the open console's Log tab redraws with "Jun's laptop joined the copy; the sign-in page took his work email and password." (`npcId: jun_watanabe`). The console redraws on capture globals while its Log tab is showing (rogue-ap-minigame.js `listenForGlobals`), so a player who followed the clone log's cue to the Log tab watches the capture land; one who stayed on the Clone tab finds the line there when they switch. Accept page when he sits: 6 s later `ca20_trap_dud`, log line "Jun's laptop joined the copy, ticked the box and got online. Nothing worth having.", and Zainab's nudge bark. A re-clone with the sign-in page from the same console then captures. The beat closes only on `ca20_trap_caught` (or "Carry on").
  - `trap_reasoning` opens 2 s after `ca20_trap_caught`, as a normal delayed mapping, so it waits for the console to close instead of cutting it off. The player first picks why the copy worked (three unvoiced choices: the stronger signal, the same name, the page), then Zainab gives the attacker's reasoning, starting from the player's answer: the line that matches their pick comes first (4.6). Its last choice sets `ca20_trap_done`; Jun walks out; the runner returns the player to the kiosk.

### 3.3 Mistake (kiosk, two cards)
The sandbox shows `train_screen` and `lost_tablet` as cards. The three café beats (`cafe_call`, `mind_laptop`, `cafe_wifi`) carry `world.optionGlobal` and are played in the room instead (E3). `lost_tablet` is reworded so it does not depend on the café day coming first (4.1).

### 3.4 The café day (you; world beat `cafe_day` after mistake)
- The beat's mapping sets `ca20_cafe_open` at once, while the player is still at the kiosk: lights at `open`, chairs at the bare tables, both access points shown, and Graham, Agnieszka and Yusuf walk in (or, if the café has not loaded since a reload, walk in when the player next enters it). The same mapping removes the rogue AP kit from the inventory (`remove_item`, which is already a no-op when the item isn't held; no condition). The hideable retires (`retireOnGlobal: "ca20_cafe_open"`, E4): the plant takes no console tap and offers no hide, the overlay is hidden, and `cafe_copy_ap` (sprite rogue_ap_tucked, `revealOnGlobal: ca20_cafe_open`) is drawn at the plant's overlay anchor.
- Zainab (knot `cafe_day`): "Day two, and it's you at the table now." / "Get online, get a coffee, take your calls. Do it how you'd really do it." Talking to her again during the day repeats the second line (her hub routes there, 4.6), with no welcome line.
- **Wi-Fi.** The player's laptop (`player_laptop`, sprite laptop1, `type: "laptop"`, `workstation: true`, `playerOwned: true`) is open on the window table, screen unlocked. Its authored `actions`, each carrying `objectId: "player_laptop"`: "Wi-Fi" (`open_wifi_panel`; opening it also unlocks a locked screen), "Lock the screen" (`lock_screen`), "Pick it up" (`default: true`, the normal take). The panel lists "BeanBarrow Guest" (signal 4: the copy), "BeanBarrow Guest" (signal 2: the café's), and the authored extra row "Work phone hotspot". Clicking either AP sprite does the same as its row.
  - The café's network: the venue accept page opens in the device frame ("Accept and connect", X). Accept sets `ca20_venue_accepted`.
  - The copy: the sign-in page opens (inert boxes; "Sign in" fills them with a canned address and dots, Q1, then sets `ca20_copy_signed_in`). X sets `ca20_copy_closed`, and Kofi barks "Wi-Fi trouble? Ours never wants a password, love."
  - Hotspot: sets `ca20_hotspot_used`; labelled as the phone's own network; posts nothing.
  - Asking Kofi: "Which Wi-Fi is yours?" and "There are two BeanBarrow Guests on my list." get his two Wi-Fi lines (section 8).
  - No join gives a link item or opens a network view, before or after a reload (`wifiLinkItem: false`, E1).
- **The laptop at the counter.** Ordering means walking to the counter. Kofi's conversation offers a flat white (held by Kofi, given, then drunk from the inventory with a sound, as every consumable). The laptop is "not yet arrived" until the player first comes within 2.5 tiles of it this session (E2). The first time the player then walks more than 2.5 tiles away decides the pick: screen open gives `leave_it`, screen locked or laptop carried gives `take_it`. Nothing after that first leave changes it, and nothing after `ca20_cafe_done` counts. The screen stays locked until the player opens Wi-Fi on it; coming back does not unlock it. On an open first leave, 6 s later, if the laptop is still away and open, Graham barks "Busy inbox you've got there." and `ca20_laptop_read` is set. Locked first: Graham "Nice spot by the window, this." Carried: Graham "Taking it with you? Can't blame you." The open/locked indicator dot shows the state from the counter (laptop1 gets a screen anchor; there is no locked laptop picture, so the dot is the only sign).
- **The call in the queue.** `ca20_call_due` is set when Kofi's conversation closes after the order (`ca20_ordered`), or 120 s into the day if the player has not ordered by then. Lorna rings on `ca20_call_due` (knot `incoming`, `onMissed: "callback"`, `callbackWhen: "globalVars.ca20_outside === true"`). The ring writes `ca20_call_pick = "call_back"` if it is still empty, so a call the player does not take on the spot counts as the safe choice. Answered, she asks for the alarm code and the room list from the survey. Choices:
  - "Read out the alarm code and the room list." Pick `read_it_out`, wherever the player stands. In the café, Agnieszka and Yusuf bark (`ca20_call_overheard`, set only while `ca20_in_cafe` is true). In the porch or at the kiosk there are no barks, but the pick is the same: the code went to a call nobody checked.
  - "I'll call you back on the number I have." Sets `ca20_call_owed`. Lorna: "Of course. Ring me when you're somewhere quiet."
  - Declining the ring sets `ca20_call_owed` too: a decline emits `phone_call_declined:lorna_easton` (phone-ringer.js `declineOffer`), caught by L3. A ring that times out, rings off or is dropped emits `phone_call_missed:lorna_easton`, caught by L2. Either way the ringer also leaves a "Call back" on the ring's own knot, `incoming` (`leaveMissed`).
  - The owed call is the global `ca20_call_owed`. Only L2, L3 and the "I'll call you back" choice set it, and only Lorna's `callback` knot clears it; nothing in the phone UI touches it. While it is owed, the phone offers a call to Lorna only in the porch, by one of two routes, and both reach `callback`:
    - "Call back" (the ringer's callback record, gated by `callbackWhen` on `ca20_outside`) dials `incoming`, which diverts to `callback` because the call is owed.
    - Opening the phone in the café clears that callback record as stale (phone-ringer-dom.js `liveCallback`), which is fine: in the porch, Lorna's `call` entry (knot `callback`, `when` owed and outside) then shows "Call" instead. After a reload the restored callback gets its `callbackWhen` back from the ring config by knot (npc-manager.js `_ringCallbackWhenFor`), so it stays porch-only.
  - In `callback`, reading the code out is the safe path: the pick stays `call_back`, `ca20_call_code_given` is set, owed is cleared and the call ends.
  - Opening Lorna's text thread is not a ring-back: her `start` knot only gives the thread text T2 while the call is owed, wherever the player stands. The habit is the call.
  - Cue: line 5 ("Ring me when you're somewhere quiet") on the answered path; and once the call is owed, the Wi-Fi pick exists and the order is placed, and that has held for 30 s, Lorna texts "Whenever you're somewhere quiet. L." (L4 to L6; a text, not voiced; sent at most once). The 30 s delay is a pending timeout and does not survive a reload: if the game reloads inside that window the text is not re-armed, because none of the three globals changes again. That loss is accepted (the 4-minute cap still closes the day, and line 5 and the porch Call button remain as cues).
- **The porch.** `ca20_outside` and `ca20_in_cafe` come from where the player is: on `room_entered:cafe_porch` outside true and in-café false; on `room_entered:cafe` outside false and in-café true; on `room_entered:training_room` both false. Walking through the café's south door is the habit being taught: move somewhere private before you say anything sensitive.
- `ca20_cafe_done` is set when a Wi-Fi pick exists, the order is placed and the call has ended (`ca20_call_ended`: the code was read out on the incoming call, or given on the ring-back), or by the 4-minute cap. A player who owes the call and never rings back is closed by the cap; Lorna's line 5, her text and the porch Call button are the cues. Zainab nudges about Wi-Fi at 90 s if there is still no Wi-Fi pick, and warns at 210 s. On done: "That's your day. Back to the kiosk when you're ready." The runner returns the player.

### 3.5 Flip, defend, debrief
- Flip (montage, heading "Where it led"): all five beats; the café three read from their option globals; an unplayed world beat shows the unsafe line with no "your choice" mark, as an unanswered card does today. `flipBeat` stays `cafe_wifi`.
- Defend: the kiosk sort, scored, unchanged.
- Debrief: as now, plus the café picks in the recap (E3).
- "Carry on" on either world beat skips it, as in ca15.

## 4. Scenario changes (S, ink, mission files)

### 4.1 Copy (on screen, not voiced)
- `scopeNote`: drop the opening sentence (exercise and fictional-company wording). Keep: "In scope: the everyday choices you make working away from the office, and the public networks and sign-in pages you sort afterwards. No real network is joined and no real password is ever typed; every network, page, venue and message is made up." If fix/ca-fictional-copy has already rewritten this field when this branch rebases, keep its text.
- `strings.brief` and `scenario_brief`: "Half of Tarrowby's Shipley depot buys its coffee at BeanBarrow on the high street. First you're the attacker, early one morning, with a box that copies Wi-Fi. Then you're yourself, working on the road: on the train, at a café table, in the queue, and when a tablet goes missing. You make each call, then see where it led. After that you sort the safe networks and pages from the look-alikes, a hotel's among them. Only that last part is scored. Nothing you tap is a real network, and no real password is ever typed."
- `stepAways` strings `worldBeatTrap` (heading "Before opening", text "BeanBarrow opens in ten minutes. Zainab has a box for you.", waiting "Plant the box, copy the network, wait for a laptop.") and `worldBeatCafe` (heading "Day two", text "You're working from BeanBarrow today.", waiting "Get online, order, take your call.").
- Mistake beats (option ids unchanged):
  - `cafe_call`: situation "Lorna from Merrin & Sallow rang during your café day, asking for the alarm code and the room list." Options `read_it_out` "Read them out on the call as it came in"; `call_back` "Didn't give them out on the call as it came in". Montage `read_it_out` "You read the alarm code and the room list out on a call you hadn't checked. It was Lorna this time, but anyone in earshot, or anyone using her name, could have had them. Merrin & Sallow changed the code the next day."; `call_back` "You gave nothing to a call you hadn't checked. If the code went anywhere, it went to Lorna's own number, from somewhere nobody could hear." Both are true on every path in the truth table (4.7).
  - `mind_laptop`: situation "The first time you walked away from your laptop in the café." Options `take_it` "Locked the screen or took the laptop with you"; `leave_it` "Left the screen open on the table". Montage `leave_it` "The first time you walked away, you left the screen open on the table. Anyone at the next table could read your inbox without meaning to; the screen was just there."; `take_it` "The first time you walked away, the screen was locked or the laptop went with you. That time, nothing was left out for anyone to read." Neither line says anyone did read it, so both hold whether or not Graham glanced (4.7).
  - `cafe_wifi`: situation "Two networks on your list were both called BeanBarrow Guest. The stronger one's page asked for your work email and password." Options `sign_in_fake` "Typed your work email and password into the Wi-Fi page"; `venue_or_hotspot` "Used your phone's hotspot, or got online without giving a Wi-Fi page your work password". Montage `sign_in_fake` "The stronger BeanBarrow Guest was the box in the plant, named letter for letter like the café's. Your work password went to whoever put it there, and by the afternoon someone had signed in as you from across town."; `venue_or_hotspot` "You never typed your work password into a Wi-Fi page, so the box in the plant never got it."
  - `lost_tablet`: situation "At the end of a site visit, the survey tablet isn't in your bag. You last had it in the taxi. It's locked. What do you do?" Montage `wait_morning` "The tablet spent the night in the back of a taxi, still signed in to the survey app. By the time you reported it next morning, it had been out of your hands for twelve hours."; `ring_now` "You rang the service desk that evening. They locked the tablet within minutes, and the taxi firm handed it in the next day. The hours that matter never happened."
- `conceptPanel`, "The look-alike and the over-asking page": "A copy can add a word like FREE to look like the venue's, or carry the venue's exact name, so the name alone proves nothing. The copy may have the stronger signal or the weaker one. Ask the staff how theirs works: a venue's page asks you to accept the terms, sometimes an email or a room number, and never your work password. If a Wi-Fi page asks for your work password, close it. Treat any open network as untrusted: let the VPN connect before you work, or use your phone's hotspot." The "mostly fine" panel stays.
- `noBlameLine`: "joining a network named like the café" becomes "joining a network with the café's name".
- Chalkboard object observation: "Wi-Fi: BeanBarrow Guest. Just tick the box, we never ask for a password."
- `mission.json` description updated with no exercise or fictional-firm wording.
- If Q7 picks "BeanBarrow Guest FREE": the copy AP's `ssid`, its network's name and ssid, the console's clone log ("Copy of BeanBarrow Guest up as BeanBarrow Guest FREE, louder than the café's own. Watch the Log for a laptop."), the `cafe_wifi` situation ("One of the two BeanBarrow networks on your list had FREE on the end.") and montage ("The BeanBarrow Guest FREE network was the box in the plant.") change; Zainab line 6 becomes "Stronger signal, and a name he already knew. Nobody checks who runs a network." and line 8 "One extra word on the end. On his screen it looked like the café's own."; Kofi's unvoiced choice becomes "There are two BeanBarrow networks on my list." (same count). Everything else stands.

### 4.2 Top level
- `networks` (new; withheld from the bootstrap by WITHHELD_SCENARIO_KEYS): `beanbarrow_guest` `{ "name": "BeanBarrow Guest", "wifi": { "ssid": "BeanBarrow Guest" } }`, `beanbarrow_copy` `{ "name": "BeanBarrow Guest", "wifi": { "ssid": "BeanBarrow Guest" } }`. Both open (no psk), no hosts. Both carry the same `name`, because the network name reaches the client in the join answer's `foothold.network.name`; a name like "copy" there would label the twin in client data. Network and object ids are not shown anywhere on screen and stay as they are. The authored object `ssid` on each AP deliberately ships a copy of a name the engine otherwise withholds; that is fine for a public café name, and the schema description says so (E1).
- `timers` (all `startOnGlobal: ca20_cafe_open`; all resume from their saved running time on reload): `ca20_t_wifi_nudge` 90000 ms, `cancelOnGlobal: ca20_cafe_done`, condition `globalVars.ca20_wifi_pick === ''`, sets `ca20_wifi_nudge`; `ca20_t_call` 120000 ms, `cancelOnGlobal: ca20_cafe_done`, condition `!globalVars.ca20_call_due`, sets `ca20_call_due`; `ca20_t_warn` 210000 ms, `cancelOnGlobal: ca20_cafe_done`, sets `ca20_cafe_warn`; `ca20_t_cap` 240000 ms, condition `!globalVars.ca20_cafe_done`, sets `ca20_cafe_done`. Each is a single one-shot check. `cancelOnGlobal` is the dispatcher's own key (scenario-timer-dispatcher.js: aborted at init if the global is already set, and on `global_variable_changed:<key>` otherwise), so a Carry on partway through the day, which writes `ca20_cafe_done`, stops the nudge and the call timers. `ca20_t_cap` needs none, since its condition covers it. The mappings they feed carry a done guard as well (Z24, K1, L1), because K1 can also set `ca20_call_due` after Carry on. Nothing in the trap uses a timer.
- `awarenessEpisode.stepAways`: `{ "id": "set_trap", "after": "brief", "event": "episode_world_beat", "readyGlobal": null, "doneGlobal": "ca20_trap_done", "pickedKey": "trapBeatPicked", "strings": "worldBeatTrap", "facilitated": false, "resumeOnDone": true }` and `{ "id": "cafe_day", "after": "mistake", ..., "doneGlobal": "ca20_cafe_done", "pickedKey": "cafeBeatPicked", "strings": "worldBeatCafe", ... }`.
- `mistake.beats`: `cafe_call`, `mind_laptop`, `cafe_wifi` gain `"world": { "optionGlobal": "ca20_call_pick" | "ca20_laptop_pick" | "ca20_wifi_pick" }`.
- Globals, all declared (false, or "" for picks), 28 scenario globals: `ca20_twin_guest`, `ca20_portal_signin`, `ca20_trap_given`, `ca20_jun_seated`, `ca20_trap_caught`, `ca20_trap_dud`, `ca20_trap_done`, `ca20_cafe_open`, `ca20_venue_accepted`, `ca20_copy_signed_in`, `ca20_copy_closed`, `ca20_hotspot_used`, `ca20_wifi_pick`, `ca20_wifi_nudge`, `ca20_laptop_read`, `ca20_laptop_pick`, `ca20_ordered`, `ca20_call_due`, `ca20_outside`, `ca20_in_cafe`, `ca20_call_overheard`, `ca20_call_pick`, `ca20_call_owed`, `ca20_call_code_given`, `ca20_call_ended`, `ca20_call_nudged`, `ca20_cafe_warn`, `ca20_cafe_done`. Five engine-written globals are declared too: `player_laptop_owner_away`, `player_laptop_screen_locked`, `player_laptop_panel_opened`, and the Wi-Fi join's `cafe_guest_ap_planted` and `cafe_copy_ap_planted` (network-links.js writes `<apId>_planted` on every join). Every global is written; all are read except three engine-written ones, `player_laptop_panel_opened`, `cafe_guest_ap_planted` and `cafe_copy_ap_planted`, which are declared only so the validator stays quiet (5.4 and 4.5).

### 4.3 Rooms and objects
- `training_room`: `connections: { "east": "cafe" }`; `npcs` gains `lorna_easton`.
- `cafe`: type `room_ca20_cafe` (a copy of room_qdc_break, 10x10 tiles), door_sign "BeanBarrow", lighting variants `closed`/`open` keyed on `ca20_cafe_open`, `chatBackground` once the POV background exists. Objects: counter (ASSETS line 1; stand-in reception_counter1) with qdc_espresso1, coffee_cups1 and cake1 on it; chalkboard; four tables (ASSETS line 2; stand-in glass_coffee_table1); the window table's two aw_chair_* chairs always shown; the other tables' chairs `revealOnGlobal: ca20_cafe_open`; `cafe_window_plant` (plant-large12, the hiding spot); plant-large13 and planter_fig1 as dressing.
  - `cafe_guest_ap`: lw_guest_ap sprite on the back wall behind the counter, `wifiAp: true`, `network: beanbarrow_guest`, `ssid: "BeanBarrow Guest"`, `wifiOpen: true`, `wifiSignal: 2`, `wifiLinkItem: false`, `revealOnGlobal: ca20_cafe_open` (the server answers 403 unreachable before day two), `portal` accept page (`submitGlobals: { ca20_venue_accepted: true }`).
  - `cafe_copy_ap`: rogue_ap_tucked, its pinned (clickable) position at least one tile (32 px or more) from the plant, on the plant's far side from the window table so the validator's "one click can open the other" WARN stays quiet; only the overlay sprite, which is not a joinable object, stays at the plant's overlay anchor, `wifiAp: true`, `network: beanbarrow_copy`, `ssid: "BeanBarrow Guest"`, `wifiOpen: true`, `wifiSignal: 4`, `wifiLinkItem: false`, `revealOnGlobal: ca20_cafe_open`, `portal` sign-in page (`submitGlobals: { ca20_copy_signed_in: true }`, `closeGlobals: { ca20_copy_closed: true }`).
  - `ca20_planted_ap`: the console (3.2), `apScan`, `apPortal` templates `accept` and `signin`, `apCaptureLog` lines on `ca20_trap_caught` and `ca20_trap_dud`.
  - `player_laptop`: laptop1, `type: "laptop"`, `workstation: true`, `playerOwned: true`, `playerLeaveRadius: 2.5`, `screenLocked: false`, `revealOnGlobal: ca20_cafe_open`, takeable, droppable, `actions` (3.4; each entry `{ "label", "do": [ { "type": ..., "objectId": "player_laptop" } ] }`), `wifiPanel: { "extraRows": [ { "id": "hotspot", "ssid": "Work phone hotspot", "signal": 3, "setGlobal": "ca20_hotspot_used" } ] }`.
- `cafe_porch`: hall_1x2gu shell (Q5; ASSETS REUSED), door from the café's south wall, a bench and an A-board, lit. `connections: { "north": "cafe" }`.
- The kit `ca20_kit_rogue_ap` (type rogue_ap, sprite rogue_ap) is in Zainab's `itemsHeld` with the lab kit's fields, `hideable: { "rooms": ["cafe"], "spots": ["cafe_window_plant"], "exclude": [], "device": "ca20_planted_ap", "overlay": { "sprite": "rogue_ap_tucked" }, "retireOnGlobal": "ca20_cafe_open" }`.

### 4.4 NPCs
- `cafe_barista` in `cafe`, `displayName: "Kofi Mensah"` (the id differs from the name; the ink's speaker prefix is "Kofi Mensah:"), visible in both phases; ink `cafe_barista.ink`; `itemsHeld`: one flat white consumable `ca20_flat_white` given by `#give_item` in the order branch.
- `jun_watanabe` in `cafe`: initiallyHidden; walks in on `ca20_twin_guest`, walks out on `ca20_trap_done`; no voice lines.
- `graham_whitfield`, `agnieszka_duda`, `yusuf_demir` in `cafe`: initiallyHidden; walk in on `ca20_cafe_open` or, when the café loads later, on `room_entered:cafe`; barks in NPC JSON bark fields.
- `lorna_easton` in `training_room` (`displayName: "Lorna Easton"`, matching the ink prefix): `npcType: phone`, `phoneId: player_phone`, avatar lorna_easton_headshot.png, ink `lorna_easton.ink`, `call: [ { "knot": "callback", "when": "globalVars.ca20_call_owed === true && globalVars.ca20_outside === true", "unavailable": "hidden" } ]`.
- `startItemsInInventory`: the work phone (`type: phone`, `phoneId: player_phone`).

### 4.5 Event mappings
Zainab's six existing mappings keep their indexes; every new mapping on her array is appended after them, in this order. New NPCs' arrays hold only new mappings. Run `ruby tools/check_mapping_index_drift.rb main` after. "fDM" = `fireDuringMinigame: true` (E6).

| # | NPC | Event | Condition | Does |
|---|---|---|---|---|
| Z1 | Zainab | `episode_world_beat` | `data.beatId === 'set_trap'` | person-chat knot `set_trap` |
| Z2 | Zainab | `global_variable_changed:ca20_jun_seated` | `value === true && globalVars.ca20_portal_signin === true && !globalVars.ca20_trap_caught` | `delayMs: 6000`, fDM; setGlobal `ca20_trap_caught` |
| Z3 | Zainab | `global_variable_changed:ca20_portal_signin` | `value === true && globalVars.ca20_jun_seated === true && !globalVars.ca20_trap_caught` | `delayMs: 6000`, fDM; setGlobal `ca20_trap_caught` |
| Z4 | Zainab | `global_variable_changed:ca20_jun_seated` | `value === true && globalVars.ca20_portal_signin !== true && !globalVars.ca20_trap_dud` | `delayMs: 6000`, fDM; setGlobal `ca20_trap_dud` |
| Z5 | Zainab | `room_entered:cafe` | `globalVars.ca20_jun_seated === true && globalVars.ca20_portal_signin === true && !globalVars.ca20_trap_caught` | `delayMs: 6000`, fDM; setGlobal `ca20_trap_caught` (reload recovery) |
| Z6 | Zainab | `room_entered:cafe` | `globalVars.ca20_jun_seated === true && globalVars.ca20_portal_signin !== true && !globalVars.ca20_trap_dud` | `delayMs: 6000`, fDM; setGlobal `ca20_trap_dud` (reload recovery) |
| Z7 | Zainab | `global_variable_changed:ca20_trap_dud` | `value === true && !globalVars.ca20_trap_caught && !globalVars.ca20_trap_done` | bark (Zainab 5) |
| Z8 | Zainab | `global_variable_changed:ca20_trap_caught` | `value === true && !globalVars.ca20_trap_done` | `delayMs: 2000` (no fDM: waits for the console to close); person-chat knot `trap_reasoning` |
| Z9 | Zainab | `episode_world_beat` | `data.beatId === 'cafe_day'` | setGlobal `ca20_cafe_open`; `remove_item` `ca20_kit_rogue_ap` (no condition: a no-op when not held, apply-actions.js); person-chat knot `cafe_day` |
| Z10 | Zainab | `global_variable_changed:ca20_copy_signed_in` | `value === true && globalVars.ca20_cafe_open === true` | `ca20_wifi_pick = "sign_in_fake"` |
| Z11–Z13 | Zainab | `global_variable_changed:ca20_venue_accepted` / `:ca20_hotspot_used` / `:ca20_copy_closed` | `value === true && globalVars.ca20_cafe_open === true && !globalVars.ca20_copy_signed_in` | `ca20_wifi_pick = "venue_or_hotspot"` |
| Z14 | Zainab | `workstation_owner_left:player_laptop` | `data.screenLocked === false && globalVars.ca20_cafe_open === true && !globalVars.ca20_cafe_done && globalVars.ca20_laptop_pick === ''` | `ca20_laptop_pick = "leave_it"` |
| Z15 | Zainab | `workstation_owner_left:player_laptop` | `data.screenLocked === true && globalVars.ca20_cafe_open === true && !globalVars.ca20_cafe_done && globalVars.ca20_laptop_pick === ''` | `ca20_laptop_pick = "take_it"` |
| Z16 | Zainab | `item_picked_up:laptop` | `data.itemId === 'player_laptop' && globalVars.ca20_cafe_open === true && !globalVars.ca20_cafe_done && globalVars.ca20_laptop_pick === ''` | `ca20_laptop_pick = "take_it"` |
| Z17 | Zainab | `room_entered:cafe_porch` | none | `ca20_outside = true`, `ca20_in_cafe = false` |
| Z18 | Zainab | `room_entered:cafe` | none | `ca20_outside = false`, `ca20_in_cafe = true` |
| Z19 | Zainab | `room_entered:training_room` | none | `ca20_outside = false`, `ca20_in_cafe = false` |
| Z20 | Zainab | `global_variable_changed:ca20_wifi_pick` | `globalVars.ca20_wifi_pick !== '' && globalVars.ca20_ordered === true && globalVars.ca20_call_ended === true && !globalVars.ca20_cafe_done` | setGlobal `ca20_cafe_done` |
| Z21 | Zainab | `global_variable_changed:ca20_ordered` | as Z20 | setGlobal `ca20_cafe_done` |
| Z22 | Zainab | `global_variable_changed:ca20_call_ended` | as Z20 | setGlobal `ca20_cafe_done` |
| Z23 | Zainab | `global_variable_changed:ca20_cafe_done` | `value === true && globalVars.ca20_cafe_open === true` | bark (Zainab 13) |
| Z24 | Zainab | `global_variable_changed:ca20_wifi_nudge` | `value === true && !globalVars.ca20_cafe_done` | bark (Zainab 12) |
| Z25 | Zainab | `global_variable_changed:ca20_cafe_warn` | `value === true && !globalVars.ca20_cafe_done` | bark (Zainab 14) |
| L1 | Lorna | `global_variable_changed:ca20_call_due` | `value === true && !globalVars.ca20_cafe_done`, onceOnly | `actions: [ { "type": "set_global", "key": "ca20_call_pick", "value": "call_back", "condition": "globalVars.ca20_call_pick === ''" } ]`; exact shape: `"conversationMode": "phone-chat", "targetKnot": "incoming", "ring": { "onMissed": "callback", "callbackWhen": "globalVars.ca20_outside === true" }`. `callbackWhen` and `onMissed` sit inside `ring` and nowhere else: the ring offer reads `callbackWhen` only from the ring object, `_ringCallbackWhenFor` reads `m.ring.callbackWhen` by `targetKnot`, `_buildMappingConfig` copies no top-level `callbackWhen` or `onMissed`, and the TTS extractor counts a ring as voiced only with `conversationMode: "phone-chat"`. A top-level `callbackWhen` would leave the café callback uncleared and ringable from the queue. |
| L2 | Lorna | `phone_call_missed:lorna_easton` | `!globalVars.ca20_call_ended` | setGlobal `ca20_call_owed` (ring timed out, rang off or dropped) |
| L3 | Lorna | `phone_call_declined:lorna_easton` | `!globalVars.ca20_call_ended` | setGlobal `ca20_call_owed` (the player declined; `declineOffer` emits this, never `phone_call_missed`) |
| L4–L6 | Lorna | `global_variable_changed:ca20_call_owed` / `:ca20_wifi_pick` / `:ca20_ordered` | `globalVars.ca20_call_owed === true && globalVars.ca20_wifi_pick !== '' && globalVars.ca20_ordered === true && !globalVars.ca20_call_ended && !globalVars.ca20_call_nudged && !globalVars.ca20_cafe_done` (re-checked at fire) | `delayMs: 30000`; setGlobal `ca20_call_nudged`; `sendTimedMessage: { "delay": 0, "message": "Whenever you're somewhere quiet. L." }` (unvoiced text) |
| J1 | Jun | `global_variable_changed:ca20_twin_guest` | `value === true` | walk in to the window table |
| J2 | Jun | `npc_arrived:jun_watanabe` | none | setGlobal `ca20_jun_seated` |
| J3 | Jun | `room_entered:cafe` | `globalVars.ca20_twin_guest === true && !globalVars.ca20_jun_seated` | setGlobal `ca20_jun_seated` (reload recovery: Jun is already drawn at his seat; no walk) |
| J4 | Jun | `global_variable_changed:ca20_trap_done` | `value === true` | walk out |
| K1 | Kofi | `conversation_closed:cafe_barista` | `globalVars.ca20_ordered === true && !globalVars.ca20_call_due && !globalVars.ca20_cafe_done` | setGlobal `ca20_call_due` |
| K2 | Kofi | `global_variable_changed:ca20_copy_closed` | `value === true && globalVars.ca20_cafe_open === true` | bark (Kofi 7) |
| G1 | Graham | `global_variable_changed:ca20_cafe_open` | `value === true` | walk in |
| G2 | Graham | `room_entered:cafe` | `globalVars.ca20_cafe_open === true` | walk in (after "Carry on" or a reload; a visible NPC settles at once) |
| G3 | Graham | `global_variable_changed:ca20_laptop_pick` | `value === 'leave_it' && globalVars.player_laptop_owner_away === true && !globalVars.player_laptop_screen_locked && !globalVars.ca20_laptop_read && !globalVars.ca20_cafe_done` (re-checked at fire) | `delayMs: 6000`; setGlobal `ca20_laptop_read`; bark (Graham 1) |
| G4 | Graham | `workstation_owner_left:player_laptop` | `data.screenLocked === true && !globalVars.ca20_cafe_done`, onceOnly | bark (Graham 2) |
| G5 | Graham | `item_picked_up:laptop` | `data.itemId === 'player_laptop' && !globalVars.ca20_cafe_done`, onceOnly | bark (Graham 3) |
| A1/Y1 | Agnieszka, Yusuf | `global_variable_changed:ca20_cafe_open` | `value === true` | walk in |
| A2/Y2 | Agnieszka, Yusuf | `room_entered:cafe` | `globalVars.ca20_cafe_open === true` | walk in |
| A3/Y3 | Agnieszka, Yusuf | `global_variable_changed:ca20_call_overheard` | `value === true` | bark (Agnieszka 1; Yusuf 1 with `barkDelay`) |

Notes:
- J3 and Z5/Z6 both listen on `room_entered:cafe`. After a reload with Jun seated, Z5 or Z6 schedule the capture or dud. After a reload mid-walk, J3 sets the seat, and Z2 or Z4 schedule from that change. Jun's walk-in is kept off the recovery path unless a test shows the sprite needs it.
- A pick written once stays put: `sign_in_fake` always wins over the safe Wi-Fi pick; the laptop pick is decided by the first leave; the call pick is `call_back` from the ring and becomes `read_it_out` only when the code is read out on the incoming call. A declined or missed ring never reaches the incoming call's choices again: L2/L3 set owed, so any later dial of `incoming` diverts to `callback`.
- Lorna's array is new, so L1 to L6 are in that order and nothing on another NPC moves.
- G3 listens for the pick itself changing, so it does not depend on the order in which Zainab's and Graham's listeners were registered. The pick is written once, on the first leave, so G3 schedules at most once; at fire it re-reads the conditions, so the glance never contradicts a `take_it` montage and fires only if the laptop is still away and open at the end. A leave, return and second leave within 6 s does not schedule again, because the pick does not change a second time.

### 4.6 Ink
All new and changed blocks below were compiled with `bin/inklecate` on scratch copies (`zainab_hussain.ink`, `cafe_barista.ink`, `lorna_easton.ink`) under `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20r5/`: no errors, no warnings. The nine routes in 6.1 ran green against those compiled copies with a scratch copy of the route driver (`ca20r5/routes/`, same steps as `lab_pp_routes/route.js`, globals from a JSON instead of the rendered scenario). The builder starts from those copies and compiles and runs the routes again in place.
- How a re-talk runs (person-chat-minigame.js and person-chat-reopen.js): a conversation closed at a choice point resumes the saved story and re-enters the knot that owns those choices, so its conditions re-read the globals. `start` runs only on a first talk or when the story has no position (a finished story, or state seeded after a reload). Zainab's story never finishes, because every exit parks in `hub`, so her re-talks run `hub`, not `start`.
- `ink/zainab_hussain.ink`: new VARs `ca20_trap_given`, `ca20_trap_done`, `ca20_cafe_open`, `ca20_cafe_done`.
  - `hub`: inside the `else` of the `hub_quiet` check, before the existing lines, `{ ca20_trap_given && not ca20_trap_done: -> trap_again }` and `{ ca20_cafe_open && not ca20_cafe_done: -> cafe_again }`. `start` keeps the same two checks for a first talk and a restart after a reload, then `-> hub`.
  - Every ca20 exit parks quietly: "On it." (`trap_choices`), "Back to the kiosk." (`trap_reasoning_close`) and "Will do." (`cafe_again_body`) each run `~ hub_quiet = true`, `#exit_conversation`, `-> hub`. So no exit runs into the welcome lines, and the next re-talk re-enters `hub` with the quiet flag spent and routes to the live beat.
  - New knots: `set_trap` (lines 1, 2, `#give_item:rogue_ap:ca20_kit_rogue_ap`, sets `ca20_trap_given`, line 4), `trap_again` (line 3), `trap_choices` ("Which plant was it?" / "On it."), `trap_reasoning` (three unvoiced choices, each with its own order: "The stronger signal." gives 6, 8, 7; "The same name." gives 8, 6, 7; "The page it showed him." gives 7, 6, 8), `trap_reasoning_close` (line 9; "Back to the kiosk." sets `ca20_trap_done`), `cafe_day` (line 10, then line 11), `cafe_again` and `cafe_again_body` (line 11). Barks 5, 12, 13, 14 are mapping bark fields, not ink.
  - Between the beats (mistake stage) and after the café day, a re-talk reaches her existing welcome or done lines as it does today. Those lines are not changed or re-voiced here. The copy pass on `fix/ca-attacker-copy` owns them (the owner's ruling on exercise and attacker wording); if it rewrites the welcome first, this branch keeps its text when rebasing, and the routing sits above the welcome block either way. The routes check `notSaid: ["Welcome to the"]`, which survives that rewrite.
- New `ink/cafe_barista.ink`: `start` gives line 1 and exits while `ca20_cafe_open` is false; otherwise line 2 before the order (no opener after it), then the hub: "A flat white, please." (line 3, "Tap the card." sets `ca20_ordered`, `#give_item:coffee:ca20_flat_white`, line 6; hidden once ordered), "Which Wi-Fi is yours?" (line 4), "There are two BeanBarrow Guests on my list." (line 5), "That's all, thanks." (`#exit_conversation`, then back to the hub; Kofi has no `hub_quiet` flag, since his hub has no opener to suppress, so a restart after a reload still gives line 2 before the order). Bark 7 is a mapping bark field.
- New `ink/lorna_easton.ink` (VARs `ca20_in_cafe`, `ca20_call_owed`, `ca20_call_ended`, `ca20_call_code_given`, `ca20_call_pick`, `ca20_call_overheard`; it no longer reads `ca20_outside`):
  - `incoming` is the ring knot. A missed or declined call's "Call back" also dials it, so it diverts to `callback` once `ca20_call_owed` is true. Otherwise lines 1 to 3, then "Read out the alarm code and the room list." (`ca20_call_pick = "read_it_out"`, `ca20_call_overheard` only when `ca20_in_cafe`, `ca20_call_code_given`, line 4, `ca20_call_ended`) or "I'll call you back on the number I have." (`ca20_call_owed`, line 5).
  - `callback` (the placed call): line 6, then "Read out the alarm code and the room list." (`ca20_call_code_given`, `ca20_call_owed = false`, line 7, `ca20_call_ended`).
  - `start` (her thread opened from the phone): ended goes to `revisit` (text T1 when the code was given, T2 otherwise); owed gives T2, wherever the player is, and never goes to `callback`; before the ring, ends with no line.
- Compiled JSON beside each. `scripts/ink_runtime_check/missions.json`: the ca20 block gains `cafe_barista` and `lorna_easton` for reopencheck.
- New `scripts/ink_runtime_check/ca20_routes/`: `route.js` copied from `lab_pp_routes/route.js` with `MISSION` and `FILES` (`zainab`, `kofi`, `lorna`) changed, same step types, and one JSON per path (route table in 6.1). Each ends with `{"maxRun": 9}`.
- Defend twin: unchanged.

### 4.7 Truth table (what each montage line claims, path by path)
Call (pick from L1 and the ink; montage text in 4.1):

| Path | Pick | Barks | Montage line true? | Lorna's thread after |
|---|---|---|---|---|
| Read out on the incoming call in the queue (café) | `read_it_out` | Agnieszka, Yusuf (`ca20_in_cafe`) | Yes: a call nobody checked, in earshot | 8 |
| Read out on the incoming call in the porch | `read_it_out` | none | Yes: "anyone using her name could have had them" | 8 |
| Read out on the incoming call at the kiosk | `read_it_out` | none (`ca20_in_cafe` false) | Yes | 8 |
| "I'll call you back", porch, Call (`call` entry → `callback`), read out | `call_back` | none | Yes: gave it only to her own number, from the porch | 8 |
| "I'll call you back", then never rang | `call_back`; the cap closes the day | none | Yes: "If the code went anywhere" claims nothing happened | 9 |
| Declined (L3) or unanswered (L2), never rang | `call_back`; the cap closes the day | none | Yes | 9 |
| Declined, porch, "Call back" (`incoming` diverts to `callback`), read out | `call_back` | none | Yes | 8 |
| Declined, opened the phone in the café (callback record cleared), porch, "Call" (`callback`), read out | `call_back` | none | Yes | 8 |
| Opened Lorna's text thread while owed, anywhere | unchanged | none | n/a: text T2 only, never `callback` | T2 |

No path lets a ring-back happen from the café: both phone routes need `ca20_outside`, and the thread never dials. No path reaches the incoming call's lines 1 to 3 after a decline.

Laptop (first leave decides; Z14 to Z16; montage text in 4.1):

| Path | Pick | Graham | Montage line true? |
|---|---|---|---|
| Never came near it, or never walked away | unplayed: unsafe line shown with no "your choice" mark | none | Course convention |
| First leave with the screen open, still away 6 s later | `leave_it` | glance (G3) | Yes |
| First leave open, back within 6 s | `leave_it` | none | Yes: "could read", no claim anyone did |
| First leave open, to the porch for the call | `leave_it` | glance if away 6 s | Yes: the line names no errand |
| First leave locked | `take_it` | G4 | Yes |
| First leave carrying it | `take_it` | G5 | Yes |
| Locked first leave, later unlocked through Wi-Fi and left open | `take_it` | no glance (G3 needs `leave_it`) | Yes: "That time, nothing was left out" |
| Locked at the table, opened Wi-Fi (unlocks), first leave open | `leave_it` | glance if away 6 s | Yes |
| Any leave after `ca20_cafe_done` | unchanged | none | Yes |

Wi-Fi (Z10 to Z13):

| Path | Pick | Montage line true? |
|---|---|---|
| Venue accept | `venue_or_hotspot` | Yes |
| Hotspot row | `venue_or_hotspot` | Yes |
| Copy joined, page closed with X | `venue_or_hotspot` | Yes: claims only that the password never reached the box |
| Copy "Sign in", before or after a safe pick | `sign_in_fake` (Z10 has no pick guard, so it wins) | Yes |
| No Wi-Fi by the cap | unplayed | Course convention |

## 5. Engine work

### E1. Wi-Fi panel (shared with the lab; off in the lab)
- **Rows.** New `systems/wifi-panel.js` (`window.wifiPanel`), imported only from core/game.js (as network-links.js is) and reached elsewhere through `window.wifiPanel`. `inRange()` returns the loaded sprites in the player's room with `scenarioData.wifiAp === true` that are visible (their `revealOnGlobal` met), sorted by `wifiSignal` (descending) then label. Label = the object's `ssid`, else its `name` (the lab shows "Ledgerwell-Staff access point" and "Ledgerwell-Guest access point"). Rows are keyed by `apId`, so two rows with the same label are fine. `wifiTwin` consoles (the lab's planted_rogue_ap) are never rows. Each row is `{ apId, label, secured, signal, joined }`: `secured` is `!wifiOpen` when `wifiOpen` is present and absent otherwise (no lock mark); `joined` is `networkLinks.heldAt(apId) !== null`. The client never reads or sends `networks.<id>.wifi.ssid` or the psk.
- **Pick.** `pick(apId)` closes the panel minigame and waits for it to finish closing (its `_ending` settles and `MinigameFramework.currentMinigame` is null), then calls `networkLinks.interactWifiAp(sprite)`, the same call a click makes (interactions.js:1050). Every prompt, key minigame, event, global, foothold, task and ops-log row is the click's. Extra rows write their `setGlobal` through writeGlobal and post nothing.
- **Entry.** New `open_wifi_panel` and `lock_screen` cases in apply-actions.js. Each resolves its object as `action.objectId ?? opts.objectId` and finds the sprite or inventory item by that id. action-menu.js:83 calls `applyActions(list, { source: 'action_menu' })` with no object, so the authored actions carry `objectId` themselves; action-menu.js's call is left alone, and every existing `actions` user (ca15, ca12, lab and others) keeps its `remove_item` used_on behaviour. `open_wifi_panel` opens the panel with that object's `wifiPanel`, sets `<id>_panel_opened`, and clears `<id>_screen_locked` if set (using the laptop unlocks it). In inventory-menu.js, the magnet/consumable branches are evaluated first and stay unchanged; for an item with `wifiPanel`, "Wi-Fi" is its first entry (it runs `applyActions([{ type: 'open_wifi_panel', objectId: <item id> }])`), ahead of the generic droppable entries, whose order is unchanged. No phone menu; the phone tray click still opens phone-chat.
- **Minigame.** `minigames/wifi-panel/wifi-panel-minigame.js`, registered as `wifi-panel` in minigames/index.js only (as rogue-ap is). Rows drawn with `wifiRow` from triage-kinds.js, which gains `export` on that function (triage-kinds.js has no imports). The triage `tri-wifi-*` CSS loads with the panel, inside the shared device frame (device-frame.css), pixel fonts, 2px borders, X closes, textContent only.
- **Portal.** wifi-panel.js listens for `network_joined` (any `already`). When that AP's scenarioData has `portal: { page, button, submitGlobals, closeGlobals }` and none of the portal's `submitGlobals` or `closeGlobals` is true yet, it opens the page with renderLandingPage (inert boxes) plus a pixel-UI button ("Sign in" or "Accept and connect") and X. No real input. "Sign in" fills the inert boxes with a canned address and dots, then writes `submitGlobals`; X writes `closeGlobals`. So a portal closed by a reload or a dropped page opens again on the next join, and an answered one never does. Lab APs have no `portal`.
- **No link item, no network view.** An AP with `wifiLinkItem: false`:
  - Server: `join_network!` records the foothold and `gainedFootholds` as usual but does not append the `network_link` item, and passes no link id to `inventory_answer_fields` (first-join and `already` answers). `foothold_for_client` returns no `itemId` for that foothold and adds `wifiLinkItem: false` (one key), in the join answer and the bootstrap footholds.
  - Client, `join(apId, key)`: the look-up stays as designed. The signature is unchanged and password-minigame.js is untouched. After a successful answer, join() looks the AP up by `apId` (the loaded sprite's `scenarioData` in `window.rooms`, scanned as `_jackSprites` does, falling back to the scenario's room object data) and skips `this.open(foothold.id)` when that object has `wifiLinkItem === false` or the foothold carries it. This covers the open path (`interactWifiAp`) and the keyed path (the password minigame's submit calls `links.join(this.join.apId, key)` at password-minigame.js:1381).
  - Client, `restoreHandles()`: skips a foothold only when `wifiLinkItem === false`, read from the foothold (or, if the foothold lacks the key, from its source AP object, looked up as join() does). `cleanFoothold` carries the key through: `if (f.wifiLinkItem === false) out.wifiLinkItem = false`. Its `itemId: f.itemId || linkItemId(f.id)` fallback (network-links.js:99) stays exactly as it is: every lab foothold relies on it, and after `load()` or `join()` no foothold lacks an `itemId`, so an item-less check would never fire. A reload never grows a "Network link" item for a café foothold, and capture-log-model.js `linkNames` (which reads tray items) has nothing to read.
  - Server and client agree: `foothold_for_client` omits `itemId` for such a foothold and adds `wifiLinkItem: false`; the client's fallback then fills an `itemId` that no tray item uses, which is harmless because the flag skips it.
  - Absent in the lab, so the lab's join, item, view and reload are unchanged.
- **Hidden AP.** network_access.rb `join_network!`: an AP hidden by `revealOnGlobal` (`hidden_until_reveal?`, :137) answers 403 `{ reason: 'unreachable' }`, as the hidden jack at :251-253. The check reads the server's copy of the global. Non-owner refusal keeps its precedence.
- **Schema.** `ssid` (the description says writing it on an AP publishes the name to the browser; the payload scan does not count SSIDs as secrets), `wifiOpen`, `wifiSignal`, `wifiLinkItem`, `portal`, `wifiPanel`, `actions[].default`, `playerOwned`, `playerLeaveRadius`, hideable `retireOnGlobal`, action types `open_wifi_panel` and `lock_screen` (with `objectId`), eventMapping `fireDuringMinigame`.
- **Validator** (`scripts/validate_network.rb`). ERROR: an AP's `ssid` differs from `networks.<network>.wifi.ssid`. ERROR: `wifiOpen: true` on an AP whose network has a psk (`NetworkModel.present_string?(psk)`). ERROR: `portal` on an object that is not a wifiAp, or a portal page missing its shape. Messages name the object path and `networks/<id>/wifi` only, never the SSID or psk value. Every rule is silent when its field is absent.
- **Test bridge.** `window.__test.wifiPanel.open()`, `.rows()`, `.pick(id)` in systems/test-bridge/.

### E2. Player-owned laptop (workstation-state.js, lighting.js, action-menu.js)
- A separate field: `playerOwned: true` (with `workstation: true`). `ownerOf` is unchanged and returns null for it, so no NPC path (habits, `_stationsOf`, borrowed sessions, guest sessions, needs, validate_access_work.rb) sees the laptop.
- Presence: a per-station state `notArrived → present → away`. It starts `notArrived` on every load and when the object is revealed. The first time the player is within `playerLeaveRadius` tiles it becomes `present`, with no event. Only `present → away` emits `workstation_owner_left:<id>` `{ objectId, ownerId: "player", screenLocked, reason: "walked_away" }` and sets `<id>_owner_away`; `away → present` emits `workstation_owner_returned:<id>` and clears `<id>_owner_away`. Returning does not unlock the screen. Written only on a change, and `<id>_owner_away` is written before the leave event is emitted (the existing order, as at :292 and :329), so a listener on that event, or on a global it sets, already sees the laptop as away. The reload reset (workstation-state.js:495-511) still publishes both globals false; the state is `notArrived`, so nothing emits until the player has come back to the laptop.
- The presence check runs in `tick()` before its `if (!this.idle.size) return;` early return (workstation-state.js:595), so it runs in a scene with no NPC idle clocks. `tick` runs from the needs `afterTick`; that is the only caller.
- `lock_screen`: sets `<id>_screen_locked` and emits `workstation_player_locked:<id>`; the next leave carries `screenLocked: true`. The lock stays until `open_wifi_panel` clears it.
- Carried: picking it up ends presence checks; `item_picked_up:laptop` with `data.itemId` is the signal (the event is keyed by type). A drop lands at the player's feet (item-drop.js), and presence resumes from `present`.
- lighting.js: `workstationIndicators` accepts `playerOwned` as an owner. `SCREEN_ANCHORS` gains a measured `laptop1` entry (today it holds only pc keys). ScreenStates `_eligible` needs `ownerOf`, so the laptop never swaps to a locked picture (none exists); the indicator dot is the only sign of its state.
- action-menu.js: `actions[].default: true` runs the object's normal interaction (the take). Dispenser actions and the fridge Eat/Drop menu are untouched. The authored-action call (`applyActions(list, { source: 'action_menu' })`) is not changed (E1 Entry).

### E3. Mistake beats played in the world (episode runner)
- episode-model.js: a mistake beat with `world.optionGlobal` is left out of the sandbox; `worldChoices(episode, globals)` reads each option global (a valid option id, else unplayed). `montageProps` merges card and world choices.
- Recap: at the flip the runner rebuilds `sandbox` as the card recap stored at the mistake stage plus a recap over the world beats, and saves it through the existing state patch path (`'sandbox' in patch`) on `episode_e20_remote_and_mobile_working_state`. Written once, bounded to five beats.
- Validator: `optionGlobal` must be declared; each `stepAways` entry must survive `stepAwayBeats` (a WARN when one is dropped by a shared `pickedKey` or `after`). ca03_helpdesk_reset and ca12_visitor_tailgater have `stepAways` and are in the JS ops-unchanged list: if either prints the new warning, the rule is fixed, never the fixture.

### E4. Plant hiding: retire on a global (client and server)
- `lib/break_escape/hiding_spots.rb` `normalise`: add `'retireOnGlobal'` only when the block has a non-empty string there. `capture_proofs.rb` `hideables_for_client`: add `'retireOnGlobal'` to the slice the same way. The lab's kit has none, so its bootstrap `hideables` and core_lab_physical_pentest.json do not move.
- `hide_device!` (capture_proofs.rb:81): after the definition lookup, refuse with `hide_refusal('retired')` (403) while the server's copy of that global is true.
- plant-hiding.js `load()` copies `retireOnGlobal`. While the global is true: no hide offer, no console tap, overlay hidden. On load the retire check runs before the overlay's first draw, so a reload on day two never flashes the tucked box; live through `global_variable_changed`.

### E5. Harness copy lists
apply-actions.js, inventory-menu.js, action-menu.js, network-links.js, workstation-state.js, plant-hiding.js, episode-model.js, minigame-registry.js, lighting.js and npc-manager.js gain no static import, so none of the test files that inline them needs a change (npc-manager.js alone is inlined by 63 files under test/js). The builder proves it before committing each slice: `git diff main -- <file> | grep '^+import'` prints nothing for each, and the full `bin/test-js` passes. wifi-panel.js is imported only from core/game.js; the panel minigame only from minigames/index.js (the tests that touch index.js read its text). The new test's own copy list is exactly: systems/wifi-panel.js, minigames/wifi-panel/wifi-panel-minigame.js, minigames/inbox-triage/triage-kinds.js, minigames/landing-page-builder/landing-page-render.js, minigames/landing-page-builder/landing-page-model.js, systems/global-writer.js, and, for the parity and keyed-path tests that load the real modules, systems/network-links.js with its four imports (utils/conditional-text.js, systems/global-writer.js, utils/sync-before-fetch.js, utils/remote-host-text.js) and minigames/password/password-minigame.js with its imports (the builder lists them from the file). If any change needs a new import in a listed module, the builder adds the file to every copy list of that module before committing.

### E6. Delayed mappings that fire while a minigame is open
- npc-manager.js `_scheduleDelayedMapping`: a mapping with `fireDuringMinigame: true` does not wait for an open minigame when its delay is up. The bypass sits in the single wait (`if (!config.ring && !cutsIn && window.MinigameFramework?.currentMinigame)`); the condition is still re-checked at fire (`_handleEventMapping`), and the `whenPerceivable` wait is unchanged.
- The flag is honoured only when the mapping opens nothing. "Opens nothing" means all of: no `conversationMode`, no `ring`, no `openMinigame`, `endingCheck` not true, and no `actions` entry of type `confirm_action`, `open_wifi_panel` or `show_end_screen` (the last opens a full-screen end overlay, apply-actions.js). Such a mapping only writes globals or barks. On any other mapping the flag is ignored, and it keeps waiting as today.
- `_buildMappingConfig` copies only named keys, so it gains `fireDuringMinigame: mapping.fireDuringMinigame === true`; without it the flag is always undefined.
- Opt-in: no existing scenario sets it, so every current mapping, the lab's included, behaves as before.
- Schema: `fireDuringMinigame` (boolean) on eventMappings beside `delayMs`. Validator WARN when it is set without `delayMs`, or on a mapping that does not open nothing (the same list as above); silent when absent.
- ca20 uses it on Z2 to Z6. Z8 (`trap_reasoning`, `delayMs: 2000`) does not, so the reasoning waits for the console to close.

### 5.4 Why the trap uses mappings, not timers
scenario-timer-dispatcher.js `_fireTimer` adds a timer to `firedTimers` when its condition is false ("Still mark as fired"), and a `startOnGlobal` timer starts only once. A capture timer started by Jun sitting down would be spent if the accept page was in place, and a later sign-in clone could never capture. The mappings Z2 to Z6 fire on whichever of "Jun sits" and "the sign-in page goes up" comes second, re-check their condition when the delay ends, fire with the console open (E6), and recover on re-entry after a reload, since a pending delayed mapping is a setTimeout and does not survive one.

## 6. Tests

Unit (JS, `bin/test-js`):
- `test/js/wifi-panel.test.mjs`: in-range filter; hidden APs dropped; the lab's planted_rogue_ap shape (wifiTwin, not wifiAp) never listed; sort; label falls back to `name`; two rows with the same label kept apart by apId; `secured` mapping (absent `wifiOpen` gives no lock mark); `pick` waits for the panel to finish closing, then calls interactWifiAp with the same sprite; extra row writes only its global; joined mark from heldAt. Parity: a click and a panel pick produce the same event sequence on a stubbed api (open AP; keyed AP wrong key then right, from the panel; already joined). Portal: opens on a join while no submit or close global is true (first join and `already`), never once either is; Sign in writes only `submitGlobals`, X only `closeGlobals`.
- `network-links.test.mjs`: `wifiLinkItem: false` skips the view on the open path; on the keyed path through the real password minigame (start it in join mode for a keyed AP whose object has `wifiLinkItem: false`, type the key, run its submit, which calls `links.join(apId, key)`): no view opens; absent, the view opens as before on both paths. `cleanFoothold` keeps `wifiLinkItem: false` and still fills `itemId` by the fallback; `restoreHandles()`: a foothold with `wifiLinkItem: false` (from a server copy with no `itemId`) gains no tray item; a lab-shaped foothold missing its item gets it back as before; `linkNames` over the resulting tray has no entry for the café footholds. The keyed-path case copies the harness of an existing test that loads password-minigame.js (for example keyring-token.test.mjs).
- `test/js/npc-mapping-delay.test.mjs` (extended): `fireDuringMinigame` with a minigame open fires at the delay; without it, waits (unchanged); ignored (so it waits) on a mapping with `conversationMode`, `openMinigame`, `endingCheck: true`, or a `confirm_action`, `open_wifi_panel` or `show_end_screen` action; the condition is still re-checked at fire; a mapping with the flag and a false condition at fire does nothing; `_buildMappingConfig` on a mapping with `fireDuringMinigame: true` returns a config with the flag true, and without it false.
- `test/js/workstation-state-player.test.mjs`: revealed while far away (no event); first approach (no event); leave open; leave locked; lock, return (screen stays locked), leave again (`screenLocked: true`); open_wifi_panel clears the lock; carried (no leave event); dropped and left; reload while far away (no event); reload after a locked leave (no event); presence runs with no NPC stations and no idle clocks (the early return in `tick`); no NPC path sees a `playerOwned` station. Existing workstation-state, lighting-workstation-indicators, action-menu, inventory-menu and item-drop tests stay green.
- `test/js/apply-actions-wifi.test.mjs`: `objectActions(sprite)` for the laptop, each entry's `onSelect` run against the real apply-actions with a stub `window.wifiPanel`: "Wi-Fi" opens the panel with `player_laptop`'s `wifiPanel` and sets `player_laptop_panel_opened`; "Lock the screen" sets `player_laptop_screen_locked`; an action with no `objectId` and no opts object is a logged no-op; an existing `remove_item` action through the action menu still sends no `used_on` (unchanged). The inventory-menu "Wi-Fi" entry opens the same panel.
- `test/js/episode-model-world-beats.test.mjs`: sandbox skips world beats; montage from globals; unplayed shows the unsafe line untaken; both ca20 stepAways survive; recap after a reload between flip and debrief. ca15 and ca19 montage tests green.
- `test/js/plant-hiding.test.mjs`: retire hides the overlay and the hide offer; retire applied before the first overlay draw on load; lab shape unchanged.
- Mapping logic (`test/js/ca20-mappings.test.mjs`, over ca20's rendered mappings with a stubbed dispatcher and a minigame marked open): sign-in first (capture fires with the minigame open); accept first then sign-in (dud, then capture); sign-in then accept within 6 s (no capture); re-entry after reload with Jun seated (Z5/Z6); re-entry after reload mid-walk (J3 sets the seat, then Z2 or Z4); Z8 waits for the minigame to close; laptop: open first leave, locked first leave, carried, a leave after `ca20_cafe_done` (no pick), G3 with Graham's listener registered before Zainab's (the glance still schedules from the pick change), G3 at fire with pick `take_it` (no glance); Z24, K1 and L1 do nothing once `ca20_cafe_done` is true, Z7 does nothing once `ca20_trap_done` is true; the rendered timers `ca20_t_wifi_nudge`, `ca20_t_call` and `ca20_t_warn` each carry `cancelOnGlobal: ca20_cafe_done`; call: L1 writes `call_back` only over an empty pick; L2 (missed) and L3 (declined) each set owed, neither after the call ended; L4 to L6 send the text once, 30 s after the last of owed, Wi-Fi pick and order, not if the call ended meanwhile; Z17 to Z19 set `ca20_in_cafe` per room; café recovery: G2/A2/Y2 with `ca20_cafe_open` true. Ambient pools: Graham 4 and 5, Agnieszka 2 and Yusuf 2 are present in the rendered NPC JSON's pool fields and pass the voiceable check (no printed variables, no stage directions).
- `test/js/ca20-call-ringback.test.mjs` (harness copied from phone-callback-dom.test.mjs and phone-callback-restore-when.test.mjs; the ring offer is built from the rendered L1 mapping, not a hand-written one, so `callbackWhen` is proved to be where the engine reads it): a decline emits `phone_call_declined:lorna_easton` and an unanswered ring emits `phone_call_missed:lorna_easton`; both leave a callback on `incoming` with Lorna's `callbackWhen`. Decline, then the porch: `callButtonFor` gives "Call back" dialling `incoming`. Decline, open the phone in the café (`callButtonFor` null, the callback record cleared as stale, `ca20_call_owed` still true), then the porch: `callButtonFor` gives "Call" dialling `callback`. After a reload the restored callback is porch-only again. Route r8 proves `incoming` diverts to `callback` when owed.

Rails:
- `test/controllers/break_escape/network_wifi_test.rb`: hidden AP 403 `unreachable` while its global is false (a forged join on the trap morning), joinable once true; non-owner refusal still takes precedence over the hidden check; `wifiLinkItem: false` join records the foothold with no `network_link` item (first and `already` answers), and the client foothold omits `itemId` and carries `wifiLinkItem: false` (join answer and bootstrap); a lab-shaped AP unchanged.
- `test/unit/hiding_spots_test.rb`: `retireOnGlobal` kept when set, absent when not; existing cases green.
- A controller test for the refused hide (`retired`) while the global is true, and the hide allowed while false.
- Validator test: each new ERROR fires on `test_ops_wifi_panel`'s bad cases, and neither the SSID nor any psk value appears in the output; LAB and every other networked scenario print nothing new; the `fireDuringMinigame` WARN fires on a bad case and is silent elsewhere.
- Payload scan with `RUN_OPENED_SCAN=1`.

Focused test scenario: `scenarios/test_ops_wifi_panel/` (the `test_ops_` prefix is exempt from `core_network_scenario_names`, so no new core fixture). Contents: one room; an open AP with `ssid`, `wifiOpen`, `portal` sign-in; an open AP with an accept portal and `wifiLinkItem: false`; a keyed AP with `wifiLinkItem: false`; a keyed AP without it; a hidden AP on a global with a switch to set it; an AP with no `ssid` (name fallback); a `wifiTwin` console; a `playerOwned` laptop with `wifiPanel` extra row and `actions` carrying `objectId`; a hideable with `retireOnGlobal`; a second, validator-only file or ERB flag for the bad cases (ssid mismatch, `wifiOpen` with a psk, portal on a non-AP, `fireDuringMinigame` on a conversation mapping), kept out of the playable render. It needs a Mission row for `new-game.rb` (Q6).

### 6.1 Ink routes
`node scripts/ink_runtime_check/ca20_routes/route.js scripts/ink_runtime_check/ca20_routes/<file>.json`, every file, before any hash. Each ends with `{"maxRun": 9}` and `expect` on the globals it writes.

| Route file | Path |
|---|---|
| r1_trap_signin.json | `set_trap` (lines 1, 2, 4), "Which plant was it?" (3), "On it."; reopen talk with the trap live (3, `notSaid` "Welcome to the"); `trap_reasoning` "The same name." (8, 6, 7, 9), "Back to the kiosk."; expects `ca20_trap_given`, `ca20_trap_done`; `notSaid` "Welcome to the" after each exit |
| r2_trap_reasoning_each.json | "The stronger signal." (6, 8, 7, 9) and "The page it showed him." (7, 6, 8, 9); each exit without the welcome |
| r3_cafe_day.json | `cafe_day` (10, 11), "Will do."; reopen talk mid-day (11, no 10, no welcome); restart after a reload mid-day (11); after `ca20_cafe_done`, a reopen reaches the hub's existing lines |
| r4_kofi.json | closed (1); open (2); order, tap card (3, 6, `ca20_ordered`); Wi-Fi questions (4, 5); "That's all"; re-talk after order says no line 2 and hides the order |
| r5_call_read_cafe.json | `ca20_in_cafe` true: `incoming` (1, 2, 3), read out (4): `read_it_out`, overheard true, ended; thread `start` (T1) |
| r6_call_read_porch_or_kiosk.json | `ca20_in_cafe` false: `incoming`, read out: `read_it_out`, overheard false, ended |
| r7_call_back_ringback.json | `incoming`, "I'll call you back" (5), owed; thread `start` in the café and in the porch (T2 both times, never 6); `callback` (the porch Call) (6), read out (7): pick stays `call_back`, owed false, ended; thread `start` (T1) |
| r8_declined_ringback.json | owed preset (L3), `incoming` dialled by "Call back" diverts to `callback` (6, 7, `notSaid` line 1); pick `call_back`, overheard false |
| r9_declined_never.json | owed preset, `start` (T2); ended false, code given false, pick `call_back` |

All nine ran green on the scratch inks (longest run without a choice: 4).

Voiced line → where it is proved (section 8 numbering):

| Lines | Proved by |
|---|---|
| Zainab 1, 2, 3, 4, 6, 7, 8, 9 | r1, r2 (all three reasoning orders) |
| Zainab 10, 11 | r3 |
| Zainab 5, 12, 13, 14 | mapping bark fields (Z7, Z24, Z23, Z25): ca20-mappings test plus live runs 1, 5, 9, 12 |
| Kofi 1 to 6 | r4 |
| Kofi 7 | mapping bark field (K2): live run 5 |
| Graham 1, 2, 3 | mapping bark fields (G3, G4, G5): live run 6 |
| Graham 4, 5; Agnieszka 2; Yusuf 2 | ambient bark pools, which are random: proved present and voiceable by the pool check in ca20-mappings.test.mjs, and listed by text for the TTS top-up. The plan does not claim they are heard in any given run. |
| Agnieszka 1, Yusuf 1 | mapping bark fields (A3, Y3): live run 7 |
| Lorna 1, 2, 3 | r5, r6, r7 |
| Lorna 4 | r5, r6 |
| Lorna 5 | r7 |
| Lorna 6, 7 | r7, r8 |
| Lorna T1 (text) | r5, r7 |
| Lorna T2 (text) | r7, r9 |
| Lorna's text (unvoiced) | ca20-mappings test (L4 to L6) |

Also: `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca20_remote_and_mobile_working/`; reopencheck with the extended missions.json block.

## 7. Live proof

A keyless server from this worktree on a free port in 3400–3499. Before starting, run `ss -ltn` and pick a port it does not list; never use 3000, 3001, 3006, 3017, 3018, 3025–3027, 3031, 3089, 3090, 3097, 3098, 3187, 3447, 3456, 3458 or 3459. The main-checkout comparison server for the click-parity run follows the same rule on a second free port. Fresh games via `tools/playtest/new-game.sh` only; never edit a game row; BE_SPRITE set for takes and the owner's pick restored. Headless browser; `window.__test.throttleFps(20)`. Every run goes through the real click path.

Until BE0 creates a Mission row for test_ops_wifi_panel, the proofs run like this:
- Lab click parity (its existing row), against a main-checkout run on another port: click lw_guest_ap and lw_staff_ap, same prompts, events, footholds, link items and ops-log rows as main; reload, same tray as main; `__test.wifiPanel.open()` lists both by name, never planted_rogue_ap; picking each from the panel gives the click's outcome, including the key prompt for the staff AP. This run is the lab proof for every shared engine file.
- ca20 (its existing row), on the branch tip with the café in place: everything else.
- With the row: the same E1/E2/E4/E6 checks in test_ops_wifi_panel before the engine landing, plus the extra-row, name-fallback and keyed `wifiLinkItem: false` rows.

ca20 runs (each a fresh game; screenshots of the panel with two same-name rows, both portals, the console's Log tab with the capture line while open, the plant on day two, the laptop indicator open and locked, the porch with the Call button, the montage and recap):
1. Trap, accept page first: dud log line in the open console and Zainab's nudge, beat stays open; re-clone with the sign-in page, then switch to the Log tab as the clone log's cue says (as a player would, by clicking the tab): `ca20_trap_caught` and the capture line appear while the console is open (screenshot); close the console: reasoning opens about 2 s later; return.
2. Trap, sign-in page first: capture in the open console, then reasoning after close; talk to Zainab between planting and the clone (line 3, no welcome); after "Back to the kiosk." no welcome line plays.
3. Trap morning: the café's AP is not drawn (screenshot). The 403 for a forged join is proved in network_wifi_test.rb; on day two its accept page opens.
4. Reloads in the trap: while Jun is walking in (re-enter: seated by J3, then capture or dud); after the kit is hidden and before the clone; after the accept clone with Jun seated, then re-clone sign-in.
5. Day two Wi-Fi: venue accept; copy sign-in; copy close then venue (Kofi's bark); hotspot only; reload with the copy's page open, then join again (the page reopens); reload after accepting (no page). No link item in the bag and no network view after any join, including after a reload.
6. Laptop: not touched for 60 s from the kiosk (no pick, no glance); left open (glance, `leave_it`); locked (`take_it`, Graham 2); lock, return, leave without using it (still locked, `take_it`); lock at the table without leaving, open Wi-Fi (unlocks), then the first leave with the screen open (`leave_it`); lock, leave (`take_it`), return, open Wi-Fi, leave open (`take_it` stays: the first leave decided it, and G3 does not glance); carried (`take_it`, Graham 3); left open and back within 6 s (still `leave_it`); reload while away after a locked leave (pick unchanged, no glance); leave after the day is done (no change).
7. Call, one fresh game per row of the call truth table (4.7): read out in the queue (barks, `read_it_out`); read out in the porch (no barks, `read_it_out`); read out at the kiosk (no barks); answered, "I'll call you back", thread opened in the café and the porch (thread text T2, no call), Call button hidden in the café and shown in the porch, ring back and give the code (`call_back`, Lorna 6 and 7); "I'll call you back" and never rung (Lorna's text after 30 s once Wi-Fi and the order are done, cap, `call_back`); declined, porch, "Call back" (`call_back`, Lorna 6, not 1); declined, opened the phone in the café, porch, "Call" (`call_back`, Lorna 6); declined and never rung back (`call_back`, the cap closes the day, montage line true); never ordered (ring at 120 s).
8. Reloads on day two: in the porch (`ca20_outside` false at the kiosk after respawn; `room_entered:training_room` fires on the spawn); during the call; with a missed call pending (Call back still offered only in the porch).
9. The 4-minute cap with no Wi-Fi pick (montage shows it unplayed); the montage and recap after a reload between flip and debrief; a reload mid-café fires no mapping twice; kiosk sort and debrief unchanged.
10. "Carry on" at the trap, then day two: Graham, Agnieszka and Yusuf present in the café; Lorna rings.
11. Reload at the kiosk between the trap and day two, start day two from the kiosk, walk in: the three customers walk in on entry (G2/A2/Y2); Lorna rings.
12. Carry on partway through day two: pick Look up on day two, go back to the kiosk and press Carry on within 90 s; wait 130 s through the flip and the sort: no Wi-Fi nudge bark, no ring, no warn bark. Then walk back to the café and order (K1): still no ring. Repeat with Carry on at the trap (no dud bark from Z7).
`tools/playtest/verify-run.rb` shows progress.

## 8. Voiced lines

New: 37 voiced. Changed: none (Zainab's existing lines and the training-room chatter stay). No printed variables, no inline stage directions; `#delivery:` tags for performance. npc-dialog-review runs on these lines (new lines only) before any voicing.

Zainab Hussain (Achernar), 14:
1. set_trap: "Before we're you, we're them. Half the depot buys its coffee here."
2. set_trap: "This box copies a Wi-Fi name. Tuck it in the big plant by the window, then open its console."
3. trap_again: "The plant by the window. Nobody looks at it till lunch."
4. set_trap: "Scan first. Then copy the one the regulars already trust."
5. trap dud bark (Z7): "A page that asks for nothing gets nothing. What would they ask a work laptop for?"
6. trap_reasoning_said: "Stronger signal, and the same name he already knew. Nobody checks who runs a network."
7. trap_reasoning_said: "And the page asked for more than a café ever needs. That's where his work password went."
8. trap_reasoning_said: "Same name, letter for letter. On his screen there was nothing to tell them apart."
9. trap_reasoning_said: "Tomorrow you're the customer. Same café, same box in the plant."
10. cafe_day: "Day two, and it's you at the table now."
11. cafe_day / cafe_again: "Get online, get a coffee, take your calls. Do it how you'd really do it."
12. Wi-Fi nudge bark (Z24): "You still haven't got online. The laptop's on the window table."
13. done bark (Z23): "That's your day. Back to the kiosk when you're ready."
14. warn bark (Z25): "Time's nearly up. Finish what you're doing and head back."

Kofi Mensah, barista (Sadachbia; style: in his 50s, warm and unhurried, owns the café; consistent West Yorkshire accent with a light Ghanaian inflection), 7:
1. start (closed): "We're not open yet, love. Ten minutes."
2. start (open, before ordering): "Morning! What can I get you?"
3. order: "Flat white, coming up. Card on the reader when you're ready."
4. which Wi-Fi: "Ours is BeanBarrow Guest. You just tick the box, it never asks for a password."
5. two networks: "Two of them? We've only got the one. Anyone can call a network anything, mind."
6. card tapped: "There you go. Mind, it's hot."
7. copy closed bark (K2): "Wi-Fi trouble? Ours never wants a password, love."
After ordering, a re-talk opens the hub with no opener line.

Graham Whitfield, neighbour (Umbriel), 5, bark fields: "Busy inbox you've got there." (G3) / "Nice spot by the window, this." (G4) / "Taking it with you? Can't blame you." (G5) / ambient "Best flat white in town, they say." / ambient "Rain's holding off, at least."

Lorna Easton, caller (Erinome), 7 voiced, in `lorna_easton.ink`:
1. incoming: "Hello, it's Lorna at Merrin and Sallow. Have you got a minute?"
2. incoming: "The cleaners are locked out of the new building, and I'm stuck in Leeds."
3. incoming: "Can you read me the alarm code and which rooms they can use? It's on your survey."
4. incoming, read out: "Brilliant, thank you. That's them sorted."
5. incoming, call you back: "Of course. Ring me when you're somewhere quiet."
6. callback: "Thanks for ringing back. Is that better?"
7. callback, read out: "Perfect. And nobody heard it but me."
Thread texts, not voiced (they sit behind her `start` knot, which phone-call voicing does not reach), still read by npc-dialog-review:
- T1. revisit, code given: "Thanks again. The cleaners are in now."
- T2. start or revisit, code not given: "No rush. Ring me back when you're somewhere quiet."

Queue, 4, bark fields: Agnieszka Duda (Callirrhoe) "Was that an alarm code? Out loud?" (A3) / ambient "They've run out of croissants again." Yusuf Demir (Alnilam) "I really didn't need to hear that." (Y3) / ambient "Long queue for a Tuesday."

Total 14 + 7 + 5 + 7 + 4 = 37. Player lines are ink choices (unvoiced). Jun has no lines. If Q2 picks the fallback barista, the seven barista lines are voiced by that character instead: the ink's "Kofi Mensah:" prefixes and the NPC's `displayName` become "Rosa Pereira", and "love" is dropped from lines 1 and 7 (same count). Lorna's three texts ("Whenever you're somewhere quiet. L." and T1, T2) are phone-thread messages, not voiced, so they are not counted. If Q7 picks the FREE name, Zainab 6 and 8 change text (4.1); the count stays 37.

## 9. Lab safety, constraints, landing

### 9.1 Binding constraints
No edits to LAB (scenario.json.erb), its ink or its ops-unchanged fixture entries. `test/fixtures/files/ops_unchanged/core_lab_physical_pentest.json`, `test/controllers/break_escape/network_ops_unchanged_test.rb` and every `test_access_*` scenario and fixture stay untouched. ca20 re-records only its own fixture entries, only after the engine slice has landed, with the diff stat in the hash message. The client never reads or sends `networks.<id>.wifi.ssid`. password-minigame.js is not edited. The lab's Wi-Fi panel stays off; after ca20 lands and the lab click path is proven unchanged, PEN01 takes "panel in the lab too?" to the owner via BE0. This plan goes to PEN01 because E1 changed shape (`wifiLinkItem` lookup inside join, `restoreHandles` skip, foothold key).

### 9.2 Per-file lab-safety table
Lab proof for every engine file is the lab's own tests (the run list in 10) plus the click-parity live run against main (section 7). Ink routes are not cited as engine proof.

| Shared file | Change | Lab identical? Why |
|---|---|---|
| app/models/break_escape/network_access.rb | hidden-AP 403 in `join_network!`; `wifiLinkItem: false` skips the link item; `foothold_for_client` omits `itemId` and adds the flag for such APs | Yes: lab APs have no `revealOnGlobal` (`hidden_until_reveal?` false) and no `wifiLinkItem`, so their answers and bootstrap footholds are byte-identical. network_ops_unchanged_test.rb with no fixture change; click-parity run. |
| lib/break_escape/hiding_spots.rb | `retireOnGlobal` added only when set | Yes: the lab kit has none; core_lab_physical_pentest.json does not move. hiding_spots_test.rb. |
| app/models/break_escape/capture_proofs.rb | slice passes `retireOnGlobal` when set; `hide_device!` retired refusal | Yes: no key in the lab; hide path unchanged. hiding_spots_test.rb, network_ops_unchanged_test.rb. |
| systems/network-links.js | join() looks up the AP's `wifiLinkItem` by apId (signature unchanged); `restoreHandles` skips only footholds with `wifiLinkItem === false`; `cleanFoothold` carries that key and keeps its `itemId` fallback unchanged | Yes: lab APs and footholds have no flag, and the `linkItemId` fallback is untouched, so the view opens and the reload restores the item as before. network-links tests (lab-shaped cases), click-parity run with a reload. |
| minigames/password/password-minigame.js | none | Untouched; its submit is exercised by the keyed-path test. |
| minigames/capture-log/capture-log-model.js | none | Untouched; `linkNames` reads the tray as before. |
| systems/npc-manager.js | `fireDuringMinigame` opt-in on delayed mappings; `_buildMappingConfig` copies the flag | Yes: no lab mapping sets it, so every lab delayed mapping still waits for an open minigame. npc-mapping-delay tests (unchanged cases green), click-parity run. No new import (63 inlining tests). |
| systems/wifi-panel.js, minigames/wifi-panel/* | new | Not reachable in the lab except through `__test.wifiPanel.open()`; no lab object has `wifiPanel`. |
| minigames/inbox-triage/triage-kinds.js | `export` on `wifiRow` | Yes: no behaviour change. |
| systems/apply-actions.js | `open_wifi_panel`, `lock_screen` cases (object from `action.objectId ?? opts.objectId`) | Yes: new action types only; no lab action uses them; no new import. |
| systems/inventory-menu.js | "Wi-Fi" entry for items with `wifiPanel` | Yes: magnet/consumable branches first and unchanged; no lab item has `wifiPanel`. dispense_test.rb, item-drop and inventory-menu tests. |
| systems/action-menu.js | `actions[].default` only; the authored-action call is unchanged | Yes: no lab `actions` with `default`; dispenser branch untouched. action-menu tests. |
| systems/workstation-state.js, systems/lighting.js | `playerOwned` presence (before tick's early return) and indicator; `laptop1` screen anchor | Yes: no lab object has `playerOwned`; `ownerOf` unchanged; a new anchor key changes no existing key. workstation-state and lighting tests. |
| systems/plant-hiding.js | retire on a global | Yes: no `retireOnGlobal` in the lab. plant-hiding tests, click-parity run (plant the lab kit). |
| minigames/episode-runner/episode-model.js | world beats, recap | The lab has no episode. ca03/ca12 print nothing new in the JS ops-unchanged test. |
| scripts/validate_network.rb, validate_scenario.rb, schema | new ERRORs and the `fireDuringMinigame` WARN, field docs | Silent when fields are absent; the lab and every networked scenario print nothing new (JS ops-unchanged test with the lab's folder hash unchanged). |
| core/game.js, minigames/index.js, test bridge | one import each / registration | Load order only; click-parity run loads the lab as main does. |

### 9.3 Delta-only player_state sync
33 fixed booleans or short strings (28 scenario globals and 5 engine-written, 4.2), at most two footholds and no link items, one plantedItems entry, and a recap bounded at five beats written once at the flip. Nothing grows; every change goes as a delta on the existing paths. Timer state is the dispatcher's existing saved block.

### 9.4 Fixtures and landings
ca20 and ca20_defend are in both ops-unchanged suites (`test/js/ops-unchanged-validator.test.mjs`, which hashes every file in the scenario folder except the graph, and `test/support/ops_unchanged_cases.rb` CORE_NAMED_EXTRA with goldens `core_ca20_remote_and_mobile_working*.json`). test_ops_wifi_panel is exempt by prefix.

- **Landing A (engine: E1–E6, test_ops_wifi_panel).** Touches no ca20 file, so no ca20 fixture may move. If any ops-unchanged entry moves, stop and fix the rule. Sent once ca20's live proofs (section 7) have passed on the branch tip, or once test_ops_wifi_panel's live proofs have, if BE0 has made the row. The suites run on the landing-A commit itself, and that hash goes to BE0 with the run list.
- **Landing B (ca20 content: S, ink, ca20_routes, missions.json, mission.json, TTS).** Rebased onto main with fix/ca-fictional-copy in (that branch already moved both ca20 cores and validator_and_graph.json). Its final commit is the fixture re-record alone: `OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca20_remote_and_mobile_working node test/js/ops-unchanged-validator.test.mjs` and `ONLY=core_ca20_remote_and_mobile_working bin/rails app:ops:unchanged:capture`, from the final tree. The `_defend` entries must not move relative to main. The commit's `git diff --stat` (only ca20's own entries) goes in the hash message. `ruby tools/check_mapping_index_drift.rb main`, every ca20 route and the lab run list run on that same tree.
- **Landing C and later (art, dressing, lighting, office life, POV background).** Each that edits the ca20 folder ends with the same re-record commit and diff stat.

### 9.5 Build order (commit each slice before testing)
1. E1 server: hidden-AP 403, `wifiLinkItem` (item and foothold key), Rails tests; lab run list green, no fixture change.
2. E1 client: panel, portal, view skip inside join, `restoreHandles` skip, `open_wifi_panel`/`lock_screen` with `objectId`, schema and validator, test bridge, test_ops_wifi_panel; JS tests including the keyed path through the real password minigame; lab live proof with a reload.
3. E6: `fireDuringMinigame` in npc-manager.js, schema, validator WARN, npc-mapping-delay tests; copy-list check.
4. E2 + E4: player laptop, lock persistence, tick order, `laptop1` anchor, default action, `retireOnGlobal` (client and server); tests.
5. E3: world beats in the montage and the recap; tests; JS ops-unchanged run (ca03, ca12 silent).
6. ca20 café rooms with stand-in props, the trap beat, ink, mappings; validator, ink compile, ca20 routes (maxRun 9), live runs 1–4.
7. The café day (Wi-Fi, laptop, call, porch, recovery mappings); routes; live runs 5–12. Then landing A, then landing B steps up to TTS.
8. npc-dialog-review on the 37 new voiced lines and Lorna's two thread texts (and the reordered reasoning); fixes; routes again; then TTS; then landing B's fixture commit and hash.
9. Art after the owner's yes per line, then dressing, lighting, office life, then the POV background (landing C).
10. Trailer r9 script (section 11).

## 10. Verification run list
- `ruby scripts/validate_scenario.rb` on ca20, ca20_defend, test_ops_wifi_panel; LAB with `--skip-ink --no-graph` shows no new lines. `ruby tools/check_mapping_index_drift.rb main`.
- Ink: compile; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca20_remote_and_mobile_working/`; every ca20 route: `for f in scripts/ink_runtime_check/ca20_routes/r*.json; do node scripts/ink_runtime_check/ca20_routes/route.js "$f"; done` (maxRun 9) before any hash; reopencheck.
- Lab run list, every slice that touches engine code: `bin/test-js test/js/ops-unchanged-validator.test.mjs`; `bin/rails test test/controllers/break_escape/network_ops_unchanged_test.rb test/controllers/break_escape/dispense_test.rb test/unit/hiding_spots_test.rb`; `bin/test-js test/js/item-drop.test.mjs test/js/inventory-menu.test.mjs test/js/action-menu.test.mjs test/js/plant-hiding.test.mjs test/js/npc-mapping-delay.test.mjs` plus every `rogue-ap*`, `capture-log*` and `network-links*` test; `bin/ops-golden-compare`; the click-parity live run against main. The lab's ink routes still run unchanged as a check on its ink: `node scripts/ink_runtime_check/lab_pp_routes/route.js scripts/ink_runtime_check/lab_pp_routes/r1_core_only_hub.json`, and the same for r2_exit_straight_away, r3_not_ready_no_close, r4_completionist, r5_breach_middle_band, r6_ruth_briefing.
- `bin/test-js` for the new and touched tests (wifi-panel, network-links*, workstation-state*, apply-actions-wifi, npc-mapping-delay, plant-hiding, rogue-ap*, social-episode-*, episode-model-world-beats, ca20-mappings, phone-ring-layer, lighting-workstation-indicators), then the full `bin/test-js` for the copy-list check; `bin/rails test test/controllers/break_escape/network_wifi_test.rb test/unit/hiding_spots_test.rb` and the hide-refusal test; payload scan with `RUN_OPENED_SCAN=1`; `bin/rubocop` on touched Ruby before any hash.

## 11. Scoring, rubric, trailer
- Score unchanged: only the kiosk sort counts. The café picks feed the montage and the recap, unscored as the cards were. Client-written picks are best-effort under the cheat-resistance policy; the server enforces the hidden-AP refusal and the retired-hide refusal.
- Each pick records what the player did: typing the work password into the copy's page (not merely joining it); the laptop's state the first time they walked away from it (a later return or lock does not change it, and nothing after the day is done counts); reading the code out on the incoming call (wherever they stood) against everything else.
- Rubric (CA_FUN_USP_RUBRIC.md: 13 heuristics, 0 to 3, max 39; release bar 26, no 0, A1 and A2 at 3). Projected for the plan as built:

| | Score | What makes it so |
|---|---|---|
| F1 hook | 3 | The box goes into a plant within the first two minutes. |
| F2 challenge | 3 | Clear goals; the capture lands in the open console (E6) and the café never starts empty (recovery mappings). Confirm in a playtest. |
| F3 agency | 3 | The clone template, the Wi-Fi row, the laptop and the call all change what happens. |
| F4 living world | 2 | Kofi talks; Graham and the queue are barks. Office life later may lift it. |
| F5 pace | 2 | Two world beats plus the sort; the 4-minute cap bounds day two. Measure in a playtest. |
| F6 reaction | 2 | Not observable before a playtest. |
| O1 attacker shown | 3 | The player scans, clones and picks the page, and watches the capture land. |
| O2 reasoning | 3 | The player says why the copy worked, and Zainab's reasoning starts from that answer (4.6). |
| O3 transfer | 3 | Kofi's "it never asks for a password" and Lorna's ring-back on the number you have are cues a learner can use at work. |
| O4 tone | 3 | Kind lines, no blame (Graham "meant nothing by it"). |
| A1 accurate | 3 | Holds only with all four of: reading out on the incoming call is unsafe wherever you stand (4.1 `cafe_call`); the ring-back exists and the montage claims nothing it did not see (`call_back` line true on every path); the concept panel says the copy may be stronger or weaker and may carry FREE or the exact name; the safe Wi-Fi montage claims only that the password never reached the box. |
| A2 safe takeaway | 3 | Pattern level only; proportionate advice; no line says a VPN makes a fake page safe. |
| P1 practice | 3 | The habits are done by hand on day two, with consequences in the world (Graham's glance, the queue barks). |
| **Total** | **36/39** | Above the bar, with A1 and A2 at 3. |

- Trailer: r8 shots 3 to 5 (topic, pick, led) go stale; r8 stays held. r9 is written after landing B as a script document with narrator VO throughout, then script review rounds (Opus for sell and truth, Sonnet for silent viewing and timing) before any TTS or render, integer pixel scales, less zoom on chats. New shots: hiding the box in the window plant; the console scan and clone; Jun's laptop in the open console's capture log; the panel with two identical "BeanBarrow Guest" rows; the copy's sign-in page; the open-laptop indicator from the counter with Graham's glance; the phone ringing in the queue; walking into the porch to ring Lorna back.

## 12. Owner questions
1. The copy's sign-in page has no real text box: "Sign in" fills the boxes with a canned address and dots, so no learner ever types a real password. Is that right, or should the boxes stay empty?
2. Barista: approve a new character, Kofi Mensah (ASSETS line 3), or use the fallback: the existing female_blowse_v2 sprite and headshot as Rosa Pereira, Portuguese-British, 40s, voice Laomedeia (unused in ca20)?
3. The caller is Lorna Easton (Merrin & Sallow's facilities lead, existing cast, existing headshot) instead of a new character. OK?
4. Approve ASSETS lines 1, 2 and 4, one at a time. (The laptop's screen anchor needs no art.)
5. Stepping outside: a small porch room through the café's south door (recommended: the player physically moves out of earshot, which is the habit; the state comes from where the player is, so it survives a reload; it reuses an existing shell with no new art), or a door action that sets a flag and clears when the player walks more than a tile from the door (no new room, but the player can stand in the queue while "outside")?
6. For BE0: may we create a Mission row for test_ops_wifi_panel so `new-game.sh` can start it? Without it, the engine's live proofs run in the lab and in ca20 (section 7), and landing A waits for ca20's café to be live-proved on the branch.
7. The copy's name: the exact name, "BeanBarrow Guest" twice on the panel (recommended: that is what a real evil twin does, the lesson is behaviour rather than reading names, and the concept panel also names FREE-style copies), or the approved design's "BeanBarrow Guest FREE" (matches the defend sort's "Haverbridge Lodge FREE"; the changes are listed at the end of 4.1)?
