# m06 office life delta: live proof recipe (Haiku proof runs, Sonnet checks their claims)

Covers DELTA_PLAN.md 10.2 and 10.3. Build commits are on `feat/m06-office-delta`; run everything from the worktree `.claude/worktrees/m06-office-delta`. Modelled on `scenarios/m03_ghost_in_the_machine/office_life/PROOF_RECIPE.md`. Never print a code, PIN, password or flag value; none of the checks below needs one.

Eight small Haiku runs (P1 to P8, 2 to 4 checks each), then one Sonnet walkthrough (W). One Haiku job per run, one after the other, never two drivers at once. A Sonnet re-checks any Haiku FAIL and any surprising PASS before a fix is made. A failed check is a finding with the numbers; the proof agent fixes nothing.

Output folder for every run: `tmp/handover/missions/m06_delta/` in the **main** checkout (not the worktree). Shots go in its `shots/` folder; driver scripts and `games.txt` stay there too. One result file per run (`LIVE_P1.md` to `LIVE_P8.md`, `LIVE_WALK.md`), each listing step, game id and result. Hand-back index: `DELTA_LIVE.md` in the worktree's `office_life/` folder (run, game id, result), written by the orchestrator.

Paste the "Standard rules" block at the foot of this file into every run's brief, verbatim.

## 0. Setup (every run)

1. Static check once: `ruby scripts/validate_scenario.rb scenarios/m06_follow_the_money/scenario.json.erb` ends `0 errors`, 43 warnings (the build's count; the delta adds none). Stop and report if not.
2. Server: a keyless server from the worktree on **port 3901** (P1 to P8) and **3911** (W, so a stuck run never blocks the next). Check `ss -ltn | grep ':3901'` prints nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3901 BREAK_ESCAPE_STANDALONE=true`; start recipe in `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1. Confirm the log has the `GEMINI_API_KEY ... not set` warning (read the harness start output, not Rails logs). Record the puma PID from `ss -ltnp | grep ':3901'`. Stop it by that PID at the end.
3. A fresh game per run (and per check where it says so): `GID=$(tools/playtest/new-game.sh m06_follow_the_money --unlock security_checkpoint --unlock trading_floor --unlock blockchain_lab [seed flags] | <read the printed id>)`. The unlocks are required: needs state is null without them. Run `new-game.sh` once per game. Append the id to `games.txt` in the output folder (append only, never read it) the moment it prints. Never type an id by hand.
4. Before driving, read the loaded scenario name: `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}`. If it does not name m06 (Follow the Money), stop. Playtest flag in `mission.json` stays `not_ready`; never flip it.
5. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3901/break_escape/games/$GID --log <out>/session_$GID.jsonl`. Record the printed tag and driver PID (`tools/playtest/$GID.pid`). Commands go through `tools/playtest/cmd.sh $GID '<json>'`. Stop with `tools/playtest/session-stop.sh $GID`. One session open at a time.
6. First commands, in order:
   1. `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never `fixedStep=false`).
   2. `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}` and repeat or `{"cmd":"dismiss","label":"<button>"}` until `{"cmd":"brief"}` shows no blocking UI and no active minigame. Briefing choices do not matter here.
   3. Read `() => window.__test.getState()` once to learn the start room and the player position.
