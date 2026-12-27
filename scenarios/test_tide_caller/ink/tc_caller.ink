// test_tide_caller: the cold caller on the front desk phone (T5 tide events, slice 8).
// Voiced call on the desk phone object, not the player's phone. About 9 caller lines.
// Refusing, or ringing back on the number the lodge already holds, completes the hidden fix task (the server closes the event as handled).
// Reading the list out, or taking the number he offers, sets tc_caller_gave: the pool's lostTo, so the server writes the same cost as ignoring the phone at its next check.
VAR tc_caller_asked_who = false

=== start ===
Evening! Is that the lodge? Gordon Hale, Marine Mutual. Sorry to ring so late.
With this flood warning, could you read me your members list? Names and room numbers.
Two minutes, and I can have everyone covered tonight.
-> choose

=== choose ===
+ {not tc_caller_asked_who} [Who is this again?]
    ~ tc_caller_asked_who = true
    Gordon Hale, Marine Mutual. Very wise to ask. Now, who's first?
    -> choose
+ [Sorry, not over the phone.]
    No, of course. I'd just hate to see anyone go uncovered. Night, then. #set_global:tc_caller_refused:true
    -> handled
+ [I'll ring back on the number we have.]
    Oh, no need for all that! I'll give you my direct line.
    -> his_number
+ [All right, here's the list.]
    Lovely. Fire away, I've got a pen. #set_global:tc_caller_gave:true
    That's the lot? Marvellous. You've been so helpful. #set_global:tc_caller_done:true
    #exit_conversation
    -> DONE

=== his_number ===
+ [No thanks. I'll use the number we have.]
    Ah. Well, it can probably wait until morning. Night! #set_global:tc_caller_checked:true
    -> handled
+ [All right, I'll read it to you on that line.]
    Perfect. It comes straight to me. #set_global:tc_caller_gave:true
    #set_global:tc_caller_done:true
    #exit_conversation
    -> DONE

=== handled ===
#complete_task:tc_caller_fixed
#set_global:tc_caller_done:true
#exit_conversation
-> DONE
