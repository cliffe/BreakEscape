VAR eli_hold = false

=== start ===
# speaker:npc
Eli here. I check my mail on my phone.
-> hub

=== chat ===
~ eli_hold = false
# speaker:npc
Got a minute? Let me tell you about my weekend.
# speaker:npc
We drove to the coast and the car broke down half way.
# speaker:npc
Three hours by the road with one packet of biscuits.
-> hub

=== hub ===
+ {not eli_hold} [Stop me for a chat after my next email to you.]
    ~ eli_hold = true
    # speaker:npc
    Will do. Send it, close your mail, and I'll grab you.
    -> hub
+ [Tell me more.]
    # speaker:npc
    The man from the garage turned up on a bicycle. I'm not joking.
    -> hub
+ [I'd better get on.] #exit_conversation
    # speaker:npc
    Right you are.
    -> hub
