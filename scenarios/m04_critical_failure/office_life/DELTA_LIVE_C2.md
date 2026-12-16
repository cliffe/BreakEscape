# Run C2 live record: hit Vance (m04 office life delta)

Agent: Haiku, 16 Dec. Worktree `feat/m04-office-delta`, port 3874, keyless server, puma PID 1151658 (stopped). Game: 24538 only (`runC2T/games.txt`). Session log: `tmp/handover/missions/m04_office_delta/runC2T/session_24538.jsonl`. Shots, drains and driver output: `tmp/handover/missions/m04_office_delta/runC2T/`.

Status: **C2.1 PASS. C2.2 PARTIAL (observation not finished, see below). C2.3 n/a (mug dropped).** Run T not started. Handover at the token limit.

## Setup notes

- Validator (`--campaign --office-summary`): 0 errors, 40 warnings. Good to go.
- Scenario check: `document.title` reads "Break escape", which does not name m04. Verified by `npcNeedsSystem.world.npcPos('robert_vance')` returning (160, 480) in `operations_office`.
- Game id: the id was taken from the `FLAGS_XML=...game24538.xml` line of the new-game output, because the tail I captured did not include the `GAME_ID=` line. The session loaded with the m04 scenario check above, and the session URL is `/games/24538`. The `GAME_ID=` line was not seen directly.
- Bootstrap (`decline`, `autoBrief`) left the player at `main_entrance` with `guard_admitted` true. No guard talk needed.

## C2.1: PASS

Before: `robert_vance_attacked` false, Vance HP 100, hostile false.

Three punches. The first two missed, which is a finding (F1 below).

1. Player feet (133, 447), facing right after `moveTo`. Sprite distance about 27 px. No `npc_attacked`, HP 100, flag false.
2. Player feet (151, 448), sprite (151, 417). The sprite sat 32 px above Vance's sprite (160, 449). No `npc_attacked`, HP 100, flag false.
3. Player feet (150, 480), sprite (153, 452), facing right after a rightward step. Vance sprite (160, 449), dx 7, dy -3. Result: `npc_attacked:robert_vance` once (`drain_c2_punch3.json`), `robert_vance_attacked` true, HP 90, hostile true, ko false.

HaX thread (`hax_thread_c2_1.json`): "Hands off Vance. We need the facility manager on our side, not on the floor." appears once. Shot `shots/c2_1_hax_text.png` shows that line in the thread. The same shot shows the banner "You're being hit! HP 10/100. Close the phone (Esc) to fight back." The HP was already falling when the shot was taken (see C2.2).

## C2.2: PARTIAL (observation, not finished)

Recorded so far:

- Vance followed the player. After the hit the player walked out through the ops office south door into `security_office` (`enter` route, about 10 s). Vance's position at the knock-out was (45, 618) world in `security_office`, next to the player at (41, 611).
- Vance kept hitting at 4 HP a hit. The HP read right after the `enter` said 100 (stale, see F3). The screenshot about 10 s later showed HP 10. At the next brief the player was at HP 0, state KNOCKED OUT, with Respawn and Main Menu buttons.
- Vance stayed hostile at 90 HP throughout.
- Not done: the 60 s wait at reception (reception is not reachable from the ops office; security_office was the stand-in), the record of whether he returns to spawn, the keycard check, and the `vance_card_cloned` check. The player died before any of these.
- I did not press Respawn, so game 24538 is left knocked out.

Next step for C2.2 (for the orchestrator to decide): run it again in a fresh game. The player will be knocked out in about 10 s of walking, so a 60 s observation is not possible as written. Either accept a shorter observation (distance, follow, and the time to KO), or give the player a route that breaks contact faster.

## C2.3: n/a

Mug dropped (`DELTA_PROOF_RECIPE.md`, "Mug DROPPED").

## Findings (numbers, no fixes)

- **F1. Punch geometry.** `moveTo` takes feet coordinates. The sprite sits about 31 px above the feet, so a feet target at sprite height y puts the sprite 31 px high. Two of three punches missed for this reason. Use feet y = NPC sprite y + 31 to get level. The punch helper (`combat.punch`) only taps `f` and returns `{ok: true}` at once. `combat.outcomes().started` stayed 0 for the misses. Confirm hits with the `npc_attacked` drain event, not the helper's return value.
- **F2. Hostile staff chase across rooms and KO the player.** Vance followed through a door and took the player from 100 HP to 0 in about 10 to 20 s of walking. This matches C1 F1 (Ibrahim chased the player out of the room and drained HP). The brief's "walk away at once" is not enough to escape him.
- **F3. HP read stale again.** The read straight after `enter` said 100 while the shot showed 10 about 10 s later. Re-read after a delay.
- **F4. Scenario check.** The title does not name the mission. `npcPos` on Vance was the working check.

## Hand back

- Session 24538 closed with `session-stop.sh` (driver PID 1161420, `session-closed` event, 87 commands). Not in `ps` any more.
- Server: puma PID 1151658, stopped by PID. Port 3874 is free.
- Other `playtest-session` processes in `ps` (3878 and 3882 sessions, PIDs 1162627, 1162639, 1188122, 1188132) are peer runs. I did not touch them.
- Not committed.
