# m03 office life: live proof recipe (for a Haiku proof agent, Sonnet checks its claims)

Covers PLAN.md 10.2 to 10.6. Build commits are on `feat/m03-office-life`; run everything from the worktree `.claude/worktrees/m03-office`. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` into your brief verbatim and obey it. Your output folder is `tmp/handover/missions/proof_m03_office/` in the **main** checkout (not the worktree). Write only there. Never print a code, PIN, password or flag value; none of the checks below needs one.

## 0. Setup

1. Port 3862, a keyless server from the worktree (recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). Check `ss -ltn | grep ':3862'` prints nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3862 BREAK_ESCAPE_STANDALONE=true`. Confirm the log has the `GEMINI_API_KEY ... not set` warning (keyless) before going on. Record the puma PID from `ss -ltnp | grep ':3862'`.
2. A fresh game per run: `GID=$(tools/playtest/new-game.sh m03_ghost_in_the_machine [seed flags] | <read the printed id>)`. Append the id to `games.txt` in your output folder at once. Before driving, read the loaded game's scenario name through the bridge and stop if it is not `m03_ghost_in_the_machine`. Never type an id by hand.
3. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3862/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the printed tag and the driver PID (`tools/playtest/$GID.pid`). Send commands with `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`.
4. In every session first run `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never set `fixedStep=false`). The needs clock runs 1.00 needs-minute per real minute in this setting (MEASURE_R1.md A), outside the VM.
5. Seeding for **night** games: `--set mission_phase=act2_infiltration --set clone_call_done=true --complete-task clone_rfid_card` (seeding does not replay unlockAim: after seeding, check `window.gameState.globalVariables.mission_phase` through `eval` and stop if it is not the night value). Day games need no flags.
6. Events: the bridge logs events; read them with `{"cmd":"drain"}` (drains the log, so drain at your own steps and keep what you need) or hook one with `eval`. Read a global with `eval`: `() => window.gameState.globalVariables.<name>`. NPC needs state: `window.__test.needs.state('ffion_rees')` (fields `mode`, `levels`, `job`); needs log: `window.__test.needs.log()`. NPC position: `window.npcNeedsSystem.world.npcPos('ffion_rees')`.
7. Real punches only: `window.__test.combat.punch()` presses F (one jab per call), after walking the player next to the NPC with `window.__test.moveToNear('<npcId>')`. Never use `debugKO`, `control('...','hit')` or a set-global shortcut for 10.4. Hold-off: parked player must not stand in a door lane.
8. Screenshots: `{"cmd":"screenshot","path":"<out>/<name>.png"}`. Shots named below are required.

Common reads (put in one helper file in your output folder):

- `ffionPos` = `window.npcNeedsSystem.world.npcPos('ffion_rees')`; spawn is (240, 156.8) px. drift = hypot(dx, dy).
- `ffionMode` = `window.__test.needs.state('ffion_rees').mode`.
- Sips = log entries named `npc_use_started:ffion_mug`; `npc_left_post` entries with `npcId === 'ffion_rees'`.

## 1. Static re-check (no game)

Run once, before the live work: `ruby scripts/validate_scenario.rb scenarios/m03_ghost_in_the_machine/scenario.json.erb` ends `0 errors`, 15 warnings. Stop and report if not.

## 2. Slice 10.2: trip and lock re-measure (one game, day)

Poll to be sure Zainab is seated at the laptop and the pair are in reception before each trip (`needs.state('zainab_hussain').mode === 'idle'`, in reception).

For each of 5 coffee trips then 5 cooler trips: force the need with `window.__test.needs.set('zainab_hussain','caffeine',5)` (coffee) or `...'thirst',5` (cooler), after setting the **other** need to 100 so only one trip starts. Park the player at the sofa's east end, clear of the doors. Poll (every 1 s, up to 90 s) until `npc_left_post` for her appears; record `expectedAwayMs` from its payload and read `zainab_laptop_owner_away` and `zainab_laptop_screen_locked` once at 10 s into the trip and once 2 s before `npc_returned_post`; record real away (`npc_left_post` to `npc_returned_post`) in seconds. Wait for her to be back and idle before the next trip.

Pass: every coffee trip has `expectedAwayMs` at most 21000 and the screen not locked at both reads. Every cooler trip has `expectedAwayMs` at least 27000 and `zainab_laptop_screen_locked` true at the second read. If a margin breaks, report the table and stop; do not edit the scenario.

Output: a table `trip | kind | expectedAwayMs | real away s | owner_away | locked`.

## 3. Slice 10.3: Ffion routine

Plan note: open every talk with a real tap from the front of Ffion (`window.__test.clickAt` on her sprite or the bridge `interact` with a real approach), not a helper that skips reach.

**3.1 Natural rhythm and 3.2 drift (one fresh day game, nothing forced, no conversation, no VM, player parked at the east end of the sofa).** Install a sampler with `eval` (200 ms interval storing drift, mode, and `npc_use_started:ffion_mug` times; store on `window.__mon`). Let it run 10 real minutes (one `cmd.sh ... 700`-timeout wait loop, polling `window.__mon` once a minute; no `sleep` of over 60 s in a foreground call, use short polls). Pass:
- first sip at most 240 s after load (expected about 150 s), second within 540 s of the first (expected 450 s); pose `npc-ffion_rees-pose_drink-left` seen during each sip (read the sprite's current anim key in the sampler);
- max drift at most 2 px; no `npc_left_post` for `ffion_rees`; no sample with a walk (`mode === 'returning'` is allowed only for under 1 s in a row and only while drift is under 12 px; any longer, or with drift over 12 px, fails).

**3.3 Talk mid-sip (fresh day game).** Force thirst 5 (`needs.set('ffion_rees','thirst',5)`). Poll until `mode` shows `using`, then tap-talk to her. Pass: the talk opens, the dialogue box shows her line (shot `ffion_talk_midsip.png`), and after closing she ends within 12 px of spawn within 10 s.

**3.4 RFID clone mid-sip (fresh day game).** Seed nothing. Force thirst 5, poll for `using`, then run the clone route through the bridge the way a player does (open the badge cloner while within range of her, save the clone; the wording of the route is in `STORY_FACTS.md` section on reception; use the real minigame, no `--complete-task`). Pass: `card_cloned` seen and `reception_badge_cloned` true.

**3.5 `conversation_closed:ffion_rees` still sends Yusuf for coffee.** After closing the 3.3 talk in a fresh game, within 60 s Yusuf's `mode` leaves `idle` for a coffee job (`needs.state('yusuf_demir').job.targetId === 'reception_coffee'`, caffeine forced low is not needed: mapping `needs.set` does it).

**3.6 Night (night-seeded game).** Pass: the night charger bark plays (a `bark` log entry or visible bark text from `ffion_rees`), the NO-21 hide fires once her night answer is given (her sprite hidden, `needs.state('ffion_rees')` not `using`), and no `npc_use_started:ffion_mug` appears while she is hidden over 3 minutes. Shot `night_reception.png`.

**3.7 Day KO (fresh day game, real punches).** Knock her out in reception (`combat.punch()` loop with `combat.hp('ffion_rees')` read each 500 ms until `ko`). Pass: `receptionist_ko` true; her badge and card can be picked up where she fell, which is in `reception_lobby` (`window.__test.roomContents('reception_lobby')` lists them, or the interact bridge picks them up); no `npc_use_started:ffion_mug` for 10 minutes afterwards.

**3.8 `wh_staff_upset` stops the mug (fresh day game).** Hit Zainab once with a real punch (see 4.1 step 1). Pass: `wh_staff_upset` true, no `npc_use_started:ffion_mug` over 10 minutes with thirst forced to 5 at the start.

**3.9 Reload mid-sip (fresh day game).** Force thirst 5, poll for `using`, reload the page (`{"cmd":"eval","fn":"() => location.reload()"}` then wait for `isReady`). Pass: within 15 s after reload she is within 12 px of spawn. (A reload brings back the start-room spawn; the Mission Brief popup reappearing is expected and not a finding.)

**Mug render (any day game).** Shot `ffion_mug_counter.png`: the mug cluster sits on the counter's east end, not floating, clear of the talk spot below the counter. One `ffion_mug` object only (`roomContents('reception_lobby')` lists it once; reload once and confirm the position does not change).

## 4. Slice 10.4: attack probe (real punches, one fresh game per step)

Every step: hit with real `combat.punch()` presses from next to the NPC. Before the hit, `wh_staff_upset` is false; after, record every item below. "Quiet after" means for 3 real minutes after the hit: no `npc_chatted`, no `exchange` line, no new `npc_use_started` for `reception_coffee`, `hallway_cooler` or `ffion_mug`.

1. Zainab seated at her laptop: one hit, check; then punch until KO, check `zainab_ko`.
2. Zainab on the way to the cooler (force thirst 5, poll until she is in the north doorway of reception, `needs.state` mode walking): one hit.
3. Yusuf at the coffee machine in phase `using` (force caffeine 5, poll for `using`): punch until KO.
4. Ffion hit **once**, not knocked out (stop punching after the first landed hit: `combat.hp('ffion_rees')` dropped, `ko` false; use one `punch()` per call and re-read).
5. Zainab and Yusuf mid-exchange at the coffee machine (force both caffeine low together, wait for an exchange line to start, or settle for both at the machine): hit one.
6. Ffion's leash: hit her by day, then walk into `main_hallway`. Pass: she does not follow through the door; within 60 s she is back within 12 px of spawn. Then, in a fresh game, punch her until KO in reception and confirm the badge and card are on the floor in `reception_lobby` (as 3.7).

For steps 1 to 5 pass: `wh_staff_upset` true and written once (read it before and after; `global_variable_changed:wh_staff_upset` appears once in the log); both stations and the mug off, quiet after; Zainab's and Yusuf's talk opens on the upset variant (open one and shot `upset_talk.png` for step 1); nobody chases out of `reception_lobby` and `main_hallway`; reload keeps the state (`wh_staff_upset` still true, stations still off 30 s after reload). HaX "Leave the staff alone" appears once for steps 1, 2, 3 and 5 and not for step 4 (read the phone message log: `eval` on `window.phoneMessages` or the phone UI shot `hax_text.png`).

Step 4 also: `receptionist_attacked` true; the HaX text "Hands off the receptionist. She's a bystander." appears once; `wh_staff_upset` true by day; no "Leave the staff alone" (`wh_staff_attacked` stays false). Seed the ending through the bridge (do not play it: `new-game.sh ... --set receptionist_attacked=true` in a separate game and open the credits through the ending path the other m0x proofs use) and check the credits list shows "FFION REES, WHITEHAT RECEPTION: STRUCK AT HER OWN DESK" and, with `receptionist_ko` also set true, shows "KNOCKED OUT AT HER OWN DESK" and **not** "STRUCK". Remember that aims and optional tasks need `--complete-task` for the main tasks that unlock them (rule in PROOF_BRIEF_RULES), and check `endingCheck.openOptional()` before the ending step.

Night run (night-seeded game): hit Ffion once after the night turn. Pass: `receptionist_attacked` true, the HaX text once, `wh_staff_upset` still false.

Write step, game id and result to `<out>/LIVE_ATTACK.md`. V4 stays a warning after this (the `E1_PROBE_PASSED` constant is not touched on this branch).

## 5. Slice 10.5: room tone (night-seeded game for 5.1 and 5.3, day game for 5.2)

Read the active room with `window.__test.getState()`; read tone events from the log; read the playing beds with `eval` on the sound manager (`window.soundManager`, find the playing keys; if the shape is unclear, report and rely on `room_tone_started`).

5.1 Night: walk from `main_hallway` into `server_room` (`enterRoom('server_room')`). Pass: `room_tone_started:server_room` once with key `server_room_ventilation`; the bed is playing in the room; return to `main_hallway`: the bed stops and no bed plays there; re-enter: no second `room_tone_started` (once per room).
5.2 Day: in `reception_lobby` no `room_tone_started:reception_lobby`; force caffeine low on Yusuf and when the pair use the coffee station its start sound plays (`npc_use_started:reception_coffee` plus a sound event or the office-visuals log entry).
5.3 Night: `reception_lobby`, `executive_wing_hallway` and the conference room: no `room_tone_started` for them.

Write results to `<out>/LIVE_TONE.md`.

## 6. Slice 10.6: walkthrough (one night-capable game)

Run the m03 critical path once with office life on: clone Ffion's badge (mid-sip if it lines up), interview, night, server room with the VM flags seeded through `--submit-flag` (never a hand edit), ending. Pass: nothing blocks or reorders a step; every `objective_task_completed` fires in the order of the walkthrough; credits roll. Report any step that took a long detour because of a needs trip or a sip.

## 7. Hand back

Report PASS/FAIL per numbered check (2, 3.1 to 3.9 plus mug render, 4.1 to 4.6 plus night run, 5.1 to 5.3, 6) with the evidence line for each (numbers, event names, shot paths), every game id you created, your server and driver PIDs. Before handing back close every session (`session-stop.sh`), stop the server by its recorded PID, and check `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with the numbers. Fallback if 3.1/3.2 fail on a drift or approach-cell reading over 12 px: report the readings; the build agent re-measures once (PLAN.md 11, Fallback) before dropping the mug.
