// test_call_third_party: Agent Vector's voiced call. Agent HaX cuts in mid-call (a registered
// character, with a headshot); Vector then speaks again. The call header must follow the speaker:
// Vector, then HaX with "(on the line)", then Vector. Each state ends on a choice, so the header
// can be checked while the call rests: the first choice shows HaX, the second shows Vector.
=== hub ===
+ [Anything else?]
    Agent Vector: Nothing yet.
    -> hub

=== cut_in_call ===
Agent Vector: This is Vector. I have the manifest, and it does not match the dock log.
Narrator: The line crackles.
Agent HaX: Vector, hold that thought. Someone on this line should not be.
+ [Who is that on the line?]
    Agent HaX: It is HaX. Let Vector finish.
    Agent Vector: HaX is right. The manifest lists twelve crates. The dock log shows eleven.
    -> wrap_up

=== wrap_up ===
+ [Noted. Ending the call.]
    Agent Vector: Good. Out.
    #exit_conversation
    -> DONE
