// Test: a goodbye is not repeated when the chat is reopened (the "back" pattern).
// back: 0 nothing; 1 a wordless goodbye just said; 2 the next visit opens with a return line.
// Keep every goodbye on "-> hub", with the exit tag on or above its last spoken line.
// Anything in "start" before "-> hub" needs a once-only guard: a reload can run it again.
VAR met = false
VAR back = 0
VAR sorter_asked = 0
VAR gb_parcel_ready = false

=== start ===
{ not met:
    ~ met = true
    Ines: Morning. I'm Ines, I run the post room.
}
-> hub

=== hub ===
{
- back == 2:
    ~ back = 0
    Ines: {&Back again?|Something else?}
- back == 1:
    ~ back = 2
}
* [Who sorts the post?]
    ~ sorter_asked += 1
    Ines: I do, every morning at eight.
    -> hub
+ {gb_parcel_ready} [Is that parcel for me?]
    Ines: It is. Sign on the top line.
    -> hub
+ [Tell me about the franking machine.]
    -> franking
+ [See you later.]
    ~ back = 2
    Ines: Mind the stairs. #exit_conversation
    -> hub
+ [(Leave.)]
    ~ back = 1
    #exit_conversation
    -> hub

=== franking ===
{ franking == 1:
    Ines: It jams if you feed it two at once.
- else:
    Ines: Still jamming. I've asked for a new one.
}
+ [Back to the post.]
    -> hub
+ [I'll leave you with it.]
    ~ back = 2
    Ines: Shut the door behind you. #exit_conversation
    -> hub
+ [(Slip out.)]
    ~ back = 1
    #exit_conversation
    -> hub
