# m10 office life delta: live proof recipe (Haiku proof runs, one Sonnet walkthrough)

Covers `DELTA_PLAN.md` 10.2 and 10.3. Build commits are on `feat/m10-office-delta`; run everything from the worktree `.claude/worktrees/m10-office-delta`. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief and obey it. Never print a code, PIN, password or flag value; none of the checks needs one. Modelled on `scenarios/m03_ghost_in_the_machine/office_life/PROOF_RECIPE.md`.

Eight small runs, one Haiku agent each, run one after another (never two drivers at once), then one Sonnet walkthrough. Output folder for every run: `tmp/handover/missions/m10_delta/` in the **main** checkout (not the worktree); shots in its `shots/`. Write only there, driver scripts included. Output files: `LIVE_<run>.md`.

| Run | Plan ref | Checks | Port |
|---|---|---|---|
| A Hit Darren | L1 a, b | struck and upset globals and HaX text; leash | 3905 |
| B Upset talk and Restart | L1 c, d | Sofia's upset line, repeat once; Restart clears the struck global | 3905 |
| C Hit Sofia, then Darren | L2 a, b, c | second extra, no second text, kettle off | 3905 |
| D Pool gates | L3 a, b, c | pool lines stop on upset and on release | 3905 |
| E Team KO | L4 | upset lines without a struck text | 3905 |
| F Credits | L5 a, b, c, d (and L1 e) | clause order per state | 3905 |
| G Room tone | L6 a, b, c, d | server bed in hall and power room; quiet elsewhere; kettle boil | 3905 |
| H Voiced lines | L7 | run only after the three clips are voiced | 3905 |
| W Walkthrough (Sonnet) | 10.3 | briefing to credits | 3909 |

## 0. Setup (every run)

