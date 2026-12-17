# m07 office delta: live proof recipe (Haiku runs, Sonnet checks claims and walks the mission)

Covers DELTA_PLAN.md 10.2 and 10.3. Build is on `feat/m07-office-delta`; run from the worktree `.claude/worktrees/m07-office-delta`. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim under "## Standard rules for every proof and playtest agent (paste verbatim)" in every brief and obey it. Read `tmp/handover/be0/AGENT_RULES_1212.md` first. Never print a code, PIN, password or flag value; no check below needs one (the control-room password checks read only that a sticky exists, never its text).

Runs R1 to R7 are one Haiku agent each, sequential, one driver at a time. Sonnet re-checks any Haiku FAIL or surprising PASS before a fix. Then one Sonnet walkthrough (section W). Output folder for all runs: `tmp/handover/missions/m07_delta/` in the **main** checkout; shots in `shots/`; one `LIVE_<run>.md` per run (step, game id, result); driver scripts there too. Static gates were run at build time and are not repeated.

## 0. Setup (every run)

1. Static: `ruby scripts/validate_scenario.rb scenarios/m07_architects_gambit/scenario.json.erb` ends `0 errors`, 35 warnings. Stop and report if not.
2. Ports 3902 (runs R1 to R4) and 3906 (runs R5 to R7 and W): keyless server from the worktree (`.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). `ss -ltn | grep ':<port>'` must print nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=<port> BREAK_ESCAPE_STANDALONE=true`. Confirm the log shows the `GEMINI_API_KEY ... not set` warning. Record the puma PID from `ss -ltnp`. Kill by that PID only.
3. Fresh game per run (per check where it says so): `GID=$(tools/playtest/new-game.sh m07_architects_gambit [flags])` once per game; append the id to `games.txt` in the output folder at once (append only; never read it). Never type an id. Before driving read `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}` and stop if it does not name m07.
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:<port>/break_escape/games/$GID --log <out>/session_$GID.jsonl`; record the tag and driver PID; commands via `tools/playtest/cmd.sh $GID '<json>'`; stop with `tools/playtest/session-stop.sh $GID`. One session at a time.
5. First commands: `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on), then `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}`; dismiss HaX's phone bark with `{"cmd":"eval","fn":"() => window.__test.dismissBlockingUi()"}` until `{"cmd":"brief"}` shows nothing blocking.
6. `eval` takes an arrow-function string. Barks and pool lines never reach `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log` (never drain for them). Global changes: record `globalVariables.<name>` before and after and count `global_variable_changed:<name>` entries with `value === true`. Same-value re-emits are expected (eventMapping `setGlobal` re-emits); each global passes on exactly one false-to-true change, not on exactly one event.
7. Getting to rooms: the ops floor is `operations_floor`, server hall `server_room`, control room `scada_control`, generator hall `generator_room`, vault, checkpoint. Reach each legitimately (badge station via the handover sheet, or Hollis). If a room is still locked for a proof that is not about the lock, pass `--unlock <room id>` to new-game and note it. Never set globals in the page except where a run says "seed".
8. Attacks are real punches: walk next to the NPC with `window.__test.moveToNear('<npcId>')`, then `window.__test.combat.punch()` (one jab per call); confirm `combat.hp('<npcId>')` dropped. Never `debugKO`, never the bridge KO helper, never `control(...,'hit')`. To finish a knock-out after the first real hit, call `() => window.npcHostileSystem.damageNPC('<npcId>', window.__test.combat.hp('<npcId>').hp)` (the same call a landed punch makes).
9. Talks: a real tap-to-walk from the front. For a seated operator click 12 px right of the sprite centre (the chair hit box is a known engine issue); never a helper that skips reach. Close with Escape (`{"cmd":"pressKey","key":"Escape"}`) before moving on.
10. Shots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`. Named shots are required.
11. Needs: `window.__test.needs.state('<id>')` (`mode`, `job.phase`), `window.__test.needs.set('<id>','thirst',<n>)`, `window.__test.needs.log()`. Cooler use = log entries `npc_use_started:ops_cooler`.
12. At the end: `session-stop.sh`, kill your server PID, then `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. List game ids, driver and server PIDs in your hand-back.

