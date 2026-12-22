// test_progress_bar: Rook, the one with the upload. A chat holds the bar while it is open.

=== start ===
#speaker:bar_npc
I'm busy. Go away.
-> hub

=== hub ===
{hub > 1:
    #speaker:bar_npc
    Still here?
}
+ [We'll see.]
    #speaker:bar_npc
    Suit yourself.
    #exit_conversation
    -> hub
