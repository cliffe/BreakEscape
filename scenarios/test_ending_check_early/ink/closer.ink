// Engine trial for `#ending_check:early` (the m10 "Go on, then." pattern).
// "Go on, then." asks the "finish up first?" question while an optional task is open, but never
// commits the ending, so the hostile guard stays hostile. "End the mission now" records the open
// task as agreed; the later plain #ending_check choice then goes to the debrief without asking,
// and the credits follow when the chat closes (music event on conversation_closed:closer).
=== start ===
# speaker:npc
This is the last-chance beat. Say the word and I tell you how it ends.
-> hub

=== hub ===
+ [Go on, then. #ending_check:early]
    # speaker:npc
    Right. Not the end yet, mind. There is one more thing to settle first.
    -> later
+ [Mark the look-around as done.]
    # speaker:npc
    # complete_task:look_around
    Noted. Nothing optional is left, so no question would be asked now.
    -> hub
+ [Not yet.] #exit_conversation
    # speaker:npc
    I will be here.
    -> hub

=== later ===
+ [Close the file. #ending_check]
    -> debrief
+ [Hold on a moment.] #exit_conversation
    # speaker:npc
    The file stays open.
    -> later

=== debrief ===
# speaker:npc
# set_global:wrapped:true
File closed. That is the whole case.
+ [Thanks.] #exit_conversation
    -> END
