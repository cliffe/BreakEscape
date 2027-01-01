// Aroha swaps a lock pick set for a small favour: pass a message to Mateusz.
// Being rude closes the offer for good (tm_aroha_refused). Test only.
VAR tm_message_passed = false
VAR tm_aroha_refused = false
VAR pick_given = false

=== start ===
Hello. You look like you're after something.
-> hub

=== hub ===
+ {not pick_given and not tm_aroha_refused} [Could I borrow a lock pick?]
    {tm_message_passed:
        ~ pick_given = true
        #give_item:lockpick:tm_pick
        You told Mateusz? Lovely. Here you go.
    - else:
        Do me a favour first. Tell Mateusz the tea's gone cold.
    }
    -> hub
+ {not pick_given and not tm_aroha_refused} [Fetch your own tea.]
    ~ tm_aroha_refused = true
    Charming. No pick for you, then.
    -> hub
+ [See you later.]
    See you.
    #exit_conversation
    -> hub
