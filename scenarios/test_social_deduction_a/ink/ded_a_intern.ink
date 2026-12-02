// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.2): Sunil Mehta, the Society's intern.
// A witness, not a suspect (koImmune). Three clue topics (Marsh's, Ishikawa's and Delacroix's wants).
// Delacroix's want has a second route, the forum post's signature on the lodge laptop; once it is
// held, his topic goes. The answer comes first, then the cost: the first question is free, each later
// one costs 15 (charge); the third takes him past wary (-20) and plays the tell once; a clue question
// while wary gets the vague line, the same every time, grants nothing and costs nothing. The kind word
// gives +20 once and a flavour hint (no clue fact). Every granted line is true whatever his motive
// (truth only), and each is followed by one more line before the hub (§7.1 timing).
// Resting point: hub.topics; a re-talk re-enters the knot `hub`, which says a fresh line first.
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
Sunil Mehta: Hi! Welcome to the Ashcombe Society. Name badge? No? Don't worry, half the guests have lost theirs already.
-> hub.topics

=== hub ===
{ ded_a_intern_wary:
    Sunil Mehta: Sorry, I really should be handing out programmes.
- else:
    Sunil Mehta: Hi again! Still badge-free? You're in good company.
}
-> topics

= topics
+ {not se_intel_a_marsh_want} [What does Ms Marsh want out of tonight?] -> ask_marsh
+ {not se_intel_a_ishikawa_want} [Has Ms Ishikawa asked you for anything?] -> ask_ishikawa
+ {not se_intel_a_delacroix_want} [What brings Mr Delacroix here?] -> ask_delacroix
+ {not ded_a_intern_kind_given} [You're doing a good job tonight.] -> kind_word
+ [Leave it there.] -> leave

=== ask_marsh ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: A promotion. She wants the head librarian's job, and she's told half the room already. #grant_fact:a_marsh_want
~ se_intel_a_marsh_want = true
Sunil Mehta: She told me twice. I'm the intern. I can't promote anyone.
-> charge

=== ask_ishikawa ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: She wants to handle the Codex before the night's out. I said I'd ask. #grant_fact:a_ishikawa_want
~ se_intel_a_ishikawa_want = true
Sunil Mehta: I haven't asked. I'm a bit scared of the trustees.
-> charge

=== ask_delacroix ===
{ ded_a_intern_wary:
    -> wary
}
Sunil Mehta: The Codex. He wants a copy, any condition. He asked me if we'd ever sell ours. #grant_fact:a_delacroix_want
~ se_intel_a_delacroix_want = true
Sunil Mehta: I said no. I think. I hope that was the right answer.
-> charge

=== wary ===
Narrator: Sunil hugs his clipboard a little tighter. Upstairs, a floorboard creaks where nobody is standing.
Sunil Mehta: I'd rather not talk about guests behind their backs. Ask me nicely and I might remember more.
-> hub.topics

=== charge ===
// The tell plays once, on the charge that takes him past wary (the binding sets the band flag in
// the same tick, §9.1 Tomás).
~ temp was_wary = ded_a_intern_wary
~ ded_a_intern_questions += 1
{ ded_a_intern_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_a_intern_wary and not was_wary:
    Sunil Mehta: You ask a lot of questions for a guest. Is this for a newsletter?
}
-> hub.topics

=== kind_word ===
~ ded_a_intern_kind_given = true
~ se_influence(20, "kind_word")
Sunil Mehta: Thanks! First open evening I've run. A tip: the badge reader logs every door. I set it up myself.
-> hub.topics

=== leave ===
Sunil Mehta: Mind how you go. #exit_conversation
-> hub.topics
