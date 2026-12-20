// Test NPC for the person-chat reopen fix: closing the chat with X and reopening must not
// re-run the knot-top write (+10 reopen_counter, once per real visit).
VAR reopen_counter = 0
VAR reopen_gate = false

=== start ===
# speaker:npc
Morning. Take a seat.
-> talk_top

=== talk_top ===
~ reopen_counter += 10
# influence_increased
# speaker:npc
You came back to the desk. That counts for something.
-> hub

=== hub ===
# speaker:npc
What do you need?
+ [Ask about the desk token.]
    # speaker:npc
    It is on the filing cabinet. Pick it up and come back.
    -> hub
+ {reopen_gate} [Hand over the desk token.]
    # speaker:npc
    That is the one. Thank you.
    -> hub
+ [Leave.] #exit_conversation
    # speaker:npc
    See you around.
    -> hub
