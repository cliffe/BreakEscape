// Agent HaX: skeleton stub. Opening lines and hints are written later.

=== start ===
Agent HaX: I'm here. What do you need?
-> hub

=== opening_call ===
Agent HaX: Someone aboard is changing the ship's course. Talk to the captain first.
Agent HaX: I'm on the satellite link. Ask me if you're stuck.
-> hub

=== hub ===
+ [What should I do first?]
    Agent HaX: Start with the captain. Her cabin is off the bridge.
    -> hub
+ [I'll call back.]
    #exit_conversation
    Agent HaX: Speak soon.
    -> hub
