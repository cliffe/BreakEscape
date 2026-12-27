// Eldritch Hacker lodge, "Members' Night" (LODGE_REDRESS_PLAN section 2.2, T0). The net-mender on the quay: optional flavour for
// the harbour act. No fact, no clue: a greeting, then two topics, the tide and the old chapel. The door is told by the porch
// notice and the handler's brief, so he leaves it alone (dialogue review R1 A2).
// Nothing here is the only route to anything; the quay cannot be re-entered once the player is inside.
// Resting point: hub.topics. The hub line prints only when the player comes back to him (R1 A1).
VAR netmender_met = false

=== start ===
{ netmender_met: -> hub }
~ netmender_met = true
Net-mender: Evening. You'll be for the chapel. Members' Night, isn't it. Sea's gone flat, and there's fog sitting on the water. Don't like it quiet.
-> hub.topics

=== hub ===
Net-mender: Still here? Nets don't mend themselves.
-> topics

= topics
* [What's the tide doing? #kind:ask] -> tide
* [Tell me about the chapel. #kind:ask] -> chapel
+ [I'll let you work. #kind:leave] -> leave

=== tide ===
Net-mender: Higher than the tables say, and making early all week. Old folk here say it comes up to be fed. I just mend the nets.
-> hub.topics

=== chapel ===
Net-mender: Seamen's chapel, once. Drowned crews are in the yard, and the sea wall has a hole under it that never quite stays dry. They call it the culvert.
Net-mender: That Athenaeum took it over. Professors and collectors. Quiet lot. Pay in cash.
-> hub.topics

=== leave ===
Net-mender: Mind the kerb. It's a long way down in the dark. #exit_conversation
-> hub.topics

// Opening step 5: the narrator's one line after the first handler call, opened by the net-mender's last event
// mapping (waitUntilIdle). He only hosts it: Narrator[none] shows no portrait, and his next talk starts as before.
=== narrator_entropy ===
Narrator[none]: Little did I know that ENTROPY had almost nothing to do with the horrors we were about to uncover. #exit_conversation
-> END
