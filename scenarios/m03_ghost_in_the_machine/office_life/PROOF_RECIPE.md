# m03 office life: live proof recipe (for Haiku proof agents, Sonnet checks their claims)

Covers PLAN.md 10.2 to 10.6. Build commits are on `feat/m03-office-life`; run everything from the worktree `.claude/worktrees/m03-office`. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` into your brief verbatim and obey it. Never print a code, PIN, password or flag value; none of the checks below needs one.

Step 2 (trips and lock) passed in the first proof (`tmp/handover/missions/m03_office/PROOF.md`) and is not repeated. The work is split into two runs, one Haiku agent each, run one after the other (never two drivers at once):

- **Run A**: section 3 (Ffion routine and the mug render) and section 6 (walkthrough). Output `LIVE_FFION.md` and `LIVE_WALK.md`.
- **Run B**: section 4 (attack probe) and section 5 (room tone). Output `LIVE_ATTACK.md` and `LIVE_TONE.md`.

Each run does section 0 and the "Common reads" first. Output folder for both: `tmp/handover/missions/m03_office/` in the **main** checkout (not the worktree); shots in its `shots/` folder. Write only there. Keep the driver scripts there too.

## 0. Setup (both runs)

1. Static check once: `ruby scripts/validate_scenario.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb` ends `0 errors`, 15 warnings. Stop and report if not.
2. Port 3862, a keyless server from the worktree (recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). Check `ss -ltn | grep ':3862'` prints nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3862 BREAK_ESCAPE_STANDALONE=true`. Confirm the log has the `GEMINI_API_KEY ... not set` warning before going on. Record the puma PID from `ss -ltnp | grep ':3862'`. If Run A's server is still up for Run B, reuse it; otherwise start it again.
3. A fresh game per check that says so: `GID=$(tools/playtest/new-game.sh m03_ghost_in_the_machine [seed flags] | <read the printed id>)`. Run `new-game.sh` once per game (the first proof made an accidental duplicate). Append the id to `games.txt` in the output folder at once. Never type an id by hand. Before driving, read the loaded scenario name with `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}`; if that does not name m03, check that the game's room is `reception_lobby` with `ffion_rees` and `zainab_hussain` present (`window.npcNeedsSystem.world.npcPos('zainab_hussain')` is not null) and note "scenario name unverified".
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3862/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the printed tag and driver PID (`tools/playtest/$GID.pid`). Send commands with `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`. One session open at a time.
5. First commands in every session, in this order:
   1. `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never set `fixedStep=false`). The needs clock then runs 1.00 needs-minute per real minute (MEASURE_R1.md A).
   2. Dismiss the tutorial prompt: click "No, I'll figure it out" (`{"cmd":"mg","action":"clickText","args":["No, I'll figure it out"]}`), or start with `{"cmd":"bootstrap","tutorial":"decline","resume":"new"}`.
   3. Clear the HaX person-chat and any popup: `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}` (briefing choices do not matter here), or `{"cmd":"dismiss","label":"<button text>"}` for a named button. Repeat until `{"cmd":"brief"}` shows no blocking UI and no active minigame.
   4. Before any cooler or main-hallway check: `{"cmd":"eval","fn":"() => window.__test.enterRoom('main_hallway')"}` once (the hallway loads lazily; without it the cooler parks as `no_source`), then walk back with `{"cmd":"enter","room":"reception_lobby"}`.
6. `eval` takes an **arrow-function string**: `{"cmd":"eval","fn":"() => <expression>"}`. A bare expression fails silently. Async work: `"async () => { ... return x; }"`.
7. Night seed (Run A section 3.6 and 6, Run B sections 4.7 and 5): `new-game.sh m03_ghost_in_the_machine --unlock server_room --unlock conference_room_01 --set mission_phase=act2_infiltration --set clone_call_done=true --complete-task clone_rfid_card`. `--unlock` takes the room id (`new-game.rb:133`), so the two rooms are open for walking. Seeding does not replay `unlockAim`: after seeding, read `() => window.gameState.globalVariables.mission_phase` and stop if it is not `act2_infiltration`. Day games need no flags.
8. Events: `{"cmd":"drain"}` returns and clears the bridge's event log (drain at your own steps and keep what you need). **Event names carry an NPC-id or object suffix**: `npc_left_post:zainab_hussain`, `npc_returned_post:zainab_hussain`, `npc_use_started:ffion_mug`, `global_variable_changed:wh_staff_upset`, `room_tone_started:server_room`. Match with `startsWith` or a regex, never equality on the bare name. The log keeps earlier events, so note the time before each step and ignore older entries.
9. The first hit on an NPC is always a real punch: `window.__test.combat.punch()` presses F (one jab per call), after walking next to the NPC with `window.__test.moveToNear('<npcId>')`; confirm `combat.hp('<npcId>')` dropped. That hit is what turns the NPC hostile and fires the reaction wiring. To finish a KO after it, do not keep punching (Run B 1 took about 55 jabs for 10 HP against a moving NPC): call `() => window.npcHostileSystem.damageNPC('<npcId>', window.__test.combat.hp('<npcId>').hp)`, which is the same call a landed punch makes (`player-combat.js:1149`). Check the shape of `combat.hp()` once and adapt the field name. Never `debugKO`, `control('...','hit')` or a set-global shortcut. A parked player must not stand in a door lane (the sofa's east end, `moveTo(165,232)`, is clear).
10. Screenshots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`. Shots named below are required.

