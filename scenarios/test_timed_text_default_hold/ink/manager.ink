// test_timed_text_default_hold: opens by itself just after the Clerk's chat closes.
=== start ===
-> after_clerk

=== after_clerk ===
Manager: Got a minute before you go?
-> hub

=== hub ===
+ [Ask what's wrong.]
    Manager: Nothing. I wanted to check you found the sign.
    -> hub
+ [Say you have to go.]
    Manager: Off you go, then.
    #exit_conversation
    -> DONE
