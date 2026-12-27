VAR player_role = ""

=== start ===
# speaker:npc
Morning.
-> hub

=== hub ===
# speaker:npc
{Anything you want to ask?|Anything else?}
+ [Do you know what I do?]
    { player_role:
    - "examiner": You're the examiner. Mind where you put your powder.
    - "technician": You're the technician. The store room socket is live.
    - "con_artist": You're the con artist. I'll be watching my pockets.
    - else: I've not been told.
    }
    -> hub
+ [See you later.] #exit_conversation
    # speaker:npc
    Right you are.
    -> hub
