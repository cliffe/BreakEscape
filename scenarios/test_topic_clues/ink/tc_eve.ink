// test_topic_clues: Eve's hub, with the greyed question that opens once her club post is read on the laptop.
VAR tc_mark_eve = false

=== start ===
Oh. It's you.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [About your post on the club page #kind:show #needs:tc_mark_eve] -> mark_talk
+ [Goodbye #kind:leave]
    Do try to contain yourself.
    #exit_conversation
    -> END

=== mark_talk ===
The slipway post? We meet there for the singing. That's all.
-> hub
