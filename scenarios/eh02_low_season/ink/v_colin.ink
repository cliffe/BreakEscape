// Stub. A4 writes the real dialogue.
VAR pq_v_colin_taken = false
=== start ===
Evening. Weather is turning.
+ {not pq_v_colin_taken} [Anything I can help with?]
    // Quest offer stub: A4 writes it.
    Maybe later.
    ~ pq_v_colin_taken = true
    -> start
+ [Goodbye.]
    Right you are.
    #exit_conversation
    -> start
