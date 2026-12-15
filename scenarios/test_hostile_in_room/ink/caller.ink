// test_hostile_in_room, contact caller (E1: the engine external hostile_in_player_room)
// The fallback body is the story's own test; the engine binding replaces it.
VAR call_answer_seconds = 0
VAR call_is_callback = false
EXTERNAL hostile_in_player_room(who)
=== function hostile_in_player_room(who) ===
~ return false

=== start ===
Ring me from the header and I will tell you who is in the room with you.
-> DONE

=== refuse_if_hostile ===
// lint: call-knot
{
- hostile_in_player_room(""):
    Hostile in your room.
    {hostile_in_player_room("guard_a"):
        That one is.
    - else:
        Not the chaser.
    }
- else:
    Clear.
}
#exit_conversation
-> DONE
