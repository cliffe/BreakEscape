// Fixture D, "Night train" (deduction plan §9.4, §7.1): Lucas de Vries, a passenger in carriage 3.
// A suspect. Two topics: small talk and one more. No topic of any passenger grants a clue: the second
// topic's Narrator line points at something the player can look at (KD-R2-2 mechanics parity). Tone
// parity: one warm line (start), one guarded line (small talk, its own shape), one warm detail (topic 2).
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).
VAR se_intel_d_devries_want = false

=== start ===
Lucas de Vries: Evening! The buffet shut an hour ago, but I've half a sandwich going spare.
-> hub.menu

=== hub ===
Lucas de Vries: Back again? The sandwich offer stands.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
+ {not se_intel_d_devries_want} [Is that your newspaper?] -> ask_paper
+ [Sorry to bother you.] -> leave

=== small_talk ===
Lucas de Vries: Long enough. I'm off the clock tonight, so no shop talk.
-> hub.menu

=== ask_paper ===
Narrator: He nods at the newspaper folded on the table.
Lucas de Vries: Help yourself. I've done the crossword, badly. My daughter would have finished it by now.
-> hub.menu

=== leave ===
Lucas de Vries: Goodnight. Shout if you change your mind about the sandwich. #exit_conversation
-> hub.menu
