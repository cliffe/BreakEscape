# ca16 Insider risk (Quayholt Insurance): design r1 build plan

Episode: scenarios/ca16_insider_risk (full) and scenarios/ca16_insider_risk_defend (twin). Branch feat/ca16-design-r1. Plan only. Facts marked "verify" were inferred, not read.

## 1. Goal and the owner's picks

The episode plays almost entirely in the kiosk; the four people it is about exist only as card text. This build moves three beats into a walkable two-room office and puts Ross, Craig and Samira in it.

- p1 A: "Ross's desk as a step-away after the mistake, before the flip." The reply board ("Their seat") stays.
- p2 C: "A and B both": a print-and-forget printout to deal with, and Craig repeating his theory at the cooler.
- p3 A: "Ross and Craig as NPCs, Samira seen but not questioned."
- p4 B: "an open-plan second room, as ca15 does." Owner: "Scenarios that play out in multiple rooms will feel less boxed in."
- p5 A, owner note: remove every ", a fictional firm". That edit and the "authorised exercise"/"red team" JSON replacements happen on fix/ca-fictional-copy, not here. Ink check: no ca16 ink line (full, defend, or the Quayholt kit ink) contains "authorised exercise", "red team", "fictional" or "Break Escape". The only hit is a comment, anjali_rao.ink:5 ("She frames the exercise"), which is not shown to players. This build adds no such phrase.
- p6 A: hold trailer r2; once p1 to p3 are built, write r3 around the in-room shots (section 8).

## 2. Player experience, beat by beat

Stages stay brief, mistake, flip, play, defend, debrief. Three step-aways now (the engine allows one per stage, `episode-model.js` stepAwayBeats): W1 after mistake, W2 after play, W3 after defend (Niamh, as now).

