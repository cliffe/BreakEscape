# ca16 build handover (stopped at the 150k soft limit)

Worktree .claude/worktrees/b-ca16-r2, branch feat/ca16-design-r1. `git merge main` ran clean (merge commit b14955f9f, no conflicts).

## Done
- bd0c1bbdf slice 1 (room): build_aw_rooms.py generalised (OPEN_PLANS dict, `quayholt_open_plan` target; Tarrowby output byte-identical per --check), room_quayholt_open_plan.json + _20.png, game.js loads, desk-footprints allow-list, scenario: `open_plan` room (empty npcs/objects, lighting copied from ca15) and training_room east connection. Validator 0 errors. desk-footprints test 11 pass.
- 36e863dd6 slice 2 (E1 receptacles): systems/receptacle-drop.js (pure), inventory-menu.js wrapper (`put:<id>` entries before Drop here, new `putInventoryItem` re-export, icon), item-drop.js `putInventoryItem` (uses window.sendInventoryRemove, emits item_dropped with `into`), `receptacle` in scenario-schema.json, copy list in test/js/helpers/lock-step-real-stack.mjs. Tests: receptacle-drop 6, inventory-menu 51 (5 new), item-drop 30 (2 new), lock-step suites 181, all pass.

## Not done (in plan order)
1. Slice 2 leftovers: scenarios/test_receptacle_drop focused scenario (grep Hacktivity test/ for name clash first), validator check on custom-type items, live proof step b.
2. Slice 3 (E2): flipMontageWorld in episode-model.js montageProps (+ runner passes globals/evaluator), tests, montage in focused scenario.
3. Slices 4-5: everything in the scenario/ink/mapping work (disguises, both Ross records, NPCs, objects, globals, Anjali 8-80, timers, stepAways, strings, aim, four ink files, ledger rebuild, routes r1-r6 with the async-main route.js, check_mapping_index_drift). Dressing of the open plan (copier tray tile, stairwell tile in front of door at about 9.4, 2.9) not yet placed; the stairwell prop used is m10_service_door1 at (300,64) with exit_sign1 at (284,40), unviewed in a render.
4. Live proof (port 3461 if free, BE_SPRITE=female_office_worker_v2), slice 6+ per plan section 10. Unit test for whenPerceivable, exchange test, objectives tests, train-check.sh.

## Findings
- `build_aw_rooms.py --check` (all companies) reports DIFFERS for the six per-company training rooms (brightwell, tarrowby, quayholt, merrin_sallow, carrholme, merrin_lobby). Not caused by this work (build() untouched); the open-plan checks say same.
- Plan says to add the receptacle-drop copy-list entry only to lock-step-real-stack.mjs: confirmed, other harnesses load from disk.

## Gotchas
- Sound and toast in putInventoryItem use w.playUISound('item') and w.gameAlert; no Ruby change.
- Plan fix needed: none found yet in the plan itself.


## Update (run 2, stopped at the context limit)
Merged main (ad5382c02) at 01ac31879: clean, no conflicts; mapping drift check passes (nothing of ca16 mappings changed yet).
Commits: slice 3 (E2 flipMontageWorld) 892ba9a57; slice 2 leftovers 6ab5615c7 + 484152a4d (test_receptacle_drop fixture, validator, schema).

### Done
- E2: montageProps(episode, choices, { globals, evaluate }) in episode-model.js (no new import); runner passes evaluateActionCondition; schema `flipMontageWorld`; test/js/episode-montage-world.test.mjs (7 pass); social-episode-sandbox 19 pass.
- scenarios/test_receptacle_drop (one room tr_room, 3 items, 3 receptacles, accepts filter, two receptacles 0.6 tiles apart, world beat tr_desk with set_costume ross/clear_costume, flipMontageWorld gated on tr_on). Built from ca16's social block (ca16 -> tr rename). Validator 0 errors 0 warnings. No Hacktivity name clash.
- Full bin/test-js: 1180 pass, 1 fail (m01-decode-task: its `bin/rails runner` child failed; environmental, not from this work). No ERR_MODULE_NOT_FOUND anywhere, so no further copy-list entries needed (episode runner already lists global-condition.js).

### Plan was wrong in the code
1. Validator did NOT honour `sprite` on custom types (plan section 8 said it reads sprite||type). Fixed: validate_scenario.rb accepts type == item id when `sprite` names a picture in assets/objects.
2. Schema `actions` items lacked `costume`, `item`, `roomId`, `roomIds` (unknown-field warnings). Added.