7. `eval` takes an arrow-function string: `{"cmd":"eval","fn":"() => <expression>"}`. Async: `"async () => { ... return x; }"`.
8. Events: `{"cmd":"drain"}` returns and clears the bridge log. Event names carry an id suffix (`npc_attacked:lerato_dlamini`, `global_variable_changed:lerato_struck`, `room_tone_started:trading_floor`): match with `startsWith` or a regex, never equality on the bare name. Drain at your own steps and keep what you need.
9. **Barks and pool lines never reach `drain`.** Read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`, and never drain or clear either. Note the log length before each step and read only the new tail.
10. **Each global passes on one false-to-true change.** `setGlobal` re-emits `global_variable_changed` even when the value does not change, so same-value re-emits (true to true, and false to false on a clear) are expected and are not failures. Pass on exactly one event with the old value false and new value true in a window; ignore repeats.
11. **Attacks go through the real punch path.** Walk next to the NPC with `window.__test.moveToNear('<npcId>')`; `window.__test.combat.punch()` presses F (one jab per call); confirm `combat.hp('<npcId>')` dropped after each. Check the shape of `combat.hp()` once and adapt the field name. Never `debugKO`, `control('...','hit')`, `damageNPC` for the first hit, or a set-global shortcut. To finish a KO after a real first hit, do not keep punching: call `() => window.npcHostileSystem.damageNPC('<npcId>', window.__test.combat.hp('<npcId>').hp)`, the same call a landed punch makes.
12. **A real tap-to-walk talk from the front for any changed conversation** (Lerato and Tomasz upset openings, Irina's talk): tap the NPC from the front of the room so the player walks up and the dialogue opens by reach, not `converse` alone and not a bridge interact. A bridge interact hides talk-reach bugs. A hostile NPC that fights back may defeat the tap; say so and use `moveToNear` then a tap at the NPC's sprite.
13. Screenshots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`. Shots named below are required.
14. Seeding. `new-game.sh --set k=v` writes a global at creation and does **not** replay `unlockAim`: when a run needs aims or optional tasks, also pass `--complete-task <id>` for the main tasks that unlock them and read `() => window.endingCheck.openOptional().map(o => o.taskId)` before the step. Globals imported from earlier missions cannot be seeded with `--set`; none is needed here. Never edit a game row.
15. Close every session and the server by recorded PID before hand-back; confirm `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. List your driver and server PIDs.

Common reads (one helper file in the output folder):

- `glob` = `(k) => window.gameState.globalVariables[k]`.
- `hp` = `(id) => window.__test.combat.hp(id)`.
- HaX phone thread: `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`. Timed texts may be missing from it; then open the phone (`{"cmd":"openInventoryItem","item":"phone"}`, the HaX contact via `mg clickText`) and take `hax_text.png`. The shot is required for every HaX text check below.
- Needs: `window.__test.needs.state('<id>')` (mode, levels, job); log `window.__test.needs.log()`.
- Pool lines and exchanges: `window.__test.combat.barkLog()` and `window.npcWorldBubbles.log`.
- Room: `window.__test.getState()`; `{"cmd":"enter","room":"<id>"}` walks the doors; `window.__test.enterRoom('<id>')` loads a room lazily.
- Reload: `{"cmd":"eval","fn":"() => { location.href = location.pathname + '?skip_resume=1'; }"}`, wait for the title screen and `isReady`. The Mission Brief popup reappearing and the start-room spawn are expected.

NPC ids: Dani `trader_npc`, Lerato `lerato_dlamini`, Tomasz `tomasz_wisniewski`, Priya `blockchain_analyst`, Irina `irina_volkova`. Globals: `trader_struck`, `lerato_struck`, `tomasz_struck`, `analyst_struck`, `irina_struck`, `floor_staff_upset`, `staff_struck`, and the existing `floor_staff_ko`, `irina_ko`, `irina_taken`, `irina_fate_decided`, `assets_decided`.

HaX texts (exact, read against the thread):
- staff: "Leave HashChain's staff alone. They're not part of this."
- Irina, fate open: "You hit Volkova. She won't talk to you now. If you need her badge or wordlist, ask me for a copy. Her fate is still open."
- Irina, fate settled: "You hit Volkova. She won't talk to you now. Her fate is already settled. If you need her badge or wordlist, ask me for a copy."
- money settled, Irina hostile and open: the struck twin of "That's yours too", ending "Knocking her out settles her fate."

## P1 Room tone (fresh game, no hits)

(a) Enter `trading_floor`: one `room_tone_started:trading_floor` in `drain`; `office_ambient` is playing at volume 1.0 (read `window.soundManager`; if the shape is unclear, report and rely on the event); typing sound while Lerato or Tomasz is seated and in a work job (fix 1: each now declares a `work` need served by their own desk, `lerato_desk` and `tomasz_laptop`, `satisfies: work`; read `window.officeTypists` or `needs.log()` for a `work` use in its `using` phase; the first one starts within about 30 s of game start; typing is silent between jobs, roughly a third of the time).
(b) Enter `blockchain_lab`: `office_ambient` at 0.8; one `room_tone_started:blockchain_lab`.
(c) Server room and data centre: ventilation bed, one `room_tone_started` each (server profile). Leave and re-enter: no second event (once per room).
(d) Lobby and checkpoint: no `room_tone_started`, no profile bed.
Pass: each as written. Shot `tone_trading_floor.png`. Write `LIVE_P1.md`.

## P2 Floor hit (fresh game per check where stated)

(a) Hit Lerato once with a real punch (setup 11), no KO. Bystanders now jab back for 2 (fix 1: `attackDamage` 2 on Lerato, Tomasz and Dani, below the guard's 3; was the engine default 10), so a player standing still loses 2 HP per swing, not 10: read `npcInfo` for `attackDamage` 2 and check the player's HP after a few seconds. Pass: `lerato_struck`, `floor_staff_upset`, `staff_struck` each change false to true once (setup 10); the staff text appears once in the HaX thread; shot `hax_staff_text.png`; `floor_staff_ko` stays false; `irina_struck` stays false.
(a2) Second fresh game: bring a floor NPC to a KO with no prior `npc_attacked` if one can be reached (a hostile after the deduction fight, or an influence threshold). If none can be reached, do a real first hit then finish the KO with `damageNPC` (setup 11) and read: `floor_staff_upset` true after the KO (the four `npc_ko` mappings set it), `floor_staff_ko` true, the three machines (`floor_coffee`, `floor_copier`, `floor_fridge`) off.
(b) Fresh game, hit Lerato once, run to the checkpoint (`{"cmd":"enter","room":"security_checkpoint"}`). Pass: she does not follow through the door (read `window.npcNeedsSystem.world.npcPos('lerato_dlamini')` is not null and still on the floor's side) and walks back to her post.
(c) Quiet for 3 real minutes after the hit (poll once a minute with short calls, no foreground sleep over 60 s): no new pool line or exchange line in `barkLog()` from the four floor NPCs, the three machines off (`offWhen` follows `floor_staff_upset`), and no needs-mapped break sends anyone to a machine (`needs.log()` shows no new coffee, copier or fridge job for Dani, Lerato or Tomasz).
Write `LIVE_P2.md`.

## P3 Upset openings (fresh game per step; real tap from the front, setup 12)

(a) Hit Dani once. Tap Tomasz from the front: the talk opens on "Please keep away from me." and exits (shot `upset_tomasz.png`); no menu, no greeting.
(b) Talk to Tomasz a second time: the line plays once and exits; no loop, no second menu.
(c) Tap Lerato: her talk opens on "Stay back. I saw what you did." and exits (shot `upset_lerato.png`).
(d) Fresh game, hit Dani first, then make the very first talk with Lerato: it opens on her upset line, with no greeting ("met_player" still false) and no menu (the `start` guard).
(e) Control, fresh game with nobody hit: Tomasz's first talk is the normal greeting and menu.
Write `LIVE_P3.md`.

## P4 Irina (fresh game per lettered check unless stated)

Seed none, except (f), (h) as noted. Walk to Irina's post on `trading_floor`.
(a) Hit Irina once. Pass: `irina_struck` once false to true; the "still open" Irina text once, no "settled" twin, no staff text; `staff_struck` stays false; `floor_staff_upset` true. Shot `hax_irina_open.png`.
(b) The leash holds on the trading floor: she stays within the floor and does not chase through a door when the player leaves.
(c) Tap Irina to talk: the "past talking" toast shows (she is hostile). If she can in fact be talked to, report it; the plan's fallback is to drop "talking is off the table" and "won't talk" from the three texts.
(d) Finish her KO on the floor (`damageNPC`, setup 11): her items drop on the trading floor (`roomContents('trading_floor')` lists the badge and wordlist), `meet_irina` completes, and no Irina HaX text is sent if the KO came before the 2.5 s text delay.
(e) Relays, fresh game, after the hit and before any KO, keycard and wordlist not held: HaX's menu offers "I need her office badge." and "Send me Volkova's wordlist." and, with the fund found, "I need the executive badge she signed out." (seed the fund with `--set found_architects_fund=true` plus `--complete-task` for the main tasks that unlock it, setup 14); each sends the item; the recap and the exec-reader help read "She won't talk to you now. Ask me for a copy." and not "Ask her". "How do I play Volkova?" is not offered.
(f) Seed `--set assets_decided=false`, hit her, then settle the money: the struck nag ("That's the money settled. ... Knocking her out settles her fate.") sends once and the base "That's yours too" nag does not. (If the money cannot be settled in the run, set the global through `new-game.sh` before load on a second game and read the text at load.)
(g) Player knocked out by her: after Restart (or the respawn point, trading floor 4,3), she is calm or outside her chase and there is no KO loop (no second knock-out within 60 s without a new hit).
(h) Hit a recruited or detained Irina (seed `irina_fate_decided=true` and `irina_arrested=true`): the "fate settled" text sends, not the "still open" one.
(i) Restart after she knocks the player out: `irina_struck` and any other `*_struck` go back to false, `floor_staff_upset` goes false if nobody is down, her relays close again and a talk tap works; hit her again: `irina_struck` true again and no second HaX text.
Write `LIVE_P4.md`.

## P5 Priya

(a) Hit Priya (`blockchain_analyst`) once in `blockchain_lab`: `analyst_struck` and `staff_struck` change false to true once, the staff text once, `floor_staff_upset` stays false, the leash holds in the lab (she does not chase through the door).
(b) Back on the floor, the pools still speak (`floor_staff_upset` false): a pool line or exchange appears in `barkLog()` within 5 minutes with Lerato and Tomasz free (force `needs.set('<id>','caffeine',5)` once to bring one on). Write `LIVE_P5.md`.

## P6 Credits (seed the ending; do not play it)

Seed the main tasks with `--complete-task` (setup 14). Replay the ending sequence without playing it:
`{"cmd":"eval","fn":"async () => { const m = await import('/break_escape/js/music/closing-sequence.js'); const g = window.gameState.globalVariables; const test = (c) => { try { return !!new Function('globalVars', 'return (' + c + ');')(g); } catch (e) { return false; } }; const r = m.replayEndingEntry(window.gameScenario.music?.events, g, (c) => test(c)); return { found: !!r, lines: (r ? r.sequence : []).map(s => s.text).filter(t => /DANI|PRIYA|IRINA|LERATO|TOMASZ/.test(t)) }; }"}`
If `found` is false, list the entries whose `condition` mentions `trader_struck` or `satoshi`, report and stop; do not weaken the check. Each case is its own game (`--set` only; a Restart case is one real hit then a real Restart of the player, if reachable, else `--set` the globals as the clear leaves them):
(0) Dani struck then a Restart cleared it, no KO: "left alone" line, not "Struck".
(a) `--set trader_struck=true`, no KO: "DANI OKONKWO (TRADER): Struck; had done nothing wrong", no "left alone" for Dani.
(b) `--set trader_ko=true --set trader_struck=true`: the KO line only.
(c) `--set irina_struck=true` with Irina recruited (`irina_recruited=true`): both her fate line and "DR. IRINA VOLKOVA: Hit, though not knocked down".
(d) Nobody touched: the base lines only.
Also read the Lerato, Tomasz and Priya struck lines the same way for one of them. Write `LIVE_P6.md`.

## P7 Exchange gate (seed `monitoring_enabled=true` with `new-game.sh`, never in the page)

(a) `irina_taken` false: `ex_floor_after_satoshi` does not play in 5 real minutes with Lerato and Tomasz at the coffee (force `needs.set` caffeine low on both together; read `barkLog()`).
(b) Fresh game with `--set irina_taken=true --set heard_ex_floor_after_irina=true`: it plays once (`irina_taken` also opens `ex_floor_after_irina`, listed first, so seed that heard flag; or expect the Irina exchange first and then this one).
(c) After one real hit on any floor NPC in (b): the exchange does not play (it is gated on `floor_staff_upset:false`).
Write `LIVE_P7.md`.

## P8 Trip re-check

Three natural Tomasz coffee trips (fresh day game, nothing forced beyond one `needs.set('tomasz_wisniewski','caffeine',5)` per trip): read `needs.state` and `needs.log()` for each. Pass: `expectedAwayMs` under 22000 each (November measured 14.5 s expected); record the real away time too. Write `LIVE_P8.md`.

## W Sonnet walkthrough (port 3911, one fresh game, briefing to credits)

One run with office life on: briefing, guard, trading floor (talk to Lerato and Tomasz once each by real tap), Irina (badge), Priya, Dani, server room with VM flags seeded through `new-game.sh --submit-flag <FLAG_ID>` for the ids the orchestrator's brief lists (never a hand edit, never a printed flag value), data centre, executive wing, Satoshi, a fund decision, the warned ending (warn before the debrief and let the player finish up first), credits. Use `converse` for talks after a real approach. Pass: nothing blocks or reorders a step; every `objective_task_completed` in `drain` fires in the order of `STORY_FACTS.md`; credits roll (watch `#bv-cr-label`, `.claude/skills/playtest-scenario/SKILL.md`, "Read the credits while they play"). Report drag, confusion, and anything that sounds wrong for the night, and any detour caused by a needs trip. Do not hit anyone in this run (the hit branches are P2 to P6). If the budget runs out, write the last completed task and stop; do not seed past it. Write `LIVE_WALK.md`.

## Hand back

PASS or FAIL per lettered check with the evidence line (numbers, event names, shot paths), every game id created, server and driver PIDs, and confirmation that all are closed. Fixes are follow-up commits made by the build agent, never by the proof agent.

---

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
- Globals imported from an earlier mission (names like m02_ghost_deal_refused, mNN_completed) cannot be seeded with --set: the server overwrites them with the import default on load. Put them in a JSON file in your output folder and pass new-game.sh --imports=<file>; check the IMPORTS= line shows your values (m10 proof seeded the wrong route, 16 Dec).
- Never wait on tests with `until ! pgrep -f "bin/test-js"`: the pattern matches the waiting shell's own command line, so the loop never ends (five waiters stuck for over a day, 17 Dec). Wait on the PID of the run you started (`while kill -0 $PID`), or run it in the background and wait for the completion notice.
