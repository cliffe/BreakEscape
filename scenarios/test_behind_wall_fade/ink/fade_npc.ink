=== start ===
# speaker:npc
Reception. Nothing to see here.
-> hub

=== hub ===
+ [Anything on the desk?]
    # speaker:npc
    Just a note. I'll be back in five.
    -> hub
+ [Leave] #exit_conversation
    -> END
