// S4 quest hand-in. The Narrator line, the choice and the #quest tag read the same for every role:
// only the server's pq_ded_pq_vale_revealed differs, and only after the hand-in lands.
VAR pq_ded_pq_vale_handed = false
VAR pq_ded_pq_vale_revealed = false
VAR pq_ded_pq_vale_seen = false

=== start ===
Ada Vale: Evening.
-> topics

=== topics ===
+ [Not yet.] -> topics
+ [Anything to tell me?] -> nothing
+ [I have what you asked for.] -> hand_over

=== nothing ===
Ada Vale: Not tonight.
-> END

=== hand_over ===
{ pq_ded_pq_vale_handed:
    Ada Vale: I'll take it from here.
    -> END
}
Narrator: You hold out the item.
#quest:ded_pq_vale
{ pq_ded_pq_vale_revealed:
    -> reveal
- else:
    Ada Vale: Good. That helps more than you know.
    -> END
}

=== reveal ===
Ada Vale: You were not meant to bring it to me.
Ada Vale: It was never going to be used for what you thought.
Ada Vale: Tell the others what you like.
Narrator: She walks to the vestry. #set_global:pq_ded_pq_vale_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens here.
=== reveal_replay ===
{ pq_ded_pq_vale_seen:
    -> END
}
-> reveal
