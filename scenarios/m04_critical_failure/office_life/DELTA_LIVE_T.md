# Run T live record: room tone (m04 office life delta)

Status: **NOT RUN.** Run C2 used the proof budget (see `DELTA_LIVE_C2.md`, status and handover). Run T was not started. Nothing below is a pass or fail.

## Exact next step

1. Start a keyless server on port 3874 from the worktree (the same command and checks as in `DELTA_PROOF_RECIPE.md` section 0). Record the puma PID.
2. Run T1 in a fresh game: enter `room_aes_control`, then `room_aes_plant`. Check `room_tone_started:<roomId>` once each, with key `server_room_ventilation`. Leave and return: no second event.
3. T2 (fresh game): enter reception, ops office, workshop, security and dock. No `room_tone_started` for any of them.
4. T3 (with the kettle pair, Run B state): `kettle_boil` plays on use, and the player's dialogue stays readable (shot `kettle_dialogue.png`).

Game ids, PIDs and the session log from the run go in `tmp/handover/missions/m04_office_delta/runT/`.

Lesson from C2 for Run T: Haiku's first hit on a staff NPC is a real punch and needs an exact feet-coordinate approach (see `DELTA_LIVE_C2.md`, F1). Run T does not punch, so the geometry should not matter here.

## Rerun (C2.2, T): Run T record

Agent: Haiku, 16 Dec, rerun. Worktree `feat/m04-office-delta`, keyless server on port 3870 (puma PID 1203232, stopped by PID, port free). Output: `tmp/handover/missions/m04_office_delta/runC2Tb/` (shots, drains, session_24553.jsonl, newgame_t1.txt).

Status: **T1 PARTIAL (SCADA pass, plant room not reached). T2 and T3 NOT RUN.** Handover at the proof budget.

### Recipe corrections found

- **Room ids.** The recipe's `room_aes_control` and `room_aes_plant` do not exist in this build. `new-game.rb` lists the real ids: `scada_control_room` (the SCADA room) and `plant_room`. Reception is `main_entrance` (no room called reception). Other room ids: `operations_office`, `engineering_workshop`, `security_office`, `battery_hall_1`, `battery_hall_2`, `loading_dock`. The tone event is `room_tone_started:<roomId>`, so it reads `room_tone_started:scada_control_room`.
- **Adjacency.** `main_entrance` only reaches `operations_office`. `operations_office` reaches `scada_control_room` directly. `scada_control_room` reaches `battery_hall_1` and `operations_office`. `battery_hall_1` reaches `engineering_workshop`, `battery_hall_2` and `scada_control_room`. `battery_hall_2` is locked (`door-locked`) without `--unlock battery_hall_2`. `plant_room` is not adjacent to any of these, so it needs another route (not found yet).

### T1 (SCADA room, game 24553)

- Game 24553 (`games.txt`), seeded `--unlock scada_control_room --unlock plant_room`. Session 24553, closed (`session-stop`), driver not in `ps`.
- Enter `scada_control_room` from the ops office (`enter`). Drain at bridge t = 55858 ms: `room_tone_started:scada_control_room` once, `data` `{roomId: scada_control_room, key: server_room_ventilation, level: 0.6, step: 2}`. **PASS** for the start.
- Ambient read: `window.soundManager.currentAmbient` = `server_room_ventilation`, `enabled` true, `ambienceSuppressed` false. **Bed playing: PASS** (read from the sound manager state, as the recipe allows).
- Leave to the ops office, then return to SCADA. Drain after return: **0** `room_tone_started:scada_control_room` events. **PASS** (no second start).
- Plant room (`room_aes_plant` in the recipe): **NOT RUN.** No route. Next step is a new game with `--unlock battery_hall_2` and a route to `plant_room` (not yet found; read the adjacency hint from the failed `enter` of each candidate room).

### Other observations

- Entering `battery_hall_1` fired `room_tone_started:battery_hall_1` (hall loop; the brief says a hall's own loop is as on the base, so not a T1 or T2 failure, but it does fire on entering the hall).
- `games.txt` has one blank line: a failed `echo` after a new-game run that printed no GAME_ID (a missing room id, `No room 'room_aes_control'`). That run created no game row. The blank line is my error and cannot be removed here (append-only rule).
- A stray session (1301440) was opened with an empty game id after that failed run. It was stopped by `session-stop` before any game was driven. Its driver is not in `ps`.

### Next step for T1 and T2, T3

1. New game, `--unlock battery_hall_2 --unlock plant_room` (and any further unlock the route needs), capture the id, record it. Route to `plant_room`, drain at entry, expect one `room_tone_started:plant_room` with key `server_room_ventilation`. Leave and return: no second start.
2. T2: a fresh game. Enter `main_entrance` (reception), `operations_office`, `engineering_workshop`, `security_office`, `loading_dock`. Expect no `room_tone_started` for those rooms. Note any hall loop that bleeds through an open door.
3. T3: a fresh game for the kettle pair. Force `caffeine` 5 on `ibrahim_diallo` and `joanne_pell` (log it), then confirm `kettle_boil` on use and shot `kettle_dialogue.png`.

Not run in this session: T2 and T3, and T1's plant-room check.
