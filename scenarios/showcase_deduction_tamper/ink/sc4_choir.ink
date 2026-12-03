// SC4 "The Vigil": Hester Crane, choir mistress (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse with
// "Not yet." first, no grants, no tags but #verdict:accuse and #exit_conversation). Generated from one
// template so every member's shape, line count and choice order match; the voice never decides guilt.
VAR deduction_closed = false
VAR deduction_verdict_sc4_choir = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Hester Crane: Good evening. You'll be the wardens' visitor. Sit if you must; the stalls are cold, and so is the music.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Hester Crane: Again? The plainsong does not rehearse itself, whatever the choir believes.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the plainsong.] -> ask_own
+ {deduction_verdict_sc4_choir == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Hester Crane: About the choir loft. I do not account for my evenings to visitors.
Hester Crane: The loft is draughty and the candles gutter. That is all the account it needs.
-> hub.topics

=== ask_own ===
Hester Crane: Eleven verses, rehearsed since Easter. The last one ends a note lower than it starts, and nobody can tell me why.
Hester Crane: Tonight it will sit right. The stone hums back at the low notes, if you listen.
-> hub.topics

=== accuse_warn ===
Narrator: Naming Hester Crane to the wardens cannot be undone. The nave will hear, and a record will burn for it.
+ [Not yet.] -> hub.topics
+ [Name them. It can't be undone.] -> accuse

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse #set_global:sc4_bell_choir_tolled:true
Hester Crane: My name, then. Well. The wardens may write it down; I shan't sing it for them.
Hester Crane: I have eleven verses to finish. You'll find me in the loft.
-> hub.topics

=== leave ===
Hester Crane: Then I'll return to my music. Close the loft door; it sings if you don't. #exit_conversation
-> hub.topics

=== after_close ===
Hester Crane: The vigil is going down. I shall follow the candles.
+ [Goodnight.]
    Hester Crane: Goodnight. #exit_conversation
    -> after_close