1. Static check once per run: `ruby scripts/validate_scenario.rb scenarios/m10_full_disclosure/scenario.json.erb` ends with 0 ERROR lines and 77 WARNING lines (77 is the measured count on the built tree; the plan's 79 did not appear because the validator does not evaluate `!== true` conditions in its CHECK 5 overlap test). Stop and report if different.
2. Server: a keyless server from the worktree on the run's port. `ss -ltn | grep ':3905'` must print nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3905 BREAK_ESCAPE_STANDALONE=true` (recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). The log must show the `GEMINI_API_KEY ... not set` warning before you go on. Record the puma PID from `ss -ltnp | grep ':3905'`. Walkthrough W uses 3909 the same way. A run that follows another on the same port starts and stops its own server.
3. A fresh game per check that says so: `GID=$(tools/playtest/new-game.sh m10_full_disclosure [seed flags] | <read the printed id>)`. Run `new-game.sh` once per game. Append the id to `games.txt` in the output folder at once; never type an id by hand. Before driving, read the loaded scenario with `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}` and stop if it does not name m10. Start room is `forward_post`; `darren_price` and `sofia_marchetti` stand at the yard kettle (`window.npcNeedsSystem.world.npcPos('darren_price')` is not null).
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:<port>/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the printed tag and driver PID (`tools/playtest/$GID.pid`). Send commands with `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`. One session open at a time.
5. First commands in every session, in this order:
   1. `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never `fixedStep=false`).
   2. `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}` until `{"cmd":"brief"}` shows no blocking UI and no active minigame. The Mission Brief popup coming back after a reload and the start-room spawn are expected.
6. `eval` takes an **arrow-function string**: `{"cmd":"eval","fn":"() => <expression>"}`; async work uses `"async () => { ... return x; }"`.
7. Events: `{"cmd":"drain"}` returns and clears the bridge log. Event names carry a suffix (`npc_attacked:darren_price`, `global_variable_changed:fp_darren_struck`, `npc_use_started:fp_kettle`, `room_tone_started:server_hall`); match with `startsWith` or a regex. Note the time before each step and ignore older entries.
8. **A global passes on one false-to-true change**, not on exactly one `global_variable_changed` event: an eventMapping `setGlobal` re-emits the event even when the value does not change, so same-value re-emits are expected and harmless. Read the value before the step (false) and after (true), and count the false-to-true transitions only.
9. **Barks and HaX texts never reach `drain`.** Read barks with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log` (never drain them). HaX texts: `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`. If the text you expect is not listed, open the phone (`{"cmd":"openInventoryItem","item":"phone"}`, then the HaX contact via `mg clickText`) and take the shot `hax_text.png`. That shot is required for every HaX text check.
10. **Real punches.** The first hit on an NPC is a real punch: walk next to the NPC with `window.__test.moveToNear('<npcId>')`, call `window.__test.combat.punch()` (one jab per call) and re-read `window.__test.combat.hp('<npcId>')` until it drops (check the field name once). That hit turns the NPC hostile and fires the wiring. A hit NPC with `behavior.hostile` fights back about every 2 s; the leash (chaseRange 32 px) keeps it in the yard, so step away after each hit. To finish a KO, do not keep punching: call `() => window.npcHostileSystem.damageNPC('<npcId>', window.__test.combat.hp('<npcId>').hp)`, the same call a landed punch makes. Never `debugKO`, `control('...','hit')` or a set-global shortcut. The player losing HP to the NPC he hit is by design.
11. **Real tap-to-walk talk, from the front, for every changed conversation (Runs B, E, H).** Park the player south of the NPC (the NPC faces down-screen toward the player), then open the talk with a real tap at the NPC's on-screen position through the session's click command (if the session has none, report that and use `moveToNear` plus `converse`, and say so). A helper that skips reach hides reach bugs. Close each talk with `{"cmd":"dismiss","label":"<close button>"}` or `{"cmd":"pressKey","key":"Escape"}` before moving on.
12. Screenshots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`. Every shot named below is required.
13. Seeding with `new-game.sh --set` does not replay `unlockAim`: aims and their optional tasks stay locked. Where a run seeds, also pass `--complete-task` for the main tasks that unlock them, and read `() => window.gameState.globalVariables.<name>` and `() => window.endingCheck.openOptional().map(o => o.taskId)` before the step you prove. Seeded globals are set at game creation; never edit a game row.

Common reads (one helper file in the output folder):

- `pos(id)` = `() => window.npcNeedsSystem.world.npcPos(id)`; `g(name)` = `() => window.gameState.globalVariables[name]`.
- Darren and Sofia kettle trips: `npc_use_started:fp_kettle` in drain.
- The yard's east exit leads to `blast_tunnel`. "Out of the yard" means `{"cmd":"enter","room":"blast_tunnel"}` (use `{"cmd":"eval","fn":"() => window.__test.enterRoom('blast_tunnel')"}` if the door is shut), then back with `{"cmd":"enter","room":"forward_post"}`.

---

## Run A: hit Darren (L1 a, b). Fresh game, no seed flags.

1. Read before: `fp_darren_struck`, `fp_sofia_struck`, `fp_staff_upset`, `fp_struck_said` all false. Call `drain` once to clear.
2. Real punch Darren once (setup 10). Stop as soon as `combat.hp('darren_price')` has dropped and he is not KO (`fp_darren_ko` false). Do not land a second hit.
3. Poll every 1 s for up to 15 s, then read. **Pass a:** `fp_darren_struck` went false to true once; `fp_staff_upset` went false to true once; `fp_sofia_struck` still false; `fp_struck_said` true; the HaX thread holds "Darren and Sofia are on our side. Leave them be." exactly once (wait the 2.5 s delay plus 5 s; shot `hax_text.png`). Take `darren_hit.png`.
4. **Pass b (leash):** step out of the yard at once (setup 10 and "Common reads"), wait 20 s in `blast_tunnel`. Darren is still in `forward_post` (`pos` x and y inside the yard; he did not enter `blast_tunnel`; read his room with `() => window.__test.getState()` or `npcPos`). Return to `forward_post`: within 60 s he is back within 12 px of his spawn `(x tile 9.x, y tile 8.x)` read at load (record the spawn in step 1). Shot `darren_back.png`.
5. Write step, game id and result to `LIVE_A.md`. Hand back per section 3.

## Run B: upset talk and Restart (L1 c, d). Fresh game.

1. Hit Darren once as in Run A steps 1 to 3 (Sofia stays unhit), then step out of the yard and back so Darren is calm at home. Sofia is the one to talk to: a hit NPC is hostile and past talking.
2. **Pass c:** open Sofia's talk with a real tap from the front (setup 11). Her first line is "The kettle's away. Best leave us to it." and the conversation ends by itself (no choices left open). Shot `sofia_upset.png`. Re-open it: the same line plays again, once, then it ends (check the line count in the dialogue history: one per open, not two). The line must not loop inside one talk. Read the voiced audio is not part of this run (no clips yet).
3. **Pass d (Restart):** with `fp_darren_struck` true, get knocked out by Darren: stay inside 32 px of him and let him hit you until the KO screen shows (a Restart button). Choose Restart. After the respawn read: `fp_darren_struck` false (it went true to false once); `fp_staff_upset` **still true** (intended; do not log it as a finding); Darren is talkable now (real tap from the front: his first line is "Not now. I'm keeping my head down till this is over." and the talk ends). Then land one more real punch on Darren: `fp_darren_struck` goes false to true again, and the HaX thread still holds the struck text exactly once (no second text). Shot `after_restart.png`.
4. Write results to `LIVE_B.md`.

## Run C: hit Sofia, then Darren (L2 a, b, c). Fresh game.

1. **Pass a:** real punch Sofia once (stop at the first drop in her HP, not KO). `fp_sofia_struck` goes false to true once; `fp_darren_struck` stays false; HaX text once ("Darren and Sofia are on our side. Leave them be."; shot `hax_text.png`). Step out of the yard and back (leash).
2. **Pass b:** real punch Darren once. `fp_darren_struck` goes false to true once; **no second HaX text** (thread count still 1).
3. **Pass c:** from the second hit, watch 5 real minutes (poll once a minute with short calls, no foreground `sleep` over 60 s): no `npc_use_started:fp_kettle` in drain. Force both needs low at the start of the window to give the kettle every chance: `window.__test.needs.set('darren_price','caffeine',5)` and the same for `sofia_marchetti`.
4. Write results to `LIVE_C.md`.

## Run D: pool gates (L3 a, b, c). Three fresh games, one per check.

Read pool lines from `window.__test.combat.barkLog()` and `window.npcWorldBubbles.log`, filtering by `darren_price` and `sofia_marchetti`; never drain them. A pool line is one of the eight strings in `DELTA_SPOKEN_LINES.md` and `SPOKEN_LINES.md` (4 each, `kettle_fp`).

1. **Pass a (fresh game):** park the player in `forward_post` within 320 px of the kettle (overhear radius). Force Darren's caffeine to 5 and wait for both at the kettle (`npc_use_started:fp_kettle`; up to 10 real minutes). At least one pool line plays from Darren or Sofia during a use. Shot `pool_line.png`.
2. **Pass b (fresh game):** same setup. When a use has started, set `fp_staff_upset` with a real punch on Darren (the bridge has no global setter any more, and a direct write to `gameState` would not fire the mappings; the punch also sets `fp_darren_struck`, which is expected). Step out of the yard after the hit. From that moment: no further pool line and no exchange line from either for 3 real minutes (the use already in progress may finish; a line that began before the set is not a fail).
3. **Pass c (fresh game):** set `release_fired` true at game creation (`new-game.sh m10_full_disclosure --set release_fired=true`) and stand at the kettle: no pool line and no `ex_fp_door_open` line for 5 real minutes, with both extras' caffeine forced to 5 so they do use it.
4. Write results to `LIVE_D.md`.

## Run E: team KO (L4). Fresh game.

1. Knock Arakawa out in the yard with real punches and `damageNPC` (the yard Arakawa that is present at the start; read the yard NPC ids with `window.__test.roomContents('forward_post')` and choose the one named `arakawa_*`; if none is reachable at the start, report it and stop).
2. **Pass:** `arakawa_ko` true and `fp_staff_upset` went false to true once; `fp_darren_struck`, `fp_sofia_struck` and `fp_struck_said` still false; the HaX thread has **no** struck text. Step away from Arakawa. Open Darren's talk and then Sofia's, each with a real tap from the front (setup 11): Darren's first line is "Not now. I'm keeping my head down till this is over."; Sofia's is "The kettle's away. Best leave us to it."; each ends the conversation. Shots `darren_upset.png`, `sofia_upset.png`.
3. Credits are checked in Run F. Write results to `LIVE_E.md`.

## Run F: credits (L5 a to d, and L1 e). Five fresh games; none plays the ending.

Seed each with `new-game.sh m10_full_disclosure --set ending=arrest --set closing_done=true` plus the flags below, and `--complete-task` for the main tasks that unlock the aims (the brief lists the task ids; read `() => window.endingCheck.openOptional().map(o => o.taskId)` and note them, do not complete them). Then in the session run (adapted from m03's credits probe):

`{"cmd":"eval","fn":"async () => { const m = await import('/break_escape/js/music/closing-sequence.js'); const g = window.gameState.globalVariables; const test = (c) => { try { return !!new Function('globalVars', 'return (' + c + ');')(g); } catch (e) { return false; } }; const r = m.replayEndingEntry(window.gameScenario.music?.events, g, (c) => test(c)); return { found: !!r, lines: (r ? r.sequence : []).map(s => s.text).filter(t => /DARREN|SOFIA|Field support|Welfare/.test(t)) }; }"}`

If `found` is false, list the entries whose `condition` mentions `ending`, report, and stop; do not weaken the check. The credits text is shown, not spoken.

| Game | Extra flags | Pass: the lines hold |
|---|---|---|
| a Darren struck, no KO | `--set fp_staff_upset=true --set fp_darren_struck=true` | Darren: "Field support. Kept the lights on for the agent who went for him."; Sofia: "Welfare. Put the kettle away when the shouting started." (the upset clause); not the Darren plain line |
| b Darren KO | `--set fp_staff_upset=true --set fp_darren_ko=true --set fp_darren_struck=true` | Darren: "Field support. Knocked out by the agent he kept the lights on for." only (no struck, no plain); Sofia: upset clause |
| c nobody touched | none | Darren: "Field support. Kept the generator running all night."; Sofia: "Welfare. Kept the kettle on all night."; no "dawn" |
| d Sofia struck | `--set fp_staff_upset=true --set fp_sofia_struck=true` | Sofia: "Welfare. Put the kettle away after the agent went for her." and not the upset clause; Darren plain |
| e after a Restart (L1 e) | `--set fp_staff_upset=true` (struck false) | Darren plain; Sofia upset clause; neither struck clause |

Write the lines found per game to `LIVE_F.md`. Also record the Sofia KO case if time allows (`fp_sofia_ko`): her KO clause only.

## Run G: room tone (L6 a to d). One fresh game, seeded to open the rooms.

Seed so the rooms can be entered: `new-game.sh m10_full_disclosure --set breach_open=true --unlock server_hall --unlock power_room --unlock security_office --unlock core` (`--unlock` takes the room id), plus `--complete-task` for the tasks that unlock the aims. If a door still blocks, use `window.__test.enterRoom('<room>')` and note it. Read the room with `() => window.__test.getState()`, tone events from `drain`, and the playing beds from `window.soundManager` (find the playing keys; if the shape is unclear, report and rely on `room_tone_started`).

1. **Pass a:** enter `server_hall`: `room_tone_started:server_hall` once with key `server_room_ventilation`; the bed is playing. Leave and re-enter: no second `room_tone_started` (once per room).
2. **Pass b:** enter `power_room`: the same for `power_room`. The fallback in the plan is to drop `room_m10_power` from the map if this sounds wrong; report what you hear described by the bed key and level, not an opinion on the sound.
3. **Pass c:** enter `forward_post`, `core` and `security_office`: no `room_tone_started` for any of them, no bed playing, and no typing loop in `security_office` (the seated guards; check the sound manager's playing keys for a typing key).
4. **Pass d:** back in `forward_post`, force Darren's caffeine to 5 and stay within 320 px of the kettle: one kettle boil sound (`kettle_boil`) per trip, at the kettle (`npc_use_started:fp_kettle` plus the sound event or the office-visuals log entry); the bed ducks while a talk is open.
5. Write results to `LIVE_G.md`.

## Run H: voiced lines (L7). Run only after the three clips are voiced and committed.

Fresh game. Start the keyless server as in setup 2 but with the cached TTS clips available (the clips play from `tts_cache/`; no key needed to play them). Read the audio events from the harness (`window.__test` audio log or the sound manager's last played keys).

1. Pass: Darren's pool line "Fuel's good for the night. Probably." plays from the cache (a cache hit on a clip, not a text-only bubble) during a kettle use. It may take several uses to draw that line out of four; stop after 15 real minutes and report the lines heard if it never came up.
2. Pass: Darren's and Sofia's upset lines play voiced. Seed `fp_staff_upset=true` at creation (`--set fp_staff_upset=true`), then open each talk with a real tap from the front (setup 11): the line plays with audio and the dialogue shows its text.
3. Write results to `LIVE_H.md`.

## 3. Hand back (every run)

Report PASS or FAIL per numbered check with the evidence line (numbers, event names, shot paths), every game id you created (also in `games.txt`), and your server and driver PIDs. Close every session (`session-stop.sh`), stop the server by its recorded PID only, and check `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with numbers. Leaked drivers kept about 28 headless browsers alive for hours on 16 Dec: close before the next run.

