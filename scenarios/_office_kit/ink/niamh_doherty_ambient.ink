VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca16_out = false  // Synced scenario global
VAR kit_ca16_asked = false
VAR kit_ca16_signin_choice = ""  // Synced scenario global
VAR kit_ca16_signin_heard = false  // Synced scenario global
VAR kit_ca16_done = false

=== start ===
// A click before the request bark lands (or the ask flag is set) still opens the request, so an early click never strands it.
{ kit_ca16_asked || (kit_ca16_out && not kit_ca16_done):
    -> ca16_visit
}
{ kit_defend_done:
    { kit_ep == "ca00": -> ca00 }
    { kit_ep == "ca03": -> ca03 }
    { kit_ep == "ca08": -> ca08 }
    { kit_ep == "ca16": -> ca16 }
    { kit_ep == "ca19": -> ca19 }
}
Niamh Doherty: Hiya. There's a water cooler over by the wall if you need it.
-> bye

// ca00 convention (brief 1.3): staff open on this knot directly, no branch.
=== ca00 ===
Niamh Doherty: Hiya, welcome in. Give us a shout if you need anything at all.
-> bye

=== ca03 ===
{ kit_key_caught:
    Niamh Doherty: Good spot on that sign-in prompt nobody started. One tap and they'd have been in.
- else:
    Niamh Doherty: Helpdesk's had a run of odd reset calls lately. Keeps us all on our toes.
}
-> bye

=== ca08 ===
{ kit_key_caught:
    Niamh Doherty: Lovely work flagging that quick. The sooner it's reported, the sooner we're back up.
- else:
    Niamh Doherty: Half the floor was locked out of a system earlier. Proper pain when it happens. #delivery: mild, weary exasperation, a bit put out, like she's still annoyed about it
}
-> bye

=== ca16 ===
{ kit_ca16_signin_choice == "lend":
    Niamh Doherty: I've been on your login, so what I do is logged as you.
    -> bye
}
// An empty choice after the beat: she never got to ask, so the same neutral line, with no praise.
{ kit_ca16_signin_choice == "silent" || (kit_ca16_signin_choice == "" && kit_ca16_done):
    Niamh Doherty: I rang the service desk in the end, and they reset mine.
    -> bye
}
{ kit_key_caught:
    Niamh Doherty: Nice one. Easier all round when everyone's working under their own name.
- else:
    Niamh Doherty: IT are still going through what was opened under that borrowed login.
}
-> bye

=== ca19 ===
{ kit_key_caught:
    Niamh Doherty: You flagged Leo's locked screen fast, so IT pulled his laptop off the network before it reached mine.
- else:
    Niamh Doherty: Nobody flagged Leo's locked screen in time, so it spread to my laptop too. IT are rebuilding it now, and I've lost this morning's work.
}
-> bye

// Slip scene (A3a): plays once, only after a slip, before the sign-in question is answered.
// It marks her as heard: closing the chat from here on unanswered starts the tail timer.
// Reached only through the ca16 branch of start or the ca16 request bark, so it never fires in another shell.
=== ca16_visit ===
{ kit_ca16_signin_choice == "":
    ~ kit_ca16_signin_heard = true
}
{ not kit_key_caught && kit_ca16_signin_choice == "":
    Niamh Doherty: Reuben's email asking to borrow a login went round the floor. Nobody flagged it, and someone on claims said yes.
    Niamh Doherty: He opened a client file his team can't normally see, and it's logged under her name. She's spent the afternoon explaining that to IT.
    Niamh Doherty: Now I can't get into my own account, and I've a client call at four.
}
-> ca16_signin

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over a late click gets the stub, so no answer lands after the recap.
// Choices already on screen still count (no timer records "silent" under an open chat).
=== ca16_signin ===
{ kit_ca16_signin_choice == "desk" || kit_ca16_signin_choice == "lend" || kit_ca16_signin_choice == "silent" || kit_ca16_done:
    -> ca16
}
Niamh Doherty: It won't take my password at all. Could I borrow your login for an hour?
Niamh Doherty: If you're tied up, no bother. I'll sort something out myself.
{ kit_ca16_signin_choice == "":
    ~ kit_ca16_signin_choice = "asked"
}
+ [I can't lend mine, but the service desk can sort yours.]
    -> ca16_reply_desk
+ [Go on, take mine for an hour. I'll sign you in.]
    -> ca16_reply_lend
+ [\[Say nothing\]]
    -> ca16_no_reply

// "[Say nothing]" can sit where the Skip button was, so a late tap picks it. The first pick records nothing and
// she checks; the choice stays "asked", so a reload here counts as mid-question.
=== ca16_no_reply ===
{ kit_ca16_signin_choice != "asked" && kit_ca16_signin_choice != "silent": -> ca16_signin }
Niamh Doherty: Is that a no?
+ [I can't lend mine, but the service desk can sort yours.]
    -> ca16_reply_desk
+ [Go on, take mine for an hour. I'll sign you in.]
    -> ca16_reply_lend
+ [\[Say nothing\]]
    -> ca16_reply_silent

=== ca16_reply_desk ===
{ kit_ca16_signin_choice != "asked" && kit_ca16_signin_choice != "silent": -> ca16_signin }
~ kit_ca16_signin_choice = "desk"
Niamh Doherty: No, you're right. I'll ring the service desk.
#exit_conversation
-> DONE

=== ca16_reply_lend ===
{ kit_ca16_signin_choice != "asked" && kit_ca16_signin_choice != "silent": -> ca16_signin }
~ kit_ca16_signin_choice = "lend"
Niamh Doherty: Ta, you're a star. I'll be quick. #delivery: quick, grateful, already turning back to work
#exit_conversation
-> DONE

=== ca16_reply_silent ===
{ kit_ca16_signin_choice != "asked" && kit_ca16_signin_choice != "silent": -> ca16_signin }
~ kit_ca16_signin_choice = "silent"
#exit_conversation
-> DONE

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice shows only "(End of conversation)" in person-chat (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE
