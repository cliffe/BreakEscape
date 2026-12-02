// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Checkpoint 2 writes the story. Tone parity (plan §7.1): same register guilty or clear.
VAR deduction_verdict_ded_a_okafor = ""
VAR deduction_outcome_ded_a_okafor = ""
VAR deduction_decidable_ded_a_okafor = false

=== start ===
-> hub

=== hub ===
+ [How are you finding the evening?] -> small_talk
+ {deduction_verdict_ded_a_okafor == ""} [Accuse Okafor. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Dr Ifeoma Okafor: Pleasant enough. The wine is better than the speeches.
-> hub

=== accuse ===
{ not deduction_decidable_ded_a_okafor:
    Narrator: You've still got blanks on Okafor.
}
+ [Name her anyway. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub

=== accuse_go ===
Narrator: You tell Okafor what you've found. #verdict:accuse
-> accused

=== accused ===
{ deduction_outcome_ded_a_okafor == "right_guilty": Dr Ifeoma Okafor: How did you... | Dr Ifeoma Okafor: You're making a mistake. }
Dr Ifeoma Okafor: We're done here. #exit_conversation
-> hub

=== leave ===
Dr Ifeoma Okafor: Enjoy the evening. #exit_conversation
-> hub
