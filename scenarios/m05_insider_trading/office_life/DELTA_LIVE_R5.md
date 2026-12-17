# DELTA_LIVE_R5: pair mid-use and Lisa (Haiku, live)

Driver: Haiku agent. Server: keyless, worktree `feat/m05-office-delta` head d1b46a0f08, port 3872, puma PID 2721572.
Output: `tmp/handover/missions/m05_office_delta/runs_r5_r8/`. Games: R5a 24574, R5b 24575 (both in games.txt).
Session logs: `runs_r5_r8/session_24574.jsonl`, `runs_r5_r8/session_24575.jsonl`. Driver PIDs: 2723575 (R5a), 2756188 (R5b, wrapper 2756199). Both stopped.
Mission check: `open_office_area` present in the loaded rooms (scenario name reads "Break escape", as expected).
Verify-run not run (brief does not name it for this run).

## R5a: pair mid-use (game 24574)

Seed: `--start-room break_room --unlock break_room`. The new-game warnings name four NPCs outside break_room (closing_debrief_trigger, torres_seen, patricia_morgan, david_torres). None is used in R5a.

1. PASS (setup): Thandiwe and Niamh both in break_room with `job.phase === 'using'` at `break_espresso` after `needs.set(<npc>, 'caffeine', 5)` and a 15 s wait. Coffee need key is `caffeine`.
2. WEAK (the pair check): Thandiwe hit once. Her HP went 100 to 90 and she turned hostile. barkLog held one line only, the HaX text "Leave QDC's staff alone. They've done nothing to you.", from `agent_0x99_handler`. No pool line from Niamh, and none from Thandiwe, was logged in the window. Niamh's `job` had cleared to null by the time I checked (about 30 s after the hit), so the window did not test a still-using Niamh. Treat as not conclusive.
3. Note on the punch: the first `combat.punch()` returned ok with Thandiwe still at 100 HP. A second `moveToNear` followed, and the next read showed 90 HP and hostile. Only one punch was issued. The hit appears to register on the next approach step, not on the punch call itself.
4. Left the break room by `enter main_corridor` before a KO.

## R5b: Lisa, leash, Niamh upset (game 24575)

Seed: `--start-room break_room --unlock break_room`.

1. NOT CHECKED (my error): `qdc_staff_struck` was not read before the first punch. The `waitForGlobal` command I tried is not in this build (unknown-cmd). The game is fresh, so I expect false, but the "false first" check is unverified.
2. PASS (hit): Lisa punched from the front after `moveToNear`. HP 100 to 90 (hostile), then 80 on the next approach. The first punch call also appeared to lag one step, as in R5a.
3. PASS (struck global): `state` snapshot after the hits shows `qdc_staff_struck: true` and `qdc_staff_upset: true`. Snapshot at `runs_r5_r8/R5b_state_snap1.txt`.
4. PASS (HaX text once): the phone thread for Agent HaX holds "Leave QDC's staff alone. They've done nothing to you." once, timestamp 16:30. Shot `runs_r5_r8/shots/R5b_hax_text.png` (the thread also holds one earlier HaX message, "Someone in that building is feeding ENTROPY...", and three reply choices). The preview badge reads 2 unread: an unexplained detail, not a second copy of this text.
5. FAIL (talk tap gives toast): a talk tap on Lisa opened a person-chat (`person-chat`, title "Lisa Park") with no "past talking" toast. Caveat: by then Lisa had been calmed by a Respawn after a KO, and her `hostile` flag read false. The toast may need her still hostile. Not retested.
6. Side event: the player was KO'd during a wait (about 22 s after the punches). Respawn via `dismiss` was still blocked; the page's `game-over-respawn-btn` was absent; a `bootstrap` after a reload worked. The reload cleared the client-side HaX history (`getConversationHistory` count 0 after reload), so the thread count was read from the phone UI instead.
7. PASS (Niamh upset line): talk to Niamh opened on "Don't come near me. I'm not joking." and waited for Escape.
8. PASS (no loop, second talk): second talk to Niamh showed the same upset line once and closed. The Escape key that closed the first chat also opened the pause menu; `dismiss Resume` cleared it. Not a game fault, but noted as a harness hazard.

