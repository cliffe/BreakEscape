// Stub. A4 writes the real dialogue.
VAR pq_v_lorna_taken = false
=== start ===
Welcome. You are in room 12.
+ {not pq_v_lorna_taken} [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    ~ pq_v_lorna_taken = true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
