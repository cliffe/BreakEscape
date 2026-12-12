// Stub for the deduction lints (plan §8 "Fixtures and tests"): Nair's opening line and her report hub.
// Each call goes through a confirm whose first option is "Not yet" (DL40, lints_extra X21).
VAR deduction_closed = false

=== start ===
{ deduction_closed:
    -> after_close
}
Priya Nair: HR's cabinet code is 7310 if you need the files.
Priya Nair: Message me when you're ready to report. Name anyone the evidence supports.
-> report_hub

=== report_hub ===
+ [Report Ngozi Okoro] -> confirm_report_ded_b_okoro
+ [Report Erik Lindqvist] -> confirm_report_ded_b_lindqvist
+ [Report Samira Haddad] -> confirm_report_ded_b_haddad
+ [Report Gwen Morgan] -> confirm_report_ded_b_morgan
+ [Gwen Morgan is above board] -> confirm_trust_ded_b_morgan
+ [That's everyone] -> close_check
+ [I'm still looking.] -> END

=== confirm_report_ded_b_okoro ===
+ [Not yet] -> report_hub
+ [Report Ngozi Okoro. It can't be undone.] #verdict:report:ded_b_okoro
    -> go_on

=== confirm_report_ded_b_lindqvist ===
+ [Not yet] -> report_hub
+ [Report Erik Lindqvist. It can't be undone.] #verdict:report:ded_b_lindqvist
    -> go_on

=== confirm_report_ded_b_haddad ===
+ [Not yet] -> report_hub
+ [Report Samira Haddad. It can't be undone.] #verdict:report:ded_b_haddad
    -> go_on

=== confirm_report_ded_b_morgan ===
+ [Not yet] -> report_hub
+ [Report Gwen Morgan. It can't be undone.] #verdict:report:ded_b_morgan
    -> go_on

=== confirm_trust_ded_b_morgan ===
+ [Not yet] -> report_hub
+ [Gwen Morgan is above board. It can't be undone.] #verdict:trust:ded_b_morgan
    -> go_on

=== go_on ===
+ [Go on] -> report_hub

=== close_check ===
Priya Nair: Anyone you haven't named is cleared, the shift report goes up tonight, and that ends the exercise. Send it?
+ [Yes, send it] -> send
+ [Not yet] -> END

=== send ===
Priya Nair: Sent. #verdict_close
-> END

=== after_close ===
Priya Nair: The report has gone up. Thanks for tonight.
-> END
