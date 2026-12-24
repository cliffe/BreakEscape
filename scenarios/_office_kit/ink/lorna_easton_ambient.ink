VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_caught = false
VAR kit_ca04_vm_caught = false
VAR kit_ca14_out = false  // Synced scenario global
VAR kit_ca14_asked = false
VAR kit_ca14_photo_choice = ""  // Synced scenario global
VAR kit_ca14_photo_heard = false  // Synced scenario global
VAR kit_ca14_seen = false
VAR kit_ca14_moved = false
VAR kit_ca14_done = false
VAR kit_ca18_out = false  // Synced scenario global
VAR kit_ca18_asked = false
VAR kit_ca18_reset_choice = ""  // Synced scenario global
VAR kit_ca18_reset_heard = false  // Synced scenario global
VAR kit_ca18_moved = false
VAR kit_ca18_done = false

=== start ===
// A click before the request bark lands (or the ask flag is set) still opens the request, so an early click never strands it.
{ kit_ca14_asked || (kit_ca14_out && not kit_ca14_done):
    -> ca14_visit
}
{ kit_ca18_asked || (kit_ca18_out && not kit_ca18_done):
    -> ca18_visit
}
{ kit_defend_done:
    { kit_ep == "ca04": -> ca04 }
    { kit_ep == "ca14": -> ca14 }
    { kit_ep == "ca18": -> ca18 }
}
Lorna Easton: Hiya. Grab five on the sofa if you need it.
-> bye

=== ca04 ===
{ kit_key_caught:
    { kit_caught:
        Lorna Easton: Nice one. When it's urgent and hush-hush, that's the tell.
    - else:
        { kit_ca04_vm_caught:
            Lorna Easton: You stopped the big one. Something else in that inbox still got past you, so it's worth a second look in the debrief.
        - else:
            Lorna Easton: You stopped the big one. A voicemail still slipped past, though, so it's worth a second look in the debrief.
        }
    }
- else:
    Lorna Easton: The partner came back knowing nothing about any payment. Awful moment.
}
-> bye

=== ca14 ===
{ kit_ca14_photo_choice == "post" || kit_ca14_photo_choice == "silent":
    Lorna Easton: I posted that photo with the board in it, and the fake Catherine account was straight on it.
    -> bye
}
{ kit_key_caught:
    Lorna Easton: Good shout. A brand-new account with no history behind it is worth a second look.
- else:
    Lorna Easton: Everyone's still comparing notes about those fake messages.
}
-> bye

=== ca18 ===
{ kit_key_caught:
    Lorna Easton: Smart. A lockout warning is no reason to type your password anywhere.
- else:
    Lorna Easton: The provider's resetting logins after sign-ins from somewhere odd. Big clean-up.
}
-> bye

// Slip consequence, played once before the photo practice. Gated on the key
// message being missed AND the photo not yet asked, so a re-talk (person-chat
// re-navigation) does not replay it, and a clean run never sees it. kit_ca14_out
// is declared only in ca14_social_media, so no other shell reaches this knot.
=== ca14_visit ===
{ kit_ca14_out && not kit_key_caught && kit_ca14_photo_choice == "":
    ~ kit_ca14_photo_heard = true
    Lorna Easton: That new Catherine Merrin account's been asking everyone to connect, and nobody flagged it.
    Lorna Easton: It messaged Dani as Catherine, and he gave it a security answer. IT are resetting that now.
    Lorna Easton: If someone had reported it the day it appeared, IT could have warned us all before Dani answered.
    Lorna Easton: Right. I've got a team photo for the studio page.
}
-> ca14_photo

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
// "Let me have a look first." writes nothing: the choice stays "asked" and the learner can come back.
=== ca14_photo ===
{ kit_ca14_moved:
    -> bye
}
{ kit_ca14_photo_choice == "crop" || kit_ca14_photo_choice == "post" || kit_ca14_photo_choice == "silent" || kit_ca14_done:
    -> ca14
}
Lorna Easton: It's all of us at our desks. Fine to post?
{ kit_ca14_photo_choice == "":
    ~ kit_ca14_photo_choice = "asked"
}
+ {kit_ca14_seen} [Crop the board out first. Anyone could zoom in on that.]
    { kit_ca14_photo_choice != "asked": -> ca14_photo }
    ~ kit_ca14_photo_choice = "crop"
    Lorna Easton: Well spotted. I'll crop it to just us.
    #exit_conversation
    -> DONE
+ [Post it. It's only the team at their desks.]
    { kit_ca14_photo_choice != "asked": -> ca14_photo }
    ~ kit_ca14_photo_choice = "post"
    Lorna Easton: Brilliant. It's up. #delivery: cheerful, unbothered
    #exit_conversation
    -> DONE
+ {not kit_ca14_seen} [Let me have a look first.]
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca14_photo_choice != "asked": -> ca14_photo }
    ~ kit_ca14_photo_choice = "silent"
    #exit_conversation
    -> DONE

// Slip consequence, played once before the password-reset practice. Gated on the
// key message being missed AND the reset not yet discussed, so a re-talk does not
// replay it and a clean run never sees it. kit_ca18_out is declared only in
// ca18_credential_attacks_at_scale, so no other shell reaches this knot.
=== ca18_visit ===
{ kit_ca18_out && not kit_key_caught && kit_ca18_reset_choice == "":
    ~ kit_ca18_reset_heard = true
    Lorna Easton: That "account locked" email got someone's password and sign-in approval, and now it's going round from their account.
    Lorna Easton: My phone keeps buzzing with sign-in prompts I never started. I nearly tapped Approve.
    Lorna Easton: One report, and IT could have pulled it from every inbox before anyone signed in.
    Lorna Easton: Fenlow have made us all reset, so I've just done mine.
}
-> ca18_reset

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca18_reset ===
{ kit_ca18_moved:
    -> ca18_after_reset
}
{ kit_ca18_reset_choice == "words" || kit_ca18_reset_choice == "save" || kit_ca18_reset_choice == "silent" || kit_ca18_done:
    -> ca18
}
Lorna Easton: Kept my old one, changed the season. One less thing to remember. That'll do, won't it?
{ kit_ca18_reset_choice == "":
    ~ kit_ca18_reset_choice = "asked"
}
+ [Make it three words you've not used before, saved in the manager so you needn't remember it.]
    { kit_ca18_reset_choice != "asked": -> ca18_reset }
    ~ kit_ca18_reset_choice = "words"
    Lorna Easton: Right you are. Three fresh words, in the manager. Nothing off the old one.
    #exit_conversation
    -> DONE
+ [Add this year and a symbol on the end, that'll make it strong.]
    { kit_ca18_reset_choice != "asked": -> ca18_reset }
    ~ kit_ca18_reset_choice = "save"
    Lorna Easton: Easy enough. Year and a symbol on the end, saved. #delivery: cheerful, unbothered
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca18_reset_choice != "asked": -> ca18_reset }
    ~ kit_ca18_reset_choice = "silent"
    #exit_conversation
    -> DONE

// After the wrong reset advice played out (moved): Lorna reports the consequence and that she has
// put it right, so a second visit lands a clear outcome line, not a bare goodbye (persona R1205 m3).
=== ca18_after_reset ===
Lorna Easton: Fenlow locked me out. Whatever I tacked on the old password, this morning's lot had already tried it. I'm redoing it properly now: three words I've never used, saved in the manager.
-> bye

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE
