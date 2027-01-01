=== start ===
# speaker:npc
Rook Danby, night desk. Hands off the machines.
+ {false} [Close the case.] #verdict_close
    -> start
+ [Not yet.] #exit_conversation
    # speaker:npc
    Suit yourself.
    -> start
+ [I'll be going.] #exit_conversation
    # speaker:npc
    Do that.
    -> start
