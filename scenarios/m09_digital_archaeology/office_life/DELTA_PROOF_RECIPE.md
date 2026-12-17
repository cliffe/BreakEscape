# m09 office delta: live proof recipe (Haiku runs of 2 to 4 checks; Sonnet checks any Haiku FAIL or surprising PASS)

Covers `DELTA_PLAN.md` 10.2 and 10.3. Build commits are on `feat/m09-office-delta`; run from the worktree `.claude/worktrees/m09-office-delta`. Every brief pastes `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim under "## Standard rules for every proof and playtest agent (paste verbatim)" and obeys `tmp/handover/be0/AGENT_RULES_1212.md`. Never print a code, PIN, password or flag value; none of the checks below needs one. This recipe was written without running anything live; if a bridge call below does not exist, report it and use the nearest real one, do not skip the check.

Runs are one after another, never two drivers at once. Output folder for all runs: `tmp/handover/missions/m09_office_delta/` in the **main** checkout; shots in `shots/`; one `games.txt` (append only); results in `DELTA_LIVE.md` (run, game id, commit, result), one section per run.

## 0. Setup (every run)

1. Static: `ruby scripts/validate_scenario.rb scenarios/m09_digital_archaeology/scenario.json.erb` ends `0 errors`, 31 warnings. Stop and report if not. Record `git rev-parse --short HEAD` as the commit.
2. Server: a keyless server from the worktree. Port 3904 for runs 1 to 8, port 3908 for the Sonnet runs 9 to 11 (so a stuck Haiku server never blocks them). `ss -ltn | grep ':3904'` must print nothing first. Env: `BUNDLE_PATH=<main checkout>/vendor/bundle RBENV_VERSION=2.7.8 PLAYTEST_PORT=3904 BREAK_ESCAPE_STANDALONE=true` (recipe: `.claude/skills/mission-office-life/references/measurement-recipes.md` section 1). Confirm the log shows the `GEMINI_API_KEY ... not set` warning. Record the puma PID from `ss -ltnp | grep ':3904'`. Never ports 3000, 3001, 3085, 3086, 3098.
3. A fresh game per check that says so: `GID=$(tools/playtest/new-game.sh m09_digital_archaeology [flags] | <read the printed id>)`; run once per game; append the id to `games.txt` at once; never type an id by hand. Before driving, `{"cmd":"eval","fn":"() => window.gameScenario && window.gameScenario.scenarioName || document.title"}` must name m09 (else stop).
4. Session: `tools/playtest/session-start.sh --url http://127.0.0.1:3904/break_escape/games/$GID --log <out>/session_$GID.jsonl`; send with `tools/playtest/cmd.sh $GID '<json>'`; stop with `tools/playtest/session-stop.sh $GID`. One session open at a time; close before the next game.
5. First commands, in order: `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (fixed steps stay on; never `fixedStep=false`); then `{"cmd":"bootstrap","tutorial":"decline","resume":"new","autoBrief":true}` until `{"cmd":"brief"}` shows no blocking UI. The Mission Brief popup reappearing and the start-room spawn after a reload are expected, not findings.
6. `eval` takes an arrow-function string: `{"cmd":"eval","fn":"() => <expression>"}`.
7. Seeding: `new-game.sh --set` does not replay `unlockAim`, so aims stay locked and optional tasks hidden. Where a run needs real play (C, E, 11), seed VM flags with `--submit-flag <FLAG_ID>` for the ids the orchestrator's brief lists (never a hand edit, never a game-row edit) and read the room/aim state before the step you prove. Runs A, B, D use no flags except where stated.

## Common reads (one helper file in the output folder)

- Position: `() => window.npcNeedsSystem?.world?.npcPos?.('<npcId>')` if present, else `() => { const n = window.npcManager.getNPC('<npcId>'); return n && n.sprite ? { x: n.sprite.x, y: n.sprite.y } : null; }`. Tiles are 32 px: Noor's post is (6.5, 5.5) tiles = (208, 176) px; Old Coyote's override tile is (3.5, 4.2) tiles. Drift = hypot(dx, dy).
- Room of the player: `() => window.__test.getState()` (read only the room field).
- Globals: `() => ({ s: window.gameState.globalVariables.noor_struck, k: window.gameState.globalVariables.noor_ko })` and the same for `old_coyote_*` and `sorensen_fate`. Read only the fields you need.
- HaX phone log (the reader; never `drain` for texts): `() => window.npcManager.getConversationHistory('agent_0x99').map(m => ({ type: m.type, text: m.text }))`. The struck text is "Leave the staff alone, 0x00. They only work here."; count its occurrences. If the history omits timed texts, open the phone UI (`{"cmd":"openInventoryItem","item":"phone"}` then the HaX contact via `mg clickText`) and take the shot instead. A shot `hax_text_<run>.png` is required for every HaX text check.
- Barks, if any appear: only `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`, never drain.
- Events: `{"cmd":"drain"}` returns and clears the log; keep what you need at your own steps. Event names carry an NPC-id suffix (`npc_attacked:noor_haddad`); match with `startsWith`. Each global passes on **one false-to-true change** (`global_variable_changed:<name>` with old value false and new value true); same-value true-to-true re-emits are expected and are not a fail.
- Hit: the real punch path only. Walk next to the NPC with `window.__test.moveToNear('<npcId>')`, then `window.__test.combat.punch()` (one jab per call); confirm `window.__test.combat.hp('<npcId>')` dropped (check the shape once, adapt the field name). To finish a knock-out, do not keep punching: `() => window.npcHostileSystem.damageNPC('<npcId>', window.__test.combat.hp('<npcId>').hp)` (the same call a landed punch makes). Never `debugKO`, a bridge KO helper, `control('...','hit')` or a set-global shortcut.
- Talk to an NPC: a real tap-to-walk from the front, then `{"cmd":"converse","id":"<npcId>","choices":[...]}` (stops at an unnamed choice; close with `{"cmd":"pressKey","key":"Escape"}`). Any changed conversation gets a real tap from the front, not a helper that skips reach. This pass changes no conversation text, but a hit changes who can be talked to (below).
- Shots: `{"cmd":"screenshot","path":"<out>/shots/<name>.png"}`.

## Runs

### Run 1 (Haiku): A(a) and A(b), Noor leash and text. Fresh game, no flags, route A
Route A is lockpicking the dock's west door (read the door from `window.__test.getState()` and the room contents; use the real lockpick minigame, label list from `mg getState`; never print a pick value).
- (a) Go to `front_desk`, hit Noor once (real punch, `hp` dropped, still not KO). Walk back into the dock. Pass: she does not follow through the door (position never in the dock room's tile range over 10 s) and within 30 s of your leaving she is within 16 px of (208, 176). Shot `noor_return.png`.
- (b) Pass: `noor_struck` goes false to true exactly once (one `global_variable_changed:noor_struck` with old value false), and the HaX text arrives once, within 5 s of the hit. Shot `hax_text_1.png`. Read the log before the hit and after so a pre-existing message is not counted.
Write to `DELTA_LIVE.md` run 1.

### Run 2 (Haiku): A(c) and A(d), Noor knock-out then Restart
- (c) Fresh game, route A. Hit Noor, then finish a knock-out in `front_desk` (`damageNPC`). Pass: `noor_ko` true; the staff card is in `front_desk` (`() => window.__test.roomContents('front_desk')` lists it, name only, no values); HaX "She files deeds, 0x00." arrives; the struck text count is still 1 (no second struck text).
- (d) Fresh game again: hit Noor (`noor_struck` true), then get knocked out by her (stand beside her; do not punch back until KO) and choose Restart on the knock-out screen (read the button label from a shot or `brief`; report it). Pass: `noor_struck` is false after the Restart; she is calm and talkable (`converse` with a real tap from the front opens the dialogue box; shot `noor_talk_after_restart.png`); a second hit sets `noor_struck` true again (one false-to-true change) and the struck text count in the log is still 1.
Write to `DELTA_LIVE.md` run 2.

### Run 3 (Haiku): B(a) and B(b), Old Coyote leash and text. Fresh game
- (a) Reach the open stacks. When his sight challenge opens, answer with a cover (not the truth). Hit him once, then step into the reading room or the dock. Pass: he does not follow through the door (never in that room), and he resumes his round within 20 s (position changes along his route again: two samples 3 s apart differ by over 8 px, both in the open stacks). Shot `coyote_return.png`.
- (b) Pass: `old_coyote_struck` false to true once; HaX text once. Shot `hax_text_3.png`.
Write to `DELTA_LIVE.md` run 3.

### Run 4 (Haiku): B(c), the two orders. Two fresh games
- Game 1: hit Noor first, then Old Coyote. Pass: both globals true; the struck text appears exactly once in the log.
- Game 2: hit Old Coyote, take a Restart (let him knock you out, choose Restart; `old_coyote_struck` becomes false), then hit Noor. Pass: the struck text count is 2 (expected: the second person's unconsumed row repeats it after a Restart; DELTA_PLAN 4.1 and R2 minor m1). A count of 1 is also reported, as a note, not a fail.
Write to `DELTA_LIVE.md` run 4.

### Run 5 (Haiku): B(d) and B(e), override case. One fresh game
Seed the `m01_maya_ko` branch: submit VM flag 1 (`--submit-flag`, id from the orchestrator's brief) and `--set tran_outcome=left`, so his `patrolOverride` sends him to (3.5, 4.2) tiles. `m01_maya_ko` is a carry-over import, so `--set` does not hold it: pass `--imports=<file.json>` with `{"m01_maya_ko": true}` (file in your output folder) and read it back before driving.
- (d) Hit him at the (3.5, 4.2) door tile, leave through the door. Pass: within 30 s he is back within 16 px of (112, 134) (3.5 x 32, 4.2 x 32).
- (e) After the leash return, re-enter the open stacks with him in sight. Pass: only a chase; no `challenge` knot opens (the dialogue box is not shown; read `() => window.__test.getState()` for an active conversation id). If a challenge opens, report it: the fix is `old_coyote_struck` in `challengeOnSight.skipIfGlobal` (`scenario.json.erb` near `:1537`), which the reset rows also clear.
Write to `DELTA_LIVE.md` run 5.

### Run 6 (Haiku): B(f), Old Coyote Restart
Fresh game. Hit him (`old_coyote_struck` true), get knocked out by him, Restart. Pass: `old_coyote_struck` false; he is calm and talkable (`converse` with a real tap from the front, shot `coyote_talk_after_restart.png`); a second hit sets it true again (one false-to-true change); the struck text count stays 1.
Write to `DELTA_LIVE.md` run 6.

### Run 7 (Haiku): D, credits. Seven fresh games (set globals at creation, never edit a row)
Seed with `--set` (add `--set debrief_closed=true` so the ending entry holds; if `found` is false, list the music entries whose condition mentions `debrief_closed`, report and stop; do not weaken the check). In each game's session run:
`{"cmd":"eval","fn":"async () => { const m = await import('/break_escape/js/music/closing-sequence.js'); const g = window.gameState.globalVariables; const test = (c, data) => { try { const s = Object.assign({ globalVars: g }, data || {}); const k = Object.keys(s); return !!new Function(...k, 'return (' + c + ');')(...k.map(x => s[x])); } catch (e) { return false; } }; const r = m.replayEndingEntry(window.gameScenario.music?.events, g, (c) => test(c)); return { found: !!r, lines: (r ? r.sequence : []).map(s => s.text).filter(t => /NOOR|COYOTE/.test(t)) }; }"}`
Do not play the ending. Seven states and the expected line (UK spelling as written):
1. (a) `noor_struck=true` only: NOOR line "Hit at her own desk. Went home anyway."
2. (b) `noor_struck=true noor_ko=true`: "Knocked down at her own desk." and not the struck line.
3. (c) `old_coyote_struck=true` only: COYOTE line "Hit on his shift. Finished it anyway."
4. (d) nothing: "Went home and rang her father. Still on a list." and "Walked his round. Saw nothing."
5. (e) `noor_struck=true noor_told=true`: "A witness in Great Falls. Not allowed to ring her father."
6. (f) `noor_struck=true m05_found_pipeline_list=true m05_recruiter_deal_accepted=false`: "Warned in October. Held the last box back." The two `m05_*` globals are carry-over imports: `--set` does not hold them. Write a JSON file in your output folder (`{"m05_found_pipeline_list": true, "m05_recruiter_deal_accepted": false}`) and pass `--imports=<that file>`, with `--set noor_struck=true --set debrief_closed=true`; read all three back before the eval.
7. (g) `old_coyote_struck=true old_coyote_told=true`: "Sat out the night in his truck."
Each state shows exactly one NOOR line and one COYOTE line. Seeding does not replay `unlockAim`; this check reads the credits builder only, so that is fine. Write to `DELTA_LIVE.md` run 7. Four games are enough for one agent turn: if the budget runs short, stop after (d) and report which ids are left; a second Haiku run does the rest.

### Run 8 (Sonnet): C, Sorensen
Flags 1 and 2 seeded (`--submit-flag`), real progress into the cage.
- (a) Hit Sorensen once, step into `restricted_stacks`. Pass: she does not follow and returns to the feed (within 16 px of her start position within 30 s).
- (b) Pass: no struck text and no struck global (`noor_struck`, `old_coyote_struck` unchanged; the HaX log has no "Leave the staff alone").
- (c) Knock her out in the cage (`damageNPC`). Pass: `sorensen_fate` is `ko`; her stacks card is in the cage (room contents); the existing HaX texts for her knock-out arrive unchanged.
Write to `DELTA_LIVE.md` run 8.

### Run 9 (Sonnet, port 3908): E, wipe race with a struck guard
Flags 1 to 4 seeded. Hit Old Coyote before flag 3 (`old_coyote_struck` true), then run the race from the salvage cage to the server closet. Pass: he does not leave the open stacks. Record, as an observation not a pass/fail, whether the leashed chase inside the stacks costs the race (seconds left at the cut, or whether the count reached nought). Then, in a second game, let a race knock-out Restart you (it respawns you in the loading dock) and confirm he is calm and `old_coyote_struck` is false.
Write to `DELTA_LIVE.md` run 9.

### Run 10 (Sonnet, port 3908): walkthrough, briefing to credits, no hits
One fresh game. Route B, cage, Recruiter, office, tape room, salvage cage, flags 3 and 4, Tesseract's call, the race (cut the uplink), the warned ending, then the credits (read them while they play: watch `#bv-cr-label`, as in `.claude/skills/playtest-scenario/SKILL.md`, "Read the credits while they play"). Use `converse` for every talk, with a real tap from the front on the first talk of each NPC. Pass: nothing blocks or reorders; every `objective_task_completed` fires in the order of `STORY_FACTS.md`; the credits show the default Noor and Old Coyote lines ("Went home and rang her father. Still on a list." / "Walked his round. Saw nothing."), or the told lines if the player told them; no struck line. Report drag, confusion, anything that sounds wrong, and the beats that felt slow. If the budget runs out, write the last completed task and stop; do not seed past it.
Write to `DELTA_LIVE.md` run 10.

## Hand back (every run)

PASS or FAIL per numbered check with the evidence line (numbers, event names, shot paths); every game id created; server and driver PIDs. Close every session (`session-stop.sh`), stop your server by its recorded PID, and confirm `ps -eo pid,etimes,cmd | grep playtest-session` shows none of yours. Do not fix anything; a failed check is a finding with the numbers. Fixes go in follow-up commits by the build agent.
