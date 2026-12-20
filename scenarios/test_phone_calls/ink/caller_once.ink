// test_phone_calls, contact caller_once
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Once here.
+ [Anything new?]
    Nothing yet. Ring me when it matters.
    -> start

=== once_call ===
// lint: call-knot
This is the once-only call. It rings first.
+ [Goodbye.]
    Goodbye.
    #exit_conversation
    -> DONE

=== later_call ===
// lint: call-knot
This is the second call. It waited its turn.
+ [Goodbye.]
    Goodbye.
    #exit_conversation
    -> DONE
