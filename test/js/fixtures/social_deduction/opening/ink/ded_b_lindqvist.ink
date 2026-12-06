// Stub for the deduction lints (plan §8 "Fixtures and tests"): the complaint copy and the alarm-gated code.
VAR b_heard_alarm = false

=== start ===
-> topics

=== topics ===
+ [How's the pay?] -> pay
+ {b_heard_alarm} [Tomás heard the server room alarm last night. What happened?] -> alarm
+ [Thanks.] -> END

=== pay ===
Erik Lindqvist: Overtime for the cooling checks has not been paid since August. Here, have a copy. #give_item:notes
Erik Lindqvist: The store cupboard is stuck; I'll open it. #unlock_door:b_store
-> topics

=== alarm ===
Erik Lindqvist: I was in at twenty to twelve and gone by one. Check the log.
Erik Lindqvist: Nair said you'd be coming. Hang on… Right. It's 4417. I'm changing it in the morning.
-> topics
