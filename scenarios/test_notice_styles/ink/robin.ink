VAR gave_note = false
VAR quiet = false

=== start ===
# speaker:npc
I've got a note here, if you want it.
~ quiet = true
-> hub

=== hub ===
{ quiet:
    ~ quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not gave_note} [Can I have that note?]
    ~ gave_note = true
    # speaker:npc
    Here you go.
    # give_item:notes5:robin_note
    -> hub
+ [Goodbye.]
    # exit_conversation
    ~ quiet = true
    # speaker:npc
    See you.
    -> hub