## R1 Operator hit (port 3902, fresh game; 3 checks)

Reach `operations_floor` (before the generator or control room is entered).
- (a) Real punch on `gwen_pritchard` while seated. Pass: `ops_staff_upset` false to true once; HaX phone thread (`window.npcManager.getConversationHistory('agent_0x99')`) contains "Leave the operators alone. They're only trying to get out of the building." exactly once (if absent from history, open the phone and take `hax_operator_text.png`).
- (b) For 3 real minutes after (a): no `adaeze_okafor` or `gwen_pritchard` cooler line in `barkLog()`/`window.npcWorldBubbles.log`, no `ex_last_two`/`ex_going_now` line, no `npc_use_started:ops_cooler`.
- (c) A real tap-to-walk talk to `adaeze_okafor`: the first line is "Please keep your distance. We're leaving." and the conversation exits. Shot `adaeze_upset.png`.

## R1b Fight first, then first-ever talk (fresh game; 2 checks; coordinator request)

The ambient inks have no guard that only `hub` sees (`start` is `-> hub`, `hub_quiet` is false at first), so the upset opening must show even when the first talk ever follows the fight. Prove it. Fresh game, do not talk to anyone first. Real punch on `adaeze_okafor`, then Gwen if wanted.
- (a) Then the first-ever talk to Adaeze (real tap): opens on "Please keep your distance. We're leaving." not on "Hello. I'm the grid scheduler".
- (b) Same for Gwen in a second fresh game (first talk ever after a hit on her): "That's enough. We're leaving, okay?".

## R2 Cascade gate and red floor (port 3902; 3 checks)

- (a) Fresh game. Enter `operations_floor` and wait for `architect_contact` true (`globalVariables.architect_contact`, about 5 s after entry) and red floor lights. Then wait for the first `npc_use_started:ops_cooler` (force `needs.set('adaeze_okafor','thirst',5)` if it takes over 3 minutes). Read every Adaeze and Gwen pool line from `barkLog()` for 4 minutes. Pass: no line mentions the load holding or being almost done; each Adaeze line is one of "Cold water again. Great.", "I'm not touching anything on this floor.", "Somebody fix that coffee machine.", "I'm only saving my work now."; Gwen's are her four unchanged lines. Shot `red_floor.png`.
- (b) Fresh game, stand in the adjacent room and do not enter the ops floor for 3 minutes. Record any pool line heard before first entry. Pass: none heard, or the only Adaeze line heard through the door is one that reads true with a normal floor (the build already uses such a line for the red-floor beat: "I'm not touching anything on this floor."). Report any other line.
- (c) Fresh game, enter the ops floor, then seed `cascade_armed` true (`{"cmd":"eval","fn":"() => window.__test.setGlobal ? window.__test.setGlobal('cascade_armed', true) : null"}`; if no such helper exists, report it and use the real flag 3 route instead). With the pair at the cooler in phase `using` (force thirst 5), pass: no pool line and no exchange line for 3 minutes after; both stay visible and return to their seats.

## R3 Leashes (port 3902; fresh game per check; 3 checks)

- (a) Hollis: real punch at the checkpoint, then walk into the ops floor. Pass: he does not follow through the door and resumes his patrol; HaX fight text fires once. Then walk back into his sight cone outside the fight: record whether a chat opens (`player_spotted:ray_hollis` in `drain`). If one opens, report it; the smallest fix is an appended `skipIfGlobal` latch set on `npc_hostile_state_changed` for `ray_hollis`. Then use the badge station once with him still hostile and report the result.
- (b) Park in the vault: real punch, climb out to the generator hall. Pass: he stops at the vault door and walks back; HaX fight text fires once.
- (c) Mercer in the control room: real punch, walk into the server hall. Pass: he stops at the door and walks back; HaX fight text fires once.

