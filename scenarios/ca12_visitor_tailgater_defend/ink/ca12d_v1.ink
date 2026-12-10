// ================================================
// ca12 defend, walk-in visitor 1: Salma Khoury. Slice 4 placeholder copy.
// The four choices write ca12d_v1_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v1_there = false
VAR ca12d_v1_verdict = ""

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
+ [Sorry, can I see your pass?]
    { ca12d_v1_verdict != "": -> after }
    ~ ca12d_v1_verdict = "verify"
    Salma Khoury: Er, it's in my bag somewhere.
    #exit_conversation
    -> DONE
+ [You'll need to sign in at the desk first.]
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
Salma Khoury: Right. I'll get out of your way.
-> bye

=== bye ===
+ [See you later.]
    Salma Khoury: Bye for now.
    #exit_conversation
    -> DONE
