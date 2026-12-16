# Run T live record: room tone (m04 office life delta)

Status: **NOT RUN.** Run C2 used the proof budget (see `DELTA_LIVE_C2.md`, status and handover). Run T was not started. Nothing below is a pass or fail.

## Exact next step

1. Start a keyless server on port 3874 from the worktree (the same command and checks as in `DELTA_PROOF_RECIPE.md` section 0). Record the puma PID.
2. Run T1 in a fresh game: enter `room_aes_control`, then `room_aes_plant`. Check `room_tone_started:<roomId>` once each, with key `server_room_ventilation`. Leave and return: no second event.
3. T2 (fresh game): enter reception, ops office, workshop, security and dock. No `room_tone_started` for any of them.
4. T3 (with the kettle pair, Run B state): `kettle_boil` plays on use, and the player's dialogue stays readable (shot `kettle_dialogue.png`).

Game ids, PIDs and the session log from the run go in `tmp/handover/missions/m04_office_delta/runT/`.

Lesson from C2 for Run T: Haiku's first hit on a staff NPC is a real punch and needs an exact feet-coordinate approach (see `DELTA_LIVE_C2.md`, F1). Run T does not punch, so the geometry should not matter here.
