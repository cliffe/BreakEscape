VAR helpdesk_vish_desk_result = ""
VAR vish_desk_burned = false
VAR vish_tries_left = 3
VAR vish_reset_done = false

=== start ===
Staff desk. Ring any time.
-> rest

= rest
+ [(Put the phone down.)] #exit_conversation
    -> rest

=== desk_call ===
// lint: call-knot
Staff desk. What do you need?
-> hub

=== hub ===
+ {not vish_reset_done and not vish_desk_burned} [I need my password reset.]
    -> request
+ [Hang up.] #exit_conversation
    -> DONE

=== request ===
~ helpdesk_vish_desk_result = ""
Fill in the form and tell me when you're done. #helpdesk_request:vish_desk
+ [That's everything.]
    -> verdict

=== verdict ===
{
- helpdesk_vish_desk_result == "granted":
    ~ vish_reset_done = true
    Done. The reset has gone through. #complete_task:get_reset #exit_conversation
    -> DONE
- vish_desk_burned:
    That's three that didn't match. I'm closing this request. #exit_conversation
    -> DONE
- helpdesk_vish_desk_result == "refused" && vish_tries_left == 1:
    That doesn't match our records. One more wrong answer and I close this request.
    -> hub
- helpdesk_vish_desk_result == "refused":
    That doesn't match our records. Check your details and ring back.
    -> hub
- else:
    No bother. Ring back when you have the details.
    -> hub
}
