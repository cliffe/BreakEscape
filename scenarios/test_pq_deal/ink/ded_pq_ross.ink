// Stub for the dealt-case test: the same lines for every role.
VAR pq_heard_alarm = false

=== start ===
Sam Ross: Evening.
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
