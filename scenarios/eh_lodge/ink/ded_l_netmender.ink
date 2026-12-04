// Eldritch Hacker lodge, "Members' Night" (LODGE_REDRESS_PLAN section 2.2, T0). The net-mender on the quay: optional flavour for
// the harbour act. No fact, no clue, no topics: the sea, the old chapel, and one fair warning about the door (it closes behind you).
// Nothing here is the only route to anything; the quay cannot be re-entered once the player is inside.
VAR netmender_met = false

=== start ===
{ netmender_met: -> hub }
~ netmender_met = true
Net-mender: Evening. You'll be for the chapel. Members' Night, the board says.
Net-mender: Tide's making early tonight. It's been making early all week.
-> hub

=== hub ===
Net-mender: Anything else? Nets don't mend themselves.
+ [What's the tide doing?] -> tide
+ [Tell me about the chapel.] -> chapel
+ [How do I get in?] -> door
+ [I'll let you work.] -> leave

=== tide ===
Net-mender: Higher than the tables say. Old folk here say it comes up to be fed. I just mend the nets.
-> hub

=== chapel ===
Net-mender: Seamen's chapel, once. Drowned crews are in the yard, and the sea wall has a hole under it that never quite stays dry. They call it the culvert.
Net-mender: Society took it over. Quiet lot. Pay in cash.
-> hub

=== door ===
Net-mender: Up the steps to the big door, and in. Mind it, though: it closes behind folk and won't open outward. Say what you need to say first.
-> hub

=== leave ===
Net-mender: Mind the kerb. It's a long way down in the dark. #exit_conversation
-> hub
