// SC4 "The Vigil": Gideon Hale, treasurer (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse,
// no grants, no tags but #verdict:accuse and #exit_conversation). The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc4_treasurer = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Gideon Hale: Welcome, welcome. Mind the candles. They are the only thing in this house I cannot balance.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Gideon Hale: Back for the books? Treasurers like company. It is the rest of the year we are lonely.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the first account book.] -> ask_own
+ {deduction_verdict_sc4_treasurer == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Gideon Hale: Counting candles, mostly. A treasurer who cannot count candles is no treasurer.
Gideon Hale: Forgive the joke. The candles forgive me. Mostly.
-> hub.topics

=== ask_own ===
Gideon Hale: The Chapter's first account book, 1662, in a hand nobody can read. I keep it for luck.
Gideon Hale: Keeping it is the only part of the job that is not arithmetic.
-> hub.topics

=== accuse_warn ===
Narrator: Naming a member to the wardens cannot be undone, and the others in the nave will hear of it.
+ [Name them. It can't be undone.] -> accuse
+ [Not yet.] -> hub.topics

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse
Gideon Hale: A name for the wardens? I see. Well, my books are in order, whatever else is not.
Gideon Hale: I will say nothing more. Not a farthing's worth.
-> hub.topics

=== leave ===
Gideon Hale: Do mind the candles on your way out. #exit_conversation
-> hub.topics

=== after_close ===
Gideon Hale: The vigil goes down, and so do the books. Good night.
+ [Goodnight.]
    Gideon Hale: Goodnight. #exit_conversation
    -> after_close
