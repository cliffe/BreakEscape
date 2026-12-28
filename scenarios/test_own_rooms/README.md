# test_own_rooms: own rooms demo

A hall with no bed or sink, and three guest rooms (`gate.ownRoom`). Each guest needs rest and thirst, knows their own room (`needsKnownRooms`, no `unlockable`) and goes in offstage. The first trip starts within a minute.

| Room | Guest | How the player opens it |
|---|---|---|
| Room 1 (west) | Amira | Room 1 Key, in the hall, or the lock pick |
| Room 2 (north) | Ben | Lock pick, in the hall |
| Room 3 (east) | Cora | Room 3 Key, inside Room 2. A pick is refused |

Each room has a bed, a sink and one plain object (Seaside Postcard, Bus Timetable, Shopping List) that shows when the room has become reachable.
