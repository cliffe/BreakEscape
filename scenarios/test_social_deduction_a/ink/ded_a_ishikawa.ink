// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Checkpoint 2 writes the story. Tone parity (plan §7.1): same register guilty or clear.
VAR deduction_verdict_ded_a_ishikawa = ""
VAR deduction_outcome_ded_a_ishikawa = ""
VAR deduction_decidable_ded_a_ishikawa = false

=== start ===
-> hub

=== hub ===
+ [How are you finding the evening?] -> small_talk
+ {deduction_verdict_ded_a_ishikawa == ""} [Accuse Ishikawa. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Yuki Ishikawa: Pleasant enough. The wine is better than the speeches.
-> hub

=== accuse ===
{ not deduction_decidable_ded_a_ishikawa:
    Narrator: You've still got blanks on Ishikawa.
}
+ [Name her anyway. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub

=== accuse_go ===
Narrator: You tell Ishikawa what you've found. #verdict:accuse
-> accused

=== accused ===
{ deduction_outcome_ded_a_ishikawa == "right_guilty": Yuki Ishikawa: How did you... | Yuki Ishikawa: You're making a mistake. }
Yuki Ishikawa: We're done here. #exit_conversation
-> hub

=== leave ===
Yuki Ishikawa: Enjoy the evening. #exit_conversation
-> hub
