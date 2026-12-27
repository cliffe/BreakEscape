// Stub. A4 writes the real dialogue.
=== start ===
Hiya. You just checked in?
+ [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    #set_global:pq_v_rhys_taken:true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
