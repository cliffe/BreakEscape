// Fixture D, "Night train" (deduction plan §9.4, §7.1): Kwame Mensah, a passenger in carriage 5.
// A suspect. Two topics: small talk and one more. No topic of any passenger grants a clue: the second
// topic's Narrator line points at something the player can look at (KD-R2-2 mechanics parity). Tone
// parity: one warm line (start), one guarded line (small talk, its own shape), one warm detail (topic 2).
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).
VAR se_intel_d_mensah_carry_1 = false

=== start ===
Kwame Mensah: Evening. Sit, if you like. I was hoping for a quiet carriage, but company's fine too.
-> hub.menu

=== hub ===
Kwame Mensah: Back again? It's still quiet in here.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
+ {not se_intel_d_mensah_carry_1} [Expecting rain at the coast?] -> ask_umbrella
+ [Sorry to bother you.] -> leave

=== small_talk ===
Kwame Mensah: Long enough. There's family at the other end, and that's all I'll say.
-> hub.menu

=== ask_umbrella ===
Narrator: He nods at the folded umbrella leaning by seat 5A.
Kwame Mensah: Always. My mother lives by the sea, and it has never once been dry there.
-> hub.menu

=== leave ===
Kwame Mensah: Goodnight. Safe travels. #exit_conversation
-> hub.menu
