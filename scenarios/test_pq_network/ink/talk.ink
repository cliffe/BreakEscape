// Test fixture: a one-knot chat for the personal-quests network floor.
VAR met = false

=== start ===
{ met: -> hub }
~ met = true
Hello. Can I help with anything?
-> hub

=== hub ===
+ [Just passing, thanks.]
    No bother.
    #exit_conversation
    -> hub
