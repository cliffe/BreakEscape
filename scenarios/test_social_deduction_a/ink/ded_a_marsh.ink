// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Checkpoint 2 writes the story. Tone parity (plan §7.1): same register guilty or clear.
VAR deduction_verdict_ded_a_marsh = ""
VAR deduction_outcome_ded_a_marsh = ""
VAR deduction_decidable_ded_a_marsh = false
VAR se_intel_a_marsh_carry_1 = false
VAR deduction_favour_ded_a_marsh = false
VAR has_marsh_phone = false
VAR marsh_asked = false

=== start ===
-> hub

=== hub ===
+ [How are you finding the evening?] -> small_talk
+ {se_intel_a_marsh_carry_1 and not deduction_favour_ded_a_marsh and not marsh_asked} [Do you need anything?] -> ask_favour
+ {marsh_asked and not deduction_favour_ded_a_marsh and has_marsh_phone} [Give Marsh her phone] -> favour_done
+ {deduction_verdict_ded_a_marsh == ""} [Accuse Marsh. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Imogen Marsh: Pleasant enough. The wine is better than the speeches.
-> hub

=== accuse ===
{ not deduction_decidable_ded_a_marsh:
    Narrator: You've still got blanks on Marsh.
}
+ [Name her anyway. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub

=== accuse_go ===
Narrator: You tell Marsh what you've found. #verdict:accuse
-> accused

=== accused ===
{ deduction_outcome_ded_a_marsh == "right_guilty": Imogen Marsh: How did you... | Imogen Marsh: You're making a mistake. }
Imogen Marsh: We're done here. #exit_conversation
-> hub

=== ask_favour ===
~ marsh_asked = true
Imogen Marsh: My phone is on a hook in the cloakroom and the attendant has gone home. Could you fetch it?
-> hub

=== favour_done ===
Narrator: You hand the phone over. #deduction_favour
Imogen Marsh: Thank you. Here's something for your trouble: the bar staff keep a spare cloakroom ticket under the till.
-> hub

=== leave ===
Imogen Marsh: Enjoy the evening. #exit_conversation
-> hub
