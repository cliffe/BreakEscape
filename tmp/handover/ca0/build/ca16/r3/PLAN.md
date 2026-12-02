# ca16 Insider risk (Quayholt Insurance): build plan

Episode: scenarios/ca16_insider_risk (full) and scenarios/ca16_insider_risk_defend (twin). Branch feat/ca16-design-r1, worktree .claude/worktrees/b-ca16-r2. Plan only. Line numbers are from main b10b2b50c.

## 1. Goal and the owner's picks

Today the episode plays almost wholly in the kiosk, and the four people it is about exist only as card text. This build adds a walkable open-plan office next door, puts the learner in the leaver's chair for one beat, and puts Ross, Craig and Samira in the room.

- p1 A: Ross's desk as a step-away after the mistake stage, before the flip. The learner plays Ross, wearing his sprite through the existing costume system. The reply board ("Their seat") stays.
- p2 C: a printout forgotten on the copier to deal with, and Craig repeating his theory at the cooler.
- p3 A: Ross and Craig as NPCs; Samira seen but not questioned.
- p4 B: an open-plan second room, as ca15 has.
- p5 A: ", a fictional firm" goes everywhere. That removal, and the "authorised exercise" and "red team" replacements, land on fix/ca-fictional-copy (it already edits ca16 erb:5, the scopeNote, erb:751 and mission.json:3). This build adds no such phrase anywhere.
- p6 A: trailer r2 stays held; r3 is written around the in-room shots once the build is done (section 9).

## 2. Player experience, beat by beat

