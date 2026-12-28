// test_topic_clues: Bram by phone. Asking works as in person (topicClues.contacts). Knocked out, he doesn't pick up.
VAR bram_ko = false

=== start ===
{bram_ko: -> no_answer}
Hello? Bram here. I've got a minute.
-> hub

=== hub ===
{bram_ko: -> no_answer}
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Right. Bye, then.
    #exit_conversation
    -> END

=== no_answer ===
There's no answer.
+ [Hang up #kind:leave]
    #exit_conversation
    -> END