## R4 Elena (port 3902; 4 checks, fresh game)

Reach `server_room` legitimately.
- (a) Real punch on `elena_rodriguez` at the rack, then walk into the ops floor. Pass: she does not follow and ends back at the rack; `elena_struck` false to true once; HaX thread has "Elena wasn't going to fight you. Whatever she knows, she isn't telling you now." exactly once. Shot `elena_struck_text.png`.
- (b) A real tap-to-walk talk on her gives the "past talking" toast, no dialogue.
- (c) The control-room password still has a source: read the operator-position examine on `operations_floor` (the second sticky exists); do not print its value. Say only "second source present".
- (d) After the hit, cross the server hall twice (ops-floor door to the control-room door, then to the Kali console). Record damage taken, her closest distance and whether she closes in. By design she keeps away; pass is at most one 2-damage jab.

## R4b Restart clears the record (port 3902; fresh game; 2 checks)

Needs the struck state from R4 (a) then a player knock-out, which triggers a Restart.
- (a) After the Restart: `elena_struck` is false and Elena is talkable (a real talk opens a conversation).
- (b) A second real hit sets `elena_struck` true again (false to true once) and the HaX Elena text does not repeat (still one entry in the thread).

## R5 Credits (port 3906; fresh game per check; 4 checks)

Seed the ending through the bridge with `--complete-task` for the main tasks (`--set` alone does not replay `unlockAim`); check `window.endingCheck.openOptional()` and the aims before the credits step. Read the debrief credits Elena line(s) only.
- (a) Elena struck, no knock-out: "ELENA RODRIGUEZ: Struck at the rack" and no other ELENA line.
- (b) Elena hit then knocked out: only "ELENA RODRIGUEZ: Knocked out at the rack, statement to follow".
- (c) Untouched and met: only the "Spoken to, left at the rack..." line.
- (d) Turned then struck, and turned then knocked out (two fresh games): one Elena line each ("Struck at the rack", "Knocked out at the rack...").

## R6 Room tone (port 3906; 3 checks, one game)

Walk the rooms legitimately; read `drain` for `room_tone_started:*` and the audio bed.
- (a) `operations_floor`: `room_tone_started` and `office_ambient` at low level (about 0.35), no typing.
- (b) `server_room`, `scada_control`, `generator_room`: ventilation bed (`server_room_ventilation`, about 0.6).
- (c) Checkpoint and cable vault: no profile bed (music only).

## R7 Lines (port 3906; 4 checks, fresh game)

- (a) Adaeze's first talk (real tap) opens on "Hello. I'm the grid scheduler, if you were looking for one." Audio plays only after BE0 voices the clip; until then record "text correct, audio pending".
- (b) Her sheet answer says "her handover" (same audio note).
- (c) Examine the operator position: observations say "a paper cup of water still full", not "coffee".
- (d) A later talk (after she has met you) opens on "Still here? I'm leaving, I promise." and her two reworded pool lines appear in `barkLog()` when she next drinks at the cooler after the red screens.

## W Sonnet walkthrough (port 3906, one game, briefing to credits)

One run with office life on: briefing and team commit, the checkpoint (Hollis or the badge station), the ops floor (talk to both operators, hear one exchange, the Architect's first call and the red screens), the server hall (Elena, flags), the control room, the plant if time allows, the warned ending, credits. Nothing blocks or reorders. Report drag, confusion, anything that sounds wrong for 03:30 in an evacuating building, and whether the three fight promises ("won't follow you out") hold. Score fun, drag, meaningful choices and lessons learned, not only pass or fail. Write `LIVE_WALK.md`. Keep mission.json `"playtest": "not_ready"`.
