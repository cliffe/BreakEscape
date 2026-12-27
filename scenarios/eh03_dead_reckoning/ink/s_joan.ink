// Joan Kettering: skeleton stub. Full dialogue comes later.

VAR pq_joan_taken = false

=== start ===
Joan: Watch your step. The deck plates are greasy.
-> hub

=== hub ===
+ {not pq_joan_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Joan: Right.
    -> hub

=== errand ===
#set_global:pq_joan_taken:true
~ pq_joan_taken = true
Joan: Bring me my engine logbook, would you? It's in the log drawer.
-> hub
