VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca09_asked = false
VAR kit_ca09_note_choice = ""  // Synced scenario global
VAR kit_ca09_note_heard = false  // Synced scenario global
VAR kit_ca09_note_seen = false
VAR kit_ca09_done = false
VAR kit_ca02_out = false  // Synced scenario global
VAR kit_ca02_asked = false
VAR kit_ca02_cv_choice = ""  // Synced scenario global
VAR kit_ca02_cv_heard = false  // Synced scenario global
VAR kit_ca02_moved = false
VAR kit_ca02_done = false
VAR kit_ca20_out = false  // Synced scenario global
VAR kit_ca20_asked = false  // Synced scenario global
VAR kit_ca20_login_choice = ""  // Synced scenario global
VAR kit_ca20_login_heard = false  // Synced scenario global
VAR kit_ca20_done = false  // Synced scenario global

=== start ===
{ kit_ca09_asked:
    -> ca09_visit
}
// A click before the request bark lands (or the ask flag is set) still opens the request, so an early click never strands it.
{ kit_ca02_asked || (kit_ca02_out && not kit_ca02_done):
    -> ca02_visit
}
// Same for the ca20 slip scene: an early click never strands the visit.
{ kit_ca20_asked || (kit_ca20_out && not kit_ca20_done):
    -> ca20_visit
}
{ kit_defend_done:
    { kit_ep == "ca02": -> ca02 }
    { kit_ep == "ca09": -> ca09 }
    { kit_ep == "ca15": -> ca15 }
    { kit_ep == "ca17": -> ca17 }
    { kit_ep == "ca20": -> ca20 }
}
Chidi Okeke: Now then. Drinks machine's over there if you fancy one.
-> bye

=== ca02 ===
{
- kit_ca02_cv_choice == "enable":
    Chidi Okeke: I followed his steps, and IT cut my machine off within seconds. We should have left that CV blocked and reported it.
- kit_ca02_cv_choice == "silent":
    Chidi Okeke: I went ahead with that CV, and IT cut my machine off within seconds. I should have left it blocked and reported it.
- kit_key_caught:
    Chidi Okeke: Good one, spotting that dodgy application. The lads in HR open attachments all day, so nice to have someone watching their backs.
- else:
    Chidi Okeke: Recruitment inbox never stops. All sorts of attachments land in there from folk we've never met.
}
-> bye

=== ca09 ===
{ kit_ca09_done && (kit_ca09_note_choice == "fine" || kit_ca09_note_choice == "silent"):
    Chidi Okeke: I left that note up on my screen. Should've taken it down.
    -> bye
}
{ kit_ca09_done:
    { kit_key_caught:
        Chidi Okeke: Nice. We should get everyone on a manager and a passkey, so each sign-in's one person's and there's no call for a login on a sticky note.
    - else:
        Chidi Okeke: We still share a login or two on the fleet desk. Nobody could say who did what, mind.
    }
- else:
    Chidi Okeke: Head's down a minute, just sorting my sign-in out. I'll give you a shout.
}
-> bye

=== ca15 ===
{ kit_key_caught:
    Chidi Okeke: Nice. Deadline on and a free transfer tool looks grand, but then nobody can say where the client files have gone.
- else:
    Chidi Okeke: We're always chasing a quicker way to shift big files before a deadline. The approved one feels slow.
}
-> bye

=== ca20 ===
{ kit_key_caught:
    Chidi Okeke: A Wi-Fi page wanting your work login? Shut it. A real one only wants you to accept its terms.
- else:
    Chidi Okeke: Half my week's out of the van. You forget what's sat on that tablet if you leave it somewhere.
}
-> bye

=== ca17 ===
Chidi Okeke: Cheers for getting through that lot. And I shouldn't have asked you to log in as me earlier.
Chidi Okeke: The service desk can give you proper access to my inbox, so there's no need to pass passwords about.
-> bye

=== ca09_visit ===
{ kit_ep == "ca09" && not kit_key_caught && kit_ca09_note_choice == "":
    ~ kit_ca09_note_heard = true
    Chidi Okeke: IT rang round just now. That sign-in message was a fake, and someone's used your account this morning to get into the shared fleet login. #delivery: easy-going, serious
    Chidi Okeke: Half the drivers are locked out of the rota while it's reset.
    Chidi Okeke: They've had me change my password and all.
}
-> ca09_note

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca09_note ===
{ kit_ca09_note_choice == "mention" || kit_ca09_note_choice == "fine" || kit_ca09_note_choice == "silent" || kit_ca09_done:
    -> ca09
}
Chidi Okeke: Right, sorted. New one's on a sticky note on my screen so I don't forget it. Owt I should flag?
{ kit_ca09_note_choice == "":
    ~ kit_ca09_note_choice = "asked"
}
+ {not kit_ca09_note_seen} [Give me a sec, let me look at your screen first.]
    Chidi Okeke: Aye, go on. It's there on the sign-in.
    #exit_conversation
    -> DONE
