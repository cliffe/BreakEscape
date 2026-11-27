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
    Yusuf Demir: That Monday email was mine, the whole HR export to the wrong Sam. Telling Tomasz with me the same day is what let Payroll undo the bank change before Friday.
- else:
    Yusuf Demir: That Monday email was mine, the whole HR export to the wrong Sam. I asked if a deleted file still needed telling. It did, and nobody told Tomasz in time.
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

=== ca11_react ===
{ kit_key_caught:
    Yusuf Demir: Glad we said it the same day. The address book put two Sams one line apart, and that is what gets fixed. #delivery: steady, relieved
- else:
    Yusuf Demir: A deleted file felt finished to me, and it wasn't. The address book put two Sams one line apart, and the slip was mine to own. #delivery: steady, rueful
}
-> bye
