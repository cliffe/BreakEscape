// Placeholder clear-out chat for scenarios/test_ns_move (m08 PX lift plan, C1 "The clear-out").
// Choice A sets clearout_outcome = "stopped", choice B sets "let". Closing without a choice leaves it "".

VAR clearout_outcome = "" // Synced scenario global

=== start ===
Nightshade has the holdall down from the top shelf and is moving papers into his coat.
# speaker:npc
Agent. Personal things. I'll be a minute.
-> choices

=== choices ===
+ [Put it back, 0x47. (He'll know he's caught.)]
    ~ clearout_outcome = "stopped"
    # speaker:npc
    As you like.
    He puts the papers back, zips the holdall and shuts the locker.
    -> END
+ [Say nothing. Let him finish. (The bag goes with him.)]
    ~ clearout_outcome = "let"
    He empties the holdall into his coat and walks past you with a nod.
    -> END
