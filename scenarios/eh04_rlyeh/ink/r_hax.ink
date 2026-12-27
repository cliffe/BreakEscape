// Agent HaX: skeleton stub. Opening lines and hints are written later (C4).

=== start ===
Agent HaX: I'm here. What do you need?
-> hub

=== opening_call ===
Agent HaX: Your ship has stopped off that island. Some of the crew answer to it. Talk to the captain first.
Agent HaX: I'm on the satellite link. Call me if you're stuck.
-> hub

=== hub ===
+ [What should I do first?]
    Agent HaX: Start with the captain. Her cabin is off the bridge.
    -> hub
+ [I'll call back.]
    #exit_conversation
    Agent HaX: Speak soon.
    -> hub
