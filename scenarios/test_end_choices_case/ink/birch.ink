// birch in test_end_choices_case. The engine builds the Ask about menu.
=== start ===
-> hub

=== hub ===
The cup? Ask what you like.
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Goodbye. #exit_conversation]
    Bye for now.
    -> hub
