// SC4 "The Vigil": Hester Crane, choir mistress (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse,
// no grants, no tags but #verdict:accuse and #exit_conversation). The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc4_choir = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Hester Crane: Good evening. You are the visitor from the wardens. Do sit; the stalls are cold.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Hester Crane: Back again? The plainsong will not rehearse itself.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the plainsong.] -> ask_own
+ {deduction_verdict_sc4_choir == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Hester Crane: About the choir loft. I do not account for my evenings to visitors.
Hester Crane: Ask the stalls. They keep better count than I do.
-> hub.topics

=== ask_own ===
Hester Crane: I have rehearsed this plainsong since Easter. Eleven verses, and the last one never sits right.
Hester Crane: Tonight it will, or the bell will have something to say about it.
-> hub.topics

=== accuse_warn ===
Narrator: Naming a member to the wardens cannot be undone, and the others in the nave will hear of it.
+ [Name them. It can't be undone.] -> accuse
+ [Not yet.] -> hub.topics

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse
Hester Crane: So. A name given, and I am no wiser which. How very like the wardens.
Hester Crane: Well. The candles will not mind either way.
-> hub.topics

=== leave ===
Hester Crane: Then I will return to my music. #exit_conversation
-> hub.topics

=== after_close ===
Hester Crane: The vigil goes down, and so do I. Good night.
+ [Goodnight.]
    Hester Crane: Goodnight. #exit_conversation
    -> after_close
