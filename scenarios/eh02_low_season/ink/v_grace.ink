// Stub. A4 writes the real dialogue.
=== start ===
Hello. The kettle in here works, if you want one.
+ [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    #set_global:pq_v_grace_taken:true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
