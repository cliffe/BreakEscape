// test_hangup_callback, contact (b). Its ring has onHangUp "none": hanging up leaves no Call back.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Final here. Text me if you need anything.
+ [Anything new?]
    Nothing yet.
    -> start

=== final_call ===
// lint: call-knot
Final here. This is the last word.
It will not be offered again if you hang up.
+ [Go on.]
    That is all. Goodbye.
    #exit_conversation
    -> DONE
+ [Hang up on me.]
    Fine.
    #exit_conversation
    -> DONE
