VAR gave_rota = false
VAR gave_again = false
VAR hub_quiet = false

=== start ===
# speaker:npc
Nadia, front desk. I keep the rota.
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not gave_rota} [Could I have the rota?]
    ~ gave_rota = true
    # speaker:npc
    #give_item:notes:rota_first_copy
    Here you go. You're on the early shift.
    -> hub
+ {gave_rota and not gave_again} [Has the rota changed? I'd like another copy.]
    ~ gave_again = true
    # speaker:npc
    #set_global:rota_changed:true
    It has. Everyone's moved to the late shift.
    # speaker:npc
    #give_item:notes:rota_second_copy
    Here's your other copy.
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    See you.
    -> hub
