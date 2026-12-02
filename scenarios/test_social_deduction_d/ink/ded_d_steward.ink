// Fixture D, "Night train" (deduction plan §9.4, §7.1, §7.2): Lowri Hughes, the steward (they).
// A witness, not a suspect, in carriage 1. Three clue topics (Sato's, Chen's and Mensah's wants) and
// a fourth, the lost-lift fallback "Whose glass was that?", shown only once d_glass_smudged is set and
// the ring is not yet held. The answer comes first, then the cost: the first question is free, each
// later one costs 15 (charge). The third takes them past wary (-20, one tell); a clue question while
// wary gets the vague line, the same every time, which grants and costs nothing. The kind word gives
// +20 once, which brings them back from -30 to -10, so the fallback can still be answered.
// Every granted line is true whatever the speaker's motive, and each is followed by one more line
// before the hub, so a topic's guard reads the granted fact (§7.1 timing).
// Resting point: topics.menu; a re-talk re-enters `topics`, which speaks first (dialoguelint).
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
Lowri Hughes: Evening, love. The tea's on and there's shortbread, if the trolley hasn't had it all. What can I do for you?
-> topics.menu

=== topics ===
{ ded_d_steward_wary:
    Lowri Hughes: Back again? I've cups to collect.
- else:
    Lowri Hughes: Back again? The kettle's still warm.
}
-> menu

= menu
+ {not se_intel_d_sato_want} [Has Ms Sato in 1A asked you about anything?] -> ask_sato
+ {not se_intel_d_chen_want} [Did Ms Chen in carriage 2 say why she's travelling?] -> ask_chen
+ {not se_intel_d_mensah_want} [What did Mr Mensah in carriage 5 ask you for?] -> ask_mensah
+ {d_glass_smudged and not se_intel_d_devries_carry_1} [Whose glass was that in carriage 3?] -> ask_glass
+ {not ded_d_steward_kind_given} [You've kept the tea going all night. Thank you.] -> kind_word
+ [I'll let you get on.] -> leave

=== ask_sato ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Ms Sato asked me whether the Codex will be on show at the coast. #grant_fact:d_sato_want
~ se_intel_d_sato_want = true
Lowri Hughes: I told her I only do the tea.
-> charge

=== ask_chen ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Ms Chen told me she's waited years to see the Codex. #grant_fact:d_chen_want
~ se_intel_d_chen_want = true
Lowri Hughes: I told her it's four stops yet.
-> charge

=== ask_mensah ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Mr Mensah asked for a quiet seat and no one bothering him. #grant_fact:d_mensah_want
~ se_intel_d_mensah_want = true
Lowri Hughes: So I've kept the trolley well away. Mr de Vries in 3 had the last sandwiches.
-> charge

=== ask_glass ===
{ ded_d_steward_wary:
    -> wary
}
Lowri Hughes: Mr de Vries's. He kept turning that sigil ring of his against it. #grant_fact:d_devries_carry_1
~ se_intel_d_devries_carry_1 = true
Lowri Hughes: I poured it myself. Red wine, from the buffet.
-> charge

=== wary ===
Narrator: The steward is polishing a cup that's already clean.
Lowri Hughes: I'd rather not talk about passengers behind their backs. Ask me nicely and I might remember more.
-> topics.menu

=== charge ===
// The tell plays once, on the charge that takes them past wary (the binding sets the band flag in
// the same tick).
~ temp was_wary = ded_d_steward_wary
~ ded_d_steward_questions += 1
{ ded_d_steward_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_d_steward_wary and not was_wary:
    Lowri Hughes: That's a lot of questions about my passengers, love.
}
-> topics.menu

=== kind_word ===
~ ded_d_steward_kind_given = true
~ se_influence(20, "kind_word")
Lowri Hughes: Oh, that's kind. Nobody thanks the steward on the late run.
-> topics.menu

=== leave ===
Lowri Hughes: Mind how you go. Hold the rail between the carriages. #exit_conversation
-> topics.menu
