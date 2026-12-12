// S4 quest hand-in. The Narrator line, the choice and the #quest tag read the same for every role:
// only the server's pq_ded_pq_nkem_revealed differs, and only after the hand-in lands.
VAR pq_ded_pq_nkem_handed = false
VAR pq_ded_pq_nkem_revealed = false
VAR pq_ded_pq_nkem_seen = false

=== start ===
Ife Nkem: Evening.
-> topics

=== topics ===
+ [Not yet.] -> topics
+ [Anything to tell me?] -> nothing
+ [I have what you asked for.] -> hand_over

=== nothing ===
Ife Nkem: Not tonight.
-> END

=== hand_over ===
{ pq_ded_pq_nkem_handed:
    Nkem: I'll take it from here.
    -> END
}
Narrator: You hold out the item.
#quest:ded_pq_nkem
{ pq_ded_pq_nkem_revealed:
    -> reveal
- else:
    Nkem: Good. That helps more than you know.
    -> END
}

=== reveal ===
Ife Nkem: You were not meant to bring it to me.
Ife Nkem: It was never going to be used for what you thought.
Ife Nkem: Tell the others what you like.
Narrator: They walk to the vestry. #set_global:pq_ded_pq_nkem_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens here.
=== reveal_replay ===
{ pq_ded_pq_nkem_seen:
    -> END
}
-> reveal
