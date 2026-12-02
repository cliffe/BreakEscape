# ca16 Insider risk (Quayholt Insurance): build plan

Episode: scenarios/ca16_insider_risk (full) and scenarios/ca16_insider_risk_defend (twin). Branch feat/ca16-design-r1. Plan only. Line numbers are from main b10b2b50c. "Check at build" marks the few facts not yet read in code.

## 1. Goal and the owner's picks

Today the episode plays almost wholly in the kiosk, and the four people it is about exist only as card text. This build moves three beats into a walkable two-room office, puts the learner in the leaver's chair for one of them, and puts Ross, Craig and Samira in the room.

- p1 A: "Ross's desk as a step-away after the mistake, before the flip." Option text: "The learner plays the leaver, Ross, for a minute on his last afternoon… the favour that looks harmless from Ross's seat." The reply board ("Their seat") stays.
- p2 C: "A and B both": a printout forgotten on the printer to deal with, and Craig repeating his theory at the cooler.
- p3 A: "Ross and Craig as NPCs, Samira seen but not questioned."
- p4 B: "an open-plan second room, as ca15 does." Owner: "Scenarios that play out in multiple rooms will feel less boxed in."
- p5 A, owner note: remove every ", a fictional firm". That removal, and the "authorised exercise" and "red team" replacements, land on fix/ca-fictional-copy, not here. This build adds no such phrase, and no ca16 ink line contains one.
- p6 A: hold trailer r2; write r3 around the in-room shots once p1 to p3 are built (section 8).

How p1 and p3 fit together: the learner is Ross only for the desk step-away, wearing his sprite through the existing costume system. Ross is an NPC before and after: he greets the room at the start, walks next door to pack, and after the step-away comes back through with his sealed box on his way out.

## 2. Player experience, beat by beat

Stages stay brief, mistake, flip, play, defend, debrief. Three step-aways, one per stage (the engine keeps one beat per `after`, episode-model.js:97-130): W1 after mistake, W2 after play, W3 after defend (Niamh, unchanged).

1. **Start (training room).** About 20 s in, Ross walks in from the open plan, says a goodbye line to the room ("Last week, then. Twelve years, and it all fits in one box."), and walks back east (walkOut to open_plan). He is now a person the learner has seen. Anjali's welcome and the brief are unchanged apart from one sentence (section 3).
2. **Mistake (kiosk, unchanged).** Five unscored cards: Reuben's login, Craig's rumour, the outside offer, Ross's export, Samira.
3. **W1 "ross_desk" (open plan, about 2 min). The learner is Ross.** The step-away panel: "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk." On Look up the learner's avatar becomes Ross (set_costume), and the HUD task reads "Clear Ross's desk: stand by a box, then use an item from your bag." They walk east. On the desk: his mug, a photo, the USB stick with "my account notes", his pass, and his handover notes. Beside it: his box to take home, the handover folder for his manager, and the IT returns box. Each item's Examine text is Ross's own thinking, written to make the wrong choice feel reasonable ("Twelve years of contacts. Whoever takes over won't know who to ring. It's only notes."; "My pass. I'll need it to get out of the building, won't I?"). The learner picks each up and uses "Put in <label>" next to a receptacle. Meanwhile Craig, at the cooler, calls over: "Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it." Samira gets up from her desk with her phone ("Sorry, I need to take this."), goes to the stairwell door, waits there, then comes back to her desk. If the learner speaks to her, the only choice is "Ask how her week is going", and she says "Bit of a week. Thanks for asking." The beat ends when all five items are placed or after 150 s. Anything not placed counts as left on the desk. The costume comes off, the learner is returned to the kiosk spot, and Ross (the NPC) walks back through the training room with his sealed box and out ("That's me, then. Mind how you go.").
4. **Flip montage (kiosk).** The five card lines as now, then three room lines read from the W1 globals: the stick, the pass and the handover notes. For example, stick in the box: "The stick went home in Ross's box. Nobody meant harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe." Stick in IT returns: "IT wiped the stick and passed the notes to his successor. Nobody had to chase anything." Unplaced: "The stick sat on an empty desk for a month. Anyone walking past could have had it."
5. **Their seat (kiosk, unchanged).** The reply board.
6. **W2 "corner" (open plan, about 1.5 min).** Panel: "The office is busy. Have a look round before the next part." In the open plan, Craig and Sofia Marchetti (HR) meet at the cooler, and the learner overhears them. Craig: "Ross and Samira, both in with HR this week. Same new job, d'you reckon?" Sofia: "I can't talk about anyone's situation, Craig. You know that." Craig: "That's a yes, then." Sofia leaves. Craig turns to the learner ("She'd know, wouldn't she? What do you reckon?"), with an ask cue. Three choices: point him to the right person ("If you're worried about something, take it to your manager. Not the cooler."), join in, or change the subject. Ross's spare copy of the client list, printed twice for his handover meeting, lies on the copier tray. The learner can put it in the handover folder (best: his manager wanted it), in confidential waste (fine: it is a duplicate), or leave it. Left for 70 s, Sofia finds it: "Someone's left a client list on the copier. I'll put it with Ross's handover." No blame in her line. Samira walks past to her desk. The beat ends when Craig is answered and the printout is dealt with, or after 120 s.
7. **Defend (kiosk, unchanged).** The concern form, then the scored inbox.
8. **W3 Niamh (training room, unchanged).**
9. **Debrief.** The existing panels, plus conditional panels for Ross's desk, Craig and the printout. Anjali signs off as now.

