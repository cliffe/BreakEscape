// First-hit-closes-the-phone probe, voiced call variant (20 Dec 2026, m09 PX postmerge238; modelled on
// test_hidden_hostiles' proof_voice). The call rings from the "Ring the hotline" lever. Answer it, pick
// "Wind him up.": the Ambusher turns hostile mid-call (as m09's "Grab his arm"), his first hit closes the
// phone, and the call is held, then rings again once the fight is quiet. It is not a missed call.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
# speaker:npc
Hotline: Text me if you need anything.
+ [Anything new?]
    # speaker:npc
    Hotline: Nothing yet. Ring me when it matters.
    -> start

=== ring_call ===
// lint: call-knot
# speaker:npc
Hotline: Good, you're there. The ambusher is in the room with you.
-> call_hub

=== call_hub ===
+ [Wind him up.]
    # speaker:npc
    # hostile:ambusher
    Hotline: He is coming for you.
    -> call_hub
+ [Just listen.]
    # speaker:npc
    Hotline: Then listen. This is the middle of the call.
    -> call_hub
+ [Hang up politely.]
    # speaker:npc
    Hotline: Understood. Goodbye.
    #exit_conversation
    -> DONE
