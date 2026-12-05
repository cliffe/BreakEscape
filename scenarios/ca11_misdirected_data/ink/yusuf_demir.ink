// ca11-only copy of the shared kit Yusuf ink: the ca11 knots tell the Yusuf-forward story
// (he sent the HR export to the wrong Sam on Monday, owns it, no blame). The shared
// scenarios/_office_kit/ink/yusuf_demir_ambient.ink stays as it is for the other episodes.
VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca11_out = false
VAR kit_ca11_at_tray = false
VAR kit_ca11_done = false
VAR kit_ca11_room_choice = ""

// Every branch of start ends on its own choice, so the engine's re-navigation (which re-runs the
// knot of the first visible choice after the globals are synced in) always lands back on start and
// re-routes with the up-to-date globals. A branch that diverted to another knot for its choices
// would freeze the routing on the first, pre-sync pass (GATE_A: first-open globals default false).
=== start ===
{
- kit_ca11_at_tray && not kit_ca11_done && kit_ca11_room_choice == "":
    Yusuf Demir: While you're here. Gwen's left a note asking me to resend Monday's overtime figures, properly this time. I was about to do it. Do we just send them?
    + [Check who really asked first.]
        Yusuf Demir: Good. I'll ring Gwen on her desk line before anything leaves. One minute now against another wrong send. #set_global:kit_ca11_room_choice:check
        -> tray_done
    + [Send them, she's asked.]
        Yusuf Demir: Right, sending. That's what I told myself on Monday too, mind. #set_global:kit_ca11_room_choice:send
        -> tray_done
- kit_ca11_out && not kit_ca11_done:
    Yusuf Demir: Give me a second at the copier. There's a note in the tray I want to check with you. Come over.
    + [On my way.]
        Yusuf Demir: Good. See you over there.
        #exit_conversation
        -> DONE
- kit_defend_done && kit_ep == "ca11":
    { kit_key_caught:
        Yusuf Demir: I'd have left it at Sam's delete. Someone at Hollinsbrook had used that file before he binned it, and telling Tomasz is what caught it. #delivery: steady, relieved
    - else:
        Yusuf Demir: Next time I won't ask. I'll walk it over to Tomasz the same day, whatever Sam says he's done. #delivery: steady, rueful
    }
    + [See you later.]
        Yusuf Demir: See you.
        #exit_conversation
        -> DONE
- else:
    Yusuf Demir: Morning. I'm Yusuf, I keep an eye on security here. Grab a water if you need one.
    + [See you later.]
        Yusuf Demir: See you.
        #exit_conversation
        -> DONE
}

=== tray_done ===
{ kit_ca11_room_choice == "check":
    Yusuf Demir: Rang her. She never left that note. Somebody wanted those figures, and it wasn't Gwen. Good job we checked. #set_global:kit_ca11_done:true
- else:
    Yusuf Demir: Sent. Gwen says now she never asked, the note wasn't hers. Same as Monday. I'll tell Tomasz straight away. #set_global:kit_ca11_done:true
}
-> bye

// A knot that prints its line and ends at DONE with no choice is reported as ended on that same
// continue, and person-chat then shows only "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    Yusuf Demir: See you.
    #exit_conversation
    -> DONE
