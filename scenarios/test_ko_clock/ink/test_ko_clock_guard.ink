// test_ko_clock: the guard who calls out when the test clock runs out.
// Engine check only: the bark comes from an event mapping on ko_clock_done.

=== start ===
#speaker:test_guard
Keep an eye on that clock. When it runs out, I'll say so.
-> hub

=== hub ===
+ [Will do.]
    #speaker:test_guard
    Good. I'll be here.
    #exit_conversation
    -> hub
