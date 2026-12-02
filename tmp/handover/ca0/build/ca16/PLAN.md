# ca16 Insider risk (Quayholt Insurance): build plan

Episode: scenarios/ca16_insider_risk (full) and scenarios/ca16_insider_risk_defend (twin). Branch feat/ca16-design-r1, worktree .claude/worktrees/b-ca16-r2. Plan only. Line numbers are from main b10b2b50c.

## 1. Goal and the owner's picks

Today the episode plays almost wholly in the kiosk, and the four people it is about exist only as card text. This build adds a walkable open-plan office next door, puts the learner in the leaver's chair for one beat, and puts Ross, Craig and Samira in the room.

- p1 A: Ross's desk as a step-away after the mistake stage, before the flip. The learner plays Ross, wearing his sprite through the existing costume system. The reply board ("Their seat") stays.
- p2 C: a printout forgotten on the copier to deal with, and Craig repeating his theory at the cooler.
- p3 A: Ross and Craig as NPCs; Samira seen but not questioned.
- p4 B: an open-plan second room, as ca15 has.
- p5 A: the scope phrase that calls the firm fictional goes everywhere. That removal, and the replacements for the other two phrases the copy branch covers, land on fix/ca-fictional-copy (it already edits ca16 erb:5, the scopeNote, erb:751 and mission.json:3). This build adds none of those phrases anywhere, in copy, strings or panels.
- p6 A: trailer r2 stays held; r3 is written around the in-room shots once the build is done (section 9).

## 2. Player experience, beat by beat

