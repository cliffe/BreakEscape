# test_needs_open_room: NPCs open a closed room to reach a need source

A demo and live test of `needsKnownRooms` (`docs/achitechture/NPC_NEEDS_SYSTEM.md` 5.11). There is nothing to solve and no security content. Switch the snack machine off at its wall socket and the hungry staff open the shut kitchen door themselves to reach the fridge. Plan: `tmp/handover/lpp-dispensers/NPC_UNLOADED_ROOM_PLAN.md`. The first real user is `lab_physical_pentest` (P2 and `p2_fridge`).

## Layout

```
                 kitchen (north)
                 not locked, fridge
                       |
 store (south)  --  office (start)  --  pantry (east)
 locked, key,         ann, ben,           not locked, behind a gate,
 fridge               snack machine,      fridge
                      wall socket,
                      store key
```

| Room | Door from the office | Holds | Why it is there |
|---|---|---|---|
| `office` (start) | n/a | `ann`, `ben`, their PCs, `snack_machine`, `snack_machine_socket`, `store_key` | Where the staff work. The socket sets `office_snacks_off`, the machine's `offWhen`. |
| `kitchen` | north, not locked, no gate | `kitchen_fridge` (hunger, capacity 1) | The room both NPCs know. Shut and unloaded at start. |
| `pantry` | east, not locked, `gate` (`openFor: []`) | `pantry_fridge` | On nobody's list. The proof calls `window.openRoomForNpc` on its door to show the `gate` refusal. |
| `store` | south, locked with `store_key` | `store_fridge` | On nobody's list. Same, for the `locked` refusal. |

No stepped room: a valid step needs a locked room with an owner NPC, so live it could only show `locked`. The `step` refusal is covered by the node test on a fake sprite.

| NPC | Hunger (decay/min, urgent at, start) | `needsKnownRooms` | Notes |
|---|---|---|---|
| Ann Walker | 30 / 40 / 50 | `kitchen: [hunger]` | Urgent about 20 s in, so she starts the trip first. |
| Ben Hughes | 30 / 40 / 55 | `kitchen: [hunger]` | Urgent about 30 s in. Waits for Ann's trip rather than start his own. The `parked_wake` proof clears his list at run time. |

## Watch it

1. Start the scenario and stay in the office.
2. Click the wall socket beside the snack machine and confirm "Switch off".
3. About 20 s later Ann leaves her desk with the hunger icon, walks to the kitchen door, stops, and the door clicks and swings open. She walks in and eats at the fridge, then walks back to her desk. Ben follows without making a trip of his own.
4. Switch the machine back on before she reaches the door and she turns back to it with the door still shut.

After a reload the kitchen door is shut again until someone opens it (the server already holds the room as unlocked). That is expected.

## Proof table

Script: `tools/playtest/needs-open-room-proof.mjs <gameId> <port> <outDir> <variant> [loaded]`. Keyless server from the worktree, headless, fresh game per variant (`PLAYTEST_PORT=<port> tools/playtest/new-game.sh test_needs_open_room`). Logs and screenshots: `tmp/handover/lpp-dispensers/open-room-2b/` (stages 1 and 2) and `open-room-3/` (stage 3; `open-room-fix/` holds stage 1 screenshots). Each check prints `PASS` or `FAIL`; the script exits 1 on any FAIL.

