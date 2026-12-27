// test_choice_kinds, phone contact dispatch: the same eight replies in a text thread.
=== start ===
Dispatch here. Try a reply. #complete_task:open_phone
-> hub

=== hub ===
+ [Any word on the van? #kind:ask]
    It leaves at six.
    -> hub
+ [This is head office speaking. #kind:trick]
    No it isn't. I can see your number.
    -> hub
+ [I can cover your shift. #kind:help]
    You're a star.
    -> hub
+ [Sending a photo of the note. #kind:show]
    Got it. That's the porter's hand.
    -> hub
+ [You sent the van out early. #kind:accuse]
    I did not. Check the log.
    -> hub
+ [Pulling the camera feed now. #kind:tech]
    Feed's yours for ten minutes.
    -> hub
+ [How's your day? #kind:say]
    Long.
    -> hub
+ [Talk later. #kind:leave]
    Later.
    #exit_conversation
    -> DONE
