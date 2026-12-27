// test_casebook_tutorial: both suspects share this one line. Nothing to solve.
// A hub with a sticky way out, so a second talk still has a line and a choice (an ended story shows
// only "Tap Close").
=== start ===
-> hub

=== hub ===
{Busy morning. Can it wait?|Still busy. Can it wait?}
+ [It can. I'll get on.]
    # exit_conversation
    Thanks. I'll be at my desk.
    -> hub
