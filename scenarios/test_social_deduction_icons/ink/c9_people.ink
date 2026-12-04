// Icon board fixture C9: the lodge members and the guard. One knot per person (currentKnot): a line, then the
// accusation with a "Not yet" first. They grant nothing; the board and the objects carry the clues.
VAR deduction_closed = false
VAR deduction_verdict_c9_ash = ""
VAR deduction_verdict_c9_birch = ""
VAR deduction_verdict_c9_cedar = ""
VAR deduction_verdict_c9_dune = ""
VAR deduction_verdict_c9_elm = ""

=== ash ===
Ash Rowan: The ledger? I have been on the books all night. Ask the archive.
-> ash_topics

= ash_topics
+ {deduction_verdict_c9_ash == "" and not deduction_closed} [You took the ledger.] -> ash_check
+ [Leave it there.] -> ash_leave

=== ash_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> ash.ash_topics
+ {deduction_verdict_c9_ash == "" and not deduction_closed} [Say it. This can't be taken back.] -> ash_accuse

=== ash_accuse ===
Narrator: You tell Ash Rowan they took the ledger. #verdict:accuse
Ash Rowan: Think what you like. #exit_conversation
-> ash.ash_topics

=== ash_leave ===
Ash Rowan: Mind the steps on your way out. #exit_conversation
-> ash.ash_topics

=== birch ===
Bea Birch: Do not look at me. I only signed for the key, like the log says.
-> birch_topics

= birch_topics
+ {deduction_verdict_c9_birch == "" and not deduction_closed} [You took the ledger.] -> birch_check
+ [Leave it there.] -> birch_leave

=== birch_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> birch.birch_topics
+ {deduction_verdict_c9_birch == "" and not deduction_closed} [Say it. This can't be taken back.] -> birch_accuse

=== birch_accuse ===
Narrator: You tell Bea Birch they took the ledger. #verdict:accuse
Bea Birch: Think what you like. #exit_conversation
-> birch.birch_topics

=== birch_leave ===
Bea Birch: Mind the steps on your way out. #exit_conversation
-> birch.birch_topics

=== cedar ===
Cal Cedar: The terrace has the best air. I am not moving for anyone.
-> cedar_topics

= cedar_topics
+ {deduction_verdict_c9_cedar == "" and not deduction_closed} [You took the ledger.] -> cedar_check
+ [Leave it there.] -> cedar_leave

=== cedar_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> cedar.cedar_topics
+ {deduction_verdict_c9_cedar == "" and not deduction_closed} [Say it. This can't be taken back.] -> cedar_accuse

=== cedar_accuse ===
Narrator: You tell Cal Cedar they took the ledger. #verdict:accuse
Cal Cedar: Think what you like. #exit_conversation
-> cedar.cedar_topics

=== cedar_leave ===
Cal Cedar: Mind the steps on your way out. #exit_conversation
-> cedar.cedar_topics

=== dune ===
Dee Dune: I never leave the hall. Somebody has to mind the door.
-> dune_topics

= dune_topics
+ {deduction_verdict_c9_dune == "" and not deduction_closed} [You took the ledger.] -> dune_check
+ [Leave it there.] -> dune_leave

=== dune_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> dune.dune_topics
+ {deduction_verdict_c9_dune == "" and not deduction_closed} [Say it. This can't be taken back.] -> dune_accuse

=== dune_accuse ===
Narrator: You tell Dee Dune they took the ledger. #verdict:accuse
Dee Dune: Think what you like. #exit_conversation
-> dune.dune_topics

=== dune_leave ===
Dee Dune: Mind the steps on your way out. #exit_conversation
-> dune.dune_topics

=== elm ===
Eve Elm: Mo will tell you where I was. He tells everyone everything.
-> elm_topics

= elm_topics
+ {deduction_verdict_c9_elm == "" and not deduction_closed} [You took the ledger.] -> elm_check
+ [Leave it there.] -> elm_leave

=== elm_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> elm.elm_topics
+ {deduction_verdict_c9_elm == "" and not deduction_closed} [Say it. This can't be taken back.] -> elm_accuse

=== elm_accuse ===
Narrator: You tell Eve Elm they took the ledger. #verdict:accuse
Eve Elm: Think what you like. #exit_conversation
-> elm.elm_topics

=== elm_leave ===
Eve Elm: Mind the steps on your way out. #exit_conversation
-> elm.elm_topics

=== guard ===
Lodge guard: You pressed the alarm. Now you can explain it to me. #exit_conversation
-> DONE
