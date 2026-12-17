# m08 office-life delta: live proof recipe (Haiku runs, Sonnet checks their claims)

Covers `DELTA_PLAN.md` 10.2 and 10.3. Build commits are on `feat/m08-office-delta`; run everything from the worktree `.claude/worktrees/m08-office-delta`. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) into every brief verbatim, under "## Standard rules for every proof and playtest agent (paste verbatim)", and obey it. Never print a code, PIN, password or flag value.

Nine small runs, one Haiku agent each, run one after the other (never two drivers at once): P1, P2, P3, P4, P5, P6, P7, P8, P9. Then W, one Sonnet agent. A Sonnet checks any Haiku FAIL or surprising PASS before a fix. Results go in `office_life/DELTA_LIVE.md` (run, game id, commit, result), written in the **main** checkout under `tmp/handover/missions/m08_delta/` (output folder `OUT`; shots in `OUT/shots/`, driver scripts and `games.txt` there too). Nothing under `/tmp`.

## 0. Setup (every run)

1. Static: `ruby scripts/validate_scenario.rb scenarios/m08_the_mole/scenario.json.erb` ends `0 errors (0 known), 34 warnings` (33 on the base plus one named below). Stop and report if not.
   - The extra warning is intended: HaX has two `onceOnly` mappings on `global_variable_changed:vector_hostile` (the base mapping at index 69 and the delta setter at 113) that can pass together. Both firing is wanted.
