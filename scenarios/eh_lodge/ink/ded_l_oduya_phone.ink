// Eldritch Hacker lodge. Delphine Oduya on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_oduya.
// She YIELDS: a dealer whose best sales come by phone answers any collector. Fixed by character, the same in
// every deal. Pays only what her room chat already gives (oduya_talk_trade: she deals direct with collectors).
// After the collector lure landed (the player's own act) she is careful, as in the room. Reads no deal fact.
VAR se_intel_lodge_oduya_date = false // Synced scenario global: her Tidings post was noted
VAR lodge_lure_collector_landed = false // Synced scenario global: a fake buyer wrote to her tonight
VAR ded_l_oduya_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_oduya_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_oduya_wronged = false // Synced scenario global: fought (read only together with _beaten)

=== start ===
+ [(No messages.)]
    -> start

=== oduya_call ===
// lint: call-knot
{ pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged:
    You've a nerve. Don't ring me again.
    #exit_conversation
    -> DONE
}
{ ded_l_oduya_cold:
    Shop's closed for you tonight, I'm afraid. Goodbye.
    #exit_conversation
    -> DONE
}
Oduya Books, Delphine speaking.
-> menu

= menu
+ [I'm a collector. I'm after an old sea chart.]
    { lodge_lure_collector_landed:
        You're the second collector tonight, and the first wasn't one. Come and say hello in person, then we'll talk.
    - else:
        Then you've rung the right woman. Half my trade starts with a call like this.
        Find me tonight and we'll talk prices. I deal direct, no middlemen.
        #add_note:Delphine Oduya, on the phone\|Deals direct with collectors who ring her. Took my call without asking who I was.
    }
    -> menu
+ {not se_intel_lodge_oduya_date} [Say something nice about the shop #needs:se_intel_lodge_oduya_date #needs_reason:needs_call_tidings]
    -> menu
+ {se_intel_lodge_oduya_date} [Twenty years of Oduya Books. Congratulations.]
    Well! Someone reads Tidings after all. Twenty years, and the phone still rings. That's the real present.
    -> menu
+ [Sorry, wrong number.]
    Happens. If you ever want a damp old book, you have the number.
    #exit_conversation
    -> DONE
