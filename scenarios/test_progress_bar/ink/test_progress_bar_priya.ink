// test_progress_bar: Priya, the calm colleague. A chat holds the bar while it is open.

=== start ===
#speaker:bar_colleague
Rook wants our files. The red button starts it off.
-> hub

=== hub ===
{hub > 1:
    #speaker:bar_colleague
    Anything else?
}
+ [What do I do?]
    #speaker:bar_colleague
    Punch Rook to stall it. Knock Rook out to stop it, or pull the cable.
    -> hub
+ [Got it.]
    #speaker:bar_colleague
    Good luck.
    #exit_conversation
    -> hub
