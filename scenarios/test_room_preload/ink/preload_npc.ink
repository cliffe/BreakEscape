// Test: room preload. One tiny conversation for the corridor NPC, used as the held opener.
=== start ===
# speaker:npc
Morning. Nothing to report.
-> hub

=== ping_heard ===
# speaker:npc
Someone set the ping off. I heard it from here.
-> hub

=== kim_timed ===
# speaker:npc
Oh, you found the kitchen. Kettle's on.
-> hub

=== hub ===
# speaker:npc
Anything else?
+ [Carry on.] #exit_conversation
    # speaker:npc
    Will do.
-> hub
