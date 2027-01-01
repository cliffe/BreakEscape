# test_own_rooms: own rooms demo

A hall with no bed or sink, and three guest rooms (`gate.ownRoom`). Each guest needs rest and thirst, knows their own room (`needsKnownRooms`, no `unlockable`) and goes in offstage. The first trip starts within a minute.

| Room | Guest | How the player opens it |
|---|---|---|
| Room 1 (west) | Amira | Room 1 Key, in the hall, or the lock pick |
| Room 2 (north) | Ben | PIN, on the House Rules note in the hall |
| Room 3 (east) | Cora | Password, on a note inside Room 2 |

If the player opens Room 1 while Amira is inside, she says one line (a mapping on `npc_left_own_room:amira`).

Each room has a bed, a sink and one plain object (Seaside Postcard, Bus Timetable, Shopping List) that shows when the room has become reachable.

## Calling a guest out

Guests are only inside while they rest or drink. Otherwise the answer is "No answer."

| Where | What it does |
|---|---|
| Knock on any door's lock screen (Room 1 without key or pick: the refusal toast) | The guest comes out and stands by their door for 40 s |
| House Phone, "Ring Room 2" | Ben comes out, walks to the phone, stays 30 s |
| House Phone, "Sound the alarm for Room 3" | Urgent: Cora is in the hall at once and stays put |
| House Phone, "Ask Room 3 to wait in the hall" | A story hold: Cora goes to her spot (or stays) until "All clear", reloads included |
| House Phone, "All clear" | Cora's needs resume and she goes back to her routine |
