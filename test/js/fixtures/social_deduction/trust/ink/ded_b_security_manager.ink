// Stub for the deduction lints (plan §8 "Fixtures and tests"): Nair's opening line and her report hub.
VAR deduction_closed = false

=== start ===
{ deduction_closed:
    -> after_close
}
Priya Nair: HR's cabinet code is 7310 if you need the files.
Priya Nair: Message me when you're ready to report. Name anyone the evidence supports.
-> report_hub

=== report_hub ===
+ [Report Ngozi Okoro] #verdict:report:ded_b_okoro
    -> go_on
+ [Report Erik Lindqvist] #verdict:report:ded_b_lindqvist
    -> go_on
+ [Report Samira Haddad] #verdict:report:ded_b_haddad
    -> go_on
+ [Report Gwen Morgan] #verdict:report:ded_b_morgan
    -> go_on
+ [Gwen Morgan is above board] #verdict:trust:ded_b_morgan
    -> go_on
+ [That's everyone] -> close_check
+ [I'm still looking.] -> END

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
