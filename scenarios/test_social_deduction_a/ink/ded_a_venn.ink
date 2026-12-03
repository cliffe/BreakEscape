// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Helen Venn, independent researcher.
// A suspect. Her own words grant nothing. Two extra topics, both from §9.2: `code` (gated on `a_in_cloakroom`, the
// same event as Okafor's `advice` (KA-R4-2), and `not ded_a_ally_lost`; it gives the archive code and sets nothing) and `lectures` (flavour,
// no fact). Tone parity: one warm line (start), one guarded line (small talk), the same shape and
// register as the other four guests. Accusing her loses her help whatever her truth (lose_ally), so
// reading `ded_a_ally_lost` names nobody. Resting point: hub.topics, re-entered through `hub`.
VAR deduction_verdict_ded_a_venn = ""
VAR deduction_outcome_ded_a_venn = ""
VAR deduction_decidable_ded_a_venn = false
VAR a_in_cloakroom = false
VAR ded_a_ally_lost = false

=== start ===
Helen Venn: Hello. You look like someone with a budget. No? Pity. Have a canapé anyway, they're the only free thing here.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_venn != "":
    Helen Venn: I've nothing left in the budget for you tonight. Not a penny, not a minute.
- else:
    Helen Venn: You again. Good. You're the only one here who listens.
}
-> topics

= topics
+ {deduction_verdict_ded_a_venn == ""} [How are you finding the evening?] -> small_talk
+ {a_in_cloakroom and not ded_a_ally_lost} [I've been in the cloakroom.] -> code
+ {deduction_verdict_ded_a_venn == ""} [What are the Society's lectures like?] -> lectures
+ {deduction_verdict_ded_a_venn == ""} [Accuse Venn. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Helen Venn: Productive. I've pitched my research to three trustees and a man who turned out to be the caterer.
Helen Venn: I never sit near the bookcases, mind. The draught off those windows has seen off three of my scarves.
-> hub.topics

=== code ===
Helen Venn: Then you'll have seen the note behind the ticket rack. Save yourself the squint: 2291.
Helen Venn: Don't tell the attendant I helped. I'd like to keep my free canapés.
-> hub.topics

=== lectures ===
Helen Venn: Long, and the slides are worse. Last month's speaker spent an hour on one comma. Nobody dared leave. The comma was in the Codex.
-> hub.topics

=== accuse ===
{ not deduction_decidable_ded_a_venn:
    Narrator: You've still got blanks on Venn. Name her anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Not yet.] -> hub.topics
+ [Name her. This can't be undone.] -> accuse_go

=== accuse_go ===
Narrator: You tell Venn what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_venn == "right_guilty":
    Helen Venn: Ah. You were the one person here worth talking to, and you listened properly. Fair enough.
- deduction_outcome_ded_a_venn == "wrong_guilty":
    Helen Venn: No trustee will take my calls after this. Three years of goodwill, gone in a sentence. You've got it wrong.
}
Helen Venn: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Helen Venn: Enjoy the evening. If you meet anyone generous, send them my way. #exit_conversation
-> hub.topics
