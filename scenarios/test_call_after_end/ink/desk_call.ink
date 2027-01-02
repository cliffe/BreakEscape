// test_call_after_end: the call that rings the player while HaX's phone is still open.
=== hub ===
+ [Is the line working?]
    It is.
    -> hub

=== desk_ring ===
Test Desk. Your line is working. #complete_task:call_in
+ [Thanks.]
    Goodbye.
    #exit_conversation
    -> hub
