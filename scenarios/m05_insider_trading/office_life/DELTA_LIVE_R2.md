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
