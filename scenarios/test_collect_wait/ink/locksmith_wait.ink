// Test ink for scenarios/test_collect_wait. "well_done" is the knot the collect_two completion opens.

=== start ===
# speaker:npc
Bring me the two notes from the archive and the workshop. I want to see them.
-> hub

=== hub ===
# speaker:npc
Anything else?
+ [What are the notes for?]
    # speaker:npc
    They are the two halves of the safe's combination notice. Nothing more to it.
    -> hub
+ [Thanks, that's all.] #exit_conversation
    # speaker:npc
    Come back when you have both.
    -> hub

=== well_done ===
# speaker:npc
You have both notes. Good. That is the whole job.
-> hub
