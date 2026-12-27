// test_topic_clues: dara's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
Hello, love. What can I do for you?
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Bye, love!
    #exit_conversation
    -> END
