// test_staff_records: Mr Boateng's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
Yes? I was about to go out.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Right.
    #exit_conversation
    -> END
