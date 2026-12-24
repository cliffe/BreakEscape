// Short closing debrief for test_delayed_barks.
VAR debrief_played = false

=== start ===
# speaker:npc
# set_global:debrief_played:true
That's the sign-off sheet. Did the lines come through?
+ [Yes, I heard them.]
    -> close
+ [Not all of them.]
    -> close

=== close ===
# speaker:npc
# complete_task:hear_debrief
# exit_conversation
Noted. The test is over.
-> END
