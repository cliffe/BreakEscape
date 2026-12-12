// S4 quest hand-in. The Narrator line, the choice and the #quest tag read the same for every role:
// only the server's pq_ded_pq_ross_revealed differs, and only after the hand-in lands.
VAR pq_ded_pq_ross_handed = false
VAR pq_ded_pq_ross_revealed = false
VAR pq_ded_pq_ross_seen = false

=== start ===
Sam Ross: Evening.
-> topics

=== topics ===
+ [Not yet.] -> topics
+ [Anything to tell me?] -> nothing
+ [I have what you asked for.] -> hand_over

=== nothing ===
Sam Ross: Not tonight.
-> END

=== hand_over ===
{ pq_ded_pq_ross_handed:
    Ross: I'll take it from here.
    -> END
}
Narrator: You hold out the item.
#quest:ded_pq_ross
{ pq_ded_pq_ross_revealed:
    -> reveal
- else:
    Ross: Good. That helps more than you know.
    -> END
}

=== reveal ===
Sam Ross: You were not meant to bring it to me.
Sam Ross: It was never going to be used for what you thought.
Sam Ross: Tell the others what you like.
Narrator: He walks to the vestry. #set_global:pq_ded_pq_ross_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens here.
=== reveal_replay ===
{ pq_ded_pq_ross_seen:
    -> END
}
-> reveal
