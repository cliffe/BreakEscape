// test_topic_clues: bram's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
Evening. I think I can spare a minute.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Goodbye, then, I think.
    #exit_conversation
    -> END
