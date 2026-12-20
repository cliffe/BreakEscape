// test_hangup_callback, contact (d). A text thread whose choice turns the ambusher hostile, and a voiced call
// held by that fight (mapping-level onHangUp "none"). Pick "Wind him up.", pull the "Ring held call" lever
// while he fights, finish or flee the fight, and the call rings. Hang up early: no Call back.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
The ambusher is in the room with you. Say the word and I will wind him up.
-> hub

=== hub ===
+ [Wind him up.]
    # hostile:ambusher
    He is coming for you.
    -> hub
+ [Nothing yet.]
    Sure. I am here.
    -> hub

=== held_call ===
// lint: call-knot
Good, the fight is over. I have a lot to tell you.
Stay on the line.
+ [Keep going.]
    That is all. Goodbye.
    #exit_conversation
    -> DONE
+ [Hang up.]
    Fine.
    #exit_conversation
    -> DONE
