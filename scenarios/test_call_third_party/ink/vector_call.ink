// test_call_third_party: Agent Vector's voiced call. Agent HaX cuts in mid-call (a registered
// character, with a headshot); Vector then speaks again. The call header must follow the speaker:
// Vector, then HaX with "(on the line)", then Vector.

=== hub ===
+ [Anything else?]
    Agent Vector: Nothing yet.
    -> hub

=== cut_in_call ===
Agent Vector: This is Vector. I have the manifest, and it does not match the dock log.
Agent HaX: Vector, hold that thought. Someone is on this line who should not be.
Narrator: The line crackles, then settles.
Agent Vector: HaX, you are on my call. Fine. Stay.
- (opts)
+ [Who else is listening?]
    Agent HaX: Only me. For now.
    Agent Vector: Then we talk fast.
    -> after_cut
+ [Carry on, Vector.]
    Agent Vector: Right. Where was I.
    -> after_cut

=== after_cut ===
Agent Vector: The manifest lists twelve crates. The dock log shows eleven.
+ [Noted. Ending the call.]
    Agent Vector: Good. Out.
    #exit_conversation
    -> DONE
