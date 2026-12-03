// SC4 "The Vigil": Dr Linnet Vale, visiting scholar (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse with
// "Not yet." first, no grants, no tags but #verdict:accuse and #exit_conversation). Generated from one
// template so every member's shape, line count and choice order match; the voice never decides guilt.
VAR deduction_closed = false
VAR deduction_verdict_sc4_scholar = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Dr Linnet Vale: Ah. A new face. Forgive the clutter; I'm here to read, not to be read.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Dr Linnet Vale: Yes? I was in the middle of a sentence. It was going rather well.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the bell records.] -> ask_own
+ {deduction_verdict_sc4_scholar == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Dr Linnet Vale: Somewhere in the library, mostly. I do not account for my evenings to strangers.
Dr Linnet Vale: The stacks are cold and the lamps are poor. That is all the account they get.
-> hub.topics

=== ask_own ===
Dr Linnet Vale: The bell records are older than this building. Someone was ringing changes here before the first stone was laid.
Dr Linnet Vale: I came to find out who. So far the answer is a great deal of dust.
-> hub.topics

=== accuse_warn ===
Narrator: Naming Dr Linnet Vale to the wardens cannot be undone. The nave will hear, and a record will burn for it.
+ [Not yet.] -> hub.topics
+ [Name them. It can't be undone.] -> accuse

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse #set_global:sc4_bell_scholar_tolled:true
Dr Linnet Vale: My name, then. How theatrical; a nave suits it. It will make a fine footnote.
Dr Linnet Vale: The records have outlived worse accusers. You'll find me among them.
-> hub.topics

=== leave ===
Dr Linnet Vale: Then back to the records. They've waited three hundred years; they can wait for me. #exit_conversation
-> hub.topics

=== after_close ===
Dr Linnet Vale: The vigil's going down. I'll follow, for the records' sake.
+ [Goodnight.]
    Dr Linnet Vale: Goodnight. #exit_conversation
    -> after_close
