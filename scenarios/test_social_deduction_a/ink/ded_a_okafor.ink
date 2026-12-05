// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Dr Ifeoma Okafor, visiting scholar.
// A suspect. Her own words grant nothing (a suspect's word is never a clue). Tone parity: one warm
// line (start), one guarded line (her work), the same shape and register as the other four guests.
// `advice` (KA-R2-3): once her want is on the board, the player has been in the cloakroom
// (`a_in_cloakroom`, the same moment as Venn's `code`, KA-R3-1) and before a verdict on her, she warns
// that the archive keeps a badge log (KA-R4-3, forward-looking). True and useful, it grants and opens nothing, and
// it mirrors Venn's `code`, so "volunteers help" does not track guilt.
// The accusation reaction has both arms in her voice. Resting point: hub.topics, re-entered through
// `hub`, which says a fresh line first (dialoguelint blank-reentry).
VAR deduction_verdict_ded_a_okafor = ""
VAR deduction_outcome_ded_a_okafor = ""
VAR deduction_decidable_ded_a_okafor = false
VAR se_intel_a_okafor_want = false
VAR a_in_cloakroom = false

=== start ===
Dr Ifeoma Okafor: Ah, a new face. Take the chair by the fire. It's the only one nobody has sat in since the Regency.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_okafor != "":
    Dr Ifeoma Okafor: The fire's burning low, and so is my patience. We're finished, you and I.
- else:
    Dr Ifeoma Okafor: Back again? The fire's still going, and so am I.
}
-> topics

= topics
+ {deduction_verdict_ded_a_okafor == ""} [How are you finding the evening?] -> small_talk
+ {se_intel_a_okafor_want and a_in_cloakroom and deduction_verdict_ded_a_okafor == ""} [The bar staff say you're keen on the Codex.] -> advice
+ {deduction_verdict_ded_a_okafor == ""} [What do you make of the Codex?] -> codex
+ {deduction_verdict_ded_a_okafor == ""} [Accuse Okafor. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Dr Ifeoma Okafor: Forty people pretending not to stare at one book. I've been to funerals with less longing in the room.
Dr Ifeoma Okafor: Forgive me if I yawn. I flew in from Lagos this morning, and the jet lag has opinions.
-> hub.topics

=== codex ===
Dr Ifeoma Okafor: Every account of it stops mid-sentence. Scholars find that charming, until they try to finish one.
+ [Have you tried?]
    Dr Ifeoma Okafor: Once. My pen ran dry on the same word three times. I bought a new pen and wrote about something else.
    -> hub.topics
+ [I'll take your word for it.]
    Dr Ifeoma Okafor: Wise. Most of the Society would rather read about it than read it.
    -> hub.topics

=== advice ===
Dr Ifeoma Okafor: Who isn't? I asked to see the archive and was told no. Apparently the badge log in there records every pass, guests included.
Dr Ifeoma Okafor: Which rather spoils the romance of a locked room. Honestly, the security here is a scandal.
-> hub.topics

=== accuse ===
{ not deduction_decidable_ded_a_okafor:
    Narrator: You've still got blanks on Okafor. Name her anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Not yet.] -> hub.topics
+ [Name her. This can't be undone.] -> accuse_go

=== accuse_go ===
Narrator: You tell Okafor what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_okafor == "right_guilty":
    Dr Ifeoma Okafor: Well. You did the reading. I'd give you full marks, if anyone still let me mark things.
- deduction_outcome_ded_a_okafor == "wrong_guilty":
    Dr Ifeoma Okafor: I flew six thousand miles to see one book, and I'll fly home a scandal. You've got it wrong.
}
Dr Ifeoma Okafor: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Dr Ifeoma Okafor: Enjoy the evening. Mind the stairs; they've claimed better scholars than us. #exit_conversation
-> hub.topics
