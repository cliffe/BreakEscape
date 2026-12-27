// Stub. A4 writes the real dialogue.
VAR pq_v_grace_taken = false
=== start ===
Hello. The kettle in here works, if you want one.
+ {not pq_v_grace_taken} [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    ~ pq_v_grace_taken = true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
