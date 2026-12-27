// Luis Ferreira: skeleton stub. Full dialogue comes later.

VAR pq_luis_taken = false

=== start ===
Luis: Evening. The kettle's still warm.
-> hub

=== hub ===
+ {not pq_luis_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Luis: Come back if you're hungry.
    -> hub

=== errand ===
#set_global:pq_luis_taken:true
~ pq_luis_taken = true
Luis: Bring me the ninth tray, covered. It's on the galley counter.
-> hub
