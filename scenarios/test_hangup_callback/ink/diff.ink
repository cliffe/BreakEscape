// test_hangup_callback, contact (e). Its ring knot (diff_ring) differs from its one authored `call` entry
// (diff_other, shown while diff_open is true). Hang up diff_ring early: the Call back is for diff_ring, the
// entry's Call yields to it. Dial it and finish: the header shows diff_other's "Call" again.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Diff here. Text me if you need anything.
+ [Anything new?]
    Nothing yet.
    -> start

=== diff_ring ===
// lint: call-knot
Diff here. This is the ringing call.
There is more to say.
+ [Keep going.]
    That is the whole of it.
    #exit_conversation
    -> DONE
+ [Hang up.]
    Bye.
    #exit_conversation
    -> DONE

=== diff_other ===
// lint: call-knot
Diff again, on your own dial. This is the other call.
Stay on the line.
+ [Keep going.]
    That is all.
    #exit_conversation
    -> DONE
+ [Hang up.]
    Bye.
    #exit_conversation
    -> DONE
