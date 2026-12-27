// S4 quest hand-in. The Narrator confirm, the choice and the #quest tag read the same for every role.
// The server answers through pq_ded_pq_nkem_handed / _revealed (declared in the scenario's globalVariables);
// the client writes pq_ded_pq_nkem_refused ("" when the hand-in landed, else the refusal code).
// The tag sits on a Narrator line, so the branch below is read only after the answer is in the story.
VAR pq_ded_pq_nkem_handed = false
VAR pq_ded_pq_nkem_revealed = false
VAR pq_ded_pq_nkem_seen = false
VAR pq_ded_pq_nkem_taken = false
VAR pq_ded_pq_nkem_refused = ""
VAR pq_ded_pq_nkem_lost = false
VAR se_intel_pq_hs_vale_w = false // Synced scenario global (hearsay test knot)

=== start ===
{ pq_ded_pq_nkem_lost:
    Ife Nkem: You came at me and lost. I won't hold it against you.
    -> topics
}
Ife Nkem: Evening. I need the door trace from the archive log. #set_global:pq_ded_pq_nkem_taken:true
-> topics

=== topics ===
+ [Not yet.] -> topics
+ [Anything to tell me?] -> nothing
+ {not se_intel_pq_hs_vale_w} [Heard anything about Ada Vale?] -> heard_vale
+ [I have what you asked for.] -> hand_over

=== nothing ===
Ife Nkem: Not tonight.
-> END

=== heard_vale ===
Ife Nkem: Only what someone told me about Ada and the bell. I didn't see it myself. #grant_fact:pq_hs_vale_w
~ se_intel_pq_hs_vale_w = true
Narrator: Hearsay. Noted, unconfirmed.
-> END

=== hand_over ===
{ pq_ded_pq_nkem_handed:
    Ife Nkem: You have already given me that.
    -> END
}
-> give

=== give ===
Narrator: You hold out the trace. #quest:ded_pq_nkem
{ pq_ded_pq_nkem_refused != "":
    -> refused
}
{ pq_ded_pq_nkem_revealed:
    -> reveal
}
Ife Nkem: Thank you. That tells me who was at the archive door.
Ife Nkem: You have been a help tonight.
-> END

=== refused ===
{
- pq_ded_pq_nkem_refused == "kept":
    Ife Nkem: No rush. Come back if you change your mind.
- pq_ded_pq_nkem_refused == "steps":
    Ife Nkem: You have not done what I asked yet. Come back when you have.
- pq_ded_pq_nkem_refused == "item not held":
    Ife Nkem: Where is the trace? Come back when you have it.
- else:
    Narrator: Nothing happens. Try again in a moment.
}
-> END

=== reveal ===
Ife Nkem: Thank you. This trace shows the circle who watched the archive door.
Ife Nkem: The bell has rung. Father Dagon hears his name tonight, and I will be there.
Ife Nkem: Stay up here, if you have any sense.
Narrator: She walks to the vestry. #set_global:pq_ded_pq_nkem_seen:true
-> END

// A reload with the reveal still pending: the scenario's quest_reveal mapping opens a chat here.
=== reveal_replay ===
{ pq_ded_pq_nkem_seen:
    -> END
}
-> reveal
