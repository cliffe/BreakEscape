VAR kit_defend_done = false
VAR kit_ep = ""
VAR kit_key_caught = false
VAR kit_ca13_moved = false
VAR kit_ca01_out = false  // Synced scenario global
VAR kit_ca01_asked = false  // Synced scenario global
VAR kit_ca01_form_choice = ""  // Synced scenario global
VAR kit_ca01_form_heard = false  // Synced scenario global
VAR kit_ca01_done = false  // Synced scenario global

=== start ===
// A click before the visit bark lands (or the ask flag is set) still opens the visit, so an early click never strands it.
{ kit_ca01_asked || (kit_ca01_out && not kit_ca01_done):
    -> ca01_visit
}
{ kit_defend_done:
    { kit_ep == "ca01": -> ca01 }
    { kit_ep == "ca13": -> ca13 }
}
Agnieszka Duda: Hiya. The water cooler's over there if you need it.
-> bye

=== ca13 ===
{ kit_ca13_moved && kit_key_caught:
    -> bye
}
{ kit_key_caught:
    Agnieszka Duda: Well spotted. That assistant will summarise anything, even a trap.
- else:
    Agnieszka Duda: A customer rang asking why we'd been in touch. Nobody here had.
}
-> bye

// ca01 is kept the last episode knot before bye so the QS stub test reads only its branch lines.
=== ca01 ===
{ kit_key_caught:
    Agnieszka Duda: Nice one, catching that. Saved the whole floor a headache.
- else:
    Agnieszka Duda: Busy one on the payments inbox today. Those bank-change emails keep coming.
}
-> bye

// Every knot ends on this choice: a knot that prints its line and ends at DONE with no
// choice is reported as ended on that same continue, and person-chat then shows only
// "(End of conversation)" (GATE_A.md Diagnosis).
=== bye ===
+ [See you later.]
    #exit_conversation
    -> DONE

// Reached only through the ca01 branch of start or the ca01 slip bark, so it never fires in another shell.
// The first line inside the block marks the visit heard (not the question asked: `asked` is written only
// by the question knot, once the question is on screen). A tail timer cannot cut the scene short because
// lapse timers wait out an open chat through idleForMs. Do not put the `asked` setter back here.
// It sits after bye so ca01 stays the last episode knot before bye.
=== ca01_visit ===
{ not kit_ca01_done && not kit_key_caught && kit_ca01_form_choice == "":
    ~ kit_ca01_form_heard = true
    Agnieszka Duda: Harlow are chasing us. Their invoice shows unpaid.
    Agnieszka Duda: The account we paid came from that email.
    Agnieszka Duda: A form has come in, supposedly from them, with a phone number on it.
}
-> ca01_form

// Reached from the visit knot. A bark's knot sticks, so a second entry never re-answers.
// Once the beat is over, or the player has answered, a late click gets the after line.
=== ca01_form ===
{ kit_ca01_form_choice == "ring" || kit_ca01_form_choice == "form" || kit_ca01_form_choice == "silent" || kit_ca01_done:
    -> ca01_after
}
Agnieszka Duda: What would you do with the form?
{ kit_ca01_form_choice == "":
    ~ kit_ca01_form_choice = "asked"
}
+ [Ring Harlow on the number we hold]
    { kit_ca01_form_choice != "asked": -> ca01_form }
    ~ kit_ca01_form_choice = "ring"
    Agnieszka Duda: Right. I'll ring them now.
    #exit_conversation
    -> DONE
+ [Ring the number on the form]
    { kit_ca01_form_choice != "asked": -> ca01_form }
    ~ kit_ca01_form_choice = "form"
    Agnieszka Duda: Right. I'll ring the number on the form.
    #exit_conversation
    -> DONE
+ [\[Say nothing\]]
    { kit_ca01_form_choice != "asked": -> ca01_form }
    ~ kit_ca01_form_choice = "silent"
    #exit_conversation
    -> DONE

=== ca01_after ===
{
    - kit_ca01_form_choice == "ring":
        Agnieszka Duda: I'm ringing Harlow on the number we hold.
    - kit_ca01_form_choice == "form":
        Agnieszka Duda: I rang the number on the form. It wasn't Harlow.
    - else:
        Agnieszka Duda: Finance are ringing Harlow on the number we hold.
}
-> bye
