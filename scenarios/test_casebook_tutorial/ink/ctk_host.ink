// test_casebook_tutorial: the opening chat (timedConversation at game_loaded, skipIfGlobal ctk_opening_done).
// The tags go on their own line after the last spoken one: on that line itself the chat closes without showing it.
// They set the done flag and close the chat; the host's conversation_closed mapping then opens the
// casebook with its key showing (openKey), which counts as the tutorial's first two casebook steps.
VAR ctk_opening_done = false

=== start ===
{ ctk_opening_done:
    -> after
}
Morning. Someone emptied the store room overnight, and two names came up.
Your casebook has a row for each of them, and the key for what gives a cultist away.
Have a look, then use your laptop to check them out.
# set_global:ctk_opening_done:true # exit_conversation
-> END

=== after ===
Your laptop's OSINT is the quickest way to check them out.
-> END