1. Brief and Anjali (training room, unchanged).
2. Mistake (kiosk, unchanged): five unscored cards (Reuben's login, Craig's rumour, the offer, Ross's export, Samira).
3. **W1 "ross_desk" (open plan, about 1.5 to 2 min).** The kiosk says Ross could use a hand. The learner walks east into the open plan. Ross is at his desk with a box, a tray and an IT returns box beside it. He says he has his exit chat with HR in ten minutes and asks the learner to finish packing: "Anything mine in the box, anything the firm's where it goes." Five things on the desk: his mug, a photo, a USB stick of "my account notes", his pass, the handover sheet. With their hands, the learner picks each one up, carries it, and drops it into one of three receptacles. Ross reacts to each drop in his own voice, making his case without being a villain ("That's just my notes. Twelve years of them." / "Fair enough. I suppose they're the firm's."). This is the insider's seat: the favour looks harmless from where he sits. Meanwhile Samira gets up from her desk, phone to her ear, and goes out through the stairwell door; she comes back a minute later. If the learner talks to her, the only choice is "Ask how her week is going" ("Bit of a week. Thanks for asking."). Craig is at the cooler with ambient chatter only. Ross then sends his handover list to the printer and leaves for HR (walkOut, as in ca12). Done when all five items are placed, or after a timer (items left on the desk count as "left").
4. Flip montage (kiosk): the five card lines as now, plus three room lines read from the W1 globals: the USB stick, the pass and the handover sheet. Each shows where that item ended up, for example "The stick went home in Ross's box. Nobody meant harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe."
5. Their seat (kiosk, unchanged): the reply board.
6. **W2 "corner" (open plan, about 1.5 min).** The kiosk says the office is busy. In the open plan, Craig and Darren are at the cooler. The learner overhears a short exchange: Craig repeats his theory about Samira and Ross, and Darren is unsure. Craig turns to the learner, and the ink gives three choices: point him to the right person ("If you're worried, take it to your manager, not the cooler"), join in, or change the subject. Ross's client list is still on the printer tray, unfetched, because the print habit forgot it. The learner can carry it to the handover tray or the confidential waste, or leave it. If it is left, Darren finds it after a timer and puts it in the confidential bin with a no-blame bark. Samira walks past with a coffee. Done when Craig is answered and the printout is resolved, or on a timer.
7. Defend (kiosk, unchanged): the concern form, then the scored inbox.
8. W3 Niamh step-away (training room, unchanged).
9. Debrief: the existing panels, plus conditional conceptPanel entries for Ross's desk, Craig and the printout. Anjali signs off as now.

Pace: target goes from 17 to about 20 min. The existing durationTargetMin becomes 20. An owner question asks whether to trim a kiosk card to claw time back.

## 3. Changes by file

### scenarios/ca16_insider_risk/scenario.json.erb
- `rooms.open_plan`: new room, type `room_quayholt_open_plan`, door_sign "Open-Plan Office", connections `{ "west": "training_room" }`, lighting copied from ca15's open plan (one point light), chatBackground once item 5 of ASSETS exists (until then none, as ca15). training_room gets `"connections": { "east": "open_plan" }` (verify that room_aw_quayholt has an east door like room_aw_tarrowby, since both are built from room_uni_seminar; if it doesn't, add one in build_aw_rooms.py, which re-pins the office-kit map test).
- NPCs in open_plan: `ross_garside` (storyPath ink/ross_garside.json, voice to cast, Northern English (north-east)), `craig_pickering` (ink/craig_pickering.json, voice to cast, Bristol), `samira_nawaz` (ink/samira_nawaz.json, voice to cast, British Pakistani, Midlands or as the owner picks). Craig and Samira get needs (thirst, work) with needsRooms [open_plan] and a chatter pool `ca16_open_plan` (kit_quiet gated, like kit_quayholt). Samira also gets a short routine on W1: a patrol to the stairwell door and back, then her desk, started by start_patrol on the W1 beat.
- Objects in open_plan: ross_desk props; `ca16_ross_mug`, `ca16_ross_photo`, `ca16_ross_usb`, `ca16_ross_pass`, `ca16_ross_handover`, each takeable and droppable with a needsTag and revealOnGlobal `ca16_w1_on` (so they appear only for the beat and never earlier); receptacles `ca16_ross_box`, `ca16_handover_tray`, `ca16_it_returns` (receptacle field, section 4) with spriteVariants that show them filling; producer `ca16_copier` (photocopier1, affordance satisfies work, revealOutput) and its slot `ca16_client_list` (notes1, outputOf ca16_copier, takeable, droppable); `ca16_conf_waste` receptacle (hq_confidential_bin1); a cooler `ca16_op_cooler` (water_cooler1, thirst, chatter ca16_open_plan); desk PCs for Craig and Samira (work); the stairwell door prop.
- Ross: habits.print `{ forgetChance: 1 }`. A mapping on `conversation_closed:ross_garside` (condition ca16_w1_packed) sends `needs.print { producer: "ca16_copier", forget: true }`, and then walkOut.
- globals (fixed size, set once each, so the synced state does not grow): `ca16_w1_on`, `ca16_w1_done`, `ca16_ross_usb_to`, `ca16_ross_pass_to`, `ca16_ross_handover_to`, `ca16_ross_mug_to`, `ca16_ross_photo_to` (each "" / "box" / "tray" / "returns" / "left"), `ca16_samira_asked`, `ca16_w2_on`, `ca16_w2_done`, `ca16_craig_choice` ("" / "route" / "join" / "change"), `ca16_list_to` ("" / "tray" / "waste" / "left").
- timers (new, appended to the end of the array): `ca16_w1_t_done` (startOnGlobal ca16_w1_on, 150000 ms: unset items become "left", sets ca16_w1_done); `ca16_w2_t_list` (startOnGlobal ca16_w2_on, 60000: Darren fetches it if still "", sets "left"); `ca16_w2_t_done` (startOnGlobal ca16_w2_on, 100000: sets ca16_w2_done).
- eventMappings, appended LAST on each NPC that owns them (new NPCs own most of them; Anjali's and the kit NPCs' arrays only get new entries at the end): `episode_world_beat` with `data.beatId === 'ross_desk'` sets ca16_w1_on, start_patrol samira_nawaz; the same with `'corner'` sets ca16_w2_on and starts the Craig and Darren exchange; `item_dropped:ca16_ross_<item>` with `data.into === '<receptacle>'` sets `ca16_ross_<item>_to` and Ross's bark (15 mappings, one per item and receptacle; or 5 with a computed value if the mapping grammar allows it, verify); a mapping that sets ca16_w1_done when all five are set; `item_dropped:ca16_client_list` into the tray or the waste; `npc_print_uncollected:ross_garside` (log only); Craig's ink sets ca16_craig_choice; a mapping that sets ca16_w2_done when both are set. Run tools/check_mapping_index_drift.rb main before sending a hash.
- awarenessEpisode.stepAways: add `{ id: "ross_desk", after: "mistake", event: "episode_world_beat", doneGlobal: "ca16_w1_done", pickedKey: "rossDeskPicked", strings: "worldBeat", resumeOnDone: true, facilitated: false }` and `{ id: "corner", after: "play", ..., doneGlobal: "ca16_w2_done", pickedKey: "cornerPicked", strings: "worldBeatCorner", resumeOnDone: true, facilitated: false }`. Keep found_stick (after defend) as is.
- strings: `worldBeat` and `worldBeatCorner` panels (text only, not voiced); `flipMontageWorld` (section 4) with 3 items × up to 4 outcomes; conceptPanel entries with conditions on ca16_ross_usb_to, ca16_craig_choice and ca16_list_to (three short panels at most, with the existing "Seen, said, true" kept). durationTargetMin 20.
- objectives: a second aim `leaver_desk_aim` with tasks `pack_ross_desk`, `deal_with_printout`, `answer_craig`, unlocked by the beat globals (as ca15's red_team_drop_aim) so the HUD shows what to do in the room.

### scenarios/ca16_insider_risk/ink
- New ross_garside.ink (start knot: the ask; hub; exit; post-pack goodbye), craig_pickering.ink (W2 turn and three choices; ambient re-entry), samira_nawaz.ink (one choice; re-entry line). Each follows README_ink_best_practices.md (exit options, no fall-through, `#delivery:` tags).
- anjali_rao.ink: no change.

### scenarios/ca16_insider_risk/mission.json
- Duration wording "about 17 minutes" becomes "about 20 minutes". Coordinate this with fix/ca-fictional-copy, which edits the same description line: whichever lands second rebases.

### scenarios/ca16_insider_risk_defend
- No change (it stays like ca15's twin: one room, brief/defend/debrief, Niamh). Open question 3 asks whether the twin should get the open plan too.

### Office kit
- planning_notes/phishing_and_social_engineering/awareness/office_kits/episodes.json row ca16_insider_risk: add the open-plan room note. quayholt_insurance.json is unchanged (the open-plan content is hand-written, like ca15's). ca16 is not handAuthored, so check that apply_training_room.py / office_kit.py regeneration does not overwrite the new erb sections (verify; if it would, set handAuthored true as ca15 does).

### Room art (scripts, no PixelLab)
- scripts/room_gen/build_aw_rooms.py: generalise build_open_plan(company) and add a `quayholt_open_plan` target: room_lw_accounts plus room_aw_quayholt.png widened, with aw_logo_quayholt1, binder_shelves1, filing_cabinet_steel1, notice_board1, window_blinds1, plants, and the stairwell door with its exit sign in the north wall. Keep the copier and both confidential-waste bins. `--check` must still report the Tarrowby open plan unchanged.
- public/break_escape/js/core/game.js: load the tilemap and the image (two lines, next to :262 and :377).
- Lighting: mission-room-lighting skill for open_plan (day office, reuse ca15's light config).

## 4. Engine work

### E1. Receptacle drops ("put it in the box")
- Problem: a dropped item lands at the player's feet (item-drop.js), so the engine can't tell which box it went into, and it stays on the floor.
- API: an object field `receptacle: { radius?: 1.25 (tiles), accepts?: [needsTag], label?: string }`. On a player drop, the nearest receptacle object in the same room within the radius whose accepts list allows the item's tag (or has no list) takes the item. The item is not placed in the world. Inventory removal goes to the server through the existing remove path with `usedOn: <receptacleId>` (verify that the Rails inventory-remove endpoint accepts usedOn for a non-lock object; if it doesn't, add that with a Rails test, including access rights). It emits `item_dropped:<itemId>` with `{ into: <receptacleId>, roomId, x, y }` and plays the drop sound. The inventory toast reads "Put in <label>". With no receptacle in range, behaviour is as today.
- Where: a new module public/break_escape/js/systems/receptacle-drop.js (pure: pickReceptacle(room, point, tag)) with no imports, imported statically by item-drop.js. Add receptacle-drop.js to every JS test-harness copy list that copies table-drop.js (test/js/fixtures/inventory-menu-url.mjs, test/js/helpers/lock-step-real-stack.mjs, and any other bin/test-js copy list).
- Schema: scripts/scenario-schema.json object property `receptacle`; validator knows the new `into` field.
- Tests: node test/js/receptacle-drop.test.mjs (nearest wins, radius edge, accepts filter, other room ignored, inactive or hidden receptacle ignored); an item-drop test that a receptacle drop emits `into` and does not save a room object; a Rails test if the server changes. Focused scenario scenarios/test_receptacle_drop (two receptacles, three items, barks on each). Live proof on :3001: drop each item into each receptacle, reload, and check that the inventory and globals persist and that nothing lies on the floor.

### E2. Montage lines from world beats
- API: `strings.flipMontageWorld: [{ id, situation, options: [{ id, safe, condition, line }] }]`. montageProps(episode, choices, globals) appends one beat per entry, showing the first option whose condition holds (evaluateActionCondition from utils/global-condition.js). If none holds, the entry is skipped. It is rendered exactly like a card beat (taken true, safe tag).
- Where: episode-model.js (a new static import of utils/global-condition.js; add global-condition.js to the harness copy lists that copy episode-model.js), and the runner passes window.gameState.globalVariables into the flip view as it already does for the debrief.
- Tests: node tests in test/js for montageProps with and without globals, a malformed condition (fails closed) and order (card beats first, then world beats). The focused scenario test_receptacle_drop gets a mini-episode with a world beat after mistake and a montage. Live proof: the ca16 montage shows the three room lines that match the drops.

### Reused features that need live proof inside a CA episode (no code)
- Two world beats in one episode (after mistake and after play) plus the post-defend beat: the payload carries beatId (episode-runner-minigame.js:715), so mappings switch on it. No episode has run two yet.
- Print-and-forget in a CA episode with kit_quiet gating (proven only in test_needs_sims). Known limit: a reload files every revealed slot, so the printout disappears after a reload. Mitigation: if ca16_list_to is "" when W2 starts, re-trigger the print (a mapping on the corner beat), so W2 always has a printout.

## 5. Voiced lines

New (about 36). Each goes through npc-dialog-review before voicing; no {var}; `#delivery:` tags only.
- Ross (15): the ask (3 lines); 10 drop barks (USB box / returns / tray, pass box / returns, handover tray / box, a personal item in the wrong receptacle, two light lines); leaving line "Handover list's on the printer. Right, HR." (1); re-entry (1).
- Craig (8): an exchange with Darren (2); the turn to the learner (1); three replies (3); ambient chatter (2).
- Darren (3): his exchange reply (1); the printout find, no blame (1): "Someone's left a client list on the printer. Confidential bin, I reckon."; a thank-you if the learner binned it (1).
- Samira (4): the phone bark "Sorry, I need to take this." (1); "Bit of a week. Thanks for asking." (1); re-entry (1); a chatter line (1).
- Craig/Samira chatter for the pool ca16_open_plan: counted above.
Changed voiced lines: none. Kiosk strings (montage, panels, worldBeat) are text and not voiced. Anjali's sign-off is unchanged.
New voices: Ross, Craig and Samira need entries in VOICE_CAST.md (owner or AC0 pick; Gemini voice names, accents as above).

## 6. Art

NEW, needs a yes for each item (exact list in ASSETS.md): ross_garside, craig_pickering and samira_nawaz (each a walk atlas with the stock six animations plus seated frames, headshot, four talk inits, talk + visemes); Samira's phone pose only if it is stock; a 400x400 open-plan POV background, done last. The room map is scripted from existing tiles (no PixelLab).
Reused: anjali_rao, niamh_doherty, darren_price; all the desk items, receptacles, copier, bins, cooler and dressing listed in ASSETS.md. Placeholders on the branch until the yes: male_office_worker_v2, male_nerd_v2.

## 7. Scoring and rubric

- Score unchanged: the defend inbox stays the only scored set. Room choices are unscored and show their outcomes in the world (barks, Darren finding the list, Ross's box leaving with him), in the montage (E2) and in the debrief panels.
- F1 stays 2 (the hook is unchanged; W1 adds a reason to walk by minute 4).
- F3 2 to 3: W1 and W2 choices change the montage, barks, Darren's beat and the debrief.
- F4 1 to 3: Ross, Craig and Samira are people you meet; "Seen, said, true" lands on something the learner saw.
- O1 2 to 3: the learner acts from Ross's seat and hears his reasoning per item.
- O2 stays 3, now with a human reason in Ross's own voice.
- P1 2 to 3: two habits (data handling and rumour) are practised in new in-room situations after the montage, with consequences shown in the room.
- F5 at risk: about 20 min, the top of the band.
- Estimated total: 21 to about 26 of 30 on the ten scored items. A blind playtest must confirm it.

## 8. Trailer impact (r2 held; r3 after the build)

Stale in r2: beats 6 and 7 (kiosk export card and its "a week later" page, v24, v31) and beat 13 (inbox, v29). Beat 3's definition card (v20, v21) gets a room shot behind it.
New shots the build makes possible (takes for r3):
1. Ross's desk wide: Ross by the box while the learner carries the USB stick and drops it in; his bark.
2. Close: the USB stick going into the IT returns box, the box sprite changing.
3. Open plan wide with the cast: Ross packing, Samira on the phone heading for the stairwell door, Craig at the cooler (behind v20/v21).
4. Printer: the learner lifting the forgotten client list from the copier tray and carrying it to the confidential waste (replaces beat 13).
5. Craig at the cooler turning to the learner (the rumour beat in the room).
6. Montage page with a room line (the stick in a drawer), replacing beat 7's card-only page.
Kept: beats 1 and 14 (Niamh). About 3 new VO lines; v24, v29 and v31 are reworded to match. Then a new review round (sell, timing, delta).

## 9. Risks, owner questions, build order

Risks: two world beats in one episode are unproven; print-and-forget in a CA episode is unproven (reload files the slot, mitigated above); the receptacle drop needs a server path (possible Rails change); pace goes to about 20 min; ca16 shares mission.json's description line with fix/ca-fictional-copy (merge order).

Owner questions (genuine):
1. Pace: allow about 20 min, or cut the kiosk Samira card (she is now seen in the room) to keep about 18.5?
2. The printer beat sits after "Their seat", before the concern form, because a step-away cannot sit inside the defend stage. Is that acceptable, or should it move after the concern form? That would need a new engine split point and is not planned.
3. Twin: leave ca16_insider_risk_defend at one room (as ca15's twin), or give it the open plan with the cast as ambient only?
4. Samira's phone pose: count it as stock, or a custom animation on hold?
5. Approve the PixelLab items in ASSETS.md (each needs its own yes).

Build order (each slice leaves the game working):
1. Room: the build_aw_rooms.py target, game.js loads, open_plan in the erb with dressing and connections. No beats yet. Validator, a room render, a live walk-through.
2. E1 receptacle drop: module, schema, tests, test_receptacle_drop, server path, live proof.
3. W1 Ross's desk with placeholder sprites: objects, receptacles, Ross ink, mappings, timers, stepAway, Samira's routine. Ink routes, live proof.
4. E2 montage world lines: code, tests, ca16 strings, live proof.
5. W2 corner: Craig ink, the Darren exchange, print-and-forget, the printout, the confidential waste, mappings, stepAway, debrief panels. Live proof, including a reload during W2.
6. Dialogue review (npc-dialog-review) on all new lines; fixes.
7. Art after each yes: the three characters through the pipeline, then swap the sprite keys; lighting; then the POV background.
8. Voicing (approved; send the voice picks to AC0), word-cap check.
9. Playtests: scripted (Haiku) plus one blind (Sonnet) with the CA rubric; then trailer r3.

## 10. Verification

- Validator: `scripts/validate_scenario.rb` (or the repo's runner) on ca16_insider_risk and test_receptacle_drop; 0 unknown errors. Dungeon graph regenerated, not committed by hand.
- Ink: compile the three new ink files; `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/ca16_insider_risk/`; run every ca16 route in scripts/ink_runtime_check (maxRun 9), adding routes for Ross, Craig and Samira; reopencheck; tagdiff against main.
- Mappings: tools/check_mapping_index_drift.rb main (new entries last).
- JS: the new tests plus `bin/test-js` (MERGE_BATCH=1); the harness copy lists updated; the awareness office-kit pin test (test/js/social-awareness-office-kit.test.mjs) still green.
- Rails: `bin/rails test` if the inventory-remove path changes, with role access tests; bin/rubocop on touched Ruby.
- Live proof (keyless server on :3001, fresh game via new-game.rb): (a) walk into open_plan and back; (b) W1: Look up, each of the five items into a different receptacle, Ross barks match, Samira walks to the stairwell door and back, ask her, Ross prints and leaves, resume to the kiosk; (c) the montage shows three room lines that match; (d) W2: the Craig exchange, each of three choices across runs, the printout on the tray, binned in one run and left in another (Darren's find bark); reload mid-W2; (e) W3 Niamh unchanged; (f) debrief panels follow the globals; (g) screenshots of each room and beat, viewed by the orchestrator.
- train-check.sh before the hash.
