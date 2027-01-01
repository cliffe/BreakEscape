// test_casebook_book: each suspect passes on one thing about the other. Both are hearsay, never proof.
// Ravi's is proved false by the two-clue note; Jude's is backed by what Ines saw.
VAR se_intel_ok_hs_marlow_hall = false
VAR se_intel_ok_hs_sethi_key = false

=== marlow ===
Busy morning. What do you need?
-> marlow_topics

= marlow_topics
+ [What do you know about Ravi?] -> marlow_about
+ [That's all.] -> marlow_leave

= marlow_about
Ravi? She had the store-room key last night, I'd say. #grant_fact:ok_hs_sethi_key
-> marlow_topics

= marlow_leave
See you. #exit_conversation
-> marlow_topics

=== sethi ===
Busy morning. What do you need?
-> sethi_topics

= sethi_topics
+ [What do you know about Jude?] -> sethi_about
+ [That's all.] -> sethi_leave

= sethi_about
Jude? In the front hall all evening, I reckon. #grant_fact:ok_hs_marlow_hall
-> sethi_topics

= sethi_leave
See you. #exit_conversation
-> sethi_topics