---

# W: Sonnet walkthrough (10.3). One game, port 3909.

Fresh game from briefing to credits on the base route with the yard staff untouched (never hit Darren or Sofia; do not take anyone out in the yard). VM flags are seeded: `new-game.sh m10_full_disclosure --submit-flag <FLAG_ID>` for the ids the orchestrator's brief lists (never a hand edit; VM runs happen elsewhere). Use `converse` for every talk, with real taps from the front for the first talk to each yard extra (setup 11). Play as a player: read what the screen shows, do not read hidden fields.

Report:
- Kettle trips and pool and exchange lines heard in the yard, with the time and the story phase of each (barks via `combat.barkLog()` or `npcWorldBubbles.log`, not drain).
- Any line that reads wrong for the moment: a dawn cue (the clock is UTC, 06:00 UTC is evening in Montana), cheer during the Seattle countdown, a line after `release_fired` (none should play).
- Whether the yard staff got in the way: any detour, blocked door or queue caused by a kettle trip (count them).
- Room tone in `server_hall` and `power_room` (present), and its absence elsewhere.
- The warned ending, then the credits: the Darren and Sofia lines shown (expected: "Field support. Kept the generator running all night." and "Welfare. Kept the kettle on all night.").
- Fun and friction notes: drag, confusion, meaningful choices, anything a player would call an annoyance.
Hand back per section 3.
