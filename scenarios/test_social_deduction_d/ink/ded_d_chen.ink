// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
VAR se_intel_d_chen_carry_2 = false

=== start ===
Mei Chen: Hello.
-> hub

=== hub ===
+ {not se_intel_d_chen_carry_2} [What are you reading?] -> ask_reading
+ [Sorry to bother you.] -> leave

=== ask_reading ===
Narrator: She holds up the notebook. #grant_fact:d_chen_carry_2
Mei Chen: My own notes. Nothing exciting.
-> hub

=== leave ===
Mei Chen: Goodnight. #exit_conversation
-> hub
