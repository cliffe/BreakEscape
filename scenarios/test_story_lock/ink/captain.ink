// Test: the captain opens a story-locked door.
VAR door_opened = false
VAR log_signed = false

=== start ===
#speaker:captain
{door_opened: The door is open. In you go.|Nobody goes through until the log is signed.}
-> hub

=== hub ===
* {log_signed && not door_opened} [I've signed the log. Open the door, please.]
    ~ door_opened = true
    #speaker:captain
    Signed and dated. In you go.
    #unlock_door:east_room
    -> hub
+ [Goodbye.]
    #speaker:captain
    Carry on.
    #exit_conversation
    -> start
