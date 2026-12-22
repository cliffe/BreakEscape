// test_ko_calls, timer
=== start ===
I am the timed caller.
+ [Goodbye.]
    Goodbye.
    #exit_conversation
    -> DONE

=== timed_call ===
This is the TIMED conversation.
It fell due 45 seconds after the game loaded.
+ [Understood.]
    That is the end of the TIMED conversation.
    #exit_conversation
    -> DONE
