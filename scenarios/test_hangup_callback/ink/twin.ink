// test_hangup_callback, contact (c). Its one authored `call` entry sits on the SAME knot as its ring (twin_call).
// Hang up twin_call early: the same-knot entry yields to the callback (its Call button is the way back).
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
