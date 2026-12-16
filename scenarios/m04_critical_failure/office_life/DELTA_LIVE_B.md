# m04 office delta: live proof, Run B (Haiku), 16 Dec

Head 1e28a06236. Same keyless server as Run A2 (:3870, puma PID 1025423). Game 24534 (one game for B1 to B4). Shots in `tmp/handover/missions/m04_office_delta/runA2B/shots/`.

## Results

**B1 FAIL on the 60 s window as measured (game 24534).** Guard admission was already done (`guard_admitted` true), because the autoBrief bootstrap drove that talk during the briefing. I entered the ops office and sampled Ibrahim and Joanne. Both were at their home cells in `main_entrance` at every sample: (212, 300) and (244, 293) at +9 s and +18 s; (215, 250) and (239, 250) at +27 s to +63 s. `ops_kettle_off` stayed false throughout.

The needs log does show both NPCs using the kettle earlier in the session (caffeine, `ops_kettle`: `using`, then `used`, `arrival` at dist 26 to 31, `returned_post`). Those trips were at needs-log t 382 to 390 and t 648 to 750. The bridge has no clock accessor, so I could not tie those times to the 60 s window. The window is therefore not shown to pass. A trip ran and finished inside a 9 s sampling gap, which is why I did not see them.

**B2 PASS (game 24534).** I forced caffeine 5 on both NPCs (a bridge set, as the measurement recipe does), since they had already gone back to post. In the `using` phase (14 s, 61 samples at 200 ms) both NPCs stood still at the kettle cells: Ibrahim (213, 298), Joanne (243, 295). `moveToNear('robert_vance')` left the player at (120, 386), 18.3 px from Vance. The nearest pair cell is about 128 px from that cell, and Joanne's about 153 px. Neither is within 24 px. Shot `kettle_pair_vance.png`. Both NPCs report `roomId` `main_entrance` while using the kettle.

**B3 PASS (game 24534).** Talk with Vance with the pair at the kettle opened on his line ("A grid-safety audit at four in the morning..."). I closed it through the non-clone path ("Just doing the job", then "staff records"), and the talk closed normally (`alreadyClosed`). `combat.barkLog()` had 1 entry before and 1 after. No Ibrahim or Joanne line appeared.

**B4 PASS (game 24534).** Clone with the pair present: the hub offered "(Use the cloner.)" directly this time, and the `rfid` minigame opened. Waited 15 s, clicked Save (no Darkside control, as in A2.2). The drain log shows `global_variable_changed:vance_card_cloned` with `oldValue: false`, `value: true`. The person-chat was closed through the bridge afterwards.

## Deviations and notes

- B1 used the natural trip rhythm, not a forced need, so the window check is the one that failed. B2 to B4 needed the pair at the kettle, so I forced caffeine 5 on both NPCs once, after B1, and logged it here.
- The guard admission in B1 was not a manual step. Admission came from the autoBrief bootstrap, so the "converse through the guard" route was not exercised by hand.
- Mug: not applicable (dropped). No mug steps ran.
- The B1 window check needs a fix before a retest: it can't pass or fail cleanly without a wall-clock trip log or a clock accessor on `window.__test.needs`.

## Sessions and processes

- 24534: session opened and closed. Driver PID 1101836 (exited).
- Server: puma PID 1025423 on :3870, still running for the other runs. It is stopped at hand-back.
