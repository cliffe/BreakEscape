// test_ending_warning_once, phone shape (m01 "ready for debrief"): a text-thread choice places an outgoing call whose
// menu is "Go ahead. #ending_check" / "Not yet.". The call menu is hidden while the warning is up; "Keep going"
// leaves "Not yet." live and the call menu is not asked about twice in one visit.
=== start ===
HaX here. Ring me when you are ready for the debrief.
-> hub

=== hub ===
+ [Operation resolved, I am ready for the debrief.]
    #place_call:debrief_call
    -> DONE
+ [Nothing for now.]
    Copy.
    #exit_conversation
    -> DONE

=== debrief_call ===
// lint: call-knot
HaX on the line. Shall we do the debrief?
+ [Go ahead. #ending_check]
    # set_global:wrapped:true
    Right. From the top.
    #exit_conversation
    -> DONE
+ [Not yet.]
    Good. Off you go.
    #exit_conversation
    -> DONE
