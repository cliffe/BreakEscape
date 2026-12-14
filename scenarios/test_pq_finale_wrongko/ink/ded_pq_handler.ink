// PQ S7a test handler: Report in, Go below. Draft lines, to be rewritten in slice 9.
// The seal and the last bell open the rite themselves (a quests trigger, open_rite auto); this menu's Go below reopens it after its X.
VAR pq_ded_pq_handler_taken = false
VAR eh_briefing_done = false
VAR pq_report_failed = false
VAR pq_all_revealed = false
VAR pq_finale = false
VAR pq_seal = false
VAR pq_last_bell = false
VAR rite_call = 0
VAR pq_wrong_ko_finale = false
VAR pq_ded_pq_vale_handed = false
VAR pq_ded_pq_vale_revealed = false
VAR pq_ded_pq_ross_handed = false
VAR pq_ded_pq_ross_revealed = false
VAR pq_ded_pq_nkem_handed = false
VAR pq_ded_pq_nkem_revealed = false

=== start ===
{ pq_finale:
    -> END
}
Priya Nair: The circle has people in it who are not what they seem. Help the honest ones. #set_global:pq_ded_pq_handler_taken:true #set_global:eh_briefing_done:true
-> menu

=== menu ===
{ pq_finale:
    -> END
}
+ { pq_ded_pq_vale_handed or pq_ded_pq_vale_revealed or pq_ded_pq_ross_handed or pq_ded_pq_ross_revealed or pq_ded_pq_nkem_handed or pq_ded_pq_nkem_revealed } [Report in] -> report_in
+ { pq_seal or pq_last_bell or pq_wrong_ko_finale } [Go below] -> go_below
+ [Report someone by name] -> report_hub
+ [Not now] -> END

=== report_in ===
Priya Nair: Hold on, I will check the board. #report_in:
{ pq_report_failed:
    Priya Nair: The line is down. Try again.
    -> menu
}
{ pq_all_revealed:
    Priya Nair: That is all of them.
    ~ rite_call = rite_call + 1
    -> END
}
Priya Nair: Keep at it.
-> END

=== go_below ===
~ rite_call = rite_call + 1
-> END

=== report_hub ===
+ [Report Ada Vale] -> confirm_report_ded_pq_vale
+ [Report Sam Ross] -> confirm_report_ded_pq_ross
+ [Report Ife Nkem] -> confirm_report_ded_pq_nkem
+ [That's everyone] -> close_check
+ [I'm still looking.] -> menu

=== confirm_report_ded_pq_vale ===
+ [Not yet] -> report_hub
+ [Report Ada Vale. It can't be undone.] #verdict:report:ded_pq_vale
    -> go_on

=== confirm_report_ded_pq_ross ===
+ [Not yet] -> report_hub
+ [Report Sam Ross. It can't be undone.] #verdict:report:ded_pq_ross
    -> go_on

=== confirm_report_ded_pq_nkem ===
+ [Not yet] -> report_hub
+ [Report Ife Nkem. It can't be undone.] #verdict:report:ded_pq_nkem
    -> go_on

=== go_on ===
+ [Go on] -> report_hub

=== close_check ===
Anyone you haven't named is cleared, and the report goes up tonight. Send it?
+ [Yes, send it] -> send
+ [Not yet] -> END

=== send ===
Sent. #verdict_close
-> END

