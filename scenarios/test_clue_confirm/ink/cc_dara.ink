// test_clue_confirm: Dara repeats the store-key clue the key book gives. Every choice stays on offer.
VAR se_intel_cc_nell_has = false

=== dara ===
Morning. What do you need?
-> dara_topics

= dara_topics
+ [Who had the store key?] -> dara_key
+ [That's all.] -> dara_leave

= dara_key
Nell Hart signed out the store key last night. I watched it happen. #grant_fact:cc_nell_has
-> dara_topics

= dara_leave
Right you are. #exit_conversation
-> dara_topics
