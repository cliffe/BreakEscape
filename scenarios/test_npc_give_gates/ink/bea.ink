VAR gave_case = false
VAR hub_quiet = false

=== start ===
# speaker:npc
Bea, front desk. The visitor slip is on the desk if you need to sign in.
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not gave_case} [Could I have the courier briefcase?]
    ~ gave_case = true
    # speaker:npc
    Here it is.
    #give_item:briefcase:courier_case
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    See you.
    -> hub
