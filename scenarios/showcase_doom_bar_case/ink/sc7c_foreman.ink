// SC7 variant DB-F2 "Who Opened the Weir": Foreman Brindle, the pump house (SC7_DOOM_CASE_SHEET.md section 16).
// Truth only; she never says who did it. Her first visit names the gauge and sets sc7c_gauge_shown, the bar's
// showWhen (the note sets it too). She holds the case's close route: #verdict_close with "Not yet" first.
// sc7c_gallery_wet is server-written by the gallery mark: read only (DB8).
// Synced scenario globals (the bar's showWhen; her first visit).
VAR sc7c_gauge_shown = false
VAR sc7c_met_brindle = false
// Server-written by the gallery threshold: read only here (DB8).
VAR sc7c_gallery_wet = false
VAR deduction_closed = false

=== start ===
{ sc7c_met_brindle:
    -> hub
}
~ sc7c_met_brindle = true
Foreman Brindle: You're the relief engineer? Good. Someone opened the weir gates at half nine, and nobody rang the bell.
~ sc7c_gauge_shown = true
Foreman Brindle: That gauge on your screen is the water in the gallery, in feet. Tonight it only moves when someone lets the river in or primes the pump.
Foreman Brindle: Two keepers carry the weir key, and both came down here tonight. Find out which one opened it, and tell them to their face.
Foreman Brindle: Then get to the sluice room and drop the gate. My note on the bench says where the stair code is.
-> hub.topics

=== hub ===
{ deduction_closed:
    Foreman Brindle: That's the keepers done with. Now the gate.
- else:
    { sc7c_gallery_wet:
        Foreman Brindle: The culvert grate's gone. That's your short way through, if you don't mind wet boots.
    - else:
        Foreman Brindle: Still here? The gate won't drop itself.
    }
}
-> topics

= topics
+ [Who could have opened the weir?] -> ask_keepers
+ [What does a call cost?] -> ask_cost
+ [What are the marks on the gauge?] -> ask_marks
+ {not deduction_closed} [I've made my call on the keepers.] -> close_check
+ [I'm going.] -> leave

=== ask_keepers ===
Foreman Brindle: Ned Hesketh keeps the weir, and Tamsin Rowe keeps the lock. Either of them can sign the weir key out.
Foreman Brindle: The key card's on the pegboard, and the telephone book's by the phone. Ned's on watch in the gallery; the duty board says since when.
-> hub.topics

=== ask_cost ===
Foreman Brindle: Name the wrong one and the other walks back up and opens the last gate. That's three and a half feet.
Foreman Brindle: Name the right one and the gates shut, but what's already in still settles. Half a foot.
Foreman Brindle: Let the opener go and it's the same as the wrong name.
-> hub.topics

=== ask_marks ===
Foreman Brindle: Four feet, the culvert grate gives way. That's quicker than the stair.
Foreman Brindle: Seven feet, the stairwell's under, and things come up with the water. Don't ask me what.
Foreman Brindle: Ten feet, the sluice room floods. You can still drop the gate, but you'll be swimming.
-> hub.topics

=== close_check ===
Foreman Brindle: Once you say you're done, I stop asking. A keeper you haven't named goes home.
+ [Not yet.]
    Foreman Brindle: Take your time. The river's in no hurry tonight.
    -> hub.topics
+ [I'm done with the keepers.]
    Foreman Brindle: Right. I'll write it up. Now the gate. #verdict_close
    -> hub.topics

=== leave ===
Foreman Brindle: Go on, then. Mind the steps. #exit_conversation
-> hub.topics
