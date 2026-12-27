// Aaliyah Brooks: skeleton stub. Full dialogue comes later (C3); keep the conditions and tags.

VAR pq_brooks_taken = false

=== start ===
Aaliyah: Engines are quiet. For now.
-> hub

=== hub ===
+ {not pq_brooks_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Aaliyah: Right.
    -> hub

=== errand ===
#set_global:pq_brooks_taken:true
~ pq_brooks_taken = true
Aaliyah: I sent an email to the bridge printer. Could you fetch it for me?
-> hub
