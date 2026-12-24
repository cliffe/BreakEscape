VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca06_out = false  // Synced scenario global
VAR kit_ca06_asked = false
VAR kit_ca06_notice_choice = ""  // Synced scenario global
VAR kit_ca06_notice_heard = false  // Synced scenario global
VAR kit_ca06_done = false
VAR kit_ca06_debriefed = false  // Synced scenario global
VAR kit_ca02_moved = false

=== start ===
// Deliver the permit question whenever the beat is live and still unresolved (no final choice yet),
// so a player who reads the notice and then talks to Zainab always gets it, even after the backstop
// timer has set kit_ca06_done. A final choice (check/fine/silent) falls through to the ca06 recap.
// "asked" is the transient marker ca06_notice sets on first entry and still counts as unresolved.
// Once the debrief has been seen the question is over, whatever the player did.
{ not kit_ca06_debriefed && (kit_ca06_asked || (kit_ca06_out && (kit_ca06_notice_choice == "" || kit_ca06_notice_choice == "asked"))):
    -> ca06_visit
}
{ kit_defend_done:
    { kit_ep == "ca02": -> ca02 }
    { kit_ep == "ca06": -> ca06 }
}
Zainab Hussain: Hiya. Your spot's the training kiosk over there when you're ready. Help yourself to the drinks machine too, it's just there.
-> bye

=== ca02 ===
{ kit_ca02_moved:
    -> bye
}
{ kit_key_caught:
    Zainab Hussain: That CV wanted a second click before it would open. Let one like that run and HR's machine is out for a week.
- else:
    Zainab Hussain: Heard HR had a scare with an application. Easy to click when the inbox is heaving.
}
-> bye

=== ca06 ===
{
- kit_ca06_notice_choice == "fine":
    Zainab Hussain: I went ahead with that permit renewal. It took my card details, then a text asked for a code and I gave it one. We should have rung Facilities first.
- kit_ca06_notice_choice == "silent":
    Zainab Hussain: I scanned that permit notice in the end. It took my card details, then a text asked for a code and I gave it one. I should have rung Facilities first.
- kit_key_caught:
    Zainab Hussain: Nice one. Out on the road you'd scan that barrier code in a heartbeat, so glad you clocked it.
- kit_ca06_notice_choice == "check":
    Zainab Hussain: Facilities had nothing on file about renewing permits. Glad we rang before I put my card in.
- kit_ca06_out:
    Zainab Hussain: That permit notice is still on the wall. Somebody wants to ring Facilities before it gets scanned.
- else:
    Zainab Hussain: After that barrier code, I'm opening the parking app myself from now on.
}
-> bye

=== ca06_visit ===
{ not kit_key_caught && (kit_ca06_notice_choice == "" || kit_ca06_notice_choice == "asked"):
    ~ kit_ca06_notice_heard = true
    Zainab Hussain: That barrier code in the car park is still up. Nobody reported it, so one of the depot lads scanned it on his break and put his card details in. #delivery: steady, serious
    Zainab Hussain: Within the hour the bank had stopped his card, after payments he never made.
    Zainab Hussain: And now there's a parking notice gone up in here and all.
}
-> ca06_notice

// Reached from the request bark. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is resolved (a real choice was made) a late click gets the stub, so no answer
// lands after the recap. The timeout flag kit_ca06_done does not count as resolved here, so a
// player who only now walks up still gets the question.
=== ca06_notice ===
// A bark's pending knot can still land here after the debrief: the question is over by then.
{ kit_ca06_debriefed:
    -> ca06
}
{ kit_ca06_notice_choice == "check" || kit_ca06_notice_choice == "fine" || kit_ca06_notice_choice == "silent":
    -> ca06
}
Zainab Hussain: This one says my parking permit needs renewing. Is it one of ours?
{ kit_ca06_notice_choice == "":
    ~ kit_ca06_notice_choice = "asked"
}
+ [Check it with Facilities on the number you already have.]
    { kit_ca06_notice_choice != "asked": -> ca06_notice }
    ~ kit_ca06_notice_choice = "check"
    Zainab Hussain: Good idea. I'll ring Facilities from my desk before I touch it.
    #exit_conversation
    -> DONE
+ [It's got the car park name on. Looks like ours. Go ahead.]
    { kit_ca06_notice_choice != "asked": -> ca06_notice }
    ~ kit_ca06_notice_choice = "fine"
    Zainab Hussain: Lovely. I'll get it sorted now, then. #delivery: cheerful, breezy
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca06_notice_choice != "asked": -> ca06_notice }
    ~ kit_ca06_notice_choice = "silent"
    #exit_conversation
    -> DONE

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
// A talk closed with X rests on this choice, and a reopen re-enters this knot. If the permit
// beat has gone live since (notice read, no final choice yet), ask it here. Unlike start's test,
// kit_ca06_asked alone does not qualify: ca06_notice sends a final choice back here via ca06.
=== bye ===
{ not kit_ca06_debriefed && (kit_ca06_asked || kit_ca06_out) && (kit_ca06_notice_choice == "" || kit_ca06_notice_choice == "asked"):
    -> ca06_visit
}
+ [See you later.]
    #exit_conversation
    -> DONE

=== ca06_react ===
{ kit_key_caught:
    Zainab Hussain: Nice. That code's just a sticker on an official notice, and it's your card details it's really after. #delivery: steady, approving
- else:
    Zainab Hussain: A code on a proper-looking notice, who'd think twice? That's the whole con. Open the parking app yourself instead. #delivery: steady, matter-of-fact
}
-> bye
