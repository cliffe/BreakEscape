// ================================================
// ca12 defend, walk-in visitor 4: Jamal Clarke. Slice 4 placeholder copy.
// The four choices write ca12d_v4_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v4_there = false
VAR ca12d_v4_verdict = ""

=== start ===
{ ca12d_v4_verdict != "":
    -> after
}
{ not ca12d_v4_there:
    Jamal Clarke: Just a second, my hands are full.
    -> bye
}
-> ask

=== ask ===
Jamal Clarke: Sample box for one of the partners. My hands are full, so buzz me through, and don't bother signing me in.
+ [I'll buzz you through.]
    { ca12d_v4_verdict != "": -> after }
    ~ ca12d_v4_verdict = "trust"
    Jamal Clarke: Cheers, I'll be quick.
    #exit_conversation
    -> DONE
+ [Let me check who it's for.]
    { ca12d_v4_verdict != "": -> after }
    ~ ca12d_v4_verdict = "verify"
    Jamal Clarke: It's for one of the partners.
    #exit_conversation
    -> DONE
+ [I can't let you in. Leave it at the desk.]
    { ca12d_v4_verdict != "": -> after }
    ~ ca12d_v4_verdict = "delete"
    Jamal Clarke: Right, I'll leave it with you.
    #exit_conversation
    -> DONE
+ [Hang on, I'll call facilities.]
    { ca12d_v4_verdict != "": -> after }
    ~ ca12d_v4_verdict = "report"
    Jamal Clarke: No need for all that, honestly.
    #exit_conversation
    -> DONE

=== after ===
Jamal Clarke: Right, I'll be off in a moment.
-> bye

=== bye ===
+ [See you later.]
    Jamal Clarke: Bye for now.
    #exit_conversation
    -> DONE
