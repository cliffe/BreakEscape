// test_chat_close, person NPC usher (chat-close cluster, line 86): an exit step with no spoken line.
// "Never mind" goes to a knot that is only the exit tag: the chat must close at once, with no empty
// chat held for a second.
=== start ===
Usher: Can I help you?
+ [Never mind.]
    -> leave
+ [What is this place?]
    Usher: Just a hall. Nothing to see.
    -> start

=== leave ===
#exit_conversation
-> DONE
