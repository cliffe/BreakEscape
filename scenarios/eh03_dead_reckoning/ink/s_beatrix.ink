// Beatrix Lund: skeleton stub. Full dialogue comes later.

VAR pq_beatrix_taken = false

=== start ===
Beatrix: Hello. I'm only a passenger.
-> hub

=== hub ===
+ {not pq_beatrix_taken} [Is there anything you need?] -> errand
+ [I'll leave you to it.]
    #exit_conversation
    Beatrix: Goodbye for now.
    -> hub

=== errand ===
#set_global:pq_beatrix_taken:true
~ pq_beatrix_taken = true
Beatrix: Could you bring me my camera? It's in my footlocker.
-> hub
