// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Dr Ifeoma Okafor, visiting scholar.
// A suspect. Her own words grant nothing (a suspect's word is never a clue). Tone parity: one warm
// line (start), one guarded line (her work), the same shape and register as the other four guests.
// The accusation reaction has both arms in her voice. Resting point: hub.topics, re-entered through
// `hub`, which says a fresh line first (dialoguelint blank-reentry).
VAR deduction_verdict_ded_a_okafor = ""
VAR deduction_outcome_ded_a_okafor = ""
VAR deduction_decidable_ded_a_okafor = false

=== start ===
Dr Ifeoma Okafor: Ah, a new face. Take the chair by the fire. It's the only one nobody has sat in since the Regency.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_okafor != "":
    Dr Ifeoma Okafor: I think we've said all we're going to say tonight.
- else:
    Dr Ifeoma Okafor: Back again? The fire's still going, and so am I.
}
-> topics

= topics
+ {deduction_verdict_ded_a_okafor == ""} [How are you finding the evening?] -> small_talk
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

=== accuse ===
{ not deduction_decidable_ded_a_okafor:
    Narrator: You've still got blanks on Okafor. Name her anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Name her. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub.topics

=== accuse_go ===
Narrator: You tell Okafor what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_okafor == "right_guilty":
    Dr Ifeoma Okafor: Well. You did the reading. I'd give you full marks, if anyone still let me mark things.
- deduction_outcome_ded_a_okafor == "wrong_guilty":
    Dr Ifeoma Okafor: Thirty years of scholarship, and this is the footnote they'll remember me by. You've got it wrong.
}
Dr Ifeoma Okafor: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Dr Ifeoma Okafor: Enjoy the evening. Mind the stairs; they've claimed better scholars than us. #exit_conversation
-> hub.topics
