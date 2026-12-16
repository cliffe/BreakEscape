# m05 office delta: live run R2 (Owen leash and trouble), PARTIAL

Driver: Haiku. Build: `feat/m05-office-delta` at d1b46a0f08.
Game: 24597 (`m05_insider_trading`, seeded `--unlock open_office_area`). Scenario name reads "Break escape" on this build.
Server: the port 3874 keyless server from R1 (puma PID 2721773), now stopped. Driver PID 3124857 (gone, session closed).
Session log: `tmp/handover/missions/m05_office_delta/runs_r1_r4/session_24597.jsonl` (main checkout, gitignored).

## Checks

**R2a: PASS.** Before the hit: Owen 100/100 HP, `qdc_staff_struck` false, `qdc_staff_upset` false. One real punch after `moveToNear owen_gallagher` (`combat.punch()`): Owen went to 90/100 HP, hostile, not KO. `qdc_staff_struck` went to true. The player then went out through the door to `main_corridor` at once. One-second sampler for 66 s: Owen stayed at (190, -251), about 5 px from his spawn (192, -256), mode `idle` on every sample. He did not follow through the door.

**R2b: NOT RUN.** HaX "Leave QDC's staff alone" text count not read. The session closed before the check.

**R2c: NOT RUN.** Thirst forced to 5 after the hit, no `npc_use_started:owen_mug` for 5 minutes. Not driven.

**R2d: NOT RUN.** `qdc_staff_upset` still false, break-room pool lines still speaking. Not driven.

## Surprising

- One punch took Owen to 90/100 and set `hostile` true. `qdc_staff_struck` read true after a 3 s wait, not sampled at the instant of the hit.

## Handover

R2b, R2c and R2d remain. The server (port 3874) is stopped, so a restart from the worktree is needed first. Game 24597 is in the state above (`qdc_staff_struck` true), so R2b can be read from it. R2c and R2d can use a fresh game with a hit and a separate check. The R2b text read is quick (`window.npcManager.getConversationHistory('agent_0x99')`, count the text).

## Rerun (R2b-d)

Driver: Haiku. Game: 24600 (`m05_insider_trading`, seeded `--unlock open_office_area`, session on keyless server port 3874, ruby PID 3295022, now stopped; driver PID 3302642 closed, wrapper PID 3302654 killed). Session log: `tmp/handover/missions/m05_office_delta/runs_r2_r3/session_24600.jsonl` (main checkout, gitignored). Shot: `runs_r2_r3/shots/hax_text.png`. Games list: `runs_r2_r3/games.txt`.

**R2a (again, same game): PASS.** Owen 100/100 at spawn (192, -256), not hostile. The first `combat.punch()` after `moveToNear` did not register (HP stayed 100, `combat.outcomes().started` stayed 0). Two more approach-and-punch attempts and a real `pressKey f` (also with the loop unthrottled) did not register either. A punch landed on the fourth attempt, from a spot directly above him after a short step down: HP 90/100, `hostile` true, not KO, `qdc_staff_struck` true. I left through the door to `main_corridor` at once. Owen sampled every 5 s for 60 s: he stayed at (191, -255), mode `idle` on every sample.

**R2b: PASS.** `agent_0x99_handler` holds "Leave QDC's staff alone" exactly once; `agent_0x99` holds 0. Phone screenshot `hax_text.png`.

**R2c: PASS.** Thirst forced to 5 with the player in `open_office_area` about 115 px away. Owen stayed at (192, -256), mode `idle`, for about 5 minutes (samples every 10 s). Zero `npc_use_started:owen_mug`. Thirst fell to 0. Events logged: `npc_need_urgent:owen_gallagher`, `npc_needs_leashed:owen_gallagher`.

**R2d: FAIL (as written, logger not verified).** `qdc_staff_upset` false. The break room was reachable (door open, reached from `main_corridor`) with Lisa, Thandiwe, Niamh and Bernadette present and `idle`. `barkLog()` and `npcWorldBubbles.log` gained zero entries over about 3 minutes of polling (three 60 s polls). Either the pools did not speak or the logger does not see them here, and this run cannot tell which. Needs a Sonnet check of the bark path before it is read as a regression.

**Surprising (for the owner):**
- After the hit, Owen did not stay leashed to his desk. Earlier in this game, thirst forced to 5 while I stood about 20 px from him made him walk from (191, -255) to (262, -151), beside me, then hit me to a KO (`player_ko`). I had been about 115 px away at the door when the sampling started, then walked closer while checking. This contradicts the R2a reading that he stays put. Worth a look at the chase and leash rules for hostile staff inside their room.
- Respawn on the KO screen reloads the page (title screen, Enter needed). `qdc_staff_struck` survived the reload. Owen came back calm (HP 100, not hostile).
- `torres_sighted` showed in `recentGlobals` after the respawn. I did not trigger it on purpose (the corridor was walked only). Noted for R6c, not checked here.

**Not run:** R3a, R3b, R3c (no fresh games created; handover at the token limit). See `DELTA_LIVE_R3.md`.
