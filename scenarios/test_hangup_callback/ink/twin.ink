// test_hangup_callback, contact (c). Its authored `call` entry sits on the SAME knot as its ring (twin_call),
// and a second entry on a different knot (twin_other). Hang up twin_call early: the same-knot entry yields
// to the callback while its `when` holds. Hang up twin_other early: it leaves no ring callback.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Twin here. Text me if you need anything.
+ [Anything new?]
    Nothing yet.
    -> start

=== twin_call ===
// lint: call-knot
Twin here. This is the ringing call.
There is more to say.
+ [Keep going.]
    That is the whole of it.
    #exit_conversation
    -> DONE
+ [Hang up.]
    Bye.
    #exit_conversation
    -> DONE

=== twin_other ===
// lint: call-knot
Twin again, on your own dial. This is the other call.
Stay on the line.
+ [Keep going.]
    That is all.
    #exit_conversation
    -> DONE
+ [Hang up.]
    Bye.
    #exit_conversation
    -> DONE
