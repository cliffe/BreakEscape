// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Checkpoint 2 writes the story. Tone parity (plan §7.1): same register guilty or clear.
VAR deduction_verdict_ded_a_delacroix = ""
VAR deduction_outcome_ded_a_delacroix = ""
VAR deduction_decidable_ded_a_delacroix = false

=== start ===
-> hub

=== hub ===
+ [How are you finding the evening?] -> small_talk
+ {deduction_verdict_ded_a_delacroix == ""} [Accuse Delacroix. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Luc Delacroix: Pleasant enough. The wine is better than the speeches.
-> hub

=== accuse ===
{ not deduction_decidable_ded_a_delacroix:
    Narrator: You've still got blanks on Delacroix.
}
+ [Name him anyway. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub

=== accuse_go ===
Narrator: You tell Delacroix what you've found. #verdict:accuse
-> accused

=== accused ===
{ deduction_outcome_ded_a_delacroix == "right_guilty": Luc Delacroix: How did you... | Luc Delacroix: You're making a mistake. }
Luc Delacroix: We're done here. #exit_conversation
-> hub

=== leave ===
Luc Delacroix: Enjoy the evening. #exit_conversation
-> hub
