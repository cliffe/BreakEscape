VAR gave_memo = false
VAR hub_quiet = false

=== start ===
# speaker:npc
Ruth, records. I have a sealed memo for you.
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not gave_memo} [Could I have the memo?]
    ~ gave_memo = true
    #give_item:notes:ruth_memo
    # speaker:npc
    Here it is.
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    See you.
    -> hub
