// test_topic_clues: dara's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.
// Earning her trust (#grant_fact:dara_trusts_you, one of her openers) lets the player ask her before holding any clue of hers.

=== start ===
Hello, love. What can I do for you?
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
* [You look worn out. Long night? #kind:help] -> trust
+ [Goodbye #kind:leave]
    Bye, love!
    #exit_conversation
    -> END

=== trust ===
Everyone in this place wants something from me, and nobody asks how I am.
You did. Go on, then, ask me what you need to. #grant_fact:dara_trusts_you
-> hub
