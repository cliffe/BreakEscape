// ================================================
// ca12 defend, walk-in visitor 1: Salma Khoury. Slice 4 placeholder copy.
// The four choices write ca12d_v1_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v1_there = false
VAR ca12d_v1_verdict = ""
VAR kit_ca12_slip_there = false  // Synced scenario global (full shell only; false in the twin)
VAR kit_ca12_slip_gone = false  // Synced scenario global (full shell only; false in the twin)

=== start ===
{ ca12d_v1_verdict != "":
    -> after
}
{ not ca12d_v1_there:
    Salma Khoury: Hold on a moment.
    -> bye
}
-> ask

=== ask ===
Salma Khoury: Cheers, I'm with them.
+ [Fine, go on through.]
    { ca12d_v1_verdict != "": -> after }
    ~ ca12d_v1_verdict = "trust"
    Salma Khoury: Cheers.
    #exit_conversation
    -> DONE
+ [Hang on, let me check today's list.]
    { ca12d_v1_verdict != "": -> after }
    ~ ca12d_v1_verdict = "verify"
    Salma Khoury: Er, all right. I'll wait.
    #exit_conversation
    -> DONE
+ [Sorry, you can't come through without a pass.]
    { ca12d_v1_verdict != "": -> after }
    ~ ca12d_v1_verdict = "delete"
    Salma Khoury: Right. Fair enough.
    #exit_conversation
    -> DONE
+ [Excuse me a sec.]
    { ca12d_v1_verdict != "": -> after }
    ~ ca12d_v1_verdict = "report"
    Salma Khoury: Is there a problem?
    #exit_conversation
    -> DONE

=== after ===
// The slip scene: she is back at the spare desk after the desk round. She is the attacker's pretext and does not confess.
{ kit_ca12_slip_there && not kit_ca12_slip_gone:
    Salma Khoury: I was told someone would collect me.
    -> bye
}
Salma Khoury: Right. I'll get out of your way.
-> bye

=== bye ===
+ [See you later.]
    Salma Khoury: Bye for now.
    #exit_conversation
    -> DONE
