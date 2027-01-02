// test_staff_records: Ms Haddad's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
Oh, hello. Is this about the money?
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    I hope you find it.
    #exit_conversation
    -> END
