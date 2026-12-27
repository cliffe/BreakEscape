// Stub. A4 writes the real dialogue.
VAR pq_v_rhys_taken = false
=== start ===
Hiya. You just checked in?
+ {not pq_v_rhys_taken} [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    ~ pq_v_rhys_taken = true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
