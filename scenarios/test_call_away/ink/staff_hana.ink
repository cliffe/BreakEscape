// Test fixture: Hana. The second choice adds 1 to a counter, which sends Hana away. Repeatable.
VAR chat_hana_count = 0

=== start ===
Just working. I don't eat cake, by the way.
-> hub

=== hub ===
+ [I'll let you get on.] #exit_conversation
    Cheers.
    -> hub
+ [Could you check the server room?]
    ~ chat_hana_count = chat_hana_count + 1
    I'll see if I can get away. #exit_conversation
    -> hub
