// ================================================
// ca12 defend, walk-in visitor 3: Ray Dobbs. Slice 4 placeholder copy.
// The four choices write ca12d_v3_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v3_there = false
VAR ca12d_v3_verdict = ""

=== start ===
{ ca12d_v3_verdict != "":
    -> after
}
{ not ca12d_v3_there:
    Ray Dobbs: Just getting my bearings.
    -> bye
}
-> ask

=== ask ===
Ray Dobbs: Annual check, five minutes in your comms room. I can let myself in.
+ [Comms room's through there.]
    { ca12d_v3_verdict != "": -> after }
    ~ ca12d_v3_verdict = "trust"
    Ray Dobbs: Cheers. Won't take long.
    #exit_conversation
    -> DONE
+ [Who booked the check? I'll ring them.]
    { ca12d_v3_verdict != "": -> after }
    ~ ca12d_v3_verdict = "verify"
    Ray Dobbs: Go ahead, it'll be on the schedule somewhere.
    #exit_conversation
    -> DONE
+ [Not without a booking, sorry.]
    { ca12d_v3_verdict != "": -> after }
    ~ ca12d_v3_verdict = "delete"
    Ray Dobbs: That's a shame. I'll come back another time.
    #exit_conversation
    -> DONE
+ [Wait here, I'll get facilities.]
    { ca12d_v3_verdict != "": -> after }
    ~ ca12d_v3_verdict = "report"
    Ray Dobbs: Fine, ring whoever you like.
    #exit_conversation
    -> DONE

=== after ===
Ray Dobbs: I'll be on my way in a moment.
-> bye

=== bye ===
+ [See you later.]
    Ray Dobbs: Bye for now.
    #exit_conversation
    -> DONE
