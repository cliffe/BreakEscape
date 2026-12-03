// Fixture D, "Night train" (deduction plan §9.4, §7.1, §7.2): Ezra Lindgren, the conductor (he).
// A witness, not a suspect, in carriage 4. Four clue topics, two about clear passengers and two about
// guilty ones (KD-R2-2): Sato's pass (the recovery for stop 1's fade), Chen's and Mensah's passes (each
// also on a ticket in their carriage), and Volkov's want. The answer comes first, then the cost:
// Q1 free, Q2 -15, Q3 -30 and wary (one tell), the kind word back to -10, Q4 answered. A clue question
// while wary gets the vague line, the same every time, which grants and costs nothing. The kind word
// (+20, once) also gives the luggage master key for the briefcase (the tag sits on its own line
// above the line it goes with). Every granted line is true whatever his motive, and each is followed
// by one more line before the hub (§7.1 timing).
// Resting point: topics.menu; a re-talk re-enters `topics`, which speaks first (dialoguelint).
EXTERNAL se_influence(delta, reason)
VAR ded_d_conductor_influence = 0
VAR ded_d_conductor_questions = 0
VAR ded_d_conductor_wary = false
VAR ded_d_conductor_reported = false
VAR ded_d_conductor_kind_given = false
VAR se_intel_d_chen_pass = false
VAR se_intel_d_mensah_pass = false
VAR se_intel_d_sato_pass = false
VAR se_intel_d_volkov_want = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Ezra Lindgren: Evening. Tickets are all clipped, so I've a minute. What do you need?
-> topics.menu

=== topics ===
{ ded_d_conductor_wary:
    Ezra Lindgren: You again. I've the next stop to see to.
- else:
    Ezra Lindgren: Back again? Go on, then.
}
-> menu

= menu
+ {not se_intel_d_sato_pass} [Where did Ms Sato in carriage 1 come from tonight?] -> ask_sato_pass
+ {not se_intel_d_chen_pass} [Where did Ms Chen in carriage 2 board?] -> ask_chen_pass
+ {not se_intel_d_volkov_want} [What's taking Mr Volkov to the coast?] -> ask_volkov_want
+ {not se_intel_d_mensah_pass} [Where did Mr Mensah in carriage 5 board?] -> ask_mensah_pass
+ {not ded_d_conductor_kind_given} [Thanks for keeping this train running tonight.] -> kind_word
+ [I'll let you get on.] -> leave

=== ask_sato_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Ms Sato came from the Archive reading room. Her ticket was stamped there, and I clipped it myself. #grant_fact:d_sato_pass
~ se_intel_d_sato_pass = true
Ezra Lindgren: Seat 1A, by the window. She asked me how long till the coast.
-> charge

=== ask_chen_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Ms Chen's ticket was stamped at the Archive reading room. I clipped it myself. #grant_fact:d_chen_pass
~ se_intel_d_chen_pass = true
Ezra Lindgren: Seat 2C. She brought her own flask, so the buffet lost out.
-> charge

=== ask_mensah_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Mr Mensah's ticket was stamped at the lecture hall. I clipped it at the barrier. #grant_fact:d_mensah_pass
~ se_intel_d_mensah_pass = true
Ezra Lindgren: Made the train with a minute to spare. Mr Volkov was in his window seat long before.
-> charge

=== ask_volkov_want ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: He told me he's chasing funding for his research. #grant_fact:d_volkov_want
~ se_intel_d_volkov_want = true
Ezra Lindgren: Grants, all the way from the junction to the river bridge.
-> charge

=== wary ===
Narrator: The conductor keeps his eyes on his ticket machine.
Ezra Lindgren: I'd rather not talk about passengers. Ask me nicely and I might remember more.
-> topics.menu

=== charge ===
// The tell plays once, on the charge that takes him past wary (the binding sets the band flag in
// the same tick).
~ temp was_wary = ded_d_conductor_wary
~ ded_d_conductor_questions += 1
{ ded_d_conductor_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_d_conductor_wary and not was_wary:
    Narrator: The conductor checks his watch, then checks it again.
}
-> topics.menu

=== kind_word ===
~ ded_d_conductor_kind_given = true
~ se_influence(20, "kind_word")
#give_item:key:d_master_key
Ezra Lindgren: Kind of you. Take the luggage master key. If a case on board needs opening, use it and bring it back.
-> topics.menu

=== leave ===
Ezra Lindgren: Mind the gap between the carriages. #exit_conversation
-> topics.menu