## Summary

| Check | Result |
|---|---|
| R5a pair mid-use | WEAK (no pool line seen; Niamh's job cleared early) |
| R5b qdc_staff_struck false first | NOT CHECKED (my error) |
| R5b Lisa hit and struck global | PASS |
| R5b HaX text once | PASS |
| R5b Lisa talk tap toast | FAIL (person-chat opened, no toast; Lisa calm after Respawn) |
| R5b Niamh upset line, once per talk | PASS |

## Sonnet check (16 Dec)

Full record: `tmp/handover/missions/m05_office_delta/sonnet_check/RESULT.md` (main checkout). Server port 3872, PID 3019302 (stopped). Games 24602 (R5b), 24603 and 24604 (R5a).

- **R5b-1: PASS.** Game 24602, seed `--unlock main_corridor --unlock break_room`: `qdc_staff_struck` and `qdc_staff_upset` both false before the punch.
- **R5b-4: PASS; the Haiku FAIL was the Respawn.** One real punch on `lisa_park` (hp 100 to 90, no KO, no Respawn), `qdc_staff_struck` true. `interact` on her while hostile: toast "She's past talking.", no person-chat, and the tap threw a punch (90 to 80). Code: `systems/interactions.js:990-994` and `:2543-2547`. After 25 s in the corridor she walked back to her post but stayed `hostile:true`: the leash only ends the chase. Hostiles go calm only through `resetHostilesForRespawn` (`systems/npc-hostile.js:255-300`) or the story, so the Haiku person-chat after a Respawn is intended. Side effect: Lisa stays hostile at her post for the rest of the run unless the player respawns.
- **R5a: NOT CHECKED.** Two attempts (24603, 24604): both NPCs were `using` together, but the punch registered too late (it needs a second approach step at the same NPC) and the uses ended, or in 24604 the first approach went to the wrong NPC and no hit landed. Needs a driver that polls faster than 2 s with the player already beside the espresso machine.

## R5a rerun (16 Dec, Haiku live driver)

Server: keyless, port 3872, puma PID 3558595 (stopped). Games: 24616 (attempt 1, gap), 24619 (attempt 2, the pass attempt). Drivers 3820296 (24616) and the 24619 driver, both closed. Break-room NPC ids: `thandiwe_moyo` (not `thandiwe`), `niamh_doherty`, `lisa_park`, `bernadette_lyons`. Espresso object `break_espresso`. Output: `tmp/handover/missions/m05_office_delta/runs_r7c_r5a/` (run_notes.txt, session_24616.jsonl, session_24619.jsonl).

- Attempt 1 (24616): both `using` at the poll (barkLen 2). First punch returned with no hit (Thandiwe 100). Niamh still `using` 208 ms after the punch call; the approach step that landed the hit came 4085 ms after the punch call, and Niamh was no longer `using` by then. Gap recorded; retried.
- Attempt 2 (24619): poll returned at 0 ms with both `using` and barkLen 2. Approach, punch (t=034061), approach. The hit landed at t=034680 (about 620 ms after the punch call): Thandiwe 100 to 90, hostile, no KO. Niamh still `using` at the moment of the hit. Player left the room at once (corridor). Watch 55 s after leaving (about 60 s after the hit): no new bark line, no new npcWorldBubbles entry, Niamh's job ended in the window, her HP 100.

Result: PASS, with a caveat. The partner was `using` at the hit and no coffee pool line played in the window. No control run (a pair with no hit) was made, so a silent break room is not yet shown to be the normal case for this pair.

Setup note for future runs: a punch registers on the approach step after it. Thandiwe was in range from `moveToNear` at (-100,-68); the espresso park spot (-98,-80) was 18 px from her interact point.
