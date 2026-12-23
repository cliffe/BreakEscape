VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca05_out = false  // Synced scenario global
VAR kit_ca05_asked = false
VAR kit_ca05_prompt_choice = ""  // Synced scenario global
VAR kit_ca05_prompt_heard = false  // Synced scenario global
VAR kit_ca05_moved = false
VAR kit_ca05_done = false
VAR kit_ca10_out = false  // Synced scenario global
VAR kit_ca10_asked = false
VAR kit_ca10_check_choice = ""  // Synced scenario global
VAR kit_ca10_check_heard = false  // Synced scenario global
VAR kit_ca10_moved = false
VAR kit_ca10_done = false
VAR kit_ca19_out = false  // Synced scenario global
VAR kit_ca19_asked = false
VAR kit_ca19_restart_choice = ""  // Synced scenario global
VAR kit_ca19_done = false

=== start ===
// A click before the request bark lands (or the ask flag is set) still opens the request, so an early click never strands it.
{ kit_ca05_asked || (kit_ca05_out && not kit_ca05_done):
    -> ca05_visit
}
{ kit_ca10_asked || (kit_ca10_out && not kit_ca10_done):
    -> ca10_visit
}
{ kit_ca19_asked || (kit_ca19_out && not kit_ca19_done):
    -> ca19_restart
}
{ kit_defend_done:
    { kit_ep == "ca00": -> ca00 }
    { kit_ep == "ca05": -> ca05 }
    { kit_ep == "ca08": -> ca08 }
    { kit_ep == "ca10": -> ca10 }
    { kit_ep == "ca16": -> ca16 }
    { kit_ep == "ca19": -> ca19 }
}
Darren Price: Alright. Help yourself to the cooler if you're parched.
-> bye

// ca00 convention (brief 1.3): staff open on this knot directly, no branch.
=== ca00 ===
Darren Price: Welcome aboard. Good to have you on the floor with us.
-> bye

=== ca05 ===
{ kit_ca05_prompt_choice == "approve" || kit_ca05_prompt_choice == "silent":
    Darren Price: I said yes to that prompt, and it let them into my account. IT have signed me out and reset it.
    -> bye
}
{ kit_key_caught:
    Darren Price: Nice catch on that fake sign-in page. Looked just like the real portal, didn't it.
- else:
    Darren Price: That colleague's account is locked down now. IT are still pulling the link out of people's inboxes.
}
-> bye

// D265: the ca05 defend twin's after-sort reaction bark. Triggered only in the twin, by the
// kit_darren_price eventMapping on kit_defend_done (gen_e3_e5_shells.py); the engine speaks the
// first line aloud. Reads only kit_key_caught and is true on every path (trust, delete, report
// or leave). Not reached by start: the twin has no set-piece flow, and the full ca05 shell never
// carries the mapping, so its Darren is untouched.
=== ca05_react ===
{ kit_key_caught:
    Darren Price: Saw you clock that lookalike sign-in. The address gave it away, same as it always does. #delivery: approving, dry
- else:
    Darren Price: Those copied sign-in pages are catching folk out all week. The address bar's where they slip. #delivery: dry, matter-of-fact
}
-> bye

=== ca08 ===
{ kit_key_caught:
    Darren Price: My account was being used against me, and you reported that prompt fast. Once someone's signed in as you, a quick report boxes them in.
- else:
    Darren Price: A message from Ayaan's account had a sign-in link, so I used it. Whoever it was has my password now.
}
-> bye

=== ca10 ===
{ kit_ca10_check_choice == "paste" || kit_ca10_check_choice == "silent":
    Darren Price: I pasted that line. IT have taken my machine and signed me out of everything.
    -> bye
}
{ kit_key_caught:
    Darren Price: Those fake device-check prompts catch people out all the time, careful people included.
- else:
    Darren Price: The machine from this morning is still with IT. They reckon it'll be the afternoon before it's back.
}
-> bye

=== ca16 ===
{ kit_key_caught:
    Darren Price: Good thinking. Keeping sign-ins to one person saves a lot of untangling later.
- else:
    Darren Price: Folk still share logins when they're stuck. Makes it murder to work out who did what.
}
-> bye

