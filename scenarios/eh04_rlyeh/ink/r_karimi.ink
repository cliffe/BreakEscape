// Hamid Karimi: skeleton stub. Full dialogue comes later (C3); keep the conditions and tags.

VAR pq_karimi_taken = false
VAR karimi_key_given = false

=== start ===
Hamid: Nothing out there but water and that island.
-> hub

=== hub ===
+ {not pq_karimi_taken} [Is there anything you need?] -> errand
+ {pq_karimi_taken and not karimi_key_given} [The locker's shut. Have you got the key?] -> key
+ [I'll leave you to it.]
    #exit_conversation
    Hamid: Mm.
    -> hub

=== errand ===
#set_global:pq_karimi_taken:true
~ pq_karimi_taken = true
Hamid: My lamp's in the distress locker. Could you bring it out to me?
-> hub

=== key ===
#set_global:karimi_key_given:true
~ karimi_key_given = true
#give_item:key:distress_key
Hamid: Here. That's the only one.
-> hub
