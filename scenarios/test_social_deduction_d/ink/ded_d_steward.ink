// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
EXTERNAL se_influence(delta, reason)
VAR ded_d_steward_influence = 0
VAR ded_d_steward_questions = 0
VAR ded_d_steward_wary = false
VAR ded_d_steward_reported = false
VAR ded_d_steward_kind_given = false
VAR d_glass_smudged = false
VAR se_intel_d_chen_want = false
VAR se_intel_d_devries_carry_1 = false
VAR se_intel_d_mensah_want = false
VAR se_intel_d_sato_want = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Lowri Hughes: Evening. What can I do for you?
-> topics

=== topics ===
+ {not se_intel_d_sato_want} [What has the woman in 1A been asking about?] -> ask_sato
+ {not se_intel_d_chen_want} [Did the young woman in carriage 2 say where she's going?] -> ask_chen
+ {not se_intel_d_mensah_want} [What did the gentleman in carriage 5 want?] -> ask_mensah
+ {not se_intel_d_devries_carry_1 and d_glass_smudged} [Whose glass was that?] -> ask_glass
+ {not ded_d_steward_kind_given} [You've kept the tea going all night. Thank you.] -> kind_word
+ [Leave it there.] -> leave

=== ask_sato ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Miss Sato? Twice now she's asked if the Codex will be on show at the coast. #grant_fact:d_sato_want
-> charge

=== ask_chen ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Miss Chen says she's waited years to see the Codex. #grant_fact:d_chen_want
-> charge

=== ask_mensah ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Mr Mensah? A quiet seat and nobody bothering him. #grant_fact:d_mensah_want
-> charge

=== ask_glass ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Mr de Vries's. He kept turning that sigil ring of his against it. #grant_fact:d_devries_carry_1
-> charge

=== wary ===
Narrator: They've stopped meeting your eye.
Lowri Hughes: I'd rather not talk about passengers. Ask me nicely and I might remember more.
-> topics

=== charge ===
~ ded_d_steward_questions += 1
{ ded_d_steward_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_d_steward_wary:
    Narrator: Ask me much more and I'll start to wonder why.
}
-> topics

=== kind_word ===
~ ded_d_steward_kind_given = true
~ se_influence(20, "kind_word")
Lowri Hughes: That's kind. It's a long run.
-> topics

=== leave ===
Lowri Hughes: Mind how you go. #exit_conversation
-> topics
