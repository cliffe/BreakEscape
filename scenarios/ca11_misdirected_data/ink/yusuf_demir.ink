// ca11-only copy of the shared kit Yusuf ink: the ca11 knots tell the Yusuf-forward story
// (he sent the HR export to the wrong Sam on Monday, owns it, no blame). The shared
// scenarios/_office_kit/ink/yusuf_demir_ambient.ink stays as it is for the other episodes.
VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false

=== start ===
{ kit_defend_done:
    { kit_ep == "ca11": -> ca11 }
}
Yusuf Demir: Morning. I'm Yusuf, I keep an eye on security here. Grab a water if you need one.
-> bye

=== ca11 ===
{ kit_key_caught:
    Yusuf Demir: I'd have left it at Sam's delete. Someone at Hollinsbrook had used that file before he binned it, and telling Tomasz is what caught it. #delivery: steady, relieved
- else:
    Yusuf Demir: Next time I won't ask. I'll walk it over to Tomasz the same day, whatever Sam says he's done. #delivery: steady, rueful
}
-> bye

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    Yusuf Demir: See you.
    #exit_conversation
    -> DONE
