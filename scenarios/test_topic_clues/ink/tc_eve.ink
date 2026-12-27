// test_topic_clues: Eve's hub, a plain hub.

=== start ===
Oh. It's you.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Do try to contain yourself.
    #exit_conversation
    -> END