Stages stay brief, mistake, flip, play, defend, debrief. Three step-aways, one per `after`: W1 after mistake, W2 after play, W3 after defend (Niamh's found_stick, unchanged).

1. **Start (training room).** About 20 s in, if the learner is not yet at the kiosk, Ross stands by the east door and says "Last week, then. Twelve years, and it all fits in one box.", then walks out east. If the learner opens the kiosk first, he walks out at once, without a word, behind the kiosk.
2. **Mistake (kiosk, unchanged).** Five unscored cards: Reuben's login, Craig's rumour, the outside offer, Ross's export, Samira.
3. **W1 "ross_desk" (open plan, about 2 min). The learner is Ross.** Panel: "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk." On Look up the learner's avatar becomes Ross and the HUD shows "Out in the office: clear Ross's desk". They walk east. On Ross's desk: his mug, a photo, a USB stick of account notes, his pass and his handover notes. Beside it: his open box, the handover folder for his manager, the "IT and security returns" box and a confidential waste bin. Each item's Examine text is Ross's own thinking, written so the wrong choice feels reasonable. The learner picks an item up and, from the bag, uses "Put in <label>"; every receptacle within reach is offered, nearest first. A mug or photo put in the returns box or the waste gets a one-line hint ("That was Ross's own. It could have gone home with him."). Craig calls over from the cooler: "Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it." Samira gets up with her phone ("Sorry, I need to take this."), walks to the stairwell door, waits, then goes back to her desk. Speaking to her: "Hi.", one choice, "Ask how her week is going", and "Bit of a week. Thanks for asking.", and a "Leave her to it." exit.
   The beat ends when all five items are placed, or after 150 s of game time. Then the costume comes off where the learner stands, the open box is swapped for a sealed one, and Ross himself walks in from the training room to his desk, picks up the sealed box, says "That's me, then. Mind how you go.", and walks out west. When he has gone, the runner's 4 s grace returns the learner to the kiosk. If the learner was in the training room at that moment, the goodbye is skipped and the runner takes over at once. Two stall guards end the beat if a walk hangs (section 3, Anjali 52 and 53).
4. **Flip montage (kiosk).** The five card lines as now, then, only if the learner walked into the open plan during W1, three room lines for the stick, the pass and the handover notes, chosen by where each went (including "still in his bag").
5. **Their seat (kiosk, unchanged).**
6. **W2 "corner" (open plan, about 1.5 min).** Panel: "Back to Friday afternoon. The office is busy. Have a look round before the next part." Craig and Sofia Marchetti (HR) meet at the cooler, and the learner overhears them (four lines, section 6). Craig then turns to the learner: "She'd know, wouldn't she? What do you reckon?", with an ask cue. Three choices: point him to the right person, join in, or change the subject. If the exchange has not been heard 30 s after the learner walks in, Craig asks a version that stands on its own. Clicking Craig while his question is open goes straight to it. On the copier tray lies Ross's spare client list, printed twice for his handover meeting. The learner can put it in the handover folder (best: his manager wanted it), in confidential waste (fine: a duplicate), or leave it. Left untouched on the copier for 90 s, Sofia walks to the copier, finds it and says "Someone's left a client list on the copier. I'll put it with Ross's handover." No blame in her line. The beat ends when Craig is answered and the printout is dealt with, or after 120 s.
7. **Defend (kiosk, unchanged).** The concern form, then the scored inbox.
8. **W3 Niamh (training room, unchanged).**
9. **Debrief.** The existing panels, plus conditional panels for Ross's desk, Craig and the printout, each shown only to a learner who walked into the open plan during that beat, and each claiming only what that learner did. Anjali signs off as now.

Pace: about 20 minutes, up from 17 (owner question 1).

## 3. Scenario changes: scenarios/ca16_insider_risk/scenario.json.erb

### Rooms
- New `open_plan`: type `room_quayholt_open_plan`, door_sign "Open-Plan Office", `connections: { "west": "training_room" }`, day lighting copied from ca15's open plan (erb:1524-1535), no `chatBackground` until ASSETS item 4 exists. training_room gains `connections: { "east": "open_plan" }` (ca15 erb:856 is the model). The door is placed from connections (rooms.js:2068-2070, doors.js:243-251). Check that the east door sits clear of the training room's cooler at (8.2, 5.6) and of the `aw_quayholt_queue` emitter in the first live walk.

### disguises (new top-level block)
`"ross": { "sprite": "ross_garside", "talk": "assets/characters/ross_garside_talk.png" }`. Branch placeholders until ASSETS item 1 lands: sprite `male_office_worker_v2`, talk `assets/characters/male_office_worker_talk.png` (it exists). Both placeholder atlases (male_office_worker_v2, male_nerd_v2) are player-choosable avatars (player_preference.rb:15-26): a tester on either sees the look-alike swap move an NPC (npc-lazy-loader.js:83) and the costume look like their own avatar. Fine for branch proofs; live proofs use a different avatar via BE_SPRITE, and placeholders never ship.

### NPCs
walkIn always targets the home room (npc-walk.js:617) and walkOut always ends with hideAndHome (npc-walk.js:652-666), and NPCs register only when their room loads (npc-lazy-loader.js:80-105). One record cannot be seen in both rooms, so Ross has two, one per room, both with displayName "Ross Garside", the same sprite, the same storyPath and an identical `voice` block. TTS keys on text and voice, not npc id (tts_service.rb:149-157), so the two share every clip. His ink is unprefixed, as m05's patricia_morgan and patricia_phone are: speaker scans pick the first record with a matching displayName (npc-needs-chatter.js:47-57; npc-manager.js:237-253 prefers the conversation's own NPC), so a "Ross Garside:" prefix could voice through the wrong record.
- `ross_garside_intro` in **training_room**, visible by the east door at start. Carries only the intro (always registered, as the start room).
- `ross_garside` in **open_plan**, home at his desk, `behavior.initiallyHidden: true`. Seen only in the goodbye. Hidden through all of W1 and everything after it, so there are never two Rosses and never a Ross after he has left (PEN01 note 4).
- Both: storyPath `scenarios/ca16_insider_risk/ink/ross_garside.json`; voice to cast in VOICE_CAST.md (50s, white, north-east England; AC0 picks the Gemini voice), copied byte for byte into both records.
- `craig_pickering` (displayName "Craig Pickering"), `samira_nawaz` ("Samira Nawaz"), `sofia_marchetti` ("Sofia Marchetti") in **open_plan**, with needs (thirst; Samira and Sofia also work), `needsRooms: ["open_plan"]`, needsHome at their desks (Craig's by the cooler). Sofia reuses her key, voice (Despina) and HR role; she never meets Delphine in this episode. Craig needs a voice different from Darren's Orus (both are Bristol in BRAND_SET.md:360 and VOICE_CAST.md:101); owner question 7.
- `kit_darren_price`, `kit_niamh_doherty`: unchanged.

Speaker prefixes: every prefixed line in every ink file and exchange names its NPC by exact id or exact displayName, case-insensitive (npc-needs-chatter.js:47-57): "Craig Pickering:", "Sofia Marchetti:", "Samira Nawaz:". Ross's lines carry no prefix. No voiced line contains ": " in its spoken text, so no line can be misread as a prefix.

### Objects in open_plan
- Five desk items, each with its own `type` equal to its id and a `sprite` for the art (rooms.js:622 reads `sprite` first), so the pickup event is `item_picked_up:<id>` (inventory.js:1094). Each `takeable`, `droppable`, `needsTag: "ca16_desk_item"` (no needs affordance uses it), `revealOnGlobal: "ca16_desk_show"`, Ross's thought as `observations`:
  - `ca16_ross_mug` (sprite office-misc-cup2), "Ross's mug": "My mug. Twelve years of tea out of this."
  - `ca16_ross_photo` (picture3), "Photo": "The kids at Whitley Bay. That's coming home."
  - `ca16_ross_usb` (usb_storage_swivel), "USB stick (account notes)": "Twelve years of contacts. Whoever takes over won't know who to ring. It's only notes."
  - `ca16_ross_pass` (id_badge), "Ross's pass": "My pass. I'll need it to get out of the building, won't I?"
  - `ca16_ross_notes` (notes1), "Handover notes": "Handover notes. Half of this is in my head anyway."
- Receptacles (new `receptacle` field, section 4 E1):
  - `ca16_ross_box` (m09_box_open1), `revealOnGlobal: "ca16_desk_show"`, `receptacle: { label: "Ross's box", accepts: ["ca16_desk_item"] }`.
  - `ca16_handover_folder` (m09_folder1), always shown, `receptacle: { label: "the handover folder", accepts: ["ca16_desk_item", "ca16_printout"] }`.
  - `ca16_it_returns` (drop_box1), always shown, `receptacle: { label: "IT and security returns", accepts: ["ca16_desk_item"] }`.
  - `ca16_conf_waste` (hq_confidential_bin1), always shown, `receptacle: { label: "confidential waste", accepts: ["ca16_desk_item", "ca16_printout"] }`.
- `ca16_ross_box_sealed` (m09_box_taped1), same spot as the open box, `revealOnGlobal: "ca16_box_sealed_show"`, not takeable.
- The printout: `ca16_client_list`, `type: "ca16_client_list"`, `sprite: "notes1"`, name "Client list (spare copy)", takeable, droppable, `needsTag: "ca16_printout"`, `revealOnGlobal: "ca16_list_show"`, on the map copier's tray.
- `ca16_op_cooler` (water_cooler1), thirst affordance, chatter topic `cooler`. Desks and PCs for Craig, Samira and Sofia; a closed stairwell door prop with exit_sign1.
- Revealing is one-way while a room is loaded (rooms.js:3084-3125): a reveal global set back to false only stops the object showing on a later load. Live removal is `remove_world_item`, and it works only in a room the learner has unlocked: before that the client skips the missing sprite and the server answers 403 "Room not accessible" (games_controller.rb:1106-1108, game.rb:157-159), and the post is ignored. So every object that must not outlive its beat has its own reveal global, set false when the beat ends: `ca16_desk_show`, `ca16_box_sealed_show`, `ca16_list_show`.

### Globals (all scalar, declared, each written a few times; nothing grows)
`pp_disguise: ""`; booleans `ca16_ross_intro`, `ca16_ross_leaving`, `ca16_in_op`, `ca16_desk_show`, `ca16_box_sealed_show`, `ca16_list_show`, `ca16_list_moved`, `ca16_w1_on`, `ca16_w1_live`, `ca16_w1_seen`, `ca16_w1_placed`, `ca16_w1_cleared`, `ca16_w1_done`, `ca16_ross_out`, `ca16_saw_samira_call`, `ca16_samira_asked`, `ca16_craig_asked`, `ca16_room_live`, `ca16_w2_on`, `ca16_w2_live`, `ca16_w2_seen`, `ca16_w2_done`, `ca16_list_sofia`, `heard_ca16_cooler_talk`; strings `ca16_ross_mug_to`, `ca16_ross_photo_to`, `ca16_ross_usb_to`, `ca16_ross_pass_to`, `ca16_ross_notes_to` ("" / "held" / "box" / "folder" / "returns" / "waste"), `ca16_craig_choice` ("" / "route" / "join" / "change" / "gone"), `ca16_list_to` ("" / "held" / "folder" / "waste" / "found" / "kept" / "left").
- "" means still where it started, or dropped on the floor in either room; "held" means in the bag. Every montage line, panel and bark tests one exact value.
- `_on`: the beat was started with Look up; never reset. `_live`: the learner can act in the beat (`ca16_w1_live` from Look up to placed or done, `ca16_w2_live` from Look up to W2 done); every in-room reaction is gated on it. `_seen`: the learner walked into the open plan while the beat was live; every montage line and debrief panel about a beat is gated on its `_seen`, so nothing is claimed about a room the learner never entered (owner question 8). `ca16_w1_placed`: the desk part is over (five placed or the cap). `ca16_w1_cleared`: all five were placed by the learner. `ca16_ross_out`: Ross's walk-out has actually started. `ca16_craig_asked`: Craig has put his question once (turn or fallback), so the other of the two first asks stays silent.
- `heard_ca16_cooler_talk` is set by the engine when the exchange plays (NPC_NEEDS_SYSTEM.md:741-746); nothing in the exchange's ink sets it.

### Mappings
All new mappings go last. Anjali's existing eight (indices 0-7) keep their indices; new NPCs have their own lists. Mapping conditions are `&&` only (safeEvaluateCondition, npc-manager.js:25-136; validate_scenario.rb:7186-7196 rejects `||`); `||` is allowed only in action, conceptPanel and montage conditions (global-condition.js). So every "or" below is its own mapping. setGlobal writes literals only (npc-manager.js:1810-1823), hence one mapping per value. Delayed mappings re-check their condition when they fire and wait while a minigame is open (npc-manager.js:939-975). `whenPerceivable` is read only inside that delayed `fire` (npc-manager.js:866-870, 967-970): on a mapping with no `delayMs` it does nothing. So every mapping here that carries `whenPerceivable` also carries a `delayMs`; it then holds the whole mapping (walk, bark and setGlobal together) until the NPC is in the learner's room or on camera with no minigame open (ask-cue.js askPerceivable), retrying, and re-checks the condition when it finally runs. Action shapes are apply-actions.js's: `{ "type": "set_costume", "costume": "ross" }`, `{ "type": "clear_costume" }`, `{ "type": "remove_world_item", "item": "<id>", "roomId": "open_plan" }`, `{ "type": "remove_item", "item": "<id>" }`, `{ "type": "hint", "message": "<text>" }`; in a list, remove_world_item goes before remove_item (apply-actions.js:474). Action `condition`s use the strict grammar (global-condition.js:72-127: no parentheses, quoted literals). `<item>` below is one of mug, photo, usb, pass, notes, always in that order.

**On anjali_rao, appended from index 8 in this order (72 new, 8-79):**

| # | Event | Condition | Effect |
|---|---|---|---|
| 8 | `episode_world_beat` | `data.beatId === 'ross_desk'`, onceOnly | set `ca16_w1_on`, `ca16_w1_live`, `ca16_room_live`, `ca16_desk_show` true; actions set_costume ross; unlockAim `leaver_desk_aim`, unlockTask `clear_ross_desk` |
| 9 | `episode_world_beat` | `data.beatId === 'corner'`, onceOnly | set `ca16_w2_on`, `ca16_w2_live`, `ca16_room_live`, `ca16_list_show` true; unlockAim `leaver_desk_aim`, unlockTask `answer_craig`, `deal_with_printout` |
| 10 | `room_entered:open_plan` | none (repeats) | set `ca16_in_op` true |
| 11 | `room_entered:training_room` | none (repeats) | set `ca16_in_op` false |
| 12 | `room_entered:open_plan` | `globalVars.ca16_w1_live === true && !globalVars.ca16_w1_seen` | set `ca16_w1_seen` true |
| 13 | `room_entered:open_plan` | `globalVars.ca16_w2_live === true && !globalVars.ca16_w2_seen` | set `ca16_w2_seen` true |
| 14-18 | `item_picked_up:ca16_ross_<item>` ×5 | `data.itemId === 'ca16_ross_<item>' && globalVars.ca16_ross_<item>_to === '' && !globalVars.ca16_w1_placed` | set `ca16_ross_<item>_to` "held" |
| 19-23 | `item_dropped:ca16_ross_<item>` ×5 | `!data.into && globalVars.ca16_ross_<item>_to === 'held' && !globalVars.ca16_w1_placed` | set `ca16_ross_<item>_to` "" (dropped on the floor) |
| 24-43 | `item_dropped:ca16_ross_<item>` ×20 (item-major: mug box, folder, returns, waste; then photo; ...) | `data.into === '<receptacle id>' && !globalVars.ca16_w1_placed` | set `ca16_ross_<item>_to` "box", "folder", "returns" or "waste". The four mug/photo × returns/waste mappings (26, 27, 30, 31) also run the hint "That was Ross's own. It could have gone home with him." |
| 44-48 | `global_variable_changed:ca16_ross_<item>_to` ×5 | for each of the five `_to`: `!== ''` and `!== 'held'` (ten terms), and `!globalVars.ca16_w1_placed`, onceOnly | set `ca16_w1_cleared` true, then `ca16_w1_placed` true, in that key order (setGlobal writes and emits per key in order, so everything on `placed` already sees `cleared`) |
| 49 | `global_variable_changed:ca16_w1_placed` | `value === true && !globalVars.ca16_w1_done`, onceOnly | set `ca16_w1_live` false; actions clear_costume, remove_world_item `ca16_ross_box`, then remove_item for each desk item with action condition `globalVars.ca16_ross_<item>_to === 'held'` |
| 50 | same | `value === true && !globalVars.ca16_w1_done`, delayMs 300, onceOnly | set `ca16_box_sealed_show` true (after the open box has gone) |
| 51 | same | `value === true && !globalVars.ca16_in_op`, onceOnly | set `ca16_w1_done` true (the learner is in the training room: no goodbye) |
| 52 | same | `value === true && !globalVars.ca16_ross_leaving && !globalVars.ca16_w1_done`, delayMs 25000, onceOnly | set `ca16_w1_done` true (stall guard 1: Ross never reached his desk) |
| 53 | `global_variable_changed:ca16_ross_out` | `value === true && !globalVars.ca16_w1_done`, delayMs 26000, onceOnly | set `ca16_w1_done` true (stall guard 2: Ross never got out; counts from the moment his walk-out starts, so a chat held open delays the walk-out and the guard together) |
| 54 | `global_variable_changed:ca16_w1_done` | `value === true`, onceOnly | set `ca16_w1_live`, `ca16_room_live`, `ca16_desk_show`, `ca16_box_sealed_show` false; actions clear_costume, remove_world_item for each desk item with condition `_to === ''`, once with `roomId: "open_plan"` and once with `roomId: "training_room"` (an item carried next door and dropped there; the client skips a missing sprite, and the training room is always unlocked), remove_world_item `ca16_ross_box` and `ca16_ross_box_sealed`, remove_item for each desk item with condition `_to === 'held'` (covers Carry on in the middle of the beat) |
| 55 | same | `value === true && globalVars.ca16_w1_on === true && globalVars.ca16_w1_cleared === true`, onceOnly | completeTask `clear_ross_desk` |
| 56 | same | `value === true && globalVars.ca16_w1_on === true && !globalVars.ca16_w1_cleared && globalVars.ca16_ross_leaving === true`, onceOnly | completeTask `clear_ross_desk` (the goodbye ran) |
| 57 | same | `value === true && globalVars.ca16_w1_on === true && !globalVars.ca16_w1_cleared && !globalVars.ca16_ross_leaving`, onceOnly | skipTask `clear_ross_desk` |
| 58 | `game_loaded` | `globalVars.ca16_w1_placed === true`, delayMs 4000 | actions clear_costume (backstop) |
| 59 | `game_loaded` | `globalVars.ca16_w1_done === true`, delayMs 4000 | actions clear_costume (backstop) |
| 60 | `game_loaded` | `globalVars.ca16_w1_placed === true && !globalVars.ca16_w1_done`, delayMs 4000 | set `ca16_w1_done` true (a reload during the goodbye skips the rest of it) |
| 61 | `item_picked_up:ca16_client_list` | `data.itemId === 'ca16_client_list' && globalVars.ca16_list_to === '' && !globalVars.ca16_w2_done` | set `ca16_list_to` "held", `ca16_list_moved` true |
| 62 | `item_dropped:ca16_client_list` | `data.into === 'ca16_handover_folder' && !globalVars.ca16_w2_done` | set `ca16_list_to` "folder" |
| 63 | `item_dropped:ca16_client_list` | `data.into === 'ca16_conf_waste' && !globalVars.ca16_w2_done` | set `ca16_list_to` "waste" |
| 64 | `item_dropped:ca16_client_list` | `!data.into && globalVars.ca16_list_to === 'held' && !globalVars.ca16_w2_done` | set `ca16_list_to` "" (dropped on the floor; `ca16_list_moved` stays true, so Sofia does not look on the copier) |
| 65 | `global_variable_changed:ca16_craig_choice` | `value === 'route'`, onceOnly | completeTask `answer_craig` |
| 66 | same | `value === 'join'`, onceOnly | completeTask `answer_craig` |
| 67 | same | `value === 'change'`, onceOnly | completeTask `answer_craig` |
| 68 | `global_variable_changed:ca16_list_to` | `value === 'folder'`, onceOnly | completeTask `deal_with_printout` |
| 69 | same | `value === 'waste'`, onceOnly | completeTask `deal_with_printout` |
| 70 | `global_variable_changed:ca16_craig_choice` | `globalVars.ca16_craig_choice !== '' && globalVars.ca16_list_to !== '' && globalVars.ca16_list_to !== 'held' && !globalVars.ca16_w2_done` | set `ca16_w2_done` true |
| 71 | `global_variable_changed:ca16_list_to` | same as 70 | set `ca16_w2_done` true |
| 72 | `global_variable_changed:ca16_w2_done` | `value === true`, onceOnly | set `ca16_w2_live`, `ca16_room_live`, `ca16_list_show` false; actions remove_world_item `ca16_client_list` with `roomId: "open_plan"`, the same with `roomId: "training_room"`, remove_item `ca16_client_list` with condition `globalVars.ca16_list_to === 'held'` |
| 73 | same | `value === true && globalVars.ca16_list_to === 'held'`, onceOnly | set `ca16_list_to` "kept" |
| 74 | same | `value === true && globalVars.ca16_list_to === ''`, onceOnly | set `ca16_list_to` "left" |
| 75 | same | `value === true && globalVars.ca16_craig_choice === ''`, onceOnly | set `ca16_craig_choice` "gone" |
| 76 | same | `value === true && globalVars.ca16_w2_on === true && globalVars.ca16_craig_choice === 'gone'`, delayMs 500, onceOnly | skipTask `answer_craig` |
| 77 | same | `value === true && globalVars.ca16_w2_on === true && globalVars.ca16_list_to !== 'folder' && globalVars.ca16_list_to !== 'waste'`, delayMs 500, onceOnly | skipTask `deal_with_printout` |
| 78 | `global_variable_changed:ca16_w2_live` | `value === true && !globalVars.ca16_w1_on`, onceOnly | skipTask `clear_ross_desk` (W1 was skipped) |
| 79 | `global_variable_changed:ca16_w2_done` | `value === true && !globalVars.ca16_w2_on && globalVars.ca16_w1_on === true`, onceOnly | skipTask `answer_craig`, `deal_with_printout` (W1 played, W2 skipped: the optional aim closes) |

Notes:
- Carry on writes the done global without `episode_world_beat` (episode-runner-minigame.js:629-650), so a skipped beat leaves its `_on` false, unlocks nothing and gates every outcome text off.
- An all-optional aim completes only when every task is settled (objectives-manager.js:1278-1282); skipTask accepts a locked task on both sides (objectives-manager.js:1037-1044, game.rb:5996-6026). 78 and 79 settle the other beat's tasks whichever beat is skipped, so "Out in the office" never stays open. The conclusion never waits on it (ending-check.js:51-62 counts only active tasks).
- Ordering on the training-room path: 49 runs, then 51 sets done at once and 54 sets `ca16_box_sealed_show` false; 50 re-checks `!ca16_w1_done` when its 300 ms delay ends and does nothing, so the sealed box never shows in W2.
- Stall guards, sized from the walk: the walk-in starts 1.5 s after placed, crosses about 10 tiles at the default 100 px/s (about 3-4 s, 6-7 s with detours) and may take up to WALK_DEFAULT_TIMEOUT_MS = 20 s, after which npc-walk places him at his desk and still emits `npc_arrived` (npc-walk.js:836-850). Guard 1 (52) = 1.5 + 20 + 3.5 s margin. The walk-out runs 3.5 s after the bark (Ross list 2, which sets `ca16_ross_out` as it starts the walk), about 6-10 s across the room, up to 20 s before the timeout fades him and emits `npc_left`, plus a 0.4 s fade. Guard 2 (53) counts from `ca16_ross_out`: 20 + 0.4 + 5.6 s margin. Both are backstops for a broken chain, not the normal ending; the live proof measures the real walk times (step e) and the guards are cut to 1.5× the measured worst case if that is shorter.
- A chat held open during the goodbye. Every delayed mapping waits while a minigame is open and retries on its own timer (npc-manager.js:954-961). Guard 2 starts only when the walk-out itself starts, so a chat held at any point after the goodbye bark delays both together and cannot cut the walk-out short. Guard 1 counts from `placed`, because it must also cover a walk-in that never starts. If the learner holds a chat open for more than 25 s from `placed`, guard 1 and the walk-in may fire in either order when it closes. If the guard wins, the beat ends without the goodbye: done is set, Ross list 4 walks out or does nothing on a hidden Ross, the sealed box is removed, and the task outcome is still true (55 if the learner placed all five; 57 skips it, because `ca16_ross_leaving` was never set). No panel or montage line mentions the goodbye, so no claim depends on it. Live step e holds a chat open in both windows.
- kit_quiet is set by Anjali mapping 1 and cleared by Anjali 5 and 6 and by the Darren and Niamh mappings at erb:1023 and erb:1086. Only Ross's intro reads it.

**On ross_garside_intro (training_room), list 0-3:**
- 0: `game_loaded`, delayMs 20000, onceOnly, whenPerceivable, condition `!globalVars.ca16_ross_intro && !globalVars.kit_quiet && !globalVars.ca16_w1_on`: bark the intro line; set `ca16_ross_intro` true.
- 1: `global_variable_changed:ca16_ross_intro`, `value === true && !globalVars.kit_quiet`, delayMs 4000, onceOnly: walkOut `{ "to": "open_plan" }`. Before the open plan has loaded the far room is refused, so he fades at the doorway (npc-walk.js:535-548); accepted. Hidden state is saved (npc-manager.js:278, 377).
- 2: `global_variable_changed:kit_quiet`, `value === true`, onceOnly, no delay: set `ca16_ross_intro` true; walkOut `{ "to": "open_plan" }`. He leaves behind the kiosk the moment it opens; a delayed walkOut would wait for the kiosk to close (npc-manager.js:956-960). If he has already gone, walkOut on a hidden NPC does nothing, and 1 re-checks `!kit_quiet` when it fires, so he is never sent twice.
- 3: `global_variable_changed:ca16_w1_live`, `value === true`, onceOnly: setVisible false (never visible while the learner is Ross).

**On ross_garside (open_plan), list 0-6:**
- 0: `global_variable_changed:ca16_w1_placed`, `value === true && globalVars.ca16_in_op === true && !globalVars.ca16_w1_done`, delayMs 1500, onceOnly: walkIn `{ "from": "training_room" }` (spawns out of view behind the west door and walks to his desk, npc-walk.js:526-541).
- 1: `npc_arrived:ross_garside`, `data.owner === 'walk' && globalVars.ca16_w1_placed === true && !globalVars.ca16_w1_done`, onceOnly: actions remove_world_item `ca16_ross_box_sealed`; bark the goodbye line; set `ca16_ross_leaving` true.
- 2: `global_variable_changed:ca16_ross_leaving`, `value === true`, delayMs 3500, onceOnly: set `ca16_ross_out` true; walkOut `{ "to": "training_room" }` (`ca16_ross_out` starts guard 2; a walkOut lets a bark in the same mapping play at once, npc-manager.js:1990-2008, hence the separate mapping after the line).
- 3: `npc_left:ross_garside`, onceOnly: set `ca16_w1_done` true (npc-walk.js:666).
- 4: `global_variable_changed:ca16_w1_done`, `value === true`, onceOnly: walkOut `{ "to": "training_room" }` (does nothing when he has already gone; takes him out when a guard, a reload or Carry on ended the beat mid-goodbye).
- 5: `game_loaded`, condition `globalVars.ca16_w1_done === true` (repeats): setVisible false.
- 6: `room_entered:open_plan`, condition `globalVars.ca16_w1_done === true` (repeats): setVisible false. Ross registers only when the open plan loads, so a reload in the training room never reaches 5; 6 hides a walk-in that was saved visible (npc-walk.js:640-643) the first time the learner walks back in.

**On craig_pickering:**
- `room_entered:open_plan`, `globalVars.ca16_w1_live === true`, delayMs 1500, onceOnly, whenPerceivable: bark the W1 line.
- `room_entered:open_plan`, `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk` (repeats, so a reload re-arms): `needs: { "set": { "thirst": 5 } }`.
- `npc_exchange_heard:ca16_cooler_talk`, delayMs 20000, onceOnly, whenPerceivable, condition `globalVars.ca16_w2_live === true && globalVars.ca16_craig_choice === '' && !globalVars.ca16_craig_asked`: set `ca16_craig_asked` true; bark the turn line, targetKnot `ca16_turn`, askCue until `ca16_craig_choice`, askCueMs 45000 (Niamh's pattern, erb:1145-1167).
- `room_entered:open_plan`, delayMs 30000, onceOnly, whenPerceivable, condition `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk && globalVars.ca16_craig_choice === '' && !globalVars.ca16_craig_asked`: set `ca16_craig_asked` true; bark the standalone fallback line, same knot and ask cue. With `ca16_craig_asked`, an exchange overheard after the fallback has asked never brings a second ask.
- Re-ask on walking back in (a reload returns the learner to the training room, player.js:213, so a pending ask lost to a reload is put again when they come back): `room_entered:open_plan`, delayMs 4000, whenPerceivable, repeats, condition `globalVars.ca16_w2_live === true && globalVars.ca16_craig_choice === '' && globalVars.heard_ca16_cooler_talk === true`: set `ca16_craig_asked` true; the turn bark and ask cue. A second, the same with `!globalVars.heard_ca16_cooler_talk && globalVars.ca16_craig_asked === true` in place of the last term: the fallback bark and ask cue (only once he has asked; before that the 30 s fallback above, which re-arms on entry because onceOnly is consumed only when its condition passes, covers it). These repeat only while the question is open and only on a fresh entry, as a reminder; they never stack with the first ask in the same visit, because the first asks need `!ca16_craig_asked`.
- `exchanges: [{ "with": "sofia_marchetti", "knot": "ca16_cooler_talk", "topic": "cooler", "requireGlobal": { "ca16_w2_live": true } }]`. Craig has the lower id, so his line is read first; the line the learner must not miss is his (NPC_NEEDS_SYSTEM.md, Exchanges).

**On sofia_marchetti:**
- `room_entered:open_plan`, `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk`: `needs: { "set": { "thirst": 5 } }`.
- `global_variable_changed:ca16_list_sofia`, `value === true && globalVars.ca16_list_to === '' && !globalVars.ca16_list_moved && !globalVars.ca16_w2_done`, onceOnly: `needs: "suspend"`, `patrolOverride: { "targetTile": <tile in front of the copier>, "speed": 90 }`.
- `npc_arrived:sofia_marchetti`, `data.owner !== 'needs' && globalVars.ca16_list_sofia === true && globalVars.ca16_list_to === '' && !globalVars.ca16_list_moved && !globalVars.ca16_w2_done`, onceOnly: actions remove_world_item `ca16_client_list`; bark the find line; set `ca16_list_to` "found". This is the only writer of "found", and it runs only while the list is untouched on the copier, so her line is always true.
- `npc_arrived:sofia_marchetti`, `data.owner !== 'needs' && globalVars.ca16_list_sofia === true`, delayMs 4000, onceOnly: `needs: "resume"` (also covers the learner taking the list while she walks).

**On samira_nawaz:**
- `room_entered:open_plan`, `globalVars.ca16_w1_live === true`, delayMs 1500, onceOnly, whenPerceivable: `needs: "suspend"`, patrolOverride to the stairwell door tile, bark "Sorry, I need to take this.", set `ca16_saw_samira_call` true. The delay is what makes `whenPerceivable` work (see Mappings above): the walk, the line and the flag wait together until she is in the learner's room with no chat open, and `ca16_w1_live` is re-checked when they run. A learner who leaves before then, or never comes back while W1 is live, never gets the flag. The unit test and live step c check this.
- `npc_arrived:samira_nawaz`, `data.owner !== 'needs'`, delayMs 25000, onceOnly: `needs: "resume"` (walks home).
- `global_variable_changed:ca16_w1_done`, `value === true`, onceOnly: `needs: "resume"` (a blocked walk that never emits `npc_arrived` cannot leave her suspended; a resume on an NPC that is not suspended does nothing, npc-needs.js:1190-1191).

### Chatter
New pool `ca16_open_plan` on Craig, Samira and Sofia, `requireGlobal: { "ca16_room_live": true }` (true in W1 and W2 only; every pool line reads fine said within Ross's hearing). The pool does not use `kit_quiet`, which is true for the whole kiosk run. kit_quayholt pools are unchanged.

### Timers (appended after the five at erb:74)
| id | startOnGlobal | ms | condition | cancelOnGlobal | effect |
|---|---|---|---|---|---|
| `ca16_w1_t_cap` | `ca16_w1_on` | 150000 | `!globalVars.ca16_w1_placed && !globalVars.ca16_w1_done` | `ca16_w1_done` | set `ca16_w1_placed` true |
| `ca16_w2_t_sofia` | `ca16_w2_on` | 90000 | `globalVars.ca16_list_to === '' && !globalVars.ca16_list_moved && !globalVars.ca16_w2_done` | `ca16_w2_done` | set `ca16_list_sofia` true |
| `ca16_w2_t_craig` | `ca16_w2_on` | 110000 | `globalVars.ca16_craig_choice === ''` | `ca16_w2_done` | set `ca16_craig_choice` "gone" |
| `ca16_w2_t_done` | `ca16_w2_on` | 120000 | `!globalVars.ca16_w2_done` | none | set `ca16_w2_done` true |

Timer conditions are `&&` only (scenario-timer-dispatcher.js:392-457). cancelOnGlobal aborts a timer when its global turns true, and at init if it already is (ui/scenario-timer-dispatcher.js:78-79, 134-135): Carry on after Look up sets `ca16_w1_done`, which cancels the cap, so it can never set placed later and bring back the sealed box or Ross.

The caps hold across a reload. A started startOnGlobal timer's run time is saved in every sync (exportState, state-sync.js:573-579), and on reload it resumes on the game clock's timeline (dispatcher constructor, the `alreadySet` branch). Any global change requests a sync within 1.5 s (state-sync.js:28-29), and Look up writes `_on`, so the start is saved almost at once. Time the page is closed does not count. A reload in the first 1.5 s after Look up restarts the cap from the reload, which is acceptable. A timer whose setGlobal keys already hold their target is skipped at init. So 150 s is 150 s of play, whatever the reloads.

### awarenessEpisode.stepAways (found_stick at erb:821-832 kept)
- `{ "id": "ross_desk", "after": "mistake", "event": "episode_world_beat", "readyGlobal": null, "doneGlobal": "ca16_w1_done", "pickedKey": "rossDeskPicked", "strings": "worldBeat", "resumeOnDone": true, "facilitated": false }`
- `{ "id": "corner", "after": "play", "event": "episode_world_beat", "readyGlobal": null, "doneGlobal": "ca16_w2_done", "pickedKey": "cornerPicked", "strings": "worldBeatCorner", "resumeOnDone": true, "facilitated": false }`

### Strings (text, not voiced)
- `worldBeatHeading` "Ross's desk"; `worldBeat` "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk."; `worldBeatWaiting` "Still at Ross's desk. Carry on whenever you like."
- `worldBeatCornerHeading` "Out in the office"; `worldBeatCorner` "Back to Friday afternoon. The office is busy. Have a look round before the next part."; `worldBeatCornerWaiting` "Still out in the office. Carry on whenever you like."
- No `ReadyWait` strings: both beats have no ready global.
- `flipMontageWorld` (section 4 E2). Every entry has the entry-level condition `globalVars.ca16_w1_seen === true`. Ids `room_stick`, `room_pass`, `room_notes` (no clash with card beat ids). Options in this order, first match wins, each option's condition `globalVars.ca16_ross_<item>_to === '<value>'`:
  - room_stick, situation "Ross's USB stick":
    - box (unsafe): "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe, and on Monday he starts at a competitor."
    - held (unsafe): "Ross still had the stick in his bag when he walked out. Twelve years of client notes went with him, and on Monday he starts at a competitor."
    - folder (safe): "The stick went in the handover folder. His successor rang the right people on day one, and IT wiped the stick afterwards."
    - returns (safe): "IT wiped the stick and passed the notes to his successor. Nobody had to chase anything."
    - waste (unsafe): "The stick was shredded with the confidential waste. Nothing leaked, but his successor spent the week rebuilding a contact list that already existed."
    - "" (unsafe): "The stick was left lying about in the office all week. Anyone walking past could have picked it up."
  - room_pass, situation "Ross's pass":
    - box (unsafe): "Ross's pass went home in his box. Security had cancelled it on his last day, but a pass that looks like it works is still a way past reception for whoever ends up holding it."
    - held (unsafe): "Ross's pass was still in his bag when he left. Security had cancelled it, but a pass that looks like it works is a way past reception for whoever ends up with it."
    - folder (safe): "The pass ended up in the handover folder. His manager took it down to security. No harm done, just a detour."
    - returns (safe): "Ross's pass went back with the IT and security returns, and that was the end of it."
    - waste (unsafe): "The pass went in the confidential waste. It was cancelled already, and security only got it back when the bin was emptied."
    - "" (unsafe): "Ross's pass was left lying about in the office all week. Security had cancelled it, but anyone could have clipped it on and followed someone through the door."
  - room_notes, situation "Ross's handover notes":
    - box (unsafe): "The handover notes went home with Ross. His successor started from nothing and had to ring him twice at his new job."
    - held (unsafe): "The handover notes left in Ross's bag. His successor started from nothing and had to ring him at his new job."
    - folder (safe): "The handover notes reached his successor, who picked up every account without a gap."
    - returns (safe): "The notes went to IT with the returns. Someone worked out what they were by Wednesday and sent them on."
    - waste (unsafe): "The handover notes were shredded. His successor spent the week asking clients things Ross had already written down."
    - "" (unsafe): "The handover notes were left lying about in the office until his manager found them on Thursday."
- conceptPanel (debrief-view.js:443-447 already filters entries on `condition`, fail closed; `||` binds looser than `&&`). After "What insider risk means":
  - "Ross's desk" (good), condition `globalVars.ca16_w1_seen === true && globalVars.ca16_ross_usb_to === 'folder' && globalVars.ca16_ross_pass_to === 'returns' || globalVars.ca16_w1_seen === true && globalVars.ca16_ross_usb_to === 'returns' && globalVars.ca16_ross_pass_to === 'returns'`: "From Ross's chair, the stick felt like his: twelve years of his contacts. The notes on it were the firm's, and you sent them on for whoever takes the work over. His pass went back to security. Leaving well means sorting what's yours from what's the firm's."
  - "Ross's desk" (the exact complement), condition `globalVars.ca16_w1_seen === true && globalVars.ca16_ross_usb_to !== 'folder' && globalVars.ca16_ross_usb_to !== 'returns' || globalVars.ca16_w1_seen === true && globalVars.ca16_ross_pass_to !== 'returns'`: "What happened to each thing felt reasonable from Ross's chair, and nobody said otherwise. That is how most data leaves a firm: carried out, or left behind, by someone who meant no harm. Client notes go to whoever takes the work on, the pass goes back to security, and only what's personal goes home in the box."
  - "Seen, said, true" becomes two entries. Condition `globalVars.ca16_saw_samira_call === true`: "You heard Samira say she needed to take a call. What people saw of her that week was her in early, taking calls, visiting HR. What was said was that she was leaving with Ross. What was true was that her father was in hospital all week. Unusual is not the same as wrong, and a kind word comes first." Condition `!globalVars.ca16_saw_samira_call`: the existing text unchanged.
  - "At the cooler", four entries on `globalVars.ca16_w2_seen === true && globalVars.ca16_craig_choice === '<v>'`: route "You sent Craig's theory to the right place: a manager, not the cooler. HR can't discuss anyone's situation, and 'I can't say' is not a yes."; join "You added to Craig's theory at the cooler. HR can't discuss anyone's situation, 'I can't say' is not a yes, and the theory was wrong."; change "You changed the subject. It didn't spread through you, though pointing Craig to his manager would have stopped it."; gone "You didn't get to answer Craig. If someone shares a theory about a colleague, point them to a manager, not the cooler."
  - "The copy on the printer", five entries on `globalVars.ca16_w2_seen === true && globalVars.ca16_list_to === '<v>'`: folder "The spare client list went in the handover folder, where his manager wanted it."; waste "The spare client list went in the confidential waste. A duplicate, so that's fine."; found "Sofia found the client list on the copier and put it with Ross's handover. A client list left on a copier is for anyone who walks past."; kept "You still had the client list when the moment passed. A client list belongs with its owner's manager or in confidential waste, never in your bag."; left "The client list was still lying about when the moment passed. A client list belongs with its owner's manager or in confidential waste."
- Claims check (Accuracy at 3): each panel and montage line says only what its condition proves. "Seen" lines need `_seen`; "you sent", "you added", "you changed" need the learner's own choice; "found" needs Sofia's own mapping; the good desk panel names only the stick and the pass, the two things its condition tests; "You heard Samira" needs `ca16_saw_samira_call`, which is written only when she was perceivable as she spoke. No panel quotes or attributes anything to Sofia's cooler lines, because a learner on the fallback path, or one who caught only Craig's opening, never heard them: the cooler panels state the HR fact on its own. The `""` montage options say "left lying about in the office", which covers the desk, the floor and the training room. A learner who never walked next door gets nothing about that beat (owner question 8).
- Truth table (montage room lines M, desk panels D, Samira panel S, cooler panel C, printout panel P):

  | Path | Shown | True because |
  |---|---|---|
  | Did all: W1 five placed (stick folder, pass returns, notes folder), Samira heard; W2 Craig route, list folder | M three lines; D good; S "You heard Samira"; C route; P folder | each line tests the exact `_to`; S needs the perceivable-gated flag; C states the HR fact, no quote |
  | W1 only (W2 skipped by Carry on) | M, D, S as played; no C, no P | `ca16_w2_seen` false; Anjali 79 skips both W2 tasks and the aim closes |
  | Skipped both | no M room lines, no D, no C, no P; S the existing text | `_on` and `_seen` false; flag never set |
  | Looked up, never went next door | nothing about either beat; S the existing text | `_seen` false; Samira's mapping is never scheduled (no `room_entered:open_plan`); Anjali 51 skips the goodbye |
  | Items in the bag at the cap | M "still in his bag" / "left in Ross's bag"; D the reasonable-from-his-chair panel | `held` is its own option; Anjali 49 removes them from the bag; D's wording claims no specific choice |
  | Item dropped on the floor (either room), cap | M "left lying about in the office"; D the same panel | `""` covers desk, floor and training room; 54 removes the item in both rooms |
  | Touched nothing, cap | M three "left lying about" lines; D the same panel | D says "what happened to each thing", not "each choice" |
  | Samira not heard (entered and left within 1.5 s, or a chat open the whole time she was due) | S the existing text | the delayed mapping waits for perceivable and drops when `ca16_w1_live` goes false |
  | Cooler not heard (fallback ask) | C by choice, no Sofia quote | the fallback line stands on its own; C states the HR fact |
  | W2 Craig never answered | C "You didn't get to answer Craig." | true whether or not he asked |
  | W2 list untouched, Sofia finds it | P found, "put it with Ross's handover" | Sofia's find mapping is the only writer of `found`, and her line says the same |
  | W2 list on the floor / held at the end | P left / kept | `left` from Anjali 74, `kept` from 73 |
  | Chat held past guard 1 during the goodbye | nothing about the goodbye in any panel; task complete or skipped as the globals say | see the Mappings note on held chats |
- The brief's stage sentence (erb:751 and the matching scenario_brief at erb:5) gains "with a couple of moments out in the office"; `durationTargetMin` (erb:452) becomes 20. Done last (section 10).

### Objectives (the ca15 lesson from 27d2e8ae6: a world-beat aim is never the conclusion)
A second aim: `leaver_desk_aim`, title "Out in the office", description "A couple of moments out in the open plan, away from the kiosk.", `status: "locked"`, `order: 1`, no `missionConclusion`, no `concludeRequires`. Tasks, all `optional: true`, `status: "locked"`: `clear_ross_desk` "Clear Ross's desk: stand by a box, then use an item from your bag", `answer_craig` "Answer Craig at the cooler", `deal_with_printout` "Deal with the printout on the copier". Unlocked by `unlockAim` and `unlockTask` (Anjali 8 and 9, as ca15 erb:1070); completed or skipped by Anjali 55-57, 65-69 and 76-79. `leaver_week_aim` is untouched.

## 3b. Other files
- Ink (scenarios/ca16_insider_risk/ink), each per README_ink_best_practices.md: an exit choice in every hub, no fall-through, the hub_quiet resting pattern (ca15 nilesh_solanki.ink), a `#delivery:` tag per voiced line, no printed variables, no stage directions in spoken text. anjali_rao.ink unchanged. All four were drafted and compiled cleanly with bin/inklecate on scratch copies (/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16r5/), and `exchangeLinesFromStory` on the compiled `ca16_cooler_talk` with the two NPC records returned `craig_pickering, sofia_marchetti, craig_pickering, sofia_marchetti`, no null speaker. The builder copies them in and recompiles.
  - `ross_garside.ink` (unprefixed; VARs `ca16_w1_placed`, `hub_quiet`): `hub` goes to `leaving` when `ca16_w1_placed` ("Look after yourself.", exit), so clicking him during the goodbye never hears about HR at four. Otherwise "Can't stop long. HR at four, then that's me.", a once-only "How's the last week going?" (his reply, then `~ hub_quiet = true` before `-> hub`, so he does not repeat the HR line straight after) and "See you, Ross." ("Look after yourself.", exit).
  - `craig_pickering.ink` (prefix "Craig Pickering:"; VARs `ca16_w2_live`, `ca16_craig_choice`, `heard_ca16_cooler_talk`, `hub_quiet`): `hub` goes to `ca16_turn` while W2 is live and he is unanswered; otherwise the re-entry line and "Leave him to it.". `ca16_turn` opens with the turn line if the exchange was heard, the fallback line if not (same text and voice as the barks, so the same clips), then three choices, each setting `ca16_craig_choice` and getting one reply, then a quiet exit. `ca16_cooler_talk`: four lines, "Craig Pickering:" and "Sofia Marchetti:" prefixes, `-> DONE`, never reached from chat.
  - `samira_nawaz.ink` (prefix "Samira Nawaz:"; VARs `ca16_samira_asked`, `hub_quiet`): "Hi." (or "Thanks again. I'm all right." once asked), a once-only "Ask how her week is going" that sets `ca16_samira_asked`, and "Leave her to it.". No suspicion choice.
  - `sofia_marchetti_ca16.ink` (scenario-local; her pre/post ink is untouched; prefix "Sofia Marchetti:"): re-entry line and "Leave her to it.".
- mission.json: "about 17 minutes" becomes "about 20 minutes" (after fix/ca-fictional-copy lands).
- scenarios/ca16_insider_risk_defend: no change (owner question 3).
- Office kit: office_kits/episodes.json has ca16 as `handAuthored: true`, so generators leave the erb alone; add the open-plan note to its row. Rebuild the key ledger after the Anjali appends: `python3 planning_notes/phishing_and_social_engineering/awareness/apply_training_room.py --rebuild-ledger ca16_insider_risk` (flag at apply_training_room.py:44-45) and commit `office_kits/ledger/ca16_insider_risk.json`.
- Room build: scripts/room_gen/build_aw_rooms.py: generalise `build_open_plan(out_dir, tiles_dir)` (:294, Tarrowby constants :225-226) to take a company, and add a `quayholt_open_plan` target (room_lw_accounts layout, Quayholt shell, aw_logo_quayholt1, binder shelves, filing cabinet, notice board, blinds, plants, the closed stairwell door with exit_sign1, the map's own copier). room_lw_accounts.json is not touched (lab_physical_pentest uses it). `--check` (:320) must still report Tarrowby's open plan unchanged. core/game.js: load the new tilemap and image beside the Tarrowby open plan's lines (:262, :377). test/js/desk-footprints.test.mjs: add `room_quayholt_open_plan.json` to the allowed set at :117 with a comment like ca15's at :116. Lighting via the mission-room-lighting skill, ca15's open-plan config.
- Routes: new scripts/ink_runtime_check/ca16_routes/ (section 8).

## 4. Engine work

Two small additions. The costume swap needs none.

### Costume (existing, no code)
`disguises` plus `set_costume` / `clear_costume` (apply-actions.js:433-441; systems/costume-actions.js) swap the avatar and record `pp_disguise`; game.js:1988-1993 re-dresses after a reload; `removeCostume` restores the chosen avatar. ca16 has no wearables, so sync stores `pp_disguise` like any global (game.rb merge_global_variables!, wearables.rb:36-41). No gate reads `pp_disguise`, and nothing in ca16 depends on being dressed as Ross. The primary clear runs at placed (Anjali 49) and again at done (54). The `game_loaded` backstops (58, 59) run at 4000 ms, after the async re-dress has finished, so they cannot be undone by it (player-costume.js:139-188); clear_costume writes "" and is idempotent. costume-actions.js and player-costume.js are not edited.

### E1. Receptacles: "Put in <label>"
- Object field `receptacle: { label: string, radius?: number (tiles, default 1.25), accepts?: [needsTag] }`. New `public/break_escape/js/systems/receptacle-drop.js` (pure, no imports, like table-drop.js): `receptaclesInRange(roomObjects, point, tag)` returns every visible, active receptacle in the player's room within its radius that accepts the tag (no `accepts`: any), nearest first, ties by id; `[]` when none.
- Menu, smallest form: rename the body of `inventoryMenuFor` (inventory-menu.js:96-160) to an inner function and wrap it once. When the item is droppable, splice one `{ id: 'put:<receptacle id>', label: 'Put in ' + label }` per receptacle in range, in that order, immediately before the existing `drop` entry; every other entry and its order stay as they are. No change inside the inner function's branches. PEN01's dispenser and fridge entries live in action-menu.js, not here, and are untouched. Route `put:*` ids to the put handler in the actions map, with one icon in `inventoryMenuIcon` (or none). A greyed "Drop here" (doorway reason) does not grey "Put in". Labels are set as text (textContent), never HTML.
- Drop (item-drop.js): "Put in" removes the item through `window.sendInventoryRemove` (apply-actions.js:40-74, retries) with no `usedOn`; the server takes it straight to `remove_inventory_item!` (games_controller.rb:1518-1533), so no Ruby change. It places no world object, registers no needs magnet, plays the drop sound, toasts "Put in <label>." and emits `item_dropped:<itemId>` `{ itemId, tag, roomId, into: <receptacle id>, x, y }`. Placement is unscored and best effort under the cheat policy.
- Harness copy list: add `'systems/receptacle-drop.js'` to test/js/helpers/lock-step-real-stack.mjs:29, the only list that copies item-drop.js. The interaction harnesses load inventory-menu.js from disk via test/js/fixtures/inventory-menu-url.mjs and need nothing.
- Schema: `receptacle` object property in scripts/scenario-schema.json (validator-schema-known-keys). Run the validator once on a `data.into` condition; there is no event-data whitelist, so expect no change there.
- Tests: `test/js/receptacle-drop.test.mjs` (nearest first, two in range both returned in order, radius edge, accepts filter, other room ignored, hidden or removed receptacle ignored); inventory-menu.test.mjs ("Put in Ross's box" and "Put in the handover folder" sit just before "Drop here" in range in distance order, absent out of range, entry order otherwise identical, greyed drop leaves put enabled); item-drop.test.mjs (a put emits `into`, saves no room object, registers no magnet, calls sendInventoryRemove once). lab_physical_pentest's droppables have no `receptacle`, so their menus are byte-identical; test/fixtures/files/ops_unchanged/core_lab_physical_pentest.json stays untouched.

### E2. Montage lines from world beats
- `strings.flipMontageWorld: [{ id, situation, condition?, options: [{ id, safe, condition, line }] }]`, beside `flipMontageByChoice`. `montageProps(episode, choices, { globals, evaluate })` (episode-model.js:970) appends one beat per entry after the card beats. An entry whose own `condition` does not hold is skipped before its options are read; otherwise the first option whose condition holds is shown; none holds, skipped; a malformed condition fails closed. Rendered like a card beat. Entry ids must not clash with card beat ids (`lines` is keyed by id).
- episode-model.js takes the evaluator as an argument, so it gains no import. The runner passes `globals` and `evaluateActionCondition`, which it already loads through debrief-view.js:43; every harness list that copies the runner already lists global-condition.js. No copy-list change. E2 reads only, so it writes nothing to player_state.
- Tests: montageProps with and without globals; an entry-level condition false skips the entry (a learner who never walked next door sees no room lines); "" and "held" as their own options; a malformed condition; order (cards first).

## 5. player_state sync
Delta-only. Everything new is a fixed set of scalar globals, each written a few times per run; no array or object global grows, and no state is re-sent whole. `ca16_in_op` flips on each crossing between the two rooms (one boolean delta per crossing). Timer state rides the existing scenarioClock block. NPC visibility (two Ross records) uses the existing `npcVisibility` map with two fixed keys. E1 posts one inventory remove per put. E2 writes nothing.

## 6. Voiced lines

26 new, 0 re-voiced (Anjali, Darren and Niamh unchanged). Player choice text, kiosk strings, Examine text, hints, panels and the montage are text, not voiced. No line prints a variable or carries a stage direction; delivery notes live in `#delivery:` tags. Lines 11 and 12 are also the opening of `ca16_turn`, and line 5 is also Ross's `leaving` line: same text, same voice, one clip each. The npc-dialog-review skill runs on these 26 lines only, before any voicing request; changed lines go back through it. Route ids are in section 8.

| # | Speaker | Where | Text | Route |
|---|---|---|---|---|
| 1 | Ross Garside | ross_garside_intro mapping 0 bark | Last week, then. Twelve years, and it all fits in one box. | r1 |
| 2 | Ross Garside | ross_garside mapping 1 bark (goodbye) | That's me, then. Mind how you go. | r3 |
| 3 | Ross Garside | ross_garside.ink `hub` | Can't stop long. HR at four, then that's me. | r1 |
| 4 | Ross Garside | ross_garside.ink `hub` (last week) | Strange. Twelve years of work, and you hand it over in an afternoon. | r1 |
| 5 | Ross Garside | ross_garside.ink `hub` exit and `leaving` | Look after yourself. | r1, r3 |
| 6 | Craig Pickering | craig mapping bark (W1) | Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it. | r2 |
| 7 | Craig Pickering | craig_pickering.ink `ca16_cooler_talk` | Ross and Samira, both in with HR this week. Same new job, d'you reckon? | r4 |
| 8 | Sofia Marchetti | craig_pickering.ink `ca16_cooler_talk` | I can't talk about anyone's situation, Craig. You know that. | r4 |
| 9 | Craig Pickering | craig_pickering.ink `ca16_cooler_talk` | That's a yes, then. | r4 |
| 10 | Sofia Marchetti | craig_pickering.ink `ca16_cooler_talk` | And don't go reading anything into that. | r4 |
| 11 | Craig Pickering | craig mapping bark (turn); `ca16_turn` when heard | She'd know, wouldn't she? What do you reckon? | r4 |
| 12 | Craig Pickering | craig mapping bark (fallback); `ca16_turn` when not heard | You heard? Ross and Samira, both in with HR this week. Bet they're off to the same place. What do you reckon? | r5 |
| 13 | Craig Pickering | craig_pickering.ink `ca16_turn` (route) | Fair enough. Wasn't going to say anything anyway. | r4 |
| 14 | Craig Pickering | craig_pickering.ink `ca16_turn` (join) | Right? Two in one week. Can't be a coincidence. | r5 |
| 15 | Craig Pickering | craig_pickering.ink `ca16_turn` (change) | Ha. Fine, back to work. | r6 |
| 16 | Craig Pickering | craig_pickering.ink `hub` (re-entry) | Water's warm again. Somebody should report it. | r2, r4 |
| 17 | Craig Pickering | chatter `ca16_open_plan` | Is it Friday yet? Oh, it is. | r2 |
| 18 | Craig Pickering | chatter `ca16_open_plan` | Anyone want a brew? | r2 |
| 19 | Sofia Marchetti | sofia mapping bark (find) | Someone's left a client list on the copier. I'll put it with Ross's handover. | r6 |
| 20 | Sofia Marchetti | sofia_marchetti_ca16.ink `hub` | Just passing through. Busy afternoon. | r4 |
| 21 | Sofia Marchetti | chatter `ca16_open_plan` | Just topping up my water. | r2 |
| 22 | Samira Nawaz | samira mapping bark (W1) | Sorry, I need to take this. | r2 |
| 23 | Samira Nawaz | samira_nawaz.ink `hub` (first time) | Hi. | r2 |
| 24 | Samira Nawaz | samira_nawaz.ink `hub` (ask) | Bit of a week. Thanks for asking. | r2 |
| 25 | Samira Nawaz | samira_nawaz.ink `hub` (re-entry, once asked) | Thanks again. I'm all right. | r2 |
| 26 | Samira Nawaz | chatter `ca16_open_plan` | Back in a minute. | r2 |

Player choices (text only): Ross "How's the last week going?", "See you, Ross."; Craig "If you're worried about something, take it to your manager. Not the cooler.", "Yeah, I'd heard that too.", "No idea. Anyway, how's your week?", "Leave him to it."; Samira "Ask how her week is going", "Leave her to it."; Sofia "Leave her to it."
Every pool line is heard: the pool runs only while `ca16_room_live` is true. New voices: Ross, Craig and Samira need VOICE_CAST.md entries (to AC0); Sofia keeps Despina. Voicing after the npc-dialog-review pass, with the usual word-cap check.

## 7. Art
New, each needing its own yes (ASSETS.md items 1-4): ross_garside, craig_pickering and samira_nawaz (pixellab-character-pipeline: walk atlas with the stock six plus seated frames, headshot, four talk inits, talk plus visemes --from-talk), and the 400x400 open-plan chat background (last, after dressing and lighting). The room map is scripted from existing tiles. Ross's atlas needs seated frames, because seating.js:345 cannot seat a costume sprite without them. Custom poses are held (owner question 4). Placeholders until each yes: male_office_worker_v2 (both Ross records and the costume), male_nerd_v2 (Craig), a generic female atlas other than the tester's avatar for Samira.

## 8. Verification

Commit your own files before running tests; fixes go in follow-up commits.
- Validator on ca16_insider_risk and the focused scenario (`--skip-ink --no-graph` during slices, a full run at the end): zero errors, and in particular no `||` in any mapping condition. In slice 2, run it on the focused scenario's custom-type items (`ca16_client_list` and the five `ca16_ross_*` types, each with `sprite`): the sprite check reads `sprite || type`, and a type with no handler loses only reading behaviours that Examine's `observations` replace.
- Ink: compile the four new ink files; dialoguelint on scenarios/ca16_insider_risk/; reopencheck; tagdiff against main.
- Ink routes: create scripts/ink_runtime_check/ca16_routes/ on the lab_pp_routes model (route.js renders the erb through BreakEscape::ScenarioBinding; FILES `{ ross: 'ross_garside', craig: 'craig_pickering', samira: 'samira_nawaz', sofia: 'sofia_marchetti_ca16' }`). Every route asserts `{"maxRun": 9}`. Three step types beyond lab_pp's, because routes do not run eventMappings:
  - `{"bark": {"npc": "<id>", "event": "<pattern>", "data": {...}, "has": "substr"}}`: finds that NPC's mapping for the event in the rendered scenario, evaluates its condition against the route's globals with an `&&`-only evaluator matching safeEvaluateCondition (a `||` fails the route), applies its setGlobal, and records the bark as said. The bark text is the mapping's `bark` string; for a `targetKnot` bark (Craig's turn and fallback asks) it is the first line the knot prints when run with the route's globals (`heard_ca16_cooler_talk` picks which). The step also fails any mapping on that NPC that carries `whenPerceivable` without a `delayMs` > 0, since the engine would ignore it. `{"noBark": ...}` asserts no matching mapping holds.
  - `{"pool": {"npc": "<id>", "id": "ca16_open_plan"}}`: asserts the pool's requireGlobal holds and records its lines as said.
  - `{"exchange": {"npc": "craig", "knot": "ca16_cooler_talk"}}`: runs `exchangeLinesFromStory` with the scenario's NPC records and fails on any null speakerId. route.js is CommonJS and the needs-chatter module is an ES module, so the step loads it with a dynamic `import()` (a MODULE_TYPELESS warning is harmless).
  Reopen counts below were measured on the compiled inks with the driver's reopen rule (a talk with no knot re-enters the knot that owns the resting choices): after an exit choice the story has already run into `hub` and cleared `hub_quiet`, so the first reopen says the hub line. Each route asserts the line with `said` on that first reopen.
  Run every ca16 route before any hash.

| Route | Globals and steps | Voiced lines reached | Also checks |
|---|---|---|---|
| r1_intro | fresh; bark ross_garside_intro game_loaded; talk ross: last week, then See you; reopen once | 1, 3, 4, 5 | after "How's the last week going?" the HR line is not said again (notSaid 3 before See you); the first reopen says 3; noBark with `kit_quiet` true |
| r2_w1_room | `ca16_w1_on`, `ca16_w1_live`, `ca16_room_live` true; bark craig and samira room_entered:open_plan; talk craig (first talk, line 16); talk samira: Ask, Leave; reopen samira once (line 25); pool on craig, sofia, samira | 6, 16, 22, 23, 24, 25, 17, 18, 21, 26 | `ca16_saw_samira_call` true; `ca16_samira_asked` true; no suspicion choice offered; both W1 barks carry `delayMs` with `whenPerceivable` |
| r3_goodbye | `ca16_w1_placed`, `ca16_in_op` true; bark ross_garside npc_arrived `{owner:'walk'}`; talk ross | 2, 5 | `ca16_ross_leaving` true; notSaid line 3; then set `ca16_w1_done` true and noBark on the walk-in mapping |
| r4_w2_heard_route | `ca16_w2_on`, `ca16_w2_live`, `ca16_room_live` true; exchange; set `heard_ca16_cooler_talk` true; bark craig npc_exchange_heard; talk craig: route; reopen craig once (line 16); talk sofia | 7, 8, 9, 10, 11, 13, 16, 20 | speakers resolve; `ca16_craig_asked` true; `ca16_craig_choice` "route"; the first reopen gives 16, not the turn |
| r5_w2_fallback_join | as r4 without heard; bark craig room_entered (fallback); talk craig: join | 12, 14 | `ca16_craig_asked` true; `ca16_craig_choice` "join"; notSaid line 11; then a second pass with `ca16_craig_asked` true, `heard_ca16_cooler_talk` true and `ca16_craig_choice` "": noBark on npc_exchange_heard (no second ask) |
| r6_w2_change_find | as r5; talk craig: change; set `ca16_list_sofia` true, `ca16_list_to` ""; bark sofia npc_arrived `{}` (a patrolOverride arrival carries no owner, npc-behavior.js:3640, 3757) | 15, 19 | `ca16_list_to` "found"; then a second pass with `ca16_list_moved` true: noBark on the find mapping |

Every one of the 26 voiced lines appears in at least one route.
- Mappings: `tools/check_mapping_index_drift.rb main` before any hash (Anjali 0-7 unchanged, 8-79 new and last; the four other new NPCs have new lists). Timers appended.
- Unit tests: E1 and E2 as in section 4; an exchange test that runs `exchangeLinesFromStory` on the compiled `ca16_cooler_talk` with the scenario's two NPC records and asserts both speaker ids are non-null; a whenPerceivable test in test/js (beside ask-cue.test.mjs) that registers Samira's rendered W1 mapping on an NPCManager with fake timers and a stubbed `window.askCue.perceivable`: perceivable false through the delay and beyond leaves `ca16_saw_samira_call` false and starts no walk; setting `ca16_w1_live` false then making her perceivable still leaves it false; perceivable true after a retry writes it and the bark together; `scenario_ending_bypass_test` must pass for ca16 (the new aim is not the conclusion and its skips cannot close it); objectives tests for a skipped W1 then a played W2 (Anjali 78 skips `clear_ross_desk`, the aim closes when W2's tasks settle), and a played W1 then a skipped W2 (Anjali 79 skips both W2 tasks, so the optional aim closes; the conclusion completes either way); then `bin/test-js` (MERGE_BATCH=1), including desk-footprints.test.mjs, social-awareness-office-kit.test.mjs and the episode-runner suites.
- Focused test scenario `scenarios/test_receptacle_drop`: one room, three receptacles (one with `accepts`, two within 1.25 tiles of one spot), three droppable items with their own types, a mapping bark per `into`, a mini episode with a world beat after mistake and a `flipMontageWorld` entry (gated on its beat's `_seen`), and a `disguises` costume set on the beat and cleared on done. Grep Hacktivity test/ before naming it, in case of a clash.
- Rails: no Rails change; run the scenario-loading tests that cover ca16; bin/rubocop on any Ruby touched.
- PEN01's run list (lab_pp_routes r1-r6 and `node --test test/js/ops-unchanged-validator.test.mjs`) runs only if costume-actions.js or player-costume.js is edited. This plan edits neither; if a later fix does, that list joins this section. lab_physical_pentest's scenario.json.erb, its ink and its ops_unchanged fixtures are not edited.
- Live proof, real path, no helpers standing in for the game: a keyless server from this worktree. Before starting it run `ss -ltn | grep -E ':3461 '` and use 3461 only when that prints nothing; if it is taken, pick another port in 3400-3499 and check it the same way, never 3447, 3456, 3458 or 3459, and never 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098 or 3187; a fresh game via new-game.sh / new-game.rb only (no Mission rows, no seeds, no db:create, schema:load, migrate, reset, drop or setup, no edits to any game row); BE_SPRITE set to an avatar that is not a placeholder, and the owner's pick restored afterwards; throttleFps(20) if headless physics lags. Each step screenshotted and viewed by the orchestrator:
  a. Ross's intro bark and walk east (a doorway fade before the open plan has loaded is expected); with the kiosk opened inside 20 s, no bark, and he walks out behind the kiosk at once (screenshot after closing: he has gone).
  b. The focused scenario: put, two receptacles in range both offered nearest first, accepts filter, the montage entry, the costume on and off.
  c. W1 started while the learner is still in the training room: the desk items appear on entry; the learner wears Ross; "Put in <label>" shows only in range; across runs each item goes into a different receptacle; the personal-item hint; Craig's bark; Samira's walk to the stairwell door and back, and her conversation. Perceivable gating: enter the open plan and open a chat with Craig within 1.5 s, hold it 10 s: Samira's line, her walk and `ca16_saw_samira_call` all wait until it closes, then run. Separate run: step into the open plan and back out within 1.5 s, stay in the training room until the cap: `ca16_saw_samira_call` is still false and the debrief shows the existing "Seen, said, true" text. On W1 done, Samira is not left suspended (her needs are running again).
  d. Reloads and skips: reload mid-W1: still Ross, placed items stay placed, the cap does not restart. Reload after the goodbye: own avatar, one screenshot each side. Reload while Ross is walking in: a reload always returns the learner to the training room (the start room, player.js:213), so they reload from the open plan, reappear next door and walk back: Ross is gone, and he is not in the open plan in W2. Do it once from each room. After any reload taken in the open plan, `ca16_in_op` reads false before the learner walks back (it is reset by `room_entered:training_room` firing on load, rooms.js:3225-3240), so a placed during that window takes the no-goodbye branch. Reload mid-W2 with Craig's question open, walk back in: he asks again after about 4 s, once. Carry on before Look up: no costume, no items, no room lines in the montage, no Ross panel. Carry on 10 s after Look up, wait 150 s, enter the open plan: costume off, items gone, no sealed box, no Ross. Look up and stay in the training room until the cap: no room lines, no desk panel.
  e. W1 end in the open plan: costume off, sealed box, Ross walks in, takes it, says goodbye, walks out west, then the kiosk returns. Log the game-clock time from placed to `npc_arrived` and from `ca16_ross_out` to `npc_left` over three runs (one with the learner standing in his path) and set guards 52 and 53 to 1.5× the worst measured if that is shorter than the planned value. Held chats: open Craig's chat as `ca16_ross_leaving` turns true and hold it 30 s, then close: Ross still walks out in full and the kiosk returns only after `npc_left`. Open Craig's chat at placed and hold it 30 s, then close: whichever of guard 1 and the walk-in wins, the beat ends with no stray Ross, no sealed box in W2, and `clear_ross_desk` completed or skipped as the globals say. W1 end with the learner in the training room: no goodbye, kiosk at once, and no sealed box in W2.
  f. The montage's three room lines match the drops, including an unplaced item, an item still in the bag at the cap, and an item carried into the training room and dropped there (the "left lying about" line; the item is gone from the training room once W1 ends). Likewise the printout dropped in the training room in W2 is gone once W2 ends.
  g. W2: the exchange in earshot; Craig's turn bark and ask cue; the fallback when the exchange is missed; clicking Craig without the bark opens the question; each choice across runs; the printout into the folder, into the waste, held to the end, dropped on the floor (Sofia does not come; debrief "left"), and left on the copier (Sofia walks to it and finds it); reload mid-W2. Skip W1, Look up for W2 and never enter: afterwards no printout on the copier on the W3 walk. After W2, walking into the open plan triggers no exchange, no Craig ask and no pool line.
  h. W3 Niamh unchanged; debrief panels follow the globals and claim only what was done; a skipper sees none of the room panels; the twin unchanged.
- Rubric: the scripted and blind playtests score A1 against the claims check in section 3; any panel or montage line that states something the run did not do is a Major.
- train-check.sh before the hash.

## 9. Trailer r3 (r2 stays held)
Stale in r2: beats 6 and 7 (the kiosk export card and its "a week later" page, v24, v31) and beat 13 (the inbox, v29). Beat 3's definition card (v20, v21) gains a room shot behind it. New takes, recorded after the art lands (video-takes skill, integer pixel scale):
1. The learner as Ross at his desk lifting the USB stick; the "Put in" menu over the IT and security returns box.
2. Ross's box: the stick going in, then the sealed box; Ross walking in, lifting it, "That's me, then. Mind how you go."
3. Open-plan wide: Samira on the phone heading for the stairwell door, Craig at the cooler (behind v20/v21).
4. The copier: the learner lifting the spare client list and putting it in the handover folder (replaces beat 13).
5. Craig and Sofia at the cooler, then Craig turning to the learner.
6. A montage page with a room line (the stick in a drawer), replacing beat 7's card page.
Kept: beats 1 and 14 (Niamh). About three new narrator lines; v24, v29 and v31 reworded. Script review rounds (Opus sell and truth, Sonnet timing) before TTS or a review render.

## 10. Risks, owner questions, merge and build order

Risks: two world beats plus the post-defend beat in one episode (no episode has run two yet); two records for one character (Ross), kept apart by visibility and the done mappings; the exchange depends on two needs-driven NPCs meeting at the cooler (the fallback covers it); the goodbye depends on a walk-in across a door (two guards cover a stall); 72 new Anjali mappings, most of them one value each, which is why the routes and unit tests check them; pace.

Owner questions (recommended default first):
1. Pace: allow about 20 minutes, or cut the kiosk Samira card (she is now seen in the room) to land near 18.5? Default: keep it, and cut the card only if the first timed playtest runs over 21 minutes.
2. Printer beat placement: it sits after "Their seat", before the concern form, because a step-away cannot sit inside the defend stage. Accept, or ask for an engine split point after the concern form (not planned)? Default: accept.
3. The defend twin: keep one room, or add the open plan with the cast as ambient only? Default: one room.
4. Held poses: phone, drink and use poses for Ross, Craig and Samira. Stock, or on hold? Default: stock.
5. Art: each of ASSETS.md items 1 to 4 needs its own yes. Default: one yes per item.
6. The goodbye scene: when the desk is done, you become yourself again and watch Ross come back to his desk, take his sealed box, say "That's me, then. Mind how you go." and leave, before the kiosk returns. Accept? Default: accept.
7. Craig is fixed in the names register (BRAND_SET.md:360) as a white Bristol man, which duplicates Darren's accent. Keep him with a different Gemini voice from Darren's Orus, or change the register before his concept art? Default: keep Craig, different voice.
8. If a learner Looks up for a beat and never walks next door, should the montage and debrief say nothing about that beat, or say plainly "You didn't get to Ross's desk"? Default: say nothing (the `_seen` gates as planned).

Merge order: fix/ca-fictional-copy lands on main first. Then merge main into this branch and re-run the ca16 routes. The edits to the brief and scenario_brief (erb:751, erb:5), `durationTargetMin` and mission.json's "about 20 minutes" are the build's last commit, so a conflict with feat/ca02-inbox-hint-layer or the copy branch on those lines is one small rebase.

Build order (each slice leaves the game working; commit each; tests after the commit):
1. Room: build_aw_rooms.py target, game.js loads, desk-footprints, open_plan and connections, dressing. Validator, render, a live walk.
2. E1 receptacles: module, menu wrapper, drop, schema, tests, harness copy list, focused scenario (with the custom-type validator check), live proof.
3. E2 montage: code, tests, focused scenario montage, live proof.
4. W1 with placeholders: disguises, both Ross records and their mappings, items, receptacles, Anjali 8, 10-12 and 14-60, the cap timer, stepAway, Craig's and Samira's W1 reactions, strings, the new aim. Ledger rebuild. ca16 routes r1-r3; live proof steps a and c-f, including reloads, Carry on and the walk timings.
5. W2: exchange, Craig's turn and fallback, printout, Sofia's find, Anjali 9, 13 and 61-79, the W2 timers, stepAway, debrief panels. Routes r4-r6; live proof steps g and h, including a reload mid-W2.
6. npc-dialog-review on the 26 lines; fixes; every ca16 route again.
7. Art after each yes; swap the sprite keys; lighting; then the chat background.
8. Voicing (via AC0), word-cap check.
9. Playtests: scripted (Haiku) plus one blind (Sonnet), each scoring the CA fun and USP rubric (tmp/handover/ac0/CA_FUN_USP_RUBRIC.md: 13 heuristics F1-F6, O1-O4, A1-A2, P1, each 0-3; release bar no item at 0, total at least 26 of 39, Accuracy at 3 on every checkable item) with evidence lines and usefulness rows. Plan-level estimate 33 of 39 with A1 at 3; F4 one lower until the three sprites land. Expected movement: F3 agency up (W1 and W2 choices change the montage, barks, Sofia's find and the debrief); F4 living world up once the sprites land; O1 up (the learner sits in the insider's chair and the wrong choice is written to feel reasonable); O2 holds, with Ross's reasoning in his own words; P1 up (data handling and the rumour habit practised in the room after the cards); F1 up a little (Ross's intro); F5 at risk at about 20 minutes. Then trailer r3.
10. Last commit: the brief, scenario_brief, durationTargetMin and mission.json edits; routes; hash.
