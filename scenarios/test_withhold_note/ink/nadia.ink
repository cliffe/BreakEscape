VAR gave_note = false
VAR hub_quiet = false

=== start ===
# speaker:npc
Nadia, front desk. I wrote you a note.
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not gave_note} [Could I have the note?]
    ~ gave_note = true
    # speaker:npc
    #give_item:notes:nadia_code_note
    Here you go.
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    See you.
    -> hub
