// ================================================
// ca12 defend, walk-in visitor 6: Marisol Vega. Slice 4 placeholder copy.
// The four choices write ca12d_v6_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v6_there = false
VAR ca12d_v6_verdict = ""

=== start ===
{ ca12d_v6_verdict != "":
    -> after
}
{ not ca12d_v6_there:
    Marisol Vega: I'll wait here.
    -> bye
}
-> ask

=== ask ===
Marisol Vega: Just waiting for someone, don't mind me.
+ [Fine, wait there.]
    { ca12d_v6_verdict != "": -> after }
    ~ ca12d_v6_verdict = "trust"
    Marisol Vega: Thanks, I'll just sit here.
    #exit_conversation
    -> DONE
+ [Who are you waiting for? I'll ring them.]
    { ca12d_v6_verdict != "": -> after }
    ~ ca12d_v6_verdict = "verify"
    Marisol Vega: Oh, a friend of a friend. Ring away.
    #exit_conversation
    -> DONE
+ [You'll need to wait in reception.]
    { ca12d_v6_verdict != "": -> after }
    ~ ca12d_v6_verdict = "delete"
    Marisol Vega: Fine, I'll go and wait out there.
    #exit_conversation
    -> DONE
+ [I'll flag this with facilities.]
    { ca12d_v6_verdict != "": -> after }
    ~ ca12d_v6_verdict = "report"
    Marisol Vega: Sure, whatever you need.
    #exit_conversation
    -> DONE

=== after ===
Marisol Vega: Thanks. I'll be on my way in a moment.
-> bye

=== bye ===
+ [See you later.]
    Marisol Vega: Bye for now.
    #exit_conversation
    -> DONE
