# ca20 café plan: review R3 (PLAN.md and ASSETS.md at fc0b540b1)

I read the plan cold, then checked its claims against the worktree (feat/ca20-cafe at fc0b540b1). REVIEW_R1/R2 and r2/PLAN.md were used only to check that earlier findings were fixed. JS paths are under `public/break_escape/js/`. S = the ca20 scenario.json.erb. LAB = lab_physical_pentest.

Counts: 1 Blocker, 9 Major, 11 minor.

## Earlier findings

R2's three Blockers are fixed. B1 is fixed (the trap uses delayed mappings, 4.5 items 2 to 6). B2 is fixed (`notArrived`, E2). B3 is fixed (the `test_ops_` prefix). Of the R2 Majors, M1 to M7 and M9 to M13 are fixed in the text. M8 is only partly fixed: Jun's reload recovery does not work (M2 below). R2 minors m1 to m19 are addressed, apart from the ones restated below. PEN01's R2 notes 1 to 5 are folded in (E4, 9.1, 9.2, `wifiOpen`).

## Blocker

**B1. The porch path rewards reading an alarm code to an unverified incoming caller.** Plan 3.4, 4.6 (`lorna_easton.ink`): an incoming call answered in the porch, where the player reads the code out, keeps the pick at `call_back`. The montage then says "Nobody in the queue heard a thing. Lorna got the code where only she could hear it." (4.1). An incoming call asking for an alarm code and a room list is the classic vishing pretext. The course teaches "ring back on the number you have" elsewhere (ca07 voice_ceo, and the rubric's own O3 example). So this path scores a bad habit as safe, which fails A1 and A2. The option label `call_back` ("Said you'd ring back, or gave them where nobody could hear") bakes the same thing into the montage card.
Fix: on the incoming call, reading the code out writes `read_it_out` wherever the player stands. The only safe line on the incoming call is "I'll call you back on the number I have". Reading the code out is safe only on the call the player places (the ring-back, M4). Reword the montage so it is true in both places, for example `read_it_out`: "You read the alarm code and the room list out on a call you hadn't checked. It was Lorna this time, but anyone nearby, or anyone using her name, could have had them. Merrin & Sallow changed the code the next day." Option labels: `read_it_out` "Read them out on the call as it came in"; `call_back` "Rang her back on the number you had, somewhere private". The queue barks still fire only in the café (`ca20_call_overheard`). Update 3.4, 4.1, 4.6, the routes and live run 7 ("read out in the porch" becomes `read_it_out`).

## Majors

**M1. The capture cannot happen while the console is open, so the trap's payoff line is never seen live.** A delayed mapping whose time is up while a minigame is open waits for it to close (npc-manager.js:944-961: `if (!config.ring && !cutsIn && window.MinigameFramework?.currentMinigame)` reschedules). The player clicks Start in the rogue-AP console and watches the Log tab. The console redraws live on capture globals (rogue-ap-minigame.js:133-142), as the lab relies on. In ca20, though, `ca20_trap_caught` is only written after the console closes, and mapping 7 then opens `trap_reasoning` at once. The line "Jun's laptop joined the copy; the sign-in page took his work email and password." is never seen in the console, and the trailer shot "Jun's laptop in the capture log" (11) cannot be filmed. The lab avoids this because its capture comes from `npc_used:kieran_laptop` (LAB:1104-1106), not from a delayed mapping.
Fix: either (a) add an opt-in `fireDuringMinigame: true` to delayed mappings that only write globals or bark (npc-manager.js `_scheduleDelayedMapping`, with unit tests; the lab sets no such field, so it is unchanged) and put it on mappings 2 to 6; or (b) set the capture from an NPC event that already fires during the console. In both cases give mapping 7 (`trap_reasoning`) a short `delayMs` (about 2000), so it waits for the console to close instead of cutting it off. The live run must screenshot the log line in the open console.

**M2. Jun's reload recovery never seats him.** `walkNPCIn` records Jun as visible when the walk starts (npc-walk.js:640, `persistOnly`), so "a reload mid-walk shows the NPC at its position". After the reload, the recovery mapping (`room_entered:cafe` → walk in, 4.5 Jun) reaches npc-walk.js:636 (`if (sprite.visible && ... ) return settled('already')`). That emits no `npc_arrived` (settled() at :230-234 only resolves). `ca20_jun_seated` is never set, no capture or dud fires, and the beat is stuck until "Carry on". Live run 4 ("while Jun is walking in") would show it.
Fix: the recovery mapping writes the seat directly: `room_entered:cafe`, condition `globalVars.ca20_twin_guest === true && !globalVars.ca20_jun_seated`, `setGlobal: { ca20_jun_seated: true }` (Jun is drawn at his position anyway). Mappings 2 and 4 then run as normal. Keep the walk-in only if a test shows it is needed for the sprite. Add the case to the mapping-logic unit test.

**M3. Café NPC mappings exist only once the café has loaded, so day two can start with an empty café.** Room NPCs, and their eventMappings, register when their room loads (rooms.js:1029-1033). A room loads when its door is opened (doors.js:982-991, 805-810). Nothing reloads the café on a fresh page. Graham, Agnieszka and Yusuf walk in on `global_variable_changed:ca20_cafe_open` (4.5), which the `cafe_day` mapping sets while the player is at the kiosk. If the player skipped the trap with "Carry on", or reloaded after it, no listener exists, the event passes, and the three never appear. They stay `initiallyHidden` after the café loads. Then Graham's glance and the queue barks have nobody to say them. Lorna has no room in 4.4. If she is a café NPC, the 120 s ring (`ca20_t_call`, set while a slow player may still be at the kiosk) can be lost the same way.
Fix: give each of the three a second mapping, `room_entered:cafe` with condition `globalVars.ca20_cafe_open === true` → `walkIn` (it returns 'already' when they are visible, so a repeat is harmless). Put Lorna in `training_room`'s `npcs` (the start room, always loaded at game.js:2248), or in top-level phone NPCs. Add live runs: "Carry on at the trap, then day two" and "reload at the kiosk between the trap and day two".

**M4. "I'll call you back" leads nowhere, and two lines claim a call that never happened.** `onMissed: "callback"` only gives a callback for a missed or declined ring. An answered call that ends on "I'll call you back" leaves no "Call back" button. The header button needs either a `call` entry that applies now or a pending callback (phone-ringer-dom.js:688-700). Lorna's line 5 ("Ring me when you're somewhere quiet.") promises a step the game cannot give. Every ending sets `ca20_call_ended`, so the day can close at once. The montage `call_back` line ("Lorna got the code where only she could hear it") and Lorna's line 8 ("The cleaners are in now.") are then false for this player, and also for one who declined the ring and never rang back. That breaks "the debrief claims only what the learner did".
Fix: the `call_back` choice sets `ca20_call_owed`. Lorna gets a `call` entry `{ "knot": "callback", "when": "globalVars.ca20_call_owed === true && globalVars.ca20_outside === true" }`. `ca20_call_ended` is written when the ring-back ends, or on the call-back choice if the plan accepts that the day can end with the call still owed. Montage `call_back`: "Nobody in the queue heard the alarm code or the room list." Gate line 8 on a `ca20_call_code_given` global, and give the revisit a neutral line otherwise (one new voiced line, so 39). Routes and live run 7 cover answered then ring back, and declined then never rung back.

**M5. The laptop's authored actions do not know which object they belong to.** action-menu.js:77-84 runs `window.applyActions(list, { source: 'action_menu' })` with no `objectId` or `objectData` (the signature is apply-actions.js:206). `open_wifi_panel` "reads `wifiPanel` from the source object" and `lock_screen` "sets `<id>_screen_locked`", but neither gets the object. Both fail as written. The 9.2 row for action-menu.js lists only `actions[].default`.
Fix: action-menu.js passes `objectId: data.id, objectData: data` for authored actions (no lab object has `actions`, so the lab is unchanged). Alternatively, the actions carry `objectId` explicitly. Do the same for the inventory-menu "Wi-Fi" entry. Add both to the 9.2 table and to action-menu and inventory-menu tests.

**M6. The laptop pick can record an unlock the player never did.** E2: "`away → present` ... unlocks the screen". A careful player locks, walks to the counter, comes back (the screen unlocks by itself), then walks into the porch for the call or back to the kiosk at the end. Mapping 13 has no first-leave or end-of-day guard. It writes `leave_it`, and Graham can glance (`ca20_laptop_read`). The player never unlocked it, so the montage blames them for something the engine did. This also contradicts 11 ("the laptop's state when they first walked off").
Fix: a player-owned laptop stays locked until the player uses it (opening the Wi-Fi panel, or an "Unlock" action, clears the lock). Add `!globalVars.ca20_cafe_done` to mappings 13 to 15 and to Graham's glance. State one rule and use it in 3.4, 4.5 and 11: either "the first leave decides" (guard on `globalVars.ca20_laptop_pick === ''`, with `leave_it` sticky) or "any open leave before done". Add a test for: lock, return, leave without unlocking (pick stays `take_it`).

**M7. The route checks named in the plan do not exist in that form.** scripts/ink_runtime_check/missions.json holds no routes (`"routes"`: 0 hits). It is reopencheck's NPC config (its ca20 block at :2976 lists only Zainab). Route checks with `maxRun` live in per-mission folders (`m01_routes/` to `m10_routes/`, `lab_pp_routes/`, `sis01_routes/`), each with route.js and rN JSON files. The lab command in 10, `route.js r1`, is wrong: route.js takes a JSON path (lab_pp_routes/route.js:5, :30). Those lab routes only run ink (route.js:28-33). They load no engine JS, so they prove nothing for network-links.js, plant-hiding.js or core/game.js, which the 9.2 table cites them for.
Fix: add `scripts/ink_runtime_check/ca20_routes/` (a route.js copied from lab_pp_routes, plus one JSON per path: the accept-then-sign-in trap, the porch ring-back, the answered call-back, the declined call, the revisit, the order and Wi-Fi questions), each with `{"maxRun": 9}`. Add cafe_barista and lorna_easton to the missions.json ca20 block for reopencheck. Correct the lab command to `node scripts/ink_runtime_check/lab_pp_routes/route.js scripts/ink_runtime_check/lab_pp_routes/r1_core_only_hub.json` (r1 to r6 by file name). In 9.2, give the click-parity live run and the JS tests as the lab proof for engine files, not the ink routes.

**M8. The rubric is scored on the wrong scale.** Plan 11 targets "about 24/27 against 18 now", the old nine-item scale. CA_FUN_USP_RUBRIC.md has 13 heuristics, a maximum of 39, and a release bar of 26 with A1 and A2 at 3 (section 2). See the scores below. Fix: rescore 11 on all 13 items and name what has to be true for A1 = 3 (B1, M4, m9, m10).

**M9. The exact-name copy departs from the design the owner approved. It should be an owner question.** The approved design (ca20_DESIGN_R1.md:79, p3 A) clones the network "as 'BeanBarrow Guest FREE'". The plan changed that on its own (2, 3.2). The defend sort, which p5 keeps unchanged, still marks "Haverbridge Lodge FREE" as the look-alike (S:216; tag text S:116, "named to look like the venue's"). The exact name is the more accurate teaching. A real evil twin copies the name, and the plan's lesson (no work password into a Wi-Fi page, ask staff how theirs works, VPN or hotspot) is right and consistent across the panel, chalkboard, Kofi 4, 5 and 7, the conceptPanel and the montage. But it changes the approved design and the trailer shot list. Fix: add owner question Q7 (below). In either case, the conceptPanel should cover both kinds of copy: "An extra word like FREE is a giveaway, but a copy can also carry the exact name".

## minors

- **m1.** laptop1 has no screen anchor. SCREEN_ANCHORS (lighting.js:209-213) holds only pc keys, so the builder adds `laptop1` (measured), not "confirms". ScreenStates `_eligible` needs `ownerOf` (screen-states.js:70-75), so the laptop never shows the locked picture. Only the indicator dot shows the state. Say so in 3.4.
- **m2.** The workstation tick returns early when no idle clocks exist (workstation-state.js:595-597). It runs only from the needs `afterTick` (npc-needs.js:5881, every NEEDS_TICK_MS). The player-presence check must sit before that early return. Pin it in the unit test with no NPC stations.
- **m3.** Each Wi-Fi join writes `<apId>_planted` (network-links.js:82, :660-662), so `cafe_guest_ap_planted` and `cafe_copy_ap_planted`. The plan says every global is declared (4.2), but these two are not. Declare them.
- **m4.** The copy network's `name`, "BeanBarrow Guest copy", reaches the client: in the join answer's `foothold.network.name` and in the default link name (network_access.rb:400-402, :767-771). The bootstrap footholds carry it too. That is not the ssid or psk, but it labels the twin in client data. Name both networks "BeanBarrow Guest". Also have `foothold_for_client` return no `itemId` when the AP has `wifiLinkItem: false`, so no client code follows a link item that does not exist. Record the flag on the foothold (one key).
- **m5.** The portal opens only on `already === false` (E1). A reload with the portal still open, or one that dropped, never shows it again, because the next join answers `already`. Guard it on "neither `submitGlobals` nor `closeGlobals` written yet" instead. Add a reload-mid-portal case to live run 5.
- **m6.** Live run 3, "click the café's AP on the trap morning", cannot happen: the AP is hidden (`revealOnGlobal`), so there is nothing to click. Prove the 403 with a forged join in network_wifi_test.rb, plus a screenshot showing no AP drawn.
- **m7.** On the trap morning the console scans "BeanBarrow Guest", but the café's AP is not on the wall until day two. Accept it and say why (joinability), or draw a plain router decor sprite in the morning.
- **m8.** Kofi's revisit after ordering has no line. Line 2, "What can I get you?", is odd after the order. Lorna's reply to a code read out on the ring-back is not named (line 7 presumably). Fix both in 8, with the line count.
- **m9.** The player knows the copy is the stronger row from the trap, and Zainab's line 6 leads with "Stronger signal". That invites "pick the weaker one", which is false in the real world. Add "a copy can be the weaker one too" to the conceptPanel or Kofi 5.
- **m10.** Closing the copy's page leaves the laptop joined to the copy, and the `venue_or_hotspot` montage says the copy "got nothing worth having from you". The VPN is not modelled, so that claims too much. Use "You never typed your work password into a Wi-Fi page, so the box in the plant never got it."
- **m11.** Lorna's conditional write. A mapping's `setGlobal` is unconditional, and a `onceOnly` ring mapping can fire again around a reload (npc-manager.js:2019-2021). Use `actions: [{ "type": "set_global", "key": "ca20_call_pick", "value": "call_back", "condition": "globalVars.ca20_call_pick === ''" }]` (apply-actions.js:217-220 and :226-233; `=== ''` parses in global-condition.js). A dropped ring rolls back only `setGlobal` keys on a `ringWhile` drop (npc-manager.js:2453-2456), and Lorna has no `ringWhile`, so a decline keeps the pick.

## Lab safety, file by file (against PEN01_NOTES)

| Shared file | Lab identical? | Note |
|---|---|---|
| network_access.rb | Yes | LAB APs have no `revealOnGlobal` (`hidden_until_reveal?` :137-141 returns false) and no `wifiLinkItem`. The new check sits beside `object_reachable?` (:378). |
| hiding_spots.rb / capture_proofs.rb | Yes, if the key is added only when set | `normalise` (:97-111) and the slice (capture_proofs.rb:145) are the right places. `hide_device!` (:81) has the definition lookup at :86 for the retired refusal. Object-id spots resolve (hiding_spots.rb:51-58, :137-147). |
| network-links.js | Yes | `join(apId, key)` (:637) gains `data`. The view skip is at :671. |
| action-menu.js | Yes | The change is larger than the table says (M5). |
| workstation-state.js / lighting.js | Yes | `ownerOf` unchanged. The early return and anchor need care (m1, m2). |
| episode-model.js | Yes | `stepAwayBeats` (:97-131) accepts `after: brief` and the two distinct pickedKeys. |
| validate_network.rb / schema | Yes | Silent when fields are absent. Messages name paths only (M2 kept). |
| LAB scenario, its ink, its ops_unchanged entries, core_lab_physical_pentest.json, network_ops_unchanged_test.rb, test_access_* | Untouched | Stated in 9.1. Landing B re-records only ca20's own entries after landing A. Consistent with PEN01. |

PEN01 asked to see the plan again if E1 changed shape. E1 did change (`wifiLinkItem`, `wifiOpen`), and 9.1 says the plan goes to PEN01. Keep that step.

## Checks that passed

- Delayed mappings re-check the condition when they fire. `_scheduleDelayedMapping` checks at schedule time, then `_handleEventMapping` checks again at fire (npc-manager.js:938-975, :1557-1595). Conditions read live `globalVars`. A pending delay is a `setTimeout`, so a reload loses it, as 5.4 says. Recovery mappings 5 and 6 on `room_entered:cafe` are sound once M2 is fixed.
- `room_entered:<spawn>` fires after a reload. `currentPlayerRoom` starts '' (rooms.js:103), and the first `updatePlayerRoom` (game.js:2736) emits it (rooms.js:3244-3250). The start room's NPCs register first (game.js:2248). So mapping 18 clears `ca20_outside`, and the `game_loaded` fallback is not needed. The builder should still prove it in live run 8.
- hall_1x2gu is a loaded room type (game.js:119), used as a room in m01 (:1902, :1915). It is 10x6 tiles, as wide as room_qdc_break (10x10). It fits as a south porch.
- Ring config: `callbackWhen` is a ring key (phone-ring-config.js:11, :96-101). It is re-checked live (phone-ringer-dom.js:660-667) and recovered after a reload (npc-manager.js:3557-3567).
- `conversation_closed:<npc>` is emitted by person-chat (person-chat-minigame.js:2124). `item_picked_up:<type>` carries `itemId` (interactions.js:2181-2184). Timers resume from saved running time (scenario-timer-dispatcher.js:92-110).
- The habits validator does not read `workstation_owner_left` (validate_npc_habits.rb:388-405), so it adds no noise. Server `owned_workstations` skips ownerless stations (npc_habits.rb:183-190).
- M9 server change: `join_network!` reads only the AP object's own field. `networks.<id>.wifi` stays withheld (WITHHELD_SCENARIO_KEYS, network_access.rb:18). The client never reads `wifi.ssid` or the psk. The only addition to the client is the object `ssid`, by design, plus the network name (m4).
- Voiced lines: 14 + 7 + 5 + 8 + 4 = 38, matching the header. Every line is in ink or NPC bark fields, with no printed variables and no inline stage directions. Mapping bark references (Zainab 5, 12, 13, 14; Kofi 7; Graham 1 to 3; Agnieszka and Yusuf 1) match the table. The new mappings are appended after Zainab's six, and the plan runs check_mapping_index_drift.rb.
- Graham's role matches VOICE_CAST.md:80 (Brightwell's finance training lead), so R2 m19 no longer applies.
- Delta-only sync: about 27 fixed globals, at most two footholds, no link items, one plantedItems entry, and a five-beat recap written once. Nothing grows.
- The lesson text (2, 4.1 conceptPanel, chalkboard, Kofi 4, 5, 7, `cafe_wifi` options and montage) teaches only true advice: no work password into a Wi-Fi page, ask staff how theirs works, VPN or hotspot. No line says a VPN makes a fake page safe. No answer appears before the decision: the montage and its card text come after the café day. The chalkboard is the venue's own information, which is realistic.

