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
    Morning. If it's about the store room, ask me to my face.
    -> hub
+ [Bye.]
    ~ hub_quiet = true
    Right you are.
    #exit_conversation
    -> hub
