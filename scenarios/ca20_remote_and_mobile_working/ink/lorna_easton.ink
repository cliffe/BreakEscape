// ca20 caller, Lorna Easton (phone). Scratch copy for compile checks.
// incoming: the ring's knot. A missed or declined call's "Call back" dials this knot too, so
// it routes to callback once the call is owed (L2 on phone_call_missed and L3 on
// phone_call_declined set ca20_call_owed). Only a placed call reaches callback: the porch
// "Call" button (call entry, knot callback) or "Call back" (incoming, diverted). Opening
// the text thread (start) never does.
VAR ca20_in_cafe = false
VAR ca20_call_owed = false // Synced scenario global
VAR ca20_call_ended = false
VAR ca20_call_code_given = false
VAR ca20_call_pick = ""
VAR ca20_call_overheard = false

=== start ===
{ ca20_call_ended:
    -> revisit
}
{ ca20_call_owed:
    Lorna Easton: No rush. Ring me back when you're somewhere quiet. #delivery: patient, friendly
    #exit_conversation
    -> END
}
-> END

=== incoming ===
{ ca20_call_owed:
    -> callback
}
Lorna Easton: Hello, it's Lorna at Merrin and Sallow. Have you got a minute? #delivery: friendly but a little harried
Lorna Easton: The cleaners are locked out of the new building, and I'm stuck in Leeds. #delivery: harried, apologetic
Lorna Easton: Can you read me the alarm code and which rooms they can use? It's on your survey. #delivery: hopeful, in a hurry
+ [Go on then, I'll read out the code and the rooms.]
    ~ ca20_call_pick = "read_it_out"
    { ca20_in_cafe:
        ~ ca20_call_overheard = true
    }
    ~ ca20_call_code_given = true
    Lorna Easton: Brilliant, thank you. That's them sorted. #delivery: relieved
    ~ ca20_call_ended = true
    #exit_conversation
    -> END
+ [Sure, I'll ring you back in five.]
    ~ ca20_call_owed = true
    ~ ca20_call_pick = "unfinished"
    Lorna Easton: Of course. Step out to the porch and ring me back when you're clear of the queue. #delivery: understanding, unbothered
    #exit_conversation
    -> END

=== callback ===
Lorna Easton: Thanks for ringing back. Is that better? #delivery: friendly, relieved to hear back
+ [Go on then, I'll read out the code and the rooms.]
    ~ ca20_call_code_given = true
    ~ ca20_call_owed = false
    { ca20_in_cafe:
        // Rung back from inside the café: the code goes out where people can hear it.
        ~ ca20_call_pick = "read_it_out"
        ~ ca20_call_overheard = true
        Lorna Easton: Brilliant, thank you. That's them sorted. #delivery: relieved
    - else:
        ~ ca20_call_pick = "call_back"
        Lorna Easton: Perfect. And nobody heard it but me. #delivery: pleased, reassured
    }
    ~ ca20_call_ended = true
    #exit_conversation
    -> END
+ { ca20_in_cafe } [Sure, I'll ring you from the porch in five.]
    // Still inside the café: keep the call owed so the porch Call button stays, nothing read out.
    ~ ca20_call_owed = true
    ~ ca20_call_pick = "unfinished"
    Lorna Easton: Course. Step out to the porch and ring me there. #delivery: easy, patient
    #exit_conversation
    -> END

=== revisit ===
{ ca20_call_code_given:
    Lorna Easton: Thanks again. The cleaners are in now. #delivery: cheerful
- else:
    Lorna Easton: No rush. Ring me back when you're somewhere quiet. #delivery: patient, friendly
}
#exit_conversation
-> END