| Variant | What it proves | Latest result |
|---|---|---|
| `refusals` | `window.openRoomForNpc` on the pantry door answers `gate` and on the store door `locked`; no `/unlock` request for either; neither room in `unlockedRooms`. | PASS, stage 1 (games 15102-15113, with `opener`, `race`, `hold`) |
| `opener` | Console open of the kitchen door, unloaded then loaded and shut: `{ ok: true, why: 'opened' }`; one animated door; `door_opened_by_npc` and no `door_opened`; a `door_release` sound with a `lock_interact_N` key; `gridSeq` moved; kitchen open to the server. | PASS, game 15162 (stage 2b) |
| `race` | The player's click and an NPC open on one doorway, in both orders (click first: NPC answers `player_opened`; NPC first: the click waits on the claim). Exactly one `/unlock`, one door event, never both `door_opened` and `door_opened_by_npc`; no page error. Variants `unloaded`/`loaded` and the office-side or kitchen-side twin sprite. | PASS, game 15163 (stage 2b, click first). Stage 3, unloaded, office twin: click first PASS, NPC first PASS (`open-room-3/race-unloaded-office-{click,npc}.log`). Stage 3, loaded: office click 15181, office NPC 15182, kitchen click 15183, kitchen NPC 15184, all PASS. |
| `hold` | `doors.holdNpcOpen('kitchen')` parks the open after the handshake: `/unlock` answered, kitchen loaded, door shut, room in `unlockedRooms`; after `releaseNpcOpen` the door opens. | PASS, stage 1b (games 15102-15113) |
| `plain` | The real path. Player in the office, socket switched off by a real click: Ann logs `open_room_start` then `open_room_done` then `using kitchen_fridge`, and is back at her post with no `returned_post` before; kitchen open to the server, store not; one `door_opened_by_npc`, no `door_opened`; sound heard; `gridSeq` moved; hunger icon at the door. | PASS 14/14, game 15185 (stage 3, after the 2b review fixes; door 22.25 s, open 22.75 s, using 26.75 s, back 46.25 s). Earlier: 15176 (3), 15154 (2b). |
| `loaded_closed` | Kitchen preloaded with its door shut: `reachable` to the fridge is false before the open, and the trip runs with one handshake and no second `/room/kitchen` fetch. | PASS, game 15155 (2b) |
| `parked_wake` | Ben, with no `needsKnownRooms`, parks `no_source` before Ann sets off, then unparks (`woken`, not his 4 minute timer) after the grid rebuilds and eats at the fridge. | PASS, game 15194 (stage 3 fix): kitchen preloaded and shut; `gridSeq` sampled after the preload settles (2 to 3); the script now asserts reason `woken` and an unpark within 3 s of the open (door done 23.25 s, Ben `woken` 24.25 s). With `_wakeParked()` commented out of the grid-wake block (game 15195) the run FAILs on both the unpark and "ben ate" checks; the file was restored. Earlier: 15179/15180 (stage 3), 15160 (2b). |
| `superseded` | Snack machine switched back on while Ann walks: `open_room_superseded` (`why: source`), the door stays shut and the room unloaded, no door events, no `/unlock`, and her next job (the snack machine) starts that tick. | PASS, game 15157 (2b) |
| `far_camera` | As `plain` with the player and camera far away: the same trip, no door sound. | PASS, game 15161 (2b) |
| `reload` `trip` | Open held after the handshake, page reloaded inside the 20 s hold: kitchen open to the server (the script reads `GET /room/kitchen` = 200; the client has no `unlockedRooms` list, so the old client-side check is gone), hold gone, door sprite there and shut, kitchen not loaded; Ann's trip runs again and opens it; one `door_opened_by_npc`. | PASS, game 15196 (stage 3 fix, after dropping the client `unlockedRooms` check); earlier 15186, 15175 |
| `reload` `click` | Same reload, then a real canvas click on the shut kitchen door: `door_unlocked` and `door_opened` fire for the player and no NPC open races it. | PASS 15/15, game 15187 (3, after the 2b review fixes); earlier 15174 |

Supporting runs on the same code: trace diff against the base `bb4ec7277` IDENTICAL for all nine worlds; live smoke (`needs-live-smoke.mjs`) PASS, game 15188, no `open_room` entries (the feature does not run in other scenarios).

## Notes for testers

- Reload feeds both NPCs to 100 hunger first, so the shut-door checks do not race the trip.
- Do not edit a game's scenario copy to test this; use this scenario.
- The `parked_wake` and `race` variants take their arguments from the script's header comment.