=== ca19 ===
{ kit_ca19_restart_choice == "now":
    Darren Price: Restarted, and the updates are in. I'm back at the sign-in screen.
    -> bye
}
{ kit_ca19_restart_choice == "tonight":
    Darren Price: It's set to restart tonight, and I'm leaving it on.
    -> bye
}
{ kit_ca19_restart_choice == "monday" || kit_ca19_restart_choice == "silent":
    Darren Price: Still says restart pending. Monday, unless it does it itself first.
    -> bye
}
{ kit_key_caught:
    Darren Price: Nice one. Catching it early means IT can box it off before it spreads.
- else:
    Darren Price: IT have pulled a second machine off the network. Leo's locked screen wasn't reported in time.
}
-> bye

// Slip scene (A3a): plays once, only after a slip, before the practice question is answered.
// Reached only through the ca05 branch of start or the ca05 request bark, so it never fires in another shell.
=== ca05_visit ===
{ not kit_key_caught && kit_ca05_prompt_choice == "":
    ~ kit_ca05_prompt_heard = true
    Darren Price: A colleague signed in on one of those copied sign-in pages earlier this week.
    Darren Price: By the afternoon the attacker was using her account to send the same link to half her contacts.
    Darren Price: Anyway. I've a voicemail waiting, and the email took me straight to our sign-in page.
}
-> ca05_prompt

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca05_prompt ===
{ kit_ca05_moved:
    -> bye
}
{ kit_ca05_prompt_choice == "stop" || kit_ca05_prompt_choice == "approve" || kit_ca05_prompt_choice == "silent" || kit_ca05_done:
    -> ca05
}
Darren Price: Password's in, and now my phone wants me to approve it. Fine to say yes?
{ kit_ca05_prompt_choice == "":
    ~ kit_ca05_prompt_choice = "asked"
}
+ [Deny it. Check voicemail the usual way, and report it now.]
    { kit_ca05_prompt_choice != "asked": -> ca05_prompt }
    ~ kit_ca05_prompt_choice = "stop"
    Darren Price: Right, denied. I'll report it now and change my password.
    #exit_conversation
    -> DONE
+ [Approve it. The prompt's from Quayholt, so it's real.]
    { kit_ca05_prompt_choice != "asked": -> ca05_prompt }
    ~ kit_ca05_prompt_choice = "approve"
    Darren Price: Done. That's me in. #delivery: cheerful, unbothered
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca05_prompt_choice != "asked": -> ca05_prompt }
    ~ kit_ca05_prompt_choice = "silent"
    Darren Price: No answer? ...I'll say yes, then.
    #exit_conversation
    -> DONE

// Slip scene (A3a): plays once, only after a slip, before the practice question is answered.
// Reached only through the ca10 branch of start or the ca10 request bark, so it never fires in another shell.
=== ca10_visit ===
{ not kit_key_caught && kit_ca10_check_choice == "":
    ~ kit_ca10_check_heard = true
    Darren Price: Someone on the floor got one of those verify boxes this morning. Pressed the keys and pasted the line it gave them.
    Darren Price: That line ran the attacker's program, with nothing on screen. IT have carried the machine off to rebuild it.
    Darren Price: Now one's come up on mine, on a supplier site I use every week.
}
-> ca10_check

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
=== ca10_check ===
{ kit_ca10_moved:
    -> bye
}
{ kit_ca10_check_choice == "close" || kit_ca10_check_choice == "paste" || kit_ca10_check_choice == "silent" || kit_ca10_done:
    -> ca10
}
Darren Price: It says press Windows and R, then paste and press Enter. It's off my bookmarks. Shall I?
{ kit_ca10_check_choice == "":
    ~ kit_ca10_check_choice = "asked"
}
+ [Close that tab and ring security now.]
    { kit_ca10_check_choice != "asked": -> ca10_check }
    ~ kit_ca10_check_choice = "close"
    Darren Price: Closing it. I haven't touched a key.
    Darren Price: Ringing security now. I'll give them the supplier's name, so they can warn Fernside and block that page for everyone.
    Darren Price: Nothing ran on this machine, so there's nothing for IT to take away. #delivery: dry, relieved
    #exit_conversation
    -> DONE
