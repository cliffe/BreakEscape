// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
EXTERNAL se_influence(delta, reason)
VAR ded_d_conductor_influence = 0
VAR ded_d_conductor_questions = 0
VAR ded_d_conductor_wary = false
VAR ded_d_conductor_reported = false
VAR ded_d_conductor_kind_given = false
VAR se_intel_d_devries_pass = false
VAR se_intel_d_sato_pass = false
VAR se_intel_d_volkov_pass = false
VAR se_intel_d_volkov_want = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Ezra Lindgren: Evening. What can I do for you?
-> topics

=== topics ===
+ {not se_intel_d_sato_pass} [Where did the woman in 1A get on?] -> ask_sato_pass
+ {not se_intel_d_devries_pass} [And the man in carriage 3?] -> ask_devries_pass
+ {not se_intel_d_volkov_pass} [Where did Mr Volkov come from?] -> ask_volkov_pass
+ {not se_intel_d_volkov_want} [What's Mr Volkov's business on the coast?] -> ask_volkov_want
+ {not ded_d_conductor_kind_given} [Let me hold the ticket box for you.] -> kind_word
+ [Leave it there.] -> leave

=== ask_sato_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Mrs Sato came from the Archive reading room. I saw her come down the platform. #grant_fact:d_sato_pass
-> charge

=== ask_devries_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Mr de Vries came straight from the lecture hall. #grant_fact:d_devries_pass
-> charge

=== ask_volkov_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Through the garden gate. Not the usual way. #grant_fact:d_volkov_pass
-> charge

=== ask_volkov_want ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Money, he says. Chasing funding for his research. #grant_fact:d_volkov_want
-> charge

=== wary ===
Narrator: He's stopped meeting your eye.
Ezra Lindgren: I'd rather not talk about passengers. Ask me nicely and I might remember more.
-> topics

=== charge ===
~ ded_d_conductor_questions += 1
{ ded_d_conductor_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_d_conductor_wary:
    Narrator: The conductor glances at his watch.
}
-> topics

=== kind_word ===
~ ded_d_conductor_kind_given = true
~ se_influence(20, "kind_word")
#give_item:key:d_master_key
Ezra Lindgren: Very kind. Here, if you need a case opened, use this.
-> topics

=== leave ===
Ezra Lindgren: Mind how you go. #exit_conversation
-> topics
