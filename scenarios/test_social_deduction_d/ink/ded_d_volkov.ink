// Fixture D, "Night train" (deduction plan §9.4, §7.1): Dmitri Volkov, a passenger in carriage 4.
// A suspect. Two topics: small talk and one more. Nothing the suspect says grants a clue; a clue they
// show is granted on the Narrator line that describes it (truth only). Tone parity: one warm line
// (start), one guarded line (small talk), the same register as the other passengers.
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).
VAR se_intel_d_volkov_carry_2 = false

=== start ===
Dmitri Volkov: Good evening. Take the window seat if you like. I've seen this coast a hundred times.
-> hub.menu

=== hub ===
Dmitri Volkov: Back again? The window seat's still free.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
+ {not se_intel_d_volkov_carry_2} [What's that charm?] -> ask_charm
+ [Sorry to bother you.] -> leave

=== small_talk ===
Dmitri Volkov: Long enough to finish a chapter. I'd rather keep my head in the book, if you don't mind.
-> hub.menu

=== ask_charm ===
Narrator: He turns a small ward charm over in his hand. #grant_fact:d_volkov_carry_2
Dmitri Volkov: My grandmother's. I'm not superstitious, but I'd not travel without it.
-> hub.menu

=== leave ===
Dmitri Volkov: Goodnight. Enjoy the view, what there is of it. #exit_conversation
-> hub.menu
