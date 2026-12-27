// Conor Devlin: skeleton stub. Full dialogue comes later.

VAR pq_conor_taken = false

=== start ===
Conor: Hello. The radio room's a bit cramped.
-> hub

=== hub ===
+ {not pq_conor_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Conor: See you.
    -> hub

=== errand ===
#set_global:pq_conor_taken:true
~ pq_conor_taken = true
Conor: Can you fetch my Wi-Fi price list? It's in my toolbox.
-> hub
