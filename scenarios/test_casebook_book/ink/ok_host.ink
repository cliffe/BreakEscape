// test_casebook_book: the opening chat (timedConversation at game_loaded, skipIfGlobal ok_opening_done).
// The tags go on their own line after the last spoken one: on that line itself the chat closes without showing it.
// They set the done flag and close the chat; the host's conversation_closed mapping then
// opens the casebook with its key showing (openKey). Later chats go to `after`, which gives one clue told by a person (the book keeps it as hearsay).
VAR ok_opening_done = false
VAR se_intel_ok_sethi_has = false

=== start ===
{ ok_opening_done:
    -> after
}
Morning. The overnight desk audit came back with two names on it.
Your casebook has the key for this case: what to look for, and what each tile means.
Have a look at it now, then go and ask around.
# set_global:ok_opening_done:true # exit_conversation
-> END

=== after ===
Your casebook has the key whenever you need it.
-> after_topics

= after_topics
+ [Who signed out the store-room key?] -> after_key
+ [That's all.] -> after_leave

= after_key
I watched Ravi Sethi sign out the store-room key last night. #grant_fact:ok_sethi_has
-> after_topics

= after_leave
Right you are. #exit_conversation
-> after_topics
