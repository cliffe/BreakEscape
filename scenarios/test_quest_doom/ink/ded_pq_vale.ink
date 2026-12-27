// S4 quest hand-in. The Narrator confirm, the choice and the #quest tag read the same for every role.
// The server answers through pq_ded_pq_vale_handed / _revealed (declared in the scenario's globalVariables);
// the client writes pq_ded_pq_vale_refused ("" when the hand-in landed, else the refusal code).
// The tag sits on a Narrator line, so the branch below is read only after the answer is in the story.
VAR pq_ded_pq_vale_handed = false
VAR pq_ded_pq_vale_revealed = false
VAR pq_ded_pq_vale_seen = false
VAR pq_ded_pq_vale_taken = false
VAR pq_ded_pq_vale_refused = ""
VAR pq_ded_pq_vale_lost = false

=== start ===
{ pq_ded_pq_vale_lost:
    Ada Vale: You came at me and lost. I won't hold it against you.
    -> topics
}
{ pq_ded_pq_vale_handed:
    Ada Vale: Evening. I have my slides back, thank you. #set_global:pq_ded_pq_vale_taken:true
- else:
    Ada Vale: Evening. My slides are in the case, and the laptop has the sign-in. I would like them back. #set_global:pq_ded_pq_vale_taken:true
}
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
    Ada Vale: You have already given me that.
    -> END
}
-> give

=== give ===
Narrator: You hold out the slides. #quest:ded_pq_vale
{ pq_ded_pq_vale_refused != "":
    -> refused
}
{ pq_ded_pq_vale_revealed:
    -> reveal
}
Ada Vale: Thank you. That saves me a night's work.
Ada Vale: I won't forget it.
-> END

=== refused ===
{
- pq_ded_pq_vale_refused == "kept":
    Ada Vale: No rush. Come back if you change your mind.
- pq_ded_pq_vale_refused == "steps":
    Ada Vale: You have not done what I asked yet. Come back when you have.
- pq_ded_pq_vale_refused == "item not held":
    Ada Vale: Where are the slides? Come back when you have them.
- else:
    Narrator: Nothing happens. Try again in a moment.
}
-> END

=== reveal ===
Ada Vale: Thank you. These slides hold the chant the circle has waited a year for.
Ada Vale: The bell has rung. Father Dagon hears his name tonight, and I am reading.
Ada Vale: Stay up here, if you have any sense.
Narrator: She walks to the vestry. #set_global:pq_ded_pq_vale_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens a chat here.
=== reveal_replay ===
{ pq_ded_pq_vale_seen:
    -> END
}
-> reveal
