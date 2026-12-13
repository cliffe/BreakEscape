// Fixture B, "Night shift" (deduction plan §9.1, §7.1, §7.2): Tomás Rivera, the night cleaner.
// A witness, not a suspect. Four topics: three clue topics and the alarm, a progress topic
// (+ {not b_heard_alarm}, no wary branch, charged like any later question). The answer comes
// first, then the cost: the first question is free, each later one costs 15 (charge). The third
// question's cost takes him past wary (-20); a clue question while wary gets the vague line, the
// same every time, grants nothing and costs nothing. The kind word gives +20 once.
// Every granted line is true whatever his motive (truth only), and each is followed by one more
// line before the hub, so a topic's guard reads the granted fact (§7.1 timing).
// Resting point: the goodbye parks at hub.topics silently; a re-talk re-enters the knot `hub`,
// which says a fresh line first (dialoguelint blank-reentry).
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
Tomás Rivera: Evening. Mind the wet floor. Coffee's in the pot. Nair asked me to pass on the HR cabinet code: 7310.
-> hub.topics

=== hub ===
{ ded_b_tomas_wary:
    Tomás Rivera: Still here? I've got the bins to do.
- else:
    Tomás Rivera: Back again? The pot's still warm.
}
-> topics

= topics
+ {not se_intel_b_okoro_grievance} [Who's been unhappy on nights?] -> ask_unhappy
+ {not se_intel_b_okoro_device} [Who brings their own gadgets in?] -> ask_gadgets
+ {not b_heard_alarm} [Anything odd last night?] -> ask_alarm
+ {not se_intel_b_lindqvist_grievance} [Anyone complaining about pay?] -> ask_pay
+ {not ded_b_tomas_kind_given} [Thanks for the coffee, Tomás. It's a long night.] -> kind_word
+ [What was the HR cabinet code again?] -> ask_code
+ [Leave it there.] -> leave

=== ask_unhappy ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Okoro lost her appeal on the shift pattern. She took it badly. #grant_fact:b_okoro_grievance
Tomás Rivera: Three years on nights, and they turned her down in five minutes. I'd be cross too.
-> charge

=== ask_gadgets ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Okoro keeps her own phone on the staff network. #grant_fact:b_okoro_device
Tomás Rivera: Says the signal's better. I wouldn't know. Mine's older than my grandson.
-> charge

=== ask_alarm ===
Tomás Rivera: The server room alarm went off around two. Lindqvist has the code for that door; ask him. #set_global:b_heard_alarm:true
~ b_heard_alarm = true
Tomás Rivera: Made me jump. I dropped a whole bag of recycling down the stairs.
-> charge

=== ask_pay ===
{ ded_b_tomas_wary:
    -> wary
}
Tomás Rivera: Lindqvist has been on about his overtime all week. #grant_fact:b_lindqvist_grievance
Tomás Rivera: Fair enough, mind. Nobody pays me for the stairs either.
-> charge

=== ask_code ===
// Free: no charge, no influence, no grant; the code is plain text so it is always recoverable.
Tomás Rivera: It's 7310. HR's cabinet, in the office.
Tomás Rivera: Nair said to pass it on. Don't lose it twice.
-> hub.topics

=== wary ===
Narrator: He's stopped meeting your eye.
Tomás Rivera: I'd rather not talk about people behind their backs. Ask me nicely and I might remember more.
-> hub.topics

=== charge ===
// The tell plays once, on the charge that takes him past wary (the binding sets the band flag
// in the same tick, §9.1).
~ temp was_wary = ded_b_tomas_wary
~ ded_b_tomas_questions += 1
{ ded_b_tomas_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_b_tomas_wary and not was_wary:
    Narrator: Tomás glances at the clock.
}
-> hub.topics

=== kind_word ===
~ ded_b_tomas_kind_given = true
~ se_influence(20, "kind_word")
Tomás Rivera: Thanks. It's a long night, and you're the first to say so.
-> hub.topics

=== leave ===
Tomás Rivera: Mind how you go. #exit_conversation
-> hub.topics
