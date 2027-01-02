// Eldritch Hacker lodge. Delphine Oduya on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_oduya.
// She YIELDS: a dealer whose best sales come by phone answers any collector. Fixed by character, the same in
// every deal. Pays only what her room chat already gives (oduya_talk_trade: she deals direct with collectors).
// After the collector lure landed (the player's own act) she is careful, as in the room. Reads no deal fact.
// Sticky choices behind flags (a reload keeps variables, not read counts): an answered topic stays gone on later
// calls; the chart put off after the lure hides for the rest of that call only. A later call gets its own greeting.
VAR se_intel_lodge_oduya_date = false // Synced scenario global: her Tidings post was noted
VAR lodge_lure_collector_landed = false // Synced scenario global: a fake buyer wrote to her tonight
VAR ded_l_oduya_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_oduya_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_oduya_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR pq_ded_l_oduya_lost = false // Synced scenario global: the player lost a fight with them
VAR oduya_call_said_chart = false // Local to this call: reset on every dial
VAR oduya_call_heard_chart = false // Contact-local, never reset: she answered the chart question
VAR oduya_call_said_shop = false // Contact-local, never reset: the congratulations were said
VAR oduya_call_noted = false // Contact-local, never reset: the call's note was added once
VAR oduya_call_rang = false // Contact-local, never reset: a call got past the greeting before
VAR oduya_call_again = false // Local to this call: this is a later call

=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== oduya_call ===
// lint: call-knot
~ oduya_call_said_chart = false
// Refusal after a fight: the player lost it (_lost), or wronged them. After _beaten the contact's `when` gives
// "No answer" before this knot runs; _beaten stays here as a backstop.
{ pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged or pq_ded_l_oduya_lost:
    You've a nerve. Don't ring me again.
    #exit_conversation
    -> DONE
}
{ ded_l_oduya_cold:
    Not tonight, thank you. I've not liked what I've seen or heard of you this evening. Goodbye.
    #exit_conversation
    -> DONE
}
~ oduya_call_again = oduya_call_rang
~ oduya_call_rang = true
{ oduya_call_again:
    Oduya Books. Hello again. Still after something old?
- else:
    Oduya Books, Delphine speaking.
}
-> menu

= menu
+ {not oduya_call_said_chart and not oduya_call_heard_chart} [I'm a collector. I'm after an old sea chart.]
    ~ oduya_call_said_chart = true
    {
    - lodge_lure_collector_landed:
        Another one? A buyer wrote to me tonight, and I still don't know who gave out my address.
        Come and say hello in person, then we'll talk.
    - oduya_call_noted:
        ~ oduya_call_heard_chart = true
        Then you've rung the right woman. Half my trade starts with a call like this.
        Find me tonight and we'll talk prices. I deal direct, no middlemen.
    - else:
        // The bridge's addNote does not merge duplicates: the note goes in on the first call only.
        ~ oduya_call_noted = true
        ~ oduya_call_heard_chart = true
        Then you've rung the right woman. Half my trade starts with a call like this.
        Find me tonight and we'll talk prices. I deal direct, no middlemen. #add_note:Delphine Oduya, on the phone\|Deals direct with collectors who ring her. Took my call without asking who I was.
    }
    -> menu
+ {not oduya_call_said_shop and se_intel_lodge_oduya_date} [Twenty years of Oduya Books. Congratulations.]
    ~ oduya_call_said_shop = true
    {
    - lodge_lure_collector_landed:
        Thank you. Though after tonight I'm wary of anyone who rings out of the blue.
    - else:
        Thank you! Twenty years, and someone rang to say so. That's made my evening. Say hello if you see me tonight.
    }
    -> menu
+ {not oduya_call_again and not oduya_call_said_chart and not oduya_call_said_shop} [Sorry, I've got the wrong shop.]
    Happens. If you ever want a damp old book, you have the number.
    #exit_conversation
    -> DONE
+ {oduya_call_again or oduya_call_said_chart or oduya_call_said_shop} [Thank you, Delphine. I'll let you get on.]
    You're welcome. Goodbye for now.
    #exit_conversation
    -> DONE
+ {not oduya_call_said_shop and not se_intel_lodge_oduya_date} [Say something nice about the shop #needs:se_intel_lodge_oduya_date #needs_reason:needs_call_oduya]
    -> menu
