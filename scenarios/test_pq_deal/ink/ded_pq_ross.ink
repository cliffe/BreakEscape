// Stub for the dealt-case test: the same lines for every role.
VAR pq_heard_alarm = false
VAR pq_ded_pq_ross_taken = false

=== start ===
Sam Ross: Evening. #set_global:pq_ded_pq_ross_taken:true
-> topics

=== topics ===
+ [Anything to tell me?] -> nothing
+ {pq_heard_alarm} [The archive alarm sounded. What happened?] -> alarm
=== alarm ===
Sam Ross: Nothing to do with me. The archive code is 4417. It changes in the morning.
-> topics

=== nothing ===
Sam Ross: Not tonight.
-> END
