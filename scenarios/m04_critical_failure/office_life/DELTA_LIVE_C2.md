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

## Rerun (C2.2, T)

Agent: Haiku, 16 Dec, rerun. Worktree `feat/m04-office-delta` (head 08dd7baec9), keyless server on port 3870, puma PID 1203232 (ruby, from `ss -ltnp`). Game: **24543** only (`runC2Tb/games.txt`, captured from the `SESSION=` and new-game output). Session log: `runC2Tb/session_24543.jsonl`. Session driver PID 1204747 (closed, `session-closed`, 139 commands, not in `ps` after close). Shots and drains: `runC2Tb/`. Validator before the run: 0 errors, 40 warnings.

Status: **C2.1 PASS (rerun). C2.2 PASS (rewritten check). C2.3 n/a (mug dropped).**

### Setup

- Scenario check: `document.title` does not name the mission, so `npcPos('robert_vance')` was used. It read (160, 480) in `operations_office` after entering, which is Vance's spawn. Scenario name unverified by title, verified by position.
- Bootstrap (`decline`, `resume: new`, `autoBrief`) left the player at `main_entrance` with `guard_admitted` already true. Entered the ops office by `enter` (door unlocked).

### C2.1: PASS

Before: `robert_vance_attacked` false, Vance HP 100, hostile false.

1. Punch 1, feet (148, 476) facing up, Vance feet (160, 482). No `npc_attacked`, HP 100, flag false. Miss.
2. Punch 2 after `moveTo` (150, 482), which left feet at (149, 486) and facing right. Drain `drain_c21_punch2.json` holds `npc_attacked:robert_vance` at bridge t = 79924 ms (count 1). Flag true, HP 90, hostile true, ko false.
3. HaX thread: "Hands off Vance. We need the facility manager on our side, not on the floor." appears once (count 1 from `window.npcManager.getConversationHistory('agent_0x99')`). Shot `shots/c2_1_hax_text.png`.

### C2.2: PASS

Walked away from the hit through the ops south door to `security_office` (`enter`, about 10 s). Sampler (`window.__c22`, every 5 s, wall clock from the start of the walk):

| t (s) | Vance world pos | room | HP | hostile |
|---|---|---|---|---|
| 5 | (48, 567) | operations_office | 90 | true |
| 10 | (46, 586) | security_office | 90 | true |
| 15 | (46, 586) | security_office | 90 | true |
| 20 | (46, 586) | security_office | 90 | true |

- **Time to KO:** `player_ko` at bridge t = 102070 ms, which is 22.1 s after the hit at 79924 ms. The first player HP loss (-10) came at 83237 ms, 3.3 s after the hit. Losses then came about every 2 s (80, 70, 60, 50, 40, 30, 20, 10, 0). Shot `shots/c2_2_ko.png`.
- **Respawn:** `dismiss` "Respawn" clicked. The page then sat on the **title screen** (`TitleScreenMinigame`, active, which blocks input) with the player at `main_entrance`. `mg close` cleared it. `robert_vance_attacked`, `guard_admitted`, `ops_kettle_off`, `aes_staff_off` and `checkpoint_passed` were still set after respawn.
- **After respawn, Vance:** the first read, about 5 s after Respawn, was HP 100, `hostile` **false**, `ko` false. He stayed non-hostile on every sample up to about 65 s (sampler 2, 13 samples, `window.__c22b`). Hostility was reset on respawn, so the time until he stopped being hostile is under 5 s. I did not sample between the KO and the Respawn press.
- **Position in the 60 s window:** not measurable. While the player is away his room is unloaded, so `npcPos` returns null for the whole window. At re-entry to the ops office (about 70 s after Respawn) he stood at world (160, 480), his spawn. So he returned to spawn, but I did not observe the walk back.
- **Talk route:** `moveToNear('robert_vance')` (in range, distance 26.1), then `converse` opened his talk (`c2_2_vance_talk.png`). Choices, in order: "This isn't an audit, Mr Vance. We need to talk in private." then "You deserve the truth. ENTROPY are inside your facility." then "Deadly serious. At least three of them, and your battery systems are the target." then "I can stop it, but I need your help." then "I'll need into the halls." The last one opens the RFID minigame. None of the offered options before it names the clone (`c22_talk_*.json`).
- **Clone:** the RFID minigame ("Cloning Card...", Level 1 Facility Card, read at 100%) had controls **× / Save / Abandon read only**. There is no "Darkside" control in this build, so the recipe's Darkside step does not apply. `mg clickText ["Save"]` ok. `vance_card_cloned` false before, **true** after (about 3 s). Shot `shots/c2_2_clone.png`.
- Conversation closed with `converse close` (his last line was "Right. Going.").

Findings for C2.2:

- **F5. Hit Vance KOs the player in 22 s.** Matches the rewritten recipe (about 20 s).
- **F6. Respawn goes to the title screen.** The engine reloads to `TitleScreenMinigame` and the player must close it with `mg close` before any input. The recipe does not say this.
- **F7. Vance resets to non-hostile and full HP on respawn.** The "stays hostile more than 120 s" failure condition could not occur here. Worth a look against the design intent, since the recipe expected him to stay hostile after respawn.
- **F8. No "Darkside" control in the cloner.** The clone minigame in this build is read then Save.
- **F9. The 60 s post-respawn position record cannot run in one room.** Vance's room unloads while the player is elsewhere, so distance and returning cannot be sampled from the outside. A check needs the player in the ops office.
- **F10. Punch geometry (again).** Feet y must match the NPC's feet (both 482). The first punch from feet (148, 476) missed by 6 px in y. The second, feet (149, 486) facing right, hit.

Not run: C2.3 (mug dropped). Run T was not started in this session.

## Rerun (C2.2, T): Run T status

See `DELTA_LIVE_T.md` (rerun section).
