# m05 office life delta: live proof recipe (small Haiku runs, one Sonnet picture run, one Sonnet walkthrough)

Covers DELTA_PLAN.md 10.2 and 10.3. Build commits are on `feat/m05-office-delta`; run everything from the worktree `.claude/worktrees/m05-office`. The PROOF_BRIEF_RULES block below is pasted verbatim from `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout); paste it again into every agent brief.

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

## Proof lessons (read before any run)

1. Barks and pool lines never reach `drain`. Read them from `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`; note the log index before and after a step.
2. `setGlobal` re-emits a same value. A global passes on a false-to-true change; a same-value re-emit is harmless, never require exactly one event.
3. `window.npcNeedsSystem.world.npcPos(id)` returns WORLD px, not room-local. Measure drift from the NPC's world spawn (record it first).
4. The approach cell snaps to the 8 px grid, so allow about 6 px between the cell and the NPC's centre. HOME_EPS is 12.
5. A punch hits the NPC the player faces. Face the target before `combat.punch()`. A hit staff NPC with `behaviour.hostile` fights back: walk away at once, do not trade blows.
6. With the phone open, close it with `{"cmd":"mg","action":"close"}` before moving or punching.
7. The first hit on an NPC is always a real punch: `window.__test.combat.punch()` after `window.__test.moveToNear('<npcId>')`; confirm with `combat.hp('<npcId>')`. Never `debugKO`, `control('...','hit')` or a set-global shortcut.

## Changed ids and strings

- Globals: `qdc_staff_struck` (new), `qdc_staff_upset` (existing). HaX text, once, 2.5 s after `qdc_staff_struck` turns true: "Leave QDC's staff alone. They've done nothing to you."
- Credits: "QDC STAFF: STRUCK, ON YOUR ACCOUNT" (warning style) when struck and nobody is KO; "Nobody on staff hurt" and "Nobody else on staff hurt" now also need `!qdc_staff_struck`.
- Upset lines (ink knot `upset`): Thandiwe "Stay away from me, please."; Niamh "Don't come near me. I'm not joking."; Bernadette "I heard what went on in here earlier. Keep away from me."
- Object `owen_mug` (`dirty_mugs1`, room `open_office_area`, position 5.75, 4.406, elevation 32, useFrom dx 0.016 dy -0.625). Owen needs: thirst, initial 45, decay 4/min, urgent at 35.
- Leashes: `behavior.hostile.leash` on Owen, Patricia, Halloran, Lisa. Room tone on break room (kitchen), open office (quiet_office), server room and vault (server).

## Setup (every run)

1. Static check once: `ruby scripts/validate_scenario.rb scenarios/m05_insider_trading/scenario.json.erb --office-summary` ends `0 errors`, 59 warnings. Stop and report otherwise.
2. A keyless server from the worktree on port 3872 (3876 if taken; never 3000, 3001, 3085, 3086, 3098). Check `ss -ltn | grep ':3872'` prints nothing first. Env: `BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3872 BREAK_ESCAPE_STANDALONE=true`. Confirm the log shows the `GEMINI_API_KEY ... not set` warning. Record the puma PID from `ss -ltnp | grep ':3872'`. Recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1.
3. Fresh game per run or check group that says so: `GID=$(tools/playtest/new-game.sh m05_insider_trading [seed flags] | <read the printed id>)`. Append the id to `games.txt` at once. Never type an id by hand. Before driving, assert the scenario name with `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}`; stop if it does not name m05.
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3872/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the driver PID (`tools/playtest/$GID.pid`). Send with `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`. One session open at a time.
5. First commands, in order: (1) `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; the needs clock then runs 1.00 needs-minute per real minute); (2) `{"cmd":"bootstrap","tutorial":"decline","resume":"new"}`; (3) clear the Mission Brief and HaX popups with `{"cmd":"dismiss","label":"<button text>"}` until `{"cmd":"brief"}` shows no blocking UI. The brief reappearing and the start-room spawn after a reload are expected.
6. `eval` takes an arrow-function string. Async: `"async () => { ... return x; }"`. Events: `{"cmd":"drain"}` names carry id suffixes (`npc_use_started:owen_mug`, `global_variable_changed:qdc_staff_struck`); match with `startsWith`.
7. Seeding with `--set` does not replay `unlockAim`. Where a run reaches the ending or an optional task, pass `--complete-task` for the main tasks as well and read `window.endingCheck.openOptional()` first. Seed room access with `--unlock <room id>` (ids from the validator's room list) and walk with `{"cmd":"enter","room":"<id>"}`; report a locked door, never force it.
8. Screenshots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`.
9. HaX thread: `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`; count the text, it must appear exactly once. If it is missing, open the phone (`{"cmd":"openInventoryItem","item":"phone"}`) and take shot `hax_text.png`, then close with `{"cmd":"mg","action":"close"}`.
10. Talk: `{"cmd":"converse","id":"<npcId>","choices":[...]}` after a real approach (`moveToNear`), opened by a real tap from the front. Close with `{"cmd":"pressKey","key":"Escape"}`.

Common reads (one helper file in the output folder): `pos(id)` = `window.npcNeedsSystem.world.npcPos(id)`; `st(id)` = `window.__test.needs.state(id)` (`mode`, `levels`, `job`; a sip is `job.phase === 'using'`); needs log `window.__test.needs.log()`; force a need with `window.__test.needs.set('<npc>','<need>',5)`.

Output: `office_life/DELTA_LIVE_<run>.md` for records (commit them), shots in `tmp/handover/missions/m05_office/` in the **main** checkout, drivers and `games.txt` in the same folder.

## Pre-slice-C V6 check (done before slice C is voiced, then again after)

The stored `v6_office_lines_base.txt` reads 0 clips, which cannot be right with 21 pool lines and four exchanges. The build session could not run the rake task (no DB runs). Before voicing: a Haiku agent runs `app:break_escape:tts:office_lines` for m05 on the BASE (`git show 4fac7e4f53` tree, or this branch with slice C ink knots ignored, whichever the task can read), overwrites `office_life/v6_office_lines_base.txt` and records the count N in `DELTA_HANDOVER.md`. After the three upset lines are voiced and the rake task is run on this branch: count N + 3, and 0 uncached.

## Runs, in order (one driver at a time)

| Run | Agent | Checks | Output file |
|---|---|---|---|
| R1 | Haiku | Owen's mug: (a) to (d) | `DELTA_LIVE_R1.md` |
| RM | Haiku drives, Sonnet judges | Owen's mug, the picture | `DELTA_LIVE_RM.md` |
| R2 | Haiku | Owen leash and trouble | `DELTA_LIVE_R2.md` |
| R3 | Haiku | Patricia and Halloran | `DELTA_LIVE_R3.md` |
| R4 | Haiku | break-room hit | `DELTA_LIVE_R4.md` |
| R5 | Haiku | pair mid-use, Lisa | `DELTA_LIVE_R5.md` |
| R6 | Haiku | evening, Bernadette, torres_seen | `DELTA_LIVE_R6.md` |
| R7 | Haiku | credits | `DELTA_LIVE_R7.md` |
| R8 | Haiku | room tone | `DELTA_LIVE_R8.md` |
| W | Sonnet | walkthrough, briefing to credits | `DELTA_LIVE_W.md` |

A Sonnet agent checks every Haiku FAIL and every surprising PASS before any fix. A fix is a follow-up commit by the build agent, never by the proof agent.

## Run R1 (Haiku): Owen's mug. Fresh game, enter `open_office_area`

Seed: `tools/playtest/new-game.sh m05_insider_trading --unlock open_office_area` (add `--complete-task` for tasks only if the room needs them). Record Owen's world spawn from `pos('owen_gallagher')` first.

- **R1a** Do nothing, player parked beside the desk but not in his talk spot. Pass: first `npc_use_started:owen_mug` within 4 real minutes of load (measured 163 s on the build), pose key contains `pose_drink`. Shot `owen_sip.png`.
- **R1b** Ten real minutes (poll once a minute, no foreground sleep over 60 s). Pass: drift from spawn at most 2 px at every sample (sample every 200 ms into `window.__mon` during one sip), no `npc_left_post:owen_gallagher`, `mode` never `walking`; `returning` for under 1 s in a row.
- **R1c** Force thirst 5, wait for `job.phase === 'using'`, talk to Owen (`converse`), take the badge clone choice and run the RFID minigame by label (`{"cmd":"mg","action":"clickText","args":["Darkside"]}`, wait about 15 s, then `["Save"]`; list controls with `{"cmd":"mg","action":"getState"}` if a label is missing). Pass: the clone saves (the existing `owen` card global goes false to true, or saved cards gains the staff badge); he is back within 12 px of spawn within 10 s of closing.
- **R1d** Force thirst 5, poll for `using`, reload with `{"cmd":"eval","fn":"() => { location.href = location.pathname + '?skip_resume=1'; }"}`, wait for `isReady`, re-enter the open office. Pass: within 15 s he is within 12 px of spawn and not mid-walk.

## Run RM (Haiku drives, Sonnet judges): the mug picture

Numbers pass while the picture can fail (the m04 failure), so this run ends in a Sonnet reading images.

1. **Haiku (driver).** Fresh game, seed `--unlock open_office_area`, enter the room. Force the sips as `DELTA_MEASURE_R1.md` A did: `window.__test.needs.set('owen_gallagher','thirst',5)`, poll every 1 s, and take shots at the instants named below. Save under `tmp/handover/missions/m05_office/` (main checkout), zoom on the desk:
   - `rm_idle.png`: Owen at his post, idle, mug on the desk beside him.
   - `rm_sip_1.png`, `rm_sip_2.png`, `rm_sip_3.png`: taken while `job.phase === 'using'` (pose `drink`), a few frames apart in one sip and once in a second sip.
   - `rm_wide.png`: the whole open office, so the desk and the empty floor are visible.
   Report the paths and the numbers (Owen's world position, sprite centre of `owen_mug` from `window.__test.roomContents('open_office_area')`). Do not judge the pictures.
2. **Sonnet (judge), a separate agent.** Reads each image with the Read tool and answers, with a one-line reason each: (a) idle shot: mug on the desk beside Owen; (b) mid-sip shots: pose `drink`, the mug on the desk surface (not the floor, not under the desk), within about one body width of where he stands, he is plainly at his desk; (c) the mugs read as Owen's, standing on his desk and not a pile on the floor next to an empty chair. Verdict PASS or FAIL for the run, with the three letters.
3. Accepted by design: the `dirty_mugs1` cluster sits on the desk's right end and overlaps the desk phone. Not a failure.
4. **Fallback.** If a shot shows the floor, a mug far from him or hidden under the desk: re-measure once (recipe: `DELTA_MEASURE_R1.md` A, depth must stay above the desk art, elevation 32), the build agent edits `position` and `useFrom`, then RM runs again. If that fails, drop 2.1: the build agent removes Owen's `needsHome`/`needsRooms`/`swivel`/`needs` block and the `owen_mug` object (nothing else depends on them) and re-runs the static gates; the validator then reads 58 warnings (no V4 for Owen). R2 (c) and R1 are then n/a.

## Run R2 (Haiku): Owen leash and trouble. Fresh game, `open_office_area`, corridor next door

- **R2a** One real punch on `owen_gallagher` (not a KO). Then walk out into the corridor and keep moving. Pass: he does not follow through the door and walks back to his desk (record `pos` every 5 s for 60 s). He fights back: walk away at once.
- **R2b** Pass: `qdc_staff_struck` false to true; HaX holds the "Leave QDC's staff alone" text exactly once. Shot `hax_text.png`.
- **R2c** Force thirst 5 on Owen after the hit. Pass: no `npc_use_started:owen_mug` for 5 real minutes (`offWhen qdc_staff_struck`).
- **R2d** Pass: `qdc_staff_upset` is still false, and the break-room pools still speak (walk into the break room, read `barkLog()` and `npcWorldBubbles.log` for a chatter line from Thandiwe, Niamh or Bernadette within 3 minutes).

## Run R3 (Haiku): Patricia and Halloran

- **R3a** Fresh game, seed `--unlock` Patricia's office. One real punch on `patricia_morgan`. Pass: the leash holds (she stays in her office), `qdc_staff_struck` true, HaX text once. Shot `hax_text.png`.
- **R3b** Fresh game, seed `--unlock` the lab. One real punch on `dr_halloran`. Pass: leash holds in the lab, `qdc_staff_struck` true, text once.
- **R3c** Fresh game, Patricia's office. Knock her out with real punches (stay in the room; she fights back, report HP). Pass: the HaX relay on her KO still rings (its existing text, `patricia_ko` true) and her items drop in her office.

## Run R4 (Haiku): break-room hit

Fresh game, seed `--unlock` the break room (`room_qdc_break` area) and wait for Niamh to be seated at the espresso.
- **R4a** One real punch on `niamh_doherty` while seated. Pass: `qdc_staff_upset` and `qdc_staff_struck` each false to true (and a same-value re-emit is fine); HaX text once.
- **R4b** Stay in the break room for 3 real minutes. Pass: no `npc_chatted` event and no exchange line in `barkLog()` for 3 minutes, no `npc_use_started` for the coffee or cooler stations (read the needs log).
- **R4c** Talk to Thandiwe (`converse`, a real tap from the front). Pass: the box opens on "Stay away from me, please." and closes (exit conversation); no normal opener plays. Shot `thandiwe_upset.png`.

## Run R5 (Haiku): pair mid-use, Lisa

- **R5a** Fresh game, break room. Wait until Thandiwe and Niamh are both at the espresso with `job.phase === 'using'` (force coffee 5 on both). Hit one. Pass: the other's next pool line does not play (read `barkLog()`).
- **R5b** Fresh game, break room. Hit `lisa_park` without a KO. Pass: leash holds in the break room, `qdc_staff_struck` true once, HaX text once; a talk tap on Lisa gives the "past talking" toast; then talk to Niamh: the box opens on "Don't come near me. I'm not joking." and closes; talk to Niamh again: the upset line plays again once and closes (no loop inside one talk).

## Run R6 (Haiku): evening and torres_seen

- **R6a** Fresh game seeded to reach the server room with no trouble (`--unlock` the server room and set the evening flags the validator's room notes name; report the values you set). Enter the server room. Pass: Bernadette appears, `ex_late_again` plays once.
- **R6b** Fresh game, hit Thandiwe before the server room, then enter it. Pass: Bernadette's talk opens on "I heard what went on in here earlier. Keep away from me." and closes; `ex_late_again` does not play.
- **R6c** Fresh game, hit `torres_seen` mid-walk. Observation, then pass or fail: he does not chase out of the corridor; record whether he finishes `walkOut`, sets `torres_sighted`, and whether he can be knocked out (plan 4.3). Report positions every 5 s.

## Run R7 (Haiku): credits

Seed the ending: `tools/playtest/new-game.sh m05_insider_trading` with `--complete-task` for each main task that unlocks aims and `--set` for the flags the ending reads (list them from the ending check; never edit a game row), then read `window.endingCheck.openOptional()` before the step. Run three games in turn and read the credits text (`#bv-cr-label` and the credits lines in the page text):
- **R7a** `qdc_staff_struck` true by one real punch on Niamh, no KO: "QDC STAFF: STRUCK, ON YOUR ACCOUNT" is shown and "Nobody on staff hurt" is not.
- **R7b** Owen knocked out: the KO line is shown, no "STRUCK" line.
- **R7c** Nobody touched: "Nobody on staff hurt" is shown, no "STRUCK" line.
Each: the ending warns before the debrief and lets the player finish up; `conversation_closed:agent_0x99_debrief` starts the credits.

## Run R8 (Haiku): room tone

Fresh game per room group; read `room_tone_started:<roomId>` from `drain` and the playing keys from `window.soundManager` (if its shape is unclear, rely on the event and say so).
- **R8a** Break room: `room_tone_started:room_qdc_break` once, `kitchen_tone` plays.
- **R8b** Open office: `room_tone_started:room_qdc_open`, `office_ambient` plays low.
- **R8c** Server room and vault: ventilation bed (`server` profile) for each.
- **R8d** Reception and corridor: no `room_tone_started` for them. Leaving and returning to a toned room: no second event for that room. Dialogue stays readable over the bed (shot `tone_dialogue.png`).

## Run W (Sonnet): one walkthrough, briefing to credits

One full default-route play through, one agent, one game, `converse` for every talk, no VM flags beyond what the brief names (never a hand edit). Pass: nothing blocks or reorders a step; every `objective_task_completed` fires in the order of `STORY_FACTS.md`. Meet Patricia, Owen (clone his badge mid-sip), Lisa, Halloran, name the suspect, reach the server room with flags seeded, see Bernadette's evening, the data centre, a fate, the warned ending, credits. Early in the run land one real non-KO punch on a staff member (as R4a) and read `qdc_staff_struck`. At the credits watch `#bv-cr-label` and read the staff line. Report drag, confusion, anything that sounds wrong for the evening, meaningful choices and what was learned (CA-style scoring not required, m05 is Licence to Hack).

## Hand back (every run)

PASS or FAIL per numbered check with the evidence line (numbers, event names, shot paths), every game id created, server and driver PIDs. Close every session (`session-stop.sh`), stop the server by its recorded PID, and confirm `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with numbers. Write each run's record to `office_life/DELTA_LIVE_<run>.md`; the orchestrator commits it.
