VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca15_out = false  // Synced scenario global
VAR ca15_stick_episode = false  // Synced scenario global: true only in ca15 (the stick exists there), absent in ca15_defend
VAR kit_ca15_asked = false
VAR kit_ca15_stick_choice = ""  // Synced scenario global
VAR kit_ca15_stick_heard = false  // Synced scenario global
VAR kit_ca15_done = false

=== start ===
// A click before the request bark lands (or the ask flag is set) still opens the request, so an early click never strands it.
{ kit_ca15_asked || (kit_ca15_out && not kit_ca15_done):
    -> ca15_visit
}
{ kit_defend_done:
    { kit_ep == "ca06": -> ca06 }
    { kit_ep == "ca09": -> ca09 }
    { kit_ep == "ca15": -> ca15 }
    { kit_ep == "ca17": -> ca17 }
    { kit_ep == "ca20": -> ca20 }
}
Fatima Begum: Morning. Grab a cold drink from the machine if you're parched.
-> bye

=== ca06 ===
{ kit_key_caught:
    Fatima Begum: Good spot on that parking text. A code on an official-looking notice is easy to trust, and that's the whole trick.
- else:
    Fatima Begum: Those parking-permit texts keep doing the rounds. Everyone scans a code without a second thought these days.
}
-> bye

=== ca09 ===
{ kit_key_caught:
    Fatima Begum: Good work. A password reused on some hobby site opening a work account, that's how they walk straight in.
- else:
    Fatima Begum: Half the office still uses the same password everywhere. Scary when you think about it.
}
-> bye

=== ca15 ===
// "Good call" only when the player chose the hand-in, or the inbox round caught the stick email and,
// lost property gets its own corrective line before the praise (it is not the place for a found stick), and,
// in ca15 (where the physical stick appears at the step-away), the stick is out. kit_key_caught turns true when the
// inbox round ends, before the stick exists. ca15_defend has no stick, so it keeps praising on kit_key_caught alone. A leave (chosen, or the timer's) is
// told as what happened: Chidi took the stick on.
{
- kit_ca15_stick_choice == "leave":
    Fatima Begum: Nobody dealt with that stick, so Chidi ended up taking it to Nilesh. It should go to IT unopened. Plugging it in is exactly what they're banking on.
- kit_ca15_stick_choice == "lost":
    Fatima Begum: Lost property isn't the place for that stick. Someone looking for the owner could plug it in. A found USB goes to IT unopened.
- (kit_key_caught && (kit_ca15_out || not ca15_stick_episode)) || kit_ca15_stick_choice == "handin":
    Fatima Begum: Good call on that stick. A found USB goes to IT unopened. Plugging it in is exactly what they're banking on.
- else:
    Fatima Begum: Someone found a USB stick by the desks the other week. Tempting to just plug it in and have a look.
}
-> bye

=== ca17 ===
{ kit_key_caught:
    Fatima Begum: Nicely sorted. Knowing what's fine on a work machine and what isn't saves a lot of bother down the line.
- else:
    Fatima Begum: The acceptable-use stuff feels dry, but it's worth knowing where the line sits before you cross it.
}
-> bye

=== ca20 ===
{ kit_key_caught:
    Fatima Begum: Good. A work password typed on some lookalike cafe Wi-Fi, and they're into your account from another town.
- else:
    Fatima Begum: So much of the job's on the move now. Easy to drop your guard on a train or in a cafe.
}
-> bye

=== ca15_visit ===
{ not kit_key_caught && (kit_ca15_stick_choice == "" || kit_ca15_stick_choice == "asked"):
    ~ kit_ca15_stick_heard = true
    Fatima Begum: Nobody flagged that stick posted in for you, so Reception passed it to the client files team, and one of the lads there plugged it in like the note asked. #delivery: friendly, serious
    Fatima Begum: IT are rebuilding his machine and chasing which client files on the share it reached.
    Fatima Begum: And now there's this one, lying on the floor here.
}
-> ca15_stick

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca15_stick ===
{ kit_ca15_stick_choice == "handin" || kit_ca15_stick_choice == "lost" || kit_ca15_stick_choice == "leave" || kit_ca15_done:
    -> ca15
}
Fatima Begum: No name on it, nothing. What do you reckon I do with it?
{ kit_ca15_stick_choice == "":
    ~ kit_ca15_stick_choice = "asked"
}
+ [Give it to Nilesh, as it is.]
    { kit_ca15_stick_choice != "asked": -> ca15_stick }
    ~ kit_ca15_stick_choice = "handin"
    Fatima Begum: Good thinking. I'll take it to Nilesh just as it is.
    #exit_conversation
    -> DONE
+ [Put it in lost property.]
    { kit_ca15_stick_choice != "asked": -> ca15_stick }
    ~ kit_ca15_stick_choice = "lost"
    Fatima Begum: I'll pop it in the lost property box, then.
    #exit_conversation
    -> DONE
+ [Leave it where it is.]
    { kit_ca15_stick_choice != "asked": -> ca15_stick }
    ~ kit_ca15_stick_choice = "leave"
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca15_stick_choice != "asked": -> ca15_stick }
    ~ kit_ca15_stick_choice = "leave"
    #exit_conversation
    -> DONE

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
// A reopen re-navigates to a saved bye and skips start, so a player who talked to Fatima earlier would
// meet her old line once kit_ca15_asked or kit_ca15_out is set. Route that reopen to the stick question.
// Departs from the plan on purpose: `not kit_ca15_done` covers the whole guard, else asked+done loops (bye -> ca15_stick -> ca15 -> bye).
{ (kit_ca15_asked || kit_ca15_out) && not kit_ca15_done && kit_ca15_stick_choice == "":
    -> ca15_visit
}
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca17_react ===
{ kit_key_caught:
    Fatima Begum: Good call. An invite that needs you to install their app first is how unchecked software lands on a work machine. #delivery: friendly, approving
- else:
    Fatima Begum: A meeting link that makes you install something is the lure. Our own tool's already on the machine, so leave new apps to the desk. #delivery: friendly, matter-of-fact
}
-> bye
