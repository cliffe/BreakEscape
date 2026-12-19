INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Pieter Vos, the gallery (group C). Dutch-accented
// English, UK spelling. NPC id vos (currentKnot gallery). m03_victoria_fate is
// "ko", "" or "arrested". MC §3.5. With Victoria's secret: a one-option line.
// Otherwise his trade.

VAR vos_l_quiet = false   // skip the re-entry line once after an exit
VAR vos_l_seen = false    // the opener has played

=== start ===
-> gallery

=== gallery ===
{vos_outcome == "":
    ~ vos_outcome = "avoided"
}
// Alignment R8-m1: no code card to sell once the lock is open. R9-m2: an
// m03 knock-out still gets its answer on a first meeting after the lock.
{outer_lock_open:
    // Dialogue R1 m3: a first meeting after the lock gets his opener too, not a single line.
    {not vos_l_seen:
        ~ vos_l_seen = true
        {m03_victoria_fate == "ko":
            Pieter Vos: You put Sterling in hospital. I sent flowers. Business is business.
        - else:
            Pieter Vos: Whatever speech you have ready, I don't do philosophy. I do delivery dates.
        }
    }
    -> vos_rest
}
{vos_outcome == "stood_aside" or vos_outcome == "bought" or vos_outcome == "refused" or vos_outcome == "arrested_here":
    -> vos_rest
}
{vos_l_quiet:
    ~ vos_l_quiet = false
    -> vos_menu
}
{vos_l_seen:
    {head_start_killed == "zero_day" or share_zero_day == "stopped":
        Pieter Vos: {&You are still here. My delivery is not.|Have you decided? I have a flight.}
    - else:
        Pieter Vos: {&You are still here. My delivery nearly is.|Have you decided? I have a flight.}
    }
    -> vos_menu
}
~ vos_l_seen = true
{m03_victoria_fate == "ko":
    Pieter Vos: You put Sterling in hospital. I sent flowers. Business is business.
}
Pieter Vos: Whatever speech you have ready, I don't do philosophy. I do delivery dates.
{not vos_secret_known:
    Pieter Vos: That guard has the code card. I have a copy, and you can have it. My name stays off whatever you write tonight, and so do my buyers.
}
Narrator: Fonoti is watching you from the lock.
-> vos_menu

=== vos_menu ===
// Alignment R9-m1: a reopen enters here, so the lock test repeats.
{outer_lock_open:
    -> vos_rest
}
+ {vos_secret_known} [Your second buyer. The one you skim from.]
    ~ vos_secret_used = true
    ~ vos_outcome = "stood_aside"
    // Read the share before the door opens: opening it sets a live share to "released" at once (proof C, 19 Dec).
    ~ temp resale_going = share_resale == "live"
    // Alignment R12-m3: the unlock rides the reply's first line.
    #unlock_door:core
    Pieter Vos: Who told you that. No. Don't. The door is open. #delivery: after a pause, rattled
    {resale_going:
        Pieter Vos: Their share went out when that opened.
    }
    Pieter Vos: The order goes with me, and so do I. I'm leaving.
    // Regression fix pass n-4: the trace's cost, said at the pick.
    {head_start_killed == "trace":
        Pieter Vos: If you were waiting to see who collects it, you will be waiting a long time.
    }
    ~ vos_l_quiet = true
    #exit_conversation
    -> vos_rest
+ {not vos_secret_known} [Deal. (Easiest way in. Vos walks, and his name stays off your report.)]
    ~ vos_outcome = "bought"
    ~ lock_guard_known = true
    #give_item:notes:vos_code_card
    Pieter Vos: His name is Fonoti, the big one at the lock end. This is my own copy. We never met.
    Narrator: The card gets you through the door. He walks free, and his buyers go unnamed.
    ~ vos_l_quiet = true
    #exit_conversation
    -> vos_rest
+ {not vos_secret_known} [No.]
    ~ vos_outcome = "refused"
    {head_start_killed == "zero_day" or share_zero_day == "stopped":
        Pieter Vos: Then find another way through. My delivery was cancelled, so I have time.
    - else:
        Pieter Vos: Then find another way through. I will wait for my delivery.
    }
    ~ vos_l_quiet = true
    #exit_conversation
    -> vos_rest
// F1 (playtest 16 Dec): the arrest says what it costs before the pick. With
// Fonoti still at his post it is a fight, and the choice text says so.
+ {fonoti_ko or lock_guard_stood_down or nightshade_taken_in} [You're under arrest, Mr Vos.]
    -> vos_arrest
+ {not fonoti_ko and not lock_guard_stood_down and not nightshade_taken_in} [You're under arrest, Mr Vos. (Fonoti will fight you.)]
    -> vos_arrest
+ [Give me a minute.]
    Pieter Vos: A minute. Not more. The order is timed, and so am I.
    ~ vos_l_quiet = true
    #exit_conversation
    -> gallery

// The arrest. Fonoti on his feet: a beat where they square up, then the fight
// (the beat ends on one reply so the player reads it before the first hit).
=== vos_arrest ===
~ vos_outcome = "arrested_here"
~ lock_guard_known = true
#give_item:notes:vos_code_card
Pieter Vos: Arrest. On whose warrant?
{fonoti_ko or lock_guard_stood_down or nightshade_taken_in:
    Narrator: He looks to the lock. Nobody comes.
    Pieter Vos: No one, then. Fine. Take me. You still won't get my buyers.
    Narrator: He sets the briefcase down and holds out his wrists.
    ~ vos_l_quiet = true
    #exit_conversation
    -> vos_rest
- else:
    Pieter Vos: Fonoti. This one wants to arrest me. #delivery: calling across to the lock
    Narrator: Fonoti comes off the wall with his hand on his baton. Vos steps in behind him.
    + [Square up.]
        #hostile:lock_guard
        ~ vos_l_quiet = true
        #exit_conversation
        -> vos_rest
}

=== vos_rest ===
{vos_l_quiet:
    ~ vos_l_quiet = false
- else:
    {
    - vos_outcome == "arrested_here":
        Narrator: He doesn't look up.
    - vos_outcome == "stood_aside":
        Pieter Vos: I said I am leaving. I meant it.
    - vos_outcome == "bought":
        Pieter Vos: We have done our business. Go and do yours.
    - else:
        {
        - head_start_killed == "zero_day" or share_zero_day == "stopped":
            Pieter Vos: My delivery was cancelled. I am waiting for a flight. You are in the way of that too.
        // Dialogue R1 m3: after four, any share not stopped or killed has gone out.
        - outer_lock_open:
            Pieter Vos: My delivery came at four. Now I am waiting for a flight. You are in the way of it.
        - else:
            Pieter Vos: I am waiting for a delivery. You are in the way of it.
        }
    }
}
+ [Goodbye, Mr Vos.]
    {vos_outcome == "arrested_here":
        // F1: the closed route said in one plain line.
        Narrator: He won't deal with someone who tried to arrest him. His offer is closed.
    - else:
        Pieter Vos: Goodbye.
    }
    ~ vos_l_quiet = true
    #exit_conversation
    -> vos_rest
