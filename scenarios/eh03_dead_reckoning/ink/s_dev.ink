// Dev Raman: skeleton stub. Full dialogue comes later.

VAR pq_dev_taken = false

=== start ===
Dev: Evening. I'm on the bridge tonight.
-> hub

=== hub ===
+ {not pq_dev_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Dev: All right.
    -> hub

=== errand ===
#set_global:pq_dev_taken:true
~ pq_dev_taken = true
Dev: Could you bring me my star-sight workbook? It's in my footlocker.
-> hub