2. Ports 3903 and 3907 only. Check `ss -ltn | grep -E ':3903|:3907'` prints nothing, start a keyless server from the worktree on 3903 (3907 if 3903 is busy; recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1), record its PID, and kill it by that PID at the end. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8`.
3. A fresh game per run (and per fresh-game check below): `GID=$(tools/playtest/new-game.sh m08_the_mole <seed flags> | <read the printed id>)`. Run `new-game.sh` once per game. Append the id to `OUT/games.txt` at once (`>>`/`tee -a` only; never read the file). Never type an id by hand. Assert the loaded game's scenario is `m08_the_mole` before driving.
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:<port>/break_escape/games/$GID --log OUT/session_$GID.jsonl`. Record the tag and driver PID. Send commands with `tools/playtest/cmd.sh $GID '<json>'`. Close with `tools/playtest/session-stop.sh $GID` and confirm with `ps -eo pid,etimes,cmd | grep playtest-session` that none of your drivers is left.
5. First commands, in order:
   1. `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never `fixedStep=false`).
   2. `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}`; repeat `{"cmd":"dismiss","label":"<button text>"}` until `{"cmd":"brief"}` shows no blocking UI or minigame.
6. `eval` takes an arrow-function string: `{"cmd":"eval","fn":"() => <expression>"}`.
7. Audit seed (every run marked "audit"): `new-game.sh m08_the_mole --complete-task read_the_archives --complete-task brief_with_netherton`. `--set` does not replay `global_variable_changed` mappings, and `--complete-task` does not guarantee `found_badge_audit`: check `() => window.gameState.globalVariables.found_badge_audit`. If false, enter `security_archives` through the bridge and read the badge audit printout as a player would, then wait 3 s. The watch (Julian, Agnieszka) are hidden until it is true; confirm both appear in `operations_floor` before any check.
8. Reads (put them in one helper file in OUT):
   - `pos(id)` = `() => window.npcNeedsSystem.world.npcPos('<id>')` (px). Tile = px / 32. Spawns (tiles): director_netherton (6.8, 6.2) = (217.6, 198.4) px; agent_vector (5.2, 4.8) = (166.4, 153.6); background_analyst (8.2, 7.0) = (262.4, 224); julian_sallow (3.2, 6.59); agnieszka_duda (3.2, 5.09); agent_phantom (5.2, 3.95); agent_nightshade (5.45, 5.8); background_agent (6.6, 5.3); receptionist_ai (5.6, 3.8); agent_0x99_person (3.0, 7.6).
   - Globals: `() => ({ a: gv.X, ... })` with `gv = window.gameState.globalVariables`. Pass condition for any global: one false to true change. `setGlobal` re-emits `global_variable_changed` on the same value, so count the false-to-true transition (sample before and after the hit), not the number of events.
   - HaX phone thread: `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`. If a timed text is not listed, open the phone UI and screenshot it.
   - Barks and pool lines: `window.__test.combat.barkLog()` and `window.npcWorldBubbles.log`. Never `drain` for these.
   - Hostility: `() => window.__test.combat.hp('<id>')`, and `window.npcManager.getNPC('<id>')?.isHostile` (if undefined, sample the NPC's position over 3 s: it approaches).
   - Needs: `window.__test.needs.state('<id>')` (`mode`, `job`, `levels`) and `window.__test.needs.log()`.
9. Punches are real: walk next to the NPC with `window.__test.moveToNear('<id>')`, then `window.__test.combat.punch()` (one jab per call, presses F); confirm `combat.hp('<id>')` dropped. Do not use the bridge KO helper for any check that says "hit". A KO check finishes with `damageNPC` after one real punch has landed. Hold block with `window.__test.combat.block(true)` where a run says so, and record player health after each check.
10. Talks open with a real tap-to-walk from the front, not `converse` alone: `moveToNear`, tap the NPC from the front side (the tile the NPC faces), then confirm the dialogue is open (`{"cmd":"brief"}` or the talk UI). A bridge `interact` hides talk-reach bugs.
11. Shots: `{"cmd":"screenshot","path":"OUT/shots/<name>.png"}`. Every shot named below is required.

## P1. Director leash (fresh day game, no seed)

- **P1a** Walk to the Director in `director_office` (real tap-to-walk talk is not needed here). One real punch; confirm `hp` dropped. Walk out through the lobby door into `main_lobby` and stand 3 tiles inside the lobby for 20 s. Pass: sampling `pos('director_netherton')` every 500 ms for 20 s never shows a room change (the NPC stays in `director_office`: `window.npcManager.getNPC('director_netherton').roomId === 'director_office'` throughout), and by the end it is within 12 px of (217.6, 198.4). Record the farthest distance from spawn and the return time. Shot `p1a_lobby.png`.
- **P1b** Within the same game: HaX's "stays in his office" text arrives once in the phone thread (read the thread once after the punch; count messages that contain "his office").
- **P1c** Fresh game. Walk in, real punches until `netherton_ko`, then pick up the keycard in `director_office`: pass if `window.__test.roomContents` (or the room's objects list) shows the card inside `director_office` bounds and `netherton_card_taken` can be set. HaX's KO relay text appears in the phone thread. Shot `p1c_card.png`.

## P2. Suspect leashes (three fresh games, no seed)

- **P2a** Vector: real punch in `operations_floor`, walk out through the lobby door. Pass: `pos('agent_vector')` never leaves the ops floor and ends within 12 px of (166.4, 153.6). Record return position and time.
- **P2b** Fresh game. Nightshade in `cryptography_lab`: same check, post (5.45, 5.8) tiles.
- **P2c** Fresh game. Phantom in `intel_analysis`: same check, post (5.2, 3.95) tiles.
Fallback rule (plan 11): if a leash makes a story fight unwinnable or lets a KO land outside the NPC's room, report which NPC; do not fix.

## P3. Watch struck, part 1 (audit seed, fresh game)

- **P3a** Real punch on Julian once; walk off the floor into `main_lobby`. Pass: `julian_hostile` false to true (one transition), `ops_watch_upset` true, HaX's watch text "That's the night watch." appears exactly once in the thread. Wait until `pos('julian_sallow')` is within 12 px of his seat; then talk to Agnieszka from the side away from Julian (real tap-to-walk, approach from her far side; they sit 48 px apart and Julian's leash is 96 px). Pass: her talk opens "I've nothing to say to you." Close the talk. Shot `p3a_agnieszka.png`.
- **P3b** Same game, player in earshot of the cooler (`overhearRadius` 360 px), wait 9 min (real time). Pass: `barkLog()` and `window.npcWorldBubbles.log` hold no `chatter:cooler` pool line and no `ex_*` exchange line. Record whether Agnieszka goes to the cooler (her thirst turns urgent at about 5.1 to 7.7 min); that is not a pass condition.

## P4. Fight on the floor (audit seed, fresh game)

Policy: stay more than 96 px from Vector's post (166.4, 153.6) except for the single punch; hold `combat.block(true)` whenever inside 96 px; record health after each check.
- **P4a** One real punch on Vector. Pass: `vector_hostile` false to true and `ops_watch_upset` false to true (one transition each).
- **P4b** Move to a spot inside the cooler's earshot (360 px) and more than 96 px from Vector's post. If none exists, record the nearest spot and its distance and hold block throughout. Wait 3 min. Pass: no pool line and no exchange in `barkLog()` / `npcWorldBubbles.log`. Shot `p4b_spot.png`.
- **P4c** Talk to the analyst at her desk (about 119 px from Vector's post, outside his 96 px chase). First-ever talk, so she has not met you: it opens "I saw that. I'm not saying a word to anyone. Please, just go." and exits with no opener. Talk twice more: the same line once per talk, no loop inside one talk. Pass only if the first talk plays the upset line.

## P5. Hub path for the analyst (audit seed, fresh game)

- **P5a** A calm first talk with the analyst (opener, then her hub: "Still here..." or "Yes?"). Close it.
- **P5b** One real punch on Vector. Second talk with the analyst: it reaches "I saw that..." through the `hub` guard and exits. Third talk: the same line again. Note for testers: a Restart reset clears `vector_hostile` and `analyst_hostile` while `ops_watch_upset` stays true, as built; do not log that as a fault.

## P6. Bystanders (three fresh games, no seed)

- **P6a** Off-duty agent: one real punch in `break_room`. Pass: he stays in `break_room` for 20 s, and a lockpick used in his view afterwards does not fire the locker-catch mapping (`locker_seen_picked` stays false; `offduty_agent_hostile` true).
- **P6b** Fresh game. ATHENA in `main_lobby`: one real punch. Pass: `athena_hostile` true, and for 20 s she does not approach or deal damage (player health unchanged; `pos('receptionist_ai')` within 12 px of (179.2, 121.6)).
- **P6c** Fresh game. HaX in person (`agent_0x99_person`, `break_room`): one real punch. Pass: `hax_hostile` true; for 20 s she neither approaches nor damages (health unchanged; `pos` within 12 px of (96, 243.2)).

## P7. Credits (end-state seeds; `--set` does not replay `unlockAim`, so also pass `--complete-task` for every main task that unlocks them, and check `window.endingCheck.openOptional()` before the step)

Seed: `new-game.sh m08_the_mole --complete-task brief_with_netherton --complete-task interview_vector --complete-task interview_phantom --complete-task interview_nightshade --complete-task read_the_archives --complete-task name_the_mole --complete-task breach_server_room --complete-task recover_gitlist_exposure --complete-task recover_stashed_credentials --complete-task recover_home_flag --complete-task escalate_to_root --complete-task get_suite_code --complete-task confront_nightshade --complete-task decide_the_fate` plus a fate (`--set fate_decided=true --set nightshade_arrested=true`). Then take the debrief to the credits through the bridge as a player would; read the credits lines with `window.__test.credits?.lines()` or screenshot each page.
- **P7a** Game A: punch the analyst and Julian once each (real punches, no KO), then credits. Pass: "A JUNIOR ANALYST: Struck at her desk, and left standing." and "THE NIGHT WATCH: Struck on duty, and left standing." each print once; no KO lines for them.
- **P7b** Game B: knock Julian out and punch Agnieszka only. Pass: "A NIGHT-DUTY OFFICER: Knocked down on the night watch." prints; "THE NIGHT WATCH: Struck" does not.
- **P7c** Game C: touch nobody. Pass: none of the five "struck" lines print.
- **P7d** Game D: punch Julian, force a Restart (the `__test` respawn path), then credits. Pass: no night-watch struck line, `julian_hostile` false, `ops_watch_upset` true. Then punch him again and the line prints.

## P8. Watch unchanged (audit seed, fresh game, no trouble)

Pass: Julian's bark plays once on first entry to `operations_floor` after the audit (`barkLog()`); a cooler trip happens with a pool line (`chatter:cooler`) in earshot; `ex_relief_handover` plays once (`heard_ex_*` set once). Nothing else changes with the leashes and new mappings. Shot `p8_cooler.png`.

## P9. Real tap talk for each changed conversation (audit seed, fresh game)

- **P9a** Real tap-to-walk talk to the analyst from the front, no trouble: opener then hub, no upset line.
- **P9b** After one real punch on Julian (ops_watch_upset true): a real tap talk to Julian opens "Not now, Agent." and the one on the analyst opens the upset line.

## W. Sonnet walkthrough (briefing to credits, office life on, hit nobody)

One run, one Sonnet agent, same rules. Play as a player: the Director's brief, the three interviews, the archives and the audit (the watch appear), flags seeded where VM work would be needed, the naming, the clone, the suite and a fate, the warned ending, credits. Nothing blocks or reorders. Report drag, confusion, anything that sounds wrong for the night, and a verdict on whether the added mappings and leashes were ever felt.
