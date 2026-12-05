// test_timer_system: HaX on the phone. A plain hub, so a tester can sit in a phone chat
// while a waitUntilIdle timer comes due.
=== start ===
Agent. Take your time, I am here.
-> hub

=== hub ===
+ [Wait here a moment]
    Fine. I'll hold the line.
    -> hub
+ [That's all for now]
    Copy that.
    #exit_conversation
    -> hub
