// test_clue_confirm: Nell's guess about Owen is backed by the camera still.
VAR se_intel_cc_hs_owen_bay = false

=== nell ===
Morning. What do you need?
-> nell_topics

= nell_topics
+ [Where was Owen last night?] -> nell_about
+ [That's all.] -> nell_leave

= nell_about
Owen? Out in the loading bay, I think. #grant_fact:cc_hs_owen_bay
-> nell_topics

= nell_leave
See you. #exit_conversation
-> nell_topics
