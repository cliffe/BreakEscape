// Eldritch Hacker lodge. Ravi Menon on the phone (SE-K calls, 1 Jan 2027). A phone contact with inRoom ded_l_menon.
// He YIELDS: a volunteer who picks up for anyone with a tech problem. Fixed by character, the same in every deal.
// Pays only what his room chat already gives: the print reader note (menon_talk_doors says the same).
// No speaker prefix on a phone contact's lines. Sticky choices behind flags (a reload keeps variables, not read
// counts): an answered question stays gone on later calls; the refused request ("open one for me") hides for the
// rest of that call only. A later call gets its own greeting. Only #add_note. Reads no deal fact.
VAR ded_l_menon_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_menon_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_menon_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR pq_ded_l_menon_lost = false // Synced scenario global: the player lost a fight with them
VAR menon_call_said_doors = false // Contact-local, never reset: he answered it
VAR menon_call_said_open = false // Local to this call: reset on every dial (he refused, so it stays on offer)
VAR menon_call_noted = false // Contact-local, never reset: the call's note was added once
VAR menon_call_rang = false // Contact-local, never reset: a call got past the greeting before
VAR menon_call_again = false // Local to this call: this is a later call

// Silent home: the thread shows past calls and the Call button only.
=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== menon_call ===
// lint: call-knot
~ menon_call_said_open = false
// Refusal after a fight: the player lost it (_lost), or wronged them. After _beaten the contact's `when` gives
// "No answer" before this knot runs; _beaten stays here as a backstop.
{ pq_ded_l_menon_beaten or pq_ded_l_menon_wronged or pq_ded_l_menon_lost:
    Not after that fight. Please don't ring this number.
    #exit_conversation
    -> DONE
}
{ ded_l_menon_cold:
    Oh. It's you. Sorry, I don't like how you've been with people tonight. Bye.
    #exit_conversation
    -> DONE
}
~ menon_call_again = menon_call_rang
~ menon_call_rang = true
{ menon_call_again:
    AV desk, Ravi. Oh, you again. What's broken?
- else:
    AV desk, Ravi. If it's the projector, I know. I'm on it.
}
-> menu

= menu
+ {not menon_call_said_doors} [My card won't open a door. Did you set up the readers?]
    ~ menon_call_said_doors = true
    That's me. Card readers and the vestry print reader, all mine.
    // The bridge's addNote does not merge duplicates: the note goes in on the first call only.
    { menon_call_noted:
        If it's the vestry, that door reads prints, not cards. The reader shows one person's entry and then locks itself.
    - else:
        ~ menon_call_noted = true
        If it's the vestry, that door reads prints, not cards. The reader shows one person's entry and then locks itself. #add_note:Ravi Menon, on the phone\|Picks up the AV desk phone to anyone. Set up the card readers and the vestry print reader, which shows one member's entry, then locks itself.
    }
    -> menu
+ {not menon_call_said_open} [Could you open one for me from there?]
    ~ menon_call_said_open = true
    I wish. I only fit them. Who gets through is up to the office.
    -> menu
+ {not menon_call_again and not menon_call_said_doors and not menon_call_said_open} [Sorry, wrong number.]
    No worries. Ring back if anything catches fire.
    #exit_conversation
    -> DONE
+ {menon_call_again or menon_call_said_doors or menon_call_said_open} [Thanks, Ravi. I'll let you get on.]
    No worries. Shout if anything catches fire.
    #exit_conversation
    -> DONE
