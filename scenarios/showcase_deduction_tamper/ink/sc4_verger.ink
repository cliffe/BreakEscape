// SC4 "The Vigil": Bertram Oakes, verger, who keeps the minutes (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse,
// no grants, no tags but #verdict:accuse and #exit_conversation). The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc4_verger = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Bertram Oakes: Evening. Mind the flagstones; I have been patching round them for years.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Bertram Oakes: You again. The roof will not mend itself.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the chapter-house roof.] -> ask_own
+ {deduction_verdict_sc4_verger == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Bertram Oakes: Where does a verger ever go? Is that a crime now?
Bertram Oakes: I keep the keys and the minutes. Ask them, not me.
-> hub.topics

=== ask_own ===
Bertram Oakes: Thirty years I have patched that roof. Every winter it finds a new place to leak.
Bertram Oakes: The Chapter calls it heritage. I call it a bucket.
-> hub.topics

=== accuse_warn ===
Narrator: Naming a member to the wardens cannot be undone, and the others in the nave will hear of it.
+ [Name them. It can't be undone.] -> accuse
+ [Not yet.] -> hub.topics

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse
Bertram Oakes: A name, is it? Well. I have been called worse by better.
Bertram Oakes: I will say nothing more, and the roof will say nothing at all.
-> hub.topics

=== leave ===
Bertram Oakes: Mind the buckets on your way out. #exit_conversation
-> hub.topics

=== after_close ===
Bertram Oakes: The vigil goes down. I will lock up behind it. Good night.
+ [Goodnight.]
    Bertram Oakes: Goodnight. #exit_conversation
    -> after_close
