// test_timed_text_hold: the Guard. A plain chat with no lock-down choices (those are Dana's).
=== start ===
Guard: Keep it quiet in here.
-> hub

=== hub ===
+ [Ask about the east corridor.]
    Guard: Nothing to see there.
    -> hub
+ [That's all.]
    Guard: Move along.
    #exit_conversation
    -> DONE
