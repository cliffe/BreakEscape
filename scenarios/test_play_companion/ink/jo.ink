// Play companion test: a call that rings once, on the first visit to the kitchen.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Jo here. Nothing new at my end.
+ [Goodbye.]
    Bye.
    #exit_conversation
    -> start

=== ring_call ===
// lint: call-knot
Quick one. Could you check the back office when you get a minute?
+ [Will do.]
    Thanks. Bye.
    #exit_conversation
    -> DONE
