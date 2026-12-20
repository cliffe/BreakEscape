VAR helpdesk_it_desk_result = ""
VAR reset_done = false

=== start ===
IT desk. How can I help?
-> desk

=== ring_call ===
IT desk. How can I help?
-> desk

=== desk ===
+ {not reset_done} [I need an account reset.]
    -> request
+ {not reset_done} [I need a reset, and I'll confirm when I'm done.]
    -> request_confirm
+ [Hang up.] #exit_conversation
    {reset_done:
        You got what you came for.
    - else:
        No problem. Ring back when you have the details.
    }
    -> END

=== request ===
~ helpdesk_it_desk_result = ""
Fill in the form and I will look at it. #helpdesk_request:it_desk
-> verdict

=== verdict ===
{
- helpdesk_it_desk_result == "granted":
    ~ reset_done = true
    Done. The reset's gone through. #complete_task:reset_done
- helpdesk_it_desk_result == "refused":
    I can't do that one. It doesn't check out.
- helpdesk_it_desk_result == "blocked":
    I can't take more requests for that account just now.
- helpdesk_it_desk_result == "unavailable":
    I can't take that request on this line. Nobody here can action it.
- else:
    No problem. Ring back when you have the details.
}
-> desk

// Second route: the shape a real mission writes (eh_lodge's Siobhan call). The result is
// cleared at the top of the knot, the form opens, and the call rests on a choice until the
// player says they are done. The verdict is read after that choice.
=== request_confirm ===
~ helpdesk_it_desk_result = ""
Fill in the form. Tell me when you've sent it. #helpdesk_request:it_desk
* [That's everything.]
    -> confirm_verdict

=== confirm_verdict ===
{
- helpdesk_it_desk_result == "granted":
    ~ reset_done = true
    Done. The reset's gone through. #complete_task:reset_done #exit_conversation
    -> END
- helpdesk_it_desk_result == "refused":
    I can't do that one. It doesn't check out. #exit_conversation
    -> END
- else:
    No problem. Ring back when you have the details.
    -> desk
}