Common reads (put them in one helper file in the output folder):

- `ffionPos` = `() => window.npcNeedsSystem.world.npcPos('ffion_rees')`; spawn is (240, 156.8) px. drift = hypot(dx, dy).
- `ffionMode` = `() => window.__test.needs.state('ffion_rees').mode` (also `levels`, `job`); needs log `window.__test.needs.log()`.
- Sips = log entries `npc_use_started:ffion_mug`; leaving the post = `npc_left_post:ffion_rees`.
- HaX phone thread (the real reader): `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))` (`npc-manager.js:838`). Barks and timed texts may be missing from it; if the text you expect is not listed, open the phone UI (`{"cmd":"openInventoryItem","item":"phone"}`, then the HaX contact via `mg clickText`) and take the shot `hax_text.png` instead. The shot is required for every HaX text check below whether or not the history shows it.
- Talk to an NPC: `{"cmd":"converse","id":"<npcId>","choices":[...]}` after a real approach (`moveToNear`). Plan note: open every talk with a real tap or approach from the front, not a helper that skips reach. `converse` stops at an unnamed choice; close the conversation (`{"cmd":"dismiss","label":"<its close button>"}` or Escape via `{"cmd":"pressKey","key":"Escape"}`) before moving on.

---

# RUN A: sections 3 and 6

## 3. Slice 10.3: Ffion routine

