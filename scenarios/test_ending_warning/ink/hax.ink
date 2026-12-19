// test_ending_warning, HaX. The thread logs the work (two required tasks, one optional), sends the
// intel that cancels a gated timed text, and gives a multi-line briefing (a timed text may be due
// while it is being read). The wrap-up call carries the ending choice (#ending_check).
VAR intel_sent = false

=== start ===
HaX here. Log what you have done, or ring me when you want to wrap up.
-> hub

=== hub ===
* [Log the front-desk check.]
    # complete_task:req_desk
    Logged. The front desk is done.
    -> hub
* [Log the cabinet check.]
    # complete_task:req_cabinet
    Logged. The cabinet is done.
    -> hub
* [Log the side job.]
    # complete_task:opt_extra
    Logged. A nice extra.
    -> hub
* [File the wrap-up report early.]
    // R1 M1 route: the conclusion aim's own task finishes before the required ones, so the aim reads
    // 'completed' while the required checks are still open. The ending warning must still block.
    # complete_task:wrap_up
    Filed. The report is in, whatever else is open.
    -> hub
* [Send HaX the vault intel.]
    # set_global:intel_sent:true
    Got it. That is the vault covered.
    -> hub
+ [Brief me on the vault.]
    First, the vault is on the ground floor.
    Second, the camera over it sweeps every twelve seconds.
    Third, the door code is not on the wall, so do not look for it there.
    Fourth, that is all I have.
    -> hub
+ [Ring me for the wrap-up.]
    #place_call:wrap_call
    -> DONE
+ [Nothing for now.]
    Copy.
    #exit_conversation
    -> DONE

=== wrap_call ===
// lint: call-knot
HaX on the line. Ready to close the file?
+ [Wrap it up. #ending_check]
    # complete_task:wrap_up
    Closing it now. That is the case.
    #exit_conversation
    -> DONE
+ [Remind me what is left.]
    Check the objectives panel. I will not say it twice.
    -> wrap_call
+ [Not yet.]
    Take your time.
    #exit_conversation
    -> DONE
