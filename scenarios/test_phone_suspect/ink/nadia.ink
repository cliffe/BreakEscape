VAR hub_quiet = false

=== start ===
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    {&Yes?|Anything else?}
}
+ [Hello.]
    Hi. Busy morning, sorry.
    -> hub
+ [Bye.]
    ~ hub_quiet = true
    See you later.
    #exit_conversation
    -> hub
