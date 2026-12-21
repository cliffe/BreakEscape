VAR hub_quiet = false
VAR lent_phone = false
=== start ===
# speaker:npc
Hi. Need something?
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ {not lent_phone} [Could I borrow your phone for a bit?]
    #give_item:phone_friendface
    # speaker:npc
    Sure. I'll use my PC instead.
    ~ lent_phone = true
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    Thanks.
    -> hub
