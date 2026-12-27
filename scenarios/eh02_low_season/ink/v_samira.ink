// Stub. A4 writes the real dialogue.
VAR pq_v_samira_taken = false
=== start ===
Evening. Not much to do here out of season, is there?
+ {not pq_v_samira_taken} [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    ~ pq_v_samira_taken = true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
