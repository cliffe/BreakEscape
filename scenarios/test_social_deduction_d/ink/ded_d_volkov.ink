// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
VAR se_intel_d_volkov_carry_2 = false

=== start ===
Dmitri Volkov: Hello.
-> hub

=== hub ===
+ {not se_intel_d_volkov_carry_2} [What's that charm?] -> ask_charm
+ [Sorry to bother you.] -> leave

=== ask_charm ===
Narrator: He turns the charm over in his hand. #grant_fact:d_volkov_carry_2
Dmitri Volkov: For luck. Old habit.
-> hub

=== leave ===
Dmitri Volkov: Goodnight. #exit_conversation
-> hub
