VAR helpdesk_it_desk_result = ""
VAR reset_done = false

=== start ===
IT desk. Ring back when you have the details.
-> END

=== ring_call ===
IT desk. How can I help?
-> desk

=== desk ===
+ {not reset_done} [I need an account reset.]
    -> request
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
    The desk's system isn't answering. Try again in a bit.
- else:
    No problem. Ring back when you have the details.
}
-> desk
