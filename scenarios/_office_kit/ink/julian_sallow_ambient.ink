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
VAR kit_ca04_out = false  // Synced scenario global
VAR kit_ca04_asked = false  // Synced scenario global
VAR kit_ca04_wire_choice = ""  // Synced scenario global
VAR kit_ca04_wire_heard = false  // Synced scenario global
VAR kit_ca04_done = false  // Synced scenario global
VAR kit_ca12_slip_there = false  // Synced scenario global
VAR kit_ca12_slip_talked = false  // Synced scenario global
VAR kit_ca12_slip_gone = false  // Synced scenario global
// Synced on purpose: a synced global is saved the moment it is set, so closing the chat with X before the bye
// choice cannot bring the once-only closing line back.
VAR kit_ca12_after_said = false  // Synced scenario global

=== start ===
// A click before the visit bark lands (or the ask flag is set) still opens the visit, so an early click never strands it.
{ kit_ca04_asked || (kit_ca04_out && not kit_ca04_done):
    -> ca04_visit
}
{ not kit_defend_done && ca12d_v1_verdict == "trust":
    -> ca12_let_in
}
// ca12 slip scene: a stranger (the tailgater) is at the spare desk. A click before the call bark lands still opens the visit.
{ kit_ca12_slip_there && not kit_ca12_slip_talked && not kit_ca12_slip_gone:
    -> ca12_visit
}
{ kit_ca12_slip_talked:
    -> ca12_after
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
    Julian Sallow: Next time ring facilities before she's past the desk.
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
        Julian Sallow: Two strangers reached the floor. One followed a colleague through the badge door, one wore hi-vis. Facilities have walked them out. Asking to see a pass at the door would have stopped it.
    - else:
        Julian Sallow: The visitor who followed a colleague through the badge door ended up at a spare desk. Facilities have walked her out. Asking to see a pass at the door would have stopped it.
    }
- else:
    { kit_defend_done && not kit_ca12_hivis_caught:
        Julian Sallow: The hi-vis visitor got waved through on the jacket alone. It's the visitor list that says who's expected, not what they're wearing.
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
    Julian Sallow: Finance are on to the bank about that retainer. Not a good morning.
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

// Reached only through the ca04 branch of start or the ca04 slip bark, so it never fires in another shell.
// The first line inside the block marks the visit heard; `asked` is written only by the question knot. Lapse timers wait out an open chat through idleForMs, so do not put the `asked` setter back here.
=== ca04_visit ===
{ not kit_ca04_done && not kit_key_caught && kit_ca04_wire_choice == "":
    ~ kit_ca04_wire_heard = true
    Julian Sallow: The retainer for Atelier Ribeira went out this morning.
    Julian Sallow: Catherine landed and says she never sent it.
    Julian Sallow: Another email in her name has come in, asking for the next one.
}
-> ca04_wire

// Reached from the visit knot. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over, or the player has answered, a late click gets the after line.
=== ca04_wire ===
{ kit_ca04_wire_choice == "ring" || kit_ca04_wire_choice == "reply" || kit_ca04_wire_choice == "silent" || kit_ca04_done:
    -> ca04_after
}
Julian Sallow: What would you do before that one goes out?
{ kit_ca04_wire_choice == "":
    ~ kit_ca04_wire_choice = "asked"
}
+ [Ring Catherine on the number we hold]
    { kit_ca04_wire_choice != "asked": -> ca04_wire }
    ~ kit_ca04_wire_choice = "ring"
    Julian Sallow: Right. I'll ring Catherine now.
    #exit_conversation
    -> DONE
+ [Reply to the email to confirm]
    { kit_ca04_wire_choice != "asked": -> ca04_wire }
    ~ kit_ca04_wire_choice = "reply"
    Julian Sallow: Right. I'll reply and ask her to confirm.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca04_wire_choice != "asked": -> ca04_wire }
    ~ kit_ca04_wire_choice = "silent"
    #exit_conversation
    -> DONE

=== ca04_after ===
{
    - kit_ca04_wire_choice == "ring":
        Julian Sallow: Catherine never sent it. The next payment's on hold.
    - kit_ca04_wire_choice == "reply":
        Julian Sallow: I replied to confirm. The fake inbox said to pay it, so we did.
    - else:
        Julian Sallow: Finance are ringing Catherine on the number we hold.
}
-> bye

// ca12 slip scene. Reached only from the slip bark or a click while the tailgater sits at the spare desk, so it never
// fires in another shell. The first line marks the scene heard, so closing the chat early cannot leave it half done.
=== ca12_visit ===
~ kit_ca12_slip_talked = true
Julian Sallow: That's Salma. She followed someone through the badge door and said she was with them.
Julian Sallow: She sat down with our network in reach, and nobody asked why she was here.
{ not kit_ca12_hivis_caught:
    Julian Sallow: The man in the hi-vis vest got in as well. He was no fire inspector.
}
{ not kit_ca12_hivis_caught:
    Julian Sallow: Facilities are walking them both out. Asking to see a pass at the door would have stopped it.
- else:
    Julian Sallow: Facilities are walking her out. Asking to see a pass at the door would have stopped it.
}
#exit_conversation
-> DONE

=== ca12_after ===
// The thanks is said once, and the flag is set before the line so an X-close counts as heard. Later clicks get a
// short sign-off instead of an empty bubble.
{ not kit_ca12_after_said:
    ~ kit_ca12_after_said = true
    Julian Sallow: Facilities have her. Thanks for coming over.
- else:
    Julian Sallow: All sorted here. Thanks again.
}
-> ca12_bye.choices

=== ca12_bye ===
// The choice-owning knot for ca12_after. The flag is already saved (synced), but closing with X at the choices and
// reopening re-enters the knot that owns them. bye prints nothing, so the engine re-showed the thanks line as a recap
// and it read as a repeat. Re-entering here prints the sign-off instead (already voiced); the first pass jumps to the
// choices below and skips it.
Julian Sallow: All sorted here. Thanks again.
- (choices)
+ [See you later.]
    #exit_conversation
    -> DONE
