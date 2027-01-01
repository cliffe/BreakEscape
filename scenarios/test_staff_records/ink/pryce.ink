// test_staff_records: Mr Pryce's hub. The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.

=== start ===
Morning. Bad business, this.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye #kind:leave]
    Good luck with it.
    #exit_conversation
    -> END
