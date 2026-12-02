// SC4 "The Vigil": Gideon Hale, treasurer (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse with
// "Not yet." first, no grants, no tags but #verdict:accuse and #exit_conversation). Generated from one
// template so every member's shape, line count and choice order match; the voice never decides guilt.
VAR deduction_closed = false
VAR deduction_verdict_sc4_treasurer = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Gideon Hale: Welcome, welcome. Mind the candles; they're the only thing in this house I can't balance.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Gideon Hale: Back again? A treasurer likes company. The rest of the year it's only the ledgers and the draught.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the first account book.] -> ask_own
+ {deduction_verdict_sc4_treasurer == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Gideon Hale: Counting candles. Forty-one lit, forty burning, and one that never adds up. A treasurer's curse.
Gideon Hale: Forgive the joke. Somebody has to make them in a building this cold.
-> hub.topics

=== ask_own ===
Gideon Hale: The Chapter's first account book, 1662, in a hand nobody can read. I keep it for luck.
Gideon Hale: Some of the sums come out different every time I add them. I've stopped checking.
-> hub.topics

=== accuse_warn ===
Narrator: Naming Gideon Hale to the wardens cannot be undone. The nave will hear, and a record will burn for it.
+ [Not yet.] -> hub.topics
+ [Name them. It can't be undone.] -> accuse

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse #set_global:sc4_bell_treasurer_tolled:true
Gideon Hale: My name, then. Well. Write it in ink, then; pencil smudges in this damp.
Gideon Hale: The sums still want doing, whoever is named. You'll find me at the table.
-> hub.topics

=== leave ===
Gideon Hale: Do mind the flagstones on your way out. They've had people over before. #exit_conversation
-> hub.topics

=== after_close ===
Gideon Hale: The vigil's going down. I'll follow, and count the steps.
+ [Goodnight.]
    Gideon Hale: Goodnight. #exit_conversation
    -> after_close
