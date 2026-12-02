// Sofia Marchetti (Quayholt HR) in ca16 only. Her pre/post ink is untouched.
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    Sofia Marchetti: Just passing through. Busy afternoon. #delivery: brisk, friendly
}
+ [Leave her to it.]
    ~ hub_quiet = true
    #exit_conversation
    -> hub
