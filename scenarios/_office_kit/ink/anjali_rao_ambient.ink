VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca05_moved = false
VAR kit_ca10_moved = false
VAR kit_ca03_choice = ""  // Synced scenario global
VAR kit_ca03_heard = false  // Synced scenario global
VAR kit_ca03_done = false  // Synced scenario global
VAR kit_ca03_there = false  // Synced scenario global: she has reached the spare desk (ca03 only; false elsewhere)
VAR kit_ca03_out = false  // Synced scenario global: the sign-out is under way (ca03 only; false elsewhere)

=== start ===
// A question that is pending (she is at the spare desk, the caller is on the line, no answer yet) wins
// over the ambient line, so a first talk before the ask bark lands goes straight to it.
{ kit_ca03_there && kit_ca03_out && !kit_ca03_done && kit_ca03_choice == "":
    -> ca03_visit
}
// The sign-out has started but she is not at the spare desk yet (no question to answer): say where to find her.
{ kit_ca03_out && !kit_ca03_there && !kit_ca03_done && kit_ca03_choice == "":
    Anjali Rao: I'm just going over to the spare desk. Come and find me there in a minute.
    -> bye
}
{ kit_defend_done:
    { kit_ep == "ca03": -> ca03 }
    { kit_ep == "ca05": -> ca05 }
    { kit_ep == "ca10": -> ca10 }
}
Anjali Rao: Hello. Grab a drink from the cooler whenever you like.
-> bye

=== ca03 ===
{ kit_ca03_choice == "read" || kit_ca03_choice == "silent" || (kit_ca03_choice == "asked" && kit_ca03_done):
    Anjali Rao: I should have hung up. IT have locked me out with everyone else. #delivery: rueful
    -> bye
}
{ kit_key_caught:
    Anjali Rao: Well caught. They'd have kept sending those until somebody gave in.
- else:
    Anjali Rao: We've had a few callers pushing for password resets this week. Worth a second look.
}
-> bye

// Slip runs only: the colleague's account is broken into, and she tells the player before the question.
// The first line inside the block sets "asked" (timer race rule). The not-done guard stops a stale
// slip bark click after done replaying the scene. A clean run goes straight to the question.
=== ca03_visit ===
{ not kit_ca03_done && not kit_key_caught && kit_ca03_choice == "":
    ~ kit_ca03_heard = true
    Anjali Rao: They signed in from a computer on the other side of the world, and read the claims files and the mail before any of us got in. #delivery: low and shaken
    Anjali Rao: A prompt nobody was expecting got approved, and that was all it took. #delivery: quiet
}
-> ca03_ask

// Reached from the ask bark. A bark's knot sticks, so a second entry never re-answers. Once an
// answer is in or the beat is over, a click goes to the after-line in ca03.
=== ca03_ask ===
{ kit_ca03_choice == "read" || kit_ca03_choice == "silent" || kit_ca03_choice == "stop" || kit_ca03_done:
    -> ca03
}
Anjali Rao: There's a caller saying he's from IT. He wants me to read him the number on this sign-in prompt, to clear the error. Should I?
{ kit_ca03_choice == "":
    ~ kit_ca03_choice = "asked"
}
- (menu)
+ [What's the risk in reading it out?]
    Anjali Rao: If he isn't really from IT, reading him that number lets him straight into the account. #delivery: thinking aloud, wary
    -> menu
+ [Don't read it out. Hang up and report it.]
    { kit_ca03_choice != "asked": -> ca03_ask }
    ~ kit_ca03_choice = "stop"
    Anjali Rao: Right. Phone down, and I'll report it. #delivery: decisive
    #exit_conversation
    -> DONE
+ [Read it to him so the error clears.]
    { kit_ca03_choice != "asked": -> ca03_ask }
    ~ kit_ca03_choice = "read"
    Anjali Rao: Reading it out now. #delivery: helpful, unbothered
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca03_choice != "asked": -> ca03_ask }
    ~ kit_ca03_choice = "silent"
    #exit_conversation
    -> DONE

=== ca05 ===
{ kit_ca05_moved && kit_key_caught:
    -> bye
}
{ kit_key_caught:
    Anjali Rao: Good spot. The page was a near-perfect copy of our own sign-in.
- else:
    Anjali Rao: The alerts keep flagging lookalike sign-in pages. They're getting harder to tell apart.
}
-> bye

=== ca10 ===
{ kit_ca10_moved:
    -> bye
}
{ kit_key_caught:
    Anjali Rao: Those fake security checks are built to look completely routine, even to people who know what to look for.
- else:
    Anjali Rao: Had a device pulled for a dodgy download today. The fake check looked genuine enough.
}
-> bye

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice shows only "(End of conversation)" in person-chat (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca03_react ===
{ kit_key_caught:
    Anjali Rao: Someone clocked that late-night sign-in prompt for what it was. They've already got the password, and that tap is the only thing left in their way. #delivery: approving, calm
- else:
    Anjali Rao: A sign-in prompt you never kicked off means someone already has the password and is hoping you'll tap yes. Deny it. #delivery: calm, matter-of-fact
}
-> bye
