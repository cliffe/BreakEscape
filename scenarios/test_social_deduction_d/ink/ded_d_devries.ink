// Fixture D, "Night train" (deduction plan §9.4, §7.1): Lucas de Vries, a passenger in carriage 3.
// A suspect. Two topics: small talk and one more. Nothing the suspect says grants a clue; a clue they
// show is granted on the Narrator line that describes it (truth only). Tone parity: one warm line
// (start), one guarded line (small talk), the same register as the other passengers.
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).

=== start ===
Lucas de Vries: Evening! If you're after the buffet, it shut an hour ago. I've half a sandwich going spare, though.
-> hub.menu

=== hub ===
Lucas de Vries: Back again? The sandwich offer stands.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
* [Do you take this train often?] -> ask_regular
+ [Sorry to bother you.] -> leave

=== small_talk ===
Lucas de Vries: Long enough. Do you always ask strangers where they're going?
-> hub.menu

=== ask_regular ===
Lucas de Vries: Once a month or so. It's cheap, and no one minds if you fall asleep.
Lucas de Vries: I've woken up at the coast twice without meaning to.
-> hub.menu

=== leave ===
Lucas de Vries: Goodnight. Shout if you change your mind about the sandwich. #exit_conversation
-> hub.menu
