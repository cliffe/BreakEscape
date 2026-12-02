// Fixture D, "Night train" (deduction plan §9.4, §7.1): Kwame Mensah, a passenger in carriage 5.
// A suspect. Two topics: small talk and one more. Nothing the suspect says grants a clue; a clue they
// show is granted on the Narrator line that describes it (truth only). Tone parity: one warm line
// (start), one guarded line (small talk), the same register as the other passengers.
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
Kwame Mensah: Long enough. I don't talk about work on trains, sorry. Ask me about anything else.
-> hub.menu

=== ask_umbrella ===
Narrator: He leans a folded umbrella against the seat. #grant_fact:d_mensah_carry_1
Kwame Mensah: Always. My mother lives by the sea, and it has never once been dry there.
-> hub.menu

=== leave ===
Kwame Mensah: Goodnight. Safe travels. #exit_conversation
-> hub.menu
