# m05 office delta: live run R8 (room tone)

Status: NOT CHECKED. The R6 run reached its handover limit first. No game was created for R8, and no room-tone event was read.

- **R8a (break room, `room_tone_started:break_room`, `kitchen_tone`): NOT CHECKED.**
- **R8b (open office, `room_tone_started:open_office_area`, `office_ambient` low): NOT CHECKED.**
- **R8c (server room and data centre, `room_tone_started:server_room` and `room_tone_started:data_center`, `server` profile): NOT CHECKED.** The event `room_tone_started:server_room` was seen in the R6 games (game 24579, 24582 and 24585 drains), so the server room tone starts. The `data_center` event and the `server` profile were not checked.
- **R8d (reception and corridor silent; break room emits once across re-entry): NOT CHECKED.**

Notes for the next driver: the R6 games already show `room_tone_started:break_room` (from the break room visit) and `room_tone_started:server_room`. Those are first-entry events only, so they are useful evidence for R8a and R8c but do not replace a re-entry count for R8d.

Game ids available for R8 (none created for it yet): none. Use a fresh game with the R8 seed.

## Rerun (16 Dec 2026, Haiku live driver)

Game 24608, one game for R8a to R8d. Seed `--unlock break_room --unlock open_office_area --unlock server_hallway --unlock server_room --unlock data_center --unlock main_corridor` (no `--start-room`; `main_corridor` added so R8d can walk it). Keyless server on port 3878 (PID 3292774, same as R4). Throttled to 20 fps. Drains and session log are in `tmp/handover/missions/m05_office_delta/runs_r4_r8/`. Tone events are counted from those drains (each drain clears the log, so each count covers one walk).

- **R8a (break room): PASS.** `room_tone_started:break_room` once (`r8_break_enter1.json`). `soundManager.currentAmbient` is `kitchen_tone` and it is the only playing bed.
- **R8b (open office): PASS.** `room_tone_started:open_office_area` once (`r8b_office.json`). `currentAmbient` is `office_ambient`, volume 0.175 with master 1 (reads low).
- **R8c (server room and data centre): PASS.** `room_tone_started:server_room` once (`r8c_servers.json`) and `room_tone_started:data_center` once (`r8c_dc.json`). Both rooms show `currentAmbient` `server_room_ventilation`. Limit: I did not read the `roomToneTypes` map, so "server profile" is inferred from the bed name.
- **R8d (silence and no re-emit): PASS.** No `room_tone_started:reception_lobby` in the boot drain (`r8_drain_boot.json`) or later. Limit: the boot drain covers bootstrap onwards, so a tone emitted during load before that drain would be missed. No `room_tone_started:main_corridor` in the first corridor drain (`r8d_drain_corridor.json`) or the second (`r8_corridor2.json`). Break room: first visit 1 (`r8_break_enter1.json`), leaving 0 (`r8d_leave.json`), re-entry 0 (`r8d_reenter.json`). Total across the walk: exactly one.
- **Dialogue over the bed: shot taken, not judged.** `shots/tone_dialogue.png`: Thandiwe's normal opener ("Can I help? I'm only the office manager.") with `kitchen_tone` playing. Reading it for legibility is still open.