### Open
- test/unit/validate_custom_item_type_test.rb (4 tests): 3 fail. Validator works when run by hand on a copy dir with mission.json (error appears for tr_typo), but the test's Open3 run does not show it; cause not found (check output of the spawned run; try `chdir: ROOT` removed, or the scenarios dir name check). Fix before relying on it.
- Ruby tests queue behind other sessions' flock: use background + poll.
- Slices 4-5 not started. Layout facts for the open plan (room 20x10 tiles, 32 px; tilemap tables at tiles (1.5,5) (5.75,5) (10.75,5) (1.5,8) (5.75,8); ca15's Tarrowby open plan uses the same layout: PCs at (5.75,3.5) and (2,6.5), cooler (9.5,7), kettle (14,7); Joanne at (5.75,5.2)). Which tilemap gid is the copier is unconfirmed: render before placing the tray item and Sofia's tile. ca15 erb 1524-1740 is the NPC/needs/object model. Quayholt wording after main's swap: "training exercise", "the attacker".
- Edits to ERB should be text splices (the file mixes compact and expanded JSON; json dump would reformat the whole file and clash with the copy branch).
- Everything in plan sections 3-3b, routes, live proof (none of steps a-h run), render check of stairwell door/exit sign.


## Run 3 (stopped at the 150k guard; only step 1 and part of step 2 done)

### Done
- Step 1 fixed, commit 0aa4c1bcc. Root cause was not the environment: `validate(mutate = nil)` in test/unit/validate_custom_item_type_test.rb took the mutation as a positional argument while every test passes a block, so the block was ignored and the unmutated fixture was validated. Changed to `def validate(&mutate)`. 4 tests, 8 assertions, 0 failures. Assertions untouched. BUNDLE_PATH was exported for the run but was not the cause.
- Step 2 partly: rendered the open plan live (keyless server on :3461, game 14825 made with new-game.sh, BE_SPRITE=female_office_worker_v2; server stopped, pid 2467583 killed). Launch + enterRoom takes 60-100 s per run, so run the node scripts in the background and read the output file. Scripts: scratchpad/render.mjs and render2.mjs (use tools/playtest/ca0_proofs/_pl.mjs `launch(gid, port, out)`; `window.__test.enterRoom('open_plan')` works). The first screenshot (scratchpad/shots/open_plan.png) shows the room with the grey service door plus exit sign already on the north wall at about tile x 9.4 (stand-in door m10_service_door1 and exit_sign1 are already in the tilemap, so the scenario needs no second door prop; just a tile in front of it for Samira). Not yet seen: a full-room frame (the viewport is 2x zoom and shows about half the room; walk the player to the centre before the shot).

### Layout facts for the open plan (from public/break_escape/assets/rooms/room_quayholt_open_plan.json, pixels, Tiled gid objects have y at the bottom, x at the left)
- Room 20x10 tiles of 32 px. Desks (78x39 px): D1 (48,160), D2 (184,160), D3 (344,160), D4 (48,256), D5 (184,256). Map PCs (pc1) drawn on D1, D2 and D4 (table_items 356 at (62,135), (198,135), (62,231)); D3 and D5 have none, so scenario `pc_desktop` objects for Samira (D3) and Sofia (D5) will not double up. Plan position conventions follow ca15: PC `position` is the desk's left-edge x, about desk top y (ca15: (5.75,3.5) for the desk at 184 px).
- Copier (gid 896) at (544,238), 35x46 px: tile about (17.0-18.1, 6.0-7.4); a bin (gid 1288) sits at (582,240) right of it, another at (40,272). Suggested tray item `ca16_client_list` at about tile (17.5, 6.5), Sofia's find tile in front (south) at about (17.5, 8.0). Verify both in a render before committing.
- Stairwell door (gid 1384) at (300,64), 18x70 px; tile in front for Samira about (9.4, 2.9) (px 301,93). Training-room east door is at px (304,80), i.e. tile y 2.5.
- Suggested Ross's desk = D1 (tile x 1.5-3.9, y 3.8-5.0): items on the desk top at y about 4.2-4.7; receptacles in the aisle x 4.3-5.1 (folder (4.5,3.4), box (4.5,4.7), returns (4.5,6.0), waste (5.1,6.6)); keep receptacles at least 0.6 tile apart (E1 offers all in range, nearest first). Cooler (9.5,7) like ca15, kettle skipped.
- ca15 erb:1523-1760 is the NPC/needs/object model (needs block shape, `needsHome`, `needsRooms`, `affordance` with `useFrom`, `revealOnGlobal` at erb:1483). Mapping keys confirmed in npc-manager.js:1510-1542: `actions`, `setVisible`, `walkIn`, `needs`, `unlockAim`, `maxTriggers`; `walkOut`, `patrolOverride`, `skipTask`, `askCue*` appear in other scenarios (ca12, ca06, ca15, ca16 erb:1154-1250 for askCue + whenPerceivable).
- ca16 erb anchors (before edits): globalVariables 53-72 (insert after `kit_key_caught`), timers 74-120 (append after `kit_ca16_t_done_out`), chatter 128, episode block 442 (`durationTargetMin` at 452 is a last-commit edit), stepAways 821-832 (add after found_stick), Anjali eventMappings 917-980 (8 mappings, 0-7; append the 73 after index 7), training_room objects 1255-1361, `open_plan` room 1363-1376 (empty npcs/objects: fill in). Strings object: `stepAway` string is at erb:735; add `worldBeat*` keys beside it. There is no top-level `disguises` block yet; add it with the other top-level keys. `objectives` aims at erb:25-52 (add `leaver_desk_aim`).
- Ink models: scenarios/ca15_shadow_it/ink/nilesh_solanki.ink (hub_quiet pattern, `#delivery:` tags, `#exit_conversation`); compile with bin/inklecate.

### Not done (all of steps 2 remainder, 3, 4, 5, 6)
Order for the next agent: (a) full-room render, then place copier tray item, Sofia's tile; (b) slice 4 and 5 as one Python generator in the scratchpad that builds the dicts from PLAN.md sections 3 and 3b and text-splices them at the anchors above (no JSON re-dump); Anjali 8-80 per the PLAN.md table (note PLAN numbering: item-major 24-43 for the 20 drop-into mappings), Ross intro/ross lists, Craig/Samira/Sofia lists, timers, stepAways, strings, `flipMontageWorld`, conceptPanel entries, new aim, four ink files plus compile; (c) `python3 planning_notes/phishing_and_social_engineering/awareness/apply_training_room.py --rebuild-ledger ca16_insider_risk`; (d) tools/check_mapping_index_drift.rb main, validator, ca16_routes r1-r6 (scripts/ink_runtime_check/ca16_routes/, async-main route.js), unit tests, `bin/test-js -j 8`, Rails tests under the flock, rubocop; (e) live proof on a free port in 3400-3499 (3461 was free this run).

### Findings
- Plan wrong in code, run 3: none beyond runs 1-2. The test bug above was a test-helper bug, not a validator bug (the validator did flag tr_typo by hand and in the test once the block was passed).
- m01-decode-task failing without BUNDLE_PATH is environmental; export BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle.


## Run 4 (stopped at the 150k guard after reading only; no generator written, no scenario edits, no commits except this note)

### Done
Read PLAN.md sections 1-3b, 4, 6, 8, 10, the ERB anchors and the models. Nothing changed in the repo. Checked in code and recorded below so the next run can write the generator straight away.

### Plan wrong in the code (found this run)
1. Exchange `topic` is the cooler affordance's `chatter` value (npc-needs.js:3116 `e.topic !== topic`; chat topic = affordance chatter). Plan says affordance chatter "cooler" with pool `ca16_open_plan`. Use `"chatter": "ca16_open_plan"` on `ca16_op_cooler` and `"topic": "ca16_open_plan"` on Craig's exchange, so the exchange, the pool and routes (pool id `ca16_open_plan`) agree.
2. conceptPanel and flipMontageByChoice sit inside `strings` (erb:760, 793), not `debrief`. flipMontageWorld goes beside flipMontageByChoice, inside `strings`. The existing "Seen, said, true" entry (erb ~764) needs `"condition": "!globalVars.ca16_saw_samira_call"` added, plus a new "You heard Samira" entry before it.
3. `needs: "suspend"` and `patrolOverride` in one mapping are safe in order (npc-manager.js:1944 patrolOverride, then 1968 needs), but npc-needs.js:860-870 treats a script goToAndStay as an automatic suspend anyway, so Samira's single mapping (needs suspend + patrolOverride + bark + setGlobal) works. Niamh's kit pattern splits them with delays; not needed here.
4. A mapping may carry bark + targetKnot + askCue + askCueUntil + askCueMs together (npc-manager.js:1832 fires askCue in the same handler), so Craig's turn and fallback asks are one mapping each, as the plan says (Niamh's pair is two only because of her setGlobal).
5. Event for world beats is `episode_world_beat` with `data.beatId` (episode-runner-minigame.js:716), as Anjali 8/9 assume.

