// Stub for the dealt-case test: the same lines for every role.
VAR pq_heard_alarm = false
VAR pq_ded_pq_nkem_taken = false

=== start ===
Ife Nkem: Evening. #set_global:pq_ded_pq_nkem_taken:true
-> topics

=== topics ===
+ [Anything to tell me?] -> nothing

=== nothing ===
Ife Nkem: Not tonight.
-> END
