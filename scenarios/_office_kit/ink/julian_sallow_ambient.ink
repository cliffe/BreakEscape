VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
// Default true on purpose: a save made before this global existed never declares it, so the story keeps the
// default and the let-in lines stay off. A new game declares it false, and the round save sets it.
VAR kit_ca12_hivis_caught = true
VAR kit_caught = false
VAR kit_ca04_vm_caught = false
// Default "open" (not "") on purpose: the validator's "read but never set" check skips non-false/0/"" defaults,
// so the attack and fallback shells (which never declare this global) gain no warning. The twin declares it "";
// its sync overwrites the ink default harmlessly. Set to "trust" only while visitor 1 (the tailgater) is let in
// live during the desk (before the kiosk save), so Julian reacts in the room. Test == "trust", never == "".
VAR ca12d_v1_verdict = "open"

=== start ===
{ not kit_defend_done && ca12d_v1_verdict == "trust":
    -> ca12_let_in
}
{ kit_defend_done:
    { kit_ep == "ca12": -> ca12 }
    { kit_ep == "ca04": -> ca04 }
}
Julian Sallow: Mind the model on the table.
-> bye

// Live reaction while visitor 1 (the tailgater) is loose during the desk.
// Plays only once she has been let in with a trust, and only before the kiosk save (not kit_defend_done).
=== ca12_let_in ===
Julian Sallow: Someone followed a colleague in through the badge door without badging. Did anyone get the visitor's name?
+ [No, I waved her through.]
    Julian Sallow: Next time ask to see a pass, or ring facilities before she's past the desk.
    -> bye
+ [See you later.]
    Julian Sallow: Right. I'll ask around.
    #exit_conversation
    -> DONE

=== ca12 ===
// The let-in cost shows here, once the round is saved (kit_defend_done); before that the answers are unset, not "let in".
// kit_key_caught is the tailgater (followed a colleague through the badge door); kit_ca12_hivis_caught is the hi-vis
// "inspector". A2: the tailgater branch replaces the old "Kettle's calling" line, and when both got in one line covers both.
// Priority: tailgater in (with a line for both-in and tailgater-only), then hi-vis only, then the clean/pre-save fallback.
{ kit_defend_done && not kit_key_caught:
    { not kit_ca12_hivis_caught:
        Julian Sallow: Two strangers reached the floor today. One followed a colleague through the badge door, one wore a hi-vis jacket. Facilities are walking them both out. Checking passes at the desk would have stopped it.
    - else:
        Julian Sallow: The visitor who followed a colleague through the badge door turned up at a spare desk. Facilities are walking them out. A quick look at a pass would have stopped it.
    }
- else:
    { kit_defend_done && not kit_ca12_hivis_caught:
        Julian Sallow: Someone was wandering the studio earlier, with our screens and our network in reach.
    - else:
        Julian Sallow: {kit_key_caught: Glad the gate held. Most of what's on my desk is client work.|Kettle's calling. Time for a brew, I think.}
    }
}
-> bye

=== ca04 ===
{ kit_key_caught:
    { kit_caught:
        Julian Sallow: Good instinct. A voicemail is no way to approve a payment.
    - else:
        { kit_ca04_vm_caught:
            Julian Sallow: You held the payment itself, and that's what counts. Something else in that inbox still got through, so give the debrief another look.
        - else:
            Julian Sallow: You held the payment itself, and that's what counts. A voicemail in her voice still nearly got one through, so give the debrief another look.
        }
    }
- else:
    Julian Sallow: The real supplier's chasing money that went to the wrong account. Messy.
}
-> bye

=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca04_react ===
{ kit_key_caught:
    Julian Sallow: Well judged. The rush and the "keep it between us" are there to stop you picking up the phone to check. #delivery: measured, dry
- else:
    Julian Sallow: "Pay before I land, keep it quiet" is the whole trick. A genuine request survives a quick call to confirm. #delivery: measured, wry
}
-> bye
