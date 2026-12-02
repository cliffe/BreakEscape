// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
VAR se_intel_d_mensah_carry_1 = false

=== start ===
Kwame Mensah: Hello.
-> hub

=== hub ===
+ {not se_intel_d_mensah_carry_1} [Expecting rain at the coast?] -> ask_umbrella
+ [Sorry to bother you.] -> leave

=== ask_umbrella ===
Narrator: He leans the folded umbrella on the seat. #grant_fact:d_mensah_carry_1
Kwame Mensah: Always, at the coast.
-> hub

=== leave ===
Kwame Mensah: Goodnight. #exit_conversation
-> hub
