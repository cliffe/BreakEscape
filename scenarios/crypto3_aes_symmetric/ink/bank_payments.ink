// Harbour and County Payments: the bank's automatic text line. Its texts (refusal, second refusal,
// receipt, key replies) come from the scenario. This is the thread's home knot. Phone resting knot: choices only.

=== start ===
+ [Hello?]
    This number does not accept replies. Use the incident form or the upload screen on the bank portal.
    -> start
+ [(Close.)]
    #exit_conversation
    -> start
