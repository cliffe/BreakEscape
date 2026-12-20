VAR pq_vish_clerk_handed = false
VAR pq_vish_clerk_revealed = false
VAR pq_vish_clerk_seen = false
VAR pq_vish_clerk_taken = false
VAR pq_vish_clerk_refused = ""
VAR vish_desk_burned = false

=== start ===
Nell Brook: Kit is locked out. Get the desk to reset it and I will vouch for you. #set_global:pq_vish_clerk_taken:true #set_global:pq_vish_talked:true
-> topics

=== topics ===
+ [Not yet.] -> topics
+ [The reset is done.] -> hand_over
+ [Close the case.] -> close_check
+ [Goodbye.] #exit_conversation
    -> END

=== hand_over ===
{ pq_vish_clerk_handed:
    Nell Brook: You have already told me.
    -> END
}
{ vish_desk_burned:
    Nell Brook: The desk shut your request. I can't vouch for you now.
    -> END
}
Narrator: You tell Nell the reset is done. #quest:vish_clerk
{ pq_vish_clerk_refused != "":
    -> refused
}
Nell Brook: Good. I'll vouch for you.
-> END

=== refused ===
{
- pq_vish_clerk_refused == "steps":
    Nell Brook: Kit is still locked out. Come back when it is done.
- else:
    Narrator: Nothing happens. Try again in a moment.
}
-> END

=== close_check ===
Narrator: Anyone you haven't named is cleared, and the report goes up. Send it?
+ [Yes, send it] -> send
+ [Not yet] -> topics

=== send ===
Narrator: Sent. #verdict_close
#verdict:report:vish_owner
-> END
