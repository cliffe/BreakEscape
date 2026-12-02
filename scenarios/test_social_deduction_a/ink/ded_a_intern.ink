// Stub for checkpoint 1 of P10-K-A (fixture A data): knots, choices, conditions and tags only.
// Witness pattern (plan §7.2): answer first, then -15 after every question but the first; wary at -20.
EXTERNAL se_influence(delta, reason)
VAR ded_a_intern_influence = 0
VAR ded_a_intern_questions = 0
VAR ded_a_intern_wary = false
VAR ded_a_intern_reported = false
VAR ded_a_intern_kind_given = false
VAR se_intel_a_marsh_want = false
VAR se_intel_a_ishikawa_want = false
VAR se_intel_a_delacroix_want = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
-> topics

=== topics ===
+ {not se_intel_a_marsh_want} [What does Ms Marsh want out of tonight?] -> ask_marsh
+ {not se_intel_a_ishikawa_want} [Has Ms Ishikawa asked you for anything?] -> ask_ishikawa
+ {not se_intel_a_delacroix_want} [What brings Mr Delacroix here?] -> ask_delacroix
+ {not ded_a_intern_kind_given} [You're doing a good job tonight.] -> kind_word
+ [Leave it there.] -> leave

=== ask_marsh ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: A promotion. She's told half the room already. #grant_fact:a_marsh_want
-> charge

=== ask_ishikawa ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: To handle the Codex before the night's out. I said I'd ask. #grant_fact:a_ishikawa_want
-> charge

=== ask_delacroix ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: The Codex. He's been asking after a copy, any condition. #grant_fact:a_delacroix_want
-> charge

=== wary ===
Sunil Mehta: I'd rather not talk about guests behind their backs. Ask me nicely and I might remember more.
-> topics

=== charge ===
~ ded_a_intern_questions += 1
{ ded_a_intern_questions > 1:
    ~ se_influence(-15, "pressed")
}
-> topics

=== kind_word ===
~ ded_a_intern_kind_given = true
~ se_influence(20, "kind_word")
Sunil Mehta: Thanks. First open evening I've run. The good wine is behind the bar, if you ask Callum.
-> topics

=== leave ===
Sunil Mehta: Mind how you go. #exit_conversation
-> topics
