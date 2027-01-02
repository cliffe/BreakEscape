// Test fixture: Colin. The second choice adds 1 to a counter, which sends Colin away. Repeatable.
VAR chat_colin_count = 0

=== start ===
Just working.
-> hub

=== hub ===
+ [I'll let you get on.] #exit_conversation
    Cheers.
    -> hub
+ [Could you check the server room?]
    ~ chat_colin_count = chat_colin_count + 1
    Let me see. #exit_conversation
    -> hub
