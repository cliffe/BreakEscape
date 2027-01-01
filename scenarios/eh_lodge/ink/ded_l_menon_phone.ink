// Eldritch Hacker lodge. Ravi Menon on the phone (SE-K calls, 1 Jan 2027). A phone contact with inRoom ded_l_menon.
// He YIELDS: a volunteer who picks up for anyone with a tech problem. Fixed by character, the same in every deal.
// Pays only what his room chat already gives: the print reader note (menon_talk_doors says the same).
// No speaker prefix on a phone contact's lines. Every choice sticky. Only #add_note. Reads no deal fact.
VAR se_intel_lodge_forum_host = false // Synced scenario global: the hosting notice in the guest mail was saved
VAR lodge_lure_forum_landed = false // Synced scenario global: the player's forum lure landed (his own act)
VAR ded_l_menon_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_menon_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_menon_wronged = false // Synced scenario global: fought (read only together with _beaten)

// Silent home: the thread shows past calls and the Call button only.
=== start ===
+ [(No messages.)]
    -> start

=== menon_call ===
// lint: call-knot
// Fought, either way: one line, the same words whoever was guilty.
{ pq_ded_l_menon_beaten or pq_ded_l_menon_wronged:
    Not after tonight. Please don't ring this number.
    #exit_conversation
    -> DONE
}
{ ded_l_menon_cold:
    Oh. It's you. I'm a bit busy, sorry. Bye.
    #exit_conversation
    -> DONE
}
AV desk, Ravi. If it's the projector, I know. I'm on it.
-> menu

= menu
+ [My card won't open a door. Did you set up the readers?]
    Guilty. Card readers and the vestry print reader, all mine. Which door?
    Actually, if it's the vestry, that reader shows one person's entry and then locks up. It's not you, it's the reader.
    #add_note:Ravi Menon, on the phone\|Set up the card readers and the vestry print reader. The print reader shows one member's entry, then locks itself.
    -> menu
+ {not se_intel_lodge_forum_host} [Offer him a hand with something #needs:se_intel_lodge_forum_host #needs_reason:needs_call_forum]
    -> no_detail
+ {se_intel_lodge_forum_host} [The forum hosting's due on Friday. Want a second pair of eyes?]
    { lodge_lure_forum_landed:
        After the fake renewal email I had tonight? No offence, but I'm doing that one myself.
    - else:
        Would you? Yes, please. It's the one bill I always leave too late.
        Grab me at the desk and I'll show you the renewal page.
    }
    -> menu
+ [Sorry, wrong number.]
    No worries. Ring back if anything catches fire.
    #exit_conversation
    -> DONE

// The greyed twin's click: the engine draws the reason on the button, so a click here only says this.
= no_detail
Sorry, you've lost me. Help with what?
-> menu
