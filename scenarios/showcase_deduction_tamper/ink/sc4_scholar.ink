// SC4 "The Vigil": Dr Linnet Vale, visiting scholar (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse,
// no grants, no tags but #verdict:accuse and #exit_conversation). The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc4_scholar = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Dr Linnet Vale: Ah, a new face. Forgive the clutter; I am here to read, not to be looked at.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Dr Linnet Vale: Yes? I was in the middle of a sentence. It was a good one.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the bell records.] -> ask_own
+ {deduction_verdict_sc4_scholar == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Dr Linnet Vale: Somewhere in the library, mostly. I do not account for my evenings to strangers.
Dr Linnet Vale: Scholars keep odd hours. Mine is nobody else's business.
-> hub.topics

=== ask_own ===
Dr Linnet Vale: The bell records are older than this building. Someone rang them before it stood.
Dr Linnet Vale: I came to find out who. So far the answer is a great deal of dust.
-> hub.topics

=== accuse_warn ===
Narrator: Naming a member to the wardens cannot be undone, and the others in the nave will hear of it.
+ [Name them. It can't be undone.] -> accuse
+ [Not yet.] -> hub.topics

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse
Dr Linnet Vale: A name given in a nave. How theatrical. I shall make a note of it.
Dr Linnet Vale: Do not expect me to comment further. I am only a visitor.
-> hub.topics

=== leave ===
Dr Linnet Vale: Then I will go back to my letters. #exit_conversation
-> hub.topics

=== after_close ===
Dr Linnet Vale: The vigil goes down. I shall stay with my books. Good night.
+ [Goodnight.]
    Dr Linnet Vale: Goodnight. #exit_conversation
    -> after_close