+ {kit_ca09_note_seen} [I'd take that note down. Anyone passing can read it.]
    { kit_ca09_note_choice != "asked": -> ca09_note }
    ~ kit_ca09_note_choice = "mention"
    Chidi Okeke: Fair point, that. I'll have it down and ask Nilesh about a password manager.
    #exit_conversation
    -> DONE
+ [Sounds sorted. At least you won't forget it now.]
    { kit_ca09_note_choice != "asked": -> ca09_note }
    ~ kit_ca09_note_choice = "fine"
    Chidi Okeke: Grand, that. Back to it, then.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca09_note_choice != "asked": -> ca09_note }
    ~ kit_ca09_note_choice = "silent"
    #exit_conversation
    -> DONE

=== ca02_visit ===
{ kit_ep == "ca02" && not kit_key_caught && kit_ca02_cv_choice == "":
    ~ kit_ca02_cv_heard = true
    Chidi Okeke: That was IT on the phone. That protected CV from the recruitment inbox was opened, and it's let someone onto Fatima's machine. #delivery: easy-going, serious
    Chidi Okeke: They're pulling Fatima's machine off the network now, and the candidate records on it have to be treated as exposed.
    Chidi Okeke: And there's another CV just landed on my screen for the driver job.
}
-> ca02_cv

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca02_cv ===
{ kit_ca02_moved:
    -> bye
}
{ kit_ca02_cv_choice == "report" || kit_ca02_cv_choice == "enable" || kit_ca02_cv_choice == "silent" || kit_ca02_done:
    -> ca02
}
Chidi Okeke: Microsoft's blocked this CV from another driver applicant. His email says how to get round the block. Do I?
{ kit_ca02_cv_choice == "":
    ~ kit_ca02_cv_choice = "asked"
}
+ [Report it and tell Fatima.]
    { kit_ca02_cv_choice != "asked": -> ca02_cv }
    ~ kit_ca02_cv_choice = "report"
    Chidi Okeke: Right. Reported it, and I'll give Fatima a shout.
    #exit_conversation
    -> DONE
+ [Follow his steps. It's only a CV.]
    { kit_ca02_cv_choice != "asked": -> ca02_cv }
    ~ kit_ca02_cv_choice = "enable"
    Chidi Okeke: Grand. Clicked it. #delivery: cheerful, unbothered
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca02_cv_choice != "asked": -> ca02_cv }
    ~ kit_ca02_cv_choice = "silent"
    #exit_conversation
    -> DONE

// Reached only through the ca20 branch of start or the ca20 slip bark, so it never fires in another shell.
// The first line inside the block marks the visit heard; `asked` is written only by the question knot. Lapse timers wait out an open chat through idleForMs, so do not put the `asked` setter back here.
=== ca20_visit ===
{ not kit_ca20_done && not kit_key_caught && kit_ca20_login_choice == "":
    ~ kit_ca20_login_heard = true
    Chidi Okeke: The service desk flagged a sign-in to your work account from another town.
    Chidi Okeke: Someone got it from that Wi-Fi page that asked for your password.
    Chidi Okeke: They have your password and are reading your mail now.
}
-> ca20_login

// Reached from the visit knot. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over, or the player has answered, a late click gets the after line.
=== ca20_login ===
{ kit_ca20_login_choice == "close" || kit_ca20_login_choice == "signin" || kit_ca20_login_choice == "silent" || kit_ca20_done:
    -> ca20_after
}
Chidi Okeke: What do you do about the account?
{ kit_ca20_login_choice == "":
    ~ kit_ca20_login_choice = "asked"
}
+ [Ask the service desk to lock it]
    { kit_ca20_login_choice != "asked": -> ca20_login }
    ~ kit_ca20_login_choice = "close"
    Chidi Okeke: Right. I'll ring the service desk now.
    #exit_conversation
    -> DONE
+ [Change my password and carry on]
    { kit_ca20_login_choice != "asked": -> ca20_login }
    ~ kit_ca20_login_choice = "signin"
    Chidi Okeke: Changing it's a start, but if they're already in your mail, that's one for the service desk to lock.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca20_login_choice != "asked": -> ca20_login }
    ~ kit_ca20_login_choice = "silent"
    #exit_conversation
    -> DONE

=== ca20_after ===
{
    - kit_ca20_login_choice == "close":
        Chidi Okeke: The desk locked it. They're checking where your mail goes.
    - kit_ca20_login_choice == "signin":
        Chidi Okeke: You only changed the password. Someone set your mail to forward, and it still does.
    - else:
        Chidi Okeke: The service desk are locking your account while we sort this out.
}
-> bye

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca02_react ===
{ kit_key_caught:
    Chidi Okeke: That blocked CV was the real trap. Follow the steps it gives and you run whatever's tucked inside. #delivery: easy-going, approving
- else:
    Chidi Okeke: A real CV just opens. One that walks you round Microsoft's block is asking you to switch off your protection. #delivery: easy-going, matter-of-fact
}
-> bye

=== ca09_react ===
{ kit_key_caught:
    Chidi Okeke: That message wants your sign-in number read back, and that number's sat on their screen. Real IT never asks for it. #delivery: easy-going, approving
- else:
    Chidi Okeke: No real IT desk asks you to read back a code or tap approve. Do either and you've handed them the account. #delivery: easy-going, matter-of-fact
}
-> bye

=== ca15_react ===
{ kit_key_caught:
    Chidi Okeke: Good call. Posted in or dropped in a car park, it's the same bait, left hoping someone plugs it in for a look. #delivery: easy-going, approving
- else:
    Chidi Okeke: A stick that turns up, posted or found, is bait, left to tempt someone. It goes to IT, never into your PC. #delivery: easy-going, matter-of-fact
}
-> bye

=== ca20_react ===
{ kit_key_caught:
    Chidi Okeke: Good eye. No Wi-Fi page needs your work password. One that asks is just after it, to sign in as you later. #delivery: easy-going, approving
- else:
    Chidi Okeke: A café Wi-Fi page wanting your work password is the trap, dressed up on a near-enough web address. Accept the terms, nowt else. #delivery: easy-going, matter-of-fact
}
-> bye
