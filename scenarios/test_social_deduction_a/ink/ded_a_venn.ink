// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Checkpoint 2 writes the story. Tone parity (plan §7.1): same register guilty or clear.
VAR deduction_verdict_ded_a_venn = ""
VAR deduction_outcome_ded_a_venn = ""
VAR deduction_decidable_ded_a_venn = false
VAR se_intel_a_venn_carry_1 = false
VAR ded_a_ally_lost = false

=== start ===
-> hub

=== hub ===
+ [How are you finding the evening?] -> small_talk
+ {se_intel_a_venn_carry_1 and not ded_a_ally_lost} [I saw your coat in the cloakroom.] -> code
+ [What are the lodge's lectures like?] -> lectures
+ {deduction_verdict_ded_a_venn == ""} [Accuse Venn. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Helen Venn: Pleasant enough. The wine is better than the speeches.
-> hub

=== accuse ===
{ not deduction_decidable_ded_a_venn:
    Narrator: You've still got blanks on Venn.
}
+ [Name her anyway. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub

=== accuse_go ===
Narrator: You tell Venn what you've found. #verdict:accuse
-> accused

=== accused ===
{ deduction_outcome_ded_a_venn == "right_guilty": Helen Venn: How did you... | Helen Venn: You're making a mistake. }
Helen Venn: We're done here. #exit_conversation
-> hub

=== code ===
Helen Venn: You've been through my coat? Fine. The archive code is 2291.
-> hub

=== lectures ===
// Flavour only: no clue fact.
Helen Venn: Long, and the slides are worse. I come for the library.
-> hub

=== leave ===
Helen Venn: Enjoy the evening. #exit_conversation
-> hub
