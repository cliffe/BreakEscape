// Ingrid Solheim: skeleton stub. Full dialogue comes later (C3); keep the conditions and tags.

VAR pq_solheim_taken = false

=== start ===
Ingrid: I've got the wheel. Make it quick.
-> hub

=== hub ===
+ {not pq_solheim_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Ingrid: Fine.
    -> hub

=== errand ===
#set_global:pq_solheim_taken:true
~ pq_solheim_taken = true
Ingrid: My recorder's in the radio spares drawer. Could you bring it up?
-> hub
