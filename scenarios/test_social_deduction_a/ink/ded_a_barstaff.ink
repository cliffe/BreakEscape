// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Witness pattern (plan §7.2): answer first, then -15 after every question but the first; wary at -20.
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
-> topics

=== topics ===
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
Callum Reid: Dr Okafor. Three times now, when it comes out of its case. #grant_fact:a_okafor_want
-> charge

=== ask_venn ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Ms Venn. She's after money for her research, and she's not shy about it. #grant_fact:a_venn_want
-> charge

=== ask_umbrella ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Mr Delacroix won't let go of that folded umbrella. Not even to hold a glass. #grant_fact:a_delacroix_carry_1
-> charge

=== ask_glass ===
{ ded_a_barstaff_wary:
    -> wary
}
Callum Reid: Ms Marsh's. She kept tapping it with that sigil ring of hers. #grant_fact:a_marsh_carry_1
-> charge

=== wary ===
Callum Reid: I'd rather not talk about guests behind their backs. Ask me nicely and I might remember more.
-> topics

=== charge ===
~ ded_a_barstaff_questions += 1
{ ded_a_barstaff_questions > 1:
    ~ se_influence(-15, "pressed")
}
-> topics

=== kind_word ===
~ ded_a_barstaff_kind_given = true
~ se_influence(20, "kind_word")
Callum Reid: Kind of you. Busy night. Watch the red, it stains.
-> topics

=== leave ===
Callum Reid: Mind how you go. #exit_conversation
-> topics
