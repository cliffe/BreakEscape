// Fixture D, "Night train" (deduction plan §9.4, §7.1, §7.2): Ezra Lindgren, the conductor (he).
// A witness, not a suspect, in carriage 4. Four clue topics: Sato's pass (the recovery for stop 1's
// fade), de Vries's and Volkov's passes, and Volkov's want. The answer comes first, then the cost:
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
VAR se_intel_d_devries_pass = false
VAR se_intel_d_sato_pass = false
VAR se_intel_d_volkov_pass = false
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
+ {not se_intel_d_devries_pass} [Where was Mr de Vries before he boarded?] -> ask_devries_pass
+ {not se_intel_d_volkov_pass} [Did you see Mr Volkov come aboard?] -> ask_volkov_pass
+ {not se_intel_d_volkov_want} [What's taking Mr Volkov to the coast?] -> ask_volkov_want
+ {not ded_d_conductor_kind_given} [Thanks for keeping this train running tonight.] -> kind_word
+ [I'll let you get on.] -> leave

=== ask_sato_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Ms Sato came from the Archive reading room. Her ticket was stamped there, and I clipped it myself. #grant_fact:d_sato_pass
Ezra Lindgren: Seat 1A, by the window. She asked me how long till the coast.
-> charge

=== ask_devries_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Mr de Vries came straight from the lecture hall. I watched him cross the square to the platform. #grant_fact:d_devries_pass
Ezra Lindgren: Made the train with a minute to spare. Most do.
-> charge

=== ask_volkov_pass ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: Mr Volkov came aboard through the garden gate. I saw him from the step. #grant_fact:d_volkov_pass
Ezra Lindgren: That gate sticks in the damp. He gave it a good shove.
-> charge

=== ask_volkov_want ===
{ ded_d_conductor_wary:
    -> wary
}
Ezra Lindgren: He told me he's chasing funding for his research. #grant_fact:d_volkov_want
Ezra Lindgren: Grants, all the way from the junction to the river bridge. I nodded a lot.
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
