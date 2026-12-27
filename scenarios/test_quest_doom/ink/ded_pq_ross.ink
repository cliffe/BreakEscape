// S4 quest hand-in. The Narrator confirm, the choice and the #quest tag read the same for every role.
// The server answers through pq_ded_pq_ross_handed / _revealed (declared in the scenario's globalVariables);
// the client writes pq_ded_pq_ross_refused ("" when the hand-in landed, else the refusal code).
// The tag sits on a Narrator line, so the branch below is read only after the answer is in the story.
VAR pq_ded_pq_ross_handed = false
VAR pq_ded_pq_ross_revealed = false
VAR pq_ded_pq_ross_seen = false
VAR pq_ded_pq_ross_taken = false
VAR pq_ded_pq_ross_refused = ""
VAR pq_ded_pq_ross_lost = false

=== start ===
{ pq_ded_pq_ross_lost:
    Sam Ross: You came at me and lost. I won't hold it against you.
    -> topics
}
Sam Ross: Evening. Bring me my memory stick from the desk, and keep the AV key on you. #set_global:pq_ross_talked:true #set_global:pq_ded_pq_ross_taken:true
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
    Sam Ross: You have already given me that.
    -> END
}
-> give

=== give ===
Narrator: You hold out the stick. #quest:ded_pq_ross
{ pq_ded_pq_ross_refused != "":
    -> refused
}
{ pq_ded_pq_ross_revealed:
    -> reveal
}
Sam Ross: Thank you. That is the recording I needed.
Sam Ross: I owe you one.
-> END

=== refused ===
{
- pq_ded_pq_ross_refused == "kept":
    Sam Ross: No rush. Come back if you change your mind.
- pq_ded_pq_ross_refused == "steps":
    Sam Ross: You have not done what I asked yet. Come back when you have.
- pq_ded_pq_ross_refused == "item not held":
    Sam Ross: Where is the stick? Come back when you have it.
- else:
    Narrator: Nothing happens. Try again in a moment.
}
-> END

=== reveal ===
Sam Ross: Thank you. This stick holds the recording the circle has hunted all year.
Sam Ross: The bell has rung. Father Dagon hears his name tonight, and I will play it.
Sam Ross: Stay up here, if you have any sense.
Narrator: He walks to the vestry. #set_global:pq_ded_pq_ross_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens a chat here.
=== reveal_replay ===
{ pq_ded_pq_ross_seen:
    -> END
}
-> reveal