### Layout and model facts for the generator (all checked)
- ERB anchors by text, not line (the file is unchanged since run 3): globalVariables end `"kit_key_caught": false` (erb:71); timers end after `kit_ca16_t_done_out` (erb:~120); objectives: add `leaver_desk_aim` after `leaver_week_aim` (erb:25-52); no `disguises` yet (put before `ttsPregenerateChatter`); Anjali list ends with the `episode_step_away` mapping (erb ~975, index 7); kit_niamh_doherty is the last training_room NPC, then `"objects": [`; `strings.stepAway` at erb:735; stepAways list ends with found_stick (erb:821-832); open_plan room at erb:1363-1376 has `"npcs": []` and `"objects": []` to replace. No `<%` ERB tags anywhere in the file.
- disguises: `"ross": { "sprite": "male_office_worker_v2", "talk": "assets/characters/male_office_worker_talk.png" }` (same as test_receptacle_drop).
- Item/receptacle object shape: copy from scenarios/test_receptacle_drop/scenario.json.erb (`type` = id, `sprite`, takeable, droppable, `needsTag`, `revealOnGlobal`, `receptacle { label, accepts }`). All twelve sprites in the plan exist in public/break_escape/assets/objects.
- Placeholder sprites that exist: Ross male_office_worker_v2 / male_office_worker_talk.png / male_office_worker_visemes.png; Craig male_nerd_v2 / male_nerd_talk.png / male_nerd_visemes.png; Samira female_blowse_v2 / female_blowse_talk.png / female_blowse_visemes.png (not the tester's female_office_worker_v2); Sofia keeps sofia_marchetti (+_talk, +_visemes). Sofia's voice block (Despina, style text) is at scenarios/ca_pre_helpdesk_ba/scenario.json.erb:469-478.
- Training room is 10x10 tiles, east door at tile y 2.5, kiosk-room wall fixtures at x 9.1. Suggested ross_garside_intro position (8.6, 2.7). Cooler (8.2,5.6) already there.
- Open plan positions (tiles): PCs for Samira D3 (10.75, 3.5) and Sofia D5 (5.75, 6.5) as `pc_desktop` objects with ids e.g. ca16_op_pc_samira / ca16_op_pc_sofia (ca15 convention: x = desk left edge, y about desk top minus 0.3; verify in the render run); Ross's desk D1 items (1.9,4.2) (2.6,4.2) (3.3,4.2) (2.2,4.7) (3.0,4.7); receptacles folder (4.5,3.4), box (4.5,4.7) with the sealed box at the same spot, returns (4.5,6.0), waste (5.1,6.6); cooler (9.5,7) affordance `useFrom {dx 0, dy 1.25}`, capacity 2; Craig home near it, e.g. {room open_plan, x 8.6, y 7.6, facing east}; copier tray item `ca16_client_list` (17.5, 6.5); Sofia's find tile (17.5, 8.0); Samira's stairwell tile (9.4, 2.9). The stairwell door and exit sign are already in the tilemap, so no door object.
- ca15 model for NPC and needs blocks: ca15_shadow_it/scenario.json.erb:1536-1780 (needsHome, needsRooms, needsSpeed 90-100, chatterCooldownMin 5, needs decayPerMin/urgentAt/initial). Use thirst only for Craig (decayPerMin 0.01, initial 90, so the W2 `needs.set thirst 5` drives him to the cooler); Samira and Sofia thirst plus work.
- Voice names for Ross, Craig and Samira are not cast. Use Gemini voices Charon (Ross), Fenrir (Craig), Aoede (Samira) as branch placeholders, and say so to AC0; Ross's voice block must be byte-identical in both records.
- Ink drafts, compiled clean, are in the scratchpad: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16r5/{ross_garside,craig_pickering,samira_nawaz,sofia_marchetti_ca16}.ink. Copy into scenarios/ca16_insider_risk/ink/ and compile with bin/inklecate (check `ls` of that scratchpad dir still exists; if not, rewrite from PLAN 3b and the lines table in section 6, the hub_quiet pattern is in ca15 nilesh_solanki.ink).
- Mapping order of Craig's room_entered:open_plan list: W1 bark, thirst set, fallback ask, re-ask heard, re-ask fallback = five (the r2 route's `count`); his npc_exchange_heard ask is separate.