+ [Go on. Your phone prompt still guards the account.]
    { kit_ca10_check_choice != "asked": -> ca10_check }
    ~ kit_ca10_check_choice = "paste"
    Darren Price: Pasted. The box has gone. #delivery: cheerful, unbothered
    Darren Price: The screen flickered once, and that's all. Odd. #delivery: puzzled
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca10_check_choice != "asked": -> ca10_check }
    ~ kit_ca10_check_choice = "silent"
    Darren Price: Nothing? It's off my bookmarks, so it must be fine. I'll paste it. #delivery: shrugging
    Darren Price: Done. The box has gone, and the screen flickered once. #delivery: puzzled
    #exit_conversation
    -> DONE

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice shows only "(End of conversation)" in person-chat (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca08_react ===
{ kit_key_caught:
    Darren Price: Someone flagged that one quick. Once they're in an account they send as you, so a fast shout boxes them in. #delivery: approving, dry
- else:
    Darren Price: The first odd sign after a click is the one to shout about. Sooner it's reported, the less they reach. #delivery: dry, matter-of-fact
}
-> bye

=== ca10_react ===
{ kit_key_caught:
    Darren Price: Someone saw through that verify box. No real check tells you to press keys and paste. That paste runs a hidden command. #delivery: approving, dry
- else:
    Darren Price: A check that tells you to press keys or paste something isn't a check. Close it, touch nothing, and ring security. #delivery: dry, matter-of-fact
}
-> bye

=== ca16_react ===
{ kit_key_caught:
    Darren Price: Keep a login to one person and the odd sign-in stands out. Share it and there's nowhere to spot them. #delivery: approving, dry
- else:
    Darren Price: A borrowed login hides whoever's using it among the rest of us. That's exactly what someone up to no good counts on. #delivery: dry, matter-of-fact
}
-> bye

=== ca19_react ===
{ kit_key_caught:
    Darren Price: Caught before it spread. It locks whatever it reaches, then waits for someone to pay to get it back. #delivery: approving, dry
- else:
    Darren Price: A locked screen with a countdown and a demand to pay is ransomware. Get security on it fast, from another phone, before it spreads further. #delivery: dry, matter-of-fact
}
-> bye

// ca19: Darren asks whether his restart can wait. Reached from the ask bark, or from an early click
// before the bark lands. A bark's knot sticks, so a second entry never re-answers. Once an answer is in
// or the beat is over, a click goes to the after-lines in ca19.
=== ca19_restart ===
{ kit_ca19_done || (kit_ca19_restart_choice != "" && kit_ca19_restart_choice != "asked"):
    -> ca19
}
Darren Price: Mine wants to restart again, and I've got the quarterly claims open. It only came through yesterday. Can it wait till Monday?
{ kit_ca19_restart_choice == "":
    ~ kit_ca19_restart_choice = "asked"
}
+ [Monday's fine. It's only an update.]
    { kit_ca19_restart_choice != "asked": -> ca19_restart }
    ~ kit_ca19_restart_choice = "monday"
    Darren Price: Lovely. Monday it is. #delivery: relieved
    #exit_conversation
    -> DONE
+ [Save the claims and restart it now.]
    { kit_ca19_restart_choice != "asked": -> ca19_restart }
    ~ kit_ca19_restart_choice = "now"
    Darren Price: Fair enough. Saving now.
    #exit_conversation
    -> DONE
+ [Set it for tonight and leave it on.]
    { kit_ca19_restart_choice != "asked": -> ca19_restart }
    ~ kit_ca19_restart_choice = "tonight"
    Darren Price: Tonight, then. I'll leave it switched on.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca19_restart_choice != "asked": -> ca19_restart }
    ~ kit_ca19_restart_choice = "silent"
    #exit_conversation
    -> DONE