## Rubric (projected for the plan as designed; 0 to 3; max 39; bar 26 with A1 and A2 at 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The box goes into a plant within the first two minutes. |
| F2 challenge | 2 | The goals are clear, but the capture waiting on the console (M1) and the empty-café path (M3) risk stalls. |
| F3 agency | 3 | The clone template, the Wi-Fi row, the laptop and the call all change what happens. |
| F4 living world | 2 | Kofi talks; Graham and the queue are mostly barks. |
| F5 pace | 2 | Two world beats plus the sort could pass 20 minutes; the 4-minute cap helps. |
| F6 reaction | 2 | Not observable before a playtest. |
| O1 attacker shown | 3 | The player scans, clones and picks the page. |
| O2 reasoning | 3 | The player says why the copy worked, then Zainab gives the attacker's reasoning. |
| O3 transfer | 2 | Kofi's "ours never asks for a password" is a cue the player can see. The call cue is weak until B1 is fixed. |
| O4 tone | 3 | Kind lines, no blame (Graham "meant nothing by it"). |
| A1 accurate | 2 | Reaches 3 once B1, M4, m9 and m10 are fixed. |
| A2 safe takeaway | 3 | Pattern level only; proportionate advice. |
| P1 practice | 3 | The habits are used by hand on day two, with consequences in the world (Graham's glance, the queue barks). |
| **Total** | **33/39** | Above the bar, but A1 is below 3 until the fixes land. |

## Owner questions

- Q1 (canned sign-in text): a fair question. Keep it.
- Q2 (barista) and Q3 (Lorna): fine as asked.
- Q4 (ASSETS lines one at a time): fine. Note m1 (laptop1 anchor), which needs no art.
- Q5 (porch): the recommendation stands. The derived state is sound (mapping 18 is checked above).
- Q6 (Mission row via BE0): right, under the DB-row rule.
- **New Q7: the copy's name.** Exact name, "BeanBarrow Guest" twice (the plan's choice: more accurate, and the lesson is behaviour, not reading names), or the approved "BeanBarrow Guest FREE" (matches ca20_DESIGN_R1.md:79 and the defend sort's "Haverbridge Lodge FREE")? Recommend the exact name, with the conceptPanel covering both.

## Assumptions in the plan

- "laptop1 has a screenAnchor": false (m1).
- "`room_entered:training_room` fires on the spawn": true (checked above).
- "the recovery walk ends with `npc_arrived`": false (M2).
- "`hall_1x2gu` works as a porch": true.
- "Sadachbia reuse is fine": agreed (only m10's `guard_m` uses it).
- "Graham is a stranger here": agreed.
- "Lab routes prove engine safety": no (M7).
- "One pending delay per handler is acceptable for the glance": agreed. That is how npc-manager.js:967 works.
