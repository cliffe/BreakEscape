// Stub for the deduction lints (plan §8 "Fixtures and tests"): knots, choices, conditions and tags only.
EXTERNAL se_influence(delta, reason)
VAR ded_b_tomas_influence = 0
VAR ded_b_tomas_questions = 0
VAR ded_b_tomas_wary = false
VAR ded_b_tomas_reported = false
VAR ded_b_tomas_kind_given = false
VAR b_heard_alarm = false
VAR se_intel_b_okoro_grievance = false
VAR se_intel_b_okoro_device = false
VAR se_intel_b_lindqvist_grievance = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
-> topics

=== topics ===
+ {not se_intel_b_okoro_grievance} [Who's been unhappy on nights?] -> ask_unhappy
+ {not se_intel_b_okoro_device} [Who brings their own gadgets in?] -> ask_gadgets
+ {not b_heard_alarm} [Anything odd last night?] -> ask_alarm
+ {not se_intel_b_lindqvist_grievance} [Anyone complaining about pay?] -> ask_pay
+ {not ded_b_tomas_kind_given} [Thanks for the coffee, Tomás. It's a long night.] -> kind_word
+ [Leave it there.] -> leave

=== ask_unhappy ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
-> charge

=== ask_gadgets ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Okoro keeps her own phone on the staff network. #grant_fact:b_okoro_device
-> charge

=== ask_alarm ===
Tomás Rivera: The server room alarm went off around two. Lindqvist has the code for that door; ask him. #set_global:b_heard_alarm:true
-> charge

=== ask_pay ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Lindqvist has been on about his overtime all week. #grant_fact:b_lindqvist_grievance
-> charge

=== wary ===
Narrator: He's stopped meeting your eye.
Tomás Rivera: I'd rather not talk about people behind their backs. Ask me nicely and I might remember more.
-> topics

=== charge ===
~ ded_b_tomas_questions += 1
{ ded_b_tomas_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_b_tomas_wary:
    Narrator: Tomás glances at the clock.
}
-> topics

=== kind_word ===
~ ded_b_tomas_kind_given = true
~ se_influence(20, "kind_word")
Tomás Rivera: Thanks. It's a long night.
-> topics

=== leave ===
Tomás Rivera: Mind how you go. #exit_conversation
-> END
