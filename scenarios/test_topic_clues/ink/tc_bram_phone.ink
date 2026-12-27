// test_topic_clues: Bram by phone. Asking works as in person (topicClues.contacts).

=== start ===
Hello? Bram here. I think I've got a minute.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Right. Bye, then.
    #exit_conversation
    -> END