Stages stay brief, mistake, flip, play, defend, debrief. Three step-aways, one per `after`: W1 after mistake, W2 after play, W3 after defend (Niamh's found_stick, unchanged).

1. **Start (training room).** About 20 s in, if the learner is not yet at the kiosk, Ross stands by the east door and says "Last week, then. Twelve years, and it all fits in one box.", then walks out east. If the learner opens the kiosk first, he leaves without a word.
2. **Mistake (kiosk, unchanged).** Five unscored cards: Reuben's login, Craig's rumour, the outside offer, Ross's export, Samira.
3. **W1 "ross_desk" (open plan, about 2 min). The learner is Ross.** Panel: "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk." On Look up the learner's avatar becomes Ross and the HUD shows "Out in the office: clear Ross's desk". They walk east. On Ross's desk: his mug, a photo, a USB stick of account notes, his pass and his handover notes. Beside it: his open box, the handover folder for his manager, the "IT and security returns" box and a confidential waste bin. Each item's Examine text is Ross's own thinking, written so the wrong choice feels reasonable. The learner picks an item up and uses "Put in <label>" from the bag next to a receptacle. A mug or photo put in the returns box or the waste gets a one-line hint ("That's Ross's own. It can go home with him."). Craig calls over from the cooler: "Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it." Samira gets up with her phone ("Sorry, I need to take this."), walks to the stairwell door, waits, then goes back to her desk. Speaking to her gives one choice, "Ask how her week is going", and "Bit of a week. Thanks for asking."
   The beat ends when all five items are placed, or after 150 s of game time. Then the costume comes off where the learner stands, the open box is swapped for a sealed one, and Ross himself walks in from the training room to his desk, picks up the sealed box, says "That's me, then. Mind how you go.", and walks out west. When he has gone, the runner's 4 s grace returns the learner to the kiosk. If the learner was in the training room at that moment, the goodbye is skipped and the runner takes over at once.
4. **Flip montage (kiosk).** The five card lines as now, then (only if W1 was played) three room lines for the stick, the pass and the handover notes, chosen by where each went.
5. **Their seat (kiosk, unchanged).**
6. **W2 "corner" (open plan, about 1.5 min).** Panel: "The office is busy. Have a look round before the next part." Craig and Sofia Marchetti (HR) meet at the cooler, and the learner overhears them (four lines, section 6). Craig then turns to the learner: "She'd know, wouldn't she? What do you reckon?", with an ask cue. Three choices: point him to the right person, join in, or change the subject. If the exchange has not been heard 30 s after the learner walks in, Craig asks a version that stands on its own. On the copier tray lies Ross's spare client list, printed twice for his handover meeting. The learner can put it in the handover folder (best: his manager wanted it), in confidential waste (fine: a duplicate), or leave it. Left for 90 s, Sofia walks to the copier, finds it and says "Someone's left a client list on the copier. I'll put it with Ross's handover." No blame in her line. The beat ends when Craig is answered and the printout is dealt with, or after 120 s.
7. **Defend (kiosk, unchanged).** The concern form, then the scored inbox.
8. **W3 Niamh (training room, unchanged).**
9. **Debrief.** The existing panels, plus conditional panels for Ross's desk, Craig and the printout, each shown only to a learner who played that beat. Anjali signs off as now.

Pace: about 20 minutes, up from 17 (owner question 1).

## 3. Scenario changes: scenarios/ca16_insider_risk/scenario.json.erb

### Rooms
- New `open_plan`: type `room_quayholt_open_plan`, door_sign "Open-Plan Office", `connections: { "west": "training_room" }`, day lighting copied from ca15's open plan (erb:1524-1535), no `chatBackground` until ASSETS item 4 exists. training_room gains `connections: { "east": "open_plan" }` (ca15 erb:856 is the model). The door is placed from connections (rooms.js:2068-2070, doors.js:243-251). Check that the east door sits clear of the training room's cooler at (8.2, 5.6) and of the `aw_quayholt_queue` emitter in the first live walk.

### disguises (new top-level block)
`"ross": { "sprite": "ross_garside", "talk": "assets/characters/ross_garside_talk.png" }`. Branch placeholders until ASSETS item 1 lands: sprite `male_office_worker_v2`, talk `assets/characters/male_office_worker_talk.png` (it exists). Both placeholder atlases (male_office_worker_v2, male_nerd_v2) are player-choosable avatars (player_preference.rb:15-26): a tester on either sees the look-alike swap move an NPC (npc-lazy-loader.js:83) and the costume look like their own avatar. Fine for branch proofs; live proofs use a different avatar via BE_SPRITE, and placeholders never ship.

### NPCs
walkIn and walkOut always end in the NPC's own home room (npc-walk.js:329, 620, 652-666), and NPCs register only when their room loads (npc-lazy-loader.js:80-105). So Ross needs two records, one per room, both shown as "Ross Garside" with the same sprite, voice and ink:
- `ross_garside_intro` in **training_room**, visible by the east door at start. Carries only the intro (always registered, as the start room).
- `ross_garside` in **open_plan**, home at his desk, `behavior.initiallyHidden: true`. Seen only in the goodbye. Hidden through all of W1, so there are never two Rosses (PEN01 note 4).
- Both: storyPath `scenarios/ca16_insider_risk/ink/ross_garside.json`; voice to cast in VOICE_CAST.md (50s, white, north-east England; AC0 picks the Gemini voice).
- `craig_pickering`, `samira_nawaz`, `sofia_marchetti` in **open_plan**, with needs (thirst; Samira and Sofia also work), `needsRooms: ["open_plan"]`, needsHome at their desks (Craig's by the cooler). Sofia reuses her key, voice (Despina) and HR role; she never meets Delphine in this episode. Craig needs a voice different from Darren's Orus (both are Bristol in BRAND_SET.md:360 and VOICE_CAST.md:101); owner question 7.
- `kit_darren_price`, `kit_niamh_doherty`: unchanged.

### Objects in open_plan
- Five desk items, each `takeable`, `droppable`, `needsTag: "ca16_desk_item"` (no needs affordance uses it), `revealOnGlobal: "ca16_desk_show"`, Ross's thought as `observations`:
  - `ca16_ross_mug` (office-misc-cup2), "Ross's mug": "My mug. Twelve years of tea out of this."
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
- The printout: `ca16_client_list`, its own `type: "ca16_client_list"` with `sprite: "notes1"` (rooms.js:622 reads `sprite` first), name "Client list (spare copy)", takeable, droppable, `needsTag: "ca16_printout"`, `revealOnGlobal: "ca16_w2_on"`, on the map copier's tray. Its own type makes the pickup event `item_picked_up:ca16_client_list` (inventory.js:1094 emits `item_picked_up:<type>` with `data.itemId`).
- `ca16_op_cooler` (water_cooler1), thirst affordance, chatter topic `cooler`. Desks and PCs for Craig, Samira and Sofia; a closed stairwell door prop with exit_sign1.
- Revealing is one-way while a room is loaded (rooms.js:3084-3125): a reveal global set back to false only stops the object showing on a later load. Live removal is always `remove_world_item`.

### Globals (all scalar, declared, each written a few times; nothing grows)
`pp_disguise: ""`; booleans `ca16_ross_intro`, `ca16_ross_leaving`, `ca16_in_op`, `ca16_desk_show`, `ca16_box_sealed_show`, `ca16_w1_on`, `ca16_w1_live`, `ca16_w1_placed`, `ca16_w1_done`, `ca16_saw_samira_call`, `ca16_samira_asked`, `ca16_room_live`, `ca16_w2_on`, `ca16_w2_live`, `ca16_w2_done`, `ca16_list_sofia`, `heard_ca16_cooler_talk`; strings `ca16_ross_mug_to`, `ca16_ross_photo_to`, `ca16_ross_usb_to`, `ca16_ross_pass_to`, `ca16_ross_notes_to` ("" / "box" / "folder" / "returns" / "waste"), `ca16_craig_choice` ("" / "route" / "join" / "change" / "gone"), `ca16_list_to` ("" / "held" / "folder" / "waste" / "found" / "kept").
"" means left, everywhere: every montage line, panel and bark about a left item tests `=== ''`.
`_on` globals record that a beat was started with Look up and never reset (montage and debrief gates). `_live` globals are true only while the learner can act in that beat: `ca16_w1_live` from Look up to five placements (or done), `ca16_w2_live` from Look up to W2 done. Every in-room reaction is gated on `_live`.

### Mappings
All new mappings go last. Anjali's existing eight (indices 0-7) keep their indices; new NPCs have their own lists. setGlobal writes literals only (npc-manager.js:1810-1823), hence one mapping per value. Action shapes are apply-actions.js's: `{ "type": "set_costume", "costume": "ross" }`, `{ "type": "clear_costume" }`, `{ "type": "remove_world_item", "item": "<id>", "roomId": "open_plan" }`, `{ "type": "remove_item", "item": "<id>" }`, `{ "type": "hint", "message": "<text>" }`; in a list, remove_world_item goes before remove_item (apply-actions.js:474). Action `condition`s use the strict grammar (global-condition.js:72-127: no parentheses, quoted literals).

**On anjali_rao, appended from index 8 in this order:**

| # | Event | Condition | Effect |
|---|---|---|---|
| 8 | `episode_world_beat` | `data.beatId === 'ross_desk'`, onceOnly | set `ca16_w1_on`, `ca16_w1_live`, `ca16_room_live`, `ca16_desk_show` true; actions set_costume ross; unlockAim `leaver_desk_aim`, unlockTask `clear_ross_desk` |
| 9 | `episode_world_beat` | `data.beatId === 'corner'`, onceOnly | set `ca16_w2_on`, `ca16_w2_live`, `ca16_room_live` true; unlockAim `leaver_desk_aim`, unlockTask `answer_craig`, `deal_with_printout` |
| 10 | `room_entered:open_plan` | none (repeats) | set `ca16_in_op` true |
| 11 | `room_entered:training_room` | none (repeats) | set `ca16_in_op` false |
| 12-31 | `item_dropped:ca16_ross_<item>` ×20 | `data.into === '<receptacle id>' && !globalVars.ca16_w1_placed` | set `ca16_ross_<item>_to` to "box", "folder", "returns" or "waste". The four mug/photo × returns/waste mappings also run the hint "That's Ross's own. It can go home with him." |
| 32-36 | `global_variable_changed:ca16_ross_<item>_to` ×5 | all five `!== ''` and `!globalVars.ca16_w1_placed`, onceOnly | set `ca16_w1_placed` true |
| 37 | `global_variable_changed:ca16_w1_placed` | `value === true`, onceOnly | set `ca16_w1_live` false; actions clear_costume, remove_world_item `ca16_ross_box`, then remove_item for each desk item with action condition `globalVars.ca16_ross_<item>_to === ''` (anything still in the bag) |
| 38 | same | `value === true`, delayMs 300, onceOnly | set `ca16_box_sealed_show` true (after the open box has gone) |
| 39 | same | `value === true && !globalVars.ca16_in_op`, onceOnly | set `ca16_w1_done` true (the learner is in the training room: no goodbye) |
| 40 | same | `value === true && !globalVars.ca16_w1_done`, delayMs 20000, onceOnly | set `ca16_w1_done` true (stall guard for Ross's walk) |
| 41 | `global_variable_changed:ca16_w1_done` | `value === true`, onceOnly | set `ca16_w1_live`, `ca16_room_live`, `ca16_desk_show`, `ca16_box_sealed_show` false; actions clear_costume, remove_world_item for each desk item with condition `_to === ''`, remove_world_item `ca16_ross_box` and `ca16_ross_box_sealed`, remove_item for each desk item with condition `_to === ''` (covers Carry on in the middle of the beat) |
| 42 | same | `value === true && globalVars.ca16_w1_on === true`, onceOnly | completeTask `clear_ross_desk` |
| 43 | `game_loaded` | `globalVars.ca16_w1_placed === true \|\| globalVars.ca16_w1_done === true`, delayMs 4000 | actions clear_costume (backstop) |
| 44 | `game_loaded` | `globalVars.ca16_w1_placed === true && !globalVars.ca16_w1_done`, delayMs 4000 | set `ca16_w1_done` true (a reload during the goodbye skips the rest of it) |
| 45 | `item_picked_up:ca16_client_list` | `data.itemId === 'ca16_client_list' && globalVars.ca16_list_to === '' && !globalVars.ca16_w2_done` | set `ca16_list_to` "held" |
| 46-47 | `item_dropped:ca16_client_list` ×2 | `data.into === 'ca16_handover_folder'` (or `'ca16_conf_waste'`) `&& !globalVars.ca16_w2_done` | set `ca16_list_to` "folder" or "waste" |
| 48 | `item_dropped:ca16_client_list` | `!data.into && globalVars.ca16_list_to === 'held' && !globalVars.ca16_w2_done` | set `ca16_list_to` "" (dropped on the floor: left) |
| 49 | `global_variable_changed:ca16_craig_choice` | `value === 'route' \|\| value === 'join' \|\| value === 'change'`, onceOnly | completeTask `answer_craig` |
| 50 | `global_variable_changed:ca16_list_to` | `value === 'folder' \|\| value === 'waste'`, onceOnly | completeTask `deal_with_printout` |
| 51-52 | `global_variable_changed:ca16_craig_choice` and `:ca16_list_to` | `globalVars.ca16_craig_choice !== '' && globalVars.ca16_list_to !== '' && globalVars.ca16_list_to !== 'held' && !globalVars.ca16_w2_done` | set `ca16_w2_done` true |
| 53 | `global_variable_changed:ca16_w2_done` | `value === true`, onceOnly | set `ca16_w2_live`, `ca16_room_live` false; actions remove_world_item `ca16_client_list`, remove_item `ca16_client_list` with condition `globalVars.ca16_list_to === 'held'` |
| 54 | same | `value === true && globalVars.ca16_list_to === 'held'`, onceOnly | set `ca16_list_to` "kept" |
| 55 | same | `value === true && globalVars.ca16_list_to === ''`, onceOnly | set `ca16_list_to` "found" (Sofia found it later) |
| 56 | same | `value === true && globalVars.ca16_craig_choice === ''`, onceOnly | set `ca16_craig_choice` "gone" |
| 57 | same | `value === true && globalVars.ca16_w2_on === true && globalVars.ca16_craig_choice === 'gone'`, delayMs 500, onceOnly | skipTask `answer_craig` |
| 58 | same | `value === true && globalVars.ca16_w2_on === true && globalVars.ca16_list_to !== 'folder' && globalVars.ca16_list_to !== 'waste'`, delayMs 500, onceOnly | skipTask `deal_with_printout` |
| 59 | `global_variable_changed:ca16_w2_live` | `value === true && !globalVars.ca16_w1_on`, onceOnly | skipTask `clear_ross_desk` (W1 was skipped) |

Notes: Carry on writes the done global without `episode_world_beat` (episode-runner-minigame.js:629-650), so a skipped beat leaves its `_on` false, unlocks nothing and gates every outcome text off. A W2 skipped after W1 was played leaves W2's tasks locked inside an unlocked optional aim; the focused test checks that the aim and the conclusion still close (section 8).

**On ross_garside_intro (training_room):**
- `game_loaded`, delayMs 20000, onceOnly, whenPerceivable, condition `!globalVars.ca16_ross_intro && !globalVars.kit_quiet && !globalVars.ca16_w1_on`: bark the intro line; set `ca16_ross_intro` true.
- `global_variable_changed:kit_quiet`, `value === true && !globalVars.ca16_ross_intro`, onceOnly: set `ca16_ross_intro` true (no bark).
- `global_variable_changed:ca16_ross_intro`, `value === true`, delayMs 4000, onceOnly: walkOut `{ "to": "open_plan" }`. Before the open plan has loaded the far room is refused, so he fades at the doorway (npc-walk.js:535-548); accepted. Hidden state is saved (npc-manager.js:278, 377).
- `global_variable_changed:ca16_w1_live`, `value === true`, onceOnly: setVisible false (guard: never visible while the learner is Ross).

**On ross_garside (open_plan):**
- `global_variable_changed:ca16_w1_placed`, `value === true && globalVars.ca16_in_op === true`, delayMs 1500, onceOnly: walkIn `{ "from": "training_room" }` (spawns out of view behind the west door and walks to his desk, npc-walk.js:526-541).
- `npc_arrived:ross_garside`, `data.owner === 'walk' && globalVars.ca16_w1_placed === true && !globalVars.ca16_w1_done`, onceOnly: actions remove_world_item `ca16_ross_box_sealed`; bark the goodbye line; set `ca16_ross_leaving` true.
- `global_variable_changed:ca16_ross_leaving`, `value === true`, delayMs 3500, onceOnly: walkOut `{ "to": "training_room" }` (a walkOut lets a bark in the same mapping play at once, npc-manager.js:1990-2008, hence the separate mapping after the line).
- `npc_left:ross_garside`, onceOnly: set `ca16_w1_done` true (npc-walk.js:666).

**On craig_pickering:**
- `room_entered:open_plan`, `globalVars.ca16_w1_live === true`, onceOnly, whenPerceivable: bark the W1 line.
- `room_entered:open_plan`, `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk` (repeats, so a reload re-arms): `needs: { "set": { "thirst": 5 } }`.
- `npc_exchange_heard:ca16_cooler_talk`, delayMs 20000, onceOnly, whenPerceivable, condition `globalVars.ca16_w2_live === true && globalVars.ca16_craig_choice === ''`: bark the turn line, targetKnot `ca16_turn`, askCue until `ca16_craig_choice`, askCueMs 45000 (Niamh's pattern, erb:1145-1167).
- `room_entered:open_plan`, delayMs 30000, onceOnly, whenPerceivable, condition `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk && globalVars.ca16_craig_choice === ''`: bark the standalone fallback line, same knot and ask cue.
- `game_loaded`, delayMs 4000, condition `globalVars.ca16_w2_live === true && globalVars.ca16_craig_choice === '' && globalVars.heard_ca16_cooler_talk === true`: the turn bark and ask cue again. A second `game_loaded` with `!globalVars.heard_ca16_cooler_talk`: the fallback bark and ask cue.
- `exchanges: [{ "with": "sofia_marchetti", "knot": "ca16_cooler_talk", "topic": "cooler", "requireGlobal": { "ca16_w2_live": true } }]`. Craig has the lower id, so his line is read first; the line the learner must not miss is his (NPC_NEEDS_SYSTEM.md, Exchanges).

**On sofia_marchetti:**
- `room_entered:open_plan`, `globalVars.ca16_w2_live === true && !globalVars.heard_ca16_cooler_talk`: `needs: { "set": { "thirst": 5 } }`.
- `global_variable_changed:ca16_list_sofia`, `value === true && globalVars.ca16_list_to === '' && !globalVars.ca16_w2_done`, onceOnly: `needs: "suspend"`, `patrolOverride: { "targetTile": <tile in front of the copier>, "speed": 90 }`.
- `npc_arrived:sofia_marchetti`, `data.owner !== 'needs' && globalVars.ca16_list_sofia === true && globalVars.ca16_list_to === '' && !globalVars.ca16_w2_done`, onceOnly: actions remove_world_item `ca16_client_list`; bark the find line; set `ca16_list_to` "found".
- `npc_arrived:sofia_marchetti`, `data.owner !== 'needs' && globalVars.ca16_list_sofia === true`, delayMs 4000, onceOnly: `needs: "resume"` (also covers the learner taking the list while she walks).

**On samira_nawaz:**
- `room_entered:open_plan`, `globalVars.ca16_w1_live === true`, onceOnly, whenPerceivable: `needs: "suspend"`, patrolOverride to the stairwell door tile, bark "Sorry, I need to take this."
- `npc_arrived:samira_nawaz`, `data.owner !== 'needs' && globalVars.ca16_w1_live === true && globalVars.ca16_in_op === true`, onceOnly: set `ca16_saw_samira_call` true.
- `npc_arrived:samira_nawaz`, `data.owner !== 'needs'`, delayMs 25000, onceOnly: `needs: "resume"` (walks home).

### Chatter
New pool `ca16_open_plan` on Craig, Samira and Sofia, `requireGlobal: { "ca16_room_live": true }` (true in W1 and W2 only; every pool line reads fine said within Ross's hearing). The pool does not use `kit_quiet`, which is true for the whole kiosk run (Anjali mapping 1 sets it, 5 and 6 clear it). kit_quayholt pools are unchanged.

### Timers (appended after the five at erb:74)
| id | startOnGlobal | ms | condition | effect |
|---|---|---|---|---|
| `ca16_w1_t_cap` | `ca16_w1_on` | 150000 | `!globalVars.ca16_w1_placed` | set `ca16_w1_placed` true |
| `ca16_w2_t_sofia` | `ca16_w2_on` | 90000 | `globalVars.ca16_list_to === '' && !globalVars.ca16_w2_done` | set `ca16_list_sofia` true |
| `ca16_w2_t_craig` | `ca16_w2_on` | 110000 | `globalVars.ca16_craig_choice === ''` | set `ca16_craig_choice` "gone" |
| `ca16_w2_t_done` | `ca16_w2_on` | 120000 | `!globalVars.ca16_w2_done` | set `ca16_w2_done` true |

The caps hold across a reload. A started startOnGlobal timer's run time is saved in every sync (scenario-timer-dispatcher.js exportState, state-sync.js:573-579), and on reload it resumes on the game clock's timeline (dispatcher constructor, the `alreadySet` branch). Any global change requests a sync within 1.5 s (state-sync.js:28-29), and Look up writes `_on`, so the start is saved almost at once. Time the page is closed does not count, since the clock resumes from its saved elapsed time, and a reload adds at most the time since the last sync. A reload in the first 1.5 s after Look up restarts the cap from the reload, which is acceptable. A timer whose setGlobal keys already hold their target is skipped at init. So 150 s is 150 s of play, whatever the reloads.

### awarenessEpisode.stepAways (found_stick at erb:821-832 kept)
- `{ "id": "ross_desk", "after": "mistake", "event": "episode_world_beat", "readyGlobal": null, "doneGlobal": "ca16_w1_done", "pickedKey": "rossDeskPicked", "strings": "worldBeat", "resumeOnDone": true, "facilitated": false }`
- `{ "id": "corner", "after": "play", "event": "episode_world_beat", "readyGlobal": null, "doneGlobal": "ca16_w2_done", "pickedKey": "cornerPicked", "strings": "worldBeatCorner", "resumeOnDone": true, "facilitated": false }`

### Strings (text, not voiced)
- `worldBeatHeading` "Ross's desk"; `worldBeat` "Friday afternoon. You're Ross for a minute: twelve years here, and HR at four. Clear your desk."; `worldBeatWaiting` "Still at Ross's desk. Carry on whenever you like."
- `worldBeatCornerHeading` "Out in the office"; `worldBeatCorner` "The office is busy. Have a look round before the next part."; `worldBeatCornerWaiting` "Still out in the office. Carry on whenever you like."
- No `ReadyWait` strings: both beats have no ready global.
- `flipMontageWorld` (section 4 E2), every entry gated on `globalVars.ca16_w1_on === true`. Ids `room_stick`, `room_pass`, `room_notes` (no clash with card beat ids). Options in this order, first match wins:
  - room_stick, situation "Ross's USB stick":
    - box (unsafe): "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe, and on Monday he starts at a competitor."
    - folder (safe): "The stick went in the handover folder. His successor rang the right people on day one, and IT wiped the stick afterwards."
    - returns (safe): "IT wiped the stick and passed the notes to his successor. Nobody had to chase anything."
    - waste (unsafe): "The stick was shredded with the confidential waste. Nothing leaked, but his successor spent the week rebuilding a contact list that already existed."
    - "" (unsafe): "The stick sat on Ross's empty desk all week. Anyone walking past could have picked it up."
  - room_pass, situation "Ross's pass":
    - box (unsafe): "Ross's pass went home in his box. Security had cancelled it on his last day, but a pass that looks like it works is still a way past reception for whoever ends up holding it."
    - folder (safe): "The pass ended up in the handover folder. His manager took it down to security. No harm done, just a detour."
    - returns (safe): "Ross's pass went back with the IT and security returns, and that was the end of it."
    - waste (unsafe): "The pass went in the confidential waste. It was cancelled already, and security only got it back when the bin was emptied."
    - "" (unsafe): "Ross's pass sat on his desk all week. Security had cancelled it, but anyone could have clipped it on and followed someone through the door."
  - room_notes, situation "Ross's handover notes":
    - box (unsafe): "The handover notes went home with Ross. His successor started from nothing and had to ring him twice at his new job."
    - folder (safe): "The handover notes reached his successor, who picked up every account without a gap."
    - returns (safe): "The notes went to IT with the returns. Someone worked out what they were by Wednesday and sent them on."
    - waste (unsafe): "The handover notes were shredded. His successor spent the week asking clients things Ross had already written down."
    - "" (unsafe): "The handover notes sat on the empty desk until his manager found them on Thursday."
- conceptPanel (debrief-view.js:443-447 already filters entries on `condition`, fail closed). After "What insider risk means":
  - "Ross's desk", condition `globalVars.ca16_w1_on === true && globalVars.ca16_ross_usb_to !== 'box' && globalVars.ca16_ross_usb_to !== '' && globalVars.ca16_ross_pass_to === 'returns'`: "From Ross's chair, the stick felt like his: twelve years of his contacts. The notes on it were the firm's, so they went to whoever takes the work on, and his pass went back. His mug and photo were his to take. Leaving well means sorting what's yours from what's the firm's."
  - "Ross's desk", condition `globalVars.ca16_w1_on === true && globalVars.ca16_ross_usb_to === 'box' || globalVars.ca16_w1_on === true && globalVars.ca16_ross_usb_to === '' || globalVars.ca16_w1_on === true && globalVars.ca16_ross_pass_to !== 'returns'`: "From Ross's chair, keeping things felt reasonable: his contacts, his twelve years, and nobody said otherwise. That is how most data leaves a firm: carried out by someone who meant no harm. Client notes go to whoever takes the work on, the pass goes back to security, and only what's personal goes home in the box."
  - "Seen, said, true" becomes two entries. Condition `globalVars.ca16_saw_samira_call === true`: "You saw Samira take a call by the stairwell door. What people saw of her that week was her in early, taking calls, visiting HR. What was said was that she was leaving with Ross. What was true was that her father was in hospital all week. Unusual is not the same as wrong, and a kind word comes first." Condition `!globalVars.ca16_saw_samira_call`: the existing text unchanged.
  - "At the cooler", four entries on `globalVars.ca16_w2_on === true && globalVars.ca16_craig_choice === '<v>'`: route "You sent Craig's theory to the right place: a manager, not the cooler. Sofia had already said she couldn't talk about anyone's situation, which is the HR answer, not a yes."; join "You added to Craig's theory at the cooler. Sofia's 'I can't talk about anyone's situation' was the HR answer, not a yes, and the theory was wrong."; change "You changed the subject. It didn't spread through you, though pointing Craig to his manager would have stopped it."; gone "Craig wandered off before you answered. If someone shares a theory about a colleague, point them to a manager, not the cooler."
  - "The copy on the printer", four entries on `globalVars.ca16_w2_on === true && globalVars.ca16_list_to === '<v>'`: folder "The spare client list went in the handover folder, where his manager wanted it."; waste "The spare client list went in the confidential waste. A duplicate, so that's fine."; found "Sofia found the client list on the copier and took it to Ross's manager. A client list left on a copier is for anyone who walks past."; kept "You still had the client list when the moment passed. A client list belongs with its owner's manager or in confidential waste, never in your bag."
- The brief's stage sentence (erb:751 and the matching scenario_brief at erb:5) gains "with a couple of moments out in the office"; `durationTargetMin` (erb:452) becomes 20. Done last (section 10).

### Objectives (M5 lesson from ca15 27d2e8ae6)
A second aim, separate from the conclusion: `leaver_desk_aim`, title "Out in the office", description "A couple of moments out in the open plan, away from the kiosk.", `status: "locked"`, `order: 1`, no `missionConclusion`, no `concludeRequires`. Tasks, all `optional: true`, `status: "locked"`: `clear_ross_desk` "Clear Ross's desk: stand by a box, then use an item from your bag", `answer_craig` "Answer Craig at the cooler", `deal_with_printout` "Deal with the printout on the copier". Unlocked by `unlockAim` and `unlockTask` (Anjali 8 and 9, as ca15 erb:1070), completed or skipped by Anjali 42, 49, 50, 57-59. `leaver_week_aim` is untouched.

## 3b. Other files
- Ink (scenarios/ca16_insider_risk/ink), each per README_ink_best_practices.md (exit options, no fall-through, a `#delivery:` tag per voiced line, no printed variables, no stage directions in spoken text); anjali_rao.ink unchanged:
  - `ross_garside.ink`: `start` (greeting), choices "How's the last week going?" (his reply) and "See you, Ross." (exit line).
  - `craig_pickering.ink`: `ca16_cooler_talk` (four lines, Sofia's prefixed `Sofia:`; sets `heard_ca16_cooler_talk` as Niamh's exchange does), `ca16_turn` (three choices, each sets `ca16_craig_choice` and gets one reply), `start` (re-entry line).
  - `samira_nawaz.ink`: one choice "Ask how her week is going", sets `ca16_samira_asked`; re-entry line once asked. No suspicion choice.
  - `sofia_marchetti_ca16.ink` (scenario-local; her pre/post ink is untouched): re-entry line only.
- mission.json: "about 17 minutes" becomes "about 20 minutes" (after fix/ca-fictional-copy lands).
- scenarios/ca16_insider_risk_defend: no change (owner question 3).
- Office kit: office_kits/episodes.json has ca16 as `handAuthored: true`, so generators leave the erb alone; add the open-plan note to its row. Rebuild the key ledger after the Anjali appends: `python3 planning_notes/phishing_and_social_engineering/awareness/apply_training_room.py --rebuild-ledger ca16_insider_risk` (flag at apply_training_room.py:44-45) and commit `office_kits/ledger/ca16_insider_risk.json`.
- Room build: scripts/room_gen/build_aw_rooms.py: generalise `build_open_plan(out_dir, tiles_dir)` (:294, Tarrowby constants :225-226) to take a company, and add a `quayholt_open_plan` target (room_lw_accounts layout, Quayholt shell, aw_logo_quayholt1, binder shelves, filing cabinet, notice board, blinds, plants, the closed stairwell door with exit_sign1, the map's own copier). room_lw_accounts.json is not touched (lab_physical_pentest uses it). `--check` (:320) must still report Tarrowby's open plan unchanged. core/game.js: load the new tilemap and image beside the Tarrowby open plan's lines (:262, :377). test/js/desk-footprints.test.mjs: add `room_quayholt_open_plan.json` to the allowed set at :117 with a comment like ca15's at :116. Lighting via the mission-room-lighting skill, ca15's open-plan config.

## 4. Engine work

Two small additions. The costume swap needs none.

### Costume (existing, no code)
`disguises` plus `set_costume` / `clear_costume` (apply-actions.js:433-441; systems/costume-actions.js) swap the avatar and record `pp_disguise`; game.js:1988-1993 re-dresses after a reload; `removeCostume` restores the chosen avatar. ca16 has no wearables, so sync stores `pp_disguise` like any global (game.rb merge_global_variables!, wearables.rb:36-41). No gate reads `pp_disguise`. The primary clear runs at five placements (Anjali 37) and again at done (41). The `game_loaded` backstop (43) runs at 4000 ms, after the async re-dress has finished, so it cannot run while the atlas swap is in flight and be undone by it (player-costume.js:139-188). costume-actions.js and player-costume.js are not edited.

### E1. Receptacles: "Put in <label>"
- Object field `receptacle: { label: string, radius?: number (tiles, default 1.25), accepts?: [needsTag] }`. New `public/break_escape/js/systems/receptacle-drop.js` (pure, no imports, like table-drop.js): `pickReceptacle(roomObjects, point, tag)` returns the nearest visible, active receptacle in the player's room within its radius that accepts the tag (no `accepts`: any), or null.
- Menu, smallest form: rename the body of `inventoryMenuFor` (inventory-menu.js:96-160) to an inner function and wrap it once. When the item is droppable and `pickReceptacle` finds one, splice `{ id: 'put', label: 'Put in ' + label }` immediately before the existing `drop` entry; every other entry and its order stay as they are. No change inside the inner function's branches, so PEN01's dispenser and fridge entries are untouched. Add `put` to the actions map and an icon to `inventoryMenuIcon` (or let it fall through to none). A greyed "Drop here" (doorway reason) does not grey "Put in". The label is set as text (textContent), never HTML.
- Drop (item-drop.js): "Put in" removes the item through `window.sendInventoryRemove` (apply-actions.js:40-74, retries) with no `usedOn`; the server takes it straight to `remove_inventory_item!` (games_controller.rb:1518-1533), so no Ruby change. It places no world object, registers no needs magnet, plays the drop sound, toasts "Put in <label>." and emits `item_dropped:<itemId>` `{ itemId, tag, roomId, into: <receptacle id>, x, y }`. Placement is unscored and best effort under the cheat policy.
- Harness copy list: add `'systems/receptacle-drop.js'` to test/js/helpers/lock-step-real-stack.mjs:29, the only list that copies item-drop.js. The interaction harnesses load inventory-menu.js from disk via test/js/fixtures/inventory-menu-url.mjs and need nothing.
- Schema: `receptacle` object property in scripts/scenario-schema.json (validator-schema-known-keys). Run the validator once on a `data.into` condition; there is no event-data whitelist, so expect no change there.
- Tests: `test/js/receptacle-drop.test.mjs` (nearest wins, radius edge, accepts filter, other room ignored, hidden or removed receptacle ignored); inventory-menu.test.mjs ("Put in Ross's box" sits just before "Drop here" in range, absent out of range, entry order otherwise identical, greyed drop leaves put enabled); item-drop.test.mjs (a put emits `into`, saves no room object, registers no magnet, calls sendInventoryRemove once). lab_physical_pentest's droppables have no `receptacle`, so their menus are byte-identical; test/fixtures/files/ops_unchanged/core_lab_physical_pentest.json stays untouched.

### E2. Montage lines from world beats
- `strings.flipMontageWorld: [{ id, situation, condition?, options: [{ id, safe, condition, line }] }]`, beside `flipMontageByChoice`. `montageProps(episode, choices, { globals, evaluate })` (episode-model.js:970) appends one beat per entry after the card beats. An entry whose own `condition` does not hold is skipped before its options are read; otherwise the first option whose condition holds is shown; none holds, skipped; a malformed condition fails closed. Rendered like a card beat. Entry ids must not clash with card beat ids (`lines` is keyed by id).
- episode-model.js takes the evaluator as an argument, so it gains no import. The runner passes `globals` and `evaluateActionCondition`, which it already loads through debrief-view.js:43; every harness list that copies the runner already lists global-condition.js. No copy-list change. E2 reads only, so it writes nothing to player_state.
- Tests: montageProps with and without globals; an entry-level condition false skips the entry (a skipper sees no room lines); "" as its own option; a malformed condition; order (cards first).

## 5. player_state sync
Delta-only. Everything new is a fixed set of scalar globals, each written a few times per run; no array or object global grows, and no state is re-sent whole. `ca16_in_op` flips on each crossing between the two rooms (one boolean delta per crossing). Timer state rides the existing scenarioClock block. NPC visibility (two Ross records) uses the existing `npcVisibility` map with two fixed keys. E1 posts one inventory remove per put. E2 writes nothing.

## 6. Voiced lines

25 new, 0 re-voiced (Anjali, Darren and Niamh unchanged). Player choice text, kiosk strings, Examine text, hints, panels and the montage are text, not voiced. No line prints a variable or carries a stage direction. The npc-dialog-review skill runs on these 25 lines only, before any voicing request; changed lines go back through it.

| # | Speaker | Where | Text |
|---|---|---|---|
| 1 | Ross Garside | ross_garside_intro mapping bark | Last week, then. Twelve years, and it all fits in one box. |
| 2 | Ross Garside | ross_garside mapping bark (goodbye) | That's me, then. Mind how you go. |
| 3 | Ross Garside | ross_garside.ink `start` | Can't stop long. HR at four, then that's me. |
| 4 | Ross Garside | ross_garside.ink `last_week` | Strange. Twelve years of work, and you hand it over in an afternoon. |
| 5 | Ross Garside | ross_garside.ink `goodbye` | Look after yourself. |
| 6 | Craig Pickering | craig mapping bark (W1) | Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it. |
| 7 | Craig Pickering | craig_pickering.ink `ca16_cooler_talk` | Ross and Samira, both in with HR this week. Same new job, d'you reckon? |
| 8 | Sofia Marchetti | craig_pickering.ink `ca16_cooler_talk` | I can't talk about anyone's situation, Craig. You know that. |
| 9 | Craig Pickering | craig_pickering.ink `ca16_cooler_talk` | That's a yes, then. |
| 10 | Sofia Marchetti | craig_pickering.ink `ca16_cooler_talk` | And don't go reading anything into that. |
| 11 | Craig Pickering | craig mapping bark (turn) | She'd know, wouldn't she? What do you reckon? |
| 12 | Craig Pickering | craig mapping bark (fallback) | You heard? Ross and Samira, both in with HR this week. Bet they're off to the same place. What do you reckon? |
| 13 | Craig Pickering | craig_pickering.ink `ca16_turn_route` | Fair enough. Wasn't going to say anything anyway. |
| 14 | Craig Pickering | craig_pickering.ink `ca16_turn_join` | Right? Two in one week. Can't be a coincidence. |
| 15 | Craig Pickering | craig_pickering.ink `ca16_turn_change` | Ha. Fine, back to work. |
| 16 | Craig Pickering | craig_pickering.ink `start` (re-entry) | Water's warm again. Somebody should report it. |
| 17 | Craig Pickering | chatter `ca16_open_plan` | Is it Friday yet? Oh, it is. |
| 18 | Craig Pickering | chatter `ca16_open_plan` | Anyone want a brew? |
| 19 | Sofia Marchetti | sofia mapping bark (find) | Someone's left a client list on the copier. I'll put it with Ross's handover. |
| 20 | Sofia Marchetti | sofia_marchetti_ca16.ink `start` | Just passing through. Busy afternoon. |
| 21 | Sofia Marchetti | chatter `ca16_open_plan` | Just topping up my water. |
| 22 | Samira Nawaz | samira mapping bark (W1) | Sorry, I need to take this. |
| 23 | Samira Nawaz | samira_nawaz.ink `ask_week` | Bit of a week. Thanks for asking. |
| 24 | Samira Nawaz | samira_nawaz.ink `start` (re-entry, once asked) | Thanks again. I'm all right. |
| 25 | Samira Nawaz | chatter `ca16_open_plan` | Back in a minute. |

Player choices (text only): Ross "How's the last week going?", "See you, Ross."; Craig "If you're worried about something, take it to your manager. Not the cooler.", "Yeah, I'd heard that too.", "No idea. Anyway, how's your week?"; Samira "Ask how her week is going".
Every pool line is heard: the pool runs only while `ca16_room_live` is true. New voices: Ross, Craig and Samira need VOICE_CAST.md entries (to AC0); Sofia keeps Despina. Voicing after the npc-dialog-review pass, with the usual word-cap check.

## 7. Art
New, each needing its own yes (ASSETS.md items 1-4): ross_garside, craig_pickering and samira_nawaz (pixellab-character-pipeline: walk atlas with the stock six plus seated frames, headshot, four talk inits, talk plus visemes --from-talk), and the 400x400 open-plan chat background (last, after dressing and lighting). The room map is scripted from existing tiles. Ross's atlas needs seated frames, because seating.js:345 cannot seat a costume sprite without them. Custom poses are held (owner question 4). Placeholders until each yes: male_office_worker_v2 (both Ross records and the costume), male_nerd_v2 (Craig), a generic female atlas other than the tester's avatar for Samira.

## 8. Verification

Commit your own files before running tests; fixes go in follow-up commits.
- Validator on ca16_insider_risk and the focused scenario (`--skip-ink --no-graph` during slices, a full run at the end): zero errors.
- Ink: compile the four new ink files; dialoguelint on scenarios/ca16_insider_risk/; add routes for Ross, Craig, Samira and Sofia to the ca16 routes in scripts/ink_runtime_check and run every ca16 route (maxRun 9) before any hash; reopencheck; tagdiff against main.
- Mappings: `tools/check_mapping_index_drift.rb main` before any hash (Anjali 0-7 unchanged, all new ones last or on new NPCs). Timers appended.
- Unit tests: E1 and E2 as in section 4; `scenario_ending_bypass_test` must pass for ca16 (the new aim is not the conclusion and its skips cannot close it); the objectives test for a skipped W1 then a played W2, and a played W1 then a skipped W2 (the conclusion still completes, the optional aim does not block it); then `bin/test-js` (MERGE_BATCH=1), including desk-footprints.test.mjs, social-awareness-office-kit.test.mjs and the episode-runner suites.
- Focused test scenario `scenarios/test_receptacle_drop`: one room, two receptacles (one with `accepts`), three droppable items, a mapping bark per `into`, a mini episode with a world beat after mistake and a `flipMontageWorld` entry (gated on its beat's `_on`), and a `disguises` costume set on the beat and cleared on done. Grep Hacktivity test/ before naming it, in case of a clash.
- Rails: no Rails change; run the scenario-loading tests that cover ca16; bin/rubocop on any Ruby touched.
- PEN01's run list (lab_pp_routes r1-r6 and `node --test test/js/ops-unchanged-validator.test.mjs`) runs only if costume-actions.js or player-costume.js is edited. This plan edits neither; if a later fix does, that list joins this section. lab_physical_pentest's scenario.json.erb, its ink and its ops_unchanged fixtures are not edited.
- Live proof, real path, no helpers standing in for the game: a keyless server from this worktree on a port in 3400-3499; a fresh game via new-game.sh / new-game.rb only (no Mission rows, no seeds, no db:create, schema:load, migrate, reset, drop or setup, no edits to any game row); BE_SPRITE set to an avatar that is not a placeholder, and the owner's pick restored afterwards; throttleFps(20) if headless physics lags. Each step screenshotted and viewed by the orchestrator:
  a. Ross's intro bark and walk east (a doorway fade before the open plan has loaded is expected); with the kiosk opened inside 20 s, no bark and he leaves.
  b. The focused scenario: put, receptacle range, accepts filter, the montage entry, the costume on and off.
  c. W1 started while the learner is still in the training room: the desk items appear on entry; the learner wears Ross; "Put in <label>" shows only in range; across runs each item goes into a different receptacle; the personal-item hint; Craig's bark; Samira's walk to the stairwell door and back, and her one choice.
  d. Reload mid-W1: still Ross, placed items stay placed, the cap does not restart. Reload after the goodbye: own avatar, one screenshot each side. Carry on before Look up: no costume, no items, no room lines in the montage, no Ross panel. Carry on after Look up: costume off, items gone.
  e. W1 end in the open plan: costume off, sealed box, Ross walks in, takes it, says goodbye, walks out west, then the kiosk returns. W1 end with the learner in the training room: no goodbye, kiosk at once.
  f. The montage's three room lines match the drops, including an unplaced item.
  g. W2: the exchange in earshot; Craig's turn bark and ask cue; the fallback when the exchange is missed; each choice across runs; the printout into the folder, into the waste, held to the end, dropped on the floor, and left (Sofia walks to the copier and finds it); reload mid-W2. After W2, walking into the open plan triggers no exchange, no Craig ask and no pool line.
  h. W3 Niamh unchanged; debrief panels follow the globals; a skipper sees none of the room panels; the twin unchanged.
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

Risks: two world beats plus the post-defend beat in one episode (no episode has run two yet); two records for one character (Ross), kept apart by visibility; the exchange depends on two needs-driven NPCs meeting at the cooler (the fallback covers it); the goodbye depends on a walk-in across a door (the 20 s guard covers a stall); pace.

Owner questions:
1. Pace: allow about 20 minutes, or cut the kiosk Samira card (she is now seen in the room) to land near 18.5?
2. Printer beat placement: it sits after "Their seat", before the concern form, because a step-away cannot sit inside the defend stage. Accept, or ask for an engine split point after the concern form (not planned)?
3. The defend twin: keep one room, or add the open plan with the cast as ambient only?
4. Held poses: phone, drink and use poses for Ross, Craig and Samira. Stock, or on hold?
5. Art: each of ASSETS.md items 1 to 4 needs its own yes.
6. The goodbye scene: when the desk is done, you become yourself again and watch Ross come back to his desk, take his sealed box, say "That's me, then. Mind how you go." and leave, before the kiosk returns. Accept?
7. Craig is fixed in the names register (BRAND_SET.md:360) as a white Bristol man, which duplicates Darren's accent. Keep him (with a different Gemini voice from Darren's Orus), or change the register before his concept art?

Merge order: fix/ca-fictional-copy lands on main first. Then merge main into this branch and re-run the ca16 routes. The edits to the brief and scenario_brief (erb:751, erb:5), `durationTargetMin` and mission.json's "about 20 minutes" are the build's last commit, so a conflict with feat/ca02-inbox-hint-layer or the copy branch on those lines is one small rebase.

Build order (each slice leaves the game working; commit each; tests after the commit):
1. Room: build_aw_rooms.py target, game.js loads, desk-footprints, open_plan and connections, dressing. Validator, render, a live walk.
2. E1 receptacles: module, menu wrapper, drop, schema, tests, harness copy list, focused scenario, live proof.
3. E2 montage: code, tests, focused scenario montage, live proof.
4. W1 with placeholders: disguises, both Ross records, items, receptacles, Anjali 8, 10-44, timers, stepAway, Craig's and Samira's W1 reactions, strings, the new aim. Ledger rebuild. Ink routes; live proof including reloads and Carry on.
5. W2: exchange, Craig's turn and fallback, printout, Sofia's find, Anjali 9, 45-59, timers, stepAway, debrief panels. Live proof including a reload mid-W2.
6. npc-dialog-review on the 25 lines; fixes; ink routes again.
7. Art after each yes; swap the sprite keys; lighting; then the chat background.
8. Voicing (via AC0), word-cap check.
9. Playtests: scripted (Haiku) plus one blind (Sonnet), each scoring the CA fun and USP rubric (tmp/handover/ac0/CA_FUN_USP_RUBRIC.md: 13 heuristics F1-F6, O1-O4, A1-A2, P1, each 0-3; release bar no item at 0, total at least 26 of 39, Accuracy at 3 on every checkable item) with evidence lines and usefulness rows. Expected movement: F3 agency up (W1 and W2 choices change the montage, barks, Sofia's find and the debrief); F4 living world up once the three sprites land (one step lower with placeholders); O1 up (the learner sits in the insider's chair and the wrong choice is written to feel reasonable); O2 holds, with Ross's reasoning in his own words; P1 up (data handling and the rumour habit practised in the room after the cards); F1 up a little (Ross's intro); F5 at risk at about 20 minutes. Then trailer r3.
10. Last commit: the brief, scenario_brief, durationTargetMin and mission.json edits; routes; hash.
