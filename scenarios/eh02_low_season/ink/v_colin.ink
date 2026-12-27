// Stub. A4 writes the real dialogue.
=== start ===
Evening. Weather is turning.
+ [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    #set_global:pq_v_colin_taken:true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
