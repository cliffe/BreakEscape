// Test: Gwen Pryce's portrait, lip sync and blink, on three short voiced lines.
=== start ===
# speaker:npc
Good evening. Coats go on the left, and the kettle is on.
-> hub

=== hub ===
+ [What do you look after here?]
    # speaker:npc
    Every room in the building. I have a key for each of them, and I count them twice a night.
    -> hub
+ [Is it always this quiet?]
    # speaker:npc
    Only before dinner. You should hear the place once the food is served.
    -> hub
+ [Bye.] #exit_conversation
    # speaker:npc
    Mind the step.
    -> hub
