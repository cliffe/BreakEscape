// test_clue_confirm: Owen's guess about Nell is proved wrong by the door log.
VAR se_intel_cc_hs_nell_bay = false

=== owen ===
Morning. What do you need?
-> owen_topics

= owen_topics
+ [Where was Nell last night?] -> owen_about
+ [That's all.] -> owen_leave

= owen_about
Nell? In the loading bay all evening, I'd say. #grant_fact:cc_hs_nell_bay
-> owen_topics

= owen_leave
See you. #exit_conversation
-> owen_topics
