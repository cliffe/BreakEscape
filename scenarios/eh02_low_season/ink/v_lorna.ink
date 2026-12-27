// Stub. A4 writes the real dialogue.
=== start ===
Welcome. You are in room 12.
+ [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    #set_global:pq_v_lorna_taken:true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
