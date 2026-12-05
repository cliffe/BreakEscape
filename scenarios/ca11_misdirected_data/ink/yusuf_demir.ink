// ca11-only copy of the shared kit Yusuf ink: the ca11 knots tell the Yusuf-forward story
// (he sent the HR export to the wrong Sam on Monday, owns it, no blame). The shared
// scenarios/_office_kit/ink/yusuf_demir_ambient.ink stays as it is for the other episodes.
VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca11_at_tray = false
VAR kit_ca11_done = false
VAR kit_ca11_room_choice = ""

=== start ===
{ kit_ca11_at_tray && not kit_ca11_done && kit_ca11_room_choice == "":
    -> tray
}
{ kit_defend_done:
    { kit_ep == "ca11": -> ca11 }
}
Yusuf Demir: Morning. I'm Yusuf, I keep an eye on security here. Grab a water if you need one.
-> bye

=== tray ===
Yusuf Demir: This was sat in the shared tray. A care home's resident list, with health notes, and it isn't ours. What do we do with it?
+ [Hand it to Tomasz, the DPO, today.]
    Yusuf Demir: That's the one. He logs where it came from and tells the home the same day. We don't read it or pass it round. #set_global:kit_ca11_room_choice:dpo
    -> tray_done
+ [It's not ours, so put it through the shredder.]
    Yusuf Demir: I'd want to, but then the home never hears it went astray, and whoever had it before us still has it. Tomasz needs to see it first. #set_global:kit_ca11_room_choice:shred
    -> tray_done
+ [Scan it and email it back to the care home yourself.]
    Yusuf Demir: Sending their residents' details back out puts them one more place. Leave it with Tomasz and let him do it properly. #set_global:kit_ca11_room_choice:return
    -> tray_done

=== tray_done ===
Yusuf Demir: I'll walk it over to him now. #set_global:kit_ca11_done:true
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
