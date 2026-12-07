// The ending-stand-down probe (fix/hostiles-stand-down-at-ending). The Closer starts the debrief
// with an ending_check choice (the m01-m10 convention); the debrief is his last lines; the credits
// follow when the conversation closes (music event on conversation_closed:closer).
=== start ===
# speaker:npc
That is the lot. Ready for the debrief?
-> hub

=== hub ===
+ [Call the standdown guard in.]
    # speaker:npc
    # set_global:guard_up:true
    The guard is on its way. It is not friendly.
    -> hub
+ [Start the debrief. #ending_check]
    -> debrief
+ [Mark the annex look as done.]
    # speaker:npc
    # complete_task:look_annex
    Noted. Nothing optional is left, so the next question will not ask.
    -> hub
+ [Not yet.] #exit_conversation
    # speaker:npc
    I will be here.
    -> hub

=== debrief ===
# speaker:npc
# set_global:wrapped:true
Debrief. The guards stood down the moment you said it was over. Case closed.
+ [Thanks.] #exit_conversation
    -> END