**3.1 Natural rhythm and 3.2 drift (one fresh day game, nothing forced, no conversation, no VM, player parked at the east end of the sofa).** Install a sampler with `eval` (200 ms interval storing drift, mode, current anim key of her sprite, and `npc_use_started:ffion_mug` times; store on `window.__mon`). Let it run 10 real minutes, polling `window.__mon` once a minute with short calls (no foreground `sleep` over 60 s). Pass:
- first sip at most 240 s after load (expected about 150 s), second within 540 s of the first (expected 450 s); a drink pose (`npc-ffion_rees-pose_drink-<dir>`) seen during each sip; record the direction (R1 forced sips showed `drink-left`, Run A 1's natural sip `drink-up`: either passes);
- max drift at most 2 px; no `npc_left_post:ffion_rees`; no sample with a walk (`mode === 'returning'` is allowed only for under 1 s in a row and only while drift is under 12 px; longer, or with drift over 12 px, fails).

**3.3 Talk mid-sip (fresh day game).** Force thirst 5 (`window.__test.needs.set('ffion_rees','thirst',5)`). Poll every 1 s until `window.__test.needs.state('ffion_rees').job?.phase` is `using` (the needs `mode` reads `job` during a sip, never `using`), then `converse` with her (`choices: []`, it stops at the first choice, which is enough). Pass: the talk opens, the dialogue box shows her line (shot `ffion_talk_midsip.png`), and after closing she is within 12 px of spawn within 10 s.

**3.4 RFID clone mid-sip (fresh day game).** Seed nothing, no `--complete-task`. Force thirst 5, poll for `job?.phase === 'using'` (see 3.3), then run the real clone route. The route is `tools/playtest/m03-r1-fix-proof.mjs` with `STEP=ffion` (a Playwright script; the same calls through the bridge are):
1. `{"cmd":"converse","id":"ffion_rees","choices":["Lean in","Where do I sign","Freelance","thanks|sign"]}`. It opens the badge reader (RFID minigame) from her hub knot "Lean across the desk". If it stops at an unnamed choice, report the options and pick the one containing "Lean".
2. Read `{"cmd":"mg","action":"getState"}`; the minigame id is `rfid`. Click through it by label with `{"cmd":"mg","action":"clickText","args":["Darkside"]}`, wait about 15 s, then `["Save"]`. If a label is missing, list the controls from `getState` and report them; do not skip the minigame. Fallback: `mg clickText` with `Crack|Read|Clone|Start`, as the script does.
3. Pass: `reception_badge_cloned` is true (`() => window.gameState.globalVariables.reception_badge_cloned`; only Ffion's `card_cloned` mapping with cardName 'Staff Access Badge' sets it, so it proves the event even if `drain` misses it) and task `copy_staff_badge` is completed. `clone_reception_badge` stays open: it completes only when the conference door opens (scenario `_comment` on that task).

**3.5 `conversation_closed:ffion_rees` still sends Yusuf for coffee.** After closing the 3.3 talk in a fresh game, within 60 s Yusuf's `mode` leaves `idle` for a coffee job (`window.__test.needs.state('yusuf_demir').job.targetId === 'reception_coffee'`; the mapping does `needs.set`, you do not).

**3.6 Night (night-seeded game, section 0 step 7).** Pass: the night charger bark plays (barks never reach `drain`: read `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log` for the `ffion_rees` line; the player spawns in reception, so it fires at load and waits behind the opening HaX briefing until that closes), the NO-21 hide fires once her night answer is given (her sprite hidden, `needs.state('ffion_rees').job?.phase` not `using`), and no `npc_use_started:ffion_mug` appears while she is hidden over 3 minutes. Shot `night_reception.png`.

**3.7 Day KO (fresh day game, real punches).** Knock her out in reception: one real `combat.punch()` that lands, then finish the KO with `damageNPC` as in setup 9. Pass: `receptionist_ko` true; her badge and card can be picked up where she fell, in `reception_lobby` (`() => window.__test.roomContents('reception_lobby')` lists them); no `npc_use_started:ffion_mug` for 10 minutes afterwards.

**3.8 `wh_staff_upset` stops the mug (fresh day game).** Hit Zainab once with a real punch (4.1 step 1 below). Pass: `wh_staff_upset` true, no `npc_use_started:ffion_mug` over 10 minutes with thirst forced to 5 at the start.

**3.9 Reload mid-sip (fresh day game).** Force thirst 5, poll for `job?.phase === 'using'` (see 3.3), then `{"cmd":"eval","fn":"() => { location.href = location.pathname + '?skip_resume=1'; }"}` and wait for the title screen and `isReady` (a plain `location.reload()` can start a new game). Pass: within 15 s after reload she is within 12 px of spawn. (The Mission Brief popup reappearing and the start-room spawn are expected, not findings.)

**Mug render (any day game).** Shot `ffion_mug_counter.png`: the mug cluster sits on the counter's east end, not floating, clear of the talk spot below the counter. One `ffion_mug` object only (`roomContents('reception_lobby')` lists it once; reload once as in 3.9 and confirm the position does not change).

Write step, game id and result to `<out>/LIVE_FFION.md`.

## 6. Slice 10.6: walkthrough (one night-capable game)

Run the m03 critical path once with office life on: clone Ffion's badge as in 3.4 (mid-sip if it lines up), interview, night, server room with the VM flags seeded through `new-game.sh --submit-flag <FLAG_ID>` for the ids the orchestrator's brief lists (never a hand edit), ending. Use `converse` for every talk. Pass: nothing blocks or reorders a step; every `objective_task_completed` in `drain` fires in the order of `STORY_FACTS.md`; credits roll (watch `#bv-cr-label` as in `.claude/skills/playtest-scenario/SKILL.md`, "Read the credits while they play"). Report any step that took a long detour because of a needs trip or a sip. If the run cannot reach the ending in the agent's budget, write the last completed task and stop; do not seed past it.

Write the result to `<out>/LIVE_WALK.md`.

---

# RUN B: sections 4 and 5

## 4. Slice 10.4: attack probe (first hit a real punch, KO finished as in setup 9; one fresh game per step)

Every step: real `combat.punch()` presses from next to the NPC, one per call, re-reading `combat.hp(<npcId>)`. Before the hit, `wh_staff_upset` is false (read it); after, record every item below. "Quiet after" means for 3 real minutes after the hit: no `npc_chatted`, no exchange line, no new `npc_use_started` for `reception_coffee`, `hallway_cooler` or `ffion_mug`.

1. Zainab seated at her laptop: one real hit, check; then finish the KO as in setup 9, check `zainab_ko`.
2. Zainab on the way to the cooler (force thirst 5 after setting caffeine to 100; call `enterRoom('main_hallway')` first; poll until she is in the north doorway of reception with `needs.state` mode walking): one hit.
3. Yusuf at the coffee machine in phase `using` (force caffeine 5, poll for `job?.phase === 'using'` (see 3.3)): one real hit, then finish the KO as in setup 9.
4. Ffion hit **once**, not knocked out: stop after the first landed hit (`combat.hp('ffion_rees')` dropped, `ko` false).
5. Zainab and Yusuf mid-exchange at the coffee machine (force both caffeine low together, wait for an exchange line, or settle for both at the machine): hit one.
6. Ffion's leash. Hit her once by day. **Her fight keeps her in reception; the 3-minute quiet window cannot start until she gives up.** Walk into `main_hallway` (`enter` with room `main_hallway`): that is where her leash gives up. Wait there, then return to `reception_lobby`. Pass: she did not follow through the door; within 60 s of your return she is within 12 px of spawn. Then, in a fresh game, land one real punch in reception and finish the KO as in setup 9 and confirm the badge and card are on the floor in `reception_lobby` (as 3.7). The same walk-out applies to step 4: do it after the 4.4 reads, then start the quiet window.
7. Night run (night-seeded game, section 0 step 7): hit Ffion once after the night turn. Pass: `receptionist_attacked` true, the HaX text once, `wh_staff_upset` still false.

For steps 1 to 5 pass: `wh_staff_upset` changes false to true once (one `global_variable_changed:wh_staff_upset` with old value false in `drain`; a later same-value true to true event from the KO mapping is expected and harmless, B1 diagnosis); the player losing HP while the hit NPC fights back is by design (authored fighters with a leash); both stations and the mug off, quiet after; Zainab's and Yusuf's talk opens on the upset variant (open one with `converse` and take `upset_talk.png` for step 1); nobody chases out of `reception_lobby` and `main_hallway`; after a reload (as in 3.9) the state is kept (`wh_staff_upset` still true, stations still off 30 s later). HaX "Leave the staff alone" appears once for steps 1, 2, 3 and 5 and not for step 4: read the thread with the HaX phone-thread reader in "Common reads", and take `hax_text.png` for each step you check.

Step 4 also: `receptionist_attacked` true; the HaX text "Hands off the receptionist. She's a bystander." appears once; `wh_staff_upset` true by day; no "Leave the staff alone" (`wh_staff_attacked` stays false).

**4.4 credits seeding (two separate games, do not play the ending).**
1. `new-game.sh m03_ghost_in_the_machine --set receptionist_attacked=true` (game X) and `new-game.sh m03_ghost_in_the_machine --set receptionist_attacked=true --set receptionist_ko=true` (game Y). The `--set` flags write the globals at game creation; do not edit the game row by hand.
2. In each game's session, run this through `eval` (it is `tools/playtest/m07-credits-ray-proof.mjs` adapted; it rebuilds the ending sequence the credits would roll, without playing it):
   `{"cmd":"eval","fn":"async () => { const m = await import('/break_escape/js/music/closing-sequence.js'); const g = window.gameState.globalVariables; const test = (c) => { try { return !!new Function('globalVars', 'return (' + c + ');')(g); } catch (e) { return false; } }; const r = m.replayEndingEntry(window.gameScenario.music?.events, g, (c) => test(c)); return { found: !!r, lines: (r ? r.sequence : []).map(s => s.text).filter(t => /FFION/.test(t)) }; }"}`
   (if `found` is false, list the entries whose `condition` mentions `receptionist_attacked`, report, and stop; do not weaken the check).
3. Pass for X: `lines` contains "FFION REES, WHITEHAT RECEPTION: STRUCK AT HER OWN DESK". Pass for Y: it contains "KNOCKED OUT AT HER OWN DESK" and **not** "STRUCK". Before the ending step, `() => window.endingCheck.openOptional().map(o => o.taskId)` may list optional tasks; note them (aims and optional tasks need `--complete-task` for the main tasks that unlock them, rule in PROOF_BRIEF_RULES) but do not complete them.

Write step, game id and result to `<out>/LIVE_ATTACK.md`. V4 stays a warning after this (the `E1_PROBE_PASSED` constant is not touched on this branch).

## 5. Slice 10.5: room tone (night-seeded game for 5.1 and 5.3, day game for 5.2)

Read the active room with `() => window.__test.getState()`; read tone events from `drain`; read the playing beds with `eval` on `window.soundManager` (find the playing keys; if the shape is unclear, report and rely on `room_tone_started`).

5.1 Night: from `main_hallway` go into `server_room` (`{"cmd":"enter","room":"server_room"}`; it is unlocked by the seed). Pass: `room_tone_started:server_room` once with key `server_room_ventilation`; the bed is playing in the room; return to `main_hallway`: the bed stops and no bed plays there; re-enter: no second `room_tone_started` (once per room).
5.2 Day: in `reception_lobby` no `room_tone_started:reception_lobby`; set Yusuf's caffeine to 5 (`needs.set('yusuf_demir','caffeine',5)`) and when the pair use the coffee station its start sound plays (`npc_use_started:reception_coffee` plus a sound event or the office-visuals log entry).
5.3 Night: `reception_lobby`, `executive_wing_hallway` and `conference_room_01` (unlocked by the seed): no `room_tone_started` for them.

Write results to `<out>/LIVE_TONE.md`.

---

## 7. Hand back (both runs)

Report PASS/FAIL per numbered check with the evidence line for each (numbers, event names, shot paths), every game id you created, your server and driver PIDs. Run A covers 3.1 to 3.9, the mug render and 6; Run B covers 4.1 to 4.7, 4.4 credits and 5.1 to 5.3. Before handing back close every session (`session-stop.sh`), stop the server by its recorded PID, and check `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with the numbers. Fallback if 3.1 or 3.2 fail on a drift or approach-cell reading over 12 px: report the readings; the build agent re-measures once (PLAN.md 11, Fallback) before dropping the mug.
