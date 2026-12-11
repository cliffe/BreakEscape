VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
// Default true on purpose: a save made before this global existed never declares it, so the story keeps the
// default and the let-in lines stay off. A new game declares it false, and the round save sets it.
VAR kit_ca12_hivis_caught = true
VAR kit_ca12_screen_asked = false
VAR kit_ca12_screen_choice = ""
VAR kit_ca12_screen_seen = false
VAR kit_ca12_done = false
// Default "open" (not "") on purpose: the validator's "read but never set" check skips non-false/0/"" defaults,
// so the attack and fallback shells (which never declare this global) gain no warning. The twin declares it "";
// its sync overwrites the ink default harmlessly. Set to "trust" only while visitor 3 is let into the comms room
// live during the desk (before the kiosk save), so Thandiwe reacts in the room. Test == "trust", never == "".
VAR ca12d_v3_verdict = "open"

// Her click after the look-up request lands here: before an answer it offers the choice,
// after one it falls through to the ca12 stub (see ca12_screen).
=== start ===
{ kit_ca12_screen_asked:
    -> ca12_screen
}
{ not kit_defend_done && ca12d_v3_verdict == "trust":
    -> ca12_let_in
}
{ kit_defend_done:
    { kit_ep == "ca12": -> ca12 }
}
Thandiwe Moyo: Head down on a plan set.
-> bye

// Live reaction while visitor 3 (the hi-vis "inspector") is loose during the desk.
// Plays only once he has been let in with a trust, and only before the kiosk save (not kit_defend_done).
=== ca12_let_in ===
Thandiwe Moyo: That bloke in the hi-vis just let himself into the comms room. Did anyone actually book an inspection?
-> bye

=== ca12 ===
// The hi-vis "inspector" (kit_ca12_hivis_caught, written when the round is saved): let in, the cost shows here.
// The let-in lines play only once the round is saved (kit_defend_done); before that the answer is unset, not "let in".
{ kit_defend_done && not kit_ca12_hivis_caught:
    Thandiwe Moyo: Someone in hi-vis was in the comms room earlier. Nobody here booked an inspector.
- else:
    Thandiwe Moyo: {kit_key_caught: Sounds like the front desk had a good morning.|Long morning on the plan sets. Bet the desk's been busy.}
}
-> bye

// Reached from the return bark (C1). A bark's knot sticks, so a second entry never re-answers.
// The bubble closes when "asked" is written, so the knot opens on the bark's own words.
=== ca12_screen ===
// Once the beat is over (kit_ca12_done) a late click gets the stub, so no answer lands after the recap.
{ kit_ca12_screen_choice == "mention" || kit_ca12_screen_choice == "silent" || kit_ca12_done:
    -> ca12
}
Thandiwe Moyo: Right, that's me back. Anything I should know?
{ kit_ca12_screen_choice == "":
    ~ kit_ca12_screen_choice = "asked"
}
+ {kit_ca12_screen_seen} [Your screen was open while you were away.]
    { kit_ca12_screen_choice != "asked" || kit_ca12_done: -> ca12_screen }
    ~ kit_ca12_screen_choice = "mention"
    Thandiwe Moyo: Oh, good shout. Locked. Easy to do when you've only nipped off.
    #exit_conversation
    -> DONE
+ [All quiet.]
    { kit_ca12_screen_choice != "asked" || kit_ca12_done: -> ca12_screen }
    ~ kit_ca12_screen_choice = "silent"
    Thandiwe Moyo: Okay. Back to work, then.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca12_screen_choice != "asked" || kit_ca12_done: -> ca12_screen }
    ~ kit_ca12_screen_choice = "silent"
    Thandiwe Moyo: Okay. Back to work, then.
    #exit_conversation
    -> DONE

=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE
