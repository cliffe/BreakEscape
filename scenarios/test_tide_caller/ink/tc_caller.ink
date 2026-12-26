// test_tide_caller: the cold caller on the front desk phone (T5 tide events, slice 8).
// Voiced call on the desk phone object, not the player's phone. About 8 caller lines.
// Refusing or asking for a number completes the hidden fix task (the server closes the event as handled).
// Reading the list out sets tc_caller_gave: the same cost as ignoring the phone.
VAR tc_caller_asked_who = false

=== start ===
Evening. Is that the lodge? Gordon Pryce, Marine Mutual Insurance.
With this flood warning I need your members list tonight. Names and room numbers, for the cover.
Quick as you can. My office shuts at nine.
-> choose

=== choose ===
+ {not tc_caller_asked_who} [Who did you say you were?]
    ~ tc_caller_asked_who = true
    Gordon Pryce. Marine Mutual. Look, I'm in a real hurry here.
    -> choose
+ [We don't give that out over the phone.]
    Fine. Your problem if the claim's turned down. #set_global:tc_caller_refused:true
    -> handled
+ [Give me your number. I'll ring you back.]
    A number? Er... I'll ring you. Bad line. #set_global:tc_caller_checked:true
    -> handled
+ [All right. I'll read it out.]
    Lovely. Go on, I'm writing. #set_global:tc_caller_gave:true
    Got the lot. Cheers. #set_global:tc_caller_done:true
    #exit_conversation
    -> DONE

=== handled ===
#complete_task:tc_caller_fixed
#set_global:tc_caller_done:true
#exit_conversation
-> DONE
