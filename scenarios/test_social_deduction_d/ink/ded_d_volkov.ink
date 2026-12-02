// Fixture D, "Night train" (deduction plan §9.4, §7.1): Dmitri Volkov, a passenger in carriage 4.
// A suspect. Two topics: small talk and one more. No topic of any passenger grants a clue: the second
// topic's Narrator line points at something the player can look at (KD-R2-2 mechanics parity). Tone
// parity: one warm line (start), one guarded line (small talk, its own shape), one warm detail (topic 2).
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
Dmitri Volkov: Long enough to finish a chapter, if I'm left to it.
-> hub.menu

=== ask_charm ===
Narrator: He nods at the small charm tied to the strap of his bag on seat 4B.
Dmitri Volkov: My grandmother's. It's been on every trip I've taken.
-> hub.menu

=== leave ===
Dmitri Volkov: Goodnight. Enjoy the view, what there is of it. #exit_conversation
-> hub.menu
