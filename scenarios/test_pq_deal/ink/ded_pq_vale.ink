// Stub for the dealt-case test: the same lines for every role.
VAR pq_heard_alarm = false
VAR pq_ded_pq_vale_taken = false

=== start ===
Ada Vale: Evening. #set_global:pq_ded_pq_vale_taken:true
-> topics

=== topics ===
+ [Anything to tell me?] -> nothing

=== nothing ===
Ada Vale: Not tonight.
-> END
