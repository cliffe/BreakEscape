// Jun Ito: skeleton stub. Full dialogue comes later (C3); keep the conditions and tags.

VAR pq_ito_taken = false
VAR ito_key_given = false

=== start ===
Jun: Radio's mostly static out here.
-> hub

=== hub ===
+ {not pq_ito_taken} [Is there anything you need?] -> errand
+ {pq_ito_taken and not ito_key_given} [How do I get into that drawer?] -> key
+ [I'll leave you to it.]
    #exit_conversation
    Jun: Sure.
    -> hub

=== errand ===
#set_global:pq_ito_taken:true
~ pq_ito_taken = true
Jun: My spare handset is in the radio spares drawer. Could you get it for me?
-> hub

=== key ===
#set_global:ito_key_given:true
~ ito_key_given = true
#give_item:key:spares_drawer_key
Jun: Here's the key. Bring it back after.
-> hub
