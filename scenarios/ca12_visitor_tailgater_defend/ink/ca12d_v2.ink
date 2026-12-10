// ================================================
// ca12 defend, walk-in visitor 2: Abena Asante, a genuine ten o'clock visitor at the desk.
// Slice 3 placeholder copy. The four choices write ca12d_v2_verdict as trust|verify|delete|report, nothing else.
// ================================================

VAR ca12d_v2_there = false
VAR ca12d_v2_verdict = ""

=== start ===
{ ca12d_v2_verdict != "":
    -> after
}
{ not ca12d_v2_there:
    Abena Asante: Hello. I'll wait here a moment.
    -> bye
}
-> ask

=== ask ===
Abena Asante: Morning. I've a ten o'clock with Yasmin Chaudhry. Happy to sign in and wait.
+ [Lovely, sign in here and I'll call Yasmin.]
    { ca12d_v2_verdict != "": -> after }
    ~ ca12d_v2_verdict = "trust"
    Abena Asante: Thank you.
    #exit_conversation
    -> DONE
+ [Let me just check today's list.]
    { ca12d_v2_verdict != "": -> after }
    ~ ca12d_v2_verdict = "verify"
    Abena Asante: Of course.
    #exit_conversation
    -> DONE
+ [Sorry, I can't let you up.]
    { ca12d_v2_verdict != "": -> after }
    ~ ca12d_v2_verdict = "delete"
    Abena Asante: Oh. All right.
    #exit_conversation
    -> DONE
+ [Bear with me, I'll call up.]
    { ca12d_v2_verdict != "": -> after }
    ~ ca12d_v2_verdict = "report"
    Abena Asante: Yes, fine.
    #exit_conversation
    -> DONE

=== after ===
Abena Asante: Thanks. I'll be on my way in a moment.
-> bye

=== bye ===
+ [See you later.]
    Abena Asante: Bye for now.
    #exit_conversation
    -> DONE