Pace: about 20 minutes, up from 17 (owner question 1).

## 3. Changes by file

### scenarios/ca16_insider_risk/scenario.json.erb

**Rooms.** New `open_plan`: type `room_quayholt_open_plan`, door_sign "Open-Plan Office", `connections: { "west": "training_room" }`, day lighting copied from ca15's open plan, `chatBackground` added once ASSETS item 4 exists (none until then, as ca15). training_room gets `connections: { "east": "open_plan" }`. Doors are placed from connections, not from the map's doors layer (rooms.js:2068-2070; doors.js:243-251), and room_aw_quayholt's layout matches room_aw_tarrowby, which ca15 already connects east. The east door sits clear of the cooler at (8.2, 5.6). Check the `aw_quayholt_queue` emitter in the live walk.

**disguises** (new top-level block): `"ross": { "sprite": "ross_garside", "talk": "assets/characters/ross_garside_talk.png" }`. Placeholder sprite until ASSETS item 1 lands: `male_office_worker_v2`.

**NPCs.**
- `ross_garside` in **training_room** (so his mappings are always registered: NPCs register per room on load, npc-lazy-loader.js:80-105; the start room at game.js:2246-2248). Position by the east door, `behavior.initiallyHidden` false. storyPath ink/ross_garside.json; voice: a north-east England male voice, 50s, to cast in VOICE_CAST.md. Mappings, each appended in his own new list:
  - `game_loaded`, condition `!globalVars.ca16_ross_intro`, delayMs 20000, onceOnly: bark the start line, setGlobal ca16_ross_intro true, walkOut `{ "to": "open_plan" }` (he is hidden afterwards; visibility is saved, npc-manager.js:278, 377).
  - `global_variable_changed:pp_disguise`, condition `value === '' && globalVars.ca16_w1_done === true && !globalVars.ca16_ross_gone`, delayMs 2500, onceOnly: walkIn `{ from open_plan }` (check at build: walkIn's from-room option in npc-walk.js), then bark the goodbye line, setGlobal ca16_ross_gone true, then walkOut `{ "to": "offscreen" }` in a follow-on mapping on `npc_arrived:ross_garside` (condition `globalVars.ca16_ross_gone === true`). Never walkOut `true`: open_plan's only exit is the training room.
- `craig_pickering`, `samira_nawaz`, `sofia_marchetti` in **open_plan**, with needs (thirst; Samira and Sofia also work), `needsRooms: ["open_plan"]`, needsHome at their desks (Craig's by the cooler). Sofia reuses her existing key, voice (Despina) and HR adviser role; she never meets Delphine in this episode. Their mappings react only to things that happen while the learner is in the open plan (section 3, Mappings).
- `kit_darren_price` and `kit_niamh_doherty`: unchanged. Darren stays pinned to training_room.

**Objects in open_plan.** Five items, each `takeable`, `droppable`, with a `needsTag` the needs system ignores (`ca16_desk_item`) and `revealOnGlobal: "ca16_w1_on"`: `ca16_ross_mug` (office-misc-cup2), `ca16_ross_photo` (picture3), `ca16_ross_usb` (usb_storage_swivel), `ca16_ross_pass` (id_badge), `ca16_ross_notes` (notes1), each with Ross's thought as `observations`. Receptacles (new field, section 4): `ca16_ross_box` (m09_box_open1, label "Ross's box"), `ca16_handover_folder` (m09_folder1, label "the handover folder"), `ca16_it_returns` (drop_box1, label "the IT returns box"), `ca16_conf_waste` (hq_confidential_bin1, label "confidential waste"). `ca16_ross_box_sealed` (m09_box_taped1, revealOnGlobal ca16_w1_done) at the same spot. The printout `ca16_client_list` (notes1, name "Client list (spare copy)", takeable, droppable, `revealOnGlobal: "ca16_w2_on"`) on the map copier's tray. The cooler `ca16_op_cooler` (water_cooler1, thirst affordance, chatter topic `cooler`). Desks and PCs for Craig, Samira and Sofia; a closed stairwell door prop with exit_sign1.

**globals** (all fixed-size, declared, each written once or a few times; nothing grows): `pp_disguise: ""`, `ca16_ross_intro`, `ca16_ross_gone`, `ca16_w1_on`, `ca16_w1_done`, `ca16_ross_mug_to`, `ca16_ross_photo_to`, `ca16_ross_usb_to`, `ca16_ross_pass_to`, `ca16_ross_notes_to` (each "" / "box" / "folder" / "returns" / "waste"), `ca16_samira_asked`, `ca16_room_live`, `ca16_w2_on`, `ca16_w2_done`, `ca16_craig_choice` ("" / "route" / "join" / "change"), `ca16_list_to` ("" / "held" / "folder" / "waste" / "found" / "kept"), `heard_ca16_cooler_talk`. **"" means left, everywhere**: every montage line, panel and bark that talks about a left item tests `=== ''`, never "left".

**Mappings.** Every mapping that must fire while the learner may still be in the training room lives on `anjali_rao` and is appended after her existing eight (indices 0-7 unchanged):
- `episode_world_beat`, `data.beatId === 'ross_desk'`: setGlobal `ca16_w1_on` true and `ca16_room_live` true; actions `[{ set_costume: "ross" }]`.
- `episode_world_beat`, `data.beatId === 'corner'`: setGlobal `ca16_w2_on` true, `ca16_room_live` true.
- 20 drop mappings, `item_dropped:ca16_ross_<item>` with `data.into === '<receptacle>'` and `!globalVars.ca16_w1_done`: setGlobal `ca16_ross_<item>_to` to that receptacle's literal value (5 items × box, folder, returns, waste). setGlobal writes literals only (npc-manager.js:1810-1823), hence one mapping per pair.
- 5 mappings on `global_variable_changed:ca16_ross_<item>_to`, condition all five `!== ''`, onceOnly: setGlobal `ca16_w1_done` true.
- `global_variable_changed:ca16_w1_done`, value true, onceOnly: actions `clear_costume`, `remove_world_item` for each of the five items (conditions `_to === ''`), `remove_item` for each (same conditions: one still in the bag), `remove_world_item ca16_ross_box`; setGlobal `ca16_room_live` false.
- `item_dropped:ca16_client_list` with `data.into` folder or waste, condition `!globalVars.ca16_w2_done` (2 mappings): setGlobal `ca16_list_to`. `item_picked_up:ca16_client_list` (check at build: exact pickup event name in inventory.js), condition `ca16_list_to === ''`: set "held".
- `global_variable_changed:ca16_craig_choice` and `global_variable_changed:ca16_list_to` (2 mappings), condition both resolved (`craig_choice !== ''` and `list_to` not "" or "held"): setGlobal `ca16_w2_done` true.
- `global_variable_changed:ca16_w2_done`, value true, onceOnly: setGlobal `ca16_room_live` false; actions `remove_item ca16_client_list` with condition `ca16_list_to === 'held'`, then setGlobal `ca16_list_to: "kept"` under the same condition (a second mapping, since actions and setGlobal share one condition).
- `game_loaded`, delayMs 1500, condition `globalVars.pp_disguise === 'ross' && globalVars.ca16_w1_done === true`: actions `clear_costume` (reload after the beat ended but before the clear was saved). The reload re-dress itself is the engine's: game.js:1988-1993 calls `reapplyPersistedCostume()` from `pp_disguise`, so a reload mid-W1 brings the learner back as Ross.

On the open-plan NPCs (reactions in their own room, all state-gated so they still work when the room loads after the global changed; `room_entered:open_plan` fires after the room's NPCs register):
- craig_pickering: `room_entered:open_plan`, condition `ca16_w1_on && !ca16_w1_done`, onceOnly: bark the W1 line, whenPerceivable. `room_entered:open_plan`, condition `ca16_w2_on && !ca16_w2_done && !heard_ca16_cooler_talk` (no onceOnly, so a reload re-arms it): `needs: { set: { thirst: 5 } }`. `npc_exchange_heard:ca16_cooler_talk`, delayMs 14000, onceOnly: bark the turn line, targetKnot `ca16_turn`, askCue until `ca16_craig_choice`, askCueMs 45000, whenPerceivable (Niamh's pattern, erb:1145-1167). A fallback on `room_entered:open_plan` with delayMs 30000, condition `ca16_w2_on && !ca16_w2_done && !heard_ca16_cooler_talk && ca16_craig_choice === ''`: the same bark and ask cue without the exchange. A `game_loaded` re-ask for a reload mid-W2, as Niamh has.
- sofia_marchetti: `room_entered:open_plan` with the same W2 condition: `needs: { set: { thirst: 5 } }`. `global_variable_changed:ca16_list_to`, `value === 'found'`: bark the find line.
- samira_nawaz: `room_entered:open_plan`, condition `ca16_w1_on && !ca16_w1_done`, onceOnly: `needs: "suspend"`, patrolOverride to the stairwell door tile, bark "Sorry, I need to take this." `npc_arrived:samira_nawaz`, condition `data.owner !== 'needs' && ca16_w1_on`, delayMs 25000: `needs: "resume"` (walks home). Her ink sets `ca16_samira_asked`.
- The exchange: on craig_pickering (the lower id reads first): `exchanges: [{ with: "sofia_marchetti", knot: "ca16_cooler_talk", topic: "cooler", requireGlobal: { ca16_w2_on: true } }]`. The line the learner must not miss is first, spoken by Craig (NPC_NEEDS_SYSTEM.md, Exchanges).

**Chatter.** New pool `ca16_open_plan` on Craig, Samira and Sofia with `requireGlobal: { ca16_room_live: true }`. kit_quiet is true for the whole kiosk run (Anjali's mapping 1 sets it; mappings 5 and 6 clear it after the debrief), so the open-plan pool must not use it. kit_quayholt pools are unchanged.

**Timers** (appended after the five existing ones): `ca16_w1_t_done` (startOnGlobal ca16_w1_on, 150000, condition `!ca16_w1_done`: set ca16_w1_done true); `ca16_w2_t_list` (startOnGlobal ca16_w2_on, 70000, condition `ca16_list_to === ''`: set "found", actions remove_world_item ca16_client_list); `ca16_w2_t_craig` (startOnGlobal ca16_w2_on, 110000, condition `ca16_craig_choice === ''`: set "change", Craig having wandered off); `ca16_w2_t_done` (startOnGlobal ca16_w2_on, 120000, condition `!ca16_w2_done`: set ca16_w2_done true).

**awarenessEpisode.stepAways** (found_stick kept as is): `{ id: "ross_desk", after: "mistake", event: "episode_world_beat", doneGlobal: "ca16_w1_done", pickedKey: "rossDeskPicked", strings: "worldBeat", resumeOnDone: true, facilitated: false }` and `{ id: "corner", after: "play", event: "episode_world_beat", doneGlobal: "ca16_w2_done", pickedKey: "cornerPicked", strings: "worldBeatCorner", resumeOnDone: true, facilitated: false }`. "Carry on" writes the done global (episode-runner-minigame.js:629-650), so skipping a beat is safe: W1's done mapping clears any costume.

**Strings** (text, not voiced): `worldBeatHeading`, `worldBeat`, `worldBeatWaiting`, `worldBeatReadyWait` and the same four for `worldBeatCorner` (runner reads `${prefix}`, `${prefix}Heading`, `${prefix}Waiting`, episode-runner-minigame.js:603-611, 666); `flipMontageWorld` (section 4, E2): stick, pass, notes, each with box / folder / returns / waste / "" lines; conceptPanel additions with conditions: "Ross's desk" (on ca16_ross_usb_to and ca16_ross_pass_to), "At the cooler" (ca16_craig_choice), "The copy on the printer" (ca16_list_to). "Seen, said, true" stays and now names what the learner saw ("You saw her take a call by the stairwell door."). The brief's stage sentence (erb:5, 751) gains "with a couple of moments out in the office" (edited after the copy branch lands, section 9). `durationTargetMin` 20.

**Objectives.** A second aim `leaver_desk_aim` ("Out in the office"), tasks `clear_ross_desk`, `answer_craig`, `deal_with_printout`, unlocked by `ca16_w1_on` / `ca16_w2_on` mappings on Anjali (appended) and completed by the done globals, so the HUD says what to do in the room.

### Ink (scenarios/ca16_insider_risk/ink)
- New `ross_garside.ink`: a short hub for anyone who catches him before he leaves (greeting, "How's the last week going?" with his reply, exit). The intro and goodbye are mapping barks.
- New `craig_pickering.ink`: `ca16_cooler_talk` (the exchange, lines prefixed `Sofia:` for her line), `ca16_turn` (the three choices, each sets ca16_craig_choice and gets one Craig reply), ambient re-entry.
- New `samira_nawaz.ink`: one choice, "Ask how her week is going", sets ca16_samira_asked; re-entry line. No suspicion choice.
- New `sofia_marchetti_ca16.ink` (scenario-local; her pre/post ink is untouched): re-entry line only.
- Each follows README_ink_best_practices.md: exit options, no fall-through, `#delivery:` tags, no {var} in spoken lines. anjali_rao.ink unchanged.

### scenarios/ca16_insider_risk/mission.json
- "about 17 minutes" becomes "about 20 minutes", after fix/ca-fictional-copy lands (section 9).

### scenarios/ca16_insider_risk_defend
- No change (one room, brief, defend, debrief, Niamh), as ca15's twin. Owner question 3.

### Office kit
- office_kits/episodes.json: ca16_insider_risk is already `handAuthored: true`; generators never write a handAuthored row, so the new erb sections are safe. Add the open-plan note to its row.
- Appending to anjali_rao's eventMappings puts the key ledger out of step. Run `python3 planning_notes/phishing_and_social_engineering/awareness/apply_training_room.py --rebuild-ledger ca16_insider_risk` and commit `office_kits/ledger/ca16_insider_risk.json` (ca15 did the same in 27d2e8ae6). Check at build: the flag spelling in the script's argparse.

### Room build
- scripts/room_gen/build_aw_rooms.py: generalise build_open_plan(company) and add the `quayholt_open_plan` target (room_lw_accounts layout, Quayholt shell, aw_logo_quayholt1, binder shelves, filing cabinet, notice board, blinds, plants, the closed stairwell door with exit_sign1). The map keeps its own copier (no scenario copier on top). room_lw_accounts.json itself is not touched (lab_physical_pentest uses it). `--check` must still report Tarrowby's open plan unchanged.
- public/break_escape/js/core/game.js: load the new tilemap and image next to the Tarrowby open plan's two lines.
- test/js/desk-footprints.test.mjs: add `room_quayholt_open_plan.json` to the allowed set with the same comment ca15's entry has.
- Lighting: mission-room-lighting skill, day office, ca15's open-plan config.

## 4. Engine work

Two small additions. The costume swap needs none.

### Costume (existing, no code)
`disguises` + `set_costume` / `clear_costume` (apply-actions.js:433-441, 528-531; systems/costume-actions.js) swap the learner's avatar and record `pp_disguise`; game.js:1988-1993 re-dresses after a reload; `removeCostume` restores the chosen avatar (utils/player-costume.js). ca16 has no wearables, so `pp_disguise` stays writable by sync (game.rb merge_global_variables!). The npc look-alike swap (npc-lazy-loader.js:83) compares NPCs with the chosen avatar, not the costume, and Ross the NPC is hidden for the whole of W1 anyway. Proof is in the focused scenario and the live run (section 10).

### E1. Receptacles: "Put in <label>"
- Problem: a dropped item lands at the player's feet; nothing knows which box it went into.
- API: object field `receptacle: { label: string, radius?: 1.25 (tiles), accepts?: [needsTag] }`. `pickReceptacle(roomObjects, point, tag)` returns the nearest visible, active receptacle in the player's room within its radius that accepts the tag (no `accepts` = any), or null.
- Menu (inventory-menu.js): for a droppable item, when a receptacle is in range the drop entry reads "Put in <label>" (id `put`), and "Drop here" stays as a second entry; out of range, only "Drop here" as today. A drop near a receptacle therefore never lands on the floor by accident. The label is plain text (textContent).
- Drop (item-drop.js): "Put in" removes the item from the server inventory through `window.sendInventoryRemove` (apply-actions.js:40-74; it retries) with no `usedOn`, places no world object, registers no needs magnet, plays the drop sound, toasts "Put in <label>." and emits `item_dropped:<itemId>` `{ itemId, tag, roomId, into: <receptacleId>, x, y }`. No server change: placement is unscored, best effort under the cheat policy.
- Where: new `public/break_escape/js/systems/receptacle-drop.js` (pure, no imports, like table-drop.js), imported statically by item-drop.js and inventory-menu.js. Harness copy list: add `'systems/receptacle-drop.js'` to test/js/helpers/lock-step-real-stack.mjs:29 (the one list that copies item-drop.js). test/js/fixtures/inventory-menu-url.mjs is a disk URL with no list and needs nothing.
- Schema and validator: `receptacle` object property in scripts/scenario-schema.json; the validator accepts `data.into` in item_dropped conditions.
- Tests: `test/js/receptacle-drop.test.mjs` (nearest wins, radius edge, accepts filter, other room ignored, hidden or removed receptacle ignored); inventory-menu.test.mjs (label follows range: "Put in Ross's box" in range, "Drop here" only out of range; both entries in range); item-drop.test.mjs (a put emits `into`, saves no room object, registers no magnet, calls sendInventoryRemove once). lab_physical_pentest: its four droppable items behave as today with no receptacle near, and test/fixtures/files/ops_unchanged/core_lab_physical_pentest.json stays byte-identical. Neither the scenario, its ink nor the fixture is edited.
- Focused scenario `scenarios/test_receptacle_drop`: one room, two receptacles (one with `accepts`), three droppable items, a mapping bark per `into`, a mini-episode with a world beat after mistake and a montage (for E2), and a `disguises` costume set on the beat and cleared on done (for the costume proof).

### E2. Montage lines from world beats
- API: `strings.flipMontageWorld: [{ id, situation, options: [{ id, safe, condition, line }] }]`. `montageProps(episode, choices, { globals, evaluate })` appends one beat per entry after the card beats, showing the first option whose condition holds; none holds, the entry is skipped; a malformed condition fails closed. Rendered like a card beat.
- Where: episode-model.js takes the evaluator as an argument, so it gains no import and no copy list changes. The runner passes `globals` and `evaluateActionCondition` (utils/global-condition.js, which it can import; check at build whether the runner is in any copy list that lacks global-condition.js, and add it there if so).
- Tests: node tests for montageProps with and without globals, a malformed condition, "" treated as its own option, order (cards first). Live: the ca16 montage shows the three lines that match the drops.

## 5. Voiced lines

New: 23. Changed: 0 (Anjali, Darren and Niamh unchanged). Kiosk strings, Examine text, panels and the montage are text, not voiced. Each new line goes through npc-dialog-review before voicing. No {var}, no stage directions.

- Ross Garside (5): start bark "Last week, then. Twelve years, and it all fits in one box."; goodbye bark "That's me, then. Mind how you go."; ink greeting, his reply on the last week, exit line.
- Craig Pickering (10): W1 bark "Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it."; exchange 2 ("Ross and Samira, both in with HR this week. Same new job, d'you reckon?", "That's a yes, then."); turn bark "She'd know, wouldn't she? What do you reckon?"; three replies (route: "Fair enough. Wasn't going to say anything anyway."; join; change); re-entry 1; pool 2.
- Sofia Marchetti (4): exchange "I can't talk about anyone's situation, Craig. You know that."; find bark "Someone's left a client list on the copier. I'll put it with Ross's handover."; re-entry 1; pool 1.
- Samira Nawaz (4): "Sorry, I need to take this."; "Bit of a week. Thanks for asking."; re-entry 1; pool 1.
- Every pool line is heard: the pools are gated on `ca16_room_live`, which is true for the whole of W1 and W2.
- New voices: Ross, Craig and Samira need VOICE_CAST.md entries (to AC0); Sofia keeps Despina.

## 6. Art

New, each needing its own yes (ASSETS.md): ross_garside, craig_pickering, samira_nawaz (pixellab-character-pipeline: walk atlas stock six plus seated, headshot, four talk inits, talk plus visemes --from-talk), and the 400x400 open-plan chat background. The room map is scripted from existing tiles. No tray art: the handover folder is m09_folder1. Custom poses are held (owner question 4). Branch placeholders until the yes: male_office_worker_v2 (Ross and his costume), male_nerd_v2 (Craig), a generic female atlas other than the learner's for Samira; placeholders never ship.

## 7. Scoring and rubric

- The scored set is unchanged: the defend inbox. Room choices are unscored and show their outcomes in the world (Craig's reply, Sofia's find, the sealed box), the montage (E2) and the debrief panels.
- Rubric (13 items on 39, bar 26): F3 agency rises (W1 and W2 choices change the montage, barks, Sofia's find and the debrief). F4 living world rises once the three sprites land (Ross, Craig and Samira are people you see; "Seen, said, true" lands on something seen); with placeholders, count it one step lower. O1 attacker or insider shown rises: the learner sits in the insider's chair and the wrong choice is written to feel reasonable. O2 keeps its score, with Ross's reasoning in his own words. P1 practise in the world rises: data handling and the rumour habit are practised in new room situations, after the cards taught the route. F1 hook rises a little (Ross's walk-through in the first minute). F5 pace is at risk at about 20 minutes. A blind playtest scores it.

## 8. Trailer impact (r2 held; r3 after the build)

Stale in r2: beats 6 and 7 (kiosk export card and its "a week later" page, v24, v31) and beat 13 (the inbox, v29). Beat 3's definition card (v20, v21) gains a room shot behind it.
New takes for r3:
1. The learner as Ross at his desk, lifting the USB stick; the "Put in" menu over the IT returns box.
2. Ross's box: the stick going in, then the sealed box on the desk.
3. Open-plan wide: Samira on the phone heading for the stairwell door, Craig at the cooler (behind v20/v21).
4. The copier: the learner lifting the spare client list and putting it in the handover folder (replaces beat 13).
5. Craig and Sofia at the cooler, then Craig turning to the learner.
6. A montage page with a room line (the stick in a drawer), replacing beat 7's card page.
Kept: beats 1 and 14 (Niamh). About 3 new VO lines; v24, v29 and v31 reworded. Then a new review round (sell, timing, delta).

## 9. Risks, owner questions, merge and build order

Risks: two world beats plus the post-defend beat in one episode (no episode has run two yet); the costume across a reload mid-beat; the exchange depends on two NPCs meeting at the cooler (fallback ask after 30 s); walkIn from a connected room (check at build); pace.

Owner questions:
1. Pace: allow about 20 minutes, or cut the kiosk Samira card (she is now seen in the room) to land near 18.5?
2. Printer beat placement: it sits after "Their seat", before the concern form, because a step-away cannot sit inside the defend stage. Accept, or ask for an engine split point after the concern form (not planned)?
3. The defend twin: keep one room, or add the open plan with the cast as ambient only?
4. Held poses: phone, drink and use poses for Ross, Craig and Samira. Stock, or on hold?
5. Art: each of ASSETS.md items 1 to 4 needs its own yes.

Merge order: fix/ca-fictional-copy edits the ca16 briefs (erb:5, 451-453 scopeNote, 751) and mission.json's description. Let it land first; then merge main into this branch, resolve, and make this build's edits to those lines (durationTargetMin, the brief's stage sentence, "about 20 minutes") on top. Run the ca16 routes after the merge.

Build order (each slice leaves the game working; commit each):
1. Room: build_aw_rooms.py target, game.js loads, desk-footprints allowed list, open_plan and connections in the erb, dressing. Validator, render, a live walk.
2. E1 receptacles: module, menu, drop, schema, tests, harness copy list, test_receptacle_drop, live proof.
3. E2 montage: code, tests, test scenario montage, live proof.
4. W1 with placeholder sprites: disguises, Ross in the training room, items, receptacles, Anjali mappings, timers, stepAway, Craig's and Samira's W1 reactions, strings. Ledger rebuild. Ink routes, live proof including a reload mid-beat.
5. W2: exchange, Craig's turn, printout, Sofia's find, mappings, timers, stepAway, debrief panels, objectives. Live proof including a reload mid-W2.
6. npc-dialog-review on all new lines; fixes.
7. Art after each yes; swap sprite keys; lighting; then the chat background.
8. Voicing (approved), word-cap check.
9. Playtests: scripted (Haiku) plus one blind (Sonnet) with the CA rubric; then trailer r3.

## 10. Verification

- Validator on ca16_insider_risk and test_receptacle_drop (`--skip-ink --no-graph` during slices; full run at the end): zero errors.
- Ink: compile the four new ink files; dialoguelint on scenarios/ca16_insider_risk/; every ca16 route in scripts/ink_runtime_check (maxRun 9), adding routes for Ross, Craig, Samira and Sofia; reopencheck; tagdiff against main.
- Mappings: `tools/check_mapping_index_drift.rb main` (Anjali's eight existing entries keep their indices; all new ones are last or on new NPCs). Timers appended.
- JS: the new and touched tests, then `bin/test-js` (MERGE_BATCH=1), including desk-footprints.test.mjs, social-awareness-office-kit.test.mjs, the ops_unchanged fixture check and the episode-runner suites.
- Rails: no Rails change; run the scenario-loading tests that cover ca16 and bin/rubocop on any Ruby touched.
- Live proof: a keyless server from this worktree on a port in 3400-3499, fresh games via new-game.rb only (no new Mission rows; no DB setup commands; no game-row edits). Seen and screenshotted, viewed by the orchestrator:
  a. Ross's start bark and walk east; the walk into open_plan and back.
  b. W1 started while the learner is still in the training room (open_plan not loaded): the items appear on entry. The learner wears Ross's sprite; "Put in <label>" shows only in range; each item into a different receptacle across runs; Craig's bark; Samira's walk to the stairwell door and back, and her one choice.
  c. Reload mid-W1: the learner is still Ross, placed items stay placed. Reload after W1 ends: the learner's own avatar. Skip W1 with Carry on: no costume, no stray items.
  d. W1 end: costume off, back at the kiosk, the sealed box, Ross walking through and out.
  e. The montage's three room lines match the drops, including an unplaced item.
  f. W2: the exchange plays in earshot; Craig's ask cue; each of the three choices across runs; the printout into the folder, into the waste, held, and left (Sofia's find); a reload mid-W2.
  g. W3 Niamh unchanged; debrief panels follow the globals; the twin unchanged.
- train-check.sh before the hash.
