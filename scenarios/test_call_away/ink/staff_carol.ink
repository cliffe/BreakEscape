// Test fixture: Carol. The second choice adds 1 to a counter, which sends Carol away. Repeatable.
VAR chat_carol_count = 0

=== start ===
Just working.
-> hub

=== hub ===
+ [I'll let you get on.] #exit_conversation
    Cheers.
    -> hub
+ [Could you check the server room?]
    ~ chat_carol_count = chat_carol_count + 1
    I'll see if I can get away. #exit_conversation
    -> hub
