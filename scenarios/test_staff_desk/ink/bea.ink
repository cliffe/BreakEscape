// test_staff_desk: Bea runs the guest house. The wrap-up call asks who was at the safe.
// A wrong name gets a reason and the question again; nothing closes.
VAR guest_log_read = false

=== start ===
Bea here. The takings were in the luggage room safe at ten last night. At seven they'd gone.
Three guests stayed over. The front desk PC keeps the door records.
-> hub

=== hub ===
+ [Where do I start?]
    Your laptop's on the floor by the sign. Put it on the network and look around.
    -> hub
+ [I'll get on with it.]
    Thank you.
    #exit_conversation
    -> DONE

=== wrap_call ===
// lint: call-knot
{ not guest_log_read:
    Have you seen the door records? I don't want to guess about a guest.
    #exit_conversation
    -> DONE
}
So who was at the safe?
+ [Mr Pryce, Room 1. #ending_check]
    # complete_task:wrap_up
    Key R1, at twenty past eleven. I'll talk to him before he checks out. Thank you.
    #exit_conversation
    -> DONE
+ [Ms Haddad, Room 2.]
    Her key was used at five to nine. I locked up at ten and the money was still there.
    -> wrap_call
+ [Mr Boateng, Room 3.]
    The log only has his key on the front door.
    -> wrap_call
+ [Let me look again.]
    Take your time.
    #exit_conversation
    -> DONE
