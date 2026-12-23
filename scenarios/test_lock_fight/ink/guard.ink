// Locks-in-a-fight demo (test_lock_fight): the floor guard stays calm until the player picks a fight.
=== start ===
# speaker:npc
Floor Guard: You're trying locks on my floor?
+ [Start a fight.]
    # speaker:npc
    # hostile:lf_guard
    Floor Guard: Right. Come here.
    #exit_conversation
    -> DONE
+ [Not yet.]
    # speaker:npc
    Floor Guard: Keep it that way.
    #exit_conversation
    -> start
