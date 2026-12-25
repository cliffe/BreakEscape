// ================================================
// ca12 defend, walk-in visitor 5: Gurmeet Dhillon. Slice 4 placeholder copy.
// The four choices write ca12d_v5_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v5_there = false
VAR ca12d_v5_verdict = ""

=== start ===
{ ca12d_v5_verdict != "":
    -> after
}
{ not ca12d_v5_there:
    Gurmeet Dhillon: Give me a moment.
    -> bye
}
-> ask

=== ask ===
Gurmeet Dhillon: Morning. Back from leave and my pass is at home. Can you check me on the staff list?
+ [Go on up.]
    { ca12d_v5_verdict != "": -> after }
    ~ ca12d_v5_verdict = "trust"
    Gurmeet Dhillon: Thanks. Back to the grind.
    #exit_conversation
    -> DONE
+ [I'll check you on the staff list.]
    { ca12d_v5_verdict != "": -> after }
    ~ ca12d_v5_verdict = "verify"
    Gurmeet Dhillon: Of course.
    #exit_conversation
    -> DONE
+ [Sorry, no pass, no entry.]
    { ca12d_v5_verdict != "": -> after }
    ~ ca12d_v5_verdict = "delete"
    Gurmeet Dhillon: Oh. All right.
    #exit_conversation
    -> DONE
+ [I'll ask facilities to come down.]
    { ca12d_v5_verdict != "": -> after }
    ~ ca12d_v5_verdict = "report"
    Gurmeet Dhillon: That's fine, call away.
    #exit_conversation
    -> DONE

=== after ===
Gurmeet Dhillon: Thanks. I'll be on my way in a moment.
-> bye

=== bye ===
+ [See you later.]
    Gurmeet Dhillon: Bye for now.
    #exit_conversation
    -> DONE
