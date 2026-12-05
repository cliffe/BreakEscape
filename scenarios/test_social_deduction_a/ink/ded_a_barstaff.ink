// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.2): Callum Reid, behind the bar.
// A witness, not a suspect (koImmune). Three clue topics (Okafor's want, Venn's want, Delacroix's
// umbrella) and a fourth fallback topic, shown only after a lost lift on the wine glass
// (`a_glass_smudged`), which grants Marsh's ring. The answer comes first, then the cost: the first
// question is free, each later one costs 15 (charge). The third question's cost takes him past wary
// (-20) and plays the tell once; a clue question while wary gets the vague line, the same every time,
// grants nothing and costs nothing. The kind word gives +20 once and a flavour hint (no clue fact):
// it is the recovery the fourth topic's budget needs. Every granted line is true whatever his motive
// (truth only), and each is followed by one more line before the hub (§7.1 timing).
// Resting point: hub.topics; a re-talk re-enters the knot `hub`, which says a fresh line first.
EXTERNAL se_influence(delta, reason)
VAR ded_a_barstaff_influence = 0
VAR ded_a_barstaff_questions = 0
VAR ded_a_barstaff_wary = false
VAR ded_a_barstaff_reported = false
VAR ded_a_barstaff_kind_given = false
VAR se_intel_a_okafor_want = false
VAR se_intel_a_venn_want = false
VAR se_intel_a_delacroix_carry_1 = false
VAR se_intel_a_marsh_carry_1 = false
VAR a_glass_smudged = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Callum Reid: Evening. Red, white, or the Society's own sherry? I'd take the red. Nobody's survived the sherry since 1974.
-> hub.topics

=== hub ===
{ ded_a_barstaff_wary:
    Callum Reid: Still here? These glasses won't polish themselves.
- else:
    Callum Reid: Back for a top-up? The red's holding out better than the speakers.
}
-> topics

= topics
+ {not se_intel_a_okafor_want} [Has anyone been asking about the Codex?] -> ask_okafor
+ {not se_intel_a_venn_want} [Who is working the room tonight?] -> ask_venn
+ {not se_intel_a_delacroix_carry_1} [Anyone hanging on to their things?] -> ask_umbrella
+ {a_glass_smudged and not se_intel_a_marsh_carry_1} [Whose glass was that?] -> ask_glass
+ {not ded_a_barstaff_kind_given} [Thanks for keeping the glasses full.] -> kind_word
+ [Leave it there.] -> leave

=== ask_okafor ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Dr Okafor wants the Codex. Asked me three times when it comes out of its case. #grant_fact:a_okafor_want
~ se_intel_a_okafor_want = true
Callum Reid: I pour the drinks. Nobody tells me anything about books.
-> charge

=== ask_venn ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Ms Venn. She's after funding for her research, and she's asked every trustee in the room. Twice. #grant_fact:a_venn_want
~ se_intel_a_venn_want = true
Callum Reid: Fair play to her. She tipped me a business card.
-> charge

=== ask_umbrella ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Mr Delacroix. He's had a folded umbrella under his arm all night. Won't put it down, even to hold a glass. #grant_fact:a_delacroix_carry_1
~ se_intel_a_delacroix_carry_1 = true
Callum Reid: Dry as a bone outside, too.
-> charge

=== ask_glass ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Ms Marsh's. She kept tapping it with that sigil ring of hers. #grant_fact:a_marsh_carry_1
~ se_intel_a_marsh_carry_1 = true
Callum Reid: Tap, tap, tap, all through the welcome speech. I nearly confiscated it.
-> charge

=== wary ===
Narrator: Callum starts polishing a glass that's already clean.
Callum Reid: I'd rather not talk about guests behind their backs. Ask me nicely and I might remember more.
-> hub.topics

=== charge ===
// The tell plays once, on the charge that takes him past wary (the binding sets the band flag in
// the same tick, §9.1 Tomás).
~ temp was_wary = ded_a_barstaff_wary
~ ded_a_barstaff_questions += 1
{ ded_a_barstaff_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_a_barstaff_wary and not was_wary:
    Narrator: Callum glances up at the portraits, as if they might be listening, then back at you.
}
-> hub.topics

=== kind_word ===
~ ded_a_barstaff_kind_given = true
~ se_influence(20, "kind_word")
Callum Reid: Kind of you. Busy night. A tip back: the Society's wine glasses get polished once a year, so whatever's on them is from tonight.
-> hub.topics

=== leave ===
Callum Reid: Mind how you go. #exit_conversation
-> hub.topics
