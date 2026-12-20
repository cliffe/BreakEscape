// test_ending_warning_once, person-chat shape (m10 "I'll wait"): two #ending_check:early choices and a "Not yet".
// The warning is asked once per visit: "Keep going" brings back this same menu (nothing replayed), and the
// other ending choice then goes ahead without a second dialog. The menu is hidden while the dialog is up.
VAR said_wait = false

=== start ===
# speaker:npc
{ not said_wait:
    ~ said_wait = true
    All four. Good. Now it is my turn. If there is something you would like to see to first, go. I will wait.
}
-> menu

=== menu ===
+ [Go on, then. #ending_check:early]
    # speaker:npc
    No. But I will keep my hand where you can see it.
    # set_global:wrapped:true
    -> menu_after
+ [Step away from the console first. #ending_check:early]
    # speaker:npc
    Take your time. Then.
    # set_global:wrapped:true
    -> menu_after
+ [Not yet. I want to finish something.] #exit_conversation
    # speaker:npc
    I will be here.
    -> menu

=== menu_after ===
+ [Thanks.] #exit_conversation
    -> END