### Not done (everything in the brief)
1. Generator in scratchpad ca16splice/ (text-splice per the anchors; format new JSON with json.dumps indent 2 re-indented to the anchor's depth; commit per chunk: globals+timers+aim+disguises, then NPCs+objects, then Anjali 8-80 (73 mappings, build from the PLAN table in section 3 Mappings, item-major 24-43), then other NPC lists, then strings/stepAways/flipMontageWorld/conceptPanel).
2. Four ink files, compile, `python3 planning_notes/phishing_and_social_engineering/awareness/apply_training_room.py --rebuild-ledger ca16_insider_risk`.
3. tools/check_mapping_index_drift.rb main; scripts/validate_scenario.rb --no-graph --skip-ink (0 errors; watch for `||` in any mapping condition and for unknown action keys); ca16_routes r1-r6 (new, async-main route.js per PLAN section 8); dialoguelint on ca16; whenPerceivable, exchange and objectives unit tests; scenario_ending_bypass_test.
4. Left for the last commit (not this series): brief/scenario_brief wording, durationTargetMin 20, mission.json "about 20 minutes" (they wait on fix/ca-fictional-copy).
Not run: the full-room render (next-next run: confirm the positions above).

## Chunk A (run 5, commit c23a111d9)
In: globals ca16_desk_show, ca16_box_sealed_show, ca16_list_show; `disguises.ross`; ross_garside_intro (training_room, 8.6/2.7) and ross_garside (open_plan, initiallyHidden, 2.4/5.4) with a byte-identical placeholder voice (Charon); craig_pickering (Fenrir), samira_nawaz (Aoede), sofia_marchetti (Despina), no eventMappings; open_plan objects: five desk items, four receptacles, sealed box, ca16_client_list at the copier (17.5, 6.5), ca16_op_cooler (9.5, 7, capacity 2, chatter ca16_open_plan), pc_desktop ca16_op_pc_samira (10.75, 3.5) and ca16_op_pc_sofia (5.75, 6.5). Voice blocks carry `_comment` "placeholder voice, pending owner" (validator accepts it). Validator: 0 errors, 31 warnings (expected: missing ink files, no mappings, the ca16_open_plan chatter pool not yet defined, desk items closer than 32 px).
Plan/handover problems:
- needs.work rejects `askCueQuiet` for these NPCs without decayPerMin/urgentAt/initial; I used 0.01/50/90 on Samira and Sofia work. Schema also rejects askCueQuiet there at all, so it was dropped (Niamh's record has it and passes, check why).
- Desk items are 0.5 to 0.7 tiles apart at the handover positions, inside the 32 px click range: validator warns. Spread them in the render run.
- Sofia's find tile (17.5, 8.0) is not an object; it is a goToAndStay target for the W2 mappings. Sofia's NPC position (5.75, 8.0) and Craig/Samira positions are my guesses, verify in the render.
- Ink files (craig_pickering, samira_nawaz, sofia_marchetti_ca16, ross_garside .json) are not copied yet; storyPaths point at them.
- Next chunk: strings pool `ca16_open_plan` chatter, the exchange, then Anjali mappings.

## Chunk B (run 6)
Anjali mappings 8-80 spliced last by scratchpad ca16splice/b.py (row N is at index N; list now has 81). Commits: 7fb24bca5 (8-40), 407ccb95f (41-80), e0e7f7045 (30 globals declared: the plan's Globals list minus the three from chunk A), then the final commit "ca16 build: chunk B Anjali mappings 8-80" (validator fixes). `tools/check_mapping_index_drift.rb main`: "MAPDRIFT-CHECK 1 scenarios, 0 failures". Validator --no-graph --skip-ink: 0 errors, 38 warnings. No `||` in any mapping condition.
Found / done outside the plan:
- Validator requires `remove_world_item` targets to be `droppable: true`; ca16_ross_box and ca16_ross_box_sealed (non-takeable) now carry `droppable: true`.
- The validator also needs the tasks to exist, so I added the `leaver_desk_aim` aim (optional, locked tasks clear_ross_desk, answer_craig, deal_with_printout) after leaver_week_aim in objectives. Do not add it again in the aim chunk.
- Mapping 51 has no `!ca16_w1_done` term, as written in the plan (harmless, onceOnly).
- Row 52 (guard 1a) is 25000 ms; row 80 (guard 1b) is keyed on ca16_ross_walking, 23500 ms.
Next: timers, stepAway/strings, Craig/Samira/Sofia/Ross mappings, ink files, ledger.

## Chunk C (run 7)
Splice script: scratchpad ca16splice/c.py (steps 1, 2, 3). Commits: d3b72e736 (eventMappings: ross_garside_intro 4, ross_garside 7, craig 6, samira 3, sofia 4; each last on its own list), 148b27a06 (four timers, two stepAways), b5804052b (strings worldBeat*, flipMontageWorld, conceptPanel, chatter pool `ca16_open_plan` on Craig/Samira/Sofia, Craig's exchange with topic `ca16_open_plan`). The aim `leaver_desk_aim` was not re-added.
Checks: `tools/check_mapping_index_drift.rb main`: "1 scenarios, 0 failures". Validator --no-graph --skip-ink: 2 errors, 63 warnings. Both errors are explained:
1. Craig's exchange knot `ca16_cooler_talk` is not in craig_pickering.json (the ink is not copied or compiled yet). Clears with the ink chunk.
2. Schema rejects `strings.worldBeatCornerHeading/worldBeatCorner/worldBeatCornerWaiting`: scripts/scenario-schema.json (about line 3415) lists only worldBeat, worldBeatHeading, worldBeatWaiting, worldBeatReadyWait ("custom prefixes are not in this schema"). The engine reads `<prefix>`, `Heading`, `Waiting` from `strings` by the beat's `strings` prefix, so the keys are right; the schema needs three more properties. Not edited (brief said ERB only).
Plan wrong / deviations:
- Plan panel conditions for "Ross's desk" use `||`; the brief says && only, so the good panel is two entries (usb folder or returns, with pass returns) and the complement is three entries (usb not folder/returns; usb folder with pass not returns; usb returns with pass not returns). Text repeats; the entries are mutually exclusive.
- Patrol tiles are my guesses: Samira {9,3} (stairwell), Sofia {17,8} (copier). Check in the render run.
- Craig's room_entered order: W1 bark, thirst set, fallback ask (30 s), re-ask heard, re-ask fallback, then the npc_exchange_heard ask last.
- Plan's "chatter topic cooler" became `ca16_open_plan` (handover run 4). Pool lives on the three NPC records, as ca15_kettle does.
- Validator warns `whenPerceivable`, `askCue*` unknown on NPC mappings (it does the same for Niamh); engine reads them.

## Chunk D (run 8)
Commits: 079e1d1ff (four ink files, ledger rebuild), 7d82e2e9c (schema), 5177e1558 (exchange knot fix), 3b2dbeb40 (routes r1-r6 and route.js), 3c8352fee (Ross prefixes), 818da006a (unit tests), e94dbf9ea (office-kit test), then this note.
Done: ink installed in scenarios/ca16_insider_risk/ink/ and compiled clean. Schema: strings.patternProperties `^worldBeat[A-Z][A-Za-z]*(Heading|Waiting|ReadyWait)?$` (string), `node --test test/js/*schema*.test.mjs` 17/17. `tools/check_mapping_index_drift.rb main`: 1 scenarios, 0 failures. Validator --no-graph with ink on: 0 errors, 64 warnings. Routes r1-r6 (scripts/ink_runtime_check/ca16_routes/, async-main route.js, maxRun 9): all pass. dialoguelint: no rule hits. Unit tests: test/js/ca16-when-perceivable.test.mjs (4), test/js/ca16-exchange-objectives.test.mjs (4), both pass; ask-cue, npc-exchange-heard, social-awareness-office-kit (90) pass. Not run: scenario_ending_bypass_test (Rails, shared dev DB), bin/test-js full, reopencheck (crashed on a read from stdin), tagdiff.
Voiced lines: 28 distinct texts (plan says 26): the cooler exchange is now six lines instead of four (see below). voicelines.mjs sampling misses line 25 "Thanks again. I'm all right." (needs ca16_samira_asked), so count it by hand; the sampled union was 27.
Plan wrong or changed:
1. Exchange knot lines: the validator reads ink tag text as a line ("delivery: ..." is not an NPC) and caps a bubble at 40 characters. The knot has no #delivery tags and lines 7 and 8 are split in two each (Craig "Ross and Samira, both in with HR." / "Same new job, d'you reckon?"; Sofia "I can't talk about anyone's situation," / "Craig. You know that."). Their delivery notes are lost; voicing needs the style from the speaker's default.
2. Ledger rebuild failed: two positioned training-room NPCs on ca16's own ink (anjali_rao and ross_garside_intro), so office_kit._find_host found two. Added `"hostId": "anjali_rao"` to the ca16 row in office_kits/episodes.json and made apply_training_room.infer_shell_ledger pass row.get('hostId').
3. Plan routes: Craig's room_entered:open_plan "count 5" is wrong. Delayed mappings check their condition at the event, so the W2 fallback holds one bark mapping (index 2); mapping 4 needs ca16_craig_asked already true. route.js models this (non-delayed in order, then delayed in delay order, re-checking); use count 1 (default).
4. Validator V3b warns (5) that barks on ross_garside_intro 0, Craig 2, 3, 4, 5 and sofia 2 read a global the same mapping sets ("the bubble is dropped as stale"). The plan and Niamh's pattern do this; not changed here, check in the live proof that the bark still shows (ca15's Niamh does the same).
5. Warning: ink VAR ca16_craig_choice is also scenario global of the same name (intended sync). Add a "// Synced scenario global" comment if the owner wants it quiet.
6. Ross's ink had no speaker prefix; added "Ross Garside:" to every line so dialoguelint sees them (it read 0 lines before).
7. social-awareness-office-kit.test.mjs expected 3 conditioned ca16 panel entries; chunk C added the 16 world-beat ones. isKit now skips entries reading ca16_w1_seen, ca16_w2_seen or ca16_saw_samira_call.

## Chunk E (run 9, stopped at the 150k guard after the render check)
Commit: 433df52d4 (scenario fixes), then this note.
Done:
- Render check (keyless server :3472 from this worktree; games 14832, 14833, 14836 via new-game.sh, BE_SPRITE=female_office_worker_v2; scratch scripts in /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16e/ : render.mjs, shots/ and shots2/ (r01 = whole open plan, r03 = W2 with the printout, crops)). Camera trick: the game view is 700x400 world px; `cameras.main.setZoom(1)` plus centerOn(room.pos+320,+160) shows the whole 640x320 room.
- Seen and fixed (text splice, validator 0 errors, drift 0 failures, 64 -> 57 warnings):
  1. Ross's desk items were 19-26 px apart and drawn BEHIND the desk (item depth = bottom+0.5, desk bottom 160): now mug (1.5625,3.84), usb (2.5,4.28), photo (3.4375,3.81) on the desk with `elevation` 24.2 (the ca15 PC convention), pass on his chair seat (2.125,5.375, elevation 24.2), notes on the floor beside the chair (3.25,5.5). All pairs more than 32 px apart. Seen in shots2/r01: mug, usb, photo visible on the desk, pass on the chair, notes on the floor.
  2. `ca16_client_list` was drawn over the copier body at (17.5,6.5); moved to the tray stub on the copier's left, (16.45,6.3) elevation 20. Seen in shots2/r03: it sits on the tray.
  3. Craig's start (8.6,7.6) stood inside a chair footprint; moved to (9.0,8.4). OPEN: in shots2 he stands at abs (635,251), on top of the water cooler (cooler hidden behind him), though the first render with (8.6,7.6) showed him beside it and the cooler visible. Check in the next run whether he drifts there (needsHome ca16_op_cooler, thirst) or is nudged by the spawn; if he is nudged, try (8.2,8.5) or revert to (8.6,7.6) (that spot is beside a chair, harmless).
  4. Not furniture: Samira's stairwell tile {9,3} (she stands in front of the door, shots2/r01), Sofia {17,8} (floor below the copier), Ross's seat (2.4,5.4) is his own chair. Stairwell door looks right (grey door, green exit sign above).
- Seen live along the way: Craig's W1 bark ("Leaving do's at six, Ross...") and Samira's ("Sorry, I need to take this.") both showed on screen after the beat (V3b barks ross_garside_intro 0, Craig 2-5 and Sofia 2 are still UNCHECKED; Craig 2 W1 bark and Samira's showed).
- bin/rubocop on scripts/validate_scenario.rb and test/unit/validate_custom_item_type_test.rb: no offences. tagdiff main vs ca16: 102 structural differences, all additions (the four new ink files; anjali_rao.ink unchanged). reopencheck with `{}` missions file and `< /dev/null`: "Total problems: 0" (ca16 has no phone ink).
- `bin/test-js -j 8` was started in the background (output: .../scratchpad/ca16e/testjs.out); read its final tally first.
Not done: Rails tests (validate_custom_item_type_test, scenario_ending_bypass_test, under flock tmp/tests.lock BE_TEST_WORKERS=8), live proof steps a-h, V3b bark confirmation, cooler exchange, debrief truth check, Craig position check.
Gotchas for the live proof:
- Beat shortcut: `window.eventDispatcher.emit('episode_world_beat', { beatId: 'ross_desk' })` (corner for W2) is what Look up emits; the real path is the kiosk (copy tools/playtest/ca0_proofs/ca16-full-x-proof.mjs lines 1-307 as a helper prefix: closeBrief, hook() records every barkSystem.showBark, openKiosk, advance, driveBoard, runConcern, triage; then clickBtnRe('^look up') at the gate).
- `__test.enterRoom('open_plan')` walks the doorway; `__test.inventoryAct(itemId, 'Put in')` uses the Put in entry; `__test.roomContents(room).npcs` gives NPC positions (the npcManager map key is `npcs`, a Map).
- Boot is 90-120 s per launch; `until grep` wait loops over 110 s get moved to the background by the harness, keep them under 110 s.
- Kill the server by PID from test/dummy/tmp/pids/server-3472.pid (own PID only).
Chunk E addendum (bin/test-js -j 8 partial, 1184 files; the run was still going when I stopped, my server :3472 is killed): two FAILs so far, both from earlier build chunks and not from 433df52d4:
1. test/js/social-awareness-fragment-erb-parity.test.mjs, E16: fragment (planning_notes/phishing_and_social_engineering/awareness/e16/defend.json) and the full ERB have drifted, 4 differences in learner-facing copy (chunk C strings: montage/panel/worldBeat). Fix: sync the fragment or teach the parity test the ca16-only entries.
2. test/js/social-episode-beats.test.mjs, "E3 twin: the shipped ca16 full and twin both end their step-away with a resumeOnDone beat on kit_ca16_done": the full ca16 now has extra beats (ross_desk with doneGlobal ca16_w1_done, the corner beat); the test needs updating to allow them.
Re-run bin/test-js -j 8 after fixing and read the final tally.

## Chunk F (run 10, stopped at the 150k guard)
Commits: d9b71d2fe (parity + beats tests), 8e63ce09c (cooler move, Craig log script), then this note plus tools/playtest/ca0_proofs/ca16-live-proof.mjs.
Done:
- bin/test-js -j 8 final: 1183 pass, 1 fail (m01-decode-task, environmental: its rails runner child, no BUNDLE_PATH). Both earlier failures fixed.
- Parity E16: the four ERB-only strings (worldBeatCorner, worldBeatCornerHeading, worldBeatCornerWaiting, flipMontageWorld) went on the test's STRINGS_ERB_ONLY_OK allow-list, same as ca15's worldBeat* keys, NOT copied into the fragment: the defend-only fragment feeds the twin, which has no world or beat. The ERB is unchanged. Beats test: the full ca16 expects ross_desk and corner beats before defend; the twin only defend.
- Rails (flock, BUNDLE_PATH, BE_TEST_WORKERS=8): validate_custom_item_type, scenario_ending_bypass, scenario_object_tile_bounds, scenario_schema, scenario_schema_boot, ops_unchanged capture/replay, network_ops_unchanged: 95 runs, 0 failures, 0 errors, 1 skip.
- Craig: he walked from his start to the map chair beside the cooler (abs about 606,243) and sat on it, hiding nothing but with the cooler's south stand point on top of it earlier (useFrom south stood him over the cooler at abs 635,251; position was not the cause, needsHome pulls him). Fix: cooler moved to (10.5, 7.0) and useFrom {dx 1, dy 0} (east side). Screenshot with the cooler clear: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16f/craig_zoom.png (Craig seated on the swivel chair west of the cooler, cooler fully visible). Validator 0 errors, drift 0 failures. Open: he now sits on the chair near the cooler at spawn, which looks fine but check he walks to the cooler on thirst in W2.
- Live proof (keyless :3490, my server killed; games 14854/14855 from new-game.sh, BE_SPRITE=female_office_worker_v2, owner pick untouched per new-game.rb). Script tools/playtest/ca0_proofs/ca16-live-proof.mjs, output /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16f/p1.out and /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16f/p2.out, screenshots /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16f/p1/ and /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16f/p2/.
  a PASS: ross_garside_intro bark "Last week, then..." 13 s after hook, bubble on screen (p1/p1_ross_bark.png), Ross then not visible (walked out). Kiosk-within-20-s variant NOT run.
  b NOT run (focused scenario test_receptacle_drop).
  c PASS: real Look up click set ca16_w1_live; Craig W1 bark and Samira bark both shown on entering the open plan, Samira walked (612,93 / 638,57), ca16_saw_samira_call true. "Put in" appears only in range of a receptacle (at the desk only usb/notes showed one, from the nearest receptacle). All five items were put into IT returns (moveToNear on a receptacle id returned false so the nearest was used); per-run variety and the gated-chat variants NOT run.
  e PASS partly: placed -> ross_walking 1 s, walking -> goodbye bark "That's me, then. Mind how you go." 3 s, total placed-to-done 11 s; ca16_ross_out and ca16_w1_done true, Ross hidden. Kiosk returning, held-chat and guard runs NOT run.
  d, f, g, h NOT run (reloads, montage lines, W2 exchange/printout, debrief panels).
  V3b: ross_garside_intro 0 SHOWN; Craig 0 (W1) SHOWN; Samira 0 SHOWN; Craig 2-5 and Sofia 2 NOT yet checked (W2 not started).
Next: extend ca16-live-proof.mjs for W2 (after the play stage the kiosk shows the corner Look up), then steps f-h, d, the kiosk-in-20 s variant, V3b Craig 2-5 and Sofia 2, restore nothing (sprite untouched).

## Chunk G (run 11, live proof continued; keyless :3491 stopped)
Commits: 53d970bb2 (proof script: W2, reload, printout, debrief, variant B via VARIANT=B), b1dac7f49 (Craig ask delay 20000 to 30000 on the npc_exchange_heard mapping; validator 0 errors, drift 0 failures; ca16 routes not re-run, no ink change).
Scratch: scratchpad/ca16g/ (r4 = variant A, r5 = variant B, debrief_pages.json, kiosk_pages_after_w1.json, screenshots).
PASS: V3b Craig ask barks (She'd know / You heard) shown with askCue toast; exchange bubbles shown (6 lines, ink not 4); reload mid-W2 asks again once; W2 Craig chat (route, join); printout left on copier: Sofia barks and finds it (Sofia 2 shown), list_to found; printout into folder (list_to folder); montage lines match drops (stick in folder, pass lying about, notes left in bag); debrief Craig/printout panels match globals; receptacle spread box/waste/folder/returns across runs. moveToNear on a receptacle: helper limit, not a game bug (receptacle sprites have interactable false, so findEntity says unknown-entity); the script walks to points around the sprite bounds with __test.moveTo.
NOT run: a kiosk-within-20s variant, e held-chat guards and kiosk return, d reload mid-W1/after goodbye/in Ross walk-in, W1-in-training-room Samira gating variants, printout held/dropped/waste, carry-on-before-look-up, skip variants, h twin and skipper panels, step b (test_receptacle_drop scenario).
Open: Craig starts seated at his chair beside the cooler (607,243; cooler 656,224), so "walks to the cooler when thirsty" is not demonstrable (he never moves); consider starting him at his desk. Exchange line before ask: delay fix not live-verified.

## R1 fixes (after BUILD_REVIEW_R1.md)

Commits: a9f1123d0 (M1, M2, m11 mapping, m12 copier heading, r6; this commit took every ca16 ERB edit because `git commit -- <path>` commits the whole file, so the ERB parts of M2, m11 and m12 are in it), 07fe7fc02 (r4 for m11), b4c7a829a (schema ask-cue keys, m2), affe7bbb9 (m4: ink_knot_texts and Sofia's sentence), fc4ed29fe (m7), 268afc8d4 (Sofia's work need), 9f5780bd9 (m6 `data.into` guard), 664ac7cde (m1 validator custom-type warning and tests).

- M1: Sofia eventMappings[2] keeps the removal and sets `ca16_list_to: "found"` with no bark. New last mapping [4] on `global_variable_changed:ca16_list_to`, condition `value === 'found'`, onceOnly, barks the find line. r6 now checks no bark on arrival, the global set, then the bark on the change event. Drift check: 0 failures. The live variant (chat held open across Sofia's arrival) is for the later agent.
- M2: `"title": "Ross's desk"` on the four personal-item hints (Anjali 26, 27, 30, 31).
- m2: whenPerceivable, askCue, askCueUntil (string), askCueMs (number, min 0), askCueQuiet added to definitions/eventMapping. ca16 validator warnings 57 to 19 (18 after the PC owners below); test in test/unit/validate_declared_fields_test.rb.
- m4: `ink_knot_texts` tracks `#` ... `/#` and skips tag text; two tests in test/js/validator-exchange-line-length.test.mjs. Craig's exchange knot stays tagless. Sofia's split sentence, before and after (voices not generated, owner pending):
  - Before: "I can't talk about anyone's situation," / "Craig. You know that."
  - After: "I can't discuss anyone, Craig." (30 chars) / "You know that, surely." (22 chars)
  The panel wording "HR can't discuss anyone's situation" still matches. craig_pickering.json recompiled; the other four ink files recompiled unchanged. Line count unchanged at 28. The npc-dialog-review pass should see the new pair.
- m7: awareness.rb `world_beat_key_checks`: a strings key starting worldBeat[A-Z] must be `worldBeat` or a stepAways beat's `strings` prefix, plus none or one of Heading, Waiting, ReadyWait; otherwise an error. Test in validator-social-holds-beats.test.mjs (good set, two misspelt suffixes, an unnamed prefix).
- m11: new last mapping on Craig, `npc_chatted:ca16_op_cooler`, condition `data.lineId === 'ca16_cooler_talk:5' && ca16_w2_live && ca16_craig_choice === '' && !ca16_craig_asked`, onceOnly, delayMs 1500, whenPerceivable, same bark and ask cue. The `npc_exchange_heard` mapping is the backstop at delayMs 45000. r4 checks line :4 stays quiet, line :5 asks, and the backstop is quiet after. The new mapping adds one more V3b warning (it reads ca16_craig_asked, which it sets) like Craig's other asks; same stale-bark trade-off as m5, accepted.
- m12: the five panel headings read "The copy on the copier".
- m6 small part: the needs `item_dropped:*` listener returns early when `data.into` is set.
- m9 Sofia's work need: ca16_op_pc_samira and ca16_op_pc_sofia now carry `private: true` with their owner, so each work need resolves to its own PC (validator info lines 33 and 35).
- m1: validator warns when a custom type (type == id, sprite exact) carries text, readable, onRead, lockType or contents; tests for a custom type nested in contents and for the warning (test/unit/validate_custom_item_type_test.rb).

Skipped:
- m3 (office-kit filter by "reads a kit_ global"): the kit panel entries read the shell's own choice global (ca13_choice etc.), not kit_ globals, so the suggested classifier dropped real entries (ca13: 3 counted instead of 5). The ca16 exemption stays as it was.
- m5 (split pattern for Craig/Ross/Samira stale barks, or an engine fix in _barkStillValid): optional in the review and an engine change; not small.
- m6 live step b (test_receptacle_drop) and the check-13 live variants: need a browser, for the later agent.
- m9 `ca16_room_live` "nothing reads it" suggestion: it is a validator gap (NPC chatter requireGlobal is not counted); fixing the validator was not asked for. Open-plan listener warnings, droppable-without-needsTag on the boxes and the objective-wiring warning are the review's harmless set.
- m10, m8: no change asked.

R1 fixes, verification (head after the fixes): validator 0 errors, 57 warnings before, 18 after (ca16, ink on); mapping drift check 0 failures; ca16 routes r1-r6 pass (maxRun 9); bin/test-js 1184 of 1184 files pass (run with -j 4, not 8: free memory sat at about 2 GB for 25 minutes because of other sessions' browsers); Rails (BE_TEST_WORKERS=4 under the flock) scenario_schema, scenario_schema_boot, validate_custom_item_type, validate_declared_fields and the three ops_unchanged tests: 96 runs, 15599 assertions, 0 failures, 1 skip; no fixture re-record needed; rubocop clean on the five touched .rb files.

## R2 fixes + variants
Part A done, one commit each on feat/ca16-design-r1: 8cb2406ed (M1 delay 6000 + m3 index comment in craig_pickering.ink; an ERB comment broke the node tests that parse the ERB as JSON, so it was dropped in a follow-up), b21eb8c17 (m1 [3] delay 15000), 1cc413700 (m2 custom-type warning only for text/onRead without readable; 7 runs 0 failures via a shim, the worktree has no Rails gems), e7cb12b06 (m5 test rename), 1f92813bd (m6 headings "The printout"), 1a256680f (m4 Sofia split line, craig_pickering.json recompiled). After A: validator 0 errors, mapping drift 0 failures, ink routes 592/0 failed, node tests 330 pass.
Part B (keyless :3468, script tools/playtest/ca0_proofs/ca16-r2-variants.mjs, VARIANT=A|B|C, output /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h):
- a PASS (kiosk opened 2 s after ready; no Ross intro bark, Ross not visible), b PASS (reload mid-W1: placed items kept, costume kept; reload after goodbye: own avatar female_office_worker_v2), f PASS (Craig's ask bark 1541 ms after Sofia's last cooler line ended; log in A/variant_A.json).
- d INCONCLUSIVE: the hook logged showBark calls, which the bark system makes while a chat is open and then defers. Variant C (written, not run) hooks _renderBark and compares render time with chat close.
- Not run: c and g (variant B, game 14921 fresh), d rerun (variant C, game 14922 fresh; also logs scenarioTimerDispatcher.exportState before/after a reload for "cap not restarted", which A did not capture), e (test_receptacle_drop has no mission row; needs AC0's yes to seed one).

Part B live results (R2 run, keyless server :3482 from this worktree, HEAD 69c004c2f at run time; games 14923 for B and 14924 for C, both created with new-game.sh on ca16_insider_risk, BE_SPRITE=female_office_worker_v2; 14921/14922 were made earlier and not used). Output: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h/ca16h/B/run.out and variant_B.json, /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h/ca16h/C/run.out and variant_C.json. Server stopped (pid 741456), no node process of this run left.

Variant B:
- c PASS: Look up clicked live (c-lookup); Carry on live 15 s after Look up (c-carry-on-10s, secsSinceLookUp 15, ca16_w1_done true); after the cap, W1 done with nothing placed, Ross not visible (c-after-cap, rossOp visible false). Shots: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h/ca16h/B/c1_after_lookup.png, c2_open_plan_after_cap.png.
- g FAIL: Craig's ask logged 3 times (asks at t=415233 "Same new job, d'you reckon?", t=435957 and t=438116 both "She'd know, wouldn't she? What do you reckon?", 2.2 s apart). Walk-away at 413135, back at 423316. The script's rule is asks.length === 1, so it fails. The ask at 415233 may be the exchange line that the script also counts (exchangeLines shows "Same new job" at 412447 as overheard). Not resolved from the log alone: the two identical asks 2.2 s apart after return look like a double ask. Shots: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h/ca16h/B/g1_walked_away.png, g2_back.png, g3_after_wait.png.
- Room-entry ask mapping: not separately checked by the script.

Variant C:
- d PASS by the script's rule: chat held open at Sofia's arrival (chatOpenAtCheck true), no _renderBark while held (renderedWhileHeld []), one final render of Sofia's find bark at t=164314, chat closed at t=164266 (48 ms earlier). Note: the render record shows convOpen true, which the script's own check does not test. Possibly the flag was read before the close state updated. Shots: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16h/ca16h/C/d1_chat_held.png, d2_arrival_chat_open.png, d3_after_close.png.
- Cap timer across reload: NOT RESOLVED. The script's pass is null. Before reload: elapsedMs 180384, started ca16_w1_t_cap 10512 (elapsed minus started = 169872 ms). After reload: elapsedMs 187852, started 17980 (elapsed minus started = 169872 ms). The start offset moved only by the elapsed time, so the cap timer was not restarted. However fired is [] both times at about 170 s, though the cap was 150 s in the W1 timing. Could be a different cap value or a clock that the reload pauses. Needs a look at the scenario timer config before it is called a pass.
- Reload itself: boot-ready after reload OK, b-cap-not-restarted put item ok (ca16_ross_mug put in Ross's box).

Leftover processes: my node and browser processes are gone. Headless pid 762417 (parent ca08-wiring-proof.mjs, another session) and the playtest-session on :3474 (pids 869044 and 869086, game 14925) belong to other sessions and were left alone.
