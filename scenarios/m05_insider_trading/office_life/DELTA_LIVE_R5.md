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
