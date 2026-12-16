# m05 office delta: live run R8 (room tone)

Status: NOT CHECKED. The R6 run reached its handover limit first. No game was created for R8, and no room-tone event was read.

- **R8a (break room, `room_tone_started:break_room`, `kitchen_tone`): NOT CHECKED.**
- **R8b (open office, `room_tone_started:open_office_area`, `office_ambient` low): NOT CHECKED.**
- **R8c (server room and data centre, `room_tone_started:server_room` and `room_tone_started:data_center`, `server` profile): NOT CHECKED.** The event `room_tone_started:server_room` was seen in the R6 games (game 24579, 24582 and 24585 drains), so the server room tone starts. The `data_center` event and the `server` profile were not checked.
- **R8d (reception and corridor silent; break room emits once across re-entry): NOT CHECKED.**

Notes for the next driver: the R6 games already show `room_tone_started:break_room` (from the break room visit) and `room_tone_started:server_room`. Those are first-entry events only, so they are useful evidence for R8a and R8c but do not replace a re-entry count for R8d.

Game ids available for R8 (none created for it yet): none. Use a fresh game with the R8 seed.
