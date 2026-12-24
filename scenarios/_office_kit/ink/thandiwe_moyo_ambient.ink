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
VAR kit_ca12_slip_there = false  // Synced scenario global
VAR kit_ca12_slip_gone = false  // Synced scenario global
VAR kit_ca12_sat = false  // Synced scenario global
// Default "open" (not "") on purpose: the validator's "read but never set" check skips non-false/0/"" defaults,
// so the attack and fallback shells (which never declare this global) gain no warning. The twin declares it "";
// its sync overwrites the ink default harmlessly. Set to "trust" only while visitor 3 is let into the studio
// live during the desk (before the kiosk save), so Thandiwe reacts in the room. Test == "trust", never == "".
VAR ca12d_v3_verdict = "open"

// Her click after the look-up request lands here: before an answer it offers the choice,
// after one it falls through to the ca12 stub (see ca12_screen).
=== start ===
{ kit_ca12_screen_asked:
    -> ca12_screen
}
// ca12 slip scene: Julian is with a stranger at the spare desk and wants the player.
{ kit_ca12_slip_there && not kit_ca12_slip_gone:
    Thandiwe Moyo: Julian is at the spare desk. He wants a word with you.
    -> bye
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
Thandiwe Moyo: That bloke in the hi-vis is wandering about the studio. Did anyone actually book an inspection?
-> bye

=== ca12 ===
// The let-in cost shows here, once the round is saved (kit_defend_done); before that the answers are unset, not "let in".
// kit_key_caught is the tailgater (followed a colleague through the badge door); kit_ca12_hivis_caught is the hi-vis
// "inspector". A2: the tailgater branch replaces the old "Long morning" line, and when both got in one line covers both.
// Priority: tailgater in (with a line for both-in and tailgater-only), then hi-vis only, then the clean/pre-save fallback.
{ kit_defend_done && not kit_key_caught:
    { not kit_ca12_hivis_caught:
        Thandiwe Moyo: People reached this floor who shouldn't have, one in hi-vis and one who followed a colleague in. Both have been walked out.
    - else:
        Thandiwe Moyo: Someone slipped in behind a colleague and sat two desks from me. Facilities have walked them out.
    }
- else:
    { kit_defend_done && not kit_ca12_hivis_caught:
        Thandiwe Moyo: Someone in hi-vis got onto the floor earlier. Nobody here booked an inspector.
    - else:
        { kit_defend_done && kit_key_caught && kit_ca12_sat && kit_ca12_screen_choice != "mention":
            Thandiwe Moyo: My screen was still signed in when I got back. I should have locked it.
        - else:
            Thandiwe Moyo: {kit_key_caught: Sounds like the front desk had a good morning.|Long morning on the plan sets. Bet the desk's been busy.}
        }
    }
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
