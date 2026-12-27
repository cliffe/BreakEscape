// Stub for the dealt-case test: the handler's opening line and report hub.
VAR deduction_closed = false
VAR pq_ded_pq_handler_taken = false
VAR eh_briefing_done = false

=== start ===
{ deduction_closed:
    -> after_close
}
One of the three is a cultist. Message me when you're ready to report. Name anyone the evidence supports. #set_global:pq_ded_pq_handler_taken:true #set_global:eh_briefing_done:true
-> report_hub

=== report_hub ===
+ [Report Ada Vale] -> confirm_report_ded_pq_vale
+ [Report Sam Ross] -> confirm_report_ded_pq_ross
+ [Report Ife Nkem] -> confirm_report_ded_pq_nkem
+ [That's everyone] -> close_check
+ [I'm still looking.] -> END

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

=== after_close ===
The report has gone up. Thanks.
-> END
