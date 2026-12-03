// SC7 variant DB-F2: Ned Hesketh, the weir keeper (suspect). Truth only; the board decides, the voice never does.
// Tags: #verdict:accuse and #exit_conversation only. "Not yet" comes first.
VAR deduction_closed = false
VAR deduction_verdict_sc7c_hesketh = ""

=== start ===
Ned Hesketh: You'll be the relief. I keep the weir, so I know what you're about to ask me.
Ned Hesketh: I've been at this pump since eight. If it stops drawing, the gallery's under in an hour.
-> hub.topics

=== hub ===
{ deduction_verdict_sc7c_hesketh != "":
    Ned Hesketh: You've said your piece. I've a pump to watch.
- else:
    Ned Hesketh: Still asking? Ask quick. The pump wants me.
}
-> topics

= topics
+ [Tell me about the weir.] -> ask_weir
+ [How's the pump?] -> ask_pump
+ {deduction_verdict_sc7c_hesketh == "" and not deduction_closed} [You opened the weir.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_weir ===
Ned Hesketh: Five gates on the weir. Tonight they've opened four. Somebody stopped at four, at least.
Ned Hesketh: Everybody looks at me when the weir opens. That's what keeping it gets you.
-> hub.topics

=== ask_pump ===
Ned Hesketh: Number Four's sound. Hallam and Rowe built her, no relation to Tamsin.
-> hub.topics

=== accuse_check ===
Narrator: Say it to his face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc7c_hesketh == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You tell Ned Hesketh he opened the weir. #verdict:accuse
Ned Hesketh: Thirty years on that weir and this is what I get. Go and look at the key card. #exit_conversation
-> hub.topics

=== leave ===
Ned Hesketh: Mind the valves on your way. #exit_conversation
-> hub.topics
