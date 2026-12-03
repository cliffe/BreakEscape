// SC7 variant DB-F2: Tamsin Rowe, the lock keeper (suspect). Truth only; the board decides, the voice never does.
// Tags: #verdict:accuse and #exit_conversation only. "Not yet" comes first.
VAR deduction_closed = false
VAR deduction_verdict_sc7c_rowe = ""

=== start ===
Tamsin Rowe: Relief engineer? Brindle said you'd come. I came down when the water got loud.
Tamsin Rowe: The river's loud tonight. I keep the lock, so I know what you're about to ask me.
-> hub.topics

=== hub ===
{ deduction_verdict_sc7c_rowe != "":
    Tamsin Rowe: You've made up your mind. The river doesn't mind what you think.
- else:
    Tamsin Rowe: Still asking? Ask quick. The lock wants me.
}
-> topics

= topics
+ [What brought you down here?] -> ask_night
+ [What's the lock like tonight?] -> ask_lock
+ {deduction_verdict_sc7c_rowe == "" and not deduction_closed} [You opened the weir.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Tamsin Rowe: The water. I've kept the lock nine years and it's never come up this fast.
-> hub.topics

=== ask_lock ===
Tamsin Rowe: Shut and chained. The lock's fine. It's the river that wants in.
-> hub.topics

=== accuse_check ===
Narrator: Say it to her face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc7c_rowe == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You tell Tamsin Rowe she opened the weir. #verdict:accuse
Tamsin Rowe: It asked me to. You'd have done the same, if you'd heard it. #exit_conversation
-> hub.topics

=== leave ===
Tamsin Rowe: Mind the valves on your way. #exit_conversation
-> hub.topics
