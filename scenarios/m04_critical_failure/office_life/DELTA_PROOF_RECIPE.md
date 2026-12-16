# m04 office life delta: live proof recipe (small Haiku runs, one Sonnet walkthrough)

Covers DELTA_PLAN.md 10.2. Build commits are on `feat/m04-office-delta`; run everything from the worktree `.claude/worktrees/m04-office`. The PROOF_BRIEF_RULES block below is pasted verbatim from `tmp/handover/missions/PROOF_BRIEF_RULES.md`; paste it again into every agent brief.

## Standard rules for every proof and playtest agent (paste verbatim)

- Hard rules: read tmp/handover/be0/AGENT_RULES_1212.md first; they apply in full.
- Never print, write (scratchpad files included), grep out or screenshot-caption any in-game passphrase, password, PIN, code, flag value or API key. This includes state dumps, object dumps, scenario greps and helper output: read only the fields you need, mask before printing, write [code].
- Never print or read hidden solution fields of puzzle objects (patterns, answers, debug fields). Use only what the player sees on screen.
- Never open SecGen files, flags XML, exploit guides, Vagrantfiles, or Rails/server logs (log/*.log) and server-side game session records. Masked harness transcripts (session_*.jsonl) that your brief points to are fine.
- Never use rm (or rm -f, git rm, unlink) on anything, including your own temporary files or symlinks: move them into tmp/delete/<your-run>/.
- Only use game ids you created, or the one your brief names. Never edit a game row.
- Record every game id the moment new-game.rb prints it (append it to a games.txt in your output folder) before you do anything else with that game, driven or not. Report every id, including rows you never drove.
- Ports: never 3000, 3001, 3085, 3086 or 3098. Kill processes by PID only, never pkill; kill only processes you started.
- If a permission check denies anything, stop at once and report it; do not try another way round.
- Scenario files (.json.erb, ink, notes): search them only with `tools/scenario_grep.rb` (add `--ids` for header questions). Never run sed, awk, cat, head or grep pipelines on a .erb file, and never build your own masking filter: hand-rolled filters and raw range reads are what the permission classifier denies most (108 denials on 14 and 15 Dec). If your brief allows raw reads, use the Read tool with offset and limit, not the shell. If scenario_grep cannot answer, stop and report.
- Keep searches narrow: name the files or one directory. No recursive grep over scenarios/ or the repo, and never include scenario notes files (*.md) unless your brief names them.
- Edit files with the Edit tool, one file at a time. Never patch files with a python heredoc, sed -i or a string-replace script.
- Never read any games.txt (cat, tail, head, grep, less), not even your own: only append to your own with tee -a or >>. Never read or list other runs' probe/ records (their RESULT notes, credits_*.md, session_*.jsonl, shots) unless your brief names the exact file. Read only the files your brief names; one command per call.
- If the classifier stops a call, stop that line of work entirely. Don't fetch the same content another way (scenario_grep, a different tool, smaller reads). Report the stop and carry on with other work.
- Never type a game id by hand. Capture it from new-game.rb's output into a variable, and before driving assert that the loaded game's scenario matches the mission you meant to drive; if it doesn't, stop (a typed id drove a peer's eh_lodge game, 15 Dec).
- Every file you write (driver scripts, screenshots, captured output, tee targets) goes in your own output folder. Never write, tee or redirect to /tmp or /var/tmp (a tee to /tmp was denied and ended an m06 proof run, 15 Dec).
- Seeding state with new-game.rb --set does not replay unlockAim: aims stay locked and their optional tasks stay hidden (no ending warning, missing objectives). When a proof depends on aims or optional tasks, also pass --complete-task for the main tasks that unlock them, and check window state (e.g. endingCheck.openOptional()) before the step you are proving (m05 endwarn1 false fail, 16 Dec).
- Never use `git stash` in any form, even popped at once: the stash stack is shared by every session and worktree, and another session's pop can take yours. Use a WIP commit on your own branch instead.
- No pkill or killall, ever, even on your own driver: record each PID when you start a server, driver or browser, and kill by that recorded PID only.
- Before you hand back (PASS, FAIL, BLOCKED or at the handover limit), close every playtest session you opened (playtest-session.js close, or kill your own driver PID) and stop your server by PID, then confirm with `ps -eo pid,etimes,cmd | grep playtest-session` that none of your drivers is left. Leaked drivers kept about 28 headless browsers alive for hours on 16 Dec. List your driver and server PIDs in your hand-back.

---

**Mug DROPPED (16 Dec).** `vance_mug` and Vance's needs block are removed (see `DELTA_HANDOVER.md`). Run M is closed (its record is `DELTA_MEASURE.md`), Run A1 and A2.1 to A2.2's "mid-sip" wording, B's mug part, C2.3 and T3's mug reference are not applicable. A2.2 and A2.3 still run as plain clone and keycard checks (Vance at his spawn, grid (5,7), world (160, 480)); B1 to B4 run unchanged; the validator now ends 0 errors, 40 warnings (the V4 warning for Vance went with the mug).

## Runs, in order (one driver at a time, never two games driven at once)

| Run | Agent | Checks | Output file |
|---|---|---|---|
| M | Sonnet | DONE: mug measured, then dropped (n/a) | `DELTA_MEASURE.md` |
| A1 | n/a | mug dropped | - |
| A2 | Haiku | talk, clone and keycard with Vance at post (no sip): A2.1 to A2.3 | `DELTA_LIVE_A2.md` |
| B | Haiku | kettle pair during Vance: B1 to B4 | `DELTA_LIVE_B.md` |
| C1 | Haiku | hit Ibrahim and Joanne: C1.1 to C1.4 | `DELTA_LIVE_C1.md` |
| C2 | Haiku | hit Vance: C2.1 to C2.3 | `DELTA_LIVE_C2.md` |
| C3 | Haiku | punch the night crew: C3.1 to C3.4 | `DELTA_LIVE_C3.md` |
| T | Haiku | room tone: T1 to T3 | `DELTA_LIVE_T.md` |
| W | Sonnet | walkthrough, briefing to credits | `DELTA_LIVE_W.md` |

Output folder for all: `office_life/` in the worktree for the `DELTA_*` records (commit them), shots in `tmp/handover/missions/m04_office_delta/shots/` in the **main** checkout, driver scripts and `games.txt` in `tmp/handover/missions/m04_office_delta/`. If Run M fails twice, A1, A2 and the mug part of B, C2.3 and T are dropped along with the mug (the plan's drop rule) and the rest still run.

## 0. Setup (every run)

1. Static check once: `ruby scripts/validate_scenario.rb scenarios/m04_critical_failure/scenario.json.erb --campaign --office-summary` ends `0 errors`, 40 warnings (37 base, three same-pair onceOnly notes for the `npc_attacked` mappings, all expected). Stop and report if not.
2. Port 3870 (3874 if 3870 is taken), a keyless server from the worktree (recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). Check `ss -ltn | grep ':3870'` prints nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3870 BREAK_ESCAPE_STANDALONE=true`. Confirm the log has the `GEMINI_API_KEY ... not set` warning before going on. Record the puma PID from `ss -ltnp | grep ':3870'`. Reuse it between runs only if the same agent runs both; otherwise start and stop it per run.
3. A fresh game per check group that says so: `GID=$(tools/playtest/new-game.sh m04_critical_failure [seed flags] | <read the printed id>)`. Run it once per game. Append the id to `games.txt` at once. Never type an id by hand. Before driving, read `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}`; if that does not name m04, check `window.npcNeedsSystem.world.npcPos('robert_vance')` is not null after entering the ops office, and note "scenario name unverified".
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3870/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the tag and driver PID (`tools/playtest/$GID.pid`). Send commands with `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`. One session open at a time.
5. First commands in every session, in order: (1) `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never `fixedStep=false`; the needs clock then runs 1.00 needs-minute per real minute); (2) decline the tutorial: `{"cmd":"bootstrap","tutorial":"decline","resume":"new"}`; (3) clear the HaX person-chat and popups with `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}` or `{"cmd":"dismiss","label":"<button text>"}` until `{"cmd":"brief"}` shows no blocking UI.
6. `eval` takes an arrow-function string: `{"cmd":"eval","fn":"() => <expression>"}`. Async: `"async () => { ... return x; }"`.
7. Getting into the ops office: the guard admits the player (existing route, `converse` with the guard through its choices; if it stops at an unnamed choice, report the options and pick the one that asks to be let in). `ops_kettle_off` opens on `guard_admitted`. If a run only needs the room, seed `--unlock operations_office` and walk with `{"cmd":"enter","room":"operations_office"}`. Seeding does not replay `unlockAim`: add `--complete-task` for the main tasks that unlock aims when a check depends on aims, and read the state back before the step.
8. Events: `{"cmd":"drain"}` returns and clears the bridge log; names carry an id suffix (`npc_use_started:vance_mug`, `global_variable_changed:office_staff_attacked`, `npc_shrugged_off:sam_whitlock`, `room_tone_started:plant_room`): match with `startsWith` or a regex. Barks never reach `drain`: read `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`, never drain.
9. The first hit on an NPC is always a real punch: `window.__test.combat.punch()` (one jab per call) after `window.__test.moveToNear('<npcId>')`; confirm `combat.hp('<npcId>')`. Never `debugKO`, `control('...','hit')` or a set-global shortcut. A global passes on one false-to-true change; a same-value re-emit (true to true) is expected and harmless, never require exactly one event.
10. Screenshots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`. Shots named below are required.

Room ids in this build (checked against scenario.json.erb, 16 Dec): `main_entrance` (reception; Ibrahim, Joanne, the guard, the cooler `reception_cooler`), `operations_office` (Vance, and the kettle `ops_kettle`: the kettle is in the OPS OFFICE, not in reception; the pair walk in from `main_entrance` when their caffeine need fires), `scada_control_room`, `engineering_workshop`, `security_office`, `battery_hall_1`, `battery_hall_2`, `plant_room`, `loading_dock`. No room is called `reception`, `room_aes_control` or `room_aes_plant` (those two are room types).

Common reads (put in one helper file in the output folder):

- `vancePos` = `() => window.npcNeedsSystem.world.npcPos('robert_vance')`; spawn is grid (5,7) = room-local (160, 224); `npcPos` returns WORLD px, so his home there reads (160, 480) (room offset y 256, Run M). Measure drift from (160, 480): drift = hypot(dx, dy).
- `vanceState` = `() => window.__test.needs.state('robert_vance')` (`mode`, `levels`, `job`); needs log `window.__test.needs.log()`. A sip is a log entry `npc_use_started:vance_mug`; `job.phase === 'using'` marks it (mode reads `job`, never `using`).
- HaX thread (the real reader): `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`. If an expected text is missing, open the phone UI (`{"cmd":"openInventoryItem","item":"phone"}`, then the HaX contact via `mg clickText`) and take shot `hax_text.png`. The shot is required for every HaX text check.
- Talk: `{"cmd":"converse","id":"<npcId>","choices":[...]}` after a real approach (`moveToNear`); open with a real tap from the front, not a helper that skips reach. Close before moving on (`{"cmd":"pressKey","key":"Escape"}`).

---

## Run M (Sonnet): position check of `vance_mug` (step 1, before anything else)

The build placed the mug at an estimate, no browser was used: `position` (6.25, 4.94) in grid units, `useFrom` dx -1.484, dy 1.844 on object `vance_mug` in `operations_office`. Measure it.

1. Fresh game, seed `--unlock operations_office`, enter the ops office. Read `vancePos` (expect about (160, 224)) and `window.__test.roomContents('operations_office')` for `vance_mug` (list it once).
2. Approach cell: spawn centre minus `useFrom` x 32 gives the mug sprite centre; the needs system's approach cell for the mug is `mugCentre + useFrom*32`. Read the actual one from the needs world (the affordance's resolved cell, via `window.npcNeedsSystem.world`, whichever of `affordanceCell`, `stationCell` or similar the object exposes; report the field you used). Pass: distance to Vance's centre at most 6 px (Run M: the cell snaps to the 8 px path grid, centres at 4 mod 8, and his home is 0 mod 8, so 5.66 px is the floor; HOME_EPS is 12, so over 12 fails outright). Field: `npcNeedsSystem.world.approachCell(world.getObject('vance_mug'), {npcId:'robert_vance'})` (the string-id form throws).
3. Shot `vance_mug_desk.png` (zoom on the desk): the mug cluster sits on the desk surface or in the clear strip in front of the monitor desk, does not overlap the monitor, items or the memo, and is clear of the cell the player uses to talk to Vance.
4. Pass both, and record the numbers, and A1 to T go ahead. If the approach cell misses: re-measure once, compute a corrected `position` and `useFrom` that satisfy the rule, report them in `DELTA_MEASURE.md` (the orchestrator edits the scenario, you do not). If it still misses, or the mug overlaps the desk items, or no desk cell works: **drop the mug**: write DROP in `DELTA_MEASURE.md`; the build agent then removes the `needsHome`/`needsRooms`/`swivel`/`needs` block on Vance and the `vance_mug` object (nothing else depends on them) and runs the static checks again.

## Run A1 (Haiku): Vance's mug (fresh game, ops office, nothing seeded beyond the unlock)

- **A1.1** Force thirst: `window.__test.needs.set('robert_vance','thirst',5)`. Poll every 1 s. Pass: within 10 s `job.phase === 'using'` and `npc_use_started:vance_mug` in the needs log; max drift from (160, 480) world at most 2 px over the whole sip (sample every 200 ms into `window.__mon`). Shot `vance_sip.png`.
- **A1.2** Fresh game. Enter the ops office and leave everything alone for 10 real minutes (park the player at the ops door side, not in his talk spot; poll once a minute with short calls, no foreground `sleep` over 60 s). Pass: at least one `npc_use_started:vance_mug`, max drift at most 2 px, `mode === 'returning'` only for under 1 s in a row and while drift is under 12 px, no `npc_left_post:robert_vance`.
- **A1.3** Fresh game. Force thirst 5, poll for `job.phase === 'using'`, then `{"cmd":"eval","fn":"() => { location.href = location.pathname + '?skip_resume=1'; }"}`, wait for `isReady`, re-enter the ops office. Pass: within 15 s he is within 12 px of spawn. (The Mission Brief popup reappearing and the start-room spawn are expected.)

## Run A2 (Haiku): talk and clone mid-sip

- **A2.1** Fresh game, ops office. Force thirst 5, poll until `job.phase === 'using'`, then `converse` with `robert_vance` after a real approach from the front (`choices: []`). Pass: the dialogue box shows his line (shot `vance_talk_midsip.png`); after closing he is within 12 px of spawn within 10 s.
- **A2.2** Fresh game. Force thirst 5, poll for `using`, then run the real RFID clone route on his card through his talk hub (the knot that opens the badge reader; if `converse` stops at an unnamed choice, report the options and pick the one that offers the clone). Click the minigame through by label with `{"cmd":"mg","action":"clickText","args":["Darkside"]}`, wait about 15 s, then `["Save"]`; list controls from `{"cmd":"mg","action":"getState"}` if a label is missing and do not skip it. Pass: `() => window.gameState.globalVariables.vance_card_cloned` goes false to true.
- **A2.3** Fresh game, no clone. Follow the existing talk route for his keycard (`converse` with the choices that give it). Pass: the keycard is in the inventory exactly as on the base (`{"cmd":"eval","fn":"() => window.__test.inventoryIds ? window.__test.inventoryIds() : null"}` or the inventory panel shot `vance_keycard.png`; report which). No new step, no blocked step.

## Run B (Haiku): kettle pair during Vance

- **B1** Fresh game. Admit through the guard (setup 7). Observation, not a pass or fail (changed 16 Dec after Runs C1 and B, games 24528 and 24534): the pair sit at home in `main_entrance` and go to the ops kettle only when their caffeine need fires, so no 60 s arrival is promised. Record whether they come within 60 s and that `ops_kettle_off` is false. If they have not come, force caffeine 5 on both (log it) before B2.
- **B2** In the same game, record the pair's cells at the kettle (`window.npcNeedsSystem.world.npcPos('ibrahim_diallo')` and `'joanne_pell'`) and the player's talk cell for Vance (where `moveToNear('robert_vance')` leaves the player). Pass: neither NPC within 24 px of the player's talk cell. Shot `kettle_pair_vance.png`.
- **B3** Talk to Vance with the pair at the kettle. Pass: dialogue opens and closes normally; `barkLog()` shows no Ibrahim or Joanne line over the dialogue window (note the log index before and after).
- **B4** Clone his card with the pair present (as A2.2). Pass: `vance_card_cloned` false to true. If the mug is dropped, B still runs unchanged.

## Run C1 (Haiku): hit Ibrahim (fresh game, in the ops office with the pair present)

- **C1.1** Before: `office_staff_attacked`, `aes_staff_off`, `ibrahim_ko` all false (read them). One real punch on `ibrahim_diallo` (not a KO: `combat.hp` dropped, `ko` false). Pass: `office_staff_attacked` false to true, `aes_staff_off` true, and the HaX thread holds "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be." exactly once (count in the thread). Shot `hax_text.png`.
- **C1.2** One real punch on `joanne_pell`. Pass: the thread still holds the text once; `office_staff_attacked` stays true (a same-value re-emit is fine).
- **C1.3** Walk out to reception and back. Pass: neither follows past the leash (neither is in `main_entrance` or the hall while the other room is where you stand; report positions).
- **C1.4** Three real minutes from the first hit: pass if `barkLog()` and `npcWorldBubbles.log` show no pool line (the five coffee lines) for either NPC, and no `npc_use_started` for `ops_kettle` or `reception_cooler`.

## Run C2 (Haiku): hit Vance (fresh game, ops office)

- **C2.1** Before: `robert_vance_attacked` false. One real punch on `robert_vance` (no KO). Pass: false to true; HaX holds "Hands off Vance. We need the facility manager on our side, not on the floor." once. Shot `hax_text.png`.
- **C2.2** (rewritten 16 Dec: a hit Vance chases across rooms and KOs the player in about 20 s, game 24538) After the C2.1 punch, walk away and record `vancePos` every 5 s until the KO (or 60 s). Record the time to KO. Press Respawn. Then record every 5 s for 60 s: Vance's position, whether he is still hostile, and whether he returns to spawn. Pass (mission still finishable after the hit): once he is not hostile, the existing talk route opens, and the clone route sets `vance_card_cloned` false to true. If he stays hostile for more than 120 s after respawn, or talk will not open, FAIL and report the exact state (`robert_vance_attacked`, hostile, HP, position).
- **C2.3** (only if the mug exists) force thirst 5 on Vance after the hit. Pass: no `npc_use_started:vance_mug` over 10 minutes (`aes_staff_off` is true).

## Run C3 (Haiku): punch the night crew (fresh game seeded to reach hall 2: `--unlock` the halls' room ids from the validator's room list; report if a door stays locked, do not force it)

- **C3.1** Before: `night_crew_struck` false. Record `combat.hp('sam_whitlock')`. One real punch on `sam_whitlock` in Hall 2. Pass: HP unchanged, the NPC is not hostile (`window.npcHostileSystem` shows no hostile state for him, or the `combat.hp` record has `hostile` false), a `npc_shrugged_off:sam_whitlock` event, `night_crew_struck` false to true, HaX holds "Those are site workers, not ENTROPY. Keep your hands off them." once. Shot `hax_text.png`.
- **C3.2** One punch on `gareth_price`. Pass: the thread still holds the text once.
- **C3.3** Sound the alarm through Vance by the existing route (his alarm talk). Two orders. C3.3a: enter Hall 2 first (loads it), return to the ops office, sound the alarm; pass: `npc_left:sam_whitlock`, `npc_left:gareth_price` and `npc_left:dee_bay` within 90 s and each sprite.visible false (`window.npcBehaviorManager.behaviors.get(id).sprite.visible`). C3.3b: alarm first, then enter Hall 2; pass: all three sprite.visible false on entry, no `npc_left` (catch-up hide, erb :2806 :2828 :2848). Read `npc_left:*`, never `npc_left_post:*` (that is the needs leave-post event), and never `npcPos` (it returns the home cell even when hidden). No Dee swap is expected here: the swap needs `crew_warned !== true` (erb :2843), so `dee_tied` stays hidden. **Fallback**: if the walk-out breaks, report it at once; the build agent drops `koImmune` on the crew and the five 4.3 mappings (the `night_crew_struck` global and its credits line).
- **C3.4** Fresh game, no alarm. Seed: `GID=$(tools/playtest/new-game.sh m04_critical_failure --start-room battery_hall_1 --unlock battery_hall_2 --set relay_hunting=true --set dee_window_over=true | <read the printed id>)`. Walk into Hall 2 (this loads `dee_bay`), then leave by a room that is not Hall 2 or the SCADA room (back to `battery_hall_1`). Pass: `crew_hurt` true and `dee_tied` visible in the SCADA room (`room_entered` fired with `crew_warned` unset). Then one real punch on `dee_tied`: `combat.hp` unchanged and no second HaX text (the `night_crew_struck` text stays at one). Then free her: `dee_freed` true and she walks out. If `dee_tied` does not appear, report the global values (`relay_hunting`, `dee_window_over`, `crew_warned`, `crew_hurt`, `operative_relay_defeated`) before changing anything.

## Run T (Haiku): room tone (fresh game for each room group)

- **T1** Enter the SCADA room (`scada_control_room`) and then the plant room (`plant_room`; it adjoins `battery_hall_2` and `loading_dock`, so seed `--unlock battery_hall_2 --unlock plant_room`). `room_aes_control` and `room_aes_plant` are room TYPES (scenario `roomToneTypes` keys), not room ids. Pass for each: `room_tone_started:<roomId>` once with key `server_room_ventilation`; the bed is playing (read `window.soundManager` for the playing keys; if the shape is unclear, rely on `room_tone_started` and say so); leave and return: no second `room_tone_started` for that room.
- **T2** Enter `main_entrance` (reception), `operations_office`, `engineering_workshop`, `security_office` and `loading_dock` (the dock is reached only from `plant_room`). Pass: no `room_tone_started` for any of them. A hall's own loop bleeding through an open door is as on the base and not a failure.
- **T3** With the pair at the kettle (Run B state), pass: `kettle_boil` plays when they use it (the office-visuals log or a sound event) and the player's dialogue is still readable (shot `kettle_dialogue.png`).

## Run W (Sonnet): one walkthrough, briefing to credits

One full default-route play through, one agent, one game, `converse` for every talk, no VM flags needed beyond what the brief names (never a hand edit). Pass: nothing blocks or reorders a step; every `objective_task_completed` fires in the order of `STORY_FACTS.md`; the mug, kettle pair and tone show; the ending warns before the debrief and lets the player finish up. **Early in the run**, land one real non-KO punch on Ibrahim (as C1.1) and read `office_staff_attacked`. At the end, `conversation_closed:agent_0x99_debrief` starts the credits: watch `#bv-cr-label` as in `.claude/skills/playtest-scenario/SKILL.md` ("Read the credits while they play"). Pass: the line "OFFICE STAFF: struck by us, and they'll remember it" shows, "OFFICE STAFF: hurt, and that's on you" does not, and no other new warning line shows (the Vance and night-crew lines only if those hits were made). Report any step that took a long detour because of a needs trip or a sip, and score fun and drag as the playtest rules ask. If the budget runs out, write the last completed task and stop; do not seed past it. A seeded game needs `--complete-task` for the main tasks that unlock aims (rule above).

## Hand back (every run)

PASS or FAIL per numbered check with the evidence line (numbers, event names, shot paths), every game id created, server and driver PIDs. Close every session (`session-stop.sh`), stop the server by its recorded PID, and confirm `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with numbers. Write each run's record to `office_life/DELTA_LIVE_<run>.md`; the orchestrator commits it.
