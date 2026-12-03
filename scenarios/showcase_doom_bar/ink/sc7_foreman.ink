// SC7 "High Water": Foreman Brindle, the pump house (SC7_DOOM_CASE_SHEET.md section 11).
// Truth only. Her first visit names the gauge and sets sc7_gauge_shown, the bar's showWhen (DB-H H-n7:
// the line that shows the bar says what it is); the note sets it too (SC7 R1 m4). sc7_met_brindle marks her
// first visit, so a player who reads the note first still hears it. sc7_gallery_wet is server-written by the
// gallery mark: read only.
// Synced scenario globals (the bar's showWhen; her first visit).
VAR sc7_gauge_shown = false
VAR sc7_met_brindle = false
// Server-written by the gallery threshold: read only here (DB8).
VAR sc7_gallery_wet = false

=== start ===
{ sc7_met_brindle:
    -> hub
}
~ sc7_met_brindle = true
Foreman Brindle: You're the relief engineer? Good. The spring tide's coming up through the old gallery.
~ sc7_gauge_shown = true
Foreman Brindle: That gauge on your screen is the water in the gallery, in feet. Keep an eye on it.
Foreman Brindle: Get to the sluice room and drop the gate. My note on the bench says where the stair code is.
-> hub.topics

=== hub ===
{ sc7_gallery_wet:
    Foreman Brindle: The culvert grate's gone. That's your short way through, if you don't mind wet boots.
- else:
    Foreman Brindle: Still here? The water won't wait for you.
}
-> topics

= topics
+ [What brings the water up?] -> ask_rise
+ [How do I bring it down?] -> ask_fall
+ [What are the marks on the gauge?] -> ask_marks
+ [I'm going.] -> leave

=== ask_rise ===
Foreman Brindle: The red and blue valves in the gallery let the river in. Leave them alone.
Foreman Brindle: The flood bell tells the weir keeper to open up. Ring it and you get another foot.
Foreman Brindle: And it keeps creeping up on its own while you work. It holds while we talk, mind.
-> hub.topics

=== ask_fall ===
Foreman Brindle: Prime Pump No. 4. Its maker's plate tells you which valve.
Foreman Brindle: It takes a foot and a half off, once.
-> hub.topics

=== ask_marks ===
Foreman Brindle: Four feet, the culvert grate gives way. That's quicker than the stair, if you can wait for it.
Foreman Brindle: Seven feet, the stairwell's under, and things come up with the water. Don't ask me what.
Foreman Brindle: Ten feet, the sluice room floods. You can still drop the gate, but you'll be swimming.
-> hub.topics

=== leave ===
Foreman Brindle: Go on, then. Mind the steps. #exit_conversation
-> hub.topics
