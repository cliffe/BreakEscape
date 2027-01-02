// test_call_after_end: HaX's scripted voiced call at the start. The test is what the phone does after the player
// presses End, so no choice here ends the call.
=== hub ===
+ [Anything else?]
    Nothing yet.
    -> hub

=== briefing_call ===
Two line checks today.
The Test Desk rings first. Decline it, then ring Vector.
Press End when you are ready.
-> say_again

=== say_again ===
+ [Say that again.]
    Decline the Test Desk, then ring Vector. Press End to start.
    -> say_again
