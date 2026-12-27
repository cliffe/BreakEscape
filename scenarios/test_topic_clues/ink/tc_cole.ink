// test_topic_clues: cole's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
What.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Yeah.
    #exit_conversation
    -> END
