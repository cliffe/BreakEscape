// Shared test ink for scenarios/test_npc_walk_in_out: every walker uses it.
// "arrival" is the knot the case (f) mapping opens when the inspector reaches his spot.

=== start ===
# speaker:npc
Just passing through. Carry on.
-> hub

=== hub ===
+ [Where have you come from?]
    # speaker:npc
    Next door. I walked, same as anyone.
    -> hub
+ [Thanks, that's all.] #exit_conversation
    # speaker:npc
    Right you are.
    -> hub

=== arrival ===
# speaker:npc
Ah, you found the inspection notice. I came straight over to talk you through it.
-> hub

// m05 E1: the hidden talker. The chat opens while he is hidden outside, with no close button.
=== hidden_talk ===
# speaker:npc
You came in. Good. I'm standing out of sight, and you can still hear me.
-> hidden_hub

=== hidden_hub ===
+ [Let him go.]
    # speaker:npc
    Then I'll go quietly. #set_global:talker_chose:true #exit_conversation
    -> hidden_hub
+ [Fight him.]
    # speaker:npc
    Then come and get me. #hostile:test_hidden_talker #exit_conversation
    -> hidden_hub
